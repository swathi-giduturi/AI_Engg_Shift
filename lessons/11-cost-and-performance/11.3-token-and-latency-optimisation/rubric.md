# 11.3 Rubric — grade your own exercise

Use this on your `optimise_kit.py`, `ticket_agent.py`, the two report files and `findings.md` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | `cost_of` prices the three input buckets separately and handles `None` cache fields | Checks 1a, 1b |
| M3 | `batch_cost` applies the 50% discount once | Check 2 |
| M4 | `trim_hits` returns a new list and does not change the input | Checks 3a to 3d |
| M5 | `mechanism_ok` uses API evidence (cache reads, tool calls per tool-using message), not the setting you turned on | Checks 4a to 4f |
| M6 | `compare` refuses different models, different task sets and missing tasks | Checks 6d to 6f |
| M7 | `verdict` reverts on lost quality and on missing evidence | Checks 7c, 7d |
| M8 | `build_batch_requests` refuses the forbidden keys, `max_tokens` below 1 and bad `custom_id` values | Checks 8d to 8j |
| M9 | `triage_results` separates fix-first, retry and unsent | Checks 9a, 9b |
| M10 | The two variants in Part C differ in one thing only (the trim) | Read both runs: same model, tasks, prompts, trials |
| M11 | Each variant was run 3 trials per task, and both reports are saved | The two JSON files |
| M12 | `findings.md` reports cost, latency, pass rate and mechanism evidence, with trial counts | Read it |
| M13 | Every number in `findings.md` can be traced to your files; no invented figure | Pick three numbers and find them |
| M14 | The API key is read from the environment only. It is in no file, no print and no error text | Search for `ANTHROPIC_API_KEY` and for string literals passed to `Anthropic(...)`. Do not type any part of your real key into a search command |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Error messages | Each `ValueError` says what is wrong and what to do |
| Q2 | Cold and warm | `split_cold_warm` uses the first step by `step` number, not list position (check 5), and your findings say which trials were cold or warm if any caching was involved |
| Q3 | Baseline fairness | `findings.md` states what was held fixed, and the `compare` assertions would have caught a mismatch |
| Q4 | Evidence for trimming | `findings.md` shows the step 2 `input` tokens for both variants and notes that step 1 is equal |
| Q5 | Quality check | The pass rate is computed from the saved answers by a keyword check per task, and the check is described as crude |
| Q6 | Honest reporting | A result of "no change" or "worse" is reported as it is, with a possible reason |
| Q7 | Risk named | The report names a real risk of trimming that your three questions cannot detect |
| Q8 | Verdict rule | The keep-or-revert rule is written before the numbers are looked at, and the 10% limit is called your own choice |
| Q9 | Readability | Functions are small, named for what they do, and use no hard-coded numbers from the check script |
| Q10 | Batch handling | Part D, if done, reads `request_counts`, handles all four result types and reports both cost and wait. If skipped, score 0 here and do not count it against the total (grade out of 18) |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Do the two variants share one code path with one switch, or are they two copied scripts that may differ in more than the trim?
- Is the keep-or-revert decision made by code you wrote beforehand, or by looking at the numbers and choosing?
- Are cost, latency, quality and mechanism evidence all in one report, or is one of them missing?
- Does the plan follow the cycle: baseline, one change, re-measure on the same task set, quality check, decide?
- Did you change two things at once anywhere (for example, changed the system prompt as well as the trim)?
- Does the new agent's first baseline come from the same loop you will use for the changed variant?

### Code

- Percentages computed from a single run, not from medians over trials.
- Averages used where the lesson uses medians.
- Division by zero when a baseline median is 0.
- `trim_hits` editing hits in place, or returning the same dict objects.
- `mechanism_ok("parallel", ...)` averaging over all rows, including rows with no tool call, which pulls the average below 1.0.
- Rows sorted by list position instead of by `step`.
- A `custom_id` built with spaces or from the question text, which can break the allowed pattern or exceed 64 characters.
- A batch result with an unknown type silently ignored.
- Rows lost when an API call raises an error, so the trial is missing from the report without any note.

### Security

