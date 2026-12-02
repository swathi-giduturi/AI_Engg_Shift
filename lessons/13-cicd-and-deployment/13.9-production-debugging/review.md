# Review — 13.9 Debugging production failures and continuous improvement: runbooks, incident reviews, turning failures into evaluation tasks

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 12 run, 10 passed, 0 reported failures before fixes; not run: 2 samples (13 blocks found; S09 runs two blocks together) were compile-only because they make live Anthropic or Agent SDK calls: lesson.md Part 4 (line 641) and Part 5 (line 684). Not executed. Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/code-check.md under "## Deepening run (2026-11-27)". Sample folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.9/runs/. Three samples use constructed files (S03 lesson JSON input, S09 and S10 fleet.py copied from solution 1.6, S12 fixed should_retry applied to the debug file).
- Links checked: https://platform.claude.com/docs/en/api/handle-errors matched: the catch-by-kind sample, the order EnforcedSpendLimitReachedError > RateLimitError > APIConnectionError > APIStatusError, the attributes status_code/type/api_message/error_code/details/request_id, TypeScript err.requestID, 'need the latest version of the SDK', and stream errors arriving as APIStatusError with status 200 or missing. https://code.claude.com/docs/en/agent-sdk/agent-loop matched: max_turns and max_budget_usd default to 'No limit', the five result subtypes with no result field except on success, the fields every result carries, the budget checked after each response, subagent spend and 'Budget limit reached' needing v2.1.217, usage vs model_usage, compact_boundary, PreCompact trigger manual/auto, the max_turns=30 'Prevent runaway sessions' sample, and single-shot query() raising. https://opentelemetry.io/docs/concepts/sampling/ matched: the head and tail definitions, 'almost always necessary to use Tail Sampling', the three disadvantages, and the error and latency example criteria.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lesson.md — Section 5, Part 5, the 'Source ... What we changed' paragraph: The change note says only that comments were removed on three options, one print message was shortened and max_budget_usd was added. Comparing it with the agent-loop page shows more changes. The '# Handle the final result', '# Save for potential resumption' and '# Agent ran out of turns. Resume with a higher limit.' comments were also removed, along with the three-line comment block in the except. resources.md 3.D lists the except-block removal, but the lesson does not. FIX: Extend the sentence to: 'we removed all inline comments except the max_turns one, including the comment block in the except, shortened one print message, and added max_budget_usd=1.00.'
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lab.md — Step 12, the sentence 'It is the lesson's Part 2, with one extra call': The lab script differs from lesson Part 2 in two more ways. call_and_log takes a model parameter, and the APIStatusError branch prints request_id={exc.request_id}. Lesson Part 2's 'does not do' list says Part 2 does not read the request ID of a failed call, so the learner sees two versions with no explanation. FIX: Change the sentence to: 'It is the lesson's Part 2 with three changes: a model parameter, the request ID printed in the APIStatusError branch (e.request_id, as in Part 4), and one extra call you expect to fail.'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lesson.md — Section 4 under the TraceQL block, and Section 5 Part 6 under the YAML (the 'Not run by the content team...' line): The line 'Run it yourself only if you have a Tempo backend, a contrib Collector, or an API key and budget' is the same boilerplate in both places. An API key and budget are not relevant to a TraceQL query or a Collector config, and the 'or' suggests any one of the three is enough. FIX: For TraceQL, write 'Run it only if you have a Grafana Tempo backend that holds your traces.' For Part 6, write 'Run it only in an OpenTelemetry Collector build that includes the contrib tail_sampling processor.'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lesson.md — Section 5, Part 7, the bullet 'A parent span that is ok but has a failed child is still reported.': The wording is ambiguous. walk() returns the failed child, not the ok parent. A learner could read the bullet as saying the parent span is the one reported. FIX: Reword to: 'If a parent span is ok but one of its children failed, the failed child is reported. That covers a failure the parent handled.'
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lesson.md — Section 4, 'Where traces live', the Queries paragraph ('Tempo needs the Parquet block format') and the Logs paragraph ('trace_flags (W3C traceflags)'): Two terms are used without a definition: 'Parquet block format' and 'W3C traceflags'. The 'from zero' rule says to define every new term on first use. FIX: Add one plain-language clause for each. Parquet is a column-based file format that Tempo uses to store trace blocks on disk. W3C traceflags is the sampled/not-sampled flag carried in the W3C trace-context header.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/resources.md. I added 41 key facts (31-71) in sections 1b-1g, plus setup, three reference samples (C-E), versions, resources, maturity, advice and could-not-verify. I corrected existing fact 24 (four SDK classes were missing). No code was run.

  Audit bullets (13.9 section):
  - Agent-specific failure modes: PARTLY VERIFIED. Silent degradation, runaway loops, context overflow, model deprecation and tool schema drift are sourced. Injection incidents are NOT VERIFIED (no incident source opened).
  - "All spans OK but answer wrong": VERIFIED (Anthropic evals article, Anthropic postmortem, Hamel Husain guide).
  - Incident management: PARTLY VERIFIED. Roles, severity and mitigate-first are sourced. MTTD is not defined on any page I opened.
  - Real trace backends and queries: PARTLY VERIFIED (Grafana TraceQL only).
  - Log-based investigation: PARTLY VERIFIED (OTel log fields and Claude Code events; no log query language).
  - Tail sampling and retention: PARTLY VERIFIED. Sampling is sourced; retention is NOT.
  - Request ID from a failed call's exception: VERIFIED.
  - Game days and chaos testing: PARTLY VERIFIED. Chaos principles are sourced; the term "game day" was not found.
  - Invented trace schema (shallow): PARTLY VERIFIED. Real span names are sourced; the OTLP layout and span attribute names are NOT.
  - Subagent nested spans (shallow): VERIFIED.
  - Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lesson.md and cheatsheet.md.
  
  Closed all audit bullets with new sections marked "(added 2026-11, deepening)": agent failure modes, incident management, "all spans OK" at scale, sampling/TraceQL/logs, request ID from failed calls, game days/chaos, nested spans. Added Parts 4 to 7 code, mistakes 19 to 30, explain-it-back 4 to 6, sources.
  
  I did not verify the audit bullets against the web, since no web search was available. I checked them against resources.md, which records the official pages read on 2026-11-27.
  
  Not found in any source: injection-incident procedure, MTTD, retention, other backends, "game day" as a named practice. Listed in section 10.
  
  code-check.md had no failures. Replaced the stale "unverified import and request-ID" text.
  
  Part 7 code is unrun.
  - Practice Builder: Edited the practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/. I could not run any code, so every expected output was worked out by hand.
  
  - **lesson.md and resources.md:** already carried all the DEPTH_AUDIT 13.9 additions, so I left them alone. Grep was disabled, so I read the audit with Read and found the 13.9 row there. I did not read CODE_CHECK.md. code-check.md reports 0 failures.
  - **lab.md:**
    - Step 12 contradicted the lesson on the failed-call request ID. It now prints `exc.request_id`.
    - New steps 13 to 17, all offline: nested spans, a sampling simulation, result subtypes, catch order, label counting with a triage lookup.
  - **exercise.md:** Part D (`ex_kit_d.py`, `check_part_d.py`, `fleet.py` spec, `notes-d.md`).
  - **debug.md:** Part 2 with a fourth fault (`RateLimitError` caught before `EnforcedSpendLimitReachedError`), in a separate file so the original 3 faults are unchanged.
  - **solution.md:** reference `fleet.py`, `notes-d.md` answers, and fault 4.
  - **rubric.md:** M13 to M15, Q11 to Q13, and gap bullets under architecture, code, security and performance.
  - **quiz.md and interview.md:** quiz questions 11 to 16 and interview questions 6 to 9.
  
  The sampling step is a plain-Python stand-in, not the real Collector. The `anthropic` check in lab step 16 is optional and was not verified.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 2
