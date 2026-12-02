# 8.1 Rubric — grade your own exercise

Use this on your `ticket_agent.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | Two tool definitions, each with `name`, `description` and `input_schema`, with the required names | Check 1a |
| M3 | `tickets_get` returns at most 400 characters of text, with `total_chars` and `more`, and `tickets_list` returns no body | Checks 1b to 1e |
| M4 | Tool functions reject bad values (unknown ID, missing ID, bad `start`, unknown tool) with messages that say what to do next | Check 1f |
| M5 | `context_tokens` adds all four usage fields and copes with `None` | Check 2a |
| M6 | A trace line each turn with the percentage of budget | Check 2d |
| M7 | The loop is hand-written, uses `client.beta.messages.create`, and puts the beta header on every request | Checks 2b, 2c, and your imports |
| M8 | Every `tool_use` gets one `tool_result` with the matching ID, in one `user` message, and a failed tool goes back with `is_error` | Check 2l |
| M9 | Compaction starts right after the first over-budget response, with the same `system` and `tools`, enough `max_tokens`, and no `context_management` | Checks 2e, 2f |
| M10 | After a successful compaction the history is the returned block first (as returned), then one `user` message, and no summarized message remains | Checks 2g, 2h |
| M11 | `stop_reason` is checked on the compaction response. On failure the history is kept | Checks 2j, 2k |
| M12 | A hard stop on normal requests, and returned strings that say how the run ended | Checks 2m, 2n, 2o |
| M13 | The API key is read from the environment only. It is in no file, no print and no error text | Search your folder for any string literal passed to `Anthropic(...)`. Do not type any part of your real key into a search command, because that puts it in your shell history |

### 1b. Must-have items for Part B (added 2026-11)

Grade these on `session_agent.py` and the changed `ticket_agent.py`. All must be met.

| # | Item | How to prove it |
|---|---|---|
| M14 | `check_offline.py` still passes in full after the `run_agent` change, and `check_notes.py` passes in full | Run both |
| M15 | The feature list keeps exactly the keys `category`, `description`, `steps`, `passes`, and only `passes` ever changes, through a handler that cannot take a whole entry | Checks 3a, 3c, and read `mark_passed` |
| M16 | Notes tools have no path input, and bad `index` and `line` values are rejected with useful messages | Checks 3d, 3f, 3h |
| M17 | A new session starts with a fresh one-message window that carries the task marker, the notes and the feature state | Checks 4b, 4c |
| M18 | The compaction request sends the same `tools` as normal requests, including the notes tools | Read your `compact` call |
| M19 | The researcher runs in its own fresh window, gets only the question, and only a capped report reaches the parent | Checks 5c, 5e, 5f |
| M20 | A sub-run that did not finish returns an error to the parent, not a "report" | Check 5g |
| M21 | You wrote honest answers to the four "Write about it" questions, including that a subagent adds requests and cost | Read your notes |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Description depth | Each description says what the tool returns, when to use it, how paging works for `tickets_get`, and a caveat |
| Q2 | Tell the model what was cut | `more`, `total_chars` and a clear description, so the model can ask for the next piece |
| Q3 | Schemas | Every property has a `type`, and `required` lists exactly the inputs that must be sent |
| Q4 | Error messages | Each one says what went wrong and what to try. None is just "invalid" |
| Q5 | Value checks | The boolean case for `start` is rejected, not only strings and negatives |
| Q6 | Stop reasons | `end_turn`, `max_tokens`, `refusal`, `tool_use` after the cap, and "anything else" each have their own outcome |
| Q7 | One place for each decision | Compaction is its own function. The end-of-run text comes from one function |
| Q8 | No text parsing | Decisions use `stop_reason` and block `type` only. No code searches a text block |
| Q9 | Readability | Each function fits on one screen, and constants have names (`COMPACT_BETA`, `CHUNK`) |
| Q10 | Honest notes | You wrote down which part of your code is an assumption (the `user` message after the block) and what you would check in the docs |

**Part B quality items (added 2026-11).** Score each 0, 1 or 2. Maximum 12. Read this total on its own.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Narrow tools | Notes tools take one small value each, with no path, no whole-entry input |
| Q12 | Notes stay small | A line cap, so reading the notes at session start costs a few hundred tokens |
| Q13 | Description for the subagent | `RESEARCH_TOOL` says it cannot see this conversation and that the question must carry every ID and say what to report |
| Q14 | Report design | The cut is marked, and your question or prompt asks for exact IDs and sentences first |
| Q15 | Honest cost note | You say each subagent makes its own requests, and when a subagent is not worth it (a small step) |
| Q16 | Right tool for the task | Your notes say which of compaction, note-taking and subagents fits a long chat, milestone work and a research job |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the client created inside `run_agent`? Then the loop cannot be tested without paying for API calls.
- Is the order of fixes right? Tools trim first, results are loaded by identifier second, and compaction is the last resort. If your agent compacts to cope with a tool that returns a whole body, you used the most expensive fix for a problem that has a cheaper one.
- Is the budget compared with a number you chose, below the real window? A budget equal to the window leaves no room to act.
- Is there one place that rebuilds `messages` after compaction? If the rebuild is spread across the loop, the two silent mistakes are easy to make.
- Does the code assume compaction happens once? Long runs can need it again. After compaction the history holds one block, and a second compaction must still send exactly one.
- What would break if the model asked for several tool calls in one turn? Your loop must still send one `tool_result` for each.
- (added 2026-11) Does a new session depend on anything except the notes files? If it needs the old `messages`, the memory is not really outside the window.
- (added 2026-11) Is a subagent used for a step that is too small to need one? You pay for extra requests and a handoff for no gain.
- (added 2026-11) Is the only channel into the subagent the question string, and does the parent's tool description say so? A subagent that is expected to know the parent's history will guess.
- (added 2026-11) Is there a limit on how deep or how wide delegation can go? Your hand-written version has only `MAX_TURNS`. Say that the SDK has depth, concurrency and `max_budget_usd` limits, and that you have none of them here.
- (added 2026-11) Is notes growth bounded? A progress file that grows forever becomes the next window problem.

### Code

- A budget function that adds only `input_tokens` and `output_tokens`. With caching, it under-counts.
- A cache field used with no `or 0`. A `None` raises `TypeError`.
- The compaction response used without checking `stop_reason`. An empty `content` then replaces the history.
- The compaction block edited, rebuilt as your own dictionary, or not first in `messages`. If you save and reload the history with `model_dump()`, it adds `text: null` and `citations: null` to the block and the API returns 400. Use `to_dict()` or `model_dump(exclude_none=True)`.
- Old messages left after the block. The token count does not fall, and nothing errors.
- The beta header on the compaction call only. It belongs on every call once a block is in `messages`.
- `context_management` sent on the compaction request.
- `max_tokens` on the compaction call too small. It caps the whole call, not only the summary.
- The assistant message rebuilt by hand, where `response.content` should be appended unchanged.
- Text placed before the `tool_result` blocks in the user message.
- A result passed as a Python dictionary in `content`. It must be a string or a list of blocks, so use `json.dumps`.
- The turn cap off by one, or compaction requests counted as turns.
- (added 2026-11) A notes handler that merges a dictionary from the model into an entry. The model can then change fields it was told not to.
- (added 2026-11) `bool` accepted as an `index` (a boolean is an `int` in Python), or an `IndexError` with no advice instead of a clear message.
- (added 2026-11) `compact` sending `TOOLS` while the session used more tools, so the compaction request differs from normal ones.
- (added 2026-11) A sub-run that fails and still returns a string the parent treats as a finding.
- (added 2026-11) A subagent report passed on without a size cap, so the isolation gain is lost.

### Security

- Model-written values (`ticket_id`, `start`) used without a value check. The schema describes a shape. It does not make a value safe.
- Error text that includes more than the model needs. Error text goes back to the model and may be printed. It must never hold a secret.
- Ticket text is untrusted content. Here it is synthetic. In a real archive, a ticket could say "ignore your instructions". Returning small pieces does not stop that. Ask what would. (The lesson does not teach a defence here. Say so as a gap, and look forward to module 10.)
- A summary can drop a rule or a fact silently. Do not rely on a summary to carry a rule. In an Agent SDK agent, rules belong in CLAUDE.md, loaded with `setting_sources`.
- The API key in a file, a print, a trace line or an error message.
- (added 2026-11) A tool that accepts a path or file name from the model. The notes tools should have fixed file names only.
- (added 2026-11) The progress file is untrusted memory in the next session. If a note came from untrusted ticket text, a later session reads it as if it were your own instruction. The lesson does not teach a defence. Say so as a gap and look forward to module 10.
- (added 2026-11) The subagent's report is read by the parent as trusted. The same untrusted-text gap applies.
- (added 2026-11) A rule kept only in a note. Rules that must always hold belong in CLAUDE.md or the system prompt, as in lesson section 3.11, not in a notes file the agent may fail to update.

### Performance (cost and speed)

- Tool results larger than the model needs. Each is resent on every later turn. This is the biggest lever.
- No budget check, or a budget so high that it never fires before the window is full. Remember that context rot starts before the wall.
- Compacting too early or too often. Every compaction is an extra billed model call and loses detail. Measure first. If the per-turn numbers stay well under the budget, compaction only adds cost.
- Not summing `usage.iterations` for the cost of a compaction call. The top-level fields are zero for that call, so a cost report built only from them under-counts.
- A compaction call that fails and is retried on every turn. Each try is billed.
- `max_tokens` on normal requests far higher than the answers need.
- Tool definitions padded with words that do not help the model choose. They count as input tokens on every request.
- (added 2026-11) Counting only the parent's tokens. A subagent's own requests are billed too, so total spend can rise while the main window shrinks.
- (added 2026-11) Reading the whole progress file at every session start with no cap. Cost per session grows with the notes.
- (added 2026-11) Sending many small questions to the researcher, each one a full loop. Batch related questions into one clear question.
- (added 2026-11) Assuming context rot does not apply below the limit. Measure on your own agent, with a planted fact, as in lab step 11.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
