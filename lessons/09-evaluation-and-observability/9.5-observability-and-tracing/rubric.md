# 9.5 Rubric — grade your own exercise

Use this on your `otel_config.py`, `structured_log.py` and `diagnose.py` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | The config has the master switch, the beta tracing switch and `otlp` for all three exporters, and every value is a string | Checks A1 to A4 |
| M3 | Resource attributes for user and tenant are percent-encoded | Check A6 |
| M4 | The config builder refuses `OTEL_LOG_*` keys and the `console` exporter | Check A8 |
| M5 | No secret, token or header is in any of your files. The API key is not in any file | Search your folder for `OTEL_EXPORTER_OTLP_HEADERS` and for any string that looks like a key. Do not type a real key into a search command |
| M6 | Every log line is one JSON object with a non-empty `run_id`; a missing ID or a content field is refused and nothing is written | Checks B1 to B3 |
| M7 | `diagnose` finds the trace from the request ID on the root span, and returns `not_found` when there is none | Checks C1, C10 |
| M8 | The decision never uses the root span's own status | Read the code: no read of `status`. Check C1 |
| M9 | Tool failures take the tool name from the parent `claude_code.tool` span | Check C2 |
| M10 | The earliest failure by `start_ms` is reported, from unsorted input | Check C9 |
| M11 | `slowest` ignores parent spans | Checks C4, C5 |
| M12 | An unlinked trace returns `no_agent_spans`, not `ok` | Check C8 |

### Added 2026-11 (Part E, `langfuse_config.py` and `genai_map.py`)

| # | Item | How to prove it |
|---|---|---|
| M13 | `check_genai.py` runs to the end and every line starts with `PASS` | Run it |
| M14 | The Langfuse env forces `http/protobuf`, uses the right endpoint per region, and builds `Authorization=Basic <base64 pk:sk>` plus the ingestion-version header | Checks E2 to E5 |
| M15 | No key is in any file, and no error message contains a key value | Read the code; check E6 |
| M16 | `OTEL_LOG_*` keys and any `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` value other than `NO_CONTENT` are refused | Checks E6, E7 |
| M17 | GenAI names, kinds and the Anthropic input-token sum are as in the lesson, and a failed tool puts `error.type` and `ERROR` on the tool span | Checks G2 to G9 |
| M18 | No content attribute is ever written, and the input is not changed | Checks G10, G11 |

### Added 2026-11, deepening (Part F, six small modules)

| # | Item | How to prove it |
|---|---|---|
| M19 | `check_depth.py` runs to the end and all 56 lines start with `PASS` | Run it |
| M20 | `parse_traceparent` accepts only valid version `00` headers (lowercase hex, 32 and 16 characters, no all-zero IDs, no `ff`), reads the sampled bit from the flags, and `make_traceparent` output parses back | Checks F1a to F1g |
| M21 | `head_keep` depends only on the trace ID; `tail_keep` keeps a trace with an `ERROR` span or `success` false and does not treat a missing `success` as a failure; `select_traces` keeps first-seen order and does not change its input | Checks F2a to F2l |
| M22 | The histogram uses upper-inclusive bounds, has an overflow bucket, returns `inf` for a value beyond the last bound and `None` when empty, and the p99 shows the tail that the mean hides | Checks F3a to F3g |
| M23 | A per-run key cannot become a metric label, and the limiter folds new combinations into `{"otel.metric.overflow": True}` after the limit while known ones keep being reported | Checks F4a to F4i |
| M24 | `redact` returns a new dict, fully matches key patterns, masks the value of a matching key whatever its type, and masks value matches in strings only | Checks F5a to F5e |
| M25 | The evaluation event and the exception event use the documented names, need a parent span ID or a response ID, and refuse a high-cardinality label | Checks F6a to F6g |
| M26 | The debug bonus fault B: all three faults found from the printed numbers, and the fixed script prints `20`, `1` and `2` for the last three lines | Run the fixed script |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20, plus 4 for the two items Q11 and Q12, plus 6 for the three items Q13 to Q15 below (30 in total).

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Span names and attribute names | Held in named constants in one place, not scattered as string literals through the logic |
| Q2 | Error messages | Each `ValueError` says which field or key was wrong and why |
| Q3 | Purity | `build_otel_env` and `diagnose` read no environment, no file and no clock |
| Q4 | Input safety | `diagnose` does not change its input (check C11) |
| Q5 | Missing attributes | A span with no `duration_ms`, no `error` or no parent does not crash `diagnose` |
| Q6 | Verdicts | Four verdicts are distinct, so a caller cannot mistake "no spans" for "healthy" |
| Q7 | Logging | `log_event` validates before it writes, so a bad call never leaves half a line |
| Q8 | Readability | Each function fits on one screen; failure detection is its own function |
| Q9 | Part D | You ran it, or wrote down honestly why not, and recorded where `enduser.id` appeared |
| Q10 | Notes | You wrote down one thing you got right first time and one gap you found |
| Q11 | (added 2026-11) Fact versus conclusion | Your notes separate documented GenAI facts (names, kinds, token rule) from your own mapping choices, and say the conventions are Development status |
| Q12 | (added 2026-11) One place to change | GenAI names, region endpoints and the SDK span names are constants, so a rename touches one place |

