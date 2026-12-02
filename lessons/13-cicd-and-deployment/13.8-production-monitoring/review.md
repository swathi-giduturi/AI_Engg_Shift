# Review — 13.8 Production monitoring: dashboards and alerts on error rate, latency and cost

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 2
- Open items: 3 (Blockers: 0)
- New problems from the fixes: No contradiction found. All of these use the same names: lesson Part 7 (lines 972-1031), the section 6 dashboard rows (lines 1094-1095), lab 9.3 step 29 (lines 560-609), resources facts 80-82 and cheatsheet lines 174-175. They are agent_tool_calls_total{tool, outcome}, agent_cost_usd_total, agent_requests_total and agent_input_tokens_total{kind}. The new lab output (search=0.250, calc=0.000; cost per request 0.0050 0.0050 0.0100) is correct arithmetic. Every quote matched https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls: the is_error description, 'even if the tool failed', 'might then call the tool again... limit how many retries', 'can then call the tool again or tell the user what happened', and 'you don't send is_error results for server tools'. Two small new issues (Minor; not added to the open list): (1) In lab.md line 609, the 'Cost per request' paragraph cites the handle-tool-calls page, and a citation list (prompt-caching, stop-reasons, agent-loop, client-gauge) that belongs to the earlier 'Why' paragraph is attached there too. Neither source covers per-request cost. (2) lesson.md lines 1012 and 1027 say the PromQL ratio queries will be run and verified in the lab. The lab only checks them offline with counter deltas (step 29) and never runs the queries in Prometheus.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/lab.md: Step 35 ('wait 2 to 3 minutes' for AgentTargetMissing), debug.md 'When all four are fixed' row 6 ('within about 3 to 4 minutes') and solution.md Fault 4 proof give timing predictions that assume the old up{job=...} series disappears as soon as Prometheus restarts. resources.md has no source for lookback/staleness, so the times are unsourced and may be too short. FIX: Add the staleness/lookback facts from the querying-basics page (already in resources.md) as a key fact and recompute the times, or reword all three places to 'approximate, not verified; may take several minutes longer; record what you see'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/resources.md: Section 7 team advice ('Alertmanager: page only on severity="page"' and the dead-man bullet naming myapp_requests_total) contradicts the lesson, lab and solution. Those route both page and critical to the pager and use agent_/summariser_ metric names. FIX: Change the bullet to 'page on severity page or critical (the dead-man source alert is critical so it does not match both inhibit sides)' and replace myapp_requests_total with agent_requests_total.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/review.md: The record is stale. The Current status block still lists the two Should fix items and both audit gaps (tool-call error rate, cost per request) as open, although this round fixed them. Older items 1 and 3 in History were already fixed. FIX: The orchestrator should update review.md: close Current status items 1 and 2 and audit gaps 1 and 2, close the resolved older items, and record this round.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 2
- Offline code run: 9 run, 9 passed, 0 reported failures before fixes; not run: None of the 9 deepening blocks was skipped. The lesson Part 6 webhook was run on a copy bound to port 5055 because the original binds 5001. No blocks needed LIVE, Docker, cloud or paid APIs. The code-check.md file has no code blocks, so no failure blocks were added. Debug symptom 4 in debug.md is text only.
- Links checked: https://sre.google/workbook/alerting-on-slos/ matched: Table 5-8 values (14.4/6/1; 2%/5%/10%), the short window at 1/12 of the long window, the reset-time definition and '58 minutes is still too long', the four low-traffic headings, the 30-day / 99.9% sentence fragment, and the expr shape with bare 'severity: page'. https://prometheus.io/docs/alerting/latest/configuration/ matched: the self-inhibition sentence and the 'we recommend... never match both sides' sentence, missing label = empty label, defaults 30s/5m/4h, continue defaults to false, webhook send_resolved true and Slack false, match/match_re deprecated, mute and active time intervals not inherited (read to char 100000 of 111593). https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/ matched: expanded labels and annotations 'without series __name__ and alertname', the a+bxn / axn / _ / stale notation, evaluation_interval default 1m, './promtool test rules test.yml'.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/lesson.md — Section 5 Part 7 (agent-specific signals) and section 6 'Agent telemetry and standard names': Audit bullet 'tool-call error rate' is only covered by one bullet saying the Claude Code event `claude_code.tool_result` has a `success` field that 'gives a tool-call error rate'. The lesson itself says these are events (logs), not Prometheus metrics. Part 7 has no tool counter, and no query shows how a learner's own service would get a tool-call error rate. No mechanism, no example, no failure mode. lab.md and exercise.md have no step that practises it either. FIX: Add a short '(added 2026-11, deepening)' subsection to Part 7. It should add a counter such as `agent_tool_calls_total{tool, outcome}`, raised wherever the service runs a tool (outcome = ok or error), and the ratio query `sum by (tool) (rate(agent_tool_calls_total{outcome="error"}[5m])) / sum by (tool) (rate(agent_tool_calls_total[5m]))`, labelled as a content-team construction. Name the failure mode: a tool error does not raise, because the model reads it and carries on (section 6 already says this). If the tool_result `is_error` field is used, source it from the tool-use docs page and add that page to resources.md. Otherwise state plainly that it was not verified. Add one synthetic line for it to lab Step 29.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/lesson.md — Section 5 Part 7 'Queries for these signals' and the section 6 dashboard table: Audit bullet 'tokens/cost per request' is not taught as a per-request signal. The lesson has total cost per hour and token counters, and the cost alert's annotation asks 'has cost per request risen?', but no query or dashboard row computes cost or tokens per request. So the learner cannot answer the question the alert tells them to check first. FIX: Add queries such as `sum(rate(agent_cost_usd_total[1h])) / sum(rate(agent_requests_total[1h]))` (USD per request) and `sum(rate(agent_input_tokens_total[1h])) / sum(rate(agent_requests_total[1h]))` (input tokens per request), labelled as content-team construction on documented syntax. Add a 'Cost per request' row to the section 6 dashboard table. Optionally add a histogram of `ResultMessage.total_cost_usd` per run, already sourced in fact 59. Add one lab check that cost per request stays flat while traffic changes, which separates 'more traffic' from 'dearer requests'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/lab.md — Step 35 (rename job, 'wait 2 to 3 minutes' for AgentTargetMissing); also debug.md 'When all four are fixed' row 6 ('within about 3 to 4 minutes') and solution.md Fault 4 proof: These timing predictions assume the old `up{job=...}` series disappears as soon as Prometheus restarts. resources.md has no source on how long a series that is no longer scraped stays visible to an instant query (the lookback and staleness behaviour), so the stated times are unsourced and may be too short. A learner whose alert takes longer may think the fix failed. FIX: Either add the staleness and lookback facts from the querying-basics page (already in resources.md) as a new key fact and recompute the expected times, or reword all three places to 'approximate, not verified; may take several minutes longer; record what you see'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/resources.md — Section 7, team advice added 2026-11 ('Alertmanager: page only on severity="page"' and the dead-man bullet naming `myapp_requests_total`): This contradicts the deepened lesson, lab and solution. Those route both `page` and `critical` to the pager, because AgentTargetDown is `critical`, and they use `agent_` and `summariser_` metric names. A reader of the brief would build the route that the lesson says leaves the dead-service alert unpaged. FIX: Change the bullet to 'page on severity page or critical (the dead-man source alert is critical so it does not match both inhibit sides)', and change `myapp_requests_total` to `agent_requests_total`.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/review.md — Open items 1, 3, 4: The record is stale. Item 1 (exercise.md missing its 'Not run' line) and item 3 (labels initialise at 0) are already fixed: exercise.md line 1 and lesson 3.9 now carry them. The record does not mention the deepening. FIX: The orchestrator should update review.md after this round: close the resolved items and add the items from this review.

