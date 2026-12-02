# 11.1 Rubric — grade your own exercise

Use this on your `task_report.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | `cost_usd` prices all four usage fields, each with its own price, and treats `None` as 0 | Checks 1c, 1d |
| M3 | Haiku 5.5 is priced per call by prompt length, counting cache reads and writes; the 100,000 boundary is "up to" | Checks 1e, 1f, 1g |
| M4 | An unknown model raises `ValueError`, not a zero cost | Check 1h |
| M5 | The loop is hand-written, and the client, tool runner and clock are arguments | Read your imports and the `run_task` signature |
| M6 | Every step has a row, including the last one and a step that ends on `max_tokens` | Checks 2a, 4c |
| M7 | `model_s` and `tool_s` come from separate clock reads; tool time covers all tools of the step | Checks 2e, 2f |
| M8 | Every `tool_use` gets one `tool_result` with the matching ID; a failing tool returns `is_error` and the loop goes on | Checks 2l, 3a |
| M9 | The assistant message is appended unchanged, then one `user` message holds the results; `tools` is sent every time | Checks 2i, 2j, 2k |
| M10 | A hard stop at `max_turns`, and a capped run is marked not finished | Checks 4a, 4b |
| M11 | Failed and unfinished runs stay in the roll-up and the report | Checks 5g, 6a |
| M12 | The saved file carries model, prices date and task-set version | Check 6c |
| M13 | `dedupe_steps` keeps one row per `message_id` and leaves out output tokens; `sum_known_costs` does not treat `None` as 0 | Checks 7a, 7b, 7c |
| M14 | No key in any file, no client built at import, no real clock read inside `run_task` | Search your file for `ANTHROPIC_API_KEY`, `Anthropic(` and `perf_counter`. Do not paste any real key into a search command |
| M15 (Part B, added 2026-11, deepening) | `check_deep.py` runs to the end and every line starts with `PASS` | Run it |
| M16 (Part B) | Price is keyed by `(model, speed)`; thinking tokens are never added; web searches are added at $10 per 1,000; unknown rows and cache tokens on a row with no cache price raise `ValueError` | Checks B1b to B1j |
| M17 (Part B) | `preflight` passes the same model to the counter and to the price lookup, and is treated as an upper bound, not a bill | Checks B2a to B2c, and a comment in your code |
| M18 (Part B) | Failed runs stay in `cost_per_success`; untagged rows are visible; p95 is `None` under 50 runs; the TTFT for the whole task and the retry wait are separate numbers | Checks B3, B5, B6, B7 |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Seams | `run_task` can be tested with no network, no waiting and exact timings. Nothing global is needed |
| Q2 | Price table | One table, stamped with a date, with the Haiku tier choice in one small function |
| Q3 | Error text | The unknown-model error says what is missing and what to do. Tool errors sent to the model say what went wrong |
| Q4 | Row shape | Every value in a row is a plain number or string, so it saves as JSON without conversion |
| Q5 | Separate columns | Cache write, cache read and input are never added into one column in a row |
| Q6 | Roll-up | `summarise` and `task_stats` are separate functions, each short, with no printing inside |
| Q7 | Spread | The task line shows trial count, finished count, median and p95, not a mean alone |
| Q8 | Division safety | `cache_read_share` cannot divide by zero |
| Q9 | Honest limits | A comment or note says what the cost function leaves out (1-hour writes, per-use tool charges) |
| Q10 | Readability | No function is longer than one screen. Names say what they hold |
| Q11 (Part B, added 2026-11, deepening) | Honest unknowns | The fast row has no invented cache price. A comment says which paths and prices are unverified |
| Q12 (Part B) | Visible sample size | `n` is returned next to every percentile and every unit-economics figure |
| Q13 (Part B) | Signed, cause-free gap | `token_gap` reports the difference and does not claim a cause the docs do not state |
| Q14 (Part B) | Safe field reads | Optional usage fields are read with a default and a value test, because the field can be absent or `None` |

**Reading your score:** Part A: 16 to 20 with all Part A must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on. Part B: the maximum for Q11 to Q14 is 8. Use the same bands, scaled: 6 to 8 is strong, 4 to 5 needs fixes, 3 or below means redo lesson sections 3.8 to 3.15.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the client or the clock created inside `run_task`? Then nothing can be tested without paying and waiting.
- Is the price lookup repeated in several places, or is there one function that returns the row for a call?
- Can the report tell a finished run from a stopped one without reading text? If `finished` is not a field, it cannot.
- Is the report generator mixed with the loop? Roll-up should work on rows alone, so it can be re-run on a saved file.
- Does the report file carry what a later comparison needs (model, prices date, task-set version)?
- Does the design assume one `usage` shape? The Route B rows are different (no per-step output). Does your code keep those two apart?
- (Part B, added 2026-11, deepening) Is the price a function of the model only? Then fast mode, which is the same model at another price, is priced wrong. Is `speed` stored on the step row?
- (Part B) Does the report have a tenant and feature tag on the row, or does it rely on a dimension the docs do not list? Is there a plan to reconcile with the provider's totals on a schedule, and which key does that use?
- (Part B) Is the pre-flight gate a hard stop or an advice? Does it have its own rate limit, since `count_tokens` is limited separately?

### Code

- Appending the row only inside the tool branch, which loses the last step.
- One clock around the model call and the tools together.
- `usage.cache_read_input_tokens + ...` with no `or 0`, which fails on `None`.
- Using `input_tokens` as the total input, so the cache share is wrong.
- Taking only the first `tool_use` block with `next(...)`.
- A `try` around the whole tool loop, not around each tool call.
- Choosing the Haiku tier from `input_tokens` alone, which ignores the cache fields.
- `<` where the docs say "up to" (an off-by-one at exactly 100,000).
- Deduping by position or by equal usage instead of by `message_id`.
- `total or 0` on a cost that may be `None`.
- Assuming a median of 3 trials is a stable number.
- (Part B, added 2026-11, deepening) `output_tokens + thinking_tokens` in a cost sum, which double-counts reasoning.
- (Part B) `usage.speed` read as a required field, so a plain response crashes the report. Or a missing price row priced as zero.
- (Part B) A web-search count that includes failed searches, which are not billed. Or `if tool:` tested on a field without a default.
- (Part B) Dividing by zero in `cost_per_success` when nothing passed, or leaving failed runs out of the total.
- (Part B) A p95 returned for 12 runs with no `n` beside it.

### Security

- A key, or part of one, in a file, a print or an error message. The key must only live in the environment.
- Model-supplied tool input passed to a tool with no check. The report does not change this; the tool does the checking. Say whether yours does.
- A saved report that contains prompts or tool results with private data. Here the data is synthetic. In real work, decide what a report file may hold before you share it.
- The SDK estimate used as a bill or to trigger a financial action. The docs say not to.
- (Part B, added 2026-11, deepening) An Admin key, or any key, in a file or a print. The reconciliation key is separate from the key your agent uses, kept in a secrets manager, with an expiry. Workspace keys do not work for the Admin endpoints.
- (Part B) Tenant tags in a report you share: one tenant's spend should not be visible to another. Say who may read the file.
- (Part B) Telemetry that logs prompts or tool content. The Claude Code content logging switches are off by default. Say whether you would turn them on.
- No cap on spend while measuring. Is there a turn cap here? In the Agent SDK route, is `max_budget_usd` set with headroom, given that the estimate can pass it?

### Performance

- Cost of the measurement itself: how many real calls does one report need (tasks times trials times steps)? Did you keep the task set small?
- Is every run done in a loop one after another? That is fine for a baseline, and it makes the wall-clock slow. Say what you would change and what it would do to the latency numbers.
- Did you keep failed and capped runs? Dropping them makes both p95 values look better than they are.
- Does your report show input growth per step and the cache-read share, so you can see where tokens go?
- Is the p95 shown beside a trial count, so nobody reads 3 trials as a stable p95?
- Does the report separate TTFT from total latency for anything a person watches arrive? This exercise did not ask for it. Note it as a gap you know about.
- (Part B, added 2026-11, deepening) Does the latency report separate the `retry-after` wait from the call time? One number under load hides the cause.
- Does a load test raise concurrency in steps, rather than jumping from 1 to 20? A sudden increase can hit a ramp limit while you are under the stated limits.
- Does the pre-flight gate cost more than it saves? It is free but rate-limited, and it cannot see cache reads, so it can refuse calls that would have been cheap.
- Is fast mode used only where output speed matters? It speeds output tokens per second, not time to first token, and costs more per token.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
