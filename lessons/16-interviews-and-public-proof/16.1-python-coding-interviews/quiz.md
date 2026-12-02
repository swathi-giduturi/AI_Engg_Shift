# 16.1 Quiz — Python coding interviews for agent roles

Questions 1 to 10 are the original set, from easy to hard. Questions 11 to 22 were added 2026-11 (deepening). Answer in writing before you look at the answers at the end. No code needs to be run.

---

**Q1 (easy).** Which `stop_reason` value means the model is asking your code to run a tool, and what does the loop do for every other value?

**Q2 (easy).** In a `tool_result` block, which value goes in `tool_use_id`: the tool's name or the `id` of the `tool_use` block? And what role does the message that holds the results have?

**Q3 (easy).** What is a "fake client", and give two reasons it is useful for interview practice.

**Q4.** A tool raises an exception. What should the loop send back to the model, and what happens on the next request if it sends nothing?

**Q5.** One reply holds three `tool_use` blocks. Write the rule for the next user message in one sentence. Which kind of tools are usually safe to run together, and which might be better run in order?

**Q6.** You write `async with asyncio.timeout(2): await tool()` and put `except TimeoutError:` on the line inside the `async with` block. Will it catch the timeout? Explain.

**Q7.** Name which of these errors a retry wrapper should retry and which not: a 429, a 400, a 503, a `TimeoutError`. Then give the three-attempt wait pattern for a base delay of 0.5 seconds with doubling, and say why the sleep function should be a parameter.

**Q8.** Why does `except Exception` not catch `asyncio.CancelledError`, and why is that a good thing for a tool runner? What can go wrong if you write `except BaseException` and do not re-raise?

**Q9 (hard).** Compare plain `asyncio.gather(...)`, `gather(..., return_exceptions=True)` and `asyncio.TaskGroup` for running the three tool calls from Q5. Which would you choose, and what does each do when one call fails?

**Q10 (hard).** You are given this loop in an interview and have five minutes. Name the faults and give the order you would fix them in, with a reason.

```python
def run(client, tool_defs, task):
    messages = [{"role": "user", "content": task}]
    while True:
        r = client.messages.create(model=M, max_tokens=1024, tools=tool_defs, messages=messages)
        if r.stop_reason == "end_turn":
            return r.content[0].text
        b = next(x for x in r.content if x.type == "tool_use")
        out = run_tool(b.name, b.input)
        messages.append({"role": "user", "content": [
            {"type": "text", "text": "Result:"},
            {"type": "tool_result", "tool_use_id": b.id, "content": str(out)}]})
```

Also say which of the faults a scripted fake client would hide, and how you would still catch them.

---

## Added 2026-11 (deepening): questions 11 to 22

Answers are in the section after the first answers. Answer in writing first. Questions 19 to 22 were added 2026-11-27.

**Q11 (easy).** A 429 arrives with a `retry-after: 3` header. A second 429 arrives with no header and error code `enforced_spend_limit_reached`. What should a retry wrapper do in each case?

**Q12 (easy).** What is an idempotency key for, and what must be true of the service you call for it to work?

**Q13.** In a worker pool, why is `queue.task_done()` put in a `finally`? What happens to the program if it is not, and one item raises?

**Q14.** Your retry code computes `delay = base * 2 ** (attempt - 1)`. Name two things it lacks that the lesson says a production wait needs, and write the full-jitter line.

**Q15.** A token bucket has capacity 2 and refills at 1 token per second. Starting full, you make three calls at once, then one call one second later. Which calls succeed? And how does a token bucket differ from a semaphore?

**Q16.** A stream delivers `{"location": "San Fra` and then the connection drops. At which event do you parse `partial_json`? How do you know the stream failed, and what do you do with the half-built `tool_use`?

**Q17 (hard).** A write tool times out. Your network layer retries the same call, and then the model, seeing an error, issues the write again as a new `tool_use`. Compare an idempotency key built from the `tool_use` `id` with one built from the arguments. Which executions does each stop, and what is the cost of each?