- Any key, token or real data in a file, print or log. The data here is synthetic and the key comes from the environment.
- Trimmed tool results: do your `fields` hide something the agent needs for a safe decision? Trimming can drop information the agent still needs.
- A batch is not zero-data-retention eligible. Did you state that before suggesting a batch for real data?
- In a parallel run, a tool with a side effect running at the same time as a tool that reads. The guard `READ_ONLY` is a safety rule, not a speed tweak.
- Error messages that echo model-supplied input back without limits.

### Performance (cost and speed)

- Did the report show where the cost went (step rows), or only totals?
- Caching a prefix below the model's minimum: the saving is zero and there is no error.
- Caching a prefix that changes, so each request pays the write price and never reads.
- Reporting only warm trials as "the cost with caching".
- Calling a latency gain from parallel tools a cost saving, or the reverse.
- Making `max_tokens` small to shorten answers, which cuts answers off mid-sentence. Ask for a length in sentences instead.
- Batch used for something someone is waiting for.
- A saving that is smaller than the noise between trials. With 3 trials, say so.

---

## 3b. Part E: the scale kit (added 2026-11, deepening)

Grade `scale_kit.py`, `check_scale.py` output and `scale_notes.md` from Part E of `exercise.md`.

**Must-have items (all must be met)**

| # | Item | How to prove it |
|---|---|---|
| M15 | `check_scale.py` runs to the end and every line starts with `PASS` | Run it |
| M16 | `hit_rate` sums reads, writes and uncached input across calls before dividing, and handles `None` cache fields and an empty list | Checks 1a, 1b |
| M17 | `max_calls_per_minute` uses uncached tokens only, never returns below 1, and rejects bad inputs | Checks 2a to 2f |
| M18 | `run_fan_out` limits calls in flight to `k`, runs the first call alone when asked, keeps failures in place, and never raises for a failed call | Checks 4a to 4f |
| M19 | `run_fan_out` creates its semaphore inside the function and contains no `asyncio.run` | Read the code |
| M20 | `swap_compaction` keeps the block first and unchanged, removes exactly the summarised messages, refuses a wrong `stop_reason`, and does not change `history` | Checks 5a to 5h |
| M21 | `billed_tokens` sums `iterations` and ignores the zero top-level fields | Checks 6a to 6c |
| M22 | `check_deferred_tools` and `route` and `retry_requests` pass their checks, and `retry_requests` keeps the original `custom_id` | Checks 7, 8, 9 |
| M23 | `scale_notes.md` answers all three questions using numbers from your own runs or the lesson, with no invented figure | Read it |

**Quality items (0 missing, 1 partly, 2 fully; maximum 8)**

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Error messages | Each new `ValueError` says what is wrong and what to do |
| Q12 | Testability | Nothing in `scale_kit.py` imports the SDK or reads the environment. The client is passed in as `create` |
| Q13 | Evidence thinking | `scale_notes.md` ties each claim to a `usage` field or a diagnostics label, and says which numbers are stand-ins |
| Q14 | Limits named | Answer 3 names something the function cannot check that the API would, and says where the real check happens |

Reading Part E: 6 to 8 with all must-haves is strong. 3 to 5: fix the zeros. 2 or below: redo lab steps 13 to 18.

**Gaps to look for, Part E**

- *Architecture:* Does a fallback or router switch model or speed inside a cached conversation? Is warm-first built into the fan-out or left to the caller? Is the `custom_id` to text map saved on disk in your real design, or only in memory? Did you choose between `gather` with `return_exceptions=True` and `TaskGroup` on purpose, and can you say why?
- *Code:* `asyncio.run` inside an `async def`. A semaphore made at import time, outside a running loop. `gather` without `return_exceptions=True`, so one failure hides the rest. A hit rate averaged per call instead of summed. Cost taken from top-level usage on a compaction response. A swap that leaves the summarised messages in, or removes more than they cover. A retry that changes the `custom_id`.
- *Security:* Retrying a spend-cap 429 in a loop. A compaction summary or a `by_id` file that holds real customer text on disk. Cache entries or an application-level response cache shared across users. Batch used where zero data retention is required. A fan-out that raises concurrency without a limit and can run up cost fast.
- *Performance:* A cold burst that pays the write on every call. A `k` chosen from RPM when ITPM binds on a cold prefix. Headroom of 1.0 against a token bucket that rejects bursts. Compaction on a short conversation, or one where images and documents are still needed. Deferring tools when you have fewer than 10. Switching effort inside a cached conversation.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
