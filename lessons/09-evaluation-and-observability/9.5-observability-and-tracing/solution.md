Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 9.5 Solutions

These are learning-prototype reference answers. Compare decisions, not wording.

---

## Exercise

### Part A — `otel_config.py`

```python
from urllib.parse import quote


def build_otel_env(endpoint, service_name, user_id=None, tenant_id=None, extra=None):
    if not endpoint:
        raise ValueError("endpoint is required")
    if not service_name:
        raise ValueError("service_name is required")

    env = {
        "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
        "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
        "OTEL_TRACES_EXPORTER": "otlp",
        "OTEL_METRICS_EXPORTER": "otlp",
        "OTEL_LOGS_EXPORTER": "otlp",
        "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
        "OTEL_EXPORTER_OTLP_ENDPOINT": endpoint,
        "OTEL_SERVICE_NAME": service_name,
        "OTEL_TRACES_EXPORT_INTERVAL": "1000",
        "OTEL_LOGS_EXPORT_INTERVAL": "1000",
        "OTEL_METRIC_EXPORT_INTERVAL": "1000",
        "CLAUDE_CODE_OTEL_DIAG_STDERR": "1",
    }

    pairs = []
    if user_id is not None:
        pairs.append("enduser.id=" + quote(user_id, safe=""))
    if tenant_id is not None:
        pairs.append("tenant.id=" + quote(tenant_id, safe=""))
    if pairs:
        env["OTEL_RESOURCE_ATTRIBUTES"] = ",".join(pairs)

    for key, value in (extra or {}).items():
        if key.startswith("OTEL_LOG_"):
            raise ValueError(f"{key} is a content flag; not allowed here")
        if not isinstance(value, str):
            raise ValueError(f"{key}: values must be strings")
        if value == "console":
            raise ValueError(f"{key}: the console exporter breaks the SDK message channel")
        env[key] = value
    return env
```

**Reasoning**

- Every value is a string because environment variables are strings (lesson section 5).
- `quote(value, safe="")` encodes commas, spaces and equals signs. Without `safe=""`, `quote` leaves `/` unencoded, which is not what you want for an attribute value. The lesson names `quote` and the reserved characters (section 6, mistake 11).
- The content flags are refused in this one function so that nobody can switch them on by accident in a shared helper. If a team later needs one, it should be a deliberate decision with an approved pipeline, not an entry in `extra`.
- `console` is refused because it writes to standard output, the SDK's message channel (mistake 1).
- The function is pure. It reads no environment and holds no token, so it is testable offline and has nothing secret to leak. A hosted backend's token would be added at deploy time through the environment, not in this file.

### Part B — `structured_log.py`

```python
import json

BANNED_FIELDS = {"prompt", "tool_output", "api_key", "authorization"}


def log_event(stream, event, run_id, **fields):
    if not run_id:
        raise ValueError("run_id is required so the line can be joined")
    bad = BANNED_FIELDS & set(fields)
    if bad:
        raise ValueError(f"fields not allowed in logs: {sorted(bad)}")
    record = {"event": event, "run_id": run_id, **fields}
    stream.write(json.dumps(record) + "\n")
```

**Reasoning**

- Both checks happen before the write, so a rejected call writes nothing (check B3).
- `json.dumps` escapes newlines inside strings, so one record is always one line.
- The ID requirement is lesson mistake 12: a line with no ID cannot be found among the lines of other runs.
- Banning content fields echoes the lesson's default: telemetry is structural, and prompt text and tool output are opt-in. A log is also a store of data.

### Part C — `diagnose.py`

