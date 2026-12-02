# 13.8 Quiz — production monitoring

17 questions, easy to hard (Q1 to Q10 original, Q11 to Q17 added 2026-11, deepening). Answer on paper first. Answers and short reasons are at the end.

---

**Q1 (easy).** Name the four golden signals. Which of them does an agent service add a fifth signal to, and what is it?

**Q2 (easy).** What is the difference between a dashboard and an alert? Give one case where only the alert helps.

**Q3 (easy).** A counter is created in Python as `Counter('cost_usd_total', '...', namespace='agent')`. What name do you write in a PromQL rule? Where do you look to be sure?

**Q4 (easy to medium).** An alert rule has `for: 1m`. The condition becomes true at 10:00:00 and stays true. In which state is the alert at 10:00:30, and in which at 10:01:30? What would happen if the rule had no `for`?

**Q5 (medium).** 95 requests take 1 second and 5 take 60 seconds. Roughly what is the average? What does p95 tell you that the average does not? Which would you alert on?

**Q6 (medium).** You alert on `agent_errors_total > 10` over 5 minutes. Give two reasons this is a weak rule and write the better rule in words.

**Q7 (medium).** A histogram uses the default buckets and your agent runs take 15 to 45 seconds. What does `histogram_quantile(0.95, ...)` show, and why? What is the fix?

**Q8 (medium to hard).** Why must `rate()` be applied before `sum()` when you combine counters from several series? What goes wrong the other way round?

**Q9 (hard).** Your service goes down completely at 02:00. Your error-ratio and p95 alerts stay silent. Explain why, and name two things you would add.

**Q10 (hard).** A prompt-loop bug makes your agent use 40 times the tokens per request. All requests still succeed in normal time. Which alerts from this lesson catch it and which do not? Name two sources of cost data and say which you alert on and which you use to reconcile, with reasons.

**Added 2026-11, deepening**

**Q11 (medium).** Your SLO is 99.9%. What is the error budget fraction? What error-ratio threshold does a burn rate of 6 give? If the burn lasts 6 hours, what share of a 30-day budget (720 hours) is used? What would the threshold for a burn rate of 14.4 be at a 99% SLO?

**Q12 (medium).** A burn-rate alert looks only at a 1-hour window. The errors stop at 10:00. Roughly when does the alert stop, and what is the fix? What ratio should the short window have to the long one?

**Q13 (hard).** Your service runs as three instances. A colleague writes `histogram_quantile(0.95, sum by (job) (rate(x_bucket[5m])))`. Another writes `avg(x{quantile="0.95"})`. What is wrong with each, and what is the correct expression?

**Q14 (hard).** Your only dead-man rule is `up{job="agent"} == 0`. Someone deletes the `agent` target from `scrape_configs` and restarts Prometheus. Does the rule fire? Why or why not? Write the rule that covers this case, and name a third check for a service that is up but idle.

**Q15 (medium).** A response has `input_tokens` 50, `cache_read_input_tokens` 2000 and `cache_creation_input_tokens` 0. What is the total input, and what share was read from cache? Why does a cache hit rate computed from `input_tokens` alone mislead? What does a rate of 0 with caching switched on suggest?

**Q16 (hard).** `AgentTargetDown` has `severity: page`. An inhibit rule has `source_matchers: ['alertname="AgentTargetDown"']`, `target_matchers: ['severity="page"']` and `equal: ['job']`. What design problem does this create, and how do you avoid it? What does `equal` do?

**Q17 (medium).** An Agent SDK run ends with `ResultMessage.subtype` of `error_max_turns`. Your dashboard counts only HTTP 200 responses as good. What does the dashboard show, and what should you count instead? Name two other subtypes that deserve their own alert.

---

## Answers

**A1.** Latency, traffic, errors and saturation. An agent service adds cost (the money spent on model tokens), because every request spends money and a longer loop shows up as a bill, not as an error.

**A2.** A dashboard is a page of graphs that a person reads. An alert is a rule that watches a metric and notifies someone when a condition holds. Only the alert helps at 3 a.m. when nobody is looking at a screen.

**A3.** `agent_cost_usd_total`. The namespace is put in front and the `_total` suffix is added (a name that already ends in `_total` has it stripped and re-added, so you do not get a double). Look at the `/metrics` page of the service and copy the name from there.

**A4.** At 10:00:30 it is pending (the condition is true but not yet for a minute). At 10:01:30 it is firing. With no `for`, it becomes active on the first evaluation where the condition holds and clears on the first where it does not, so a single blip would show.

**A5.** The average is about 3.95 seconds (95 + 300 = 395 over 100). It looks fine, yet 5 users waited a minute. p95 is the value that 95% of requests are at or below, so it shows the slow tail. Alert on p95 (`histogram_quantile`), not on the average.

**A6.** (1) It is a raw count, so it fires on busy days and stays quiet on quiet ones, whatever share of requests fail. (2) A single `error` series for all types hides whose fault it is, and the window and slack are not stated. Better: alert when the ratio of failed requests to all requests over a window (for example `rate(errors)/rate(requests)`) is above a limit for several minutes, and label the errors by type.

