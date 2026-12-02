Not run by the content team: if a check fails, check the code against the lesson and the official docs listed in resources.md.

# 9.5 Exercise — build a safe telemetry config, a joinable log, and a trace diagnoser

**Time:** about 90 minutes for Parts A to E, plus about 60 minutes for Part F (added 2026-11, deepening). **Code quality target:** learning prototype with checks.

**Cost:** Parts A, B and C are fully offline and free. They call no model and need no collector and no API key. Part D is optional, calls the Claude API a few times, and costs a very small amount.

**What is different from the lab:** in the lab you read spans in a collector by eye. Here you write the code that does it. You write a config builder, a structured logger, and a program that takes a request ID and returns the cause of a failed run from span data. You start from blank files.

**A note on the fixtures.** The fixture spans show a full `error` message such as "Order service timed out" and an `error_class`, to keep the exercise readable. Real data differs. By default `error` on `claude_code.tool.execution` is only a category, the full text needs `OTEL_LOG_TOOL_DETAILS=1`, and `error_class` needs Claude Code v2.1.268 or later. So your `diagnose` must treat `error` and `error_class` as possibly missing (return `None`), never as always present. Also, `success` being false on a failed tool is expected, not confirmed; the lab step 6 and 7 is where you check it. Treating `reject` and `cancelled` as "denied" is this exercise's rule. The docs source only `cancelled` and the fact that rejected calls produce no tool result.

---

## Goal

Three small modules that you would keep in a real agent service:

1. `otel_config.py` builds the environment dictionary for the SDK, safely.
2. `structured_log.py` writes one JSON object per line, always joinable by an ID.
3. `diagnose.py` follows a request ID to the cause of a failure, using span records, in the order of the lesson's method (section 4).

## Setup

Python 3.10 or later. Make a new empty folder and a virtual environment (topic 1.1). The offline parts use only the standard library.

Create `fixtures.py` exactly as given. It is synthetic data in the shape of the spans from the lesson: one dictionary per span. It holds no real data.

```python
def sp(tid, sid, parent, name, start, **attrs):
    return {"trace_id": tid, "span_id": sid, "parent_id": parent,
            "name": name, "start_ms": start, "status": "UNSET",
            "attributes": attrs}


SPANS = [
    # r-100: a tool fails. The root span status stays UNSET.
    sp("t1", "a1", None, "handle_request", 0, **{"request.id": "r-100"}),
    sp("t1", "a2", "a1", "claude_code.interaction", 10),
    sp("t1", "a3", "a2", "claude_code.llm_request", 20, success=True, status_code=200, duration_ms=900),
    sp("t1", "a4", "a2", "claude_code.tool", 950, tool_name="mcp__orders__lookup_order", duration_ms=3000),
    sp("t1", "a5", "a4", "claude_code.tool.blocked_on_user", 951, decision="accept", duration_ms=2),
    sp("t1", "a6", "a4", "claude_code.tool.execution", 955, success=False,
       error="Order service timed out", error_class="TimeoutError", duration_ms=2990),
    sp("t1", "a7", "a2", "claude_code.llm_request", 4000, success=True, status_code=200, duration_ms=1100),

    # r-200: a healthy run.
    sp("t2", "b1", None, "handle_request", 0, **{"request.id": "r-200"}),
    sp("t2", "b2", "b1", "claude_code.interaction", 10),
    sp("t2", "b3", "b2", "claude_code.llm_request", 20, success=True, status_code=200, duration_ms=800),
    sp("t2", "b4", "b2", "claude_code.tool", 830, tool_name="mcp__orders__lookup_order", duration_ms=130),
    sp("t2", "b5", "b4", "claude_code.tool.blocked_on_user", 831, decision="accept", duration_ms=1),
    sp("t2", "b6", "b4", "claude_code.tool.execution", 835, success=True, duration_ms=120),

    # r-300: a model request fails.
    sp("t3", "c1", None, "handle_request", 0, **{"request.id": "r-300"}),
    sp("t3", "c2", "c1", "claude_code.interaction", 10),
    sp("t3", "c3", "c2", "claude_code.llm_request", 20, success=False, status_code=500,
       error="overloaded", error_class="ApiError", attempt=3, duration_ms=6000),

    # r-400: permission rejected, so no execution span exists.
    sp("t4", "d1", None, "handle_request", 0, **{"request.id": "r-400"}),
    sp("t4", "d2", "d1", "claude_code.interaction", 10),
    sp("t4", "d3", "d2", "claude_code.tool", 500, tool_name="mcp__orders__refund_order", duration_ms=40),
    sp("t4", "d4", "d3", "claude_code.tool.blocked_on_user", 501, decision="reject", source="user", duration_ms=38),

    # r-500: the agent's span is NOT linked. It sits in a different trace.
    sp("t5", "e1", None, "handle_request", 0, **{"request.id": "r-500"}),
    sp("t5x", "e2", None, "claude_code.interaction", 10),
    sp("t5x", "e3", "e2", "claude_code.tool", 20, tool_name="mcp__orders__lookup_order", duration_ms=50),

    # r-600: two failures. Listed out of time order on purpose.
    sp("t6", "f6", "f4", "claude_code.tool.execution", 405, success=False,
       error="bad order id", error_class="ValueError", duration_ms=5),
    sp("t6", "f1", None, "handle_request", 0, **{"request.id": "r-600"}),
    sp("t6", "f5", "f2", "claude_code.llm_request", 2000, success=False, status_code=500,
       error="overloaded", error_class="ApiError", duration_ms=900),
    sp("t6", "f2", "f1", "claude_code.interaction", 10),
    sp("t6", "f3", "f2", "claude_code.llm_request", 20, success=True, status_code=200, duration_ms=300),
    sp("t6", "f4", "f2", "claude_code.tool", 400, tool_name="mcp__orders__lookup_order", duration_ms=10),
]
```

