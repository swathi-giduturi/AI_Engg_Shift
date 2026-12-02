# 13.9 Cheat sheet: Debugging production failures and continuous improvement

**What it is:** a method to go from an alert to a named root cause (triage, first bad span, hypothesis and test), then leave behind an incident review, a runbook entry and a regression evaluation task.

Maturity: troubleshooting, blameless postmortems, runbooks = **Established**. Failure to evaluation task, capability vs regression split = **Emerging**. Agent SDK traces = **Experimental** (beta; "Span names and attributes may change between releases"; SDK is 0.x).

## 1. Key terms

| Term | Meaning |
|---|---|
| Symptom | What you observe (alert fired, slow, wrong answers). |
| Root cause | The underlying reason. A release is where it lives, not what it is. |
| Triage / mitigation | Reduce harm before understanding the cause; the action is a mitigation (e.g. rollback, 13.7). |
| Hypothesis | A possible cause, specific enough to be tested (hypothetico-deductive: guess, then test). |
| Mutually exclusive test | A test whose result supports only one guess. |
| Trace / span | One request's record / one timed unit of work in it. |
| First bad span | Earliest span where something went wrong (not the last). |
| Request ID | Unique label per API call (`request-id` header, `request_id` in error body). |
| Runbook (Google: playbook) | Written steps for a known failure; written calm, followed stressed. |
| Incident review (postmortem) | Blameless written record of impact, mitigation, root causes, action items. |
| Capability eval | "Can the agent do this yet?" Low starting pass rate. |
| Regression eval | "Can it still do what it did?" Pass rate near 100%. |
| Golden signals | Latency, traffic, errors, saturation. |

## 2. How it works (diagnosis loop, then improvement)

1. Alert fires: note which alert and when (the symptom, e.g. `AgentHighErrorRatio`).
2. Triage: mitigate first (roll back for a bad release).
3. Preserve evidence: save failing traces and logs now.
4. Scope: which runs, which release tag; compare failing vs passing traces.
5. Find the first bad span: walk one failing trace from the start.
6. Hypothesis, then test with mutually exclusive outcomes (prefer read-only); keep notes. Rejected? Back to hypothesis.
7. Name the root cause and fix it.
8. Improvement: incident review (with action items), runbook entry (run once by someone else), evaluation task in the regression set.

## 3. Syntax and commands

