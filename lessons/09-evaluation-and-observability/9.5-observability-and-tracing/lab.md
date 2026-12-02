Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 9.5 Guided lab — trace one failed run from request to cause

**What you build:** the lesson's support agent with tracing turned on, sending to a collector you run on your own machine. You then follow a planted failure from the request ID to the failing tool, and you break the setup on purpose in three ways so you know what each break looks like.

**Time:** about 90 minutes for steps 0 to 12, plus about 90 minutes for the added steps 13 to 19 (steps 13 to 16 are offline and free).

**Code quality:** learning prototype, not production.

**Cost, read this first.** Steps 3 to 9 call the Claude API, so they cost API credit. Each run is 1 to 3 short requests with a tiny prompt. The whole lab is roughly 10 to 15 runs. Expect a very small total. The content team did not check current prices, so look at the pricing page linked from the official docs and watch your usage page. Before step 3, look in your API account's console for a monthly spend limit (or a low-limit key) and set one if it is available. The content team did not verify where that setting lives, so do not rely on a menu path from this file. Steps 13 to 16 call no model and need no API key. Steps 17 and 18 reuse the real agent run (step 17 needs one more small run). Step 19 is optional and may need a free Langfuse account. The collector costs nothing and needs no account. There is no mock route for the model calls, because the point is to see the spans the real agent produces. The exercise has a free offline part.

**Not from the docs.** The collector docs give port 4318 as OTLP over HTTP, the `debug` exporter, the `--config` flag and the default config path `/etc/<otel-directory>/config.yaml`. They give no complete minimal config and no Docker mount example. The config text and the `-v` mount in step 1 are the content team's composition from those parts, not a quote. If they fail, check the collector docs listed in `resources.md`.

**Docker.** The main route needs Docker, which is not a prerequisite topic. Step 1 has a no-Docker fallback that only proves data arrives.

---

## Step 0 — Setup

**Do this**

1. Check Python. The SDK needs 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the packages. The first is the SDK from 6.2. The second two are for your own spans.

   ```bash
   pip install claude-agent-sdk
   pip install opentelemetry-api opentelemetry-sdk opentelemetry-exporter-otlp-proto-http
   ```

   The last package is the OTLP exporter that sends your own spans to the collector, so the app span and the agent spans arrive in one place (step 5).

4. Set `ANTHROPIC_API_KEY` in your shell, as in topic 1.6. Do not write it into any file. Check it is visible without printing it:

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

5. You also need somewhere to send telemetry. Step 1 sets up a local collector. You need Docker for the main route. If you do not have Docker, step 1 has a fallback.

**You should see:** Python 3.10 or higher, two installs without errors, and `key set`.

**Why:** the SDK starts the Claude Code CLI as a child process, and the CLI reads your key from the environment. You never need the key in a file. The only environment settings for tracing live in `otel_env.py`, and they hold no secret: the local collector needs no token.

---

## Step 1 — Start a local collector

A collector is a program that receives OTLP and does something with it. Yours will print everything it receives.

**Do this.** In `work/`, create `collector-config.yaml`:

```yaml
receivers:
  otlp:
    protocols:
      http:
        endpoint: 0.0.0.0:4318

exporters:
  debug:
    verbosity: detailed

service:
  pipelines:
    traces:
      receivers: [otlp]
      exporters: [debug]
    logs:
      receivers: [otlp]
      exporters: [debug]
    metrics:
      receivers: [otlp]
      exporters: [debug]
```

Start it in a second terminal and leave it running:

```bash
docker run --rm -p 4318:4318 \
  -v "$(pwd)/collector-config.yaml:/etc/otel/config.yaml" \
  otel/opentelemetry-collector:0.166.0 --config /etc/otel/config.yaml
```

(`0.166.0` is the tag the collector quick start shows. It is pinned so that your output matches the lab. A newer tag may print different wording.)

**You should see:** startup lines in that terminal, ending with something like "Everything is ready" or a line about the HTTP receiver listening on `0.0.0.0:4318`. The exact wording depends on the collector version. The terminal then goes quiet.

**Why:** `receivers.otlp.protocols.http` opens the port that the CLI will send to. The line `verbosity: detailed` is the content team's choice and is not sourced in `resources.md`. Our understanding is that without it the `debug` exporter may print only counts, not span names and attributes. If your output shows only counts, check the debug exporter docs. The `debug` exporter prints every item it gets to the console. (Before collector v0.86.0 the exporter was called `logging`.) The three pipelines mean traces, logs and metrics are all printed. Port 4318 matches the `OTEL_EXPORTER_OTLP_ENDPOINT` value you set in step 2.

**Fallback if you cannot use Docker.** This only proves that data arrives. It cannot show you a readable span tree. Save this as `fake_collector.py` and run it in the second terminal with `python fake_collector.py`:

```python
import re
from http.server import BaseHTTPRequestHandler, HTTPServer


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(length)
        names = sorted({m.decode() for m in re.findall(rb"claude_code\.[a-z_.]+", body)})
        print(self.path, len(body), "bytes", names, flush=True)
        self.send_response(200)
        self.end_headers()

    def log_message(self, *args):
        pass


HTTPServer(("127.0.0.1", 4318), Handler).serve_forever()
```

If the body is compressed or sent in chunks, you may see a path with 0 bytes or no names. A path of `/v1/traces` is still proof that traces arrived. With this fallback, treat the "find it in the collector" parts of later steps as "see the right path print". Do the span-reading steps in the exercise's offline part instead.

---

## Step 2 — The telemetry configuration

**Do this.** In `work/`, create `otel_env.py`:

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
    "OTEL_EXPORTER_OTLP_ENDPOINT": "http://localhost:4318",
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

Check it loads:

```bash
python -c "from otel_env import OTEL_ENV; print(len(OTEL_ENV), 'settings;', all(isinstance(v, str) for v in OTEL_ENV.values()))"
```

**You should see:** `12 settings; True`.

**Why:** the SDK produces no telemetry of its own. The CLI child process does, and it learns what to do from these environment variables. Every value is a string because environment variables are strings. None of them is a secret, so this file is safe to keep.

---

## Step 3 — First traced run

**Do this.** Create `first_trace.py`:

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

Make sure the collector from step 1 is running, then run:

```bash
python first_trace.py
```