### Audit gaps still open

1. Agent-specific signals: tool-call error rate. Only a one-line mention, through Claude Code telemetry events. No counter, query or practice for the learner's own service.
2. Agent-specific signals: tokens and cost per request. No per-request query or dashboard row. Only hourly totals and raw token counters.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/resources.md. I added 43 key facts (31 to 73) in subsections 1b to 1i, plus setup facts, reference code D to G, versions, 7 resources, maturity, team advice and could-not-verify items. Every added heading is marked "(added 2026-11, deepening)". Existing content is unchanged. Fact 55 now answers the open question about cache fields in fact 30.

Audit bullets:
- SLIs/SLOs/error budgets/multi-burn-rate: VERIFIED
- histogram_quantile `sum by (le)`: VERIFIED
- Dead-man (`absent()`, `up == 0`): VERIFIED (using both is my advice, not a page claim)
- Recording rules, cardinality, native histograms: VERIFIED (Python client lacks native histograms)
- Grafana and Cloud Run hosted monitoring: PARTLY VERIFIED (no alert-policy steps, no Grafana dashboard steps)
- Agent-specific signals: PARTLY VERIFIED (metric formulas are my own)
- Online quality monitoring: PARTLY VERIFIED (Langfuse only; no user-feedback source)
- Alertmanager routing/inhibition/silences/on-call: PARTLY VERIFIED (config sample G is built from documented keys, not an official sample; no `amtool` source)
- OTel push vs scrape; exemplars: PARTLY VERIFIED (exemplar format requirement unconfirmed)
- Shallow: Saturation: VERIFIED
- Shallow: hosted platform: PARTLY VERIFIED
- Shallow: Alertmanager config: PARTLY VERIFIED
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/lesson.md and cheatsheet.md. I could not run Grep, so I read DEPTH_AUDIT lines 536-551 by hand.