**Q18 (hard).** You must trim a long history. You drop the oldest assistant message that holds a `tool_use` but keep the user message holding its `tool_result`. What happens on the next request, and what rule should your trimmer follow? Also: why does `rest[-0:]` break a trimmer that is asked to keep zero turns?

**Q19.** (Added 2026-11-27.) You call `claude-sonnet-5-5` with tools and want the model to always call a tool. Which `tool_choice` value do you use, and why not the obvious one? Name the four `tool_choice` values with a one-line meaning each. What does `disable_parallel_tool_use` do when it sits inside `tool_choice={"type": "any", ...}`?

**Q20.** (Added 2026-11-27.) You run `done, pending = await asyncio.wait(tasks, timeout=2, return_when=asyncio.FIRST_COMPLETED)`. What does `wait` return, what happens to the tasks in `pending`, and what code do you write after it? Then say how `as_completed(tasks, timeout=1)` behaves when the timeout passes.

**Q21.** (Added 2026-11-27.) A test file creates `CLOCK = FakeClock()` at module level, and a fixture with `scope="module"` returns it. The second test passes alone but fails after the first. Explain why, and how the default scope fixes it. Also: what does `@functools.wraps(fn)` do inside a retry decorator, and what do you see without it?

**Q22 (hard).** (Added 2026-11-27.) What does `json.JSONDecoder().raw_decode(s)` return? Why does Sample 15 call it on `text[start:]`, and how does it turn the result into a position in the original text? Then give a Big-O sentence for: `x in some_list` versus `x in some_set`, and why `collections.deque` suits a sliding window.

---

## Answers

**A1.** `tool_use`. For any other value the loop stops. `end_turn` is the only finished answer. `max_tokens` (cut off), `refusal`, `stop_sequence`, `pause_turn` and `model_context_window_exceeded` are reported to the caller along with the text, and are not treated as final answers. (Lesson 3.4.)

**A2.** The `id` of the `tool_use` block, never the name. The message has the role `user`. There is no `tool` role. (Lesson 3.4.)

**A3.** A small class that looks like the real client from outside. Its `messages.create` returns the next item from a scripted list instead of calling a model. Useful because drills are free and offline, and because they are deterministic (the same run every time). Also, the script lets you plant a failing input, such as two tool calls with one unknown. (Lesson 3.3; team advice.)

**A4.** A `tool_result` for that call with `is_error: true` and an instructive message that says what went wrong and what to try. If the loop sends nothing, the next request fails with a 400 whose text names tool_use ids found without tool_result blocks. (Lessons 3.5 and 8, mistake 1.)

**A5.** Return one `tool_result` per `tool_use` block, all together in the next user message, each matched by `tool_use_id`, all before any text. Independent read-only calls are usually safe together. Tools with side effects, shared state or ordering needs might be better in order. (Lesson 3.6.)

**A6.** No. A timeout is raised as `TimeoutError` where the context manager exits, so it "can only be caught outside of the context manager". The `try` / `except TimeoutError` must wrap the `async with`. (Lesson 3.6.)

**A7.** Retry: 429, 503, `TimeoutError`. Do not retry: 400 (bad input fails the same way every time). Waits for three attempts: 0.5 s after the first failure and 1.0 s after the second, then the third failure is raised (there are only two waits). The sleep is a parameter so that a test can pass a fake sleep that records the wait and returns at once. (Lesson 3.7; the injected sleep is team advice.)

**A8.** `CancelledError` subclasses `BaseException`, not `Exception`. That is good, because a cancellation (for example from a timeout or a task group) must pass through your tool code. If you catch it with `BaseException` and do not propagate it after clean-up, `TaskGroup` and `timeout()` can misbehave. (Lesson 3.6.)