Wait about five seconds after the script ends, then look at the collector terminal.

**You should see**

- In your terminal: the SDK messages, ending with a result message. If you see `CLI STDERR:` lines, read them. They are the CLI's exporter diagnostics. A clean run prints few or none.
- In the collector terminal: blocks of detailed output. Look for the span names `claude_code.interaction`, `claude_code.llm_request` and probably `claude_code.tool`, because the prompt asks about files and the agent may use a file tool. You should also see log records and metric data points.

**Why:** your code created no span. The CLI did, and exported it directly to the collector over OTLP. The `interaction` span is one turn from prompt to response, and the `llm_request` span is one Claude API call. Their attributes include `model`, `duration_ms`, `input_tokens`, `output_tokens` and `success`.

**If the collector is empty**, do not guess. Go to step 8 now and come back. It teaches the three usual causes.

**About `stderr=`.** The Python SDK reference lists `stderr: Callable[[str], None] | None` on `ClaudeAgentOptions`: a function that takes one line of CLI stderr as a `str`. `show_stderr` matches that. If your SDK version still rejects it, delete `stderr=show_stderr` from the options and carry on. Steps 3, 4 and 5 work without it. Only the stderr lines in step 8b depend on it, so skip those lines if you removed it.

**Write down:** one `llm_request` span's `duration_ms`, `input_tokens`, `output_tokens` and `success`.

---

## Step 4 — The same run with the beta switch removed

**Do this.** In `first_trace.py`, change the options line so that the beta switch is left out, without editing `otel_env.py`:

```python
    env = {k: v for k, v in OTEL_ENV.items() if k != "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA"}
    options = ClaudeAgentOptions(env=env, stderr=show_stderr)
```

Run it and wait five seconds.

**You should see:** log records and metric data points in the collector, and no `claude_code.*` span names.

**Why:** traces have their own switch. `OTEL_TRACES_EXPORTER=otlp` is not enough while tracing is in beta. This is common mistake 2 in the lesson: "metrics and logs arrive, but no spans".

**Then restore** the line `options = ClaudeAgentOptions(env=OTEL_ENV, stderr=show_stderr)` and delete the `env = ...` line.

---

## Step 5 — A parent span and a planted failure

**Do this.** Create `traced_request.py`. This is the lesson's Part 3 script. It adds your own span around the run, and a tool that always fails.

```python
import asyncio, json, uuid
from typing import Any
from opentelemetry import trace
from opentelemetry.trace import Status, StatusCode
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from claude_agent_sdk import (
    tool, create_sdk_mcp_server, query, ClaudeAgentOptions, ResultMessage,
)
from otel_env import OTEL_ENV

provider = TracerProvider()
provider.add_span_processor(
    BatchSpanProcessor(OTLPSpanExporter(endpoint="http://localhost:4318/v1/traces"))
)
trace.set_tracer_provider(provider)
tracer = trace.get_tracer("support.app")


@tool("lookup_order", "Look up an order by its ID", {"order_id": str})
async def lookup_order(args: dict[str, Any]) -> dict[str, Any]:
    return {"content": [{"type": "text", "text": "Order service timed out"}],
            "is_error": True}  # planted failure


orders = create_sdk_mcp_server(name="orders", version="1.0.0", tools=[lookup_order])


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

Run it and wait five seconds.

**You should see**

- In your terminal, a `run_finished` JSON line with a `request_id`. Copy the ID.
- The agent's final text, probably saying that the order service timed out or that it could not look up the order.
- In the collector: a `handle_request` span with `request.id` equal to your copied ID, and a `claude_code.interaction` span, `claude_code.llm_request` spans, and a `claude_code.tool` span with `tool_name` of the form `mcp__orders__lookup_order` or similar. They all carry the same trace ID, and `claude_code.interaction` shows `handle_request` as its parent span ID.

**Why:** `start_as_current_span` makes `handle_request` the active span. Because it is active when `query()` runs, the SDK injects `TRACEPARENT` and `TRACESTATE`, so `claude_code.interaction` becomes a child of your span. Your own span is now exported over OTLP to the same collector as the agent's spans, so one trace, from `handle_request` down, is in one place. (Your span will probably show a default service name, because this script does not set one. That does not break the link.)

**Check the link.** In the collector output, find the `handle_request` span and note its trace ID. Find `claude_code.interaction` and compare its trace ID and parent span ID. If they match, the link works. If the `interaction` span has a different trace ID and no parent, go to the debug task: this is the lesson's mistake 6.

**If the `handle_request` span is missing from the collector**, the batch processor may not have sent it before the short script exited. The lesson did not confirm this. Wait a few more seconds and look again. If it is still missing, use the `request_id` from the `run_finished` line and the `interaction` span's trace ID instead. Also note that the exporter endpoint `http://localhost:4318/v1/traces` is inferred from port 4318 being OTLP over HTTP. The exporters docs show only a placeholder.

---

## Step 6 — Follow the failure from request to cause

Do not read the tool's code. Work only from the output, in the order of the lesson's section 4 method.

**Do this.** Fill in this table in your notes, from the collector output.

| Question | Where to read it | Your answer |
|---|---|---|
| What is the request ID? | `run_finished` line | |
| Did your own span end as `Error`? | `handle_request` span, `status` | |
| Did every `llm_request` succeed? | `success`, `status_code`, `stop_reason` | |
| Which tool was called? | `claude_code.tool`, `tool_name` | |
| Was it allowed to run? | `claude_code.tool.blocked_on_user`, `decision` | |
| Did it succeed? | `claude_code.tool.execution`, `success`, `error`, `error_class` | |
| Which step was slowest? | compare `duration_ms` | |

Two things about the `execution` span before you read it. The span has no `tool_name`. Match it to its parent `claude_code.tool` span by the shared `tool_use_id`. And by default its `error` attribute is only an error category (the docs give `Error:ENOENT` and `ShellError` as examples), not the message "Order service timed out". The full message appears only if `OTEL_LOG_TOOL_DETAILS=1` is set (step 9 shows how; use synthetic data only). `error_class` needs Claude Code v2.1.268 or later, so on an older version it may be absent.