---

## Part A — `otel_config.py`

Write `build_otel_env(endpoint, service_name, user_id=None, tenant_id=None, extra=None)` and return a `dict[str, str]` for `ClaudeAgentOptions(env=...)`.

**Requirements**

1. The result holds exactly these 12 keys when `user_id`, `tenant_id` and `extra` are not given: the master switch, the beta tracing switch, the three exporters set to `otlp`, protocol `http/protobuf`, the endpoint, the service name, the three export intervals set to one second, and the exporter-diagnostics switch. Use the names from lesson section 5, Part 1.
2. Every value is a string.
3. If `user_id` or `tenant_id` is given, add `OTEL_RESOURCE_ATTRIBUTES` with `enduser.id=...` and `tenant.id=...` joined by a comma, in that order. Only include the ones given. Percent-encode each value so that commas, spaces and equals signs cannot break the format.
4. `extra` is a dictionary of more settings to merge in. Reject it, by raising `ValueError`, if any key starts with `OTEL_LOG_` (the content flags), if any value is `"console"`, or if any value is not a string.
5. An empty `endpoint` or `service_name` raises `ValueError`.

**Constraints**

- No token, header or API key appears anywhere in this module. Do not add `OTEL_EXPORTER_OTLP_HEADERS`.
- No reading of the environment inside the function. It must be a pure function so that it can be checked offline.

## Part B — `structured_log.py`

Write `log_event(stream, event, run_id, **fields)`. It writes one JSON object, then a newline, to `stream`.

**Requirements**

1. The object holds `event`, `run_id` and every extra field.
2. It is exactly one line. `json.loads` on that line gives the object back.
3. An empty `run_id` raises `ValueError`. A log line with no ID cannot be joined to anything.
4. A field named `prompt`, `tool_output`, `api_key` or `authorization` raises `ValueError`, and nothing is written. These stand for content that should not go into logs by default.

## Part C — `diagnose.py`

Write `diagnose(spans, request_id)` and return a dictionary. It follows the lesson's method: start from the request, open its trace, check model requests, tool calls and permission, then check time.

**Return shape**

```python
{"verdict": "ok" | "failed" | "not_found" | "no_agent_spans",
 "trace_id": str | None,
 "cause": None | {"kind": "tool_error" | "model_request" | "permission_denied",
                  "span": str,            # the span name that shows it
                  "tool_name": str | None,
                  "error": str | None,
                  "error_class": str | None},
 "slowest": None | {"span": str, "duration_ms": int | float}}
```

**Requirements**

1. Find the root span (no parent) whose `request.id` attribute equals the request ID. None found: verdict `not_found`, `trace_id` `None`, `cause` and `slowest` `None`.
2. Take only the spans with that root's `trace_id`. If none of them is named `claude_code.interaction`, return verdict `no_agent_spans` with that `trace_id`. This is the "agent is not linked to your span" case.
3. A failure is any of: a `claude_code.llm_request` with `success` false (kind `model_request`); a `claude_code.tool.execution` with `success` false (kind `tool_error`); a `claude_code.tool.blocked_on_user` whose `decision` is `reject` or `cancelled` (kind `permission_denied`).
4. For the two tool kinds, `tool_name` comes from the parent `claude_code.tool` span. For `model_request` it is `None`. `error` and `error_class` come from the failing span's attributes, or `None` if absent.
5. If there is more than one failure, report the earliest by `start_ms`. The input list is not in time order.
6. `slowest` is the span with the largest `duration_ms` among `claude_code.llm_request` and `claude_code.tool.execution` spans in that trace. Parent spans such as `claude_code.tool` must not count, or they would always win.
7. No failures: verdict `ok`. Any failure: verdict `failed`.

**Constraints**

- The status of your own root span must play no part in the decision. In `r-100` it is `UNSET` and the run still failed.
- Do not modify the input list.

## Check it works

Save as `check_offline.py` and run `python check_offline.py`. Every line must start with `PASS`. A failed assert is a bug in your code, not in the checks.

