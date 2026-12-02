# 13.8 Rubric — grade your own exercise

Use this on your `summariser.py`, `prometheus.yml`, `summariser_alerts.yml` and `evidence.md` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code, the line of output or the line of evidence that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_metrics.py` runs to the end and prints `ALL PASS` | Run it |
| M2 | Published series names are exactly `summariser_requests_total`, `summariser_errors_total`, `summariser_cost_usd_total` and `summariser_request_duration_seconds_*` | Look at `/metrics` |
| M3 | Every request is counted, including failed ones, and failed calls do not crash the service | Check A, overloaded phase |
| M4 | Errors carry an `error_type` label, and a non-`MockApiError` is counted as `unexpected` | Read the two `except` branches |
| M5 | Histogram buckets reach at least 120 seconds | Check A |
| M6 | Cost uses the price table and is added only for successful calls | Check A |
| M7 | `handle_request` raises `ValueError` for an unknown model before counting or calling | Check A |
| M8 | No label holds `doc_id`, a prompt, a user or a request ID | Check A and read your label lists |
| M9 | The error alert is a ratio of rates (not a raw count), the latency alert uses `histogram_quantile` (not an average), and `rate()` or `increase()` is applied before `sum` | Read the rules |
| M10 | All three rules return a value (not "Empty query result") in the query box, using series names copied from `/metrics`. The error-ratio rule may be empty in normal mode until the first error, unless the label sets are created at start-up. Then run it in `overloaded` mode and it must return a number | Check B1 |
| M11 | The error and latency rules have `for`. Each rule has `severity`, a `summary` that shows `{{ $value }}`, and a `first_check` annotation | Read the rule file |
| M12 | The cost threshold sits between two readings you recorded (normal and `costly`) | `evidence.md` item 4 |
| M13 | One alert (not cost) was seen pending, firing and resolved, with the `ALERTS` row copied into `evidence.md` | `evidence.md` items 1 to 3 |
| M14 | No API key or other secret in any file. No call to the Claude API | Search your folder |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Lesson values labelled | The rule file says in a comment which values are for the lesson, what production would use and why |
| Q2 | Threshold evidence | Both cost readings are real numbers from the query box, and the gap between them is large enough that the threshold is not a coin flip |
| Q3 | Delay accounting | `evidence.md` lists scrape, window, evaluation and `for`, and the measured times roughly agree with their sum |
| Q4 | Annotations | Each `first_check` names a specific first action, not "investigate" |
| Q5 | Error types used | The dashboard has an error split by `error_type`, and you can tell `overloaded` from `bad_request` by looking at it |
| Q6 | Severity logic | Errors and latency page, cost is a ticket, and a comment gives a reason |
| Q7 | Comments explain why | The unknown-model check, the position of `REQUESTS.inc()` and the position of the timer each have a reason in a comment |
| Q8 | Clean shape | `handle_request` is separate from the loop and from the metrics server start-up |
| Q9 | Quiet in normal mode | No alert fired in 15 minutes of normal running |
| Q10 | Production change | Item 7 of `evidence.md` names a real weakness and a concrete fix, not "make it better" |

**Reading your score (Part A, the 20 points above):** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

### 2b. Part B items (added 2026-11, deepening)

Grade these on `slo_calc.py`, `summariser_slo.yml`, `alertmanager.yml` and `evidence-b.md`. They are separate from the 20 points above.

**Must-have (all required)**

| # | Item | How to prove it |
|---|---|---|
| MB1 | `check_slo.py` prints `ALL PASS` (26 PASS lines) | Run it |
| MB2 | The burn-rate alert ANDs a long and a short window (1h and 5m), uses `burn rate * (1 - SLO)` with the 99% SLO (`14.4*0.01`), and has a minimum-traffic condition below your normal request rate | Read the rule file and the query-box reading |
| MB3 | The recorded ratios use `sum by (job)` on both sides with `rate()` inside `sum` | Read the recording rules |
| MB4 | Both dead-man forms exist (`up{job=...} == 0` and `absent(up{job=...})`), each with its own `for` | Read the rule file |
| MB5 | `alertmanager.yml` has a child route to `pager` and an inhibit rule whose source and target labels differ, so no alert matches both sides, with `equal` on `job` | Read the file |
| MB6 | `evidence-b.md` shows the fast-burn alert firing (with its `ALERTS` row), the stopped-service test and the renamed-job test, and says which dead-man alert fired in each | `evidence-b.md` B3 items 2 to 4 |
| MB7 | No label from request data, no key or secret in any new file | Read the files |

**Quality (0, 1 or 2 each, maximum 8)**

| # | Item | What "fully" looks like |
|---|---|---|
| QB1 | Arithmetic shown | A comment gives the SLO, the budget fraction, the threshold and the traffic figure behind the guard |
| QB2 | Empty-series reasoning | A comment says what the labelled error counter does to the recorded series and the `and` at start-up, and whether that is safe |
| QB3 | Clearing times compared | `evidence-b.md` gives the clear time of the burn-rate alert and of the plain ratio alert, and a reason for the difference |
| QB4 | `$value` checked | `evidence-b.md` says which ratio `$value` shows and how the query box proved it |

**Reading Part B:** all seven must-haves with 6 to 8 quality points is strong. Fewer than 4 quality points: redo lesson 3.12 to 3.15 before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Is there only one signal for "the service is broken"? Errors and latency alerts both depend on traffic. If the service stops receiving requests or the scrape fails, what fires? (The dead-man check is a gap unless you added one.)
- Are alerts on symptoms the user feels, or on causes? An alert on one tool timing out is a cause.
- Do you page on latency in more than one place? Pick one point in the stack.
- Can the on-call person tell a provider problem (529) from your own bug (400) from the alert alone, or only after digging? Separate `first_check` text per type is better.
- Do you rely on the cost counter alone? It is an estimate from a hand-kept price table. A daily check against Anthropic's own cost report catches drift. Say so even if you did not build it.
- Does anything watch Prometheus itself? Meta-monitoring is a gap in this lesson-sized setup. Name it.
- Is there a hard spend limit with the provider behind the cost alert, or only a ticket?
- (Added 2026-11, deepening) Do the alerts come from an SLO and a budget, or from guessed thresholds? Is there a long-and-short-window burn-rate alert, or one window that keeps firing after the incident?
- (Added) Is there a dead-man pair (`up == 0` and `absent()`), and was each form tested with its own kind of failure? Does a dead-service alert inhibit the others for the same `job`, or does a dead service page three times?
- (Added) Which signals does the agent need that a web service does not: cache hit rate, `stop_reason` shares, non-success `ResultMessage.subtype`, turns per run, in-flight runs? Say which are missing.
- (Added) Is anyone watching quality? Metrics on exceptions miss wrong answers. Name where sampled online evaluation would fit, and say that its alerts should be tickets.

### Code

- `REQUESTS.inc()` placed after the call, or only on success. The error ratio then has the wrong bottom number.
- The timer wrapped around only the success path, so failures never reach the histogram.
- `except` branches that print the error but do not count it, or a bare `except` that hides which kind of failure it was.
- Cost added for a failed call, or cost computed with the wrong price direction (input and output swapped).
- Prices in the wrong unit (per million tokens used as per token).
- A `sum()` placed before `rate()` or `increase()` in a rule. Counter resets from restarts then go undetected.
- Series names typed from the Python code. The published names have the namespace and `_total` added.
- `_sum / _count` used as the latency alert (an average).
- `le` or any reserved word used as your own label.
- Rule file not listed in `rule_files`, or Prometheus not restarted after a rule change.
- (Added 2026-11, deepening) `sum by (job)` without `le` around bucket rates, or an average of per-instance quantiles.
- (Added) A burn-rate threshold written without the budget fraction (`14.4` instead of `14.4*0.01`), or a guard value above the real request rate so the alert can never fire.
- (Added) A cache hit rate or cost built from `input_tokens` alone, or a `histogram_quantile` helper that returns a number when there is no `+Inf` bucket or no observations (the documented result is `NaN`).
- (Added) An inhibit rule where one alert matches both source and target (a dead-service alert with `severity: page` muting itself).
- (Added) A recording-rule name that does not follow the `level:metric:operations` shape, or a rule file that `promtool check rules` would reject.

### Security

- Any real key, token or password in a file, an `evidence.md` paste or a shell history line. This exercise needs none.
- Label values taken from request data (`doc_id`, a prompt or user text). Labels are visible to everyone with dashboard access.
- `error_type` copied straight from an exception without checking it against the known set. In this exercise the mock is trusted. A real service should map unknown values to one fixed word.
- The model name used as a label without validation. This is why unknown models are rejected first.
- (Added 2026-11, deepening) Webhook receivers pointing at a listener with no authentication (the lesson's listener is a learning prototype). Alert text or annotations that include prompt text or personal data. Silences with no expiry and no record of who set them.
- (Added) A model name, an error type or a `stop_reason` from outside used as a label value without a fixed set, which grows series and exposes data to everyone with dashboard access.
- The metrics port (8001) open to anything that can reach the host. The metrics page has no login in this prototype. Say what you would do before deploying (this lesson does not cover it).

### Performance

- High-cardinality labels. Each distinct value is its own series, and the metrics page and the Prometheus store grow without end.
- Buckets so many or so fine that they cost memory for no gain, or so few that p95 is a guess. Check how close your p95 is to a number you can work out.
- Windows so short that low traffic makes the ratio jump: with 5 requests in the window, one failure is 20%. Did you think about a minimum-traffic condition?
- Windows so long that the alert takes ten minutes to react or to clear.
- Evaluation and scrape intervals shorter than they need to be for the chosen windows.
- Cost estimate that ignores prompt cache reads (billed at a lower rate), so the estimate runs too high. Name this limit even if you do not model it.
- (Added 2026-11, deepening) Recomputing a 1-hour ratio inside every alert instead of using a recording rule.
- (Added) Classic histograms cost one series per bucket per label combination. Did you keep buckets and labels few? Native histograms are not usable from the Python client at the lesson's source date, so say what you would do in a Go service instead of building on them.
- (Added) A burn-rate alert with no traffic guard, which pages on one failure at night. And a 1-hour window on a young Prometheus, which behaves like a shorter one until the history fills.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_metrics.py` and the query-box checks.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