**You should see:** your own span not marked as an error (status `UNSET` or equivalent), the `llm_request` spans succeeding, the tool allowed, and the `execution` span as the interesting one. `success` is expected to be false there, but that is not confirmed by any page the team read, so confirm it. Expect `error` to be a short category, not the full text, and `error_class` to be present only on v2.1.268+. Write down exactly what you see for `success`, `error` and `error_class`. A category or an empty value is not a broken setup.

**Why:** the tool returned `is_error` instead of raising, so nothing raised in your program and your `except` block never ran. The model read the error and carried on. If you had only checked your own span's status, you would have concluded that the run was fine. That is the lesson's mistake 8. The cause lives inside the agent's spans.

---

## Step 7 — Compare with a tool that raises

**Do this.** In `traced_request.py`, change `lookup_order` to raise:

```python
@tool("lookup_order", "Look up an order by its ID", {"order_id": str})
async def lookup_order(args: dict[str, Any]) -> dict[str, Any]:
    raise TimeoutError("Order service timed out")  # planted failure, version 2
```

Run it, wait five seconds, and fill in the same table rows for the `execution` span.

**You should see:** the agent finishes normally again, with a `run_finished` line and a `subtype`. From 6.2 (and the custom-tools docs), an uncaught exception in a handler does not stop the loop. The SDK's in-process MCP server catches it and returns it to Claude as an error result, and Claude sees the raw exception message. So the real question is not whether the run survives. It is whether the two failures look the same in the trace. Record the `success`, `error` and `error_class` values on the `claude_code.tool.execution` span, and compare them with step 6. No page the team read says what the span shows for either case, so the comparison is yours to make.

**Why:** a tool can report failure as a result (`is_error`) or by raising, and the agent handles both. A trace lets you compare them from evidence. Write one sentence: "Returning is_error and raising look [the same / different] in the trace because ...". Then **restore** the `is_error` version.

---

## Step 8 — Break the export three ways

Use `first_trace.py` for each break. Restore `OTEL_ENV` after each.

**8a. Nothing arrives, and no error.** Remove the master switch:

```python
    env = {k: v for k, v in OTEL_ENV.items() if k != "CLAUDE_CODE_ENABLE_TELEMETRY"}
    options = ClaudeAgentOptions(env=env, stderr=show_stderr)
```

**You should see:** a normal agent run, nothing new in the collector, no `CLI STDERR:` lines about export. **Why:** telemetry is off until `CLAUDE_CODE_ENABLE_TELEMETRY=1` is set. There is nothing to fail, so there is no error.

**8b. A wrong endpoint.** Use the full env but point at a port with nothing listening:

```python
    env = {**OTEL_ENV, "OTEL_EXPORTER_OTLP_ENDPOINT": "http://localhost:4999"}
    options = ClaudeAgentOptions(env=env, stderr=show_stderr)
```

**You should see:** a normal agent run, nothing in the collector, and, if your Claude Code is v2.1.179 or later, one or more `CLI STDERR:` lines that mention a failed export. **Why:** export errors are silent unless `CLAUDE_CODE_OTEL_DIAG_STDERR=1` is set and you read stderr. Now delete the `CLAUDE_CODE_OTEL_DIAG_STDERR` entry from `env` and run again. **You should see** the same run with no stderr lines. That is how a broken pipeline hides in production.

**8c. The console exporter.** Do not run this one. Read it. Setting `"OTEL_TRACES_EXPORTER": "console"` in the SDK's env would make the CLI write telemetry to standard output, the channel the SDK uses for its messages. Write one sentence in your notes on why a `ConsoleSpanExporter` in your own app (as in the OpenTelemetry docs) is fine and this one is not. (Answer: `ConsoleSpanExporter` runs in your own process. The rule is about the CLI child process.)

---

## Step 9 — Keep content out of the trace

**Do this.** With the working `traced_request.py` and the collector running, run once more. Search the collector output for the text `1234` (the order number in the prompt).

Then add one flag to the env for a single run, using synthetic data only:

```python
    options = ClaudeAgentOptions(env={**OTEL_ENV, "OTEL_LOG_TOOL_DETAILS": "1"},
                                 mcp_servers={"orders": orders},
                                 allowed_tools=["mcp__orders__lookup_order"])
```

Run it and search again.

**You should see:** with the flag off, no tool arguments in the output. With it on, the tool arguments, such as the order ID, can appear on tool records. Whether `1234` appears exactly where you look may vary. Also look again at the `error` attribute on the `claude_code.tool.execution` span: with the flag on, it should hold the full message ("Order service timed out") instead of only a category.

**Why:** telemetry is structural by default: durations, model names, tool names and token counts. Each content flag is an opt-in. `OTEL_LOG_TOOL_DETAILS` adds tool arguments such as paths and shell commands. Leave all four flags (`OTEL_LOG_USER_PROMPTS`, `OTEL_LOG_TOOL_DETAILS`, `OTEL_LOG_TOOL_CONTENT`, `OTEL_LOG_RAW_API_BODIES`) off with real data, unless your pipeline is approved to store it. **Then remove the flag.**

---

## Step 10 (optional) — A tracing tool on top

This route needs a Langfuse Cloud project or a self-hosted instance, and Langfuse plans were read on 2026-11-27 (Hobby free, self-host free; see lesson section 6). Check again because prices change. Skip it if you do not want an account. Never put the Langfuse keys in a file.

**Do this.**

1. Install: `pip install langfuse openinference-instrumentation-claude-agent-sdk`
2. Set `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY` and `LANGFUSE_BASE_URL` in your shell, together with the `ANTHROPIC_API_KEY` you already have.
3. At the very top of a copy of `first_trace.py`, before any agent code runs, add:

   ```python
   from openinference.instrumentation.claude_agent_sdk import ClaudeAgentSDKInstrumentor

   ClaudeAgentSDKInstrumentor().instrument()
   ```

4. Run it and open the trace in your Langfuse project.

**You should see:** a trace where each tool call and model completion is a span. The page the brief read has extra setup for the Langfuse side that this lab does not repeat. If nothing appears, follow the integration page listed in `resources.md`.

**Why:** the instrumentor is the second route to a trace viewer. It is third-party and Emerging, and it must run before your agent code.

---

## Step 11 (added 2026-11) — Map the SDK spans to the GenAI names

**Time:** about 20 minutes. **Cost:** none if you reuse output you already have. One more run of `traced_request.py` costs a very small amount.

