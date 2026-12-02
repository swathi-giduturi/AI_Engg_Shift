# Review — 9.5 Observability: structured logs, traces, metrics, and tracing tools (Extended: OpenTelemetry GenAI conventions and one real tracing tool, named only after the Resource Researcher verifies it)

## Current status (blocker fix round, 2026-11-27)

- Status: PASS
- Items closed in this round: 8
- Open items: 0 (Blockers: 0)
- New problems from the fixes: none

### Open items

None.


## History

### Deepening pass, 2026-11-27 (superseded)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 8 (Blockers: 1)
- Audit gaps still open: 0
- Offline code run: 14 run, 13 passed, 2 reported failures before fixes; not run: Syntax only, not run (packages not installed, and I did not install any): lesson.md Part 5 own_signals.py needs opentelemetry-instrumentation-logging; lesson.md Part 7 langfuse snippet needs langfuse and keys. Results: 16 deepening blocks found. 13 ran offline (12 PASS, 1 FAIL). Plus one extra assembled run of the debug script with fixes applied (PASS). Solution Part F modules were copied from solution.md to run exercise check_depth.py: 56 of 56 PASS. Nothing bound a port, no Docker, no API. The section "## Deepening run (2026-11-27)" was appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/code-check.md. Scratch copies are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/9.5/.
- Links checked: 1) https://opentelemetry.io/docs/concepts/signals/metrics/ matched: the cardinality definition, the default of 2000 (overridable with a View), the otel.metric.overflow=true point, the \"undercounts\" sentence, delta resetting each cycle versus cumulative overflowing until restart, and the Counter/Gauge/Histogram wording all match. 2) https://opentelemetry.io/docs/concepts/sampling/ matched: head sampling \"as early as possible\" and \"not possible to make a sampling decision based on data in the entire trace\"; tail sampling keeps errors, latency and attributes and has per-service rates; it is hard to implement, hard to operate (stateful, dozens or hundreds of nodes) and vendor-specific; it can be combined with head sampling. 3) https://docs.datadoghq.com/llm_observability/instrument/otel_instrumentation/ matched: 1.37+ GenAI conventions; dd-otlp-source \"doesn't enable conversion\"; the eligibility attribute list including the deprecated gen_ai.system and the claude_code. span-name rule; \"keeps only spans that have gen_ai.* attributes\" / \"drops all other spans\"; Claude Code legacy inference \"requires enablement for your organization\"; the 3-5 minute delay; OTEL_SEMCONV_STABILITY_OPT_IN=gen_ai_latest_experimental for pre-1.37 frameworks.

### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lesson.md — Section 3.13 (added 2026-11, deepening), 4th bullet (LoggerProvider / BatchLogRecordProcessor / ConsoleLogRecordExporter ...): The bullet ends "This sends your logs out over OTLP." resources.md fact 71 lists only ConsoleLogRecordExporter, which prints to the console. No OTLP log exporter class or package appears anywhere in resources.md. So the sentence has no source, and for the pieces the bullet actually names it is also wrong. FIX: Replace the sentence with: "With ConsoleLogRecordExporter the records are printed. Sending them over OTLP needs an OTLP log exporter, which the brief did not verify." Alternatively, open the OTel Python exporters or logs page, add the OTLP log exporter class and package to resources.md as a new fact, and cite it here.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lab.md — Step 10 intro ("the content team did not check pricing") and Step 12 Time/Cost line ("Langfuse pricing was not checked by the content team"): These older lines contradict the deepening additions. lesson.md section 6, lab step 19 and resources.md fact 90 all say the Langfuse pricing page was read on 2026-11-27: Hobby is free, Core is $29 a month, and self-hosting is free. resources.md section 2 already marks its own copies of this statement as superseded. The lab was not updated. FIX: In steps 10 and 12, replace the "pricing not checked" sentences with: "Langfuse plans were read on 2026-11-27 (Hobby free, self-host free; see lesson section 6). Check again because prices change."
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/resources.md — Line 5, Reading note: The note says "No 'Notes for the content team' item names 9.5". TOPICS.md line 147 does name it: "Tracing tool in 9.5. Do not name a tool until the Resource Researcher has verified it." review.md open item 1 flagged this already, and it is still uncorrected. FIX: Rewrite the sentence. Say that the TOPICS.md note for 9.5 exists. Say that Langfuse is named because its integration and OTLP pages were opened, and that the five other tools in facts 91-95 were named only after their pages were opened.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lesson.md — Section 3.11, paragraph after the GenAI metrics table: "That makes them usable for error-focused alerting.": This conclusion is not in resources.md fact 58, and unlike the lesson's other inferences it is not labelled as the content team's. FIX: Add "(content team's inference)" or delete the sentence.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lesson.md — Section 10, 'Not verified' list, first bullet "No code in this lesson was run.": This contradicts code-check.md, which ran lesson Part 1, Part 3 orders_server.py and Part 4 offline (all PASS). It also contradicts section 3.14 of the lesson itself, which cites a lab run with opentelemetry-sdk 1.45.2 (the -03 flags). FIX: Change it to: "No LIVE code (model, CLI, collector) was run. Some offline checks were run; see code-check.md."
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lesson.md — Section 7 Alternatives table, row 'LangSmith, Arize Phoenix, Braintrust, Datadog, Honeycomb' ("Datadog keeps only spans with gen_ai.* attributes"): This simplifies section 6 to the point of being inexact. Section 6 and fact 94 say Datadog also keeps spans with a non-empty openinference.span.kind, langfuse.observation.type or tfy.span_type, and that the rule applies only within a qualifying trace. FIX: Reword to: "In a qualifying trace, Datadog keeps only spans with gen_ai.* attributes (or a few listed vendor attributes) and drops the rest (section 6)."
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/quiz.md — Answer 17 (also lesson.md section 8, mistake 22, 'How to spot it'): The symptom "counters that do not climb" in a cumulative-expecting backend is not in any source in resources.md (facts 53 and 55 give only the definitions and the env var). It is not labelled as reasoning. FIX: Add "(content team's reasoning)" after the symptom in both places.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lesson.md — Maturity block (lines 7-11) and section 1: review.md item 6 is still open. 'OpenTelemetry', 'OTLP' and 'spans' are used before sections 3.3 and 3.4 define them. The deepening Maturity bullet adds further undefined terms before section 3: 'tail_sampling', 'redaction processor' and 'W3C trace context'. FIX: Add a one-line forward gloss at first use (for example: "spans (units of work, section 3.3); OTLP (the wire format, section 3.4)"), or point the deepening Maturity bullet to sections 3.12-3.14.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/resources.md. I added 56 key facts (51-106) under subsection 1c, plus setup facts, reference code G-I, 8 resource rows, and maturity, team advice and could-not-verify entries. Each added heading is marked "(added 2026-11, deepening)". Existing facts are unchanged. The only edit to old text was the could-not-verify line that said metric names were unread.

Audit bullets (Missing subtopics, then Shallow sections):
- Metrics (names, instruments, buckets, temporality, golden signals, GenAI metrics): PARTLY VERIFIED. The SDK metric names are not typed as counters or histograms on the page.
- Sampling: VERIFIED. Whether the Claude CLI honours the sampler variable is not verified.
- Structured logging and trace_id injection: PARTLY VERIFIED. The Python cookbook's JSON section was cut off.
- Context propagation beyond TRACEPARENT: PARTLY VERIFIED. The `inject`/`extract` helpers and asyncio behaviour are not verified.
- Collector processing: VERIFIED. The `batch` processor is now deprecated; I recorded that.
- Cardinality and attribute hygiene: VERIFIED.
- Tracing-tool landscape: PARTLY VERIFIED. Pricing is checked only for Langfuse.
- Evaluation linked to observability: VERIFIED.
- GenAI events, exceptions and invoke_agent client span: VERIFIED.
- Retention, access control and PII policy: PARTLY VERIFIED. The OTel page covers neither retention nor access control; Langfuse retention and RBAC come from its pricing page only.
- Shallow: metrics row: PARTLY VERIFIED.
- Shallow: alerting: NOT VERIFIED. No page gives agent alert rules.
- Shallow: alternatives and pricing: PARTLY VERIFIED.
- Lesson Builder: Deepened lesson.md and cheatsheet.md for 9.5 in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/. Grep was disabled, so I located the audit section by reading offsets.

