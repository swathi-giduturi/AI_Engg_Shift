# 1.4 Interview questions — async code

Five questions an interviewer may ask for an agent engineering role (plus four senior-level ones, questions 6 to 9, added 2026-11). They support JD line R1 (design and develop agents): an agent spends most of its time waiting for slow calls, and this is how Python waits for several of them at once.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my status board I ..." is stronger than a general statement.

---

## Question 1 — What does async code give you in Python, and what does it not give you?

*The interviewer may follow up with: "So will it speed up my image-resizing function?"*

**A strong answer contains**

- It helps when the time is spent waiting: network calls, disk, other services. Several waits can overlap, so the total is the longest call and not the sum.
- A concrete number from your own work: three 1-second calls took about 1 second in a TaskGroup and 3 seconds one after another.
- The vocabulary used correctly: `async def` makes a coroutine function, calling it runs nothing, `await` runs it and waits, a task is a coroutine that has been scheduled, `asyncio.run` starts the event loop.
- What it does not give: faster calculation. CPU-bound code called directly delays every other task and IO operation for as long as it runs.
- `asyncio.to_thread` moves a blocking function that waits to a thread. It generally does not help CPU-bound work, because of the GIL.
- When not to use it: one slow call, or calls that must happen in order. Then async adds failure modes for no gain.

**A common weak answer**

"Async makes Python faster because it runs things in parallel." This says nothing about waiting against calculating, and it would lead the candidate to wrap a CPU-heavy function in `async def` and expect a speed-up.

---

## Question 2 — You need to make several calls at once. TaskGroup or gather? How do you decide?

**A strong answer contains**

- The decision is about failure, not about speed. Both run things at the same time.
- TaskGroup: the first failure cancels the remaining tasks, all tasks are awaited when the block exits, and the errors arrive together as an exception group. Right when every call must succeed for the result to be useful.
- `gather(return_exceptions=True)`: every call finishes, and failures come back in the result list, in input order. Right when you want whatever succeeded plus a record of what failed.
- Plain `gather` with the default: the first exception goes to the awaiter and the others are not cancelled and keep running. It is easy to leak work this way.
- The consequence of each choice for the calling code: `except*` for a TaskGroup; a check on every item of the list for `gather`.
- An example of each from your own code, such as a release gate and a status board.
- The docs' position, as two separate statements on the asyncio-task page (3.11 and later). (a) "The TaskGroup class provides a more modern alternative to create_task()". (b) "TaskGroup provides stronger safety guarantees than gather ... will, while gather will not, cancel the remaining scheduled tasks". The docs do not call gather or wait_for an "older style"; "older tutorials use wait_for + gather" is the team's own observation, not a docs statement.

**A common weak answer**

"I'd use gather, it's simpler." Or "TaskGroup, because it's the newer one." Both pick a tool without saying what happens when one call fails, which is the only thing that separates them.

---

## Question 3 — How do you put a time limit on concurrent calls, and what exactly happens when it runs out?

**A strong answer contains**

- `async with asyncio.timeout(seconds):` around the work.
- What happens on expiry: it cancels the current task, and the resulting `CancelledError` is turned into `TimeoutError`.
- The placement rule: the `TimeoutError` can only be caught outside the context manager, so the `try` / `except TimeoutError` goes around the `async with`.
- The difference between one limit for the whole group and one limit per call, and when you want each. Timeout context managers can be safely nested, so both can be used together.
- The catch with a TaskGroup: its failures need `except*`, the timeout needs a plain `except`, and one `try` cannot mix them (the language reference says either `except` or `except*`, not both), so the two handlers go on nested `try` statements.
- A caveat: a timeout is not always exact. With `wait_for`, for example, the total wait may be longer than the timeout, because it waits for the cancellation to finish.
- Mention of the older style: `asyncio.wait_for`, which since 3.11 raises the built-in `TimeoutError`.

**A common weak answer**

"I wrap it in a try/except TimeoutError." This does not say what sets the limit or where the handler has to be. The candidate who gives it usually puts the `try` inside the timeout block, where it never runs.

---

## Question 4 — An async service has gone slow. Requests that should overlap seem to run one at a time. How do you investigate?

**A strong answer contains**

