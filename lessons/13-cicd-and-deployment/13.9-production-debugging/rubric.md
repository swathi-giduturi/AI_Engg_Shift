# 13.9 Rubric — grade your own exercise

Use this on your `diagnose.py`, `notes-inc-002.md`, `runbook-order-agent.md`, `incident-002.md` and `prod-inc-002.json` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at a line of code, a line of output or a line of your notes. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `python check_exercise.py` prints only `PASS` lines and ends with `All checks passed.` | Run it |
| M2 | The first bad span is chosen by `seq` and the function returns at the first failure | Read `first_bad`; no loop that keeps the last failure |
| M3 | `analyse` and `filter_window` do not print or read files; `import diagnose` runs no report | Read the code; run `python -c "import diagnose"` and see no output |
| M4 | Malformed lines are counted and reported, not hidden; a missing file gives one message and exit code 2 | Run on a bad line and on a wrong path; check `echo $?` |
| M5 | Notes follow the loop in order: symptom, triage with evidence saved, scope, first bad span, two hypotheses, a test with predictions written before the result, root cause | Read `notes-inc-002.md` |
| M6 | The test in the notes has mutually exclusive outcomes and says what each result would mean | Find the "if A / if B" lines |
| M7 | Notes say what came from the traces and what came from the release notes, and do not call the release the root cause | Find those lines; the root cause names the change |
| M8 | The second first-bad key your tool flags is judged on evidence (when it appears relative to the release, and its error type) and a decision is made on whether it belongs to this incident | Item 9 of your notes |
| M9 | Runbook has every field of the lesson's shape; "Confirm in traces" names the error type and duration; "Last tested" is empty or names someone other than you | Read the file |
| M10 | Incident review is blameless (no person named) and has at least 3 action items, each with type, priority, one owner (a role) and a tracking reference, including one `prevent` and one `detect` | Read the table |
| M11 | The evaluation task fails on 3.2.0 and passes on 3.2.1 and 3.1.4 | Checks in `check_exercise.py` |
| M12 | No real secret, personal data or real customer text in any file | Read every file; the data here is synthetic |
| M13 (added 2026-11, deepening) | `python check_part_d.py` prints only `PASS` lines and ends with `All checks passed.` | Run it |
| M14 (added 2026-11, deepening) | In `fleet.py` the spend-cap test comes before the general 429 case, a `None` cost is skipped, and a connection failure never gets an invented request ID | Read `classify_event`, `over_budget`, `log_line` |
| M15 (added 2026-11, deepening) | `notes-d.md` names the first check and the mitigation for a loop, says why a budget cap is soft, says what an error-only sampling policy drops, and names the four incident roles and who may change the system | Read the five items |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20 for Q1 to Q10, or 26 if you also did Part D (Q11 to Q13).

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Key design of the first-bad count | The key includes the error type, so a 400 and a 429 at the same span stay separate |
| Q2 | Passing baseline | The median comparison uses spans from traces with no failure at all, and handles "no passing spans" without a crash |
| Q3 | Report readability | A stranger can read the report and see which release and which span, without seeing the code. Failure rate is shown as a percentage |
| Q4 | Honesty about limits | The report or notes say that a one-release key is a lead and not a cause |
| Q5 | Input handling | Blank lines ignored; non-object JSON and rows missing keys skipped and counted; a row with no `time` handled by the window as specified |
| Q6 | Window reasoning | Notes explain what the 13:00 to 13:13 window shows that the full file does not |
| Q7 | Hypothesis quality | Each hypothesis is one sentence and specific enough to be wrong |
| Q8 | Runbook usefulness | Someone who did not write it can follow it. It tells the reader how to tell this failure from the other first-bad key the tool flags |
| Q9 | Action item quality | Items are specific ("add a pre-release check that...") not vague ("improve testing"). Grouped by theme or at least ordered by priority |
| Q10 | Task design | Pass criteria describe the outcome, not the path. Both lists are used. `source` links to the incident |
| Q11 (added 2026-11, deepening) | Honest limits in Part D | `notes-d.md` says the 400 rule is a heuristic, the 404 category is a hypothesis, the `flagged` rule is your own design, and the 20% threshold is a test value |
| Q12 (added 2026-11, deepening) | Retry reasoning | The retry table has a reason for each row, mentions that the SDK already retries by default, and explains the default for unknown errors |
| Q13 (added 2026-11, deepening) | Postmortem question | The written answer asks "why did our evals not catch it?" and turns the answer into specific `detect` and `prevent` actions |

