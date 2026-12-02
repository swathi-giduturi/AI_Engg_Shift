# 9.5 Observability and tracing: code check

**Date:** 2026-11-27
**Python:** 3.12.13 (venv: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
**Packages present:** claude-agent-sdk, anthropic, mcp, pydantic, opentelemetry-api and opentelemetry-sdk (SDK 1.45.2)
**Packages missing:** `opentelemetry-exporter-otlp-proto-http` (needed by the lab and lesson `traced_request.py` files), `openinference-instrumentation-claude-agent-sdk`, `langfuse`
**Work folder (scratch copies, nothing in this lesson folder was edited):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_09-evaluation-and-observability_9.5-observability-and-tracing/`

**Plain statement:** LIVE samples were not executed. They need the Claude API, a running Claude Code CLI, a collector or Docker. No `ANTHROPIC_API_KEY` was set, and no real API call was made. Where a sample needed Langfuse keys, I used made-up test strings in the process environment for that one run. Only localhost traffic was sent (to the fake collector on 127.0.0.1:4318).

## Results

Result key: PASS = ran and output matched the text. SYNTAX OK = compiled and names checked, not run. SKIPPED = not run for the reason in the row.

| # | Source file and section | Mode | Result | What was checked |
|---|---|---|---|---|
| 1 | exercise.md, Setup: `fixtures.py` | OFFLINE | PASS | Imported by checks 5 and 8 |
| 2 | solution.md, Exercise Part A: `otel_config.py` | OFFLINE | PASS | Checks A1 to A9 in check 5 |
| 3 | solution.md, Exercise Part B: `structured_log.py` | OFFLINE | PASS | Checks B1 to B3 in check 5 |
| 4 | solution.md, Exercise Part C: `diagnose.py` | OFFLINE | PASS | Checks C1 to C11 in check 5 |
| 5 | exercise.md, "Check it works": `check_offline.py` | OFFLINE | PASS | 27 of 27 lines start with PASS |
| 6 | solution.md, Exercise Part E: `langfuse_config.py` | OFFLINE | PASS | Checks E1 to E7 in check 8 |
| 7 | solution.md, Exercise Part E: `genai_map.py` | OFFLINE | PASS | Checks G1 to G11 in check 8 |
| 8 | exercise.md, Part E "Check it works": `check_genai.py` | OFFLINE | PASS | 22 of 22 lines start with PASS |
| 9 | lab.md, Step 2: `otel_env.py` | OFFLINE | PASS | Output `12 settings; True` (matches the text) |
| 10 | lesson.md, Part 1: `otel_env.py` (same keys, comments differ) | OFFLINE | PASS | Output `12 settings; True` |
| 11 | lab.md, Step 12: `langfuse_env.py` (test keys) | OFFLINE | PASS | Output `13 settings; https://cloud.langfuse.com/api/public/otel` |
| 12 | lesson.md, Part 4: `langfuse_env.py` (test keys) | OFFLINE | PASS | Same output as row 11 |
| 13 | lesson.md, Part 3: `orders_server.py` | OFFLINE | PASS | Import and run exit 0, no output (text promises none) |
| 14 | lab.md, Step 1 fallback: `fake_collector.py` | OFFLINE | PASS | Started, got an HTTP 200 for a test POST to 127.0.0.1:4318, printed `/v1/traces 52 bytes ['claude_code.interaction', 'claude_code.llm_request']` |
| 15 | debug.md, `support_app.py`, symptom 3 (empty prompt, no model call) | OFFLINE | PASS | Symptom reproduced: `rejected` line printed; span status `UNSET`; exception event present; returned `None` |
| 16 | debug.md, fixed version (assembled from the fixes in debug.md and solution.md, see note) | OFFLINE | PASS | Empty-prompt path: span status `ERROR`, exception event present, returned `None` |
| 17 | debug.md, Bonus fault: `bonus_langfuse_debug.py` | OFFLINE | PASS | Runs clean; protocol value is `grpc` as the text says. The Langfuse symptom itself is not reproducible offline |
| 18 | lab.md, Step 3 and lesson.md, Part 2: `first_trace.py` (identical text in both) | LIVE | SYNTAX OK | `py_compile` only. Name check of `query` and `ClaudeAgentOptions` against claude_agent_sdk: OK. The `stderr=` keyword was not checked |
| 19 | lab.md, Step 5: `traced_request.py` | LIVE | SKIPPED | `py_compile` OK. Import check skipped: `opentelemetry-exporter-otlp-proto-http` not installed |
| 20 | lesson.md, Part 3: `traced_request.py` (imports `orders_server`) | LIVE | SKIPPED | `py_compile` OK. Import check skipped: same missing package |
| 21 | debug.md, `support_app.py`, symptoms 1 and 2 and the normal run | LIVE | SYNTAX OK | `py_compile` only. Symptoms 1 and 2 need the collector and the Claude API; not run |

Not counted as samples: fragments that only illustrate one change (lab.md steps 4, 7, 8, 9 and 10, and the lesson.md Section 6 instrumentor call), the lab step 12 "copy `first_trace.py` and change the import" instruction (prose, not a code block), and the exercise Part D run (prose, LIVE, not run).

## Totals

- Samples found: 21 code samples (rows 1 to 21)
- Ran offline: 17, all PASS, 0 FAIL
- Syntax only (LIVE): 2 (rows 18 and 21)
- Skipped: 2 (rows 19 and 20, LIVE, import check skipped because `opentelemetry-exporter-otlp-proto-http` is not installed). Both still compiled.

## Failures

None. Every offline sample ran and matched what the text promises.

## Notes

- **Debug symptom 3 is confirmed.** With the broken code, the empty-prompt run leaves the `handle_request` span at `UNSET` with an exception event. With the fix (`span.set_status(Status(StatusCode.ERROR))`), the span is `ERROR`.
- **Row 16 is my own assembly.** debug.md and solution.md give the three fixes as fragments, not a complete fixed file. I applied the three fixes (beta switch in `OTEL_ENV`, `query()` moved inside the `with` block, `set_status` added) to a copy of `support_app.py`. Only the empty-prompt path ran. The beta switch and the moved `query()` call cannot be checked without the API and a collector.
- **Row 17** was run with made-up keys in the environment. It only confirms that the snippet executes and reads `grpc`.
- **Rows 11 and 12** need `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` in the environment. I set test strings for the run only.
- **Live import checks not done:** `opentelemetry.exporter.otlp.proto.http.trace_exporter.OTLPSpanExporter` (missing package). Also `openinference.instrumentation.claude_agent_sdk` and `langfuse` were not checked; they are not installed.
- **Lesson Part 2 and lab step 3** have identical `first_trace.py` text, so the compile of the lab copy stands for both. The lesson copy was not compiled separately.
- **Scratch files:** the copies and test harnesses are in the work folder above. Nothing in this lesson folder was changed except this file.

## Deepening run (2026-11-27)

**Scope:** Python code blocks under headings containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. The section under each such heading runs to the next heading of the same or higher level. Blocks in the heading "Part 4 (added 2026-11)" and in the Part 6 Collector section are not in scope (no "deepening" in the heading; Part 6 is YAML). Failure blocks named in this file: none (the Failures section above says None).

**Plain statement:** everything ran offline on the venv Python 3.12.13 with a 60-second limit per run. No API, no Docker, no cloud, no port bound, no package installed. Two blocks need packages that are not installed (`opentelemetry-instrumentation-logging`, `langfuse`), so they were only syntax-checked. The copies and the Part F modules are in `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/9.5/`. Modules for exercise Part F were copied from solution.md (blocks 9 to 14), since the exercise asks the reader to write them. Row 16 needed the two import lines added to run. Row 15 has no runnable form as written, so its three fixes were applied to a copy of the debug script (extra row A).

### Results

| # | Source file and section | Mode | Result | What was checked |
|---|---|---|---|---|
| 1 | lesson.md, Part 5: `own_signals.py` (L680) | OFFLINE | NOT RUN, syntax OK | Needs `opentelemetry-instrumentation-logging`, which is not installed |
| 2 | lesson.md, Part 7: langfuse score and dataset item (L770) | OFFLINE | NOT RUN, syntax OK | Needs `langfuse` and keys, not installed. Fragment with no client defined |
| 3 | lab.md, Step 13: `sampling_lab.py` (L508) | OFFLINE | PASS | 5 of 5 lines match the text. The `head 10%` line varies (this run: 90 traces, 10 failed), as the text says |
| 4 | lab.md, Step 14: `log_lab.py` (L582) | OFFLINE | PASS | 5 of 5 lines match |
| 5 | lab.md, Step 15: `propagation_lab.py` (L676) | OFFLINE | FAIL | 4 of 5 lines match. Line 1 prints `False` (see failure 1) |
| 6 | lab.md, Step 16: `metrics_lab.py` (L735) | OFFLINE | PASS | 5 of 5 lines match, including `series: 2001 \| overflow point present: True` |
| 7 | exercise.md, Part F: `check_depth.py` (L387), with the six solution modules (rows 9 to 14) | OFFLINE | PASS | 56 of 56 lines start with `PASS`, as the text says |
| 8 | debug.md, Bonus fault B, broken version as written (L131) | OFFLINE | PASS | Fails as the symptoms describe: failed runs with a stored trace = 2 (text: 0 to 6), distinct span names = 53 (text: about 50), metric series = 500 |
| 9 | solution.md, Part F, F1: `traceparent.py` (L282) | OFFLINE | PASS | Import run, exit 0, no output (none promised) |
| 10 | solution.md, Part F, F2: `sampling.py` (L329) | OFFLINE | PASS | Import run, exit 0 |
| 11 | solution.md, Part F, F3: `hist.py` (L362) | OFFLINE | PASS | Import run, exit 0 |
| 12 | solution.md, Part F, F4: `labels.py` (L406) | OFFLINE | PASS | Import run, exit 0 |
| 13 | solution.md, Part F, F5: `redact.py` (L450) | OFFLINE | PASS | Import run, exit 0 |
| 14 | solution.md, Part F, F6: `evalevent.py` (L482) | OFFLINE | PASS | Import run, exit 0 |
| 15 | solution.md, Bonus fault B, fix fragment (L612) | OFFLINE | FAIL (does not compile) | `IndentationError` at line 5 as written. See failure 2 |
| 16 | cheatsheet.md, 3b: sampler line (L131) | OFFLINE | PASS | Runs with the two import lines added. The text gives no expected output |
| A | debug.md, Bonus fault B with the three fixes from solution.md applied (copy of row 8) | OFFLINE | PASS | 4 of 4 lines match the fixed output in solution.md: 20, 20, 1, 2 |

### Totals

- Blocks found in scope: 16 (rows 1 to 16). No failure blocks named.
- Ran offline: 13 (rows 3 to 14 and 16). 12 PASS, 1 FAIL (row 5).
- Not run, syntax only: 2 (rows 1 and 2, missing packages).
- Does not compile as written: 1 (row 15), counted as FAIL.
- Extra assembled run: 1 (row A), PASS. Not a block from the text, so it is not in the 16.
- Port usage: none. Nothing bound a port.

### Failures

| # | Location | Check | Expected | Got | Cause |
|---|---|---|---|---|---|
| 1 | lab.md, Step 15 (`propagation_lab.py`) | `header matches the W3C format: True \| length 55` | `True \| length 55` | `False \| length 55` | The SDK (opentelemetry-sdk 1.45.2) writes flags `03` on a sampled root span, not `01`. Printed header: `00-<trace-id>-<span-id>-03`. `03` is still a valid W3C header (sampled bit set, plus the random-trace-id bit). The check compares the whole string to a `-01` ending. Fix in the text: test the sampled bit (`flags & 1`), not the full string. |
| 2 | solution.md, Bonus fault B fix fragment (L612) | py_compile | compiles | `IndentationError: unexpected indent` at line 5 | The `...` placeholder lines start at column 0, and the next line is indented. Fragment cannot compile as written. The three fixes do work when applied to the full script (row A). |

Nothing else failed. Rows 1 and 2 were not run, so their behaviour is unverified.