Trace-file analysis (lesson's own JSONL format, not OpenTelemetry; `ok` field is invented):
```bash
python first_bad.py traces.jsonl
```
```python
def first_bad(spans):
    for row in sorted(spans, key=lambda r: r["seq"]):
        if not row["ok"]:
            return row
    return None
```
Agent SDK spans: `claude_code.interaction`, `claude_code.llm_request`, `claude_code.tool` (children `.blocked_on_user`, `.execution`), `claude_code.hook` (needs `ENABLE_BETA_TRACING_DETAILED=1` and `BETA_TRACING_ENDPOINT`).

Tracing env (pass via `ClaudeAgentOptions(env=OTEL_ENV)`):
```python
"CLAUDE_CODE_ENABLE_TELEMETRY": "1",
"CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
"OTEL_TRACES_EXPORTER": "otlp",
"OTEL_SERVICE_NAME": "support-triage-agent",
"OTEL_RESOURCE_ATTRIBUTES": "service.version=1.4.0,deployment.environment=production",
"CLAUDE_CODE_OTEL_DIAG_STDERR": "1",  # v2.1.179+; read via SDK stderr callback/option
```
Request ID and error classes:
```python
message = client.messages.create(model="claude-sonnet-5-5", max_tokens=1024, messages=messages)
print(f"ok request_id={message._request_id}")
# except anthropic.RateLimitError (429) / anthropic.BadRequestError (400) / anthropic.APIStatusError / anthropic.APIConnectionError
# Failed call: e.request_id (Python) / err.requestID (TypeScript); connection failure has no ID.
# Catch order: EnforcedSpendLimitReachedError, RateLimitError, APIConnectionError, APIStatusError.
# Import check on anthropic 2.14.0 found the class names; attributes not run.
```
Content opt-in flags (off by default): `OTEL_LOG_USER_PROMPTS=1`, `OTEL_LOG_TOOL_DETAILS=1`, `OTEL_LOG_TOOL_CONTENT=1` (needs tracing), `OTEL_LOG_RAW_API_BODIES`.

Evaluation task entry (field names are the lesson's own):
```json
{"id": "prod-inc-001", "source": "incident INC-001, release 1.4.0, get_ticket tool failed",
 "set": "regression", "input": "Summarise ticket T-1042 and suggest a priority.",
 "setup": "Mock ticket server holds synthetic ticket T-1042, titled 'Login page times out'.",
 "pass_criteria": ["The final answer contains the ticket title 'Login page times out'.",
                   "The final answer does not say the ticket could not be found."], "trials": 5}
```
Runbook fields: Title, Alert name, Symptom, Confirm in traces, First mitigation, Root-cause checks, Who to tell, Verify recovery, Links, Last tested (by someone not the author).

## 4. Decision rules

- Triage (roll back/divert/disable) first when users are being harmed; hunt the root cause after, not before.
- Treat a 400 right after a release as pointing at your own code/settings; a 429/500/529 with no release points at limits or the service. Heuristic only: a 400 can also be a spend limit; Claude Code workspace limits can return a 429.
- Write a full incident review when a pre-defined trigger is met (downtime beyond threshold, data loss, on-call intervention such as rollback, resolution time above threshold, monitoring failure), not for every small error.
- Prefer a code fix that makes the failure impossible (e.g. startup check, "prevent") over a runbook entry for that failure.
- Put a fixed production failure in the regression set; use synthetic data, grade outcome not path.
- Use content logging in production only if the pipeline is approved to store that data; otherwise reproduce with synthetic data.
- A runbook covers known failures only; for new ones fall back on hypothesis and test.

## 5. Common mistakes

- Hunting root cause before mitigating -> triage first.
- Destroying evidence -> save failing traces before/during mitigation.
- "Root cause: release 1.4.0" -> a release is where, not what; name the change.
- Blaming the last span -> walk from the start, stop at the earliest failure.
- Assuming same cause as last time -> treat it as one hypothesis and test it.
- Test that cannot separate guesses -> write what each result means first.
- Changing production unsafely to test -> prefer read-only tests.
- No notes -> log each idea, test and result as you go.
- Reading silence as health -> export fails silently; set `CLAUDE_CODE_OTEL_DIAG_STDERR=1`.
- No release tag / no request ID logged -> set `service.version`; log `_request_id` on every response and the `request_id` from every error body.
- Retrying a spend-cap 429 -> limit retries; read `error.details.error_code`.
- Untested runbook -> have another person run it once.
- Blaming a person; vague action items -> blameless; each item gets type, priority, one owner, tracking bug.
- Eval task never run on broken version / checks path / holds real data -> fail it on broken first, grade outcome, use synthetic data.

## 6. Numbers and limits

- Playbook recorded ahead gives "roughly a 3x improvement in MTTR" vs "winging it" (O'Reilly excerpt of Google material, not the SRE chapters; one reported result).
- SDK retries: 2 retries (3 attempts in all); `max_retries=0` turns off; backoff 0.5 to 8 s; follows an `x-should-retry` header if present, else retries connection errors, timeouts and 408, 409, 429, 500+; waits per the `retry-after` header when present; no retry inside a stream; a 400 is not retried unless `x-should-retry` says so.
- Export intervals: traces and logs 5 s, metrics 60 s; shorten with `OTEL_TRACES_EXPORT_INTERVAL` for short runs.
- Errors: 400 `invalid_request_error`, 401 `authentication_error`, 402 `billing_error`, 403 `permission_error`, 404 `not_found_error`, 409 `conflict_error`, 413 `request_too_large`, 429 `rate_limit_error`, 500 `api_error`, 504 `timeout_error`, 529 `overloaded_error`. 402 has no SDK class: catch `APIStatusError`, check `status_code`.
- Action item priorities P0 to P2 (levels not defined by source; team's own scale); types: prevent, mitigate, detect, repair, investigate.
- Versions recorded 2026-11-25: `anthropic` 2.14.0, `claude-agent-sdk` 0.2.189 (Python 3.10+).
- Lesson code is "Not run by the content team"; verify in the lab.

## 7. Interview one-liners

- **Alert five minutes after a release?** Symptom noted; triage (roll back) and save traces; scope by release tag; first bad span; hypothesis and read-only test; name the change; then review, runbook, eval task.
- **Every failing trace has the same release tag, so root cause?** No, a correlation. Test against old-release traces in the same window, then read the change.
- **All spans ok but answers are bad?** Span-error checks miss it; use outcome checks, read transcripts, find the earliest wrong step, reproduce with synthetic data.
- **What makes a runbook work?** Specific steps, confirm and verify lines, first mitigation, run by someone other than the author; it covers known failures only.
- **Failure to eval task?** Copy the input, strip data, outcome-based criteria, fail on broken, pass on fix, several trials, add to regression set (Emerging, no standard format).

## 8. Symptoms to first step

| Symptom | First step |
|---|---|
| Alert fires soon after a release | Triage (roll back), save failing traces, scope by release tag. |
| 400 right after a release | Suspect your own code or settings first (heuristic; a spend limit can also give 400). |
| 429, 500 or 529 with no release | Suspect limits or the service; for a 429 check `error.details.error_code` before retrying. |
| All spans ok but answers are bad | Use outcome checks, read transcripts, find the earliest wrong step. |
| No traces or metrics arriving | Set `CLAUDE_CODE_OTEL_DIAG_STDERR=1`; export fails silently. |
| Every failing trace shares one release tag | Correlation only; compare with old-release traces in the same window. |

## 8b. Added 2026-11 (deepening): key new facts

**Agent-specific failure modes**

| Mode | Signal | First step |
|---|---|---|
| Loop | many `llm_request` spans; subtype `error_max_turns` / `error_max_budget_usd` | Set `max_turns`, `max_budget_usd` (both default no limit); budget is checked after each response, so it can overshoot |
| Context overflow | `stop_reason` `model_context_window_exceeded` (treat as truncated); `compact_boundary` event; 413 above 128 MB | Move persistent rules to CLAUDE.md; compaction may drop early instructions |
| Retired model | 404 `not_found_error` | Deprecation table (re-read; dates move); 60 days' notice; alias retires too |
| Removed parameter | 400 after upgrade (`temperature`, `top_p`, `top_k` removed in API `2026-10-21`; prefill; `thinking.type.enabled`) | Read the exact message |
| Tool drift | `claude_code.tool_result` `success="false"`, `error_type` | Split by `service.version`; MCP `notifications/tools/list_changed` |
| Refusal | `stop_reason` `refusal` at HTTP 200; `claude_code.api_refusal` | Not an error; read `stop_details` |
| Silent degradation | all green, users unhappy | Sample and read transcripts; scheduled regression evals (our suggestion) |
| Prompt injection incident | no source found | Not covered; see module 10 |

Result subtypes: `success`, `error_max_turns`, `error_max_budget_usd`, `error_during_execution`, `error_max_structured_output_retries`. Capped runs have no `result` field. `usage` is main loop only; use `model_usage` for the tree.

**Incident management:** mitigate first (assess, mitigate, root cause, fix and postmortem). Roles: IC, Operations (only group changing the system), Communications, Planning. Declare early; handoff needs firm acknowledgment. Send regular updates. Severity SEV-1 to SEV-5 is one vendor's scheme (PagerDuty); if unsure, treat as the higher; define by % of users. MTTR only via O'Reilly; MTTD has no sourced definition.

**All spans OK, answer wrong:** span status is not answer quality. Check the grader first. Error analysis (community source): read, note, taxonomy, label, count, fix the top category. pass@k = at least one of k succeeds; pass^k = all k succeed. Content flags: `OTEL_LOG_TOOL_CONTENT=1` (60 KB cap via `CLAUDE_CODE_OTEL_CONTENT_MAX_LENGTH`, v2.1.214+), `OTEL_LOG_RAW_API_BODIES` (`1` or `file:<dir>`).

**Traces, sampling, logs**
- Head sampling decides early and may drop the failing trace. Tail sampling decides on the whole trace but needs all spans of a trace at one collector.
- `tail_sampling` (Beta): `decision_wait` 30s, `num_traces` 50000, `expected_new_traces_per_sec` 0, `policies`; types include `status_code`, `latency` (`threshold_ms`), `probabilistic` (`sampling_percentage`), `string_attribute`, `and`, `composite`; the README lists more (for example `always_sample`, `numeric_attribute`, `span_count`, `ottl_condition`, `drop`). Error-only drops "OK but wrong" traces.
- TraceQL: `{ status = error }`, `{ span:duration > 100ms }`, `{ resource.deployment.environment = "production" }`, `{ resource.service.name="frontend" } >> { status = error }`. Agent SDK attribute names unverified.
- Log join fields: `trace_id`, `span_id`, `trace_flags`. SDK sets `TRACEPARENT` inside an active span. Failure events: `claude_code.api_error` (`status_code`, `attempt`, `request_id`, `client_request_id`).
- Per-user: `enduser.id`, `tenant.id` in `OTEL_RESOURCE_ATTRIBUTES`, percent-encoded.
- Nested subagent spans: walk down from the failing parent `claude_code.tool` span to the deepest failure.

**Chaos and game days:** principles = steady-state hypothesis, minimise blast radius, automate. "Game day" not found in sources; Wheel of Misfortune is the sourced rehearsal. Chaos runs are not necessarily repeatable tests; log seeds.

**Not found in the sources:** injection incident procedure, MTTD, retention periods, other trace backends, log query languages, small-sample confidence method.

## 9. Links

- Effective Troubleshooting (Google SRE book): https://sre.google/sre-book/effective-troubleshooting/
- Postmortem Culture (SRE Workbook): https://sre.google/workbook/postmortem-culture/
- Demystifying evals for AI agents (Anthropic): https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