```python
FAIL_NAMES = ("claude_code.llm_request", "claude_code.tool.execution",
              "claude_code.tool.blocked_on_user")
TIMED = ("claude_code.llm_request", "claude_code.tool.execution")


def _empty(verdict, trace_id=None):
    return {"verdict": verdict, "trace_id": trace_id, "cause": None, "slowest": None}


def _failure(span, by_id):
    name, a = span["name"], span["attributes"]
    if name == "claude_code.llm_request" and a.get("success") is False:
        kind, tool_name = "model_request", None
    elif name == "claude_code.tool.execution" and a.get("success") is False:
        kind = "tool_error"
        tool_name = by_id.get(span["parent_id"], {}).get("attributes", {}).get("tool_name")
    elif name == "claude_code.tool.blocked_on_user" and a.get("decision") in ("reject", "cancelled"):
        kind = "permission_denied"
        tool_name = by_id.get(span["parent_id"], {}).get("attributes", {}).get("tool_name")
    else:
        return None
    return {"kind": kind, "span": name, "tool_name": tool_name,
            "error": a.get("error"), "error_class": a.get("error_class")}


def diagnose(spans, request_id):
    roots = [s for s in spans
             if s["parent_id"] is None and s["attributes"].get("request.id") == request_id]
    if not roots:
        return _empty("not_found")
    trace_id = roots[0]["trace_id"]
    trace = [s for s in spans if s["trace_id"] == trace_id]
    if not any(s["name"] == "claude_code.interaction" for s in trace):
        return _empty("no_agent_spans", trace_id)

    by_id = {s["span_id"]: s for s in trace}
    cause = None
    for s in sorted(trace, key=lambda s: s["start_ms"]):
        cause = _failure(s, by_id)
        if cause:
            break

    timed = [s for s in trace if s["name"] in TIMED and "duration_ms" in s["attributes"]]
    slowest = None
    if timed:
        top = max(timed, key=lambda s: s["attributes"]["duration_ms"])
        slowest = {"span": top["name"], "duration_ms": top["attributes"]["duration_ms"]}

    return {"verdict": "failed" if cause else "ok", "trace_id": trace_id,
            "cause": cause, "slowest": slowest}
```

**Reasoning**

- The root's own `status` is never read. In `r-100` it is `UNSET` and the run failed. This is mistake 8: a tool error is handled inside the agent and does not raise in your code.
- Failures are found by span name and the documented attributes (`success`, `decision`, `error`, `error_class`, `tool_name`). Those are beta names, so they sit in two constants at the top. When a release renames one, there is one place to change (mistake 13).
- `sorted(..., key=start_ms)` gives the earliest failure. Later failures are often results of the first one. `r-600` checks this because its list is out of order.
- The tool name is read from the parent `claude_code.tool` span, as the lesson says. The execution span does not carry it in this data.
- `slowest` skips `claude_code.tool` and `claude_code.interaction`. A parent contains its children, so it always has the largest time and would hide the real slow step.
- `no_agent_spans` is the symptom of mistake 6. It is a separate verdict so the caller does not read "no failure found" as "healthy".
- Nothing mutates the input: only new lists and dicts are built.
- `error` and `error_class` are read with `.get`, so they come back as `None` when absent. On real data, `error` is by default only a category, the full message needs `OTEL_LOG_TOOL_DETAILS=1`, and `error_class` needs Claude Code v2.1.268+. The fixtures show full messages only for readability.
- That `success` is false on a failed tool is expected, not confirmed by the docs. Check it against your lab step 6 and 7 notes before you trust this function on real spans. `reject` as a denial is this exercise's rule; the docs source `cancelled` and that rejected calls produce no tool result.

**Design notes on trade-offs**

- A real backend returns spans through its own query API. This function takes plain dictionaries so that the logic can be checked offline. The lesson does not show a backend query API, so none is used.
- A trace shows one run. This function answers "why did this run fail", not "how often". That is a metric question.

### Part D

Expected: the `enduser.id` and `tenant.id` values appear as resource-level attributes in the collector output. If they do not appear where you looked, note it. The brief says they are applied through `OTEL_RESOURCE_ATTRIBUTES` and that the events form a per-user audit trail, but not exactly where the collector prints them.

### Part E (added 2026-11) — `langfuse_config.py`

```python
import base64

ENDPOINTS = {
    "eu": "https://cloud.langfuse.com/api/public/otel",
    "us": "https://us.cloud.langfuse.com/api/public/otel",
    "local": "http://localhost:3000/api/public/otel",
}
CAPTURE = "OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT"


def build_langfuse_env(base_env, public_key, secret_key, region="eu"):
    if region not in ENDPOINTS:
        raise ValueError(f"unknown region {region!r}; use one of {sorted(ENDPOINTS)}")
    if not public_key or not secret_key:
        raise ValueError("both Langfuse keys are required")
    for key, value in base_env.items():
        if key.startswith("OTEL_LOG_"):
            raise ValueError(f"{key} is a content flag; not allowed here")
        if key == CAPTURE and value != "NO_CONTENT":
            raise ValueError(f"{CAPTURE} must stay NO_CONTENT")

    token = base64.b64encode(f"{public_key}:{secret_key}".encode()).decode()
    env = dict(base_env)
    env["OTEL_EXPORTER_OTLP_PROTOCOL"] = "http/protobuf"
    env["OTEL_EXPORTER_OTLP_ENDPOINT"] = ENDPOINTS[region]
    env["OTEL_EXPORTER_OTLP_HEADERS"] = (
        f"Authorization=Basic {token},x-langfuse-ingestion-version=4"
    )
    return env
```

