# 1.8 Rubric — grade your own exercise

Use this on your `context_budget.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | Every token count comes from `client.messages.count_tokens`. No word count, character count or local tokenizer is used as a token count | Search your file for `split(` and `len(`. Checks 1a, 1c |
| M3 | The count uses the model that was asked about, and is taken again for a different model | Check 1c |
| M4 | The count covers the system prompt and the whole `messages` list | Checks 1a, 3b, 3d |
| M5 | The fit check includes `max_tokens` | Check 2c |
| M6 | The fit check includes the margin | Check 2d |
| M7 | The two overflow cases are kept apart: `too_big` for input alone over the window, `may_truncate` for input plus answer over the window | Checks 2c, 2f, 2g |
| M8 | A `too_big` request is never sent | Check 4f |
| M9 | How a reply ended is decided from `stop_reason`. `max_tokens` and `model_context_window_exceeded` are both reported as cut off | Checks 4d, 4e |
| M10 | A rejected send is reported as `api_error` and does not crash the program | Check 4g |
| M11 | The API key is read from the environment only. It is in no file, no print and no error text | Search your folder for the text `ANTHROPIC_API_KEY` and for any string literal passed to `Anthropic(...)`. Do not type any part of your real key into a search command, because that puts it in your shell history |
| M12 | Check 6 ran against the real API: counts rise every turn, and the missing-key run prints one clear line with no traceback | The output of the three check 6 commands |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | One rule, one place | The margin and the verdict rule are written once. `growth_report` and `send_if_fits` both call `check_fit` and do not repeat the arithmetic |
| Q2 | Unknown model | A model that is not in `WINDOWS` raises `ValueError` before any API call. The message names the model and says what to do (check 2h) |
| Q3 | Boundaries | An input equal to the window is not `too_big`. A `needed` equal to the window is `fits` (checks 2e, 2g) |
| Q4 | Honest endings | `end_turn` is the only stop reason that gives `complete`. Any value you did not expect gives `stopped_other`, with the raw `stop_reason` kept (check 4h) |
| Q5 | Count against usage | The returned dictionary keeps the pre-send decision apart from the post-send record: the verdict comes from the count, and `input_tokens` and `output_tokens` come from `usage` (check 4b) |
| Q6 | Narrow error handling | The `try` wraps only the `create` call. You can say which exception class the real SDK raised in lab step 9 (the documented one is `anthropic.APIStatusError`, a subclass of `anthropic.APIError`), and why `except Exception` is a demo-only choice |
| Q7 | Number of calls | One counting call per `count_request`, one per turn in `growth_report`, one count and one send in `send_if_fits` (checks 1b, 3d, 4c) |
| Q8 | No side effects | `growth_report` sends nothing and does not change the caller's `turns` list (check 3e) |
| Q9 | Cost arithmetic | `estimate_cost` prices input and output separately, takes prices as arguments, and hard-codes no price (check 5) |
| Q10 | Readability | Counting, deciding, sending and reporting are separate functions. Each fits on one screen. The script-mode output can be read without opening the code |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the client created inside a function other than the script entry point? Then the functions cannot be tested without the network and a key.
- Is the fit rule written in more than one place? Then a change to the margin will reach one copy and miss another.
- Does the caller get a plain `True` or `False`? Then it cannot tell "this will be rejected" from "this may be cut short", and those need different actions.
- Is the window size written as a number inside a function (`200_000`) and not looked up from `WINDOWS`? Then a change of model silently uses the wrong limit.
- Does anything in your file assume the count is exact? The docs call it an estimate. Look for a check with no margin, and for a send with no handling of a rejected request.
- Does script mode reassign `WINDOWS` to a new dictionary? Then other code may still be reading the old one.
- Are the window sizes copied by hand? That is fine here. Note it as a known limit: the Models API reports the limits per model, so a real system can read them.

### Code

- `messages[-1:]` or a single message passed to the count. That counts only the newest message.
- The assistant reply of turn N included in the request for turn N. The row then describes the next turn, and every number is shifted.
- `history.append(...)` on a list that was passed in by the caller. The caller's data then changes behind its back.
- `input_tokens >= window` used for `too_big`. An input exactly equal to the window is not over it.
- The margin applied to `max_tokens` as well, or to the window. The exercise defines `needed` exactly. Use that formula.
- `round(...)` or `math.ceil(...)` where the formula says `int(...)`. The results differ by one near a boundary.
- A chain of `if` statements for the stop reasons with no final `else`. An unexpected stop reason then falls through and looks like success.
- A status chosen by looking at `output_tokens == max_tokens`. That is a clue for a person reading a log. The code must use `stop_reason`.
- `except Exception` around the whole function. A bug in your own code is then reported as an API error.
- `estimate_cost` dividing by 1,000 or by 1,000,000 twice. Test it with the lesson's own figure: 10,000 input tokens at $2 per MTok is $0.02.

### Security

- The API key in a file, a print, a log line or an error message. Only the variable's name may appear.
- The missing-key message built from the value of the variable. Build it from the name only.
- The `error` string of an `api_error`. It holds text that came back from the API. In the lab you confirmed that the 400 error text does not contain your key. Did you check that, or assume it?
- Prompts and transcripts printed or logged in full. Here the data is synthetic. In a real support chat, the messages hold customer text, and a log of every counted request would be a copy of all of it. A budget report needs numbers, not message text.
- Real customer conversations pasted in to "test with realistic data". Use `TRANSCRIPT` or text you invented.
- A `.env` file or shell history holding the key inside a folder that is tracked by Git (topic 1.6).

### Performance (cost and speed)

- More than one counting call per turn. Counting is free, but it is a network call, it adds delay, and it has its own rate limit (5,000 requests per minute on the Start tier).
- A count taken, then the same request counted again inside `send_if_fits` by a second helper.
- A counting call before every request even when the prompt is short, fixed and far below the window. One measurement during development is enough for that case. Say where your design would skip the count.
- A stored count reused after the model ID changed. The same text gives roughly 30 percent more tokens on the newer tokenizer, so the stored number is wrong.
- `max_tokens` set much larger than the answers need. All of it is reserved in `needed`, so the conversation hits `may_truncate` earlier than it has to.
- A design that treats a large window as free space. A longer context costs more on every turn, because the whole history is re-sent, and accuracy and recall get worse as the token count grows (context rot).
- A report that lists only the window use and never the cost. The input of each turn is billed again on the next turn.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.

---
---

# Part 2 rubric (added 2026-11, deepening) — grade your `context_tools.py`

Use this on the Part 2 exercise. Same rule as above: for each item, point at a line of code or a line of output. Grade before you read `solution.md` Part C.

## 5. Must-have items for Part 2

| # | Item | How to prove it |
|---|---|---|
| M13 | `check_part2.py` runs to the end and all 41 lines start with `PASS` | Run it |
| M14 | Trimming works on whole turns. A tool call and its result are kept or dropped together, the result never starts with a tool result, the newest turn is never dropped, and the input list is not changed | Checks 1b, 2a to 2e |
| M15 | The growth total uses `t x N x (N + 1) / 2` (or an equivalent loop result) and the cached version prices earlier turns at the read multiplier and the new turn at the write multiplier | Checks 3a to 3e |
| M16 | `image_tokens` uses the 28-pixel patch formula with two different caps. `pdf_verdict` tests the page limit first, with the limit depending on the window, then the floor, then the ceiling | Checks 4a to 4h, 5a to 5f |
| M17 | `itpm_counted` leaves out cache reads, and `window_use` includes all three input fields | Checks 6a to 6c |
| M18 | `TokenBucket` takes the time as an argument, never reads the clock, refills up to the capacity only, and refuses without taking tokens | Checks 7a, 7b; search your file for `import time` |
| M19 | `should_compact` counts input, cache fields and output. `swap_in_compaction` and `validate_compaction` follow the stated rules and never change their input | Checks 8a to 8c, 9a to 9g |
| M20 | You answered the three questions in your notes, and the answers are specific (numbers of calls, what the caller does next, what extra information a check would need) | Your notes |

## 6. Quality items for Part 2

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 8.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | One rule, one place | `window_use` is built from `itpm_counted`, and `should_compact` calls `window_use`. The turn-boundary rule lives in `split_turns` only |
| Q12 | Testable design | The counter and the clock are passed in. No function needs the network, a key, or a sleep |
| Q13 | Honest labelling | Comments say which numbers are documented (patch size, caps, per-page figures, multipliers, page limits) and which are the team's arithmetic or a shortcut (quadratic total, the `min` cap, the PDF ceiling, the stand-in compaction shape) |
| Q14 | Small, readable functions | Each function does one thing and fits on a few lines. Names say what they return |

**Reading your score:** all must-haves and 6 to 8 is strong. 3 to 5: fix the zeros and re-run. 2 or below: redo lesson sections 3.12 to 3.17 and try again.

## 7. Gaps to look for in Part 2

### Architecture

- Is the turn rule written in more than one place? Then a change to how turns are found reaches one copy and misses another.
- Is the counting function hard-wired to the real API inside the trimmer? Then it cannot be tested offline and cannot be swapped for an estimate.
- Does your design treat the stand-in compaction dictionary as the real block? The real block (summary text plus a signature) and its place in `messages` are on the compaction-on-demand page. Real code must use those, and keep the beta header in a constant. The two kinds of compaction use different beta headers (`compact-2026-09-04` for on-demand, `compact-2026-01-12` for threshold), and beta headers can change.
- Does a caller have a way to know that the trimmed result is still over budget? A trimmer that hides this lets an oversized request through.
- Does anything assume trimming is lossless? It is not: dropped turns are gone. Is there a place where a design decision (summarise, compact, clear tool results) would replace plain dropping?

### Code

- Turn detection by `role` alone. A tool result is also a user message, so a tool result would start a turn and be cut from its call. The check is `role == "user"` and a string content.
- `del messages[...]` or `messages.pop(...)` on the caller's list. The caller's data changes behind its back.
- `>` where the spec says `>=` (`should_compact`), or the reverse for the bucket. Test the boundary.
- `cumulative_input` written as a loop that is correct, but a closed form was asked for. Not wrong, but check it matches at 0 turns.
- A float result from `cumulative_input` (using `/` instead of `//`). Compare with `27500`, not `27500.0`.
- `image_tokens` using `round` or integer division instead of `math.ceil`. A 200 x 200 image is 64 tokens with `ceil` and 49 with `//`.
- `pdf_verdict` testing `low > window` before the page limit. A 101-page file on a 200k window then gets the wrong reason.
- `itpm_counted` that adds `cache_read_input_tokens`. That is the rate-limit mistake the debug task plants.
- A bucket that forgets to update `last` after a refusal, or that lets tokens go above the capacity.

### Security

- Logging message text while trimming ("dropped: ..."). In a real agent, dropped turns hold user and tool data. Log counts and turn numbers, not content.
- A compaction summary is built from the conversation, including tool results. Anything an attacker planted in a tool result can end up inside the summary, and the summary is then trusted as context. A summary is not a sanitiser. (Team reasoning; topic 10.1 covers injection.)
- Printing a whole summary into a shared log. It is a condensed copy of the conversation.
- Real customer messages used as test data. Use invented text, as the checks do.
- A key or a header value printed while measuring rate limits. Headers carry limits, not secrets, but build the habit of printing named fields only.

### Performance

- One counting call per dropped turn inside `trim_to_budget`. Each is a network call with its own requests-per-minute limit. Did you note a cheaper plan (count turns once, subtract, confirm once)?
- Trimming on every request even when the history is far below the budget. Test the cheap condition first where you can.
- Dropping turns that were cached. A trim changes the start of the prompt, so a cached prefix no longer matches and the next request pays a cache write again (our reasoning from how a cached prefix works; check the prompt caching page). Did you consider when to trim in bigger steps, less often, instead of one turn at a time?
- Using compaction too late. The summarising request must itself fit the window and is a billed call. The page says to compact before you outgrow the window.
- Budgeting a PDF by the ceiling only, or by the floor only. The floor is optimistic, the ceiling is pessimistic. Say which one your service uses for a refusal and which for a warning.
- Treating the rate limit as the window. A request can fit the window and still be refused by ITPM, and a short prompt can still be refused by RPM.

## 8. After grading Part 2

1. Fix the must-have gaps and run `check_part2.py` again.
2. Pick your worst quality item and fix it.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` Part C and compare decisions, not wording.