**A9.** Plain `gather`: the first exception goes to the awaiter and the other calls are not cancelled and keep running, so you cannot tell which call failed and the results are lost. `gather(return_exceptions=True)`: every outcome lands in the result list, so you can turn each into a `tool_result`. `TaskGroup`: when one task fails, the others are cancelled and an `ExceptionGroup` is raised, so the model would lose results it needs. Choose `gather(return_exceptions=True)`, because every `tool_use` needs an answer. In the better design, each call also catches its own errors and returns an error result, with `return_exceptions=True` as a safety net. (Lesson 7.)

**A10.** Faults: no iteration cap (`while True`); exits only on `end_turn`, so a `max_tokens` or `refusal` falls through; `next(...)` handles only the first `tool_use` block; no `try` / `except` around `run_tool`, so a failing or unknown tool crashes the loop and `is_error` is never set; `response.content` is never appended as an assistant message; the results message has a text block before the `tool_result`. (The role `user` is correct here.) Order, as team advice: first the shape of the appended messages (append the assistant message with `response.content` unchanged, then one user message with the `tool_result` blocks first), because those break every run. Then answer every block and set `is_error`. Then the exits and the cap. A fake client does not check roles, order or ids, so it would hide the message-shape faults. Catch them by reading `client.messages.last_messages` against the rules, or by reading the code against the rules. (Lesson 5, Sample 6, and the "fixing order" paragraph.)

### Answers to questions 11 to 18 (added 2026-11, deepening)