| Q13 | (added 2026-11, deepening) Allow-list over block-list | Metric labels are limited by an allow-list, and the error message says where the value should go instead |
| Q14 | (added 2026-11, deepening) Facts versus our rules | Your Part F notes separate documented facts (the `traceparent` layout, the 2000 default and overflow marker, histogram bound rule, event names) from our rules (head-keep arithmetic, `success is False` rule, label length, mask text) |
| Q15 | (added 2026-11, deepening) The unconfirmed status | You wrote down that whether a failed tool sets `ERROR` on an SDK span is unconfirmed, and what your tail rule would miss if it does not |

**Reading your score:** 24 to 30 with all must-haves is strong. 16 to 23: fix the zeros and re-run the checks. 15 or below: redo the lesson sections that match your zeros (sections 3.11 to 3.18, 4, 6 and 8) before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap in your own files. An honest list of gaps is worth more than a high score.

### Architecture

- Is the diagnosis logic mixed with loading data? It should take spans in and return a result, so a backend query can be added later without changing it.
- Are the beta span names spread through the code? Tracing is beta and names may change, so one change should touch one place.
- Does one function do the finding, the failure checks and the timing? Split it.
- Does your design say anything about the metric question "how often"? A single-run diagnoser cannot answer it. Say so.
- Does your tooling separate two views: your own span (the request) and the agent's spans (the cause)? Reading only the first is the lesson's mistake 8.

Added 2026-11, deepening (architecture):

