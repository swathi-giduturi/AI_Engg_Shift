# 8.8 Rubric — grade your own exercise

Use this on your `harness.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | The search handler returns only `chunk_id` and `text`, at most `k` chunks, and logs each successful search (including one with no hits) | Checks 1a to 1c, 1g, 1h |
| M3 | Bad model input (missing, blank, non-string or over-long query) returns `is_error: True` with a useful message, calls no retriever and logs nothing | Checks 1d, 1e |
| M4 | A failing retriever never raises out of the handler | Check 1f |
| M5 | Agent options: full tool name `mcp__kb__search_kb`, `tools=[]`, both caps set. Pipeline options use the same model | Checks 2a to 2c |
| M6 | Every `ResultMessage` is kept, whatever its `subtype`. No filter on `"success"` | Checks 3h, 3j, 5h. The `async for` is inside `try/except`, and a raise after the result keeps the result and adds an `exception` key |
| M7 | `log` is cleared in place and the row holds a deep copy | Checks 3c, 3e |
| M8 | Missing numbers do not crash: `None` cost stays `None`, missing usage gives 0 tokens | Checks 3f, 3g, 3i |
| M9 | The pipeline calls `retrieve_fn` exactly once, uses the same `k`, and returns a row in the same shape as the agent | Checks 4a to 4c |
| M10 | Scoring uses all chunk ids across all searches; a capped run is never grounded; empty `expected` raises | Checks 5a to 5e |
| M11 | The summary groups by `(system, kind)`, counts capped, no-search and answered runs, and skips `None` in means | Checks 5f to 5i |
| M12 | `decide` raises on a missing or zero cost or seconds, and never divides by zero | Check 5r |
| M13 | No API key, or any part of one, in any file, print or error text | Search your folder for string literals passed to the SDK. Do not type a real key into a search command |
| M14 (added 2026-11, deepening) | `check_part_b.py` runs to the end and every line starts with `PASS` | Run it |
| M15 (added 2026-11, deepening) | `required_max_turns` adds one for the final text-only turn and rejects bad input | Checks 7a, 7b |
| M16 (added 2026-11, deepening) | `trajectory` counts only calls to the named search tool, normalises queries, and reports `skipped_search` and `cap_hit` | Checks 7c to 7f |
| M17 (added 2026-11, deepening) | The filtered handler rejects any topic outside the allowed list before calling the retriever or logging, and never raises | Checks 7j to 7m |
| M18 (added 2026-11, deepening) | The system prompt carries the untrusted-content policy and the system-reminder sentence | Check 7v |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Separation of jobs | Recording, scoring, summarising, flagging and deciding are separate functions. `run_once` does no scoring |
| Q2 | Testability | The SDK's `query` and `ResultMessage` are passed in, so the whole harness runs offline |
| Q3 | Error messages | Each tool error says what is wrong and what to try next. None is just "error" or "invalid" |
| Q4 | Steering message | A no-hit result tells the model to try different words and is not marked as an error |
| Q5 | High-signal results | No extra retriever fields (such as scores) reach the model |
| Q6 | Flags | `flags` returns the four values in the stated order, and `[]` for a healthy run |
| Q7 | Honest means | `None` values are skipped, not turned into 0. Capped runs stay in the averages |
| Q8 | Named constants | Caps, model alias, word limit and query length limit are constants, not scattered literals |
| Q9 | Decision rule | Thresholds are parameters with defaults, and your file or notes say they are examples, not recommendations |
| Q10 | Fair comparison | One model constant and one `k` are shared by both systems |

**Part B quality items (added 2026-11, deepening).** Score each 0, 1 or 2. Maximum 8. Add it to your Part A score for a total out of 28.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | One place for the cap formula | The "+1" lives in one named function with a comment on why, not scattered literals |
| Q12 | Honest limits stated | Your notes say that `repeats` catches only exact repeats after normalising, and that `injection_report` is a crude marker count that cannot prove safety |
| Q13 | Error messages for the model | The bad-topic message names the allowed values; the bad-query message says what to send |
| Q14 | Docs-faithful block shape | `search_result_block` has the required fields, leaves `citations` out when off, and `check_search_results` flags mixed settings. Your notes say it is a Messages API shape, not an Agent SDK handler return |

**Reading your score (Part A items only):** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: re-read lesson.md sections 3 to 5 and the common mistakes before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the SDK's `query` called directly inside your recorder? Then nothing can be tested without paying.
- Does the pipeline return a different row shape from the agent? Then one scorer and one summary cannot serve both, and the comparison is not like for like.
- Are the two systems given different models, different `k`, or different retrievers? You are then comparing two things at once (lesson mistake 1).
- Does the harness assume the agent will search? Nothing forces a tool call. Is there a `no_search` count?
- Does the code assume the agent searches once, or a fixed number of times? The model chooses the count.
- Are simple and multi-part questions averaged together? The summary should be keyed by kind.
- Do you rely on one run per question? The agent's path varies, so repeats are needed.
- (added 2026-11, deepening) Is `max_turns` set equal to the number of searches you allow? It must be one higher, or three-search questions end in `error_max_turns` with no answer.
- (added 2026-11, deepening) Do you grade the agent on the exact search sequence it took? Grade the outcome. Use search counts and repeats as diagnostics and cost measures.
- (added 2026-11, deepening) Do you run each question once and report one success? The agent varies. If consistency matters, say how many of k trials must succeed (pass^k), not just one (pass@k).
- (added 2026-11, deepening) Does your design assume you can force a search with `tool_choice`? On Sonnet 5.5 and Opus 5.5 `any` and `tool` return a 400, and no Agent SDK way was found. Do you count runs with zero searches instead?

### Code

- `message.subtype == "success"` inside the loop that reads results (mistake 3).
- `log = []` instead of `log.clear()`. The handler holds the old list and the harness reads a stale one.
- The row stores `log` itself, not a copy. The next run changes an earlier row.
- No `try/except` around the `async for`. If your SDK version raises after an error result, a capped run crashes the batch and the row is lost.
- Breaking out of the `async for` at the first result. The result may not be the last message, and you may leave the generator half read.
- Treating `None` cost as 0. That pulls the agent's average cost down.
- `usage["input_tokens"]` with no default. A missing count then crashes the run.
- A recall that divides by `len(expected)` with no check for an empty list.
- The citation pattern too loose or too strict, so groundedness is wrong in either direction.
- A `ZeroDivisionError` in `decide` when the pipeline's cost is 0 or `None`.
- (added 2026-11, deepening) A trajectory counter that matches any tool name, so a `ToolSearch` call is counted as a search.
- (added 2026-11, deepening) A `search_result` block with a missing `source` or `title`, empty text, or `citations` on for some blocks and off for others.
- (added 2026-11, deepening) Catching the cap exception but reading the `ResultMessage` after the loop, when it is already lost. Store it inside the loop.

### Security

- Model-written input trusted. The query comes from the model, so check its type, blankness and length before use.
- An exception message returned to the model. It can carry internal details. Is it safe for your retriever? Say what you would do if it were not.
- An API key in a file, print or error text. Check 6 must read credentials from the environment, as set up in 6.2.
- Tool results can carry untrusted text. Here the data is yours and synthetic. If a chunk said "ignore your instructions", what limits the damage? (The agent has no other tool and `tools=[]`. Say that this is a limit of the design, not a fix.)
- No hard stop on runs. Without `max_turns` and `max_budget_usd`, a confused agent can keep paying.
- (added 2026-11, deepening) A model-chosen filter passed straight to the retriever or database. Check it against an enum in the handler.
- (added 2026-11, deepening) Retrieved chunks pasted into the system prompt or a plain user turn. Untrusted content belongs in tool results, JSON-encoded, with a stated policy.
- (added 2026-11, deepening) A keyword list used as an injection defence. It gives false comfort. Red-team with a planted chunk instead, and check what each run retrieved.
- (added 2026-11, deepening) Extra tools on the agent (web fetch, file write) added without thinking about what an injected instruction could steer.
- (added 2026-11, deepening) A replaced `system_prompt` that dropped the system-reminder sentence and the untrusted-content policy.

### Performance (cost and speed)

- Extra fields in tool results. Every tool result is resent on every later turn.
- `k` set high for the tool. Large results raise `input_tokens` on every later search.
- Caps set so high they never bind, such as `max_turns=100`.
- Runs done in parallel with one shared `log`. This mixes searches. Run them one at a time.
- No count of tool calls per question. Many near-duplicate calls suggest a limit or description needs changing.
- `decide` ignoring cost and seconds. A quality gain only matters if its price is acceptable.
- Reporting a cost ratio you did not measure, or quoting the 4x or 15x figures from the lesson as yours.
- (added 2026-11, deepening) Turning on a per-search screening call (a small model call on every tool result) without adding its cost and latency to the comparison.
- (added 2026-11, deepening) Treating a cap-hit agent as cheaper. A run that ends in `error_max_turns` is a failed answer. Count cost per correct answer, not per run.
- (added 2026-11, deepening) Using hosted `web_search` for private-corpus questions. It searches the open web and costs $10 per 1,000 searches plus tokens.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