**A11.** First case: retry, and wait at least 3 seconds ("wait that many seconds before retrying"), so `max(3, jittered backoff)`. Second case: do not retry. The spend-cap 429 never has `retry-after` and keeps failing until access resumes, so retrying (including the SDK's automatic retries) only wastes calls. Look at `error.details.error_code` to tell the two apart. (Lesson 3.9.)

**A12.** It lets a request be repeated safely: the client sends a key, and the service saves the first response under that key and returns the saved response on a repeat, so the side effect happens once. It only works if the downstream service really does this. The key alone does nothing. (Lesson 3.10, modelled on Stripe's mechanism. No idempotency header on the Claude Messages API was found in the sources.)

**A13.** `finally` always runs, so the unfinished count goes down even when the work raises. Without it, one raising item ends the worker task before `task_done()`, the count never reaches zero, and `await queue.join()` waits for ever. (Lesson 3.12; the trap in the official sample is a content team observation.)

**A14.** It lacks jitter and a total-time budget (and does not read `retry-after`). Full jitter: `delay = random.uniform(0, min(cap, base * 2 ** attempt))`, written with the attempt numbering of your loop, then `max(retry_after, delay)` if a hint exists. Without jitter, many clients retry at the same instants. Without a budget, waits can run past what the caller can accept. (Lesson 3.9; the formula is team judgement.)

**A15.** Calls 1 and 2 succeed, call 3 is refused (no token left), and the call one second later succeeds (one token has been earned). A token bucket limits how many calls start per second, with bursts up to the capacity. A semaphore limits how many are in flight at once. A client may need both. (Lesson 3.11.)

**A16.** At `content_block_stop`, after joining all the `partial_json` strings for that block's `index`. The stream failed because it ended without `message_stop`: a dropped connection sends no error event. The half-built `tool_use` is discarded and the request is made again, because tool use blocks cannot be partially recovered. (An `event: error` is the other failure: it surfaces as `APIStatusError`, you check `e.type`, and the SDK does not retry it.) (Lesson 3.13.)

**A17.** The `id` key stops the network retry (same block, same `id`) but not the model re-issue, because a re-issued call is "a new `tool_use` block" with a new `id`, so the write runs twice. The argument key stops both, but it also blocks a deliberate second write with the same arguments. Say which you choose and why, and say the downstream service must honour the key. A turn cap also limits how many times a model can re-issue. (Lesson 3.10, team analysis.)

**A18.** The next request fails with a 400 whose text names tool_use ids found without tool_result blocks immediately after (and the orphaned `tool_result` has nothing to answer). The rule: drop or keep a `tool_use` message together with its `tool_result` message, always whole pairs, and keep the first user message. `rest[-0:]` is the whole list, because `-0` is `0`, so keeping zero turns would keep everything. Guard with `if max_turns > 0`. (Lesson 3.15 and Sample 14.)

### Answers to questions 19 to 22 (added 2026-11-27)

**A19.** Use `auto`. On `claude-sonnet-5-5` (and Opus 5.5 and the other listed models), `any` and `tool` return HTTP 400 `invalid_request_error` with `tool_choice: type "tool" and "any" are not supported for this model.` The docs suggest `auto` plus strict tool use, or structured outputs. The values: `auto` (Claude decides; the default when `tools` are given), `any` (must use one of the tools), `tool` (must use the named tool), `none` (no tools; the default when no `tools` are given). With `any` or `tool`, `disable_parallel_tool_use` "means Claude calls exactly one tool". (The page also shows it with `auto`, but the sentence defining that case was not read, so say only the `any` / `tool` meaning.) (Lesson 3.14.)

**A20.** `wait` returns two sets, `(done, pending)`. With `FIRST_COMPLETED` it returns as soon as any task finishes or is cancelled, or when the 2 s timeout passes. It does not raise `TimeoutError`. It does not cancel the `pending` tasks, so they keep running. After it you cancel them yourself and collect them: `for t in pending: t.cancel()` then `await asyncio.gather(*pending, return_exceptions=True)`. The tasks must be made with `create_task` first, because bare coroutines are not allowed since 3.11. `as_completed` with a timeout raises `TimeoutError` when the time passes before all are done, and the remaining tasks "continue to run", so you cancel those yourself too. (Lesson 3.12, Sample 12; lab Step 13b.)

**A21.** One `FakeClock` object is shared by every test that requests the fixture, because a `module` scope keeps the value until the last test in the module (the docs' session example says the value is "shared for all tests requesting it"). The first test leaves `sleeps == [0.5]` and a moved clock, so the second test sees leftovers: the result depends on test order. The default `function` scope builds a new `FakeClock()` per test, so nothing leaks; keep wide scopes for costly, read-only setup. `@functools.wraps(fn)` copies `__name__`, `__doc__` and some other attributes from `fn` onto the wrapper and adds `__wrapped__`. Without it the decorated function reports the name `wrapper` and loses its docstring (`wrapper None` in Sample 19). The "leak" reading of scope is content team judgement; the scope facts are sourced. (Lesson 3.18 and 3.17; Samples 18 and 19; lab Steps 17 and 18.)

**A22.** A 2-tuple: the Python object and the index in `s` where the document ended. Text after the document is ignored. The docs say `s` should be "a `str` beginning with a JSON document", and the lesson could not verify that `raw_decode` takes a start index, so Sample 15 slices `text[start:]`. The returned index is relative to that slice, so the position in the original text is `start + used`. Cost: `x in list` is O(n); `x in set` is O(1) on average and O(n) in the worst case. A `deque(maxlen=N)` appends and pops at both ends in O(1), where `list.pop(0)` is O(n), and the oldest item is dropped when it is full. (Lesson 3.16 and 3.17; Sample 15; lab Steps 15 and 18a.)

**Scoring.** For questions 1 to 10: 9 to 10 correct: move on to the interview questions. 6 to 8: redo the lab steps for the questions you missed. Below 6: reread lesson sections 3 and 8, then retake the quiz in two days. For questions 11 to 18: 7 to 8 correct means the deepening material is solid. 4 to 6: redo lab Steps 9 to 14. Below 4: reread lesson 3.9 to 3.16 and retake in two days. For questions 19 to 22: 3 to 4 correct is solid. 1 to 2: redo lab Steps 13b, 15, 17 and 18, and reread lesson 3.12, 3.14, 3.16 to 3.18.
