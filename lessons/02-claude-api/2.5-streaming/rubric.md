# 2.5 Rubric — grade your own exercise

Use this on your `release_check.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | The model is called with `client.messages.stream(...)` in a `with` statement, never with `create` | Read your loop |
| M3 | Text reaches the user piece by piece while the stream is open, each piece once | Check 2a (two lines), and your own eyes in check 3 |
| M4 | A `[calling NAME...]` line is written when the `tool_use` block starts, before the stream ends | Check 2a |
| M5 | A `[NAME done]` or `[NAME failed]` line follows every tool call | Checks 2a, 2b |
| M6 | The complete response comes from `get_final_message()`, called where the whole stream has been read | Read your loop; no "stream was closed" error in the checks |
| M7 | Tools are run by your code after the stream, and every `tool_use` gets one `tool_result` in one user message | Checks 2a, 2b |
| M8 | The assistant message is the final message's `content`, unchanged | Check 2a (last line); read the `append` |
| M9 | Unknown event types and `ping` do not crash the loop | Check 2a runs with extra events |
| M10 | A mid-stream `overloaded_error` is reported, keeps the partial text, and makes no further request | Check 2e |
| M11 | A hard stop on the number of requests, reported to the user and in `outcome` | Check 2c |
| M12 | The API key is read from the environment only. It is in no file, nothing sent to `out`, and no error text | Search your folder for the text `ANTHROPIC_API_KEY` and for any string literal passed to `Anthropic(...)`. Do not type any part of your real key into a search command, because that puts it in your shell history |
| M13 | The first real run in check 3 says checkout is ready and search is not | The streamed answer of that run |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | One output path | Everything the user sees goes through `out`. No `print` inside `run_agent` or the functions it calls |
| Q2 | Flushing | The default `out` uses `end=""` and `flush=True` |
| Q3 | No partial JSON on screen | No `partial_json` fragment and no tool input is ever sent to `out` |
| Q4 | Event handling | You name the event types you handle and ignore the rest. No `else` that assumes a type, and no `else: raise` |
| Q5 | Error decision | The mid-stream handler decides from the error's `type`. No status code is read. Other types are re-raised (check 2f) |
| Q6 | Partial text kept | The text of an interrupted or cut-off turn is returned in `answer` (checks 2d, 2e) |
| Q7 | Every ending is visible | `cut_off`, `refused`, `stopped` and `interrupted` each write a bracketed line. Only `done` is silent |
| Q8 | No text parsing | Decisions use `stop_reason`, block `type` and event `type` only |
| Q9 | Tools | Descriptions of at least 3 to 4 sentences, hand-written schemas with `required`, value checks, and error messages that say what to try next |
| Q10 | Readability | The dispatcher, the event handling, the tool round and the "how did it end" logic are easy to tell apart, and each fits on one screen |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the client created inside `run_agent`? Then the loop cannot be tested without paying for API calls.
- Is output hard-wired to `print`? Then progress cannot be tested, and a different interface means rewriting the loop.
- Do you keep two copies of the truth: your own collected text or tool calls, and the final message? Which one is appended to `messages`, and which one are the tools run from? It should be the final message for both.
- Can the caller tell a finished answer from a stopped, cut-off or interrupted run without reading the text? If `outcome` is missing or always `"done"`, it cannot.
- Is the mid-stream error handling in one place, around the stream, or scattered through the loop?
- Does the code assume the text block always comes before the tool block, or that there is exactly one tool call per turn? The model decides both.

### Code

- Both the raw `text_delta` and the helper's `text` event are handled, so every piece is shown twice.
- `event.content_block.input` read at `content_block_start`. It is an empty placeholder there.
- `json.loads` called on a single `partial_json` fragment.
- One string used to accumulate the input of every tool call, with no key by `event.index`.
- A field such as `event.delta` or `event.content_block` read before `event.type` has been checked.
- `get_final_message()` called after the `with` block when the loop inside it could have ended early.
- The assistant message built from the printed text.
- `stream.text_stream` used for the loop. It gives text only, so a tool call can never be announced.
- The `try` for the mid-stream error wrapped around the tool calls as well, so that a tool exception is reported as a stream interruption.
- `pieces` (or your name for it) never reset, so `answer` holds the text of every turn.
- The cap is off by one: a run makes `MAX_TURNS + 1` requests (check 2c shows this).

### Security

- Tool input or `partial_json` fragments written to the screen. Tool inputs are model-written and can carry data the person at the terminal should not see.
- The text of a mid-stream error printed in full with no thought for what it could contain. Here you print `api_message` only. Check that nothing else from the exception reaches `out`.
- Model-supplied `service` values used without a check that the service is known.
- The API key in a file, in a status line or in an error message.
- Streamed text is shown before your code has seen the whole answer. Anything you would want to check or filter before a user sees it cannot be checked after it is on screen. State this as a limit of the design, even though this exercise does not filter anything.
- No cap on requests, so a confused model can keep calling tools while the user watches.

### Performance (cost and speed)

- A missing `flush`, so the output arrives in lumps and the stream gives no benefit to the user.
- Text printed only after `get_final_message()`. The user waits as long as with a non-streamed call, and you carry the extra failure modes of a stream for nothing.
- A further request made after an interruption with no limit on how many times. The SDK does not retry after a stream has started, so any retry is yours, and an unbounded one is an unbounded cost.
- No turn cap, or a cap so high that it does not limit cost in practice.
- `max_tokens` far higher than a short answer needs, or so low that tool calls are cut off.
- No timeout around the stream. A stalled stream holds the program for as long as the connection stays open. Note it as a gap. The lab showed the async form.
- Tool results larger than the task needs. They are resent on every later turn, streamed or not.

---

## 4. Part B — the relay, the clock and the recovery rules (added 2026-11, deepening)

Use this on your `relay.py` from `exercise.md` Part B. The same rule applies: for each item, point at the line of code or output that proves it.

### Part B must-have items

| # | Item | How to prove it |
|---|---|---|
| MB1 | `check_relay.py` runs to the end and all 32 lines start with `PASS` | Run it |
| MB2 | Every SSE message is built by `sse()`, with a blank line at the end and the data on one line | Checks 4a to 4c |
| MB3 | The relay maps events to your own set, sends the tool name only, and ignores unknown types and `ping` | Checks 5a, 5b |
| MB4 | Exactly one terminal event: `done`, or `error` for a refusal or an overload. Never both | Checks 5d, 5e, 5f |
| MB5 | Cancellation is logged, the stream is closed, and `CancelledError` is re-raised | Checks 5i to 5k |
| MB6 | An error of another type is not swallowed | Check 5h |
| MB7 | `measure_turn` reads the clock exactly as R9 says, and handles a turn with no text | Checks 6a to 6c |
| MB8 | `summarize` uses nearest-rank p95 with integer maths and rejects an empty list | Checks 7a to 7c |
| MB9 | `can_start_early` accepts only read-only tools with input that parses to an object | Check 8 |
| MB10 | `recovery_action` never recovers after a refusal, and never continues from a `tool_use` or `thinking` block | Check 9 |

### Part B quality items

Score each 0, 1 or 2. Maximum 12.

| # | Item | What "fully" looks like |
|---|---|---|
| QB1 | Cleanup in one place | `finally` appends `"closed"`. The `CancelledError` branch only logs and re-raises |
| QB2 | Narrow `except` clauses | `except anthropic.APIStatusError` with a check of `exc.type`, and `except asyncio.CancelledError`. No bare `except`, no `except BaseException` that returns |
| QB3 | No hidden state | `relay` keeps its stop reason in a local variable. No module-level state except the `READ_ONLY_TOOLS` set |
| QB4 | Terminal logic is simple | One `if` decides between `done` and the refusal `error`. A reader sees the rule at once |
| QB5 | Maths is explicit | p95 uses the stated rank formula, not `statistics.quantiles` or an unexplained index |
| QB6 | Names and size | The six functions are easy to tell apart, each short, each with one job |

### Part B gaps to look for

**Architecture**

- Does the relay depend on the real SDK object, or only on "an async context manager that yields events"? The second is what makes it testable and lets you swap the transport.
- Is the terminal event decided in one place? If `done` is sent in three branches, one will be forgotten.
- Does the browser have a clear end signal? A stream that only stops makes `EventSource` reconnect and run the request again.
- Did you choose SSE for one-way output, and can you say when you would need WebSocket (a Stop button, messages during a run)?
- Is slow work (database writes, UI updates) kept outside the read loop, with a bound on any queue?

**Code**

- `except asyncio.CancelledError` with no `raise`, or a broad `except BaseException` that returns.
- `except Exception` used in the hope that it catches cancellation. It does not, because `CancelledError` subclasses `BaseException`.
- `json.dumps` missing, so a newline in the text breaks the data line.
- The clock read once per event in a different pattern, such as inside a helper, so the count in 6b is wrong.
- p95 computed with float maths (`0.95 * n`) and an off-by-one rank.
- `can_start_early` returning a truthy value rather than a `bool`, or accepting a JSON list or string as input.
- `recovery_action` continuing from text after a refusal, or after an open `tool_use` block.
- `coalesce` using `<=` and so joining pieces exactly one window apart.

**Security**

- Tool input, or `partial_json`, forwarded to the browser. The browser is outside your trust boundary.
- The API key anywhere near the browser, in a status line, or in an error event. Send `type` only, not the full error text.
- A write tool started at `content_block_stop`. A `max_tokens` cut-off or a refusal can still end the turn, and the side effect would already have happened.
- Running a tool on input that did not parse.
- Recovery after a refusal.
- Model-written progress text shown without a thought for what it may contain. It is a summary for a watching person, not a trusted string.

**Performance**

- No keep-alive comment while a tool runs, so an idle proxy may close the connection. FastAPI's `EventSourceResponse` sends one every 15 s when idle (per its page), and `sse-starlette` defaults to 15 s.
- No `X-Accel-Buffering: no` behind Nginx, so events arrive in lumps (the `sse-starlette` README says about 16 KB).
- One SSE message per tiny text piece when the UI cannot keep up. Coalescing 20 to 50 ms of text cuts the event count.
- An unbounded queue between the stream reader and a slow consumer. Memory grows, and the slowness is not passed back to the reader.
- Starting a read-only tool late. The saving of an early start is the tool time, up to the length of the rest of the turn.
- Claiming that cancelling saves money. Billing for a cancelled stream is undocumented in the pages read, so measure it.
- A recovery loop with no limit. The SDK does not retry after a stream has started, so any retry is yours.

---

## 5. After grading

1. Fix every must-have gap and re-run `check_offline.py` (and `check_relay.py` for Part B).
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