Added (each heading marked "added 2026-11, deepening"):
- SLO and burn-rate concepts, with an alert flow and a Part 4 rule.
- Histogram correctness across instances, and native histograms.
- Recording rules, cardinality and naming.
- `up` and `absent()` dead-man rules (Part 4b).
- Gauge for saturation.
- `promtool` rule tests (Part 5).
- Alertmanager routing, inhibition and silences, with a config and a webhook listener (Part 6).
- Agent signals, including cache fields (Part 7).
- Cloud Run metrics and sidecar, Grafana, OTel push vs scrape, exemplars, online quality.
- New limits, mistakes 15-23, explain-it-back prompts 4-8, sources.

Code-check fix: the `usage` snippet is now runnable. The port-8000 failure is the test machine, so I left it.

Unverified (listed in the lesson):
- Cloud Monitoring alert-policy steps.
- Grafana panel steps.
- The Prometheus `alerting:` block.
- `amtool`.
- `promtool` expectations for `exp_annotations` and `alertname`.
- Cache-write price multiplier.
- User-feedback monitoring.
- Claude Code metric names after Prometheus conversion.
- Practice Builder: The lesson, resources, lab, exercise, solution and rubric already had the 13.8 deepening (SLOs, burn rates, dead-man alerts and the other audit bullets). I found three gaps in the practice set and fixed them. I could not open DEPTH_AUDIT.md's "#### 13.8" heading with Grep, so I read the section by line offset. I did not re-verify anything against official docs, because I may not search the web. Nothing was run.

Edited, in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/:
- **quiz.md:** Q11 to Q17 had no answers. I added A11 to A17, with the arithmetic worked out.
- **interview.md:** added 5 senior questions (Q6 to Q10) with strong-answer notes and a common weak answer for each. They cover SLO burn-rate design, multi-instance histograms, outage blind spots, agent signals and Cloud Run.
- **debug.md:** it says "four" planted faults but still said "all three" in two places. Changed both to "all four".

I hand-checked the lab and exercise scripts' expected outputs and the check_slo.py count of 26. All were correct. The code-check failures were the port-8000 conflict on the test machine, and an early-scrape race that check_metrics.py already handles.

Not fixed: resources.md key facts are still out of order (27 to 30 come before 7). I cannot edit that file.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: https://prometheus.io/docs/practices/alerting/ - matched (symptoms, slack, latency/error paging, metamonitoring all confirmed). https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/ - matched (for, keep_firing_for, pending/firing, ALERTS value 1, $value/$labels confirmed). https://prometheus.io/docs/prometheus/latest/querying/functions/ - matched (rate-then-aggregate, best for alerting, increase 'primarily for human readability', histogram_quantile highest-bucket/+Inf/NaN rules confirmed). Also opened and matched: models overview (prices, IDs, cache 10%/5%), client_python http, labels and histogram pages, and the Claude API errors page (400 spend-limit confirmed).

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/exercise.md — top of file (before the '# 13.8 Solo exercise' heading); the file contains mock_model.py and check_metrics.py: The 'Not run by the content team' line is missing. lesson.md, lab.md, debug.md and solution.md all have it, but exercise.md has none even though it ships two code files that were never run. Honesty check 7 requires it. FIX: Add the same first-line notice used in lab.md: 'Not run by the content team - if a step fails, check the current official docs listed in resources.md.' Mention that this covers mock_model.py and check_metrics.py.