**Reading your score:** the quality items now total 26 (Q1 to Q13). 21 to 26 with all must-haves is a strong answer. 14 to 20: fix the zeros and run the checks again. 13 or below: redo the lesson sections that match your zeros before moving on. If you skipped Part D, grade Q1 to Q10 only: 16 to 20 is strong, 11 to 15 needs fixes, 10 or below needs a redo.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Is the analysis mixed with printing or file reading, so it cannot be tested without a file?
- Does the tool decide the cause, or does it show findings and leave the hypothesis to the person? It should do the second.
- Is there one place that defines what "a failed trace" means, or is the rule repeated in several functions?
- Does the design depend on one trace format with no way to map another backend's fields? Say so, and say where the mapping would go.
- Does the runbook depend on span names that may change between SDK releases? The lesson says Agent SDK tracing is beta, so the runbook needs a check after an upgrade. Did you note it?
- Does the evaluation task cover only this exact case? It will not catch its cousins. Did you say so?
- (added 2026-11, deepening) Does your design only see failures a span marks as failed? Say how an OK-but-wrong run reaches a person: a flag, a random share, a scheduled run of the regression set.
- (added 2026-11, deepening) Do you rely on one collector or one backend seeing every span of a trace? Tail sampling needs that. Say where the routing would live.
- (added 2026-11, deepening) Is the error classifier one table in one place, or repeated `if`s in several files? The SDK class list and deprecation dates change.

### Code

- First bad span chosen by file order, by the last failure, or by the slowest span.
- `statistics.median` called on an empty list, which raises an error.
- `err` read with `row["err"]` where the field may be missing.
- Percentage computed by dividing by zero when a release has no traces.
- Time compared as numbers or parsed with a library, where zero-padded `HH:MM` strings compare correctly as text. Is your comparison correct for `09:59` against `10:00`?
- A broad `except:` that swallows real errors, instead of catching `json.JSONDecodeError` and `FileNotFoundError`.
- Code in the module body that runs on import.
- Hard-coded versions, times or error names from this data set.
- (added 2026-11, deepening) `except RateLimitError` placed before the spend-limit error, or an `if status == 429` before the `enforced_spend_limit_reached` test.
- (added 2026-11, deepening) Reading `result` on a run without checking `subtype`; treating a `None` cost as `0`; dividing by zero for a release with no runs.
- (added 2026-11, deepening) Comparing floats for equality when summing costs, instead of rounding for display and comparing with a tolerance.
- (added 2026-11, deepening) A request ID invented or left blank without a note for a connection failure.

### Security

- Real data in the evaluation task or the notes. Rebuild with synthetic data.
- Content-logging flags suggested "to make debugging easier". The lesson says to leave them unset unless the pipeline is approved to store that data.
- Evidence files (saved traces) can hold sensitive data. Did you say where they should be stored?
- A person's name in the incident review, even as "the engineer who...".
- A real API key, address or token pasted into a runbook or a task. Use environment variables and placeholders.
- (added 2026-11, deepening) Content-logging flags (`OTEL_LOG_USER_PROMPTS`, `OTEL_LOG_TOOL_CONTENT`, `OTEL_LOG_RAW_API_BODIES`) switched on to find an OK-but-wrong answer. Use synthetic reproduction or approved pipelines.
- (added 2026-11, deepening) Per-user IDs (`enduser.id`, `tenant.id`) added to traces without a privacy check, or not percent-encoded.
- (added 2026-11, deepening) Saved failing traces or flagged traces kept somewhere less protected than production data.
- (added 2026-11, deepening) A prompt-injection incident treated with an invented procedure. The lesson says no source was found; note the gap and point to module 10.
- A runbook step that changes production "to see what happens". Prefer read-only tests.

### Performance

- The analyser loads the whole file into memory. That is fine for this data set. Say at what size it would stop being fine and what you would change (for example, reading one trace at a time).
- `analyse` loops over the data more than once without need.
- Is `sorted` called on every trace even when spans are already in order? A small cost here; note it.
- The test or runbook asks for a full production search where a narrow time window and a release tag would do.
- The evaluation task runs many trials with a real model on every commit. Say what it costs and whether the set belongs in a pre-release run instead.
- A runbook whose first step is a long investigation, when the first mitigation (rollback) should come first.
- (added 2026-11, deepening) An outer retry loop on top of the SDK's own two retries, so attempts multiply (3 x 5 = 15). Retrying a spend-cap 429 or a 400, which cannot succeed.
- (added 2026-11, deepening) No `max_turns` or `max_budget_usd`; or a budget cap treated as a hard ceiling when it is checked after each response.
- (added 2026-11, deepening) A tail-sampling policy that holds traces in memory without sizing `num_traces` and `decision_wait`; or sampling that keeps every trace and so costs more than the debugging it buys.
- (added 2026-11, deepening) Reading every trace by hand when labelling a sample and counting the labels would show the top category.

---

## 4. After grading

1. Fix every must-have gap and run `check_exercise.py` again.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