```python
import io, json
from fixtures import SPANS
from otel_config import build_otel_env
from structured_log import log_event
from diagnose import diagnose


def check(name, cond):
    assert cond, "FAIL " + name
    print("PASS", name)


# Part A
env = build_otel_env("http://localhost:4318", "support-agent")
check("A1 twelve keys", len(env) == 12)
check("A2 all strings", all(isinstance(k, str) and isinstance(v, str) for k, v in env.items()))
check("A3 otlp only", [env[k] for k in ("OTEL_TRACES_EXPORTER", "OTEL_METRICS_EXPORTER", "OTEL_LOGS_EXPORTER")] == ["otlp"] * 3)
check("A4 beta on", env["CLAUDE_CODE_ENHANCED_TELEMETRY_BETA"] == "1" and env["CLAUDE_CODE_ENABLE_TELEMETRY"] == "1")
check("A5 no content flags or headers", not any(k.startswith("OTEL_LOG_") or k == "OTEL_EXPORTER_OTLP_HEADERS" for k in env))
env2 = build_otel_env("http://localhost:4318", "s", user_id="ana maria,x=1", tenant_id="acme")
check("A6 encoded attrs", env2["OTEL_RESOURCE_ATTRIBUTES"] == "enduser.id=ana%20maria%2Cx%3D1,tenant.id=acme")
check("A7 tenant only", build_otel_env("http://h:1", "s", tenant_id="acme")["OTEL_RESOURCE_ATTRIBUTES"] == "tenant.id=acme")
for bad in ({"OTEL_LOG_USER_PROMPTS": "1"}, {"OTEL_TRACES_EXPORTER": "console"}, {"X": 5}):
    try:
        build_otel_env("http://h:1", "s", extra=bad)
        check("A8 reject " + str(bad), False)
    except ValueError:
        check("A8 reject " + str(bad), True)
try:
    build_otel_env("", "s")
    check("A9 empty endpoint", False)
except ValueError:
    check("A9 empty endpoint", True)

# Part B
buf = io.StringIO()
log_event(buf, "run_finished", "r-1", trace_id="t1", subtype="success")
lines = buf.getvalue().splitlines()
check("B1 one line", len(lines) == 1 and buf.getvalue().endswith("\n"))
check("B2 round trip", json.loads(lines[0]) == {"event": "run_finished", "run_id": "r-1", "trace_id": "t1", "subtype": "success"})
for kwargs, rid in (({}, ""), ({"prompt": "hi"}, "r-1"), ({"api_key": "x"}, "r-1")):
    b = io.StringIO()
    try:
        log_event(b, "e", rid, **kwargs)
        check("B3 reject " + str(kwargs), False)
    except ValueError:
        check("B3 reject " + str(kwargs), b.getvalue() == "")

# Part C
before = json.dumps(SPANS, sort_keys=True)
r = diagnose(SPANS, "r-100")
check("C1 tool failure", r["verdict"] == "failed" and r["trace_id"] == "t1" and r["cause"]["kind"] == "tool_error")
check("C2 tool name from parent", r["cause"]["tool_name"] == "mcp__orders__lookup_order")
check("C3 error fields", r["cause"]["error"] == "Order service timed out" and r["cause"]["error_class"] == "TimeoutError")
check("C4 slowest is execution", r["slowest"] == {"span": "claude_code.tool.execution", "duration_ms": 2990})
r = diagnose(SPANS, "r-200")
check("C5 ok run", r["verdict"] == "ok" and r["cause"] is None and r["slowest"]["span"] == "claude_code.llm_request")
r = diagnose(SPANS, "r-300")
check("C6 model failure", r["cause"]["kind"] == "model_request" and r["cause"]["tool_name"] is None and r["cause"]["error"] == "overloaded")
r = diagnose(SPANS, "r-400")
check("C7 permission", r["cause"]["kind"] == "permission_denied" and r["cause"]["tool_name"] == "mcp__orders__refund_order")
r = diagnose(SPANS, "r-500")
check("C8 unlinked", r["verdict"] == "no_agent_spans" and r["trace_id"] == "t5" and r["cause"] is None)
r = diagnose(SPANS, "r-600")
check("C9 earliest failure wins", r["cause"]["kind"] == "tool_error" and r["cause"]["error_class"] == "ValueError")
r = diagnose(SPANS, "r-999")
check("C10 not found", r == {"verdict": "not_found", "trace_id": None, "cause": None, "slowest": None})
check("C11 input untouched", json.dumps(SPANS, sort_keys=True) == before)
```

## Part D (optional, small cost) — use it for real

Copy your lab's `traced_request.py`. Replace the `OTEL_ENV` import with `build_otel_env("http://localhost:4318", "support-agent", user_id="demo-user", tenant_id="demo-tenant")`. Replace the `print(json.dumps(...))` line with `log_event(sys.stdout, "run_finished", request_id, subtype=message.subtype)`. Run it with your lab collector and find the `enduser.id` value on a span or event in the collector output. Write down whether it appears where you expected.

## Part E (added 2026-11) — `langfuse_config.py` and `genai_map.py`

Fully offline and free. Standard library only. Start from blank files. Both modules are pure functions. The GenAI conventions are Development status and the SDK mirrors only a few attributes under `gen_ai.*` names and emits no GenAI span names, so `genai_map.py` is your own translation layer, not a documented equivalence.

### E1 — `langfuse_config.py`