2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/exercise.md (also rubric.md M10) — exercise.md 'Check B' step 1; rubric.md row M10: Check B1 says every rule expression must return a value after a minute or two, and that an empty result means a naming or syntax problem. With the labelled errors counter, summariser_errors_total has no series until the first failure (client labels page: labelled metrics are not created at declaration). So the error-ratio expression correctly returns 'Empty query result' in normal mode. A learner with a correct solution is told they have a bug. solution.md admits the series is absent at first, and check_metrics.py allows it, so the exercise and rubric contradict the solution. FIX: In Check B1 and rubric M10, say the error-ratio expression may be empty until the first error, unless the learner initialises label sets at start-up with ERRORS.labels(...) (the labels page's own recommendation). Alternatively tell them to run the check once in overloaded mode. Move the solution.md point about initialising from solution into a hint in exercise.md.

3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/lesson.md — section 3.9 (Label) and section 5 Part 1: The lesson never says that a labelled counter has no series until a label set is first used, though the labels page recommends calling .labels() alone to initialise. This is what makes the exercise's error-ratio rule return nothing at first, and the lesson never prepares the learner for it. resources.md fact 29 records the recommendation but the lesson leaves it out. FIX: Add one sentence to 3.9 citing client-labels: labelled metrics are not created when declared, and calling .labels(...) alone creates the series at 0. Note that a ratio rule on such a series returns empty until the first error.

4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/resources.md — section 1, key facts numbering (1-6, then 27-30, then 7-26): Key facts are out of order (27, 28, 29, 30 appear before 7). The lab and exercise cite 'key fact 11', '26', '27' and '28', so a learner scanning for a number will get lost. FIX: Renumber so the list runs 1 to 30 in order and update the cross-references in exercise.md, lab.md and solution.md (facts 11, 26, 27, 28).

5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/review.md — header lines 3-6: The review record is stale: 'Status: NOT REVIEWED', 'Review rounds: 1', 'Links checked: none', and the Practice Builder line says 'no reply', although all nine files now exist. FIX: The orchestrator should update this record after round 3: status, round count and links checked.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/resources.md with 26 key facts and all eight sections.

Could not verify:
- The hosting platform from 13.7, because that folder doesn't exist yet. I used a vendor-neutral Prometheus stack instead.
- The verbatim alert-rule YAML (the fetch tool paraphrased it) and the `prom/prometheus` Docker image name.
- The Prometheus UI path for the alerts page.
- The tail of the Monitoring and Alertmanager pages, which were cut off.
- The Messages API `usage` field names.
- The Usage and Cost Analytics API, which I only saw in a search result.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/lesson.md

Missing from brief (listed in lesson, not filled from memory): PromQL arithmetic/aggregation syntax (error ratio is our construction; `error_type` label kept out of the code for this reason), dead-man expression, full Alertmanager config, any dashboard tool, Messages API usage field names (cost fed by a stand-in agent), SDK exception-to-error-type mapping, hosted-platform (13.7 Cloud Run) scraping, Prometheus alerts UI path.

Unsure: `prometheus.yml` layout assembled from field names; `/metrics` versus `/` path; cost rule uses `increase()` although docs prefer `rate()` for alerting.

- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/13-cicd-and-deployment/13.8-production-monitoring/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Design: the lab and exercise use a local Prometheus with a mock agent, so there is no cost, no account and no API key. The exercise (summariser.py) adds labels, two models and error types. The debug task has three faults: a raw-count rule, default buckets and a missing `_total`.

Not verified, because resources.md has no source: PromQL `sum`/`sum by`, label matchers, the dead-man expression, and the Alerts page path. These are flagged "check in the query box". Nothing was run; there was no shell.
