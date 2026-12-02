# 13.9 Quiz — self-check

Sixteen questions, easy to hard (questions 11 to 16 were added in 2026-11). Answer in writing first, then check the answers at the end. No looking at the lesson while you answer.

---

**1. (easy)** An error-rate alert fires. What is it telling you: the symptom or the cause?

**2. (easy)** What is the first thing to do after an alert fires on a bad release: roll back, or hunt for the root cause? Which word does the lesson use for this step?

**3. (easy)** Name the three things you leave behind after an incident is fixed.

**4. (medium)** In a failing trace, the last span is a weak final answer, and the tool call at span 2 failed. Which span is the "first bad span", and why not the last?

**5. (medium)** You have two guesses for a failure. What makes a test of them good? Give an example from a trace file.

**6. (medium)** A failing request returns a 400 `invalid_request_error`, and it began right after a release. Does that point at your own code or settings, or at the service? What if it were a 429 that began with no release?

**7. (medium)** Your team says "the root cause was release 4.0.1" because rolling back fixed it. What is wrong with that statement, and what would you do next?

**8. (hard)** You add a new evaluation task from an incident and run it only on the fixed version, where it passes. What did you skip, and why does it matter?

**9. (hard)** By default, what does Agent SDK telemetry not record, and why does that limit a diagnosis from traces alone? Name one way to still reach a root cause without turning on content logging with real data.

**10. (hard)** A dashboard shows no traces for release 2.3.0 and the team says it is healthy. Give two reasons why that conclusion may be wrong, and one setting that helps you find out.

### Questions 11 to 16 (added 2026-11, deepening)

**11. (medium)** Error rate is flat and every span is OK, but users say answers got worse over two weeks. Why do your alerts and the first-bad-span method miss it? Name two things you would do.

**12. (medium)** An agent run ends with subtype `error_max_turns`. Which field is missing from that final message, what must your code check first, and what two options cap a runaway loop?

**13. (hard)** Your backend uses tail sampling with only an error-status policy. Users report wrong answers and you find no matching traces. Explain why, name one policy change, and state the requirement tail sampling places on how spans reach collectors.

**14. (hard)** From a date with no deploy, every call returns 404 `not_found_error`. Give the most likely cause, the first check, and one fact about the undated model alias.

**15. (hard)** A code review finds `except RateLimitError` above `except EnforcedSpendLimitReachedError`. What goes wrong in production, and why does nothing crash?

**16. (hard)** During an incident two engineers are changing settings at the same time and nobody has sent an update for 40 minutes. Which principles and roles from the lesson were broken, and what do you do now?

---

## Answers

**1.** The symptom. The alert says something is wrong. It does not say why. Monitoring answers "what's broken, and why?", and the alert is the first half.

**2.** Triage first. Make the system work as well as it can under the circumstances, for example by rolling back (the 13.7 procedure). Save the failing traces before anything expires. Then hunt the cause. The word is triage; the action that reduces harm is a mitigation.

**3.** An incident review (blameless, with action items), a runbook entry (for the next person, tested by someone other than the author), and an evaluation task in the regression set (so a repeat is noticed).

**4.** Span 2, the earliest span where something went wrong (the 9.4 rule). The weak final answer is usually a consequence: the model did not get what the tool should have returned. Fixing the last span would not remove the cause.

**5.** A good test has mutually exclusive outcomes, so the result can support only one guess. Example: guesses are "the knowledge-base server is down" and "the new release changed how the agent reaches it". Look at calls from the old release in the same time window. If the server were down they would fail too. If the release is at fault they pass. Prefer tests that only read, and write down what each result would mean before you run it.

**6.** A 400 that begins right after a release points at your own code or settings: the request itself was refused. A 429 that begins with no release points away from your code, towards a rate limit or spend cap, or the service. (A spend-cap 429 keeps failing until access resumes, so limit retries.) Both readings are heuristics, not proof: a 400 can also be a spend-limit error, and some limits return a 429.