Write `build_langfuse_env(base_env, public_key, secret_key, region="eu")` and return a new `dict[str, str]`.

**Requirements**

1. Start from a copy of `base_env` (for example the output of `build_otel_env`). Do not change the dictionary you were given.
2. Set `OTEL_EXPORTER_OTLP_PROTOCOL` to `http/protobuf`, whatever `base_env` held.
3. Set `OTEL_EXPORTER_OTLP_ENDPOINT` by region: `eu` is `https://cloud.langfuse.com/api/public/otel`, `us` is `https://us.cloud.langfuse.com/api/public/otel`, `local` is `http://localhost:3000/api/public/otel`. Any other region raises `ValueError`. Only these three regions are supported by this exercise. Langfuse also has Japan and HIPAA endpoints; they are left out on purpose, not because they do not exist.
4. Set `OTEL_EXPORTER_OTLP_HEADERS` to `Authorization=Basic <base64 of public_key:secret_key>,x-langfuse-ingestion-version=4`.
5. An empty `public_key` or `secret_key` raises `ValueError`. The error message must not contain the key values.
6. Refuse content capture: raise `ValueError` if `base_env` has any key starting with `OTEL_LOG_`, or has `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` set to anything other than `NO_CONTENT`.

**Constraints:** the function takes keys as arguments and never reads the environment. No key appears in the file. The caller reads them from `os.environ`.

### E2 — `genai_map.py`

Write `to_genai_trace(spans)`. `spans` is a list of span dictionaries in the same shape as `fixtures.py`, all from one trace. Return a new list of dictionaries, one per mapped span, each with `span_id`, `parent_id`, `name`, `kind`, `status` and `attributes`.

**Requirements**

1. `claude_code.interaction` becomes name `invoke_agent`, kind `INTERNAL`, with `gen_ai.operation.name` set to `invoke_agent`. (There is no agent name in the data, so the name is just the operation.)
2. `claude_code.llm_request` becomes name `chat {model}` (or just `chat` if the span has no `model`), kind `CLIENT`, with `gen_ai.operation.name` `chat`, `gen_ai.provider.name` `anthropic`, `gen_ai.request.model` when known, `gen_ai.usage.output_tokens` from `output_tokens`, and `gen_ai.usage.input_tokens` following the Anthropic rule: `input_tokens` plus `cache_read_tokens` plus `cache_creation_tokens`, a missing count counting as 0. Add the input-token attribute only if `input_tokens` is present.
3. `claude_code.tool` becomes name `execute_tool {tool_name}`, kind `INTERNAL`, with `gen_ai.operation.name` `execute_tool` and `gen_ai.tool.name`.
4. `claude_code.tool.execution` and `claude_code.tool.blocked_on_user` are not mapped. They add no span of their own. But a failed execution (`success` false) puts `error.type` and status `ERROR` on its parent tool span. `error.type` is the span's `error_class`, or `_OTHER` if there is none. A failed `llm_request` (`success` false) gets the same `error.type` and status `ERROR`. Spans that did not fail have status `UNSET`.
5. Unknown span names (including your own `handle_request`) are skipped.
6. Content stays out: none of `gen_ai.input.messages`, `gen_ai.output.messages`, `gen_ai.system_instructions`, `gen_ai.tool.definitions`, `gen_ai.tool.call.arguments`, `gen_ai.tool.call.result` may ever appear in the output.
7. The input list and its dictionaries are not changed.

### Check it works

Save as `check_genai.py` and run it. The keys here are made-up test strings.