- Open items: 6 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 12 run, 10 passed, 0 reported failures before fixes; not run: 2 samples (13 blocks found; S09 runs two blocks together) were compile-only because they make live Anthropic or Agent SDK calls: lesson.md Part 4 (line 641) and Part 5 (line 684). Not executed. Results are appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/code-check.md under "## Deepening run (2026-11-27)". Sample folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.9/runs/. Three samples use constructed files (S03 lesson JSON input, S09 and S10 fleet.py copied from solution 1.6, S12 fixed should_retry applied to the debug file).
- Links checked: Four pages opened. (1) https://platform.claude.com/docs/en/api/handle-errors matched. The 'Catch errors by kind' Python sample is the same as Part 4 and resources 3.C. The page confirms the narrow-before-broad order, e.request_id, err.requestID, the attributes status_code, type, api_message, error_code and details, and that a stream error arrives as APIStatusError with status 200 or missing and is not retried. It does not itself use the word 'subclass' (see item 2). (2) https://code.claude.com/docs/en/agent-sdk/agent-loop matched. It confirms that max_turns and max_budget_usd default to 'No limit', the five result subtypes, that the result field exists only on success, the common fields total_cost_usd, usage, num_turns and session_id, budget headroom after each response, subagent 'Budget limit reached' with v2.1.217, usage vs model_usage, compact_boundary, PreCompact trigger and 'may not be preserved', that single-shot query() raises after an error result, and the max_turns=30 'Prevent runaway sessions' sample. (3) https://platform.claude.com/docs/en/about-claude/model-deprecations matched: lifecycle states, 404 not_found_error, at least 60 days' notice, the Console Usage export, undated aliases included, and temperature, top_p and top_k removed in 2026-10-21 with a 400. The Sonnet 4.5 row is now Retired (see item 1). (4) Extra check: https://platform.claude.com/docs/en/api/errors confirms the full Python class list, that a dropped mid-stream connection raises httpx2.TransportError, that a 503 overloaded_error counts as a 5xx, the 128 MB limit with the Cloudflare 413 note, and x-amzn-requestid on Claude Platform on AWS.