This step has no new code. It uses the collector output from step 5 (run `traced_request.py` again if you cleared the terminal). The GenAI conventions are Development status. The Monitoring page says the SDK spans mirror a few attributes under `gen_ai.*` names, but lists no GenAI span names, so this step is a check, not a confirmation.

**Do this**

1. In the collector output, search for the text `gen_ai.`. For each match, write down the attribute name, the span it sits on, and its value.
2. Search again for `invoke_agent`, `execute_tool` and `chat `.
3. Check the mirrors the Monitoring page documents: on `claude_code.llm_request`, does `gen_ai.request.model` equal `model`, `gen_ai.response.id` equal `request_id`, and `gen_ai.response.finish_reasons` equal `stop_reason` (as a one-item array)? What is `gen_ai.system`? On both `claude_code.tool` and `claude_code.tool.execution`, does `gen_ai.tool.call.id` equal `tool_use_id`?
4. Check whether any `gen_ai.usage.*` attribute exists on any span, and whether `gen_ai.operation.name` exists anywhere.
5. Copy this table into your notes and fill the last three columns from the real output. The first two columns are from lesson section 4. The "expected" mapping is the content team's conclusion, not documented.

   | SDK span | Expected GenAI name | Attribute that holds the model name | Token attributes you found | `gen_ai.*` attributes found, and whether each equals its `claude_code.*` twin | Better match for `execute_tool`: `claude_code.tool` or `.tool.execution`? |
   |---|---|---|---|---|---|
   | `claude_code.interaction` | `invoke_agent` (kind `INTERNAL`) | none expected | | | |
   | `claude_code.llm_request` | `chat {model}` (kind `CLIENT`) | | | | |
   | `claude_code.tool` / `.tool.execution` | `execute_tool {tool name}` (kind `INTERNAL`) | | | | |

**You should see:** some `gen_ai.*` attributes are present, but no GenAI span names such as `invoke_agent` or `chat`. The Monitoring page lists `gen_ai.system`, `gen_ai.request.model`, `gen_ai.response.id` and `gen_ai.response.finish_reasons` on `claude_code.llm_request`, and `gen_ai.tool.call.id` on both tool spans. Token counts are expected as `input_tokens` and `output_tokens`; the page, as far as the first 100,000 characters show, lists no `gen_ai.usage.*` and no `gen_ai.operation.name`, so if you find them, write down exactly which ones and on which span; that is new information for the content team. The page uses `gen_ai.system` while the GenAI repository files use `gen_ai.provider.name`; the brief did not check how the two relate, so note what you see.

**Why:** the GenAI conventions are a shared vocabulary. Your job is to translate between two vocabularies by hand and to see which attributes line up. For the tool row, note that `tool_name` is on the parent `claude_code.tool` span only (lesson section 5, Part 3), so the parent is the natural place for the `execute_tool {tool name}` span name, and the `execution` child holds the success or error fields. Also work out the Anthropic token rule on one `llm_request` span: GenAI `gen_ai.usage.input_tokens` should equal `input_tokens` plus the cache read count plus the cache write count. Write the sum for your span, using `input_tokens`, `cache_read_tokens` and `cache_creation_tokens` as the matching SDK attributes. (Treating `cache_creation_tokens` as the cache-write count is your inference, not documented.)

---

## Step 12 (added 2026-11, optional) — Send the same run straight to Langfuse

**Time:** about 30 minutes. **Cost:** one or two more model runs (a very small amount). Langfuse plans were read on 2026-11-27 (Hobby free, self-host free; see lesson section 6). Check again because prices change. You can also self-host (v3.22.0 or later). Skip this step if you do not want an account. Step 11 does not need it.

**Setup.** Create a Langfuse project (cloud or self-hosted) and its two keys in the Langfuse web page. Set them in your shell, never in a file:

```bash
export LANGFUSE_PUBLIC_KEY="pk-lf-..."   # your own value, typed in the shell only
export LANGFUSE_SECRET_KEY="sk-lf-..."   # your own value, typed in the shell only
```

**Do this**

1. In `work/`, create `langfuse_env.py`:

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
   ```

   Use `https://us.cloud.langfuse.com/api/public/otel` for the US region, or `http://localhost:3000/api/public/otel` for a local instance. Do not set `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT`; leave content capture at its default.

2. Check it loads without printing the secret:

   ```bash
   python -c "from langfuse_env import LANGFUSE_ENV; print(len(LANGFUSE_ENV), 'settings;', LANGFUSE_ENV['OTEL_EXPORTER_OTLP_ENDPOINT'])"
   ```

3. Make a copy of `first_trace.py` called `first_trace_langfuse.py`. Change the import to `from langfuse_env import LANGFUSE_ENV` and the options line to `ClaudeAgentOptions(env=LANGFUSE_ENV, stderr=show_stderr)`. Run it and wait about ten seconds.
4. Open the project's Traces page in Langfuse.

**You should see:** 13 settings (the 12 entries from `otel_env.py` in lab step 2, plus the headers entry) and the endpoint you chose. After sub-step 4, a trace whose observations carry the `claude_code.*` names, if the CLI's exporter is accepted. The content team did not test this. Whether Langfuse shows the model, the token counts and the observation types well, or mislabels them, is exactly what you are finding out. Write down what Langfuse shows for model name and usage, and compare it with your step 11 table.

**If nothing arrives:** the `CLI STDERR:` lines (from `CLAUDE_CODE_OTEL_DIAG_STDERR=1`) will show a rejected export if the CLI is v2.1.179 or later. Check, in this order: protocol is `http/protobuf` (not gRPC), the endpoint ends in `/api/public/otel`, the header is `Authorization=Basic <base64 of pk:sk>` with `x-langfuse-ingestion-version=4`. Without the version header, data can take up to 10 minutes to appear, so wait before you decide it failed. `OTEL_ENV` also turns on metrics and log exporters; if Langfuse complains about those, remove the two lines from a copy of the dict and run again. If it still fails, use the instrumentor route in step 10 or keep the local collector.

**Why:** the CLI speaks OTLP and Langfuse accepts OTLP over HTTP, so only the endpoint and the login header change. Your `handle_request` span in `traced_request.py` still goes to `localhost:4318` unless you also repoint that exporter, which the lesson does not cover. So in Langfuse you will probably see the agent's spans without your parent span. Write that down as an observation, not a bug.