All ten audit bullets and the three shallow sections are now covered. New sections are marked "(added 2026-11, deepening)": 3.11 to 3.18, a Collector subsection in 4, example Parts 5 to 7, and a tool-landscape table, expanded Alerting and Putting it together in 6. I also added limits, mistakes 17 to 24, three explain-it-back prompts and sources.

Fixes to old text:
- A broken table in 7.
- Stale "pricing not checked" and "metric names not read" lines.

code-check.md reported no failures, so there was nothing to fix there.

Could not verify (stated in the lesson):
- Whether the CLI honours OTEL_TRACES_SAMPLER.
- Which SDK metrics are counters or histograms.
- Collector `probabilistic` policy keys.
- asyncio context behaviour.
- Pricing for tools other than Langfuse.

No code was run.
- Practice Builder: I added the deepening material to all seven practice files, but nothing has been run. `lesson.md` and `resources.md` already carried the deepening content; the practice files were missing it.

**Files (all in `…/9.5-observability-and-tracing/`):**
- `lab.md`: steps 13–19 (head vs tail sampling, log and trace ID correlation, propagation and span links, histograms and cardinality, real agent metrics, Collector processors, scores and dataset items). Steps 13–16 are offline with expected output. Steps 17–19 need the real agent run, Docker or Langfuse and are partly optional. Review fixes: spend-limit line, pinned collector tag `0.166.0`, `verbosity` caveat.
- `exercise.md`: Part F, six offline modules with a 56-check `check_depth.py`. Added the "Not run" line.
- `debug.md`: Bonus fault B, three offline faults (head sampler, run ID in span name, run ID as metric label). Added the "Not run" line.
- `solution.md`: Part F and Bonus B answers.
- `rubric.md`: must-haves M19–M26, quality items Q13–Q15, new gap bullets under all four headings.
- `quiz.md`: questions 14–19.
- `interview.md`: senior questions 7–11 with strong-answer notes.