**7.** A release is where the cause lives, not what the cause is. Rolling back is mitigation. It shows the release is involved. Next, name the specific change: compare old and new traces, read the release notes and configuration changes, test hypotheses, and write the root cause as a change.

**8.** You skipped running it against the broken version. If it passes there too, it does not test the failure, and it would not have caught the incident or the next one. Run it on the broken version (it must fail), then on the fix (it must pass), and run it several times because agent runs vary.

**9.** By default it records durations, model names, tool names and token counts. It does not record prompts, tool details or tool content (those flags are opt-in). So a trace shows structure (which span, how long, which release) and not what was said. Ways forward: use structure plus the release notes and error type; reproduce the failure with synthetic data in a safe place; read the change in the code. Leave content logging off unless your pipeline is approved to store that data.

**10.** Any two of: telemetry export fails silently and drops data when the endpoint is unreachable, while the agent keeps running; short runs can end before spans are exported (default trace export every 5 seconds); a release tag may be missing on the spans so they are filed elsewhere; the filter is wrong. "No traces" does not prove "no requests". Set `CLAUDE_CODE_OTEL_DIAG_STDERR=1` to see exporter errors (needs Claude Code v2.1.179 or later), or shorten `OTEL_TRACES_EXPORT_INTERVAL` for short runs.

**11.** (added 2026-11, deepening) Status-code alerts see errors, and span status is not answer quality. An OK span can hold a wrong answer, and by default spans do not record content. Anthropic's own postmortem describes this: the degradation was "subtle and inconsistent" and its evals "simply didn't capture" it. Any two of: sample suspect runs and read the transcripts; label them, count the labels and fix the top category first (community error-analysis workflow); check the grader before blaming the agent; run the regression set on a schedule against production settings and alert on a pass-rate drop (our suggestion, not a documented procedure); write a regression task for the top category.

**12.** (added 2026-11, deepening) A capped run has no `result` field. Check `subtype` first and read `result` only on `success`. The caps are `max_turns` (`maxTurns` in TypeScript) and `max_budget_usd` (`maxBudgetUsd`). Both default to no limit. The final message still has `total_cost_usd`, `usage`, `num_turns` and `session_id`, so you can log the cost and resume the session.

**13.** (added 2026-11, deepening) A wrong-answer trace has status OK, so an error-only policy drops it. Add a `probabilistic` policy for a random share, or a `string_attribute` policy on a flag your own code sets when a validator fires or a user gives a thumbs-down (that flag pattern is our design, not documented). The requirement: all spans for a given trace MUST be received by the same collector instance. If spans split across collectors, a trace may arrive partial or be dropped.

**14.** (added 2026-11, deepening) The model ID was probably retired. On the Claude API a retired model returns 404 `not_found_error`, with at least 60 days' notice given beforehand. First check the model deprecation table and the Console usage export (CSV by API key and model) to see which model your calls use. The retirement also covers the undated alias, so switching from a dated ID to its alias does not help. Change to the table's replacement. The table's dates change, so re-read the page. A 404 can also mean another missing resource, so this is the first hypothesis, not a certainty.

**15.** (added 2026-11, deepening) `EnforcedSpendLimitReachedError` is a subclass of `RateLimitError`, so the first branch catches it and the spend-limit branch never runs. A spend-cap 429 "keeps failing until access resumes", so the job retries calls that cannot succeed and burns time and calls. Nothing crashes: the only symptoms are wasted retries, time and a rising error rate. Fix: catch the narrow class first.

**16.** (added 2026-11, deepening) Broken: "maintain a clear line of command", "designate clearly defined roles" (Operational Work is "the only group modifying the system"), and the communication advice to send regular updates (the workbook says "people will automatically assume nothing is being done" otherwise). Now: declare or confirm an incident commander, name one Operations lead as the only person changing the system, have the Communications lead send an update at once (even "no new information"), and keep a timestamped record of what has been changed so far.
