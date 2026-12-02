# 13.9 Debugging production failures and continuous improvement: runbooks, incident reviews, turning failures into evaluation tasks

**Outcome:** you can diagnose a planted failure from traces alone, write the runbook entry, and add the failure to the evaluation set.

A limit on "from traces alone": the traces localise the failure. They give you the span, the release and the duration. They do not name the root cause. For that you also need the change record, such as the release notes or the configuration diff.

**Maturity:** this lesson mixes three levels, so each part is labelled.

- **Established:** the troubleshooting method, blameless postmortems and runbooks. These are long-standing practice, documented in Google's Site Reliability Engineering (SRE) books. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/), [postmortem book](https://sre.google/sre-book/postmortem-culture/))
- **Emerging:** turning failures into evaluation tasks, and the split between capability and regression evaluations. Anthropic recommends it, but the brief found no standard tooling or format. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Experimental:** Agent SDK traces. The docs call tracing beta and warn that "Span names and attributes may change between releases." The SDK package is version 0.x. ([observability](https://code.claude.com/docs/en/agent-sdk/observability), [PyPI](https://pypi.org/project/claude-agent-sdk/))
- **Established (added 2026-11, deepening):** incident roles, "mitigate first", and severity levels. These come from the Google SRE books and a vendor guide. The specific severity scale in section 3.11 is one vendor's, not a standard. Tail sampling is an Established concept in the OpenTelemetry docs, but the Collector processor is Beta. ([workbook](https://sre.google/workbook/incident-response/), [sampling](https://opentelemetry.io/docs/concepts/sampling/))
- **Emerging (added 2026-11, deepening):** online quality monitoring of agents and error analysis of traces. Anthropic's own postmortem says it is moving to continuous production evaluations. No standard tooling was found. ([postmortem](https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues))
- **Experimental (added 2026-11, deepening):** applying chaos-engineering principles to agents. The principles are published, but no agent-specific source was opened. ([principles](https://principlesofchaos.org/))

**How the added sections were checked (added 2026-11, deepening):** every added fact comes from a page the brief opened on 2026-11-27 and from nothing else. The brief records what each page said. Where a page did not cover a point, the lesson says so in plain words. Anything that could not be verified is listed at the end of section 10.

**Cost note:** the main route in this lesson reads a recorded trace file. It calls no model and costs nothing. The optional live route runs an agent, and each run costs API credit. A planted-failure exercise needs only a few runs. ([models](https://platform.claude.com/docs/en/models/overview))

**Fallback:** this topic can reuse your 13.7 deployment and your 13.8 Prometheus alert rules (for example `AgentHighErrorRatio`). If they are not in a usable state, the lab gives a recorded trace file with a failure planted in it. (Content team's plan, not from the docs.)

---

## 1. Why this matters

**In the job description**

- **R8** — "Monitor agents in production, debug failures, and drive continuous improvement." Topic 13.8 covered "monitor". This lesson covers the other two parts. "Debug failures" is the diagnosis loop. "Drive continuous improvement" is what you do after the fix: the incident review, the runbook entry and the new evaluation task.

**In real systems**

An alert tells you that something is wrong. It does not tell you why. Monitoring is meant to answer two questions, "what's broken, and why?" The first is the symptom and the second is the cause. ([monitoring](https://sre.google/sre-book/monitoring-distributed-systems/))

Finding the cause under pressure is a skill with a known method. Writing the method down ahead of time pays off. One Google source reports that recording best practices in a "playbook" ahead of time "produces roughly a 3x improvement in MTTR as compared to the strategy of 'winging it.'" MTTR means mean time to repair: the average time from a failure to its repair. ([tenets](https://oreilly.com/ideas/tenets-of-sre)) Note where this number comes from: an O'Reilly excerpt of Google material, not the SRE book chapters themselves.

A fixed failure that leaves nothing behind will come back. Anthropic's advice for agents is: "Converting user-reported failures into test cases ensures your suite reflects actual usage." ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

The module 13 lab ends with exactly this job: a planted failure that you diagnose and roll back.

---

## 2. Prerequisites

You need two earlier topics.

- **13.8 Production monitoring.** You must have Prometheus alert rules on error rate, latency and cost for a deployed agent, and you must have seen one alert fire. The 13.8 error-rate alert is named `AgentHighErrorRatio`. That alert is where this lesson starts. Through 13.8 you also have its own prerequisites: 13.7 (you can roll back a bad release) and 9.5 (you can read a trace).
- **9.4 Trajectory analysis.** You must know the words *trajectory* (the complete record of one run), *outcome* (the final state, not what the agent says it did), *task*, *trial* and *grader*. You must also know the rule from 9.4: find the earliest step that went wrong, not the last one.

Nothing else is assumed. 13.8 gives you the alerts (Prometheus rules). The traces come from 9.5, and the brief could not check which tracing tool or trace format you used there. So this lesson works with a plain recorded trace file. A live tracing backend is optional.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Incident, symptom, root cause

An **incident** is an event where the production system misbehaves badly enough that someone must act. (Our working definition for this lesson.)

A **symptom** is what you can observe: the error-rate alert fired, runs are slow, answers are wrong. A **root cause** is the underlying reason. Good monitoring pages a person on symptoms, and "every page should be actionable". ([monitoring](https://sre.google/sre-book/monitoring-distributed-systems/)) A **page** here means an urgent alert sent to a person.

The four numbers that Google calls the **golden signals** are "latency, traffic, errors, and saturation". ([monitoring](https://sre.google/sre-book/monitoring-distributed-systems/)) Your 13.8 alerts on error rate and latency are two of them.

### 3.2 Triage comes first

**Triage** means reducing the harm before you understand the cause. The SRE book says to "make the system work as well as it can under the circumstances" before you hunt the root cause. The options it names are to divert traffic, drop traffic to prevent a cascading failure, or disable subsystems. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))

For your agent service, the triage step you already know is the rollback from 13.7. An action that reduces harm is called a **mitigation**.

Two warnings go with triage.

- **Preserve the evidence.** Keep logs and other evidence for later analysis. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/)) Save the failing traces before anything expires or is overwritten.
- **A rollback that works is not a root cause.** It tells you the bad release is involved. It does not tell you what in the release was wrong. (Content team's advice.)

### 3.3 The troubleshooting method: guess, then test

The method has a long name: the **hypothetico-deductive method**. In plain words: guess, then test.

1. Look at what the system is doing.
2. Use that and your knowledge of the system to "hypothesize potential causes for the failure". A **hypothesis** is a possible cause, stated clearly enough to be tested.
3. Test each one. You can compare what you observe with what the hypothesis predicts. Or you can actively change ("treat") the system and watch what happens.
4. Repeat until you find the root cause. Then fix it and write it up.

Source: [troubleshooting](https://sre.google/sre-book/effective-troubleshooting/)

Three questions help you form the first guess: what, why, where. "A malfunctioning system is often still trying to do something." Ask what it is doing, why it is doing that, and where its resources or output are going. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))

### 3.4 What makes a good test

"An ideal test should have mutually exclusive alternatives." ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/)) **Mutually exclusive** means the result can support only one of your guesses. A test that fits both guesses teaches you nothing.

Three more rules from the same page:

- Run the most likely tests first, and weigh the risk of each one.
- Active tests can change later results. If you restart a service to test a guess, the evidence may be gone.
- "Take clear notes of what ideas you had, which tests you ran, and the results you saw."

### 3.5 Four traps

The SRE book lists four common pitfalls. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))

1. Looking at symptoms that are not relevant, or misreading the metrics.
2. Changing the system in an unsafe way to test a guess.
3. Assuming that a past cause is happening again.
4. Chasing a spurious correlation. That is two things that happen together by chance, where neither causes the other.

Its advice is to favour likely causes: "when you hear hoofbeats, think of horses not zebras".

### 3.6 Traces and the first bad span

From 9.5: a **trace** is the record of one request through the system. A **span** is one timed unit of work inside a trace.

If your agent runs on the Agent SDK with tracing on, the spans are these. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

| Span | What it covers |
|---|---|
| `claude_code.interaction` | One turn. The parent of the others. |
| `claude_code.llm_request` | Each API call: model, latency, token counts. |
| `claude_code.tool` | Each tool call. Its children are `claude_code.tool.blocked_on_user` and `claude_code.tool.execution`. |
| `claude_code.hook` | Each hook run. Needs detailed beta tracing (`ENABLE_BETA_TRACING_DETAILED=1` and `BETA_TRACING_ENDPOINT`), which also changes where logs and traces go. It is not on with the three standard variables. |

Four terms you will meet. **OpenTelemetry** is a standard for exporting traces. **OTLP** is the transport protocol it uses to send them. An **exporter** is the part inside the agent process that sends spans out. A **collector** is a program that receives the spans and passes them on to a backend. (Plain-language definitions by the content team.)

A subagent's spans nest under the parent's `claude_code.tool` span, so a whole delegation chain is one trace. Spans carry `session.id` by default. Filter on it to see several `query()` calls as one timeline. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

The **first bad span** is the earliest span in a failing trace where something went wrong. It is the same rule as 9.4: do not blame the last step. A failed run often ends with a weak final answer, but the damage was done several spans earlier. (Content team's advice, building on 9.4.)

### 3.7 The request ID

A **request ID** is a unique label for one API call. Every Claude API response has a `request-id` header, with a value like `req_018EeWyXxfu5pfWkrYcMdjWG`. The same value appears as `request_id` in an error body. Include it when you contact support. The Python and TypeScript SDKs expose it as `_request_id` on response objects. ([errors](https://platform.claude.com/docs/en/api/errors))

**Reading it from a failed call (added 2026-11, deepening).** In the Python SDK a failed call raises an exception, and the ID is on the exception as `e.request_id`. That is the `request_id` field of the error body. `APIStatusError` also exposes `status_code`, `type`, `api_message`, `error_code` and `details`. In TypeScript the property is `err.requestID`. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors), [errors](https://platform.claude.com/docs/en/api/errors))

Two cases have no ID to read.

- A connection failure has no response, so it has no request ID. The `APIConnectionError` branch has nothing to log except your own correlation data. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))
- On Claude Platform on AWS a response carries two IDs: `x-amzn-requestid` (the primary one, indexed in CloudTrail) and `request-id` (Anthropic's, for Anthropic support). Read other headers with `with_raw_response`. ([errors](https://platform.claude.com/docs/en/api/errors))

On the log side, the Agent SDK events `claude_code.api_error` and `claude_code.api_request` both carry `request_id`, and `claude_code.api_error` also has `client_request_id`. So you can join an SDK event to the API call that caused it. ([monitoring](https://code.claude.com/docs/en/monitoring-usage), page read only in part)

The general idea is older than this API. The SRE book recommends "using a unique request identifier throughout the span of RPCs generated by various components" so that log entries from different components can be matched. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/)) An RPC (remote procedure call) is one component calling another over the network.

### 3.8 The runbook

A **runbook** (Google's word is **playbook**) is a written set of steps for a known kind of problem. You write it while calm. You follow it while stressed.

One honest note: the Managing Incidents chapter (Google SRE book, chapter 14) that the brief opened does not use either word. It says to "Develop and document your incident management procedures in advance". ([incident-response](https://sre.google/sre-book/incident-response/))

A runbook that nobody has tried is a risk. In one real outage described by Google, the rollback procedures "were flawed, which lengthened the outage", because they had not been tested beforehand. Engineers "needed to be more familiar with the tools and to test them more routinely." ([emergency-response](https://sre.google/sre-book/emergency-response/)) So test every runbook step before you rely on it.

### 3.9 The incident review (postmortem)

An **incident review**, or **postmortem**, is "a written record of an incident, its impact, the actions taken to mitigate or resolve it", plus the root causes and the follow-up actions. ([postmortem book](https://sre.google/sre-book/postmortem-culture/))

It must be **blameless**. It focuses on the contributing causes "without indicting any individual or team". The reason is practical: blame makes people hide facts. ([postmortem book](https://sre.google/sre-book/postmortem-culture/))

An **action item** is one follow-up task that comes out of the review. "A postmortem without subsequent action is indistinguishable from no postmortem." ([postmortem workbook](https://sre.google/workbook/postmortem-culture/))

### 3.10 From failure to evaluation task

From 9.4 you know a **task**: one test with inputs and pass criteria. This lesson adds two names for groups of tasks. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

- A **capability evaluation** asks "can the agent do this yet?" It starts at a low pass rate.
- A **regression evaluation** asks "can the agent still do what it could do before?" Its pass rate should sit near 100%.

Capability tasks that reach high pass rates can "graduate" into the regression suite.

A production failure that you have fixed belongs in the regression set. The agent could do the task, then it could not, and now it can again. The new task makes sure you notice if it breaks a second time. (Content team's advice, building on the article.)

Anthropic's article ends by saying the most effective teams combine methods: "automated evals for fast iteration, production monitoring for ground truth, and periodic human review for calibration." Its comparison table lists user feedback and manual transcript review as separate methods of their own. Separately, its closing advice is "Read the transcripts!" ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

### 3.11 Incident management: order, roles, severity, updates (added 2026-11, deepening)

Sections 3.2 to 3.5 are about finding the cause. This section is about running the incident around it. Maturity: Established.

**Mitigate first.** The SRE workbook says: "first responders must prioritize mitigation above all else, or time to resolution suffers." The order for an active incident is: assess impact, mitigate, root-cause analysis, then fix and postmortem. Generic mitigations, such as rolling back a release or draining a cluster, can be applied before the cause is known. Build the mitigation tools before the incident. The workbook says Google aims "to first stop the impact of an incident, and then find the root cause". ([workbook](https://sre.google/workbook/incident-response/))

**Four roles** (SRE book). One person can hold several roles in a small team. Any role not delegated stays with the incident commander. ([managing-incidents](https://sre.google/sre-book/managing-incidents/))

| Role | Job, in the book's words |
|---|---|
| Incident Command (IC) | "holds the high-level state about the incident". |
| Operational Work (the workbook calls the lead OL) | "the only group modifying the system during an incident". |
| Communication (CL) | "the public face of the incident response task force". Sends periodic updates. |
| Planning | Longer-term issues: bugs, handoffs, tracking changes so they can be reverted. |

The workbook names the roles IC, OL (Operations Lead) and CL (Communications Lead). ([workbook](https://sre.google/workbook/incident-response/))

**Declare early.** The book says: "It is better to declare an incident early". Its team treats an event as an incident if any of these hold: a second team is needed; the outage is customer-visible; it is unsolved after an hour of concentrated analysis. On a handoff, the outgoing commander waits for "firm acknowledgment of handoff" and says the other person is now commander. ([managing-incidents](https://sre.google/sre-book/managing-incidents/))

**Four working principles** from the workbook: "Maintain a clear line of command", "Designate clearly defined roles", "Keep a working record of debugging and mitigation as you go", "Declare incidents early and often". For communication: send regular updates, because "people will automatically assume nothing is being done" otherwise. Agree a channel beforehand. Prepare announcement templates. Announce when the incident is over. ([workbook](https://sre.google/workbook/incident-response/))

**Severity levels.** Severity is a label that says how bad an incident is and who must be involved. The scheme below is a vendor's published scheme (PagerDuty), not a standard. Use it as a model for your own. ([PagerDuty](https://docs.pagerduty.com/ops-guides/incident-response-guide/severity-levels))

| Level | Meaning (vendor's words) |
|---|---|
| SEV-1 | "Critical issue that warrants public notification and liaison with executive teams". |
| SEV-2 | "Critical system issue actively impacting many customers' ability to use the product". |
| SEV-3 | "Stability or minor customer-impacting issues that require immediate attention from service owners". |
| SEV-4 | "Minor issues requiring action, but not affecting customer ability to use the product". |
| SEV-5 | "Cosmetic issues or bugs, not affecting customer ability to use the product." |

Two rules from the same page. If you are unsure which level applies, "treat it as the higher one". Make definitions specific, "usually referring to a % of users/accounts affected". ([PagerDuty](https://docs.pagerduty.com/ops-guides/incident-response-guide/severity-levels))

**MTTR and MTTD.** MTTR (mean time to repair) appears in this lesson only through the O'Reilly excerpt in section 1. The workbook incident chapter does not use the term. It speaks of "time to resolution". MTTD (mean time to detect) was not defined on any page the brief opened, so this lesson gives no sourced definition. The sourced link between detection and review is the postmortem trigger "a monitoring failure", which usually means someone found the problem by hand. ([workbook](https://sre.google/workbook/incident-response/), [postmortem book](https://sre.google/sre-book/postmortem-culture/))

**A real case.** The workbook's PagerDuty case study rotated the IC and on-call every four hours, made decisions on the call and recorded them in Slack. ([workbook](https://sre.google/workbook/incident-response/))

### 3.12 Agent-specific production failure modes (added 2026-11, deepening)

Classic services fail with errors. Agents also fail by getting worse without any error. The modes below are the ones the brief could source. Each has what it is, how it shows in traces or events, and what to do.

**1. Silent quality degradation.** Anthropic's own postmortem is the best documented case. Between early August and early September 2025, three overlapping infrastructure bugs degraded Claude responses. ([postmortem](https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues))

- A context-window routing error sent some Sonnet 4 requests to servers set up for the 1M-token window. About 0.8% of requests were affected from August 5, and 16% in the worst hour on August 31.
- An output-corruption misconfiguration on TPU servers made rare tokens, such as Thai or Chinese characters, appear in English output.
- An approximate top-k XLA:TPU miscompilation sometimes dropped the most probable token.

Why it was hard to see, per the same post: the degradation was "subtle and inconsistent". Reports looked like random variation. The evals it ran "simply didn't capture the degradation users were reporting", partly because Claude often recovers from isolated mistakes. Privacy controls limited engineers' access to user interactions. And "we relied too heavily on noisy evaluations". The changes announced were more sensitive evals, continuous quality evals on real production systems, and faster debugging tooling that protects privacy. After the corruption bug, a deploy-time test for unexpected characters was added. ([postmortem](https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues))

The lesson to take: status-code alerts and span status cannot see this. Anthropic's article names production monitoring as the post-launch method "to detect distribution drift and unanticipated real-world failures". ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) Running your regression set on a schedule against production settings, and alerting when the pass rate drops, is our suggestion, not a documented procedure. Your postmortem for such an incident should ask "why did our evals not catch it", as Anthropic's did.

**2. Runaway loops.** The Agent SDK has no turn or spend limit by default. `max_turns` (`maxTurns` in TypeScript) and `max_budget_usd` (`maxBudgetUsd`) both default to "No limit". The docs' own example sets `max_turns=30` with the comment "Prevent runaway sessions". ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) In a trace a loop looks like many `claude_code.llm_request` spans in one interaction, often with the same tool called again and again (our reading).

When a cap is hit, the final `ResultMessage` has a subtype and no `result` field. Every subtype carries `total_cost_usd`, `usage`, `num_turns` and `session_id`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

| `subtype` | Meaning |
|---|---|
| `success` | Finished normally. |
| `error_max_turns` | Hit the turn limit. |
| `error_max_budget_usd` | Hit the spend limit. |
| `error_during_execution` | An error interrupted the loop, for example a cancelled request. After a session crash, cost fields may be zeroed and `stop_reason` is `null`. |
| `error_max_structured_output_retries` | No valid structured output within the retry limit. |

A single-shot `query()` raises after yielding an error result, so wrap the loop in try/except. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) Budget caps are checked after each response arrives. So spend can pass the cap by up to the cost of one response plus any running subagents. Subagent spend counts toward the total, and a new subagent fails with `Budget limit reached` once the cap is hit. These cap behaviours need Claude Code v2.1.217 or later. `usage` covers only the main loop. Use `model_usage` (Python) or `modelUsage` for the whole tree. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**3. Context overflow.** At the API level, `stop_reason` of `model_context_window_exceeded` means "The response filled the model's context window". The documented action is "Treat the response as truncated." It is available on Claude 4.5 and later. Earlier models need the beta header `model-context-window-exceeded-2025-08-26`. A different value, `max_tokens`, means the reply hit your own limit. If it was cut off during a tool call, retry with a higher `max_tokens` to get the full tool use. When streaming, `stop_reason` is `null` in `message_start` and is set in `message_delta`. ([stop reasons](https://platform.claude.com/docs/en/api/handling-stop-reasons); the brief read only the first part of this long page.)

At the agent level, context builds up across turns: system prompt, tool definitions, history, tool inputs and outputs. When it nears the limit the SDK compacts automatically and emits a `SystemMessage` with `subtype: "compact_boundary"`. Compaction replaces older messages with a summary, so early instructions "may not be preserved". Persistent rules belong in CLAUDE.md. A `PreCompact` hook receives `trigger` (`manual` or `auto`). A subagent returns only its final response, so the parent context grows by a summary. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

Request size is a separate limit. The Messages API maximum is 128 MB (Batch 256 MB, Files 500 MB). Above it the API returns 413 `request_too_large`. On the first-party API, Cloudflare returns it before the request reaches the API servers. ([errors](https://platform.claude.com/docs/en/api/errors))

A symptom to watch for (our reading): an agent that follows its instructions early in a long run and ignores them later, with a `compact_boundary` event in between.

**4. Model retirement and removed parameters.** These are "release" failures that happen with no release of yours. Model lifecycle states are Active, Legacy, Deprecated ("still functional but no longer recommended") and Retired ("Requests to retired models fail"). On the Claude API a retired model returns 404 `not_found_error`. Anthropic gives "at least 60 days' notice before model retirement for publicly released models". Partner platforms (Bedrock, Google-managed) set their own schedules. To audit what you still call, use the Console Usage page, Export, CSV broken down by API key and model. ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))

Rows read on 2026-11-27. These dates change, so re-read the page. ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))

Staleness warning: by the time you read this, the Sonnet 4.5 retirement date (November 30, 2026) has passed. The deprecations page (re-read 2026-12-01) lists `claude-sonnet-4-5-20250929` as Retired on Anthropic-operated platforms, so calls there are expected to return 404 `not_found_error` on the Claude API; on Amazon Bedrock (`bedrock-runtime`) the page says it is still available as a deprecated model. The Haiku 4.5 row ("not sooner than October 15, 2026") had already passed when the page was read. The dates above are kept as recorded. Re-read the deprecations page before any lab or production use.

| Model ID | State | Retirement | Replacement |
|---|---|---|---|
| `claude-sonnet-4-5-20250929` | Retired November 30, 2026 (Anthropic-operated platforms; deprecated 2026-09-30); still deprecated on Amazon Bedrock, see page. Read on: this row was recorded 2026-11-27 as Deprecated | November 30, 2026 | `claude-sonnet-5-5` |
| `claude-opus-4-5-20251101` | Deprecated 2026-11-23 | January 22, 2027 | `claude-opus-5-5` |
| `claude-haiku-4-5-20251001` | Active | not sooner than October 15, 2026 | not stated in the brief |

`claude-sonnet-4-20250514` and `claude-opus-4-20250514` are already Retired (June 15, 2026). The retirement also covers the undated alias, for example `claude-sonnet-4-5`. ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))

Parameter removal is the same kind of failure. `temperature`, `top_p` and `top_k` were removed in API version `2026-10-21` and now return a 400 error. Other 400 `invalid_request_error` messages that appear after a model or SDK change, quoted exactly: ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations), [errors](https://platform.claude.com/docs/en/api/errors))

- `This model does not support assistant message prefill. The conversation must end with a user message.`
- `"thinking.type.enabled" is not supported for this model. Use "thinking.type.adaptive" and "output_config.effort" to control thinking behavior.`
- For modified thinking blocks, a message containing `` `thinking` or `redacted_thinking` blocks in the latest assistant message cannot be modified. These blocks must remain as they were in the original response. ``

Read the exact message first. It names the cause.

**5. Tool schema drift.** A tool's schema or backend changes and the agent's calls start to fail. In the Agent SDK, the event `claude_code.tool_result` has `tool_name`, `tool_use_id`, `request_id`, `success` (`"true"` or `"false"`), `duration_ms` and `error_type` (for example `"Error:ENOENT"`). Only with `OTEL_LOG_TOOL_DETAILS=1` does it add `error` and `tool_input`. `tool_input_size_bytes` and `tool_result_size_bytes` are always present. A rise in `success="false"` after a deploy, split by `service.version`, is the signal. ([monitoring](https://code.claude.com/docs/en/monitoring-usage); the brief read only the first part of this page, so events after `claude_code.tool_decision` were not seen.)

On the MCP side (spec revision 2025-06-18 only; a newer one exists and was not read): a server that declares `capabilities.tools.listChanged: true` SHOULD send `notifications/tools/list_changed` when its tool list changes, and the client then calls `tools/list` again. There are two error channels: protocol errors (JSON-RPC, for example code `-32602` with `Unknown tool: invalid_tool_name`) and tool execution errors (`isError: true` in the result). Clients SHOULD validate tool results before passing them to the model, implement timeouts and log tool usage. ([MCP tools spec](https://modelcontextprotocol.io/specification/2025-06-18/server/tools))

**6. Refusals are not errors.** `stop_reason: "refusal"` arrives as a normal HTTP 200. `stop_details` names the category, and is `null` for other stop reasons. The telemetry event `claude_code.api_refusal` is logged when a request returns one. So a trace with all spans OK can still hold a refusal. ([stop reasons](https://platform.claude.com/docs/en/api/handling-stop-reasons), [monitoring](https://code.claude.com/docs/en/monitoring-usage))

**7. Prompt-injection incidents: not covered by a source.** No page the brief opened gives an incident procedure for an agent that was hijacked by injected text. What can be cited: the MCP spec says clients SHOULD show tool inputs to the user before calling a server "to avoid malicious or accidental data exfiltration", and Agent SDK content logging is off by default. ([MCP tools spec](https://modelcontextprotocol.io/specification/2025-06-18/server/tools), [observability](https://code.claude.com/docs/en/agent-sdk/observability)) The module 10 lessons are the place to look. This lesson does not invent a procedure.

### 3.13 "All spans OK but the answer is wrong", at scale (added 2026-11, deepening)

The first-bad-span method needs a bad span. Many agent failures have none. Span status is not answer quality. The Agent SDK spans record durations, model names, tool names and token counts (token counts may be missing on failed or aborted requests). They do not record content unless you turn it on. So a green trace can hold a wrong answer. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

Content flags and their details: ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

- `OTEL_LOG_USER_PROMPTS=1` and `OTEL_LOG_TOOL_DETAILS=1`.
- `OTEL_LOG_TOOL_CONTENT=1` adds a `tool.output` span event. It is truncated at 60 KB by default, set by `CLAUDE_CODE_OTEL_CONTENT_MAX_LENGTH`. It needs Claude Code v2.1.214 or later. MCP, WebFetch and WebSearch results need v2.1.283 or later.
- `OTEL_LOG_RAW_API_BODIES` takes `1` (inline, truncated at 60 KB) or `file:<dir>`.

**Check the grader before you blame the agent.** Anthropic: "You won't know if your graders are working well unless you read the transcripts and grades from many trials." Some evals "have subtle failure modes that result in low scores even with good agent performance". One example in the article is an overly strict grader that made a strong model look weak. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**Error analysis** is a way to find failure patterns by reading real traces and counting them. This workflow is from a community source, a practitioner's field guide. It is not an official standard. ([field guide](https://hamel.dev/blog/posts/field-guide/))

1. Read real interactions first ("Look at your data").
2. Write an open-ended note for each trace.
3. Build a taxonomy of failure modes from the notes, bottom-up. An LLM may help with this.
4. Label each trace with a category.
5. Count the labels in a pivot table.
6. Fix the most frequent category first.

The post's example: "just three issues accounted for over 60% of all problems". A test for date handling took success from 33% to 95%. It prefers binary pass/fail judgements with a written critique. ([field guide](https://hamel.dev/blog/posts/field-guide/))

**Non-determinism.** Runs vary, so one failed run is weak evidence. Anthropic defines two measures. "pass@k measures the likelihood that an agent gets at least one correct solution in k attempts". "pass^k measures the probability that all k trials succeed". pass^k suits customer-facing agents that need consistency. Also watch for eval saturation: it "occurs when an agent passes all of the solvable tasks, leaving no room for improvement". ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) The brief gives no confidence-interval method for small samples, so this lesson teaches none.

The practical loop: sample suspect runs, read transcripts, tag them, count, pick the top category, then write one regression task for it (section 6). Grade "what the agent produced, not the path it took". ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

---

## 4. Architecture and execution flow

### Diagram: one incident, start to finish

```mermaid
flowchart TD
    A[1. Alert fires: the symptom] --> B[2. Triage: mitigate, e.g. roll back]
    B --> C[3. Preserve evidence: save the failing traces]
    C --> D[4. Scope: which runs, which release tag]
    D --> E[5. First bad span in a failing trace]
    E --> F[6. Hypothesis: a possible cause]
    F --> G[7. Test with mutually exclusive outcomes]
    G -->|guess rejected| F
    G -->|guess supported| H[8. Root cause, then the fix]
    H --> I[9. Incident review with action items]
    I --> J[10. Runbook entry, run once by someone else]
    I --> K[11. Evaluation task in the regression set]
    K --> L[Runs before every release]
    J --> A
```

Steps 1 to 8 are the **diagnosis loop**. Steps 9 to 11 are **continuous improvement**: each incident leaves the system better prepared for the next one.

### Step by step

The order of steps 1 to 8 is the content team's advice. The sources for the single ideas are cited.

1. **The alert fires.** Note which alert, and when. This is the symptom. ([monitoring](https://sre.google/sre-book/monitoring-distributed-systems/))
2. **Triage.** Make the system work as well as it can. For a bad release, roll back (13.7). ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))
3. **Preserve the evidence.** Export or copy the failing traces now. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))
4. **Scope the failure.** Which runs fail? All of them, or some? Compare the release tag on failing traces with the tag on passing traces. If you set `OTEL_SERVICE_NAME` and `OTEL_RESOURCE_ATTRIBUTES` (for example `service.version=1.4.0,deployment.environment=production`), the tag is on every span, metric and event. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
5. **Find the first bad span.** Open one failing trace. Walk it from the start. Stop at the earliest span that went wrong.
6. **Write a hypothesis.** One sentence, specific enough to be wrong.
7. **Test it.** Choose a test whose result supports only one guess. Prefer tests that only read. Write down the idea, the test and the result. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))
8. **Name the root cause and fix it.** If the test rejected the guess, go back to step 6.
9. **Write the incident review.** Blameless, with action items. ([postmortem book](https://sre.google/sre-book/postmortem-culture/))
10. **Write the runbook entry.** Then have another person run it once. ([emergency-response](https://sre.google/sre-book/emergency-response/))
11. **Add the evaluation task.** Confirm that it fails on the broken version and passes on the fixed one.

### What a trace can and cannot show

By default, Agent SDK telemetry does not record content. It records durations, model names, tool names and token counts only. Content is opt-in through these flags: `OTEL_LOG_USER_PROMPTS=1`, `OTEL_LOG_TOOL_DETAILS=1`, `OTEL_LOG_TOOL_CONTENT=1` (which needs tracing) and `OTEL_LOG_RAW_API_BODIES`. The docs say: "Leave these unset unless your observability pipeline is approved to store the data your agent handles." ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

So a diagnosis from traces alone usually works from structure: which span, how long, how many tokens, which release. It does not work from the words the user typed. Plan for that.

### If the first bad span is an API call

When the first bad span is a call to the Claude API, the error type narrows the cause quickly. ([errors](https://platform.claude.com/docs/en/api/errors))

| HTTP status | Error type | Meaning |
|---|---|---|
| 400 | `invalid_request_error` | Bad request. Also returned when a spend limit is reached, and the API might use it for other 4XX statuses. |
| 401 | `authentication_error` | API key problem. |
| 402 | `billing_error` | Billing problem. |
| 403 | `permission_error` | Not permitted. |
| 404 | `not_found_error` | Not found. |
| 409 | `conflict_error` | Conflict. |
| 413 | `request_too_large` | The request is too large. |
| 429 | `rate_limit_error` | Rate limit or spend cap. |
| 500 | `api_error` | Internal error. |
| 504 | `timeout_error` | Timeout. |
| 529 | `overloaded_error` | Temporarily overloaded. |

The error body has a top-level `type: "error"`, an `error` object with `type` and `message`, and a `request_id` field. Some errors add `error.details.error_code`. One example is `enforced_spend_limit_reached` on a 429. A spend-cap 429 "keeps failing until access resumes", so limit your retries. ([errors](https://platform.claude.com/docs/en/api/errors))

A useful split for forming hypotheses (our reading of the table):

- **A 400 that started right after a release** usually points at your own code or settings. This is a heuristic, not a rule: a 400 can also mean a spend limit, and Claude Code workspace limits can return a 429 instead. ([errors](https://platform.claude.com/docs/en/api/errors)) A real example message is `tool_choice: type "tool" and "any" are not supported for this model.` It appears when a request forces a tool on models such as Claude Sonnet 5.5 and Claude Opus 5.5. ([errors](https://platform.claude.com/docs/en/api/errors))
- **A 429, 500 or 529 that started with no release** points away from your code, towards limits or the service.

Know what the SDK already did before the error reached you. By default it retries a failed request up to two times, which is three attempts in all. It follows an `x-should-retry` header if one is present. Otherwise it retries connection errors, timeouts, and statuses 408, 409, 429 and 500 or above. It waits as the `retry-after` header says, or else uses exponential backoff from 0.5 to 8 seconds. It does not retry an error inside a stream. ([errors](https://platform.claude.com/docs/en/api/errors)) So a slow failing run may be three attempts, not one.

### Failure-mode triage table (added 2026-11, deepening)

The rows are the content team's suggestion. The facts inside them are sourced in section 3.12.

| Symptom in traces or events | Likely cause | First check | Mitigation |
|---|---|---|---|
| Many `claude_code.llm_request` spans in one interaction; subtype `error_max_turns` | Loop | Repeated tool arguments in the same trace | Cap `max_turns` and `max_budget_usd`; resume the session |
| 404 `not_found_error` starting on a date, no deploy | Model retired | The deprecation table | Change the model ID |
| 400 after an SDK or model upgrade | Removed parameter, prefill, thinking-block handling | Read the exact message | Remove or fix the parameter |
| `success="false"` spike after a deploy | Tool schema or backend drift | Compare `service.version`; read `error_type` | Roll back (13.7) |
| `compact_boundary`, then instructions ignored | Compaction dropped early instructions | Events around the boundary | Move persistent rules to CLAUDE.md |
| 413 `request_too_large` | Request above 128 MB | Request size | Send less data |
| `stop_reason` `refusal`, HTTP 200 | Refusal, not an error | `stop_details` category | Handle as a normal outcome |
| All spans OK, users unhappy | Quality drift | Sample and read transcripts; run the eval set against the live model | Section 3.13 |

### Nested subagent spans: walk down, not along (added 2026-11, deepening)

A subagent's spans nest under the parent's `claude_code.tool` span. ([observability](https://code.claude.com/docs/en/agent-sdk/observability)) If you read all spans in time order, a failing subagent tool and its parent tool both look like separate failures. Our advice: start at the failing parent `claude_code.tool` span and walk down its children to the deepest failing span. Part 7 in section 5 shows this in code. (Content team's advice.)

### Where traces live: sampling, queries and logs (added 2026-11, deepening)

**Sampling decides which traces exist.** If your backend only keeps a sample, the failing trace may not be there.

- **Head sampling** "make[s] a sampling decision as early as possible", without seeing the whole trace. An example is a fixed percentage of trace IDs.
- **Tail sampling** decides "by considering all or most of the spans within the trace". For large systems it is "almost always necessary to use Tail Sampling". Its drawbacks: it is hard to implement, hard to operate (it is stateful and needs resources and monitoring), and often vendor-specific. Example criteria: always keep traces that contain an error; sample by overall latency.

Source: [sampling](https://opentelemetry.io/docs/concepts/sampling/)

The Collector `tail_sampling` processor (OpenTelemetry Collector contrib, Beta, traces only) has these keys: `decision_wait` (default `30s`), `num_traces` (default `50000`), `expected_new_traces_per_sec` (default `0`) and `policies` (required). Policy types include `status_code` (`OK`, `ERROR`, `UNSET`), `latency` (`threshold_ms`), `probabilistic` (`sampling_percentage`), `string_attribute` (`key`, `values`), `and` (the type is `and`, not `and_`) and `composite`. This is not the full list: the README lists 17 types in all, among them `always_sample`, `numeric_attribute`, `span_count`, `ottl_condition` and `drop`. Read the README for the rest. ([tail sampling README](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md), read as processed text)

One hard requirement: "All spans for a given trace MUST be received by the same collector instance for effective sampling decisions." If the spans of one trace reach different collectors, decisions are wrong. A trace you wanted may arrive partial or be dropped. ([tail sampling README](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md))

What this means for agents (a conclusion, not a documented statement): a trace with "all spans OK but wrong answer" has status OK. An error-only policy drops it. You need a `probabilistic` policy, or a `string_attribute` policy on a flag that your own code sets, for example when a validator or a thumbs-down fires. That flag pattern is our design and is not documented. Part 6 in section 5 shows the config.

**Queries.** Grafana Tempo's query language is TraceQL. These examples are copied from its docs. Attributes use the `span.` or `resource.` prefix with a period. Intrinsics such as `span:duration` use a colon. Tempo needs the Parquet block format, which is the default. ([TraceQL](https://grafana.com/docs/tempo/latest/traceql/construct-traceql-queries/))

```text
{ status = error }
{ span:duration > 100ms }
{ span.http.method = "GET" }
{ resource.deployment.environment = "production" }
{ resource.service.name="frontend" } >> { status = error }
{ span.http.status_code = 200 } | count() > 3
```

Not run by the content team. The lab does not run this. Run it yourself only if you have a Tempo backend, a contrib Collector, or an API key and budget.

`>>` finds descendant spans. Mapped to this lesson: `resource.deployment.environment` and `service.version` come from `OTEL_RESOURCE_ATTRIBUTES`, and the `>>` form can find a failing tool span under a subagent's parent `claude_code.tool` span. The attribute names on Agent SDK spans were not verified, so any query you write on them is illustrative.

**Logs.** For logs to join traces, for log formats other than OTLP, the OpenTelemetry spec says to use the field names `trace_id` and `span_id` (lowercase hex) and `trace_flags` (W3C traceflags). JSON logs carry them as top-level keys. All three are optional. ([log correlation](https://opentelemetry.io/docs/specs/otel/compatibility/logging_trace_context/)) Agent SDK event log records carry the app's `trace_id` and `span_id` when `TRACEPARENT` is set. Events outside an active span get them only from Claude Code v2.1.212. The SDK injects `TRACEPARENT` and `TRACESTATE` automatically when you call `query()` inside an active span. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

The failure events to search: `claude_code.api_error` ("Logged when an API request to Claude fails") has `model`, `error`, `status_code` (absent for non-HTTP errors such as connection failures), `duration_ms`, `attempt` ("Number of attempts made, including the initial request"), `request_id` and `client_request_id`. `claude_code.api_request` has `model`, `cost_usd`, `duration_ms`, token counts and `request_id`. Metrics: `claude_code.cost.usage` (USD) and `claude_code.token.usage` (with `type` of input, output, cacheRead or cacheCreation). Standard attributes include `session.id`, `app.version`, `event.sequence` and `prompt.id`. ([monitoring](https://code.claude.com/docs/en/monitoring-usage), partly read)

A note on `attempt`: because the SDK retries by default (see above), one slow failure may show `attempt` of 3.

Worked example (illustrative only; the field layout of real records was not verified). Suppose you find one `claude_code.api_error` record with `status_code` 400, `attempt` 1, `request_id` `req_...` and `trace_id` `abc...`. Step 1: join on `trace_id` to find the trace and the failing `claude_code.llm_request` span. Step 2: a 400 on attempt 1 is not a retry artefact, so read the error message. Step 3: give the `request_id` to support if you cannot explain it.

**Not verified:** trace retention periods and access-control defaults for any backend, and log query languages (LogQL, Loki, Cloud Logging). The brief did not open those pages, so this lesson states no retention figure.

### A worked diagnosis

The scenario and the trace below are **made up for illustration**. The tool name `get_ticket`, the version numbers and the layout are invented. Your trace backend will show the same ideas with different field names.

The setting: a support-triage agent with a ticket-lookup tool. Release 1.4.0 went out at 10:00. At 10:05 the error-rate alert from 13.8 (`AgentHighErrorRatio`) fired.

In the traces below, the `claude_code.interaction` time is the whole turn. It includes overhead outside the child spans, so it is not the sum of the children. The diagnosis does not use it.

A passing trace, release 1.3.2:

```text
trace t-101  service.version=1.3.2
  claude_code.interaction                          ok    4100 ms
    1  claude_code.llm_request                     ok     900 ms
    2  claude_code.tool         get_ticket         ok     420 ms
    3  claude_code.llm_request                     ok    1300 ms
```

A failing trace, release 1.4.0:

```text
trace t-205  service.version=1.4.0
  claude_code.interaction                          ok    6900 ms
    1  claude_code.llm_request                     ok     880 ms
    2  claude_code.tool         get_ticket         FAIL    30 ms   <- first bad span
    3  claude_code.llm_request                     ok     950 ms
    4  claude_code.tool         get_ticket         FAIL    28 ms
    5  claude_code.llm_request                     ok     940 ms
    6  claude_code.tool         get_ticket         FAIL    31 ms
    7  claude_code.llm_request                     ok    1500 ms
```

The notes an engineer would write, following the steps above:

| Step | Note |
|---|---|
| Symptom | `AgentHighErrorRatio` fired at 10:05. |
| Triage | Rolled back to 1.3.2 at 10:12. Error rate returned to normal. Saved 20 failing traces first. |
| Scope | Every failing trace carries `service.version=1.4.0`. No trace with 1.3.2 fails. |
| First bad span | Span 2, the first `get_ticket` call. It fails in about 30 ms. The normal time is about 420 ms. |
| What, why, where | The agent is still trying to do its job: it calls the tool three times, then gives up. The last span (7) is a symptom, not the cause. |
| Hypothesis A | The ticket server is down. |
| Hypothesis B | Release 1.4.0 changed how the agent reaches the ticket server. |
| Test | Look at traces from 10:00 to 10:12 that carry 1.3.2 (instances not yet updated). If A is true they fail too. If B is true they pass. Read-only, no risk. |
| Result | The 1.3.2 traces in that window pass. A is rejected. B is supported. |
| Next test | Read the configuration change in release 1.4.0. |
| Root cause | The planted change. In this made-up story, 1.4.0 renamed the environment variable that holds the ticket server's address, so the tool failed before it made a network call. That fits the 30 ms failure time. |

Look at what made this work. The test had mutually exclusive outcomes. The first bad span was span 2, not span 7. The rollback was recorded as mitigation, and the search for the cause continued after it.

---

## 5. Small working example

Three short pieces. The first analyses a recorded trace file. The second makes API failures easy to trace. The third tags every span with the release. Four more pieces (Parts 4 to 7, added 2026-11) follow Part 3: failed-call request IDs, loop caps, tail sampling and nested spans.

### Part 1 — find the first bad span across a trace file (learning prototype)

The script reads a file with one JSON object per line, one line per span. This file format is the content team's own. It is not an OpenTelemetry format. Example lines:

```json
{"trace": "t-205", "version": "1.4.0", "seq": 1, "span": "claude_code.llm_request", "name": "", "ok": true, "ms": 880}
{"trace": "t-205", "version": "1.4.0", "seq": 2, "span": "claude_code.tool", "name": "get_ticket", "ok": false, "ms": 30}
```

Not run by the content team — you will run and verify it in the lab.

```python
import json, sys
from collections import Counter, defaultdict

def load(path):
    traces = defaultdict(list)
    with open(path) as f:
        for line in f:
            row = json.loads(line)
            traces[row["trace"]].append(row)
    return traces

def first_bad(spans):
    for row in sorted(spans, key=lambda r: r["seq"]):
        if not row["ok"]:
            return row
    return None

traces = load(sys.argv[1])
by_release, first_bad_spans = Counter(), Counter()
for trace_id, spans in traces.items():
    version = spans[0]["version"]
    bad = first_bad(spans)
    by_release[(version, "failed" if bad else "ok")] += 1
    if bad:
        first_bad_spans[(bad["span"], bad["name"])] += 1
        print(f"{trace_id} v{version} first bad: seq {bad['seq']} "
              f"{bad['span']} {bad['name']} ({bad['ms']} ms)")

print("\ntraces per release:")
for (version, state), n in sorted(by_release.items()):
    print(f"  {version} {state}: {n}")
print("\nfirst bad span, counted:")
for (span, name), n in first_bad_spans.most_common():
    print(f"  {n} x {span} {name}")
```

Not run by the content team — you will run and verify it in the lab.

This script is the content team's own. It is not from the docs. Only the span names come from the docs. ([observability](https://code.claude.com/docs/en/agent-sdk/observability)) Run it as `python first_bad.py traces.jsonl`.

**What each important part does**

- `load` groups the lines by trace. `defaultdict(list)` creates an empty list the first time a trace ID is seen.
- `first_bad` sorts one trace's spans by `seq`, their order in the run, and returns the earliest one where `ok` is false. This is step 5 of the diagnosis loop.
- `by_release` counts failed and passing traces per release. This is step 4, scope. If every failure sits on one release, you have a strong lead. It is a lead, not a cause.
- `first_bad_spans` counts which span fails first, across all failing traces. If 19 of 20 traces fail first at the same tool, favour that tool. This is the "horses not zebras" advice turned into a count. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))
- The script prints findings. It does not decide the cause. You still write the hypothesis and choose the test.

**What this prototype does not do**

- It only sees failures that a span marks as failed. A run where every span is `ok` but the answer is wrong passes straight through. Those need outcome checks and transcript reading (9.4).
- It does not read a real tracing backend. The brief does not say which span attribute marks an error, so the `ok` field is invented. In the lab you map your own backend's fields to this shape.
- It does not handle nested subagent spans. Part 7 below extends it to nested spans.
- Mapping to OpenTelemetry: in an OpenTelemetry backend, `ok` false corresponds to span status ERROR (the tail-sampling README names the statuses OK, ERROR and UNSET). The `id` and `parent` fields that Part 7 adds correspond to span ID and parent span ID. The exact field names on Agent SDK spans were not verified. ([tail sampling README](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md))

### Part 2 — record the request ID and the kind of API error (learning prototype)

```python
import anthropic

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-sonnet-5-5"

def call_and_log(messages):
    try:
        message = client.messages.create(
            model=MODEL, max_tokens=1024, messages=messages
        )
        print(f"ok request_id={message._request_id}")
        return message
    except anthropic.RateLimitError as exc:
        print(f"429 rate limit or spend cap: {exc}")
        raise
    except anthropic.BadRequestError as exc:
        print(f"400 bad request, not retried unless x-should-retry: {exc}")
        raise
    except anthropic.APIStatusError as exc:
        print(f"API error status={exc.status_code}: {exc}")
        raise
    except anthropic.APIConnectionError as exc:
        print(f"connection failure, no response arrived: {exc}")
        raise

call_and_log([{"role": "user", "content": "Hello, Claude"}])
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the Request ID sample in the docs. What we changed: we added `import anthropic`, which the docs sample omits. We use the model ID `claude-sonnet-5-5` from the models page, where the docs sample has `claude-sonnet-5`. We wrapped the call in a function with `except` branches. Those branches are lesson work, built from the exception class list on the same page. Sources: [errors](https://platform.claude.com/docs/en/api/errors), [models](https://platform.claude.com/docs/en/models/overview)

**What each important part does**

- `message._request_id` is the request ID of a successful call. Log it on every call, not only on failures. Then any run can be matched to one exact API request later. ([errors](https://platform.claude.com/docs/en/api/errors))
- `RateLimitError` is the class for a 429. It can mean a rate limit or a spend cap, so the message says both. ([errors](https://platform.claude.com/docs/en/api/errors))
- `BadRequestError` is the class for a 400. Status 400 is not in the list the SDK retries, so the failure you see is normally the first and only attempt, unless the response carries an `x-should-retry` header (which overrides the status list). ([errors](https://platform.claude.com/docs/en/api/errors))
- `APIStatusError` covers every error response. It comes after the two specific classes, so it catches the rest: 401, 403, 404, 5xx and so on. A 402 has no class of its own. You catch `APIStatusError` and compare `status_code`. ([errors](https://platform.claude.com/docs/en/api/errors))
- `APIConnectionError` is a connection failure. No response arrived, so there is no status code. ([errors](https://platform.claude.com/docs/en/api/errors))
- Each branch ends with `raise`. The function records the failure and then lets it continue upward. It does not hide it.
- `print` stands in for your structured logger from 9.5.

**What this prototype does not do**

- It does not read the request ID of a *failed* call. The attribute is `e.request_id` on the exception. Part 4 below does it. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))
- It does not handle `OverloadedError` (529), `InternalServerError` (every 5xx) or `APITimeoutError` (client timeout) separately. Those classes exist. ([errors](https://platform.claude.com/docs/en/api/errors))
- The class list in this lesson is the short one. The full SDK list (read 2026-11-27) also has `ConflictError` (409), `ContentTooLargeError` (413), `UnprocessableEntityError` (422), `GatewayTimeoutError` (504) and `APIError` (every error in the table except a dropped stream). A 503 with `overloaded_error` counts as a 5xx, not a 529. ([errors](https://platform.claude.com/docs/en/api/errors))
- A spend-cap 429 has its own subclass, `EnforcedSpendLimitReachedError`. It must be caught before `RateLimitError`. Part 4 shows the order. The errors page (SDK error types) says "`RateLimitError` also catches `EnforcedSpendLimitReachedError`". ([errors](https://platform.claude.com/docs/en/api/errors), [handle-errors](https://platform.claude.com/docs/en/api/handle-errors))
- It does not change `max_retries`. The default is two retries. `0` turns retries off. ([errors](https://platform.claude.com/docs/en/api/errors))

### Part 3 — tag every span with the release (learning prototype)

```python
OTEL_ENV = {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    # Required for traces, which are in beta.
    "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
    "OTEL_TRACES_EXPORTER": "otlp",
    "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
    "OTEL_EXPORTER_OTLP_ENDPOINT": "http://collector.example.com:4318",
    # Added by us: name the service and tag the release on every span.
    "OTEL_SERVICE_NAME": "support-triage-agent",
    "OTEL_RESOURCE_ATTRIBUTES":
        "service.version=1.4.0,deployment.environment=production",
    # Added by us: print exporter errors instead of failing silently.
    "CLAUDE_CODE_OTEL_DIAG_STDERR": "1",
}
# Pass it to the agent as in 9.5: ClaudeAgentOptions(env=OTEL_ENV)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the official telemetry sample. What we changed: we kept only the traces exporter and removed the metrics exporter, the logs exporter and the authorization header line. We added the last three settings. We left out the `query()` call, which is unchanged from the docs. Source: [observability](https://code.claude.com/docs/en/agent-sdk/observability)

**What each important part does**

- The first three settings turn tracing on. Traces need all three. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- `OTEL_EXPORTER_OTLP_ENDPOINT` is where the spans are sent. The address shown is the docs' placeholder. Locally, point it at a local OpenTelemetry Collector. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- `OTEL_SERVICE_NAME` and `OTEL_RESOURCE_ATTRIBUTES` are applied to every span, metric and event. This is what makes step 4 (scope) possible: you can split traces by `service.version`. The service name is invented. The version string is the docs' example. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- `CLAUDE_CODE_OTEL_DIAG_STDERR` matters because telemetry export fails silently. An unreachable endpoint drops the data and the agent still runs. This setting shows exporter errors, but you must read the diagnostics through the SDK's `stderr` callback (Python) or `stderr` option (TypeScript). Setting the variable alone may show nothing. It needs Claude Code v2.1.179 or later. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- Set the version from your release process, not by hand. A tag that nobody updates is worse than no tag. (Content team's advice.)

### Part 4 — catch errors by kind and log the request ID of a failed call (learning prototype) (added 2026-11, deepening)

```python
import anthropic

client = anthropic.Anthropic()

try:
    client.messages.create(
        model="claude-opus-5-5",
        max_tokens=1024,
        messages=[{"role": "user", "content": "Hello, Claude"}],
    )
except anthropic.EnforcedSpendLimitReachedError as e:
    # One error code: enforced_spend_limit_reached
    print("Monthly spend cap reached:", e.api_message)
except anthropic.RateLimitError as e:
    # One HTTP status: any other 429
    print("Rate limited. Request ID:", e.request_id)
except anthropic.APIConnectionError:
    # An error with no response, such as a network failure or a timeout
    print("Connection failed")
except anthropic.APIStatusError as e:
    # Every other error response
    print(e.status_code)  # HTTP status
    print(e.type)  # error.type
    print(e.api_message)  # error.message
    print(e.error_code)  # error.details.error_code if any
    print(e.details)  # error.details if any
    print(e.request_id)  # request_id
```

Not run by the content team — you will run and verify it in the lab.

Source: the "Catch errors by kind" Python sample on the handle-errors page. What we changed: we added `import anthropic`, which the docs sample omits. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))

**What each important part does**

- Order matters: narrow before broad. `EnforcedSpendLimitReachedError` is a subclass of `RateLimitError`, so it must come first. Then `RateLimitError`, then `APIConnectionError`, then `APIStatusError`. The subclass statement is on the errors page: "A class also catches its subclasses, so put the narrower class first." ([errors](https://platform.claude.com/docs/en/api/errors)) The order itself is the handle-errors sample's. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))
- `e.request_id` is the ID to log and to give to support. The connection branch prints no ID because a connection failure has no response. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))
- `e.type` is the key for stream errors. A connection that drops mid-stream raises `httpx2.TransportError` in Python, with no error event. An error event inside a stream arrives as `APIStatusError` with HTTP status 200 or missing, so check `e.type` (for example `"overloaded_error"`). The SDK does not retry it. ([errors](https://platform.claude.com/docs/en/api/errors), [handle-errors](https://platform.claude.com/docs/en/api/handle-errors))
- The model ID here is the one in the docs sample. Check it against the models page and the deprecation table before you rely on it.

### Part 5 — an agent loop with caps, and the result subtype logged (learning prototype) (added 2026-11, deepening)

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage


async def run_agent():
    session_id = None
    try:
        async for message in query(
            prompt="Find and fix the bug causing test failures in the auth module",
            options=ClaudeAgentOptions(
                allowed_tools=["Read", "Edit", "Bash", "Glob", "Grep"],
                setting_sources=["project"],
                max_turns=30,  # Prevent runaway sessions
                max_budget_usd=1.00,  # added by us
                effort="high",
            ),
        ):
            if isinstance(message, ResultMessage):
                session_id = message.session_id
                if message.subtype == "success":
                    print(f"Done: {message.result}")
                elif message.subtype == "error_max_turns":
                    print(f"Hit turn limit. Resume session {session_id}.")
                elif message.subtype == "error_max_budget_usd":
                    print("Hit budget limit.")
                else:
                    print(f"Stopped: {message.subtype}")
                if message.total_cost_usd is not None:
                    print(f"Cost: ${message.total_cost_usd:.4f}")
    except Exception as error:
        print(f"Session ended with an error: {error}")


asyncio.run(run_agent())
```

Not run by the content team. Needs claude-agent-sdk and an API key; each run costs API credit.

Source: the "Put it all together" Python sample on the agent-loop page. What we changed: we removed the inline comments on three options, shortened one print message, and added `max_budget_usd=1.00`. The option name `max_budget_usd` is from the docs. The value 1.00 is ours. The `max_turns=30` line is the docs' own. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**What each important part does**

- `max_turns` and `max_budget_usd` stop a runaway loop. Both default to no limit. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `ResultMessage` is the final message. Its `subtype` tells you why the run ended. A capped run has no `result` field, so read `result` only on `success`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `try/except` is there because a single-shot `query()` raises after yielding an error result. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- Log `subtype`, `num_turns` and `total_cost_usd` for every run. A rising share of `error_max_turns` is an early sign of a loop.
- The budget is checked after each response arrives, so real spend can pass the cap a little. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

### Part 6 — keep the traces you will need: tail-sampling config (learning prototype) (added 2026-11, deepening)

```yaml
processors:
  tail_sampling:
    decision_wait: 10s
    num_traces: 50000
    expected_new_traces_per_sec: 10
    policies:
      - name: errors-only
        type: status_code
        status_code:
          status_codes: [ERROR]
      - name: slow-traces
        type: latency
        latency:
          threshold_ms: 5000
      - name: ten-percent
        type: probabilistic
        probabilistic:
          sampling_percentage: 10
```

Not run by the content team. The lab does not run this. Run it yourself only if you have a Tempo backend, a contrib Collector, or an API key and budget.

Source: the content team wrote this config. It is not copied from the README. We used key names and policy types from the README (`decision_wait`, `num_traces`, `expected_new_traces_per_sec`, `policies`, and the `status_code`, `latency` and `probabilistic` policy types). The policy names (`errors-only`, `slow-traces`, `ten-percent`) and the values (`num_traces: 50000`, `expected_new_traces_per_sec: 10`, `decision_wait: 10s`, `threshold_ms: 5000`, `sampling_percentage: 10`) are ours. The README's own example uses `num_traces: 100` and policies named test-policy-5 (status_code), test-policy-2 (latency) and test-policy-4 (probabilistic). Check every key against the README. ([tail sampling README](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md))

**What each important part does**

- `errors-only` keeps traces with an error status. `slow-traces` keeps traces slower than 5000 ms. `ten-percent` keeps a random 10%, which is how "OK but wrong" traces can still reach your backend.
- `decision_wait` is how long the processor waits for spans of a trace before it decides. Its default is `30s`. `num_traces` is how many traces it holds in memory. ([tail sampling README](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md))
- The processor only works if all spans of a trace reach the same collector instance. This config does not set that up. It is a deployment concern.

### Part 7 — first bad span with nested subagent spans (learning prototype) (added 2026-11, deepening)

This extends Part 1. The file format is still the content team's own, not OpenTelemetry. We add two fields, `id` and `parent`, so that spans can nest. The real OTLP layout and the exact attribute names on Agent SDK spans were not read by the brief, so this is a simplification. In an OpenTelemetry backend, `ok` false corresponds to span status ERROR (the tail-sampling README names OK, ERROR, UNSET), and `id` and `parent` correspond to span ID and parent span ID. The exact field names on Agent SDK spans were not verified. Example lines:

```json
{"trace": "t-9", "id": "a", "parent": null, "seq": 1, "span": "claude_code.interaction", "name": "", "ok": true, "ms": 5000}
{"trace": "t-9", "id": "b", "parent": "a", "seq": 2, "span": "claude_code.tool", "name": "subagent", "ok": false, "ms": 900}
{"trace": "t-9", "id": "c", "parent": "b", "seq": 3, "span": "claude_code.tool", "name": "get_ticket", "ok": false, "ms": 30}
```

```python
import json, sys
from collections import defaultdict

def load(path):
    traces = defaultdict(list)
    with open(path) as f:
        for line in f:
            row = json.loads(line)
            traces[row["trace"]].append(row)
    return traces

def first_bad(spans):
    children = defaultdict(list)
    for row in spans:
        children[row["parent"]].append(row)

    def walk(parent_id):
        for row in sorted(children[parent_id], key=lambda r: r["seq"]):
            deeper = walk(row["id"])
            if deeper:
                return deeper
            if not row["ok"]:
                return row
        return None

    return walk(None)

for trace_id, spans in load(sys.argv[1]).items():
    bad = first_bad(spans)
    if bad:
        print(f"{trace_id} deepest first bad: {bad['span']} {bad['name']}")
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `children` groups spans by their parent. Top-level spans have `parent` of `null`, which Python reads as `None`.
- `walk` visits the children of one span in `seq` order. For each child it first looks deeper. If a descendant failed, that descendant is returned. Only if no descendant failed does it check the child itself. So with the sample lines, it reports `get_ticket` (span c), not the `subagent` span (b).
- A parent span that is `ok` but has a failed child is still reported. That covers a failure the parent handled.
- It is a prototype: it does not handle spans from several processes with clock differences, and it relies on `seq` being correct. In the sample, only `get_ticket` is printed, because the walk stops at the first deepest failure in each trace.

---

## 6. Real-world use

In production the diagnosis is one part of a longer routine. The parts below are what a team keeps on file.

### Before any incident

- **Decide the review triggers in advance.** Google's list: user-visible downtime or degradation beyond a threshold; data loss; on-call intervention such as a release rollback or rerouting of traffic; a resolution time above a threshold; a monitoring failure, which usually means someone found the problem by hand. Any stakeholder may also request a review. ([postmortem book](https://sre.google/sre-book/postmortem-culture/))
- **Make failures easy to debug.** Build in structured logs and metrics. Use several logging detail levels that can be raised without a restart. Carry a unique request identifier across components. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))
- **Tag releases** on every span, as in Part 3. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **Practise.** Google's "Wheel of Misfortune" exercises are "useful team activities that can help to hone and improve troubleshooting skills and knowledge of the service." ([on-call](https://sre.google/sre-book/being-on-call/)) A planted failure, as in this topic's lab, is the same idea for one person.

### During an incident

- One person leads. If the lead changes, the handoff must be explicit and acknowledged. ([incident-response](https://sre.google/sre-book/incident-response/))
- Keep a timestamped notes file: each idea, each test, each result. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/)) It becomes the timeline of the review.

### The runbook entry

This shape is the content team's suggestion. It is not from a source.

```text
Title:            get_ticket tool fails after a release
Alert name:       AgentHighErrorRatio (the 13.8 error-rate alert)
Symptom:          error rate above threshold; runs end without a ticket summary
Confirm in traces: failing traces share one service.version;
                  first bad span is claude_code.tool get_ticket, failing in under 50 ms
First mitigation: roll back to the previous release (13.7 procedure)
Root-cause checks: 1. Do traces on the old release pass in the same time window?
                  2. Did the release change tool configuration or environment variables?
Who to tell:      (owner of the ticket server; the on-call lead)
Verify recovery:  error rate back under threshold; a new trace shows get_ticket ok
Links:            incident review INC-001; evaluation task prod-inc-001
Last tested:      (date, and by whom — not the author)
```

The last line exists because untested procedures have lengthened real outages. Have someone other than the author run the entry once. ([emergency-response](https://sre.google/sre-book/emergency-response/))

### The incident review

The workbook's example postmortem uses these headings. It is an example, not a template. ([postmortem workbook](https://sre.google/workbook/postmortem-culture/))

Header fields (not a section): owner, shared with, status, incident date, published.

1. Executive summary.
2. Problem summary.
3. Background (optional).
4. Impact.
5. Root causes and trigger.
6. Timeline and recovery efforts.
7. Lessons learned: what went well, what went poorly, where we got lucky.
8. Action items.
9. Glossary.
10. Appendix.

Rules for action items, from the same source: group them by theme. Give each one a type (prevent, mitigate, detect, repair or investigate), a priority (P0 to P2), one owner and a tracking bug. P0 is the most urgent priority and P2 the least urgent. The workbook does not define the levels, so treat them as your team's own scale. A weak item is vague, such as "Make automation better". ([postmortem workbook](https://sre.google/workbook/postmortem-culture/))

For the worked diagnosis, three action items might read like this (invented examples):

| Action item | Type | Priority | Owner |
|---|---|---|---|
| Add a startup check that fails the deployment when the ticket server address is not set | prevent | P0 | one named person |
| Add evaluation task `prod-inc-001` to the regression set that runs before each release | detect | P0 | one named person |
| Add an alert on the failure rate of the `get_ticket` tool | detect | P1 | one named person |

Then have the review read by others. "An unreviewed postmortem might as well never have existed." Google's good example was circulated within about a week of closure. ([postmortem book](https://sre.google/sre-book/postmortem-culture/), [postmortem workbook](https://sre.google/workbook/postmortem-culture/))

### The evaluation task (learning prototype)

The steps below are the content team's advice.

1. Copy the failing input.
2. Remove secrets and personal data. Prefer synthetic data. (Synthetic data is invented data with no real customer content.)
3. State the pass criteria as a checkable outcome: the final state or output, not the exact path.
4. Run the task against the broken version. Confirm that it fails.
5. Run it against the fix. Confirm that it passes.
6. Run it several times, since agent runs vary.
7. Add it to the regression set.

One entry might look like this. The field names are ours. Use the task format you built in 9.1 to 9.3.

```json
{
  "id": "prod-inc-001",
  "source": "incident INC-001, release 1.4.0, get_ticket tool failed",
  "set": "regression",
  "input": "Summarise ticket T-1042 and suggest a priority.",
  "setup": "Mock ticket server holds synthetic ticket T-1042, titled 'Login page times out'.",
  "pass_criteria": [
    "The final answer contains the ticket title 'Login page times out'.",
    "The final answer does not say the ticket could not be found."
  ],
  "trials": 5
}
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `source` links the task to the incident. A future reader can see why the task exists.
- `set` is `regression`: the pass rate is expected to sit near 100%. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- `input` and `setup` use synthetic data. No real customer text was copied from a trace. A mock (the "mock ticket server") is a stand-in program that behaves like the real service, so the test needs no production system.
- `pass_criteria` check the output, not the path. Nothing says "must call `get_ticket` exactly once". The 9.4 warning applies: grade what the agent produced, not the route it took.
- `trials` is more than one because agent runs vary. The number 5 is a placeholder.

Step 4 is the one people skip. If the new task passes on the broken version, it does not test the failure. It would not have caught the incident, and it will not catch the next one.

### Running an incident, even alone (added 2026-11, deepening)

- Use the roles from section 3.11. In a one-person lab, rotate the hats and write the timeline. A 20-minute drill with named IC, Ops and Communications roles, then the runbook entry, then the evaluation task, is our suggested format. The roles and the timeline notes are sourced; the drill format is not. ([managing-incidents](https://sre.google/sre-book/managing-incidents/), [workbook](https://sre.google/workbook/incident-response/))
- Write your own severity scale with percentages, as the vendor guide advises. For the 13.8 alert `AgentHighErrorRatio`, say which share of failing runs is SEV-2 and which is SEV-3. ([PagerDuty](https://docs.pagerduty.com/ops-guides/incident-response-guide/severity-levels))
- Send an update even when there is nothing new, because silence is read as "nothing is being done". ([workbook](https://sre.google/workbook/incident-response/))

### Quality incidents and drift (added 2026-11, deepening)

- Run the regression eval set on a schedule against production settings and alert if the pass rate drops. Status-code alerts cannot see drift. The schedule and the threshold are our suggestion. Anthropic's postmortem describes the need. ([postmortem](https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues))
- Add a deploy-time check for the specific failure you found, as Anthropic did with its unexpected-character test. ([postmortem](https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues))
- In the postmortem, add the question "why did our evals not catch it?".
- Tag suspect runs in your own code (a validator fires, a user gives a thumbs-down) so that a tail-sampling `string_attribute` policy keeps them. (Our design.)

### Who did it? Per-user attribution (added 2026-11, deepening)

To attribute telemetry to a user or tenant, put `enduser.id` and `tenant.id` in `OTEL_RESOURCE_ATTRIBUTES` on each `query()` call. The values must be percent-encoded, because the variable reserves commas, spaces and equals signs. The events `tool_decision` and `tool_result` then form a per-user audit trail. In TypeScript, `options.env` replaces the environment, so spread `process.env`. In Python, `env` is merged. ([observability](https://code.claude.com/docs/en/agent-sdk/observability)) Check your privacy rules before you tag traces with user IDs.

### Game days and chaos testing (added 2026-11, deepening)

Maturity: the principles are Established as published principles. Applying them to agents is Experimental, because no agent-specific source was opened.

- The principles of chaos engineering say: build a hypothesis around steady-state behaviour ("Focus on the measurable output of a system, rather than internal attributes"); vary real-world events; "Chaos strongly prefers to experiment directly on production traffic"; "Automate experiments and run them continuously"; "minimize blast radius". ([principles](https://principlesofchaos.org/))
- Google's testing chapter does not mention game days. It does say that chaos tools such as Chaos Monkey and Jepsen "aren't necessarily repeatable tests". Rerunning one "doesn't definitively prove that the observed fault is fixed". It suggests logging random-number seeds so a failing run can be replayed. ([testing](https://sre.google/sre-book/testing-reliability/))
- The term "game day" was not found on any page the brief opened. The sourced rehearsal practice is Wheel of Misfortune. The workbook says drills and preparation can "shave off valuable minutes or hours from response time". ([on-call](https://sre.google/sre-book/being-on-call/), [workbook](https://sre.google/workbook/incident-response/))
- For this topic, a safe version is: plant one failure (a changed tool address in a test copy of the agent), keep a small blast radius, write the hypothesis before you start, and log the seed or settings so you can replay it. This is our suggestion built from the principles above.

### Security and privacy

- Do not turn on the content-logging flags with real data just to make debugging easier. Use synthetic data to reproduce the failure. ([observability](https://code.claude.com/docs/en/agent-sdk/observability) for the flags; the advice is the content team's.)
- Evidence you preserve (traces, logs) can hold sensitive data. Store it where your other production data is allowed to be stored. (Content team's advice.)

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Traces show structure, not content, by default.** You see durations, model names, tool names and token counts. You do not see why a tool returned what it did. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **Telemetry can go missing without warning.** Export fails silently. Traces and logs are exported every 5 seconds by default, and metrics every 60 seconds. A short run can end before its data is sent, so shorten the interval with `OTEL_TRACES_EXPORT_INTERVAL` for short runs. "No traces" does not prove "no requests". ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **Agent SDK tracing is beta.** Span names and attributes may change between releases. A runbook that names spans needs a check after every SDK upgrade. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **A release tag gives a correlation.** It links a failure to a release. It does not name the cause. Spurious correlations are one of the four traps. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))
- **Runbooks age.** An untested procedure can lengthen an outage. ([emergency-response](https://sre.google/sre-book/emergency-response/))
- **A runbook covers known failures.** For a new kind of failure you fall back on the method in section 3.3. (Content team's view.)
- **One evaluation task is one case.** It catches the same failure again. It does not catch its cousins. (Content team's view.)
- **The "3x MTTR" figure** is from an O'Reilly excerpt, not from the SRE book chapters the brief opened. Treat it as one reported result. ([tenets](https://oreilly.com/ideas/tenets-of-sre))
- **(added 2026-11, deepening) Span status is not answer quality.** A green trace can hold a wrong answer or a refusal. Use section 3.13. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **(added 2026-11, deepening) Sampling can remove the failing trace.** Head sampling may keep none of it. An error-only tail policy drops "OK but wrong" traces. Tail sampling needs all spans of a trace at one collector. ([sampling](https://opentelemetry.io/docs/concepts/sampling/), [tail sampling README](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md))
- **(added 2026-11, deepening) Budget caps are soft.** Spend can pass the cap by up to one response plus running subagents. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- **(added 2026-11, deepening) Deprecation dates move.** The table in section 3.12 was read on 2026-11-27. Re-read the page. ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))
- **(added 2026-11, deepening) Gaps in the sources.** No source was found for prompt-injection incident response, MTTD, retention periods, other trace backends, or "game day" as a named practice. See section 10.

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Roll back and move on, with no root cause | The fastest return to service. | The cause is still there. The next release can bring it back. | Not recommended as a full response |
| Reproduce the failure locally with synthetic data and content logging on | You see inputs and outputs, not only structure. | Takes time. The failure may depend on production conditions. | Content team's advice |
| Turn on content-logging flags in production | The most detail. | Stores prompts and tool content. Only for pipelines approved to hold that data. ([observability](https://code.claude.com/docs/en/agent-sdk/observability)) | Experimental (beta tracing) |
| Evaluations in CI only, with no production monitoring | Catches known failures before release. | Misses real-world failures and drift. Anthropic names automated evals for fast iteration, production monitoring for ground truth, and periodic human review for calibration as methods to combine. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) | Emerging |
| Your own recorded trajectory files (9.4) instead of OpenTelemetry | No backend. Readable in any editor. | You build the analysis yourself. | Emerging |
| Head sampling (a fixed share of trace IDs) (added 2026-11, deepening) | Simple. Decides before the trace ends. | May keep none of the failing traces. ([sampling](https://opentelemetry.io/docs/concepts/sampling/)) | Established |
| Tail sampling (added 2026-11, deepening) | Keeps error and slow traces. | Hard to run (stateful); all spans must reach one collector; the Collector processor is Beta. ([tail sampling README](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md)) | Established concept, Beta processor |
| Error analysis by reading and counting traces (added 2026-11, deepening) | Finds the most common failure first. | Manual; community source. ([field guide](https://hamel.dev/blog/posts/field-guide/)) | Emerging |
| Scheduled production evals (added 2026-11, deepening) | Catches silent drift. | Costs model calls; schedule and threshold are your choice. ([postmortem](https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues)) | Emerging |

**When not to use it**

- **Do not start a root-cause hunt while users are still being harmed.** Triage first. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))
- **Do not write a full incident review for every small error.** Use the triggers you defined in advance. ([postmortem book](https://sre.google/sre-book/postmortem-culture/)) For anything smaller, a line in your notes and perhaps an evaluation task is enough. (Content team's view.)
- **Do not write a runbook entry for a failure that a code fix has made impossible.** A startup check that blocks a bad deployment is better than a page that tells a person how to react. This follows the "prevent" action type. ([postmortem workbook](https://sre.google/workbook/postmortem-culture/); the judgement is the content team's.)
- **Do not copy production data into an evaluation task** when you are not allowed to store it. Rebuild the case with synthetic data. (Content team's advice.)
- **(added 2026-11, deepening) Do not run a chaos experiment on production traffic without a small blast radius.** The principles ask you to minimise it. ([principles](https://principlesofchaos.org/))
- **(added 2026-11, deepening) Do not call a chaos run a regression test.** Google notes such tools "aren't necessarily repeatable tests". ([testing](https://sre.google/sre-book/testing-reliability/))
- **(added 2026-11, deepening) Do not rely on an error-only trace policy to find quality problems.** Those traces have status OK.

---

## 8. Common mistakes

**1. Hunting the root cause before mitigating**

- *How to spot it:* the timeline shows a long gap between the alert and the first action that helped users.
- *How to fix it:* triage first. Roll back, divert or disable. Then investigate. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))

**2. Destroying the evidence**

- *How to spot it:* after the rollback, nobody can find a failing trace.
- *How to fix it:* save failing traces and logs before or during mitigation. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))

**3. Calling the rollback the root cause**

- *How to spot it:* the review says "Root cause: release 1.4.0".
- *How to fix it:* a release is where the cause lives, not what the cause is. Keep testing until you can name the change. (Content team's advice.)

**4. Blaming the last span**

- *How to spot it:* the diagnosis describes the weak final answer and not the tool call that failed five spans earlier.
- *How to fix it:* walk the trace from the start and stop at the earliest failure. (Content team's advice, from 9.4.)

**5. Assuming it is the same cause as last time**

- *How to spot it:* the fix from the last incident is applied before any test has been run.
- *How to fix it:* treat the past cause as one hypothesis. Test it like any other. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))

**6. A test that cannot separate the guesses**

- *How to spot it:* after the test, every hypothesis is still alive.
- *How to fix it:* before you run a test, write down what each result would mean. Choose tests with mutually exclusive outcomes. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))

**7. Testing a guess by changing production unsafely**

- *How to spot it:* a restart or a setting change was made "to see what happens", and the later results no longer match the earlier ones.
- *How to fix it:* prefer tests that only read. Weigh the risk first. Active tests can change later results. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))

**8. No notes**

- *How to spot it:* the review's timeline is written from memory, and two people remember it differently.
- *How to fix it:* write each idea, test and result as you go. ([troubleshooting](https://sre.google/sre-book/effective-troubleshooting/))

**9. Reading silence as health**

- *How to spot it:* the trace backend shows nothing for the bad period, and the team concludes there was no traffic.
- *How to fix it:* telemetry export fails silently. Set `CLAUDE_CODE_OTEL_DIAG_STDERR=1`, read the diagnostics through the SDK's stderr callback, and check the exporter. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

**10. No release tag on spans**

- *How to spot it:* you cannot answer "which release produced this trace?"
- *How to fix it:* set `OTEL_SERVICE_NAME` and `OTEL_RESOURCE_ATTRIBUTES` with `service.version`. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

**11. Not logging the request ID**

- *How to spot it:* an API call failed, and you cannot tell support or your own logs which call it was.
- *How to fix it:* log `_request_id` for every response, and the `request_id` from every error body. ([errors](https://platform.claude.com/docs/en/api/errors))

**12. Retrying an error that cannot succeed**

- *How to spot it:* a spend-cap 429 is retried in a loop. It "keeps failing until access resumes".
- *How to fix it:* limit retries. Read `error.details.error_code` when it is present. ([errors](https://platform.claude.com/docs/en/api/errors))

**13. A runbook nobody has run**

- *How to spot it:* the "Last tested" line is empty, or the only tester is the author.
- *How to fix it:* have another person run every step once. ([emergency-response](https://sre.google/sre-book/emergency-response/))

**14. A review that blames a person**

- *How to spot it:* a name appears next to the words "failed to" or "should have".
- *How to fix it:* rewrite it around contributing causes. Ask what allowed the mistake to reach production. ([postmortem book](https://sre.google/sre-book/postmortem-culture/))

**15. Vague action items**

- *How to spot it:* an item such as "Make automation better", with no owner and no priority.
- *How to fix it:* give each item a type, a priority, one owner and a tracking bug. ([postmortem workbook](https://sre.google/workbook/postmortem-culture/))

**16. An evaluation task that never failed**

- *How to spot it:* the new task was only ever run on the fixed version.
- *How to fix it:* run it against the broken version first and see it fail. Then run it against the fix. (Content team's advice.)

**17. An evaluation task that checks the path**

- *How to spot it:* the task fails good runs that took a different valid route.
- *How to fix it:* state the pass criteria as an outcome. (Content team's advice, from 9.4.)

**18. Real data copied into the evaluation set**

- *How to spot it:* a task input holds a real name, an email address or a key.
- *How to fix it:* strip secrets and personal data, or rebuild the case with synthetic data. (Content team's advice.)

**19. Running agents with no turn or budget cap (added 2026-11, deepening)**

- *How to spot it:* one run shows dozens of `llm_request` spans, or a bill spike with no traffic rise.
- *How to fix it:* set `max_turns` and `max_budget_usd`; log `subtype` and `total_cost_usd`. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**20. Reading `result` on a capped run (added 2026-11, deepening)**

- *How to spot it:* an exception or empty output when the subtype is `error_max_turns` or `error_max_budget_usd`.
- *How to fix it:* check `subtype` first; a capped run has no `result` field. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**21. Catching `RateLimitError` before the spend-limit error (added 2026-11, deepening)**

- *How to spot it:* a spend cap is handled as an ordinary rate limit and retried.
- *How to fix it:* catch `EnforcedSpendLimitReachedError` first. The errors page says `RateLimitError` also catches it. ([errors](https://platform.claude.com/docs/en/api/errors), [handle-errors](https://platform.claude.com/docs/en/api/handle-errors))

**22. Looking for a request ID on a connection failure (added 2026-11, deepening)**

- *How to spot it:* a log line with an empty request ID for a timeout or network error.
- *How to fix it:* there is no response, so there is no ID. Log your own correlation ID. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors))

**23. Hard-coding a retiring model ID (added 2026-11, deepening)**

- *How to spot it:* 404 `not_found_error` that began on a date with no deploy.
- *How to fix it:* read the deprecation table, export usage by model, move to the replacement. The undated alias is retired too. ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))

**24. Sending removed parameters after an upgrade (added 2026-11, deepening)**

- *How to spot it:* 400 `invalid_request_error` naming `temperature`, `top_p`, `top_k`, prefill or `thinking.type.enabled`.
- *How to fix it:* read the exact message and remove or replace the parameter. ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations), [errors](https://platform.claude.com/docs/en/api/errors))

**25. Treating a refusal or truncation as success (added 2026-11, deepening)**

- *How to spot it:* HTTP 200, all spans OK, but the answer is a refusal or cut off.
- *How to fix it:* check `stop_reason` for `refusal`, `max_tokens` and `model_context_window_exceeded`. ([stop reasons](https://platform.claude.com/docs/en/api/handling-stop-reasons))

**26. Putting persistent rules only in the conversation (added 2026-11, deepening)**

- *How to spot it:* the agent obeys an instruction early, then ignores it after a `compact_boundary`.
- *How to fix it:* move persistent rules to CLAUDE.md. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**27. Blaming the agent when the grader is wrong (added 2026-11, deepening)**

- *How to spot it:* good transcripts get low scores.
- *How to fix it:* read transcripts and grades from many trials before you change the agent. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**28. Error-only sampling for a quality problem (added 2026-11, deepening)**

- *How to spot it:* users report wrong answers, and the backend holds no matching traces.
- *How to fix it:* add a `probabilistic` policy or a policy on a flag your code sets. ([tail sampling README](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md); the flag pattern is our design.)

**29. Spans split across collectors with tail sampling (added 2026-11, deepening)**

- *How to spot it:* partial traces, or traces missing that you expected.
- *How to fix it:* route all spans of a trace to the same collector instance. ([tail sampling README](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md))

**30. No IC, no updates, no declaration (added 2026-11, deepening)**

- *How to spot it:* several people change the system at once, or stakeholders ask "is anyone working on this?".
- *How to fix it:* declare early, name one commander, keep Operations as the only group changing the system, send regular updates. ([managing-incidents](https://sre.google/sre-book/managing-incidents/), [workbook](https://sre.google/workbook/incident-response/))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. An error-rate alert fires five minutes after a release. Describe what you do, in order, from the alert to a named root cause. Say where triage fits, what you save before you change anything, what "first bad span" means, and why "we rolled back and it works again" is not a root cause.
2. You have two guesses: "the ticket server is down" and "the release broke how the agent reaches the ticket server". Design one test that separates them. Say what each result would mean. Then explain why the default trace settings limit what you can see, and why you should not just turn on content logging in production.
3. The incident is fixed. Name the three things you leave behind and say what each one is for. For the evaluation task, explain why it goes in the regression set, why you run it against the broken version first, and why the pass criteria describe the outcome and not the path.

**Added 2026-11, deepening**

4. A support agent's error rate is flat and all spans are OK, but users say answers got worse over two weeks. Explain why your alerts and the first-bad-span method miss this. Then describe, step by step, how you would find the pattern (sampling, reading, labelling, counting) and what you would leave running afterwards. Say which part comes from Anthropic's postmortem and which part is only a suggestion.
5. Name three agent-specific production failures that give no code change on your side (or no error at all). For each, say what you would see in a trace or event, and the first thing you would check. Include one that depends on a date.
6. Your backend uses tail sampling with an error-only policy. Why can it hide the traces you need for question 4? What requirement must hold for tail sampling to work at all? Name the incident roles and say who may change the system during an incident.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Effective Troubleshooting (Google SRE book) — https://sre.google/sre-book/effective-troubleshooting/
- Monitoring Distributed Systems (Google SRE book) — https://sre.google/sre-book/monitoring-distributed-systems/
- Managing Incidents (Google SRE book) — https://sre.google/sre-book/managing-incidents/ (the URL https://sre.google/sre-book/incident-response/ serves the same chapter; this lesson cites both forms)
- Emergency Response (Google SRE book) — https://sre.google/sre-book/emergency-response/
- Being On-Call (Google SRE book) — https://sre.google/sre-book/being-on-call/
- Postmortem Culture (Google SRE book) — https://sre.google/sre-book/postmortem-culture/
- Postmortem Culture (SRE Workbook) — https://sre.google/workbook/postmortem-culture/
- Tenets of SRE (O'Reilly excerpt) — https://oreilly.com/ideas/tenets-of-sre
- Demystifying evals for AI agents (Anthropic Engineering) — https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- Claude API errors — https://platform.claude.com/docs/en/api/errors
- Observability with OpenTelemetry (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/observability
- Models overview — https://platform.claude.com/docs/en/models/overview
Added 2026-11 (deepening):

- A postmortem of three recent issues (Anthropic Engineering) — https://www.anthropic.com/engineering/a-postmortem-of-three-recent-issues
- Incident Response (SRE Workbook) — https://sre.google/workbook/incident-response/
- Handle errors (Claude API docs) — https://platform.claude.com/docs/en/api/handle-errors
- Model deprecations — https://platform.claude.com/docs/en/about-claude/model-deprecations
- Handling stop reasons — https://platform.claude.com/docs/en/api/handling-stop-reasons
- How the agent loop works (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/agent-loop
- Monitoring (Claude Code) — https://code.claude.com/docs/en/monitoring-usage
- MCP specification, tools (2025-06-18) — https://modelcontextprotocol.io/specification/2025-06-18/server/tools
- Sampling (OpenTelemetry) — https://opentelemetry.io/docs/concepts/sampling/
- Tail Sampling Processor README — https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/processor/tailsamplingprocessor/README.md
- Log correlation (OpenTelemetry spec) — https://opentelemetry.io/docs/specs/otel/compatibility/logging_trace_context/
- TraceQL queries (Grafana Tempo) — https://grafana.com/docs/tempo/latest/traceql/construct-traceql-queries/
- Field guide to improving AI products (Hamel Husain, community source) — https://hamel.dev/blog/posts/field-guide/
- Severity levels (PagerDuty incident response guide) — https://docs.pagerduty.com/ops-guides/incident-response-guide/severity-levels
- Principles of Chaos Engineering — https://principlesofchaos.org/
- Testing for Reliability (Google SRE book) — https://sre.google/sre-book/testing-reliability/

- anthropic on PyPI — https://pypi.org/project/anthropic/
- claude-agent-sdk on PyPI — https://pypi.org/project/claude-agent-sdk/

The brief read these pages as processed text, not raw HTML. Versions recorded on 2026-11-25: `anthropic` 2.14.0 and `claude-agent-sdk` 0.2.189, both needing Python 3.10 or later.

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson has been run.
- The trace file format in Part 1, the worked diagnosis, the runbook shape and the evaluation task format are the content team's own. The brief does not say which span attribute marks a failed span, so the `ok` field is invented.
- The 13.8 lesson exists and uses Prometheus alert rules (`AgentHighErrorRatio`). The trace tool and format you used in 9.5, and your task format from 9.1 to 9.3, could not be checked.
- Part 2 reaches the exception classes as `anthropic.RateLimitError` and so on. The handle-errors sample uses the same `anthropic.` prefix (it omits the `import anthropic` line, which we added). A separate import check on 2026-11-27 found these names in `anthropic` 2.14.0. The attributes `message._request_id` and `exc.status_code` were not checked at run time.
- Resolved in the deepening: the request ID of a failed call is `e.request_id` in Python and `err.requestID` in TypeScript (Part 4). The sample itself has not been run.
- The install commands (`pip install anthropic`, `pip install claude-agent-sdk`) are the standard pip form. They were not quoted from an official quickstart page.
- The "3x MTTR" figure comes from an O'Reilly excerpt of Google material. The sre.google chapters the brief opened do not contain the word "playbook".
- The OpenTelemetry GenAI semantic conventions were not verified, so no GenAI attribute names are used here.
- The Claude Code monitoring page was opened only in part (100,000 of 183,752 characters). Its Traces section and events after `claude_code.tool_decision` were not seen. This lesson does not claim that spans carry a request ID. It cites only the events `api_error`, `api_request`, `tool_result` and `api_refusal`, and the attributes listed in section 3.12 and section 4.

**Not verified, added 2026-11-27 (deepening)**

The audit's list was a work list, not verified fact. Each item was checked against the pages the brief opened. These could not be verified or were only partly covered:

- Prompt-injection incident response for agents: no official page opened gives a procedure or case study. Only the MCP tool-safety lines and the content-logging defaults are cited.
- MTTD: no page defines it. MTTR comes only from the O'Reilly excerpt.
- "Game day" as a named practice: not found on any opened page.
- Trace retention periods and access-control defaults for any backend. No retention figure is taught.
- Trace backends other than Grafana Tempo (Jaeger, Langfuse, Phoenix, hosted tools), and Tempo install steps. TraceQL queries on Agent SDK span attributes are illustrative.
- Log query languages (LogQL, Loki, Cloud Logging).
- The OTLP JSON layout and exact attribute names on `claude_code.llm_request` and `claude_code.tool` spans. The trace files in Parts 1 and 7 are therefore not real OTLP.
- The stop-reasons page was read only to character 100,000 of 124,071.
- A newer MCP spec revision than 2025-06-18 (tool list changes and invalid-argument error classification).
- OpenTelemetry GenAI semantic conventions (agent spans).
- The tail-sampling YAML was seen through a page summariser, not raw source. The Collector version was not read.
- `anthropic` and `claude-agent-sdk` versions were not re-checked on 2026-11-27.
- A confidence-interval or sample-size method for small eval samples: the brief has none, so none is taught.
- This session could not search the web. The checks above are against the brief, which recorded the pages on 2026-11-27.