**Could not do:**
- The Grep tool was disabled, so I read the audit section by scanning the file. I could not find 9.5 rows in `CODE_CHECK.md`. `code-check.md` reports no failures.
- The in-memory SDK classes and the propagator import path are not in `resources.md`. I flagged each in the lab. `Langfuse()` reading its keys from the environment, and `flush()` are also unverified, and are flagged in lab step 19.
- The Collector contrib image name and the `probabilistic` policy keys are unverified.
- Whether the real SDK enforces the 2000-series limit is unverified. The lab shows both possible outcomes.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Links checked by reviewer: 1) https://code.claude.com/docs/en/agent-sdk/observability: matched (no telemetry of its own, 60s/5s defaults, v2.1.179 stderr, TRACEPARENT injection, span names, Python merge vs TypeScript replace, content flags). 2) https://langfuse.com/docs/opentelemetry/get-started: matched (EU/US/local v3.22.0 plus JP/HIPAA endpoints, no gRPC, Basic auth, ingestion-version header and 10-minute delay, gen_ai mapping). 3) https://code.claude.com/docs/en/monitoring-usage: matched (execution span error/error_class v2.1.268 and OTEL_LOG_TOOL_DETAILS gating, gen_ai mirror attributes, protocol values and v2.1.323 default, subagent nesting, repo settings ignored).

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/resources.md — Line 5 (Reading note): States that no 'Notes for the content team' item names 9.5. TOPICS.md line 147 does: 'Tracing tool in 9.5. Do not name a tool until the Resource Researcher has verified it.' The same notes section also requires a spending limit where one is possible on topics that call paid services. The brief ignores both. FIX: Correct the sentence: say the 9.5 note exists, and that Langfuse is named only because its two pages (integration page and OTLP get-started page) were opened in this brief. Also record the general cost note about spending limits.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lab.md — Step 1 collector config (verbosity: detailed, logs and metrics pipelines) and the 'Not from the docs' paragraph: The lab depends on `verbosity: detailed` to print span names and attributes. resources.md does not source that setting, and it does not source the logs and metrics pipelines either. resources.md fact 34 and section 8 cover only `debug:` and a traces pipeline. The lab admits the config is a composition, but this is a behavioural claim that the later steps rely on, and it is unsourced. FIX: Open the Collector debug exporter documentation, record `verbosity` and its values in resources.md with the URL, and cite it in the lab. Otherwise state plainly in the lab that without `verbosity: detailed` the debug exporter may print only counts, so the learner knows why the setting is there.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lab.md — Cost paragraph at top: TOPICS.md notes ask for a spending limit where one is possible. The lab only says to watch the usage page and gives no limit step. FIX: Add one line telling the learner to set a monthly spend limit on the API account (or use a low-limit key) before step 3, and to check the console for whether one is available. Do not invent the menu path.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lab.md — Step 1 docker run command: The lab uses `otel/opentelemetry-collector:latest`. The lesson section 2 and resources.md fact 34 show the quick-start image tag `0.166.0`. The lab's own text says the output wording depends on the collector version, so an unpinned tag makes results harder to reproduce. FIX: Use `otel/opentelemetry-collector:0.166.0` (the tag the quick start page shows), or add a sentence explaining the choice of `latest`.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lesson.md — Section 7 Alternatives table, lines 587-589: A blank line separates the first four rows from the two '(added 2026-11)' rows, so Markdown renders those two rows as plain text and not as table rows. FIX: Delete the blank line at line 587 so the six rows form one table.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lesson.md — Section 1 and section 3.1 table: The words 'OpenTelemetry', 'spans' and 'OTLP' are used in section 1 and in the 3.1 signals table before they are defined in 3.3 and 3.4. Only 'collector' gets an inline gloss. FIX: Add a short inline gloss at first use (for example, 'spans (units of work, defined in 3.3)'), or move the definitions of OpenTelemetry and span ahead of the table.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/exercise.md — Top of file (and debug.md top): Neither exercise.md nor debug.md carries a 'Not run by the content team' line. lab.md, solution.md and the lesson code blocks do. The checks and the fixtures were never run by the team. FIX: Add one line at the top of both files: 'Not run by the content team: if a check fails, check the code against the lesson and the official docs listed in resources.md.'

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/resources.md, with all 8 sections and 26 key facts.

Could not verify:
- The Monitoring page was read only to character 100000 of 183752, so metric names and the full tool_decision attributes are missing.
- No current Claude model ID was looked up.
- Langfuse pricing and OpenTelemetry package versions were not checked.
- The OpenTelemetry manual-instrumentation code came back as key lines, not the full block.
- Install and key facts for the SDK are carried over from the 6.2 brief, not re-opened.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/lesson.md

Missing from brief (flagged in lesson, not filled):
- Local OpenTelemetry Collector start command/config; `http://localhost:4318` is an assumption.
- OTLP exporter class/import for own spans, so Part 3 prints the parent span to console.
- Metric names (none named).

Unsure:
- Python `stderr` option name/signature (`stderr=callback` is my reading).
- Whether an `is_error` tool result sets `success=false` on `claude_code.tool.execution`.
- Whether the console exporter flushes before a short script exits.
- Part 3 sample is about 42 lines, slightly over the limit.
- Practice Builder: Wrote exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/09-evaluation-and-observability/9.5-observability-and-tracing/. A lab.md already existed and I kept it. I changed one line in it: the step 2 expected output now says "12 settings", not 14, because the dict has 12 entries.

The exercise is offline and free. It has a config builder, a structured logger and a span diagnoser, plus an optional paid Part D. The debug task plants three faults: the beta switch missing, `query()` outside the span, and `set_status` missing.

I could not run any code. Still unconfirmed from the inputs: the collector config and docker command in the lab, and the `stderr=` callback signature. review.md was not touched.
