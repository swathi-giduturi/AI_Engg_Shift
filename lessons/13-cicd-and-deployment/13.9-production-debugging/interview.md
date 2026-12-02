# 13.9 Interview questions — debugging production failures and continuous improvement

Nine questions an interviewer may ask for an agent engineering role (questions 6 to 9 are senior-level and were added in 2026-11). They map to JD line R8: monitor agents in production, debug failures, and drive continuous improvement.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise: "in my diagnosis of the 400 errors after release 3.2.0 I ..." is stronger than a general statement.

---

## Question 1 — An alert fires five minutes after a release. Walk me through what you do.

**A strong answer contains**

- Name the alert as the symptom. The cause is still unknown.
- Triage first: reduce harm before understanding. For a bad release, roll back. Save the failing traces and logs first or at the same time, so the evidence is not lost.
- Scope: which runs fail, and on which release tag. Compare failing traces with passing ones.
- Find the first bad span: the earliest failure, not the last step.
- State hypotheses, test them with mutually exclusive outcomes, prefer read-only tests, and write notes as you go.
- The rollback is mitigation, not the root cause. Keep going until you can name the change.
- Then the improvement part: incident review, runbook entry, evaluation task.

**A common weak answer**

"I'd check the logs and find the bug, then fix it." This skips triage, so users stay harmed while you search. It does not mention saving evidence, scope or hypotheses, and it treats debugging as guesswork.

---

## Question 2 — You find that every failing trace has the same release tag. Is that your root cause?

**A strong answer contains**

- No. It is a correlation. A release is where the cause lives, not the cause.
- Spurious correlation is one of the named pitfalls. Two things can happen together by chance.
- Next: write a hypothesis, and test it against a control group, for example traces from instances still on the old release in the same time window. If they pass, a cause outside the release is rejected.
- Then read the change: release notes, configuration, request settings. Name the specific change.
- Note what the trace can and cannot show: by default it shows structure (span, duration, tool name, tokens), not content.
- An example from your own work, such as a second failure type in the data that looked related and was not (a 429 before the release).

**A common weak answer**

"Yes, so we roll back and close it." Or "Yes, the release 2.1.0 caused it." This confuses where with what, and leaves the real change in place for the next release.

---

## Question 3 — How would you diagnose an agent that gives bad answers when every span in the trace is marked successful?

**A strong answer contains**

- A span-error check only sees failures a span marks as failed. A run where every span is `ok` and the answer is wrong passes straight through.
- Use outcome checks (9.4): grade the final state or output, not what the agent says it did.
- Read the transcripts. The Anthropic evaluation article's closing advice is "Read the transcripts!"
- Find the earliest step that went wrong in the trajectory (a wrong tool choice, a bad query, an ignored result), not the last.
- Limits of traces: by default no content is recorded, so you may need a synthetic reproduction with content logging on, never real data unless the pipeline is approved.
- Once understood, turn the case into an evaluation task with outcome-based criteria.

**A common weak answer**

"Look at the error rate." This misses the point of the question: the error rate does not move for this failure. A second weak answer is "turn on all logging in production", which ignores the cost and the privacy risk.

---

## Question 4 — What goes in a runbook entry, and how do you know it works?

**A strong answer contains**

- The shape: title, alert name, symptom, how to confirm from traces, first mitigation, root-cause checks, who to tell, how to verify recovery, links to the incident review and the evaluation task, and a "last tested" line.
- Written when calm, followed when stressed. Steps are specific enough to follow without the author.
- The first mitigation comes before the investigation.
- It works only if someone other than the author has run it. Untested procedures have lengthened real outages (the Google emergency-response example).
- Runbooks age. If the entry names spans from beta tracing, check it after each SDK upgrade.
- It covers known failures only. For a new failure you use the hypothesis-and-test method.
- A judgement point: if a code fix can make the failure impossible (a startup check), prefer that to a page that tells a person how to react.
- Honest evidence note: the "roughly 3x better MTTR" claim for playbooks comes from an O'Reilly excerpt of Google material, so state it as one reported result.

**A common weak answer**

"A wiki page with the steps to fix it." It has no trigger, no confirmation step, no verification and no test, and it assumes the author's knowledge.

---

## Question 5 — How do you turn a production failure into an evaluation task, and why does it matter?

**A strong answer contains**

- Copy the failing input. Remove secrets and personal data, and prefer synthetic data.
- State pass criteria as a checkable outcome (the final answer or state), not the path the agent took.
- Run it on the broken version and confirm it fails. Run it on the fix and confirm it passes. Run it several times, since agent runs vary.
- Put it in the regression set: the agent could do this, then could not, and now can again. A regression pass rate should sit near 100%.
- It matters because a fix that leaves nothing behind will come back. Anthropic's advice: converting user-reported failures into test cases keeps the suite reflecting real usage.
- Maturity note: this practice is Emerging. There is no standard tooling or format, so you use your own task format.
- Limits: one task is one case, and it will not catch its cousins. Evaluations in CI do not replace production monitoring and transcript review.

**A common weak answer**

"I add a test that checks the bug is fixed." It does not say the test must first fail on the broken version, does not mention outcome-based criteria or synthetic data, and does not separate regression from capability sets.

---

## Senior-level questions 6 to 9 (added 2026-11, deepening)

These four go beyond the basic loop. Answer them aloud in under three minutes each. Use your own lab steps 13 to 17 and Part D where you can. Where the lesson says no source was found, say so in your answer; a senior answer names what is not known.