**Reasoning**

- Protocol is forced, not defaulted. Langfuse does not support gRPC, so a `grpc` value left in `base_env` would produce a silent failure (lesson mistake 15). Overriding is safer than trusting the caller.
- The endpoints are a constant table, in one place, like the span names in `diagnose.py`.
- The ingestion-version header is included because without it directly ingested data can take up to 10 minutes to appear, which looks like a failure.
- The error messages name the problem and never the key values. A secret in an exception message ends up in logs.
- The keys are arguments. The function reads no environment, so it is testable with made-up strings and no secret lives in the file. The caller does `os.environ["LANGFUSE_PUBLIC_KEY"]` at deploy time.
- Content capture is refused in the same way the config builder refuses `OTEL_LOG_*`. `NO_CONTENT` is the default, so setting it explicitly is allowed.
- `dict(base_env)` copies, so the caller's dictionary is not changed.
- The lesson did not test whether the CLI's exporter works against Langfuse. This function builds the documented values only. The lab step 12 is where you find out.

### Part E (added 2026-11) — `genai_map.py`

```python
INTERACTION = "claude_code.interaction"
LLM = "claude_code.llm_request"
TOOL = "claude_code.tool"
EXECUTION = "claude_code.tool.execution"


def _status(attrs, out):
    if attrs.get("success") is False:
        out["attributes"]["error.type"] = attrs.get("error_class") or "_OTHER"
        out["status"] = "ERROR"


def to_genai_trace(spans):
    by_id = {}
    for s in spans:
        a = s["attributes"]
        if s["name"] == INTERACTION:
            name, kind, ga = "invoke_agent", "INTERNAL", {"gen_ai.operation.name": "invoke_agent"}
        elif s["name"] == LLM:
            model = a.get("model")
            ga = {"gen_ai.operation.name": "chat", "gen_ai.provider.name": "anthropic"}
            if model:
                ga["gen_ai.request.model"] = model
            if "output_tokens" in a:
                ga["gen_ai.usage.output_tokens"] = a["output_tokens"]
            if "input_tokens" in a:
                ga["gen_ai.usage.input_tokens"] = (
                    a["input_tokens"] + a.get("cache_read_tokens", 0) + a.get("cache_creation_tokens", 0)
                )
            name, kind = (f"chat {model}" if model else "chat"), "CLIENT"
        elif s["name"] == TOOL:
            tool = a.get("tool_name")
            ga = {"gen_ai.operation.name": "execute_tool"}
            if tool:
                ga["gen_ai.tool.name"] = tool
            name, kind = (f"execute_tool {tool}" if tool else "execute_tool"), "INTERNAL"
        else:
            continue
        out = {"span_id": s["span_id"], "parent_id": s["parent_id"], "name": name,
               "kind": kind, "status": "UNSET", "attributes": ga}
        if s["name"] == LLM:
            _status(a, out)
        by_id[s["span_id"]] = out

    for s in spans:
        if s["name"] == EXECUTION and s["parent_id"] in by_id:
            _status(s["attributes"], by_id[s["parent_id"]])
    return list(by_id.values())
```

**Reasoning**

- Names and kinds follow the sourced patterns: `{operation} {model}` for a model call (kind `CLIENT`), `execute_tool {tool name}` (kind `INTERNAL`), `invoke_agent` with no agent name (kind `INTERNAL`). `gen_ai.provider.name` is `anthropic` for Anthropic.
- The token rule is the documented Anthropic one: Anthropic reports cache reads and writes separately, so the GenAI input count is the sum of the three. Mapping `cache_creation_tokens` to the cache-write count is an inference. If the sum is wrong for your data, that is the line to change.
- The tool span is built from `claude_code.tool` because `tool_name` lives only there. The `execution` child is used only to learn whether the tool failed, joined by parent ID. That is the choice the lab step 11 asks you to make.
- `error.type` uses `error_class` when present and the documented fallback `_OTHER` otherwise. `error_class` needs Claude Code v2.1.268+, so the fallback matters on real data. The failure test `success is False` carries the same unconfirmed assumption as `diagnose.py`: that a failed tool shows `success` false. Check it against your lab notes.
- The six content attributes are never written. Content capture is opt-in in the conventions, and a translation layer should not be the place that turns it on.
- Mapped spans keep their original `parent_id`. If a parent is skipped (for example your own `handle_request`), the child points at a span that is not in the output. A real exporter would need to re-parent; this exercise does not ask for it.
- This is a hand translation, not a documented equivalence. The conventions are Development status, so names may change. The names sit in a few constants and string literals at the top, so an upgrade changes one place.