### Open items

1. [Minor] lesson.md (and resources.md fact 41) — Section 3.12, item 4, model deprecation table, row claude-sonnet-4-5-20250929: The State column still says 'Deprecated 2026-09-30'. The live deprecations page (opened 2026-12-01) now lists this model as Retired, with the note 'retired on Anthropic-operated platforms on November 30, 2026', and says it is still available as a deprecated model on Amazon Bedrock (bedrock-runtime). A staleness warning is present, but the table row itself is now out of date. FIX: Change the state to 'Retired November 30, 2026 (Anthropic-operated platforms); still Deprecated on Bedrock bedrock-runtime', keep the 'read on' date note, and make the same change in resources.md fact 41.
2. [Minor] resources.md — Section 1f, fact 65: Fact 65 says the handle-errors page states that EnforcedSpendLimitReachedError is 'a subclass of RateLimitError'. That page does not say this. It only says 'If the branch for a 429 came first, it would catch that code too.' The subclass statement is on the errors page, in the SDK error types tab: 'A class also catches its subclasses... RateLimitError also catches EnforcedSpendLimitReachedError.' FIX: Add https://platform.claude.com/docs/en/api/errors as the source for the subclass statement in fact 65. Add the same citation to lesson.md Part 4 'What each important part does' (first bullet) and to common mistake 21.
3. [Minor] lesson.md — Section 5, Part 5, the 'Not run by the content team' line after the code: This line was copied from the TraceQL and tail-sampling parts. It says 'Run it yourself only if you have a Tempo backend, a contrib Collector, or an API key and budget'. Part 5 needs neither Tempo nor a Collector, only an API key and budget, so the line could confuse a learner working alone. FIX: Change it to: 'Not run by the content team. The lab does not run this. It needs claude-agent-sdk, an API key and budget; each run costs API credit.'
4. [Minor] lesson.md — Section 4, 'Where traces live', Logs paragraph: The lesson says the OpenTelemetry spec says to use trace_id, span_id and trace_flags. It drops the qualifier recorded in resources.md fact 61, which is that these field names are for non-OTLP log formats. FIX: Add 'for log formats other than OTLP' to the sentence so it matches fact 61.
5. [Minor] debug.md — Part 2, the intro sentence and the inline comment in ResultMessage.__init__: The intro ('copies the documented behaviour that a capped run has no result field') and the code comment '# a capped or failed run has no result field' together nearly name the planted fault in summarize(). That weakens the task as an independent debugging exercise. FIX: Remove the inline comment, and shorten the intro to 'a stand-in for the SDK's ResultMessage; it is not the SDK'. Keep the explanation in solution.md fault 4.
6. [Minor] lesson.md — Section 5, Part 1 'What this prototype does not do', and Part 7 intro: The audit's 'Shallow' bullet ('Part 1 uses an invented schema, not OTel') is handled honestly. The OTLP layout and the Agent SDK span attributes are marked as not read. But the lesson never links its invented 'ok' field to the span status values it already teaches in section 4 (OK, ERROR, UNSET from the tail-sampling README). FIX: Add one sentence: 'In an OpenTelemetry backend, map ok=false to span status ERROR (the tail-sampling README names OK, ERROR, UNSET); id/parent correspond to span and parent span IDs, whose exact field names were not verified.'

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/resources.md. I added 41 key facts (31-71) in sections 1b-1g, plus setup, three reference samples (C-E), versions, resources, maturity, advice and could-not-verify. I corrected existing fact 24 (four SDK classes were missing). No code was run.