- First suspicion: blocking code inside a coroutine, such as `time.sleep`, a blocking library call or a long calculation. It holds on and does not give other tasks a turn.
- The measurable sign: N calls take the sum of their times and not the longest.
- The tool: asyncio's debug mode. Turn it on with `PYTHONASYNCIODEBUG=1`, with `asyncio.run(main(), debug=True)`, or with Python Development Mode. It logs callbacks that take longer than 100 ms, and adds creation tracebacks to warnings.
- Other things to read in the output: `coroutine ... was never awaited` (work that did not happen) and `Task exception was never retrieved` (a failure nobody saw).
- The fixes: use the async version of the call; or move a blocking IO function to `asyncio.to_thread`; CPU-bound work belongs in a process pool, not on the event loop.
- A second cause worth ruling out: the calls really are awaited one after another in a loop, with no tasks at all.
- A third: a semaphore with too small a value is doing exactly what it was told.

**A common weak answer**

"I'd add more workers" or "I'd add more async." Neither looks for the cause. A blocking call stays blocking however many coroutines are placed around it.

---

## Question 5 — You have to call a rate-limited API for 500 items. Sketch the code and name what can go wrong.

**A strong answer contains**

- A cap on calls in flight: `asyncio.Semaphore(n)` used as `async with sem:` around each call. Starting 500 at once is a good way to hit the limit.
- A time limit per call with `asyncio.timeout`, with the handler outside the block. A good answer also says where the limit starts: after the call has its slot, so that waiting in the queue does not count as a timeout.
- A wrapper per call that returns a clear record, success or error, so that one failure does not crash the run or vanish silently.
- `gather(return_exceptions=True)` to collect everything, with results matched to items by position, and a check for exception objects in the list.
- No bare `create_task`: tasks need an owner, or they can be lost and their errors only logged.
- What is deliberately left out and where it belongs: retries with growing waits are a separate concern.
- Limits stated plainly: a semaphore caps how many calls run at once, which is not the same as a cap on calls per second; and a semaphore is not thread-safe.
- A note on testing: an `async def` test with `pytest-asyncio`, using a fake slow call and small delays.

**A common weak answer**

"I'd put them all in `asyncio.gather` and await it." This starts 500 calls at once, has no time limit, and with the default setting the first failure throws away the results while the other 499 calls carry on.

---

# Senior-level questions (added 2026-11, deepening)

Questions 6 to 9 go further. They are the kind a senior interviewer asks once the basics are covered. Same method: answer aloud first, then compare.

---

## Question 6 — Walk me through exactly what happens when an asyncio task is cancelled, and how you write code that cooperates with it.

*The interviewer may follow up with: "What if the cleanup itself needs to await something?" or "When would you use `shield`?"*

**A strong answer contains**

- `Task.cancel()` is a request, not a kill. It returns `False` if the task is already done and `True` otherwise. The task gets `CancelledError` raised at the `await` where it is waiting.
- `CancelledError` directly subclasses `BaseException`, so `except Exception` does not catch it. A catch-all `except BaseException` or bare `except:` would.
- The cleanup rule from the docs: use `try/finally`; if you do catch `CancelledError`, propagate it when cleanup is done.
- Why it matters: `asyncio.timeout()` and `TaskGroup` are built on cancellation, and the docs warn they "might misbehave" if a coroutine swallows it. Give the symptom: a limit that does not stop the work.
- What a failing TaskGroup does: the first non-cancel failure cancels the siblings, interrupts the body of the `async with`, waits for all, then raises an `ExceptionGroup`. Cancellation from outside is not lost.
- `shield()` protects an inner task from the caller's cancellation, but the caller still gets `CancelledError`. The docs call ignoring cancellation "not recommended". Keep a reference to the shielded task.
- Honest limits: `uncancel()` exists (3.11) but is "not expected to be used by end-user code", and `TaskGroup.cancel()` is 3.15 only. Say that you stay on "re-raise".
- Mention the `asyncio.timeout` and `wait_for` difference: `wait_for` waits for the cancellation to finish, so the total wait can exceed the limit.

**A common weak answer**

"Cancel just stops the task." This misses that it is delivered as an exception, that cleanup needs `finally`, and that swallowing it breaks timeouts and TaskGroups. Another weak answer wraps the body in `except Exception` and believes that handles cancellation.

---

## Question 7 — Design the concurrency layer of an agent that must run 500 tool calls against a rate-limited service, with partial failures and a hard deadline.

*The interviewer may follow up with: "How do you shut it down cleanly?" or "How would you test it without the real service?"*

**A strong answer contains**