### Part F (added 2026-11, deepening) — six small modules

Not run by the content team. Compare decisions, not wording. Several rules are our rules (the exercise says which); the reasoning notes repeat that.

#### F1 — `traceparent.py`

```python
import re


def _is_hex(text, length):
    return len(text) == length and re.fullmatch(r"[0-9a-f]+", text) is not None


def parse_traceparent(header):
    if not isinstance(header, str):
        raise ValueError("traceparent must be a string")
    parts = header.split("-")
    if len(parts) != 4:
        raise ValueError("traceparent needs four fields separated by '-'")
    version, trace_id, parent_id, flags = parts
    if not _is_hex(version, 2) or version == "ff":
        raise ValueError("invalid version")
    if version != "00":
        raise ValueError("only version 00 is supported here")
    if not _is_hex(trace_id, 32) or trace_id == "0" * 32:
        raise ValueError("trace-id must be 32 lowercase hex characters and not all zeros")
    if not _is_hex(parent_id, 16) or parent_id == "0" * 16:
        raise ValueError("parent-id must be 16 lowercase hex characters and not all zeros")
    if not _is_hex(flags, 2):
        raise ValueError("trace-flags must be 2 lowercase hex characters")
    value = int(flags, 16)
    return {"version": version, "trace_id": trace_id, "parent_id": parent_id,
            "flags": value, "sampled": bool(value & 1)}


def make_traceparent(trace_id, parent_id, sampled):
    header = f"00-{trace_id}-{parent_id}-{'01' if sampled else '00'}"
    parse_traceparent(header)  # raises ValueError if an ID is invalid
    return header
```

**Reasoning**

- Each field is checked for exact length and for lowercase hex with `re.fullmatch`. `str.isalnum` or `int(x, 16)` alone would accept uppercase and short values. The test for `TID.upper()` is the one that catches that.
- The all-zero IDs and version `ff` are the three invalid values the W3C text names (lesson 3.14). The total length of 55 for version `00` follows from the field lengths and the three dashes, so it needs no separate check.
- `sampled` is the least significant bit, so flags `03` are sampled and `02` are not. A check that compared the string to `"01"` would fail on `03`.
- Only version `00` is accepted. That is a deliberate narrowing: how receivers treat higher versions is not in `resources.md`, so the code does not pretend to know.
- `make_traceparent` builds the string and then parses it, so a header it returns can always be read back, and bad IDs fail in one place.
- Why it matters: when you pass `TRACEPARENT` yourself in `env`, you skip the SDK's automatic injection (lesson 3.8). A malformed value is ignored by receivers, so the symptom is again "the agent is in another trace" (mistake 6) with no error message.

#### F2 — `sampling.py`

```python
def head_keep(trace_id, ratio):
    if not 0.0 <= ratio <= 1.0:
        raise ValueError("ratio must be between 0.0 and 1.0")
    return int(trace_id[-8:], 16) / 0x100000000 < ratio


def tail_keep(spans, ratio):
    if not spans:
        raise ValueError("a trace needs at least one span")
    for s in spans:
        if s["status"] == "ERROR" or s["attributes"].get("success") is False:
            return True
    return head_keep(spans[0]["trace_id"], ratio)


def select_traces(spans, ratio):
    groups = {}
    for s in spans:
        groups.setdefault(s["trace_id"], []).append(s)  # dicts keep first-seen order
    return [tid for tid, group in groups.items() if tail_keep(group, ratio)]
```

**Reasoning**