## Question 6 (added 2026-11, deepening) — Quality has dropped for two weeks, but error rate, latency and every span look normal. How do you find out what is wrong and keep it from recurring?

**A strong answer contains**

- Why alerts miss it: status-code alerts and span status see errors, not answer quality. Spans carry no content by default.
- A real precedent: Anthropic's 2025 postmortem of three overlapping bugs. The degradation was "subtle and inconsistent", reports looked like random variation, and its evals "simply didn't capture" it. Its announced fixes were more sensitive evals, continuous quality evals on production, and privacy-preserving debugging tools.
- The method: sample suspect runs, read the transcripts, write open notes, build failure labels from the notes, count them, fix the top category first (a community workflow, so call it that). Check the grader before blaming the agent.
- Evidence limits: small label counts are leads, not measurements; the lesson teaches no confidence-interval method.
- What to leave running: the regression set on a schedule against production settings with an alert on a pass-rate drop (our suggestion, not a documented procedure), plus a deploy-time check for the specific failure.
- The postmortem question "why did our evals not catch it?"
- Privacy: do not turn on content flags with real data unless the pipeline is approved.

**A common weak answer**

"I'd add more alerts on errors." The error rate does not move. A second weak answer is "ask the model provider": it skips your own sampling, reading and counting, and ignores that your own change (a prompt, a tool, a compaction) is the likelier cause.

## Question 7 (added 2026-11, deepening) — Your backend keeps only 10% of traces. How do you make sure the traces you need for debugging exist?

**A strong answer contains**

- Head versus tail sampling: head decides early without seeing the whole trace and may keep none of the failing ones; tail decides after seeing the trace and is "almost always necessary" for large systems.
- Tail sampling's costs: hard to implement and operate (stateful, needs memory and monitoring), often vendor-specific. The Collector processor is Beta.
- The processor keys by name: `decision_wait`, `num_traces`, `expected_new_traces_per_sec`, `policies`; policy types `status_code`, `latency`, `probabilistic`, `string_attribute`, `and`, `composite`.
- The hard requirement: all spans of a trace must reach the same collector instance, or traces arrive partial or are dropped.
- The agent-specific trap: an error-only policy drops OK-but-wrong traces. Add a `probabilistic` share and a `string_attribute` policy on a flag your code sets (our design).
- What they do not know: retention periods and access controls of any backend were not verified, so they would check their own.

**A common weak answer**

"Turn up the sample rate to 100%." It ignores cost, privacy and the stateful-collector issue, and it does not say which traces matter. Another weak answer: "keep all error traces", which misses the wrong-answer case.

## Question 8 (added 2026-11, deepening) — Your agent breaks on a date with no deploy from your team. What can cause that, and how do you make it a routine check?

**A strong answer contains**

- Model retirement: lifecycle Active, Legacy, Deprecated, Retired; retired models fail with 404 `not_found_error`; at least 60 days' notice for publicly released models; the retirement covers the undated alias; partner platforms set their own schedules.
- Removed or changed parameters after an SDK or model upgrade: 400 `invalid_request_error`, such as `temperature`, `top_p`, `top_k` removed in API version `2026-10-21`, prefill not supported, `thinking.type.enabled` not supported. Read the exact message first.
- Other no-deploy causes: spend cap or rate limit (429 and the spend-limit subclass), context overflow (`model_context_window_exceeded`), refusal arriving as HTTP 200.
- Routine check: read the deprecation page on a schedule, export usage by model and key from the Console, run the regression set against production settings. Dates change, so they would not trust a copy.
- Triage-table thinking: symptom, likely cause, first check, mitigation, with the honest caveat that a 404 is only a hypothesis.

**A common weak answer**

"Roll back the last release." There was no release. Another weak answer: "retry with backoff", which cannot fix a retired model or a removed parameter.

## Question 9 (added 2026-11, deepening) — You are the incident commander for an agent outage. How do you run it, and what do you do about severity and communication?

**A strong answer contains**

- Mitigate first: assess impact, mitigate, root-cause analysis, then fix and postmortem. Roll back or disable before the cause is known; build the mitigation tools beforehand.
- The four roles: Incident Command, Operational Work (the only group modifying the system), Communication (the public face), Planning. One person may hold several in a small team; undelegated roles stay with the IC. Handoff needs "firm acknowledgment".
- Declare early. The book's triggers: a second team is needed, the outage is customer-visible, or it is unsolved after an hour of concentrated analysis.
- Severity: write your own scale with percentages of users or accounts affected; if unsure, treat it as the higher level. Say that the PagerDuty SEV-1 to SEV-5 scale is one vendor's, not a standard.
- Communication: regular updates, a channel agreed beforehand, announcement templates, announce the end. Silence is read as inaction.
- Keep a timestamped working record; it becomes the postmortem timeline.
- Evidence honesty: MTTD has no sourced definition in the lesson; MTTR's "3x" figure comes from an O'Reilly excerpt. Prompt-injection incidents have no sourced procedure: they would say so and point to module 10.
- Rehearsal: Wheel of Misfortune, and a small-blast-radius planted failure; "game day" as a named practice was not found in the sources.

**A common weak answer**

"I'd jump into the logs and find the root cause." This skips mitigation, roles and updates, and it leaves several people changing the system at once. A second weak answer lists SEV levels as if they were a standard.

---

## Self-check after answering

For each question (1 to 9), mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own lab or exercise.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