Audit bullets (13.9 section):
- Agent-specific failure modes: PARTLY VERIFIED. Silent degradation, runaway loops, context overflow, model deprecation and tool schema drift are sourced. Injection incidents are NOT VERIFIED (no incident source opened).
- "All spans OK but answer wrong": VERIFIED (Anthropic evals article, Anthropic postmortem, Hamel Husain guide).
- Incident management: PARTLY VERIFIED. Roles, severity and mitigate-first are sourced. MTTD is not defined on any page I opened.
- Real trace backends and queries: PARTLY VERIFIED (Grafana TraceQL only).
- Log-based investigation: PARTLY VERIFIED (OTel log fields and Claude Code events; no log query language).
- Tail sampling and retention: PARTLY VERIFIED. Sampling is sourced; retention is NOT.
- Request ID from a failed call's exception: VERIFIED.
- Game days and chaos testing: PARTLY VERIFIED. Chaos principles are sourced; the term "game day" was not found.
- Invented trace schema (shallow): PARTLY VERIFIED. Real span names are sourced; the OTLP layout and span attribute names are NOT.
- Subagent nested spans (shallow): VERIFIED.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lesson.md and cheatsheet.md.

Closed all audit bullets with new sections marked "(added 2026-11, deepening)": agent failure modes, incident management, "all spans OK" at scale, sampling/TraceQL/logs, request ID from failed calls, game days/chaos, nested spans. Added Parts 4 to 7 code, mistakes 19 to 30, explain-it-back 4 to 6, sources.

I did not verify the audit bullets against the web, since no web search was available. I checked them against resources.md, which records the official pages read on 2026-11-27.

Not found in any source: injection-incident procedure, MTTD, retention, other backends, "game day" as a named practice. Listed in section 10.

code-check.md had no failures. Replaced the stale "unverified import and request-ID" text.

Part 7 code is unrun.
- Practice Builder: Edited the practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/. I could not run any code, so every expected output was worked out by hand.

- **lesson.md and resources.md:** already carried all the DEPTH_AUDIT 13.9 additions, so I left them alone. Grep was disabled, so I read the audit with Read and found the 13.9 row there. I did not read CODE_CHECK.md. code-check.md reports 0 failures.
- **lab.md:**
  - Step 12 contradicted the lesson on the failed-call request ID. It now prints `exc.request_id`.
  - New steps 13 to 17, all offline: nested spans, a sampling simulation, result subtypes, catch order, label counting with a triage lookup.
- **exercise.md:** Part D (`ex_kit_d.py`, `check_part_d.py`, `fleet.py` spec, `notes-d.md`).
- **debug.md:** Part 2 with a fourth fault (`RateLimitError` caught before `EnforcedSpendLimitReachedError`), in a separate file so the original 3 faults are unchanged.
- **solution.md:** reference `fleet.py`, `notes-d.md` answers, and fault 4.
- **rubric.md:** M13 to M15, Q11 to Q13, and gap bullets under architecture, code, security and performance.
- **quiz.md and interview.md:** quiz questions 11 to 16 and interview questions 6 to 9.