- `head_keep` uses only the trace ID, so it is deterministic: every service that sees the same ID reaches the same decision, and whole traces are kept or dropped together (the consistent probability idea from lesson 3.12). It cannot look at status, because at that moment the run has no outcome. The statistical checks F2j and F2k show the consequence: about 10% kept, and most failures lost.
- `tail_keep` looks at the whole trace, then decides. Errors first, then the head rule as the fallback for the healthy ones. This is the shape of the Collector's `status_code` policy plus a `probabilistic` policy.
- `success is False` (not `== False` and not `not success`) so that a span with no `success` attribute does not count as failed. That is the Quality gap the rubric lists for loose comparisons.
- The decision depends on the failure being visible in a span. In lab step 6 the root stayed `UNSET`. Whether the SDK's tool span is `ERROR` on an `is_error` return is not confirmed. If it is not, this rule, like the Collector's `status_code` policy, would miss the run, and you would key on an attribute you set yourself (that idea is the content team's, untested).
- `select_traces` builds new lists and never touches its input. A real tail sampler holds the whole trace in memory until `decision_wait` passes and needs all spans on one instance (lesson 3.12). This function hides that cost, which is why it is a stand-in.

#### F3 — `hist.py`

```python
from bisect import bisect_left


def _check_bounds(bounds):
    if any(b2 <= b1 for b1, b2 in zip(bounds, bounds[1:])):
        raise ValueError("bounds must be strictly ascending")


def bucket_counts(values, bounds):
    _check_bounds(bounds)
    counts = [0] * (len(bounds) + 1)
    for v in values:
        counts[bisect_left(bounds, v)] += 1  # first bound >= v: upper bound inclusive
    return counts


def percentile_bound(counts, bounds, q):
    _check_bounds(bounds)
    if not 0 < q <= 1:
        raise ValueError("q must satisfy 0 < q <= 1")
    if len(counts) != len(bounds) + 1:
        raise ValueError("counts must have one more entry than bounds")
    total = sum(counts)
    if total == 0:
        return None
    target = q * total
    running = 0
    for i, c in enumerate(counts):
        running += c
        if running + 1e-9 >= target:
            return bounds[i] if i < len(bounds) else float("inf")
```

**Reasoning**

- `bisect_left` returns the first index whose bound is greater than or equal to the value. A value equal to a bound lands in that bound's bucket, which is the "upper bound inclusive, lower exclusive" rule from the data model (lesson 3.11). `bisect_right` would put it one bucket too high, which is the classic off-by-one.
- The last bucket has no upper bound, so a percentile that falls there is `inf`. Returning the last finite bound instead would hide the fact that the data went beyond your buckets. That is a design choice a reader should be able to see.
- The `1e-9` margin: `0.95 * 100` is `95.0` in floating point on most machines, but a `q` that looks equal to the cut point could produce `95.00000000000001`, push the answer to the next bucket and move your p95 from 1 to 30. A small margin is the cheap defence.
- The check pair F3d and F3e is the lesson in one picture: the mean is 2.45 s, the p50 and p95 bucket bounds are 1 s, and the p99 is 30 s. The average tells you nothing about the five slow runs. The SRE book's point is exactly that, and it also says to keep successful and failed requests apart (lab step 16 split the series by `outcome`).
- The answer is a bucket bound, not an exact percentile. A histogram only keeps counts per bucket, so the best a percentile can say is "at or below this bound". Finer bounds give a closer answer; that is what the `ExponentialHistogram`'s `scale` buys.

#### F4 — `labels.py`

```python
ALLOWED_METRIC_KEYS = {"outcome", "model", "tool_name"}


def safe_metric_attributes(attrs):
    for key, value in attrs.items():
        if key not in ALLOWED_METRIC_KEYS:
            raise ValueError(
                f"{key!r} is not an allowed metric label; "
                "put it on a span or log line instead")
        if not isinstance(value, str):
            raise ValueError(f"label {key!r} must be a string")
    return dict(attrs)


class CardinalityLimiter:
    def __init__(self, limit=2000):
        if limit < 1:
            raise ValueError("limit must be at least 1")
        self.limit = limit
        self.overflow_count = 0
        self._seen = set()

    def record(self, attrs):
        key = frozenset(attrs.items())
        if key in self._seen:
            return dict(attrs)
        if len(self._seen) >= self.limit:
            self.overflow_count += 1
            return {"otel.metric.overflow": True}
        self._seen.add(key)
        return dict(attrs)
```

**Reasoning**

- `safe_metric_attributes` prevents the problem: a per-run key cannot get in. `CardinalityLimiter` only contains it: past the limit the values are kept but the attributes are dropped, and "any query that filters or groups by an attribute on an overflowed metric undercounts" (lesson 3.15). Prevention is the better control, containment is the safety net.
- An allow-list beats a block-list here. A block-list of `run_id` and `session.id` misses the next ID someone invents. The error message tells the developer where the value should go: onto a span or a log line, where cardinality is not a hard limit.
- `frozenset(attrs.items())` makes key order irrelevant (check F4h). It needs hashable values, which is why `safe_metric_attributes` insists on strings.
- The ordering inside `record` matters: test for a known combination first, then for the limit. Known combinations must keep being reported after the limit is reached (F4g), otherwise one overflow would silence existing series.
- The 2000 default and the overflow marker are from the concepts page. Whether the real SDK counts the overflow point inside the limit is not stated, so this class does not claim to match it exactly. Your lab step 16 result (about 2000 series with an overflow point, or 2500 without) tells you what your SDK version does.

#### F5 — `redact.py`

```python
import re

MASK = "****"


def redact(attrs, blocked_key_patterns=(), blocked_values=()):
    key_res = [re.compile(p) for p in blocked_key_patterns]
    value_res = [re.compile(p) for p in blocked_values]
    out = {}
    for key, value in attrs.items():
        if any(r.fullmatch(key) for r in key_res):
            out[key] = MASK
        elif isinstance(value, str):
            for r in value_res:
                value = r.sub(MASK, value)
            out[key] = value
        else:
            out[key] = value
    return out
```

**Reasoning**

- Key patterns are matched with `fullmatch`, so `".*token.*"` is needed to catch `api_token`, while `"token"` alone is not. That is why the Collector example uses the `.*` form. A beginner who uses `re.search` on keys will mask `tool_name` the day somebody adds a `notes_token_count` key. Check F5b makes you decide.
- A key match masks the value whatever its type (F5c). A number under a key called `token` is still a secret.
- Value patterns replace only the matched part, so the rest of the text stays useful for debugging (`card **** ok`).
- The function builds a new dict. Mutating the caller's attributes would change the data the rest of the program still uses (F5d).
- This is a stand-in. The real `redaction` processor deletes attributes not in `allowed_keys`, hashes with `hash_function` if asked, and reports with `summary`; the text read did not give its matching rule or mask text. The point of the exercise is the lesson's design rule: redact once, centrally, in the Collector, and also keep the content flags off at the source. A function in your app is a second line of defence, not a replacement. For pure data, a pattern list also has gaps: a card number written with spaces does not match `\d{16}`. Say that out loud in your notes.

#### F6 — `evalevent.py`

```python
EVAL_EVENT = "gen_ai.evaluation.result"
EXC_EVENT = "gen_ai.client.operation.exception"


def evaluation_event(name, score_value=None, label=None, explanation=None,
                     span_id=None, response_id=None):
    if not name:
        raise ValueError("gen_ai.evaluation.name is required")
    if span_id is None and not response_id:
        raise ValueError("give the span_id to parent the event to, or a gen_ai.response.id")
    if label is not None and (not isinstance(label, str) or len(label) > 20 or " " in label):
        raise ValueError("label must be a short low-cardinality string such as 'pass'")
    attrs = {"gen_ai.evaluation.name": name}
    if score_value is not None:
        attrs["gen_ai.evaluation.score.value"] = float(score_value)
    if label is not None:
        attrs["gen_ai.evaluation.score.label"] = label
    if explanation:
        attrs["gen_ai.evaluation.explanation"] = explanation
    if response_id:
        attrs["gen_ai.response.id"] = response_id
    return {"name": EVAL_EVENT, "parent_span_id": span_id, "attributes": attrs}


def exception_event(exc_type=None, message=None, stacktrace=None):
    if not exc_type and not message:
        raise ValueError("exception.type or exception.message is required")
    attrs = {}
    if exc_type:
        attrs["exception.type"] = exc_type
    if message:
        attrs["exception.message"] = message
    if stacktrace:
        attrs["exception.stacktrace"] = stacktrace
    return {"name": EXC_EVENT, "severity_number": 13, "severity_text": "WARN", "attributes": attrs}
```

**Reasoning**

- The event name, the attribute names, severity WARN (13) and the "type or message" rule are from the GenAI events and exceptions pages (Development status, so they may change). They sit in two constants and a few literals, which is the one-place-to-change rule from earlier parts.
- The event should be parented to the span being evaluated. With no span ID, the `gen_ai.response.id` is how a backend can still find the call. So one of the two is required: an evaluation with neither cannot be joined to anything, the same flaw as a log line with no ID (mistake 12).
- The label limit of 20 characters with no spaces is our rule for "low-cardinality". The point it protects is that a score label such as `pass` has a handful of values, while a sentence has unlimited values. Put the sentence in `explanation`.
- `float(score_value)` so that an integer score still has the double type the convention names.
- The exception message "may contain sensitive information" (lesson 3.16). A real exporter should pass it through redaction (F5) before sending. The event builder does not hide it, and that is a gap to write in your security notes.
- The vendor-specific route (`create_score`, `create_dataset_item`) is in lab step 19. This function is the vendor-neutral twin.

**Answers to the three notes questions**

1. Documented: the `traceparent` layout and sampled bit, the 2000 default and overflow marker, the histogram bound rule, the event and attribute names, severity 13. Our rules: the head-keep arithmetic, `success is False` as a tail-keep rule, the allowed label set, the 20-character label limit, the mask text and the version-`00` narrowing.
2. A real tail rule has to check the SDK's tool span (and the model request span) for status `ERROR`. The unconfirmed fact is whether a tool that returns `is_error` or raises sets that status. Your lab step 6 and 7 notes and the step 18 count are the evidence. If it does not, key on an attribute you set yourself.
3. `safe_metric_attributes` prevents it, `CardinalityLimiter` only contains it. The run ID goes on a span attribute (`request.id`) and in a log field, never in a metric label or a span name.

---

## Debug task

### Fault 1 — no spans: the beta switch is missing

`OTEL_ENV` has `OTEL_TRACES_EXPORTER` but no `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA`.

**How to find it:** (symptom: log records and metric points arrive, no spans.) Logs and metrics arrive, so the master switch, the endpoint and the collector all work. Only the span signal is absent. Traces are the one signal with an extra switch.

**Fix:** add `"CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1"` to `OTEL_ENV`.

**Why:** tracing in the SDK is beta, and it needs both an exporter and the beta switch (lesson section 8, mistake 2). A missing master switch would have shown nothing at all (mistake 3), which does not match the symptom.

### Fault 2 — the agent is in another trace: `query()` runs outside the `with` block

The `async for ... query(...)` loop is dedented, so the `handle_request` span has already ended when `query()` is called. No span is active, so the SDK injects no `TRACEPARENT`, and `claude_code.interaction` becomes a root span.

**Fix:** put the `query()` loop inside the `with tracer.start_as_current_span("handle_request") as span:` block, and keep the empty-prompt branch inside it too:

```python
    with tracer.start_as_current_span("handle_request") as span:
        span.set_attribute("request.id", request_id)
        try:
            if not prompt.strip():
                raise ValueError("empty prompt")
        except ValueError as ex:
            span.record_exception(ex)
            span.set_status(Status(StatusCode.ERROR))
            print(json.dumps({"event": "rejected", "request_id": request_id,
                              "reason": str(ex)}))
            return None

        async for message in query(prompt=prompt, options=options):
            if isinstance(message, ResultMessage):
                print(json.dumps({"event": "run_finished",
                                  "request_id": request_id,
                                  "subtype": message.subtype}))
    return request_id
```

**Why:** the SDK injects `TRACEPARENT` and `TRACESTATE` only if a span is active at the call (section 3.8; mistake 6). The other cause listed there, setting `TRACEPARENT` yourself in `env`, is not present in this code.

### Fault 3 — recorded, not marked: `set_status` is missing

**How to find it:** the symptom is that a search for failed spans misses the request. Failed-span searches use span status. Print the `handle_request` span with the console exporter and read its `status` and `events`: an exception event is there, but the status is `UNSET`.

The `except` block calls `span.record_exception(ex)` and never `span.set_status(Status(StatusCode.ERROR))`. The exception event is attached, but the status stays `Unset`, which means "finished without error".

**Fix:** the added `span.set_status(Status(StatusCode.ERROR))` line in the code above. `Status` and `StatusCode` are already imported at the top.

**Why:** the docs recommend recording the exception and setting the status together (mistake 9). Searches and alerts for failed spans use the status. The exception event alone is only a detail on a span that still looks fine.

**Check after all three:** the `return None` inside the `with` block still ends the span cleanly, and the empty-prompt path never reaches `query()`, so it costs nothing.

### Bonus fault (added 2026-11) — Langfuse gets nothing: the protocol is gRPC

**How to find it:** the endpoint, path and header in `bonus_env` are all right, so go to the transport. The protocol is `grpc`, a valid value for the Claude Code setting (the Monitoring page lists `grpc`, `http/json` and `http/protobuf`), but Langfuse does not support gRPC ("gRPC is not supported yet"). Export errors are silent by default, so only the stderr diagnostics (`CLAUDE_CODE_OTEL_DIAG_STDERR=1`, Claude Code v2.1.179+) would show a rejected export.

**Fix:** set `"OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf"`.

**Why:** lesson section 8, mistake 15. A related cause with the same symptom is a missing `x-langfuse-ingestion-version=4` header, which only delays data by up to 10 minutes; do not mistake that delay for a failure.

**Not planted, but worth noting:** a tool that returns `is_error` will not make `handle_request` an error span, however well fault 3 is fixed. For that you read `claude_code.tool.execution` (mistake 8; `success` false there is expected, confirm it in the lab). That is what `diagnose.py` automates.

### Bonus fault B (added 2026-11, deepening) — three faults in the sampling and metrics script

**The three faults, with the symptom that points to each**

1. **A head sampler on a service where failed runs must be kept.** Symptom: `failed runs with a stored trace` is far below 20 (about 2 on average). The sampler is `TraceIdRatioBased(0.1)`. It decides when the root span is created, before the run has an outcome, so it drops about 90% of failed runs exactly as it drops healthy ones (mistake 17, lesson 3.12).
2. **The run ID in the span name.** Symptom: the number of distinct span names equals the number of stored traces, not 1. The name is `f"handle_request {run_id}"`. Span names should be "the most general string that identifies a (statistically) interesting class of Spans", with the variable part in attributes (mistake 18). The ID is already on the span as `request.id`, so the name adds nothing but cardinality.
3. **The run ID as a metric label.** Symptom: `metric series: 500` where two were expected. `runs.add(1, {"run_id": run_id, ...})` makes one series per run. At 500 runs the cost is storage and slow queries. Past the default limit of 2000 combinations, the values would fold into one overflow point and grouped queries would undercount (mistake 18, lesson 3.15).

**How to find them:** the printed numbers give each away. Fault 1 is the only one that changes how many failed traces exist. Fault 2 shows in the span names, and fault 3 in the series count. None of them raises an error; each fault is silent, which is why the script prints the numbers.

**The three changes, as before -> after pairs**

Each pair is one line in `debug.md`'s script. Edit that line in place; do not paste these into a file as one block.

```text
Fault 1 (import line):
  before: from opentelemetry.sdk.trace.sampling import TraceIdRatioBased
  after:  from opentelemetry.sdk.trace.sampling import ALWAYS_ON

Fault 1 (provider line):
  before: provider = TracerProvider(sampler=TraceIdRatioBased(0.1))
  after:  provider = TracerProvider(sampler=ALWAYS_ON)

Fault 2 (span line, inside the for loop):
  before: with tracer.start_as_current_span(f"handle_request {run_id}") as span:
  after:  with tracer.start_as_current_span("handle_request") as span:

Fault 3 (counter line, inside the for loop, after the with block):
  before: runs.add(1, {"run_id": run_id, "outcome": "error" if failed else "ok"})
  after:  runs.add(1, {"outcome": "error" if failed else "ok"})
```

Keep each line's original indentation. The "before" lines are copied from the script in `debug.md`.

**Fixed output**

```text
failed runs: 20
failed runs with a stored trace: 20
distinct span names: 1
metric series: 2
```

**Why these fixes**

- `ALWAYS_ON` is right at lab scale. At production volume, keeping everything may cost too much. The options from lesson 3.12 are head sampling (cheap, may drop the failed run), tail sampling in the Collector with a `status_code` ERROR policy (keeps failures, but stateful, needs all spans on one instance and a `decision_wait`), or a ratio sampler with an error rule. Whichever you pick, keep your own structured log line per run, so a failed run you sampled out is still findable by request ID.
- Whether the Claude CLI honours a sampler you set is not confirmed (lesson 3.12). A sampler in your own code affects only your own spans. So even a correct sampler in this script does not control the agent's `claude_code.*` spans.
- The request ID goes on the span as an attribute and in logs. The metric label is `outcome`, two values. If you want per-user numbers, they live on spans and events, not in metric labels.

**Not planted, but worth noting:** even with all three fixed, a span that your code never marks `ERROR` (as in the lab, where a tool failure leaves your own span `UNSET`) would not be kept by an error-based tail rule. The sampling decision is only as good as the status you set.