**Then** unset the keys when you finish: `unset LANGFUSE_PUBLIC_KEY LANGFUSE_SECRET_KEY`.

---

## Step 13 (added 2026-11, deepening) — Head sampling drops failed runs, a tail rule keeps them

**Time:** 15 minutes. **Cost:** none (offline, no model call, no collector).

**Setup note.** This step and steps 14 to 16 use two helper classes from the OpenTelemetry Python SDK that keep finished spans or metrics in memory: `InMemorySpanExporter` and `InMemoryMetricReader`. They are part of `opentelemetry-sdk`, which you installed in step 0. They are not listed in `resources.md`, so if an import fails, check the current SDK docs for the in-memory classes. The sampler classes (`ALWAYS_ON`, `ParentBased`, `TraceIdRatioBased`) are from the lesson, section 3.12.

**Do this.** In `work/`, create `sampling_lab.py`:

```python
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.sdk.trace.sampling import ALWAYS_ON, ParentBased, TraceIdRatioBased
from opentelemetry.trace import Status, StatusCode


def collect(sampler, n=1000):
    exporter = InMemorySpanExporter()
    provider = TracerProvider(sampler=sampler)
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    tracer = provider.get_tracer("lab")
    for i in range(n):
        with tracer.start_as_current_span("handle_request") as span:
            span.set_attribute("request.id", f"r-{i}")
            if i % 10 == 0:  # every 10th run fails: 100 failed runs
                span.set_status(Status(StatusCode.ERROR))
            with tracer.start_as_current_span("claude_code.interaction"):
                pass
    return exporter.get_finished_spans()


def roots(spans):
    return [s for s in spans if s.parent is None]


def failed(spans):
    return [s for s in spans if s.status.status_code == StatusCode.ERROR]


always = collect(ALWAYS_ON)
head = collect(ParentBased(root=TraceIdRatioBased(0.1)))

print(f"always_on : traces {len(roots(always))}, failed traces {len(failed(roots(always)))}, spans {len(always)}")
print(f"head 10%  : traces {len(roots(head))}, failed traces {len(failed(roots(head)))}")
print("child spans follow their parent:", len(head) == 2 * len(roots(head)))
print("head sampling kept every failed trace:", len(failed(roots(head))) == 100)

# Simulate a tail rule: decide after all spans of a trace are known.
by_trace = {}
for s in always:
    by_trace.setdefault(s.context.trace_id, []).append(s)
kept = [t for t, group in by_trace.items()
        if any(x.status.status_code == StatusCode.ERROR for x in group)]
print("tail rule keeps", len(kept), "traces; every failed trace kept:", len(kept) == 100)
```

Run `python sampling_lab.py`.

**You should see**

```text
always_on : traces 1000, failed traces 100, spans 2000
head 10%  : traces 98, failed traces 11
child spans follow their parent: True
head sampling kept every failed trace: False
tail rule keeps 100 traces; every failed trace kept: True
```

The two numbers on the `head 10%` line will differ on every run. Expect about 100 traces and about 10 failed traces (a sampler picks about one trace in ten, and failures are not treated differently). The other four lines are the same every time.

**Why:** the head sampler decides when the root span is created, before the run has an outcome, and a child span follows its parent's decision (`ParentBased`). So about 90% of failed runs vanish too. This is the limit the sampling page states: "it is not possible to make a sampling decision based on data in the entire trace". The tail rule is plain Python standing in for what the Collector's `tail_sampling` processor does: look at the whole trace, then decide. A real tail sampler is stateful and needs every span of a trace on one Collector instance (lesson 3.12). It also depends on the failure being visible in span status. In lab step 6 your own `handle_request` span stayed `UNSET` when a tool failed, so check what the SDK's tool span shows before you trust an error-status rule.

**Write down:** your `head 10%` numbers, and one sentence on when you would still choose head sampling.

---

## Step 14 (added 2026-11, deepening) — Log lines that carry the trace ID and the run ID

**Time:** 15 minutes. **Cost:** none.

**Do this.** Create `log_lab.py`. It builds, with the standard library, the mechanism lesson 3.13 describes: a `logging.Filter` that adds fields to each record, and a `contextvars` variable that holds the run ID.

```python
import asyncio, contextvars, io, json, logging
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

run_id_var = contextvars.ContextVar("run_id", default="-")


class CorrelationFilter(logging.Filter):
    def filter(self, record):
        ctx = trace.get_current_span().get_span_context()
        record.run_id = run_id_var.get()
        record.trace_id = format(ctx.trace_id, "032x") if ctx.is_valid else "none"
        record.span_id = format(ctx.span_id, "016x") if ctx.is_valid else "none"
        return True


class JsonFormatter(logging.Formatter):
    def format(self, record):
        return json.dumps({"msg": record.getMessage(), "run_id": record.run_id,
                           "trace_id": record.trace_id, "span_id": record.span_id})


stream = io.StringIO()
handler = logging.StreamHandler(stream)
handler.addFilter(CorrelationFilter())
handler.setFormatter(JsonFormatter())
log = logging.getLogger("lab")
log.addHandler(handler)
log.setLevel(logging.INFO)
log.propagate = False

exporter = InMemorySpanExporter()
provider = TracerProvider()
provider.add_span_processor(SimpleSpanProcessor(exporter))
tracer = provider.get_tracer("lab")

run_id_var.set("r-42")
log.info("before span")
with tracer.start_as_current_span("handle_request"):
    log.info("inside span")
log.info("after span")

lines = [json.loads(x) for x in stream.getvalue().splitlines()]
span = exporter.get_finished_spans()[0]
print(len(lines), "lines; all carry run_id r-42:", all(x["run_id"] == "r-42" for x in lines))
print("before span, trace_id:", lines[0]["trace_id"])
print("inside span joins the span:", lines[1]["trace_id"] == format(span.context.trace_id, "032x")
      and lines[1]["span_id"] == format(span.context.span_id, "016x"))
print("after span, trace_id:", lines[2]["trace_id"])


async def work(name):
    run_id_var.set(name)
    await asyncio.sleep(0)
    log.info("work " + name)


async def main():
    await asyncio.gather(work("r-1"), work("r-2"))

asyncio.run(main())
later = [json.loads(x) for x in stream.getvalue().splitlines()][3:]
print("task run ids:", sorted(x["run_id"] for x in later), "| outer run id still:", run_id_var.get())
```