The sampling step is a plain-Python stand-in, not the real Collector. The `anthropic` check in lab step 16 is optional and was not verified.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Links checked by reviewer: https://sre.google/sre-book/effective-troubleshooting/ matched, except the "a unique request identifier across RPCs" quote, which is worded differently on the page. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents matched: the converting-failures quote, "graduate", the capability vs regression pass rates, "The most effective teams combine these methods" and "Read the transcripts!" are all on the page. https://code.claude.com/docs/en/agent-sdk/observability matched: span names, the hook beta requirement, silent export failure, CLAUDE_CODE_OTEL_DIAG_STDERR with v2.1.179, default export intervals, the content flags, OTEL_RESOURCE_ATTRIBUTES and the beta warning. I also opened these four, and each matched the lesson: platform.claude.com/docs/en/api/errors, platform.claude.com/docs/en/models/overview, sre.google/workbook/postmortem-culture and oreilly.com/ideas/tenets-of-sre (the 3x MTTR quote). I confirmed the "unreviewed postmortem", blameless, definition and trigger wording on sre.google/sre-book/postmortem-culture. The lab and exercise arithmetic (135 rows, 72 evidence rows, 6 and 30 search_kb counts, 14 and 23 traces, medians of 120 and 1050) is consistent with the code and the solution. I did not open the incident-response, emergency-response or being-on-call chapters.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/resources.md — Section 1, fact 6: The text "a unique request identifier across RPCs" is in quotation marks and attributed to the Effective Troubleshooting page. The page does not say that. It says "using a unique request identifier throughout the span of RPCs generated by various components". FIX: Replace the quoted string with the page's exact wording, or remove the quotation marks and paraphrase.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lesson.md — Section 3.7, second paragraph ("The SRE book recommends ..."): The same misquote is carried into the lesson, again as a direct quotation attributed to the SRE troubleshooting page. FIX: Quote the page's wording "using a unique request identifier throughout the span of RPCs generated by various components", or paraphrase without quotation marks. Section 6 ("Carry a unique request identifier across components") is already a paraphrase.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/resources.md — Section 1, fact 29, and lesson.md section 4 "What a trace can and cannot show": Both say telemetry records token counts by default. The observability page adds that token counts are recorded only when the API request returns usage data, so spans for failed or aborted requests may omit them. This matters here because the planted failures are failed requests. FIX: Add the caveat "token counts are recorded when the API request returns usage data, so failed or aborted requests may omit them" to fact 29 and to the lesson paragraph.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/resources.md — Section 1, fact 14, and lesson.md section 6 "The incident review": The workbook's Good Postmortem headings are listed as ending at Appendix. The page also has a "Graphs" heading after Appendix. The Action Items section also has theme sub-headings. The lesson says it lists "these headings". FIX: Add "Graphs" as the last heading, or say the list is abridged.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/resources.md — Header reading note and section 8: Some text is stale. Section 8 still says the 13.7, 13.8 and 9.x lessons "could not be checked", and the header says "not re-opened by this brief". review.md still says NOT REVIEWED with round 1. The lesson now relies on 13.8's `AgentHighErrorRatio`, which does exist in the 13.8 lesson and lab. FIX: Update section 8 and the header note to say AgentHighErrorRatio was confirmed in the 13.8 lesson.md and lab.md. Leave the 9.x task format as unverified.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/exercise.md — Part C item 1 (filename `runbook-order-400.md`) and Part B item 8: The runbook filename and the instruction to "say how to tell this failure from the rate-limit failure" reveal in advance that the failure is a 400 and that a 429 key is a distractor. Part B item 4 asks the learner to discover the error type. FIX: Rename the file to something neutral such as `runbook-order-agent.md`. Update the rubric and solution references to match. Reword Part C to say "from the other first-bad key your tool flags".
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lab.md — Step 12 expected result: The lab says a call with an invalid model name "is expected to fail with a 404". resources.md fact 20 lists 404 only as `not_found_error` generally. No fetched page confirms that a bad model name returns a 404. The text hedges ("if you get a different status, write down what you got"), but the expectation is stated as fact. FIX: Reword to "likely a 404 not_found_error; the errors page does not say which status a bad model name returns", or cite a page that does.

## Notes from the team

- Researcher: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/resources.md (all 8 sections, 30 key facts, 2 code samples, 6 resources).

  Could not verify:
  - Hamel Husain's guide and Langfuse docs were not opened, so they are not cited.
  - The OpenTelemetry GenAI conventions page gave no span names or stability level.
  - The full Claude Code Monitoring page was not opened.
  - The "3x MTTR" playbook claim comes from an O'Reilly excerpt, not the sre.google chapter.
  - The 13.7/13.8 tooling and the 9.x dataset format could not be checked, because those lessons don't exist yet.
  - pip install commands are standard usage, not quoted from a quickstart page.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/lesson.md

  Missing from the brief (lesson written without them, each flagged in section 10):
  - Which span attribute marks a failed span, so the trace-file `ok` field is invented.
  - Which Python exception attribute holds a failed call's request ID.
  - Import path for the SDK exception classes (`anthropic.X` assumed).
  - 13.7/13.8 alert names and trace format, and the 9.x task format (13.8 has no lesson.md yet).

  Unsure of: the Part 1 trace analyser, the worked diagnosis, the runbook shape and the eval-task JSON are the content team's own, not from reference code; all are labelled as such. No code was run.
- Practice Builder: Wrote lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.9-production-debugging/.

  I could not run any code. Expected outputs were worked out by hand.

  The practice is offline and costs nothing, apart from lab step 12, which is optional and costs a fraction of a cent. The `ok`, `time` and `err` fields in the trace files are my own format, not from the docs. The 13.7, 13.8 and 9.x formats were not available, so I used a recorded-trace fallback. Which attribute holds a failed call's request ID is left for the learner to find in lab step 12.
