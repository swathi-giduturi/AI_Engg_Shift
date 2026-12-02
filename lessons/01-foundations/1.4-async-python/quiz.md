# 1.4 Quiz — async code

10 questions, from easy to hard (plus 7 more, 11 to 17, added 2026-11, for the deeper material). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** What do you get when you call a function that was defined with `async def`? What happens if you do nothing with what you get, and what does Python print?

**2. (easy)** Three calls each take 1 second. About how long does the program take if you (a) `await` them one after another, and (b) add all three to a TaskGroup? Say why in one sentence.

**3. (easy)** What is `asyncio.run(main())` for, and what is the one restriction on where you may call it?

**4. (easy)** Name the minimum Python version for `asyncio.TaskGroup`, `asyncio.timeout` and `except*`. Then say what needs to be installed, and what key or account is needed, to run this lesson's samples.

**5. (medium)** A TaskGroup holds three tasks. The second one raises `ValueError` after half a second while the other two are still waiting. Say what happens to the other two, and what the code around the `async with` block receives.

**6. (medium)** What is wrong with this code, and what will you see when the limit runs out?

```python
async with asyncio.timeout(2):
    try:
        data = await fetch_all()
    except TimeoutError:
        data = []
```

**7. (medium)** You pass three awaitables to `asyncio.gather`. The third finishes first. Where is its result in the returned list? Then describe what happens when one of them raises, for `return_exceptions=False` and for `return_exceptions=True`.

**8. (medium)** A colleague's coroutine contains `time.sleep(1)`. Three of these run in a TaskGroup. How long does the run take, and why? Give two ways to fix it, and name one kind of work the second way does not help.

**9. (hard)** Give the two warnings the lesson attaches to this line, and one change that removes both.

```python
asyncio.create_task(send_metrics())
```

**10. (hard)** You must call ten services and show the user whatever answers arrive within 2 seconds each. One service is often down.

- a) Which tool do you use to run the calls, and why not the other one?
- b) In your per-call wrapper you write a plain `except ValueError`. Around a TaskGroup the lesson says that is a mistake. Why is it correct in the wrapper?
- c) What can still end up in the result list that is not one of your records, and what must your code do about it?

### Questions 11 to 17 (added 2026-11, deepening)

These cover lesson sections 3.11 to 3.19. Count them separately: pass mark 5 out of 7.

**11. (medium)** A coroutine runs inside `async with asyncio.timeout(1):`. It contains `except asyncio.CancelledError: print("stopping")` and then carries on to its next `await`. What can go wrong? What is the corrected shape? Why does `except Exception:` not help here?

**12. (medium)** You call `done, pending = await asyncio.wait(tasks, timeout=1)` and one task is still unfinished after one second. Does `wait` raise `TimeoutError`? What happens to the unfinished task? What must your code do?

**13. (hard)** A pool of three workers reads from an `asyncio.Queue`. After a night when one item raised an error, `await queue.join()` never returns. Give the cause and the fix. After `join()` does return, what must you do before the program can end, and why?

**14. (hard)** A hundred tasks each run `value = counter`, then `await asyncio.sleep(0)`, then `counter = value + 1`, starting from `counter = 0`. What is `counter` at the end, and why? Give two ways to make it 100.

**15. (hard)** An API allows 10 requests per second. Your code uses `asyncio.Semaphore(10)` and still gets rate-limit errors. Why? What do you add?

**16. (hard)** You write `async for item in stream(): if item == 3: break`, where `stream` is an async generator with a `finally` block that releases a resource. What can go wrong with the cleanup, and which tool prevents it?

**17. (hard)** A TaskGroup raises an `ExceptionGroup` that holds a `ValueError` and a `KeyError`. Show two ways to handle only the `ValueError` and let the `KeyError` carry on.

---
---

## Answers

**1.** You get a coroutine: an object that represents work that has not started. Calling the function does not run it. If nothing awaits it or schedules it, the work never happens, and Python prints `RuntimeWarning: coroutine '...' was never awaited`. The fix is to `await` it or to schedule it with `asyncio.create_task()`. — Lesson 3.2, mistake 1.

**2.** (a) About 3 seconds. (b) About 1 second. Awaiting one after another is still a line, so the times add up. In a TaskGroup the three tasks wait at the same time, so the total is the longest call. — Lesson 3.1, 3.5, 3.6.

**3.** It is the entry point of an async program. It starts the event loop and runs the top-level coroutine. It cannot be called when another asyncio event loop is running in the same thread, so you call it once, at the top, and never from inside a coroutine. — Lesson 3.4, mistake 10.

**4.** Python 3.11. Nothing needs to be installed for the samples, because `asyncio` is in the standard library. No key and no account is needed, because every slow call is `await asyncio.sleep(n)`. (`pytest-asyncio` is installed only to test async code.) — Lesson header, 6.

**5.** The `ValueError` is the first failure in the group, so the TaskGroup cancels the two remaining tasks, and no new tasks can be added. After all tasks have finished, the TaskGroup raises an `ExceptionGroup` that contains the `ValueError`. The surrounding code receives the group, not the bare `ValueError`, so it must use `except* ValueError`. — Lesson 3.6, 3.7.

**6.** The `except TimeoutError` is inside the `async with asyncio.timeout(...)` block. The `TimeoutError` can only be caught outside the context manager. When the limit runs out, the handler does not run, `data = []` is never executed, and the `TimeoutError` goes on to whatever code is outside, which crashes if nothing there handles it. The fix is to put the `try` / `except TimeoutError` around the `async with`. — Lesson 3.8, mistake 2.