```python
import base64, json
from langfuse_config import build_langfuse_env
from genai_map import to_genai_trace
from fixtures import sp, SPANS

BASE = {"OTEL_EXPORTER_OTLP_PROTOCOL": "grpc", "OTEL_TRACES_EXPORTER": "otlp"}


def check(name, cond):
    assert cond, "FAIL " + name
    print("PASS", name)


# E1
e = build_langfuse_env(BASE, "pk-lf-test", "sk-lf-test")
check("E1 base untouched", BASE["OTEL_EXPORTER_OTLP_PROTOCOL"] == "grpc")
check("E2 http only", e["OTEL_EXPORTER_OTLP_PROTOCOL"] == "http/protobuf")
check("E3 eu endpoint", e["OTEL_EXPORTER_OTLP_ENDPOINT"] == "https://cloud.langfuse.com/api/public/otel")
check("E4 regions", build_langfuse_env(BASE, "a", "b", "us")["OTEL_EXPORTER_OTLP_ENDPOINT"].startswith("https://us.cloud.")
      and build_langfuse_env(BASE, "a", "b", "local")["OTEL_EXPORTER_OTLP_ENDPOINT"] == "http://localhost:3000/api/public/otel")
auth, ver = e["OTEL_EXPORTER_OTLP_HEADERS"].split(",")
check("E5 header", auth.startswith("Authorization=Basic ")
      and base64.b64decode(auth.removeprefix("Authorization=Basic ")).decode() == "pk-lf-test:sk-lf-test"
      and ver == "x-langfuse-ingestion-version=4")
for args in ((BASE, "", "sk"), (BASE, "pk", ""), (BASE, "pk", "sk", "mars"),
             ({"OTEL_LOG_USER_PROMPTS": "1"}, "pk", "sk"),
             ({"OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT": "SPAN_ONLY"}, "pk", "sk")):
    try:
        build_langfuse_env(*args)
        check("E6 reject " + str(args[1:]), False)
    except ValueError as ex:
        check("E6 reject " + str(args[1:]), "sk-lf" not in str(ex))
check("E7 NO_CONTENT allowed",
      "OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT" in build_langfuse_env(
          {**BASE, "OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT": "NO_CONTENT"}, "pk", "sk"))

# E2
trace = [s for s in SPANS if s["trace_id"] == "t1"] + [
    sp("t1", "a8", "a2", "claude_code.llm_request", 5000, model="m-test", success=True,
       input_tokens=10, cache_read_tokens=100, cache_creation_tokens=5, output_tokens=7, duration_ms=50),
]
before = json.dumps(trace, sort_keys=True)
out = {s["span_id"]: s for s in to_genai_trace(trace)}
check("G1 skipped spans", set(out) == {"a2", "a3", "a4", "a7", "a8"})
check("G2 agent span", out["a2"]["name"] == "invoke_agent" and out["a2"]["kind"] == "INTERNAL"
      and out["a2"]["attributes"]["gen_ai.operation.name"] == "invoke_agent")
check("G3 chat span", out["a8"]["name"] == "chat m-test" and out["a8"]["kind"] == "CLIENT"
      and out["a8"]["attributes"]["gen_ai.provider.name"] == "anthropic")
check("G4 anthropic token rule", out["a8"]["attributes"]["gen_ai.usage.input_tokens"] == 115
      and out["a8"]["attributes"]["gen_ai.usage.output_tokens"] == 7)
check("G5 no model, no tokens", out["a3"]["name"] == "chat" and "gen_ai.usage.input_tokens" not in out["a3"]["attributes"])
check("G6 tool span", out["a4"]["name"] == "execute_tool mcp__orders__lookup_order"
      and out["a4"]["attributes"]["gen_ai.tool.name"] == "mcp__orders__lookup_order")
check("G7 tool error from execution child", out["a4"]["status"] == "ERROR"
      and out["a4"]["attributes"]["error.type"] == "TimeoutError")
check("G8 healthy span unset", out["a3"]["status"] == "UNSET" and "error.type" not in out["a3"]["attributes"])
t3 = {s["span_id"]: s for s in to_genai_trace([s for s in SPANS if s["trace_id"] == "t3"])}
check("G9 failed model call", t3["c3"]["status"] == "ERROR" and t3["c3"]["attributes"]["error.type"] == "ApiError")
banned = {"gen_ai.input.messages", "gen_ai.output.messages", "gen_ai.system_instructions",
          "gen_ai.tool.definitions", "gen_ai.tool.call.arguments", "gen_ai.tool.call.result"}
check("G10 no content", all(not (banned & set(s["attributes"])) for s in out.values()))
check("G11 input untouched", json.dumps(trace, sort_keys=True) == before)
```

**After it passes, answer in your notes:** which of your `to_genai_trace` rules are documented facts (name patterns, kinds, the token rule), and which are your own conclusion (the span-to-span mapping, treating `cache_creation_tokens` as cache-write, `_OTHER` when `error_class` is absent)? If a future GenAI release renames an attribute, which line of your code changes?

## Part F (added 2026-11, deepening) — six small modules for sampling, propagation, histograms, cardinality, redaction and evaluation events

Fully offline and free. Standard library only. Start from blank files. Every module is a pure function or a small class, so it can be checked without a collector or a model. Each one is a teaching stand-in for something a real tool does. Where a rule below is **our rule** and not a documented fact, it says so. After the checks pass, answer the question at the end.

### F1 — `traceparent.py`

Write `parse_traceparent(header)` and `make_traceparent(trace_id, parent_id, sampled)`. The format is the W3C `traceparent` from lesson 3.14: `version-trace-id-parent-id-trace-flags`, lowercase hex.

1. `parse_traceparent` returns `{"version", "trace_id", "parent_id", "flags", "sampled"}`. `flags` is an `int`. `sampled` is a `bool`: the least significant bit of the flags.
2. It raises `ValueError` for: not a string; not exactly four fields; a version that is not two lowercase hex characters; version `ff`; a trace-id that is not 32 lowercase hex characters or is all zeros; a parent-id that is not 16 lowercase hex characters or is all zeros; flags that are not two lowercase hex characters.
3. Only version `00` is accepted by this exercise, so any other version raises `ValueError`. (Our rule: how receivers should treat other versions is not in `resources.md`.)
4. `make_traceparent` builds a version `00` header with flags `01` if `sampled` is true, `00` if not, and raises `ValueError` if the IDs are invalid. A header it builds must pass `parse_traceparent`.

### F2 — `sampling.py`

Write `head_keep(trace_id, ratio)`, `tail_keep(spans, ratio)` and `select_traces(spans, ratio)`.