Run `python log_lab.py`.

**You should see**

```text
3 lines; all carry run_id r-42: True
before span, trace_id: none
inside span joins the span: True
after span, trace_id: none
task run ids: ['r-1', 'r-2'] | outer run id still: r-42
```

**Why:** the filter runs on every record, reads the active span's context and copies the IDs onto the record, so the JSON line can be joined to the span with the same trace ID. Outside a span there is no valid context, so the line says `none` (a log line without a trace ID cannot be joined to any trace; that is why section 8, mistake 20, tells you to log inside an active span). `contextvars` is the stdlib tool the logging cookbook points to for `asyncio` as well as threads. The last line shows what you observe: each task sets its own run ID and the outer value is not changed. (That the outer value stays `r-42` is what we expect from how tasks copy their context. The cookbook text in `resources.md` says only that `contextvars` works for threading and asyncio, so treat the last print as your own observation.)

**Optional, 10 minutes: the ready-made instrumentor.** `pip install opentelemetry-instrumentation-logging`, set `OTEL_PYTHON_LOG_CORRELATION=true` in your shell, and run lesson section 5, Part 5 (`own_signals.py`). Write down whether each log record carries `otelTraceID` and `otelSpanID` (the lesson names these as injected fields), and what happens to them with the variable unset (the default is `false`). The exact printed format is not in `resources.md`, so record what you see.

---

## Step 15 (added 2026-11, deepening) — Carry a trace across a boundary by hand

**Time:** 15 minutes. **Cost:** none.

**Setup note.** The import path for `TraceContextTextMapPropagator` below (`opentelemetry.trace.propagation.tracecontext`) is not listed in `resources.md`; the class and its `inject` and `extract` calls are (lesson 3.14). If the import fails, check the OpenTelemetry Python propagation docs.

**Do this.** Create `propagation_lab.py`:

```python
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.trace.propagation.tracecontext import TraceContextTextMapPropagator

tracer = TracerProvider().get_tracer("lab")
prop = TraceContextTextMapPropagator()

with tracer.start_as_current_span("web.request") as web:
    web_ctx = web.get_span_context()
    headers = {}
    prop.inject(headers)  # writes the traceparent header for the active span

version, trace_id_hex, span_id_hex, flags_hex = headers["traceparent"].split("-")
matches = (version == "00"
           and trace_id_hex == f"{web_ctx.trace_id:032x}"
           and span_id_hex == f"{web_ctx.span_id:016x}"
           and int(flags_hex, 16) & 1 == 1)  # bit 0 of the flags is the sampled bit
print("header matches the W3C format:", matches,
      "| length", len(headers["traceparent"]))

# "Another process": it only has the headers.
ctx = prop.extract(carrier=headers)
with tracer.start_as_current_span("queue.worker", context=ctx) as worker:
    print("same trace:", worker.get_span_context().trace_id == web_ctx.trace_id)
    print("parent is the web span:", worker.parent.span_id == web_ctx.span_id)

# An invalid header (all-zero trace id) must be ignored.
bad = {"traceparent": "00-" + "0" * 32 + "-00f067aa0ba902b7-01"}
bad_ctx = prop.extract(carrier=bad)
print("all-zero trace id ignored:", not trace.get_current_span(bad_ctx).get_span_context().is_valid)

# A span link: a batch job that is related to the request but is not its child.
link = trace.Link(web_ctx)
with tracer.start_as_current_span("batch.job", links=[link]) as job:
    job_ctx = job.get_span_context()
print("link kept:", len(job.links) == 1, "| separate trace:", job_ctx.trace_id != web_ctx.trace_id)
```

Run `python propagation_lab.py`.

**You should see**

```text
header matches the W3C format: True | length 55
same trace: True
parent is the web span: True
all-zero trace id ignored: True
link kept: True | separate trace: True
```

**Why:** the header is `version-trace-id-parent-id-trace-flags` in lowercase hex, 55 characters for version `00`, and bit 0 of the trace flags (the last two hex digits) means sampled (lesson 3.14). The script tests that bit, not the whole flags byte, because newer SDK versions may set other flag bits too: the flags may print as `01` or `03`, and both are sampled. Print `headers["traceparent"]` to see yours. The worker has no shared memory with the web span, only the header, and still joins the same trace as a child. An invalid trace ID makes receivers ignore the header, so the worker would start a new trace. This is also what the SDK does for you with `TRACEPARENT` when a span is active at `query()`. A link is the right tool when parent-child does not fit (a queued task that runs on its own trace); the `batch.job` span gets its own trace ID and points back.

**Think about it, then write one line each:** (a) which of these would you put in baggage: a user's email, a tenant name, an API token? (Lesson 3.14: baggage travels in headers and has no integrity check.) (b) The lesson says it did not verify how `asyncio` tasks carry the OpenTelemetry context. What small test would you write to find out?

---

## Step 16 (added 2026-11, deepening) — Histograms, mean versus tail, and cardinality

**Time:** 20 minutes. **Cost:** none.

**Do this.** Create `metrics_lab.py`:

```python
from opentelemetry.sdk.metrics import MeterProvider
from opentelemetry.sdk.metrics.export import InMemoryMetricReader

BOUNDS = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60]  # the GenAI duration buckets

reader = InMemoryMetricReader()
meter = MeterProvider(metric_readers=[reader]).get_meter("lab")


def points(name):
    for rm in reader.get_metrics_data().resource_metrics:
        for sm in rm.scope_metrics:
            for m in sm.metrics:
                if m.name == name:
                    return list(m.data.data_points)


def upper_bound(point, q):
    run = 0
    for i, c in enumerate(point.bucket_counts):
        run += c
        if run >= q * point.count:
            return point.explicit_bounds[i] if i < len(point.explicit_bounds) else float("inf")


dur = meter.create_histogram("agent.run.duration", unit="s", description="Agent run time",
                             explicit_bucket_boundaries_advisory=BOUNDS)
for _ in range(95):
    dur.record(1.0, {"outcome": "ok"})
for _ in range(5):
    dur.record(30.0, {"outcome": "error"})

pts = sorted(points("agent.run.duration"), key=lambda p: p.attributes["outcome"])
for p in pts:
    print(p.attributes["outcome"], "count", p.count, "sum", p.sum,
          "mean", p.sum / p.count, "p99 bucket bound", upper_bound(p, 0.99))
print("overall mean:", sum(p.sum for p in pts) / sum(p.count for p in pts))
print("bounds as asked:", list(pts[0].explicit_bounds) == BOUNDS)

runs = meter.create_counter("agent.runs", description="Agent runs")
for i in range(2500):
    runs.add(1, {"run_id": f"run-{i}"})  # the mistake: one label value per run
pts = points("agent.runs")
print("series:", len(pts), "| overflow point present:",
      any(p.attributes.get("otel.metric.overflow") for p in pts))
```