- Is sampling a decision you can state? "Head, tail, or 100%", with the reason, the cost and where each runs (SDK or Collector). Does your design say which spans your sampler does not control (the CLI's)?
- Is every failed run findable? That needs a trace policy that keeps errors and a structured log line per run.
- Do signals have separate jobs: metrics for rates and percentiles, traces for one run, logs for the join? Did you avoid answering "how often" from traces?
- Is redaction placed once, centrally (the Collector), with source flags off as well, and with the processor order stated (`memory_limiter` first, no deprecated `batch`)?
- Is propagation designed for each boundary (SDK env, HTTP, queue with a link, MCP `_meta`), and is the unverified part (asyncio, whether the CLI writes `_meta`) written as a test to run, not assumed?
- Is the backend choice written down with criteria (licence, residency, retention, cost, handling of non-GenAI spans)?

Added 2026-11:

- Does your Langfuse design say what happens if the CLI's `claude_code.*` spans are mislabelled there? The lesson did not test it, so a fallback (instrumentor route or local Collector) should be named.
- Is the mapping from SDK spans to GenAI names kept in one translation layer, separate from the diagnosis logic, so it can be swapped when the Development-status names change?
- Did you decide on purpose which of `claude_code.tool` and `claude_code.tool.execution` carries the `execute_tool` name, and write down why?

### Code

(Added 2026-11, deepening: Part F)

- `str.lower` or `isalnum` checks instead of lowercase hex with an exact length in `parse_traceparent`; treating `03` as not sampled because it is not `01`; accepting all-zero IDs or version `ff`.
- A head sampler that looks at status or attributes, which it cannot see at decision time; a tail rule that treats a missing `success` as a failure.
- `bisect_right` (or `<` instead of `<=`), so values on a bound land in the wrong bucket; returning the last finite bound when the percentile is in the overflow bucket; comparing floats with no margin.
- A block-list of metric labels instead of an allow-list; a limiter that stops reporting known combinations after the limit; a limiter that treats `{"a":"1","b":"2"}` and `{"b":"2","a":"1"}` as different.
- `re.search` on keys (masks too much) or `re.fullmatch` on values (masks nothing); a redactor that changes the caller's dict; forgetting that a key match must mask a non-string value too.
- An evaluation event with neither a span ID nor a response ID; a free-text sentence as the score label; a key present with value `None`.
- Putting a run ID in a span name or a metric label (debug bonus fault B).

(Added 2026-11)

- Letting a `grpc` protocol from the base config survive into the Langfuse env.
- Putting a key value into a `ValueError` message.
- Adding `gen_ai.tool.call.arguments`, `gen_ai.tool.call.result` or any message attribute "to be helpful".
- Using only `input_tokens` for `gen_ai.usage.input_tokens` and ignoring the cache counts.
- Putting `error.type` on the execution child (which is skipped) so the tool span never shows the failure.
- Writing `error.type` as free text such as the full error message. The convention wants a low-cardinality identifier, with `_OTHER` as the fallback.
- Mutating `base_env` or the span dictionaries.

(Original items)

- Reading `status` on the root span to decide the verdict.
- Taking the tool name from the execution span, where it may not exist, instead of from the parent `claude_code.tool` span.
- Using the first failure in list order, not in time order.
- Counting `claude_code.tool` or `claude_code.interaction` as the slowest span.
- Treating "no failures found" as `ok` when no agent span is in the trace.
- `quote(value)` without `safe=""`, which leaves `/` unencoded.
- A `ValueError` raised after a partial write in `log_event`.
- Sorting the input list in place, which changes the caller's data.
- Assuming `error` always holds a full message and `error_class` is always present. By default `error` is a category, the text needs `OTEL_LOG_TOOL_DETAILS=1`, and `error_class` needs v2.1.268+. Missing values must come back as `None`.
- Comparing `success == False` loosely so that a missing `success` counts as a failure. Decide on purpose what a missing value means, and write it down.

### Security

- Any path that lets a content flag through: `OTEL_LOG_USER_PROMPTS`, `OTEL_LOG_TOOL_DETAILS`, `OTEL_LOG_TOOL_CONTENT`, `OTEL_LOG_RAW_API_BODIES`. The last one implies all the others.
- A collector token or header hard-coded in a module, or an API key in any file or log line.
- Log fields that can carry prompt text, tool output or user data. Your logger should refuse the obvious names, and you should know it cannot catch a prompt hidden in a field called `note`.
- Unencoded user or tenant values: a comma or equals sign in a value can split or cut the label.
- Telemetry settings placed in repository files such as `.claude/settings.json`. They are ignored there, and a shared environment variable is a poor place for a token.
- Per-user IDs in telemetry are personal data. Did you consider who may read them?

Added 2026-11, deepening (security):

- Baggage carrying a secret or personal data: it travels in HTTP headers with no integrity check.
- A redactor you trust too much: patterns miss formats (a card number written with spaces), so did you say that redaction in your app is a second line and the Collector is the first?
- Exception messages and evaluation explanations can hold sensitive text ("may contain sensitive information"). Do they pass through redaction before export?
- Hashing a small predictable ID and calling it anonymous. Truncate or group instead.
- Per-user and tenant IDs on traces or scores: who can read them, for how long, and is a third-party tool approved to store them? Retention and access were not covered by the OTel page, so did you write the policy as a decision, not a guess?
- A fake token in the lab was used only as a synthetic value. Did you check that no real key was typed into any script, config or command history?

Added 2026-11 (security):

- The Langfuse secret key is a credential. Is it read only from the environment at the edge, and never logged, printed or put in an exception?
- `OTEL_EXPORTER_OTLP_HEADERS` holds the base64 of both keys, which is trivially decoded. Did you treat the whole header as a secret, not just the keys?
- Any path that sets `OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT` to something other than `NO_CONTENT`. The conventions warn that outputs likely contain personal data and tool definitions may be sensitive.
- Did you say who in the team can read the traces in a hosted tool, and whether sending them to a third party is approved?

### Performance

Added 2026-11, deepening (performance):

- Tail sampling holds whole traces in memory (`num_traces`, `decision_wait`). Did you size them, and did you note that all spans of a trace must reach one instance?
- `memory_limiter` first, so back-pressure reaches the receivers; the SDK's batch span processor queue (default 2048, scheduled every 5000 ms) was not verified for what happens when full, so did you write that as unknown?
- Metric cardinality is a hard cost: 2000 combinations by default, then undercounting. Did you check which labels your design adds?
- A histogram answers "at or below this bound", not an exact percentile. Did you pick bounds that put your service-level target on a bucket edge?
- Delta versus cumulative temporality: did you match it to the backend?
- A per-record Python log filter is cheap, but a `JsonFormatter` that serialises large fields on every record is not. Did you keep fields small?

Added 2026-11:

- A second export destination doubles the export traffic if you send to the collector and to Langfuse from the same process. Did you note a single Collector with forwarding as the alternative (advice, not tested)?
- Langfuse data can take up to 10 minutes to appear without the ingestion-version header. Does your design avoid mistaking that delay for a lost export?
- Pricing and volume limits of the hosted tool were not checked. Did you write that as an open question and not guess?

(Original items)

- The batch interval: one second suits a short script. Did you note that a long-running service would use the defaults or a considered value?
- Is `diagnose` doing repeated full scans of the span list for each lookup? It is fine at this size. Note what you would change for a trace with thousands of spans (for example, one pass to build a lookup by span ID).
- Tracing every request in production has a volume cost. The lesson gives no sampling facts, so write that as an open question and do not invent an answer.
- Content flags enlarge telemetry too (`tool.output` is truncated at 60 KB), another reason to keep them off by default.
- Did you keep a structured log line of your own as well as the trace? A killed process can lose the trace buffer.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