1. `head_keep` decides from the trace ID alone, so the same ID always gets the same answer. Turn the last 8 hex characters of the trace ID into a number from 0 up to but not including 1 (divide by 2**32). Keep when that number is less than `ratio`. `ratio` outside 0.0 to 1.0 raises `ValueError`. (Our rule: this is a teaching stand-in for a ratio sampler, not the algorithm the SDK uses.)
2. `tail_keep(spans, ratio)` takes the span dictionaries of ONE trace. Each has `trace_id`, `status` and `attributes`. It keeps the trace if any span has status `"ERROR"`, or any span has `attributes["success"]` equal to `False` (a stand-in for the lesson's "different policy" on an attribute you set); otherwise it falls back to `head_keep` on the trace's ID. An empty list raises `ValueError`.
3. `select_traces(spans, ratio)` takes spans from many traces, groups them by `trace_id`, and returns the kept trace IDs in the order each trace was first seen. It must not change its input.

### F3 — `hist.py`

Write `bucket_counts(values, bounds)` and `percentile_bound(counts, bounds, q)`. This is the histogram idea from lesson 3.11.

1. `bounds` is a strictly ascending list. Otherwise raise `ValueError`.
2. `bucket_counts` returns `len(bounds) + 1` counts. Bucket `i` holds values `v` with `bounds[i-1] < v <= bounds[i]`: the upper bound is inclusive and the lower bound exclusive. The first bucket has no lower bound, and the last bucket holds everything above the last bound.
3. `percentile_bound` returns the upper bound of the first bucket where the running total reaches `q` times the total count. A value in the last bucket gives `float("inf")`. No values at all gives `None`. `q` must satisfy `0 < q <= 1`, and `len(counts)` must equal `len(bounds) + 1`, or raise `ValueError`. Allow a tiny rounding margin (1e-9) when comparing, so that `0.95 * 100` cannot push a result into the next bucket by floating-point error.

### F4 — `labels.py`

Write `safe_metric_attributes(attrs)` and `CardinalityLimiter`. This is lesson 3.15.

1. `safe_metric_attributes` returns a copy of `attrs` if every key is in the allowed set `{"outcome", "model", "tool_name"}` and every value is a string. Otherwise `ValueError`. The message must name the offending key and say to put it on a span or log line instead.
2. `CardinalityLimiter(limit=2000)` has `record(attrs)`. It remembers each distinct attribute combination (key order does not matter). A combination seen before, or new while fewer than `limit` are remembered, is returned unchanged. A new combination once `limit` are remembered is folded: return `{"otel.metric.overflow": True}` and add one to the attribute `overflow_count`. `limit` below 1 raises `ValueError`. Also keep a public attribute `limit`. (Our rule: the concepts page gives the default 2000 and the overflow marker; whether the real SDK counts the overflow point inside the limit is not stated.)

### F5 — `redact.py`

Write `redact(attrs, blocked_key_patterns=(), blocked_values=())`. This is a stand-in for the Collector's `redaction` processor (lesson 4, "Inside the Collector").

1. Return a new dictionary. Never change `attrs`.
2. If a key fully matches any regular expression in `blocked_key_patterns` (use `re.fullmatch`), its value becomes the string `"****"`, whatever the value's type.
3. Otherwise, if the value is a string, replace every match of each regular expression in `blocked_values` with `"****"`. Other values pass through unchanged.
4. (Our rule: the real processor's matching rule and mask text were not read in the README. Yours only needs to follow this list.)

### F6 — `evalevent.py`

Write `evaluation_event(...)` and `exception_event(...)`. These are the GenAI events from lesson 3.16.

1. `evaluation_event(name, score_value=None, label=None, explanation=None, span_id=None, response_id=None)` returns `{"name": "gen_ai.evaluation.result", "parent_span_id": span_id, "attributes": {...}}`. The attributes use `gen_ai.evaluation.name`, `gen_ai.evaluation.score.value` (a float), `gen_ai.evaluation.score.label`, `gen_ai.evaluation.explanation` and `gen_ai.response.id`, and a key appears only if its value was given.
2. An empty `name` raises `ValueError`. If there is no `span_id`, a `response_id` is required, or raise `ValueError` (the lesson: the event should be parented to the span being evaluated, and if you have no span ID set `gen_ai.response.id`).
3. A `label` must be a string of at most 20 characters with no spaces, because the label should be low-cardinality. Otherwise `ValueError`. (Our rule for the exact limit.)
4. `exception_event(exc_type=None, message=None, stacktrace=None)` returns `{"name": "gen_ai.client.operation.exception", "severity_number": 13, "severity_text": "WARN", "attributes": {...}}` with `exception.type`, `exception.message` and `exception.stacktrace` only when given. At least one of type and message is required, or `ValueError`. (The conventions make each of the two conditionally required when the other is absent.)

### Check it works

Save as `check_depth.py` and run it. Every line must start with `PASS`.

```python
import json, random
from traceparent import parse_traceparent, make_traceparent
from sampling import head_keep, tail_keep, select_traces
from hist import bucket_counts, percentile_bound
from labels import safe_metric_attributes, CardinalityLimiter
from redact import redact
from evalevent import evaluation_event, exception_event


def check(name, cond):
    assert cond, "FAIL " + name
    print("PASS", name)


def raises(fn, *args, **kwargs):
    try:
        fn(*args, **kwargs)
    except ValueError:
        return True
    return False


# F1
TID, PID = "4bf92f3577b34da6a3ce929d0e0e4736", "00f067aa0ba902b7"
H = f"00-{TID}-{PID}-01"
p = parse_traceparent(H)
check("F1a spec example", p["version"] == "00" and p["trace_id"] == TID and p["parent_id"] == PID
      and p["flags"] == 1 and p["sampled"] is True)
check("F1b not sampled", parse_traceparent(f"00-{TID}-{PID}-00")["sampled"] is False)
check("F1c flag bit", parse_traceparent(f"00-{TID}-{PID}-03")["sampled"] is True
      and parse_traceparent(f"00-{TID}-{PID}-02")["sampled"] is False)
check("F1d length 55", len(H) == 55)
BAD = [f"00-{'0' * 32}-{PID}-01", f"00-{TID}-{'0' * 16}-01", f"00-{TID.upper()}-{PID}-01",
       f"ff-{TID}-{PID}-01", f"01-{TID}-{PID}-01", f"00-{TID}-{PID}", f"00-{TID[:-1]}-{PID}-01",
       f"00-{TID}-{PID}-0g", f"00-{TID}-{PID}-1", ""]
for n, b in enumerate(BAD):
    check(f"F1e reject {n}", raises(parse_traceparent, b))
check("F1f make", make_traceparent(TID, PID, True) == H and make_traceparent(TID, PID, False).endswith("-00"))
check("F1g make rejects bad ids", raises(make_traceparent, "0" * 32, PID, True))

# F2
LOW, HIGH = "0" * 24 + "00000000", "0" * 24 + "ffffffff"


def mk(tid, status="UNSET", **attrs):
    return {"trace_id": tid, "status": status, "attributes": attrs}


check("F2a low id kept", head_keep(LOW, 0.1) and not head_keep(LOW, 0.0))
check("F2b high id dropped", not head_keep(HIGH, 0.1) and head_keep(HIGH, 1.0) and not head_keep(HIGH, 0.5))
check("F2c bad ratio", raises(head_keep, LOW, 1.5) and raises(head_keep, LOW, -0.1))
check("F2d error kept though head drops", tail_keep([mk(HIGH, "ERROR")], 0.1))
check("F2e success false kept", tail_keep([mk(HIGH), mk(HIGH, success=False)], 0.1))
check("F2f healthy follows head", tail_keep([mk(LOW)], 0.1) and not tail_keep([mk(HIGH)], 0.1))
check("F2g empty trace", raises(tail_keep, [], 0.1))
A, B, C = "0" * 24 + "fffffff0", "0" * 24 + "fffffff1", "0" * 24 + "00000001"
spans = [mk(A), mk(B), mk(C), mk(A, "ERROR")]
before = json.dumps(spans, sort_keys=True)
check("F2h select in first-seen order", select_traces(spans, 0.1) == [A, C])
check("F2i input untouched", json.dumps(spans, sort_keys=True) == before)
rng = random.Random(7)
traces = [mk(f"{rng.getrandbits(128):032x}", "ERROR" if i % 10 == 0 else "UNSET") for i in range(1000)]
head = [t for t in traces if head_keep(t["trace_id"], 0.1)]
check("F2j head keeps about 10 percent", 50 <= len(head) <= 150)
check("F2k head loses failures", len([t for t in head if t["status"] == "ERROR"]) < 100)
kept = set(select_traces(traces, 0.1))
check("F2l tail keeps every failure", all(t["trace_id"] in kept for t in traces if t["status"] == "ERROR"))

# F3
BOUNDS = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60]
vals = [1.0] * 95 + [30.0] * 5
c = bucket_counts(vals, BOUNDS)
check("F3a counts", len(c) == 13 and c[6] == 95 and c[10] == 5 and sum(c) == 100)
check("F3b boundary rule", bucket_counts([1.0], [1.0, 2.0]) == [1, 0, 0]
      and bucket_counts([1.0000001], [1.0, 2.0]) == [0, 1, 0])
check("F3c overflow bucket", bucket_counts([100], [1, 2]) == [0, 0, 1])
check("F3d p50 p95 p99", percentile_bound(c, BOUNDS, 0.5) == 1 and percentile_bound(c, BOUNDS, 0.95) == 1
      and percentile_bound(c, BOUNDS, 0.99) == 30)
check("F3e mean hides the tail", abs(sum(vals) / len(vals) - 2.45) < 1e-9)
check("F3f overflow and empty", percentile_bound([0, 0, 1], [1, 2], 1.0) == float("inf")
      and percentile_bound([0, 0, 0], [1, 2], 0.5) is None)
check("F3g bad input", raises(bucket_counts, [1], [2, 1]) and raises(percentile_bound, [1, 2], [1, 2], 0.5)
      and raises(percentile_bound, c, BOUNDS, 0))

# F4
check("F4a allowed", safe_metric_attributes({"outcome": "error", "model": "m"}) == {"outcome": "error", "model": "m"})
check("F4b rejected key", raises(safe_metric_attributes, {"run_id": "r-1"})
      and raises(safe_metric_attributes, {"outcome": "ok", "session.id": "s"}))
check("F4c non-string", raises(safe_metric_attributes, {"outcome": 1}))
try:
    safe_metric_attributes({"run_id": "r-1"})
    msg = ""
except ValueError as ex:
    msg = str(ex)
check("F4d message names the key", "run_id" in msg)
lim = CardinalityLimiter(limit=3)
firsts = [lim.record({"u": str(i)}) for i in range(3)]
check("F4e within limit", firsts == [{"u": "0"}, {"u": "1"}, {"u": "2"}] and lim.overflow_count == 0)
check("F4f overflow point", lim.record({"u": "3"}) == {"otel.metric.overflow": True} and lim.overflow_count == 1)
check("F4g known combination still reported", lim.record({"u": "1"}) == {"u": "1"} and lim.overflow_count == 1)
one = CardinalityLimiter(limit=1)
one.record({"a": "1", "b": "2"})
check("F4h key order irrelevant", one.record({"b": "2", "a": "1"}) == {"b": "2", "a": "1"} and one.overflow_count == 0)
check("F4i defaults", CardinalityLimiter().limit == 2000 and raises(CardinalityLimiter, 0))

# F5
attrs = {"api_token": "abc", "user.note": "card 1234567890123456 ok", "tool_name": "x", "count": 5}
snapshot = json.dumps(attrs, sort_keys=True)
out = redact(attrs, [".*token.*", ".*api_key.*"], [r"\b\d{16}\b"])
check("F5a redaction", out == {"api_token": "****", "user.note": "card **** ok", "tool_name": "x", "count": 5})
check("F5b patterns are anchored", redact({"api_token": "abc"}, ["token"]) == {"api_token": "abc"})
check("F5c masks non-string values on a key match", redact({"token": 5}, ["token"]) == {"token": "****"})
check("F5d input untouched", json.dumps(attrs, sort_keys=True) == snapshot and out is not attrs)
check("F5e no patterns, plain copy", redact(attrs) == attrs and redact(attrs) is not attrs)

# F6
e = evaluation_event("Relevance", 0.4, "fail", "off topic", span_id="a2")
check("F6a event", e["name"] == "gen_ai.evaluation.result" and e["parent_span_id"] == "a2"
      and e["attributes"] == {"gen_ai.evaluation.name": "Relevance", "gen_ai.evaluation.score.value": 0.4,
                              "gen_ai.evaluation.score.label": "fail", "gen_ai.evaluation.explanation": "off topic"})
e2 = evaluation_event("Relevance", 1, response_id="msg_123")
check("F6b response id fallback", e2["parent_span_id"] is None
      and e2["attributes"]["gen_ai.response.id"] == "msg_123"
      and isinstance(e2["attributes"]["gen_ai.evaluation.score.value"], float))
check("F6c needs a parent or a response id", raises(evaluation_event, "Relevance", 0.4))
check("F6d name required", raises(evaluation_event, "", 0.4, span_id="a2"))
check("F6e label low cardinality", raises(evaluation_event, "R", 0.4, "the answer was not on topic at all", span_id="a2"))
x = exception_event("TimeoutError", "tool timed out")
check("F6f exception event", x["name"] == "gen_ai.client.operation.exception" and x["severity_number"] == 13
      and x["severity_text"] == "WARN"
      and x["attributes"] == {"exception.type": "TimeoutError", "exception.message": "tool timed out"})
check("F6g needs type or message", exception_event(message="m")["attributes"] == {"exception.message": "m"}
      and raises(exception_event))
```

**Expected:** 56 lines, every one starting with `PASS`. The first lines are `PASS F1a spec example` and `PASS F1b not sampled`. The last line is `PASS F6g needs type or message`. A failed assert names the check, and a failed assert is a bug in your code, not in the checks.

**After it passes, answer in your notes:**

1. Which of these rules are documented facts (the `traceparent` layout, the sampled bit, the default limit of 2000 and the overflow marker, the histogram bound rule, the event and attribute names) and which are our rules (the head-keep arithmetic, `success is False` as a tail-keep rule, the allowed label set, the mask text)?
2. Your `tail_keep` keeps traces where a span has `status == "ERROR"`. In lab step 6 your own root span stayed `UNSET` when a tool failed. Which span in a real trace would you have to check, and what unconfirmed fact does your rule depend on?
3. `CardinalityLimiter` and `safe_metric_attributes` both guard cardinality. Which one prevents the problem and which one only contains it? Where does the run ID go instead?

## Stretch (no new facts needed)

- Add a `--request-id` command line option to `diagnose.py` that loads spans from a JSON file and prints the result as one line of JSON.
- Add a verdict for a failure in your own span: if the root span's status is `ERROR`, say so in an extra key. Explain why it must not replace the agent-span checks.

When done, grade yourself with `rubric.md`, then read `solution.md`.