- A fixed pool of workers pulling from an `asyncio.Queue`, not 500 tasks. A bounded queue gives back-pressure so the producer cannot run ahead.
- Workers cap calls in flight. A semaphore does the same. Neither caps calls per second, so add a rate limiter (for example `aiolimiter.AsyncLimiter`) and say plainly that the semaphore alone does not enforce a per-second limit.
- Per-item error handling: catch per-item errors, return a record that names the exception type, and put `task_done()` in `finally`, or `join()` hangs.
- Time limits in two places: one per call, starting after the call has its slot (waiting in the queue must not count), and one overall deadline around the whole run, with the `except TimeoutError` outside the `async with`.
- The all-or-nothing versus partial-results decision, stated per job: TaskGroup cancels on first failure; `gather(return_exceptions=True)` or a pool keeps what succeeded.
- Shutdown: after `join()`, cancel the workers and `gather(..., return_exceptions=True)`, in `finally`. Mention that `Queue.shutdown()` exists from 3.13 and that you would check your Python version.
- Shared state: a tally updated across an `await` needs a `Lock`.
- Testing: a mock service built on `asyncio.sleep` with small delays and counters for peak concurrency and cancellations, tested with `pytest-asyncio`.
- Retries and backoff are a separate concern (topic 2.4); say where they plug in.

**A common weak answer**

"`asyncio.gather` over all 500 with a semaphore." That has no overall deadline, handles failures only if `return_exceptions=True` is remembered, and uses a semaphore as if it were a rate limit. It also starts 500 tasks at once and has no story for shutdown.

---

## Question 8 — You must mix sync and async code. A thread needs to call your coroutine, and your coroutine needs to call a blocking library. How do you do both safely?

*The interviewer may follow up with: "What if the blocking work is CPU-bound?" or "Can you call `asyncio.run` from a notebook cell or a callback?"*

**A strong answer contains**

- The rule that makes this necessary: while a task runs, no other task runs in that thread, and almost all asyncio objects are not thread-safe.
- Blocking IO from a coroutine: `await asyncio.to_thread(func, *args)`, or `loop.run_in_executor(None, func, *args)` (default `ThreadPoolExecutor`; keyword arguments need `functools.partial`).
- CPU-bound work: `run_in_executor` with a `ProcessPoolExecutor`, which needs the `if __name__ == '__main__':` guard. `to_thread` generally does not help because of the GIL. No way to schedule coroutines directly from another process.
- From a thread into the loop: `asyncio.run_coroutine_threadsafe(coro, loop)` with the loop passed explicitly; it returns a `concurrent.futures.Future`; use `future.result(timeout)` and `future.cancel()` on timeout. For plain callbacks, `loop.call_soon_threadsafe`.
- A trap they may name: waiting for the thread with a blocking `join()` inside the loop's own thread starves the loop.
- `asyncio.run` and `Runner.run` cannot be called while a loop is running in the same thread: inside a coroutine, use `await`. `asyncio.Runner` (3.11) is the tool for several top-level calls in one loop.
- Honest limits: the exact error text for `asyncio.run` inside a running loop, and any official Jupyter guidance, are not in the docs page; do not claim them. Debug mode raises on some wrong-thread calls but the message is not documented.
- Debug mode (`PYTHONASYNCIODEBUG=1`) to find callbacks over 100 ms.

**A common weak answer**

"Just call `asyncio.run` wherever you need it" or "wrap it in a thread and hope." The first fails when a loop is already running; the second ignores that asyncio objects are not thread-safe and that a blocked loop cannot serve the coroutine the thread submitted.

---

## Question 9 — Two requests are handled concurrently. How do you keep a request id in the logs of each, and what shared-state bugs should you look for?

*The interviewer may follow up with: "Do you need a lock around a dictionary update in asyncio?"*

**A strong answer contains**

- `contextvars.ContextVar`, created at module level (never in a closure). `set()` returns a token and `reset(token)` restores the previous value. `get()` raises `LookupError` if there is no value and no default.
- Why it works with asyncio: each task copies the current context when created, so a `set()` in one task is not seen by its siblings, and a child starts with its parent's values.
- A security angle: a global would leak one request's id (or user) into another's logs.
- Shared state: a task is suspended only at an `await`, so a read-modify-write is safe if there is no `await` in the gap, and unsafe if there is. Show the example: 100 tasks, read, `await`, write, result 1.
- The fixes: a `Lock` (`async with lock:`) around the sequence, or removing the `await` from the gap. Keep the lock narrow so it does not serialize the slow calls.
- The other primitives with one sentence each: `Event` (a flag many tasks wait on), `Condition` (Event plus Lock; re-check state because waiters may wake spuriously), `BoundedSemaphore` (errors on extra `release()`).
- Honest limits: asyncio primitives are not thread-safe, and their methods take no timeout (use `wait_for`).

**A common weak answer**

"Asyncio is single-threaded so there are no race conditions." That is true only between awaits. The candidate who says it will write a counter with an `await` in the middle and lose updates under load.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