**A7.** It shows exactly 10, the top finite bound, because the defaults stop at 10 seconds and every observation lands in the `+Inf` bucket. A 30-second alert never fires. Fix: pass your own `buckets=[...]` that reach past the slowest normal run, such as up to 120.

**A8.** `rate()` handles counter resets (a restart sets a counter back to zero). Summing the raw counters first hides the reset inside the sum, so the combined value drops and `rate()` cannot tell a reset from a real fall. Apply `rate()` first, then `sum`.

**A9.** A dead service handles no requests, so it produces no errors and no latencies. The ratio has no data, and with no observations `histogram_quantile` has only `NaN`. Add (1) a dead-man check on "no requests" or "no scrapes", and (2) metamonitoring (the Prometheus page's spelling; also written meta-monitoring): alerts that confirm Prometheus and the Alertmanager are available, and a blackbox test of the whole alert path, which the page prefers over separate alerts for each component. External blackbox monitoring can also catch problems if internal systems fail completely. Both ideas are named in the lesson. `resources.md` gives no expression for them, so check the Prometheus docs.

**A10.** The error alert does not catch it (no errors) and the latency alert may not (the time is normal). Only the cost alert catches it, which is why an agent service needs one. Alert on your own cost counter: it is fast and per service, but it is an estimate from a price table you keep current. Use the Usage and Cost API as a daily reconciliation because its cost report is daily only and covers the whole organization, and it needs an Admin API key. The 13.6 account-level spending alert is a third, coarser layer for the hosting bill.

**Answers added 2026-11, deepening (Q11 to Q17)**

**A11.** The error budget fraction is `1 - 0.999 = 0.001`. A burn rate of 6 gives a threshold of `6 * 0.001 = 0.006`, an error ratio of 0.6%. A 6-hour burn at rate 6 uses `6 * 6 / 720 = 0.05`, so 5% of a 30-day budget. This matches the SRE Workbook's Table 5-8 row (6 hours, 5%). At a 99% SLO the budget fraction is 0.01, so a burn rate of 14.4 gives `14.4 * 0.01 = 0.144`. A looser SLO gives a threshold ten times higher.

**A12.** A single 1-hour window keeps showing a high ratio until the bad period slides out of the hour. The SRE Workbook gives the reset time of its single 1-hour alert as 58 minutes, so the alert would still be firing close to 11:00. The fix is to AND a short window with the long one, so that the alert stops once the short window is clean. The short window should be 1/12 of the long one: 5 minutes for 1 hour. The alert then ends about five minutes after the errors stop.

**A13.** `sum by (job)` drops the `le` label. For a classic histogram `histogram_quantile` needs `le` in the `by` clause, so the result is wrong or empty. `avg(x{quantile="0.95"})` averages quantiles. That is the pattern the Prometheus histogram page marks BAD, because a quiet instance counts the same as a busy one. (It also assumes a summary, which exposes a `quantile` label. A histogram has none.) Correct: `histogram_quantile(0.95, sum by (le) (rate(x_bucket[5m])))`. Add the bucket counters across instances first, with `rate()` inside `sum()`, then take the quantile.

**A14.** No. `up == 0` fires only when an `up` series exists with value 0. With the target gone from `scrape_configs` there is no `up{job="agent"}` series, so the expression returns nothing, and nothing is never true. The covering rule is `absent(up{job="agent"})`, with a `for` of a minute or two. The third check is for a service that is up but idle: `sum(rate(agent_requests_total[5m])) == 0` with a `for`, as a ticket. It only sees the case where the request series still exists. If that series is also gone, add `absent` on it.

**A15.** Total input is `2000 + 0 + 50 = 2050` tokens. The share read from cache is `2000 / 2050`, about 97.6%. A rate built from `input_tokens` alone is misleading because that field counts only the tokens after the last cache breakpoint (50 here). It leaves out the cached tokens and gives a hit rate that is wrong or always 0. A rate of 0 with caching switched on suggests nothing was cached. One documented cause: prompts shorter than the model's minimum (512 tokens for Haiku 5.5, Sonnet 5.5 and Opus 5.5) are processed without caching and return no error. Other causes are reasonable guesses and should be checked on the prompt-caching page.

**A16.** `AgentTargetDown` has `severity: page`, so it matches both the source matchers and the target matchers. That triggers a special case that is harder to reason about, and the Alertmanager page recommends avoiding it: "we recommend to choose target and source matchers in a way that alerts never match both sides." (The special case: an alert that matches both sides cannot be inhibited by alerts for which the same is true, including itself, so it does not inhibit itself.) Cleaner fix: give the dead-service alert a different severity (for example `critical`) and route `page|critical` to the pager. `equal: ['job']` means the target is muted only when the source alert and the target alert carry the same value for `job`. Alerts for another job are not muted.

**A17.** The dashboard shows the run as good if the service still returned 200, although the run ended with no `result`. Count `ResultMessage.subtype` in a counter labelled by subtype, and alert on the share that is not `success`. Two other subtypes that deserve their own alert are `error_max_budget_usd` (the spend cap was hit, and spend can pass the cap, so leave headroom) and `error_during_execution`. `error_max_structured_output_retries` is a fourth.