Run `python metrics_lab.py`.

**You should see** (the first block assumes your SDK honours the bucket advice, which is documented as `explicit_bucket_boundaries_advisory`):

```text
error count 5 sum 150.0 mean 30.0 p99 bucket bound 30
ok count 95 sum 95.0 mean 1.0 p99 bucket bound 1
overall mean: 2.45
bounds as asked: True
```

If the last line says `False`, your SDK version ignored the advice and used its own default bounds; then the two `p99 bucket bound` values will be different numbers (the ones from that default list). Write down which you got.

The last line depends on your SDK version. The OpenTelemetry concepts page says the default limit is 2000 attribute combinations per metric stream, and past it measurements fold into one overflow point marked `otel.metric.overflow=true`. If your SDK enforces that you should see about 2000 series and `True`:

```text
series: 2001 | overflow point present: True
```

(the exact count may be 2000 or 2001). If your SDK version does not enforce it yet you will see `series: 2500 | overflow point present: False`. Both are useful results. Write down which you got. The lesson did not verify the Python SDK's behaviour on this point.

**Why:** the overall mean (2.45 s) looks harmless, but 5% of runs took 30 s. The mean hides the tail; per-bucket counts show it, and splitting the successful runs from the failed ones (the SRE book's advice) shows that the failures are the slow ones. The second part shows what a per-run label does: every run is a new series, which costs storage and eventually hits the limit, after which grouped queries undercount. The run ID belongs on a span attribute or a log field (lesson 3.15), and the metric label should be `outcome`.

---

## Step 17 (added 2026-11, deepening) — Read the real agent's metrics

**Time:** 20 minutes. **Cost:** at most one more small agent run.

**Do this.** Use the collector output from step 3 or step 5 (metrics were exported there, because `OTEL_METRICS_EXPORTER` is `otlp` in `otel_env.py`). Search it for `claude_code.token.usage`, `claude_code.cost.usage` and `claude_code.session.count`.

1. For `claude_code.token.usage`, write down each value of the attribute `type` you find, the `model`, and whether the collector shows the metric as a sum, a gauge or a histogram.
2. Check that there is no per-request latency metric. Search for `claude_code.api_request` and note whether it appears as a metric or as a log record.
3. Make a copy of `first_trace.py` whose options use `env={**OTEL_ENV, "OTEL_EXPORTER_OTLP_METRICS_TEMPORALITY_PREFERENCE": "cumulative"}`. Run it twice in a row, waiting five seconds each time, and compare the temporality the collector prints for the metrics with your first run. If the collector prints it, write it down.

**You should see:** `type` values drawn from `input`, `output`, `cacheRead` and `cacheCreation` (the Monitoring page lists exactly these), `model` such as the value your run used, and the units `USD` for cost and `tokens` for usage. `claude_code.api_request` as a log record and not as a metric. Which metrics are counters and which are histograms is not stated on the pages the content team read, so what the collector shows is your finding. Likewise, whether the collector's debug output prints the temporality is not confirmed. If it does not, say so.

**Why:** the SDK's metrics are for rates and totals (tokens, cost, sessions), and the default temporality is delta. A backend that expects cumulative needs the variable in sub-step 3 (lesson 3.11 and mistake 22). Per-request latency is not a metric on the SDK; you read it from `claude_code.llm_request` spans or the `claude_code.api_request` event.

**Think about it:** which of these would you alert on, and which would you only look at on a dashboard: error rate, p95 run duration, tokens per run, one failed run? (The thresholds belong to 13.8. Write only the signals and why.)

---

## Step 18 (added 2026-11, deepening, optional, needs Docker) — A Collector with limits, redaction and tail sampling

**Time:** 30 minutes. **Cost:** one or two small agent runs. No account is needed because the only exporter is `debug`.

**Setup note.** The `tail_sampling` and `redaction` processors are in the Collector contrib distribution. The plain image from step 1 may not contain them (not verified). Look in the collector docs for the contrib image and its component list, and use that image in place of the one in step 1. The image name is not given in `resources.md`, so look it up rather than guess. The keys below come from the processor READMEs. The `probabilistic` policy block is the content team's assumption (the README text read did not show its key names). If the Collector refuses to start because of that block, delete the `keep-some` policy and keep `keep-errors`.

**Do this.**

1. Save as `collector-processors.yaml`:

   ```yaml
   receivers:
     otlp:
       protocols:
         http:
           endpoint: 0.0.0.0:4318
   processors:
     memory_limiter:
       check_interval: 1s
       limit_mib: 400
       spike_limit_mib: 80
     redaction:
       allow_all_keys: true
       blocked_key_patterns: [".*token.*", ".*api_key.*"]
       summary: info
     tail_sampling:
       decision_wait: 5s
       policies:
         - name: keep-errors
           type: status_code
           status_code: { status_codes: [ERROR] }
         - name: keep-some
           type: probabilistic
           probabilistic: { sampling_percentage: 10 }
   exporters:
     debug:
       verbosity: detailed
   service:
     pipelines:
       traces:
         receivers: [otlp]
         processors: [memory_limiter, redaction, tail_sampling]
         exporters: [debug]
   ```

   (`decision_wait` is 5 seconds here so you do not wait the default 30. The memory numbers are small because this is a lab. No `batch` processor: it is deprecated.)

2. Start the Collector with this file, in place of the step 1 command. Only a traces pipeline is configured, so logs and metrics from the agent will be refused or ignored; that is expected for this step.
3. In `traced_request.py`, add one line inside the `with` block, after the `request.id` line: `span.set_attribute("api_token", "synthetic-not-a-secret")`. The value is fake on purpose. Never use a real secret.
4. Run `traced_request.py` (with the `is_error` tool from step 5). Wait about ten seconds, then read the Collector output.
5. Repeat the run five more times, each with a different prompt. Count how many of the six traces the Collector printed.

**You should see**

- `api_token` on the `handle_request` span with its value replaced by a mask. The mask text is set by the processor, and the README text read does not state it. Write down what you see. If the fake value is printed in full, your `redaction` processor is not in the pipeline, or its key pattern did not match.
- Whether the six traces were all kept depends on one thing the lesson could not confirm: whether any span in the failed run has status `ERROR`. If the SDK's tool span (or an LLM span) is `ERROR` when the tool fails, the `keep-errors` policy keeps every run. If no span is `ERROR` (your own `handle_request` stays `UNSET`), only about one trace in ten survives. Write down your count and which case you are in.

**Why:** processors only run if they are listed in the pipeline, in order, with `memory_limiter` first so back-pressure reaches the receivers. Redaction here happens once, centrally. The tail sampler waits `decision_wait` after the first span of a trace and then decides from the whole trace, which is what head sampling cannot do. If the tail sampler did not keep your failed run, fix the policy, not the lab: add a `string_attribute` policy on an attribute you set yourself (that idea is the content team's, untested). Never add a sampler that drops the failed run and then say the system "has tracing".

---

## Step 19 (added 2026-11, deepening, optional) — Put a score on a trace and make a dataset item

**Time:** 20 minutes. **Cost:** none in model calls. It needs a Langfuse project. Self-hosting is free, and the Hobby cloud plan was listed as free when the content team read the pricing page on 2026-11-27 (check again, prices change).

**Setup.** Do this only after step 12 works (the same project, the same keys in your shell, never in a file). Install the client: `pip install langfuse`. Create an empty dataset named `lab-failures` in the Langfuse web interface. The content team did not read the page that explains how to create one in code, so use the web interface.

**Do this.**

1. Get a trace ID from your own `handle_request` span. In a copy of `traced_request.py`, after the `request.id` line, add `print("trace id:", format(span.get_span_context().trace_id, "032x"))`. The 32-hex format is the one used in the W3C header. Whether Langfuse accepts exactly that text as `trace_id` was not confirmed in the pages read, so write down what you see. Also, point the app's own exporter at Langfuse if you want `handle_request` to be in the same trace there (step 12 notes it goes to `localhost:4318` by default), or use the trace ID of an agent span you can see in the Langfuse web page.
2. Create `score_trace.py` (the trace ID comes from the command line, so nothing secret is in the file):

   ```python
   import sys
   from langfuse import Langfuse

   langfuse = Langfuse()  # reads the LANGFUSE_* values from the environment
   trace_id = sys.argv[1]

   langfuse.create_score(
       name="correctness", value=0.2, trace_id=trace_id,
       data_type="NUMERIC", comment="judge: manual review, v0 (lab)",
   )
   langfuse.create_dataset_item(
       dataset_name="lab-failures",
       input={"prompt": "What is the status of order 1234?"},
       expected_output={"text": "A clear message that the order service failed"},
       source_trace_id=trace_id,
   )
   langfuse.flush()
   ```

3. Run `python score_trace.py <the trace id>` and open the trace and the dataset in Langfuse.

**You should see:** a `correctness` score of 0.2 on the trace, with your comment, and one item in `lab-failures` linked to the trace. `Langfuse()` reading its settings from the environment, and the `flush()` call (needed in a short script so buffered data is sent), are the content team's assumptions: neither is in `resources.md`. If the client rejects the call, check the Langfuse SDK docs for the current form. The two `create_*` calls and their keyword names are from the lesson (section 5, Part 7).

**Why:** a score on a trace lets you filter traces by quality. A dataset item built from a failed trace turns a production failure into a regression test (lesson 3.17). The comment names the judge and version so that scores stay comparable. The vendor-neutral form is the `gen_ai.evaluation.result` event, which you build in the exercise, Part F.

---

## Finish

1. Stop the collector (Ctrl+C in its terminal). Leave the virtual environment with `deactivate`.
2. Keep `otel_env.py` and `traced_request.py`. Topics 10.7, 12.2, 13.8 and 13.9 reuse them.
3. Answer the six "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] `claude_code.interaction`, `llm_request` and `tool` spans in the collector, from code that creates no spans.
- [ ] Logs and metrics arriving with no spans, because the beta switch was missing.
- [ ] A run with telemetry off, and a run with a bad endpoint, both failing silently, and the stderr line that shows the second.
- [ ] Your `handle_request` span and the agent's `interaction` span sharing a trace ID.
- [ ] A failed tool found from the `execution` span, while your own span showed no error.
- [ ] The values of `success`, `error` and `error_class` for an `is_error` return and for a raise, written down.
- [ ] Tool arguments absent by default, and present only after a content flag.
- [ ] (added 2026-11) A search of the collector output for `gen_ai.` and the GenAI span names, with each `gen_ai.*` attribute found and whether it equals its `claude_code.*` twin written down (including `gen_ai.tool.call.id` vs `tool_use_id` on both tool spans, and whether any `gen_ai.usage.*` exists), and the mapping table filled in.
- [ ] (added 2026-11, optional) The same run sent to Langfuse, with what Langfuse showed for model and usage written down.
- [ ] (added 2026-11, deepening) Step 13: your head-sampling numbers, and `head sampling kept every failed trace: False`, with one sentence on why.
- [ ] (added 2026-11, deepening) Step 14: a log line whose `trace_id` equals a span's trace ID, and a line outside a span showing `none`.
- [ ] (added 2026-11, deepening) Step 15: a 55-character `traceparent` rebuilt by hand, a worker span in the same trace, an invalid header ignored, and a span link.
- [ ] (added 2026-11, deepening) Step 16: the mean (2.45) next to the tail (30), and which cardinality result your SDK gave (about 2000 series with an overflow point, or 2500 without).
- [ ] (added 2026-11, deepening) Step 17: the `type` values on `claude_code.token.usage`, and whether `claude_code.api_request` is an event and not a metric.
- [ ] (added 2026-11, deepening, optional) Step 18: `api_token` masked in the Collector output, and how many of six failed runs the error policy kept. Step 19: a score and a dataset item linked to a trace.