**7.** It is third in the list. `gather` returns results in the order of the awaitables you passed, not the order they finished. With `return_exceptions=False` (the default), the first exception goes to the code awaiting `gather`, and the other awaitables are not cancelled and continue to run. With `return_exceptions=True`, exceptions are treated like successful results and placed in the result list. — Lesson 3.9, mistakes 7 and 9.

**8.** About 3 seconds. `time.sleep` is blocking code: it holds on and does not give other tasks a turn, so each task finishes its whole sleep before the next one runs. Fix one: use the async version, `await asyncio.sleep(1)`. Fix two: move the blocking function to a thread with `await asyncio.to_thread(time.sleep, 1)`. The second way is meant for blocking functions that wait, and generally does not help CPU-bound work, because of the GIL. — Lesson 3.10, mistake 4.

**9.** First: the returned task is not saved. The event loop keeps only weak references to tasks, so a task with no saved reference can disappear mid-execution. Second: nobody awaits the task, so if it fails, the error is only logged as `Task exception was never retrieved` and the program carries on. One change that removes both: create the task in a TaskGroup with `tg.create_task(send_metrics())`. The group holds its tasks until they finish and awaits all of them when the block exits. (Saving the task and awaiting it yourself also answers the question.) — Lesson 3.5, 3.6, mistakes 5 and 6.

**10.**

- a) `asyncio.gather(..., return_exceptions=True)`, with each call wrapped so that it has its own `asyncio.timeout(2)` and returns a record. A TaskGroup is the wrong tool here: its first failure cancels the remaining tasks, so the one service that is often down would wipe out the nine answers you wanted to show. — Lesson 3.9, 7, mistake 8.
- b) A TaskGroup raises an exception group, and a plain `except` does not match a group. In the wrapper, no TaskGroup sits between the call and the `try`. The call is awaited directly, so the bare `ValueError` arrives and a plain `except ValueError` matches it. — Lesson 5, Sample C.
- c) An exception object. If the wrapper raises something it did not plan for, `return_exceptions=True` places that exception in the list. The code must check each item before using it as a record, for example by turning anything that is not a record into an error record. — Lesson 5, "What these prototypes do not do".

### Answers to questions 11 to 17 (added 2026-11, deepening)

**11.** The timeout works by cancelling the task. If the coroutine catches `CancelledError` and carries on, the cancel is swallowed. The docs warn that `asyncio.timeout()` and `TaskGroup` "are implemented using cancellation internally and might misbehave if a coroutine swallows `asyncio.CancelledError`": the limit may not stop the work, and the `TimeoutError` may not reach you as expected. The corrected shape is `try/finally` for cleanup, or, if you catch the error, to clean up and then `raise`. `except Exception:` does not help because `CancelledError` directly subclasses `BaseException`, so it is not caught there (which also means a plain `except Exception` will not swallow it by accident). — Lesson 3.11, mistake 12.

**12.** No. `wait()` "does not raise `TimeoutError`". It returns the two sets `(done, pending)`, and the unfinished task is in `pending`. It is not cancelled and keeps running. Your code must check `pending` and cancel those tasks itself (then await them, for example with `gather(..., return_exceptions=True)`). If you want the cancel done for you, use `asyncio.timeout()` or `wait_for()`. — Lesson 3.12, mistake 15.

**13.** Cause: `join()` waits until every item taken with `get()` is matched by a `task_done()`. The failing item raised before `task_done()` ran, so the count never reached zero. Fix: call `task_done()` in a `finally` block and catch per-item errors, so every path marks the item done (calling it too many times raises `ValueError`). After `join()` returns, the workers are still idle in `await queue.get()`, so you must cancel each one and then `await asyncio.gather(*tasks, return_exceptions=True)` to collect the cancellations. Otherwise the program does not finish. — Lesson 3.14, mistakes 13 and 14.

**14.** `counter` ends at 1. Each task is suspended only at an `await`. All hundred tasks run up to the `await asyncio.sleep(0)` first, so each one has read `0`. Each then writes `0 + 1`. The `await` between the read and the write let other tasks change the state in the gap. Fix one: wrap the read, the `await` and the write in `async with lock:` (an `asyncio.Lock`). Fix two: remove the `await` from between the read and the write, so no other task can run in the gap. — Lesson 3.18, mistake 19.

**15.** A semaphore limits how many calls run at once. It does not limit how many start per second. Fast calls free their slot quickly and the next ones start at once, so many more than 10 can start in one second. Add a rate limiter such as `aiolimiter.AsyncLimiter(10, 1)` (`async with limiter:`), and keep the semaphore for the cap on calls in flight. (The semaphore docs describe only a counter; that reading is the content team's.) — Lesson 3.19, mistake 17.

**16.** `break` leaves the generator suspended at its `yield`, so its `finally` has not run. The docs say the cleanup may then run in an unexpected context, possibly after the tasks it depends on are gone, and that the caller must call `aclose()` explicitly. Wrap the generator in `contextlib.aclosing`: `async with aclosing(stream()) as items:` then `async for item in items:`. Leaving the block awaits `aclose()`, so the `finally` runs right there. — Lesson 3.15, mistake 16.

**17.** Way one: `except* ValueError:` handles the `ValueError` and the group's remainder (the `KeyError`) is re-raised automatically. Way two: catch the group with `except ExceptionGroup as eg:`, call `match, rest = eg.split(ValueError)`, handle `match`, and `raise rest`. (`eg.subgroup(ValueError)` gives only the matching part.) — Lesson 3.7, 3.13.
