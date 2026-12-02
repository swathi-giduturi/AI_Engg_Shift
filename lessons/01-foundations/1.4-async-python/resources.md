# Resource brief: 1.4 Async code

Outcome: run several slow calls at the same time with a timeout, and handle one of them failing. Prerequisite: 1.1. JD: R1. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed summary, so quotes are as returned by that tool. No lesson.md exists yet for 1.1 (not read). No note in "Notes for the content team" names topic 1.4.

## 1. Key facts

1. `asyncio.run(coro, *, debug=None, loop_factory=None)` is the entry point that runs a top-level `main()` coroutine. "This function cannot be called when another asyncio event loop is running in the same thread." https://docs.python.org/3/library/asyncio-runner.html
2. Example entry point: `async def main(): await asyncio.sleep(1); print('hello')` then `asyncio.run(main())`. https://docs.python.org/3/library/asyncio-runner.html
3. Calling a coroutine function without `await` or scheduling gives `RuntimeWarning: coroutine 'test' was never awaited`. The page's fix: "either await the coroutine or call the `asyncio.create_task()` function". https://docs.python.org/3/library/asyncio-dev.html
4. `asyncio.create_task(coro, *, name=None, context=None, eager_start=None, **kwargs)` wraps a coroutine in a Task and schedules it. `RuntimeError` is raised if there is no running loop. https://docs.python.org/3/library/asyncio-task.html
5. "Save a reference to the result of this function, to avoid a task disappearing mid-execution. The event loop only keeps weak references to tasks." https://docs.python.org/3/library/asyncio-task.html
6. A task whose exception is never awaited logs `Task exception was never retrieved` (example: `asyncio.create_task(bug())` with no await). https://docs.python.org/3/library/asyncio-dev.html
7. `asyncio.TaskGroup` (added in 3.11) is "An asynchronous context manager holding a group of tasks... All tasks are awaited when the context manager exits." Add tasks with `tg.create_task(...)`. https://docs.python.org/3/library/asyncio-task.html
8. TaskGroup failure rule: the first time a task fails with an exception other than `asyncio.CancelledError`, the remaining tasks in the group are cancelled and no new tasks can be added. https://docs.python.org/3/library/asyncio-task.html
9. After all tasks finish, the non-cancellation exceptions "are combined in an ExceptionGroup or BaseExceptionGroup... which is then raised." So a caller catches the group, not the bare error. `KeyboardInterrupt`/`SystemExit` are re-raised as themselves instead. https://docs.python.org/3/library/asyncio-task.html
10. `asyncio.gather(*aws, return_exceptions=False)` runs awaitables concurrently. Results come back as a list in the order of `aws`, not completion order. https://docs.python.org/3/library/asyncio-task.html
11. `gather` with `return_exceptions=False` (default): the first raised exception propagates to the awaiter, and "Other awaitables in the _aws_ sequence **won't be cancelled** and will continue to run." https://docs.python.org/3/library/asyncio-task.html
12. `gather` with `return_exceptions=True`: exceptions are treated like successful results and placed in the result list. https://docs.python.org/3/library/asyncio-task.html
13. The docs call TaskGroup "A new alternative to create and run tasks concurrently and wait for their completion" and describe it as a more modern alternative with stronger safety guarantees. Full note under `gather`: "TaskGroup provides stronger safety guarantees than gather for scheduling a nesting of subtasks: if a task (or a subtask, a task scheduled by a task) raises an exception, TaskGroup will, while gather will not, cancel the remaining scheduled tasks." The page does not say "recommended" or "preferred". (The phrase "a more modern alternative" appears in the Coroutines section: "The TaskGroup class provides a more modern alternative to create_task().") https://docs.python.org/3/library/asyncio-task.html
14. `asyncio.timeout(delay)` returns an async context manager. The "Added in version 3.11" note sits on `class asyncio.Timeout(when)` and on `asyncio.timeout_at(when)`; the `timeout()` section has no version note of its own but is documented alongside them. `delay` is a number of seconds or `None` (no limit). On expiry it cancels the current task and turns the `CancelledError` into `TimeoutError`. https://docs.python.org/3/library/asyncio-task.html
15. The `TimeoutError` "can only be caught _outside_ of the context manager" (the `except TimeoutError` goes around the `async with`, not inside it). https://docs.python.org/3/library/asyncio-task.html
16. `asyncio.timeout_at(when)` is the same with an absolute deadline, for example `loop.time() + 20`. Timeout context managers "can be safely nested." https://docs.python.org/3/library/asyncio-task.html
17. `await asyncio.wait_for(aw, timeout)`: "If a timeout occurs, it cancels _aw_ and raises TimeoutError." It waits for the cancellation to finish, so total wait may exceed the timeout. Wrap in `shield()` to prevent cancelling. Since 3.11 it raises the built-in `TimeoutError` (not `asyncio.TimeoutError`). https://docs.python.org/3/library/asyncio-task.html
18. `asyncio.wait()` "does not raise TimeoutError" (per the page's note). https://docs.python.org/3/library/asyncio-task.html
19. `async asyncio.to_thread(func, /, *args, **kwargs)` (3.9) runs a blocking function in a separate thread and returns an awaitable. It is meant for IO-bound blocking functions; because of the GIL it generally does not help CPU-bound work. https://docs.python.org/3/library/asyncio-task.html
20. "Blocking (CPU-bound) code should not be called directly. For example, if a function performs a CPU-intensive calculation for 1 second, all concurrent asyncio Tasks and IO operations would be delayed by 1 second." https://docs.python.org/3/library/asyncio-dev.html
21. `asyncio.Semaphore(value=1)`: an internal counter decremented by `acquire()` and incremented by `release()`; it never goes below zero and `acquire()` blocks at zero. Preferred use is `async with sem:`. "Not thread-safe." `value < 0` raises `ValueError`. https://docs.python.org/3/library/asyncio-sync.html
22. Debug mode can be enabled with env var `PYTHONASYNCIODEBUG=1`, Python Development Mode, `asyncio.run(main(), debug=True)`, or `loop.set_debug()`. It logs callbacks taking longer than 100 ms (`loop.slow_callback_duration`) and adds creation tracebacks to warnings. https://docs.python.org/3/library/asyncio-dev.html
23. `ExceptionGroup` wraps a list of exception instances and "is an exception itself". The string `there were problems` comes from the page's code example (`raise ExceptionGroup('there were problems', excs)`). The "(N sub-exceptions)" traceback wording is NOT shown in the tutorial prose and is unverified here; treat it as an expectation only. The tutorial says this is common "in concurrency frameworks, when several tasks may have failed in parallel". https://docs.python.org/3/tutorial/errors.html
24. `except*` handles only the matching exceptions in a group (including nested groups) and lets the rest propagate to other clauses and be re-raised. Example: `except* OSError as e:` / `except* SystemError as e:`. https://docs.python.org/3/tutorial/errors.html
25. Nested exceptions in an `ExceptionGroup` must be instances, not types. https://docs.python.org/3/tutorial/errors.html
26. `loop.run_in_executor(executor, func, *args)` is the lower-level route; the docs' comments say file operations such as logging can block the loop and should run in a thread pool, CPU-bound work in a process pool. https://docs.python.org/3/library/asyncio-eventloop.html
27. "A try statement can have either except or except* clauses, but not both." So one `try` cannot mix `except` and `except*`. https://docs.python.org/3/reference/compound_stmts.html
28. "break, continue and return cannot appear in an except* clause." https://docs.python.org/3/reference/compound_stmts.html

### 1A. Cancellation in depth (added 2026-11, deepening)

Reading note for 1A to 1H: pages read via WebFetch (processed text, quotes as returned). Python docs pages showed "Python 3.15.2".

29. `Task.cancel(msg=None)` "Request the Task to be cancelled." Returns `False` if the task is already done or cancelled, otherwise `True`. It does not guarantee cancellation: "suppressing cancellation completely is not common and is actively discouraged." `msg` added 3.9; since 3.11 it is "propagated from cancelled task to its awaiter". https://docs.python.org/3/library/asyncio-task.html
30. Cleanup rule from the docs: "It is recommended that coroutines use `try/finally` blocks to robustly perform clean-up logic. In case `asyncio.CancelledError` is explicitly caught, it should generally be propagated when clean-up is complete." `CancelledError` "directly subclasses `BaseException`", so `except Exception` does not catch it. https://docs.python.org/3/library/asyncio-task.html
31. Official cancel example: `try: await asyncio.sleep(3600)` / `except asyncio.CancelledError: print(...); raise` / `finally: print(...)`. See Reference code D. https://docs.python.org/3/library/asyncio-task.html
32. Swallowing cancellation breaks structured concurrency: "`asyncio.TaskGroup` and `asyncio.timeout()`, are implemented using cancellation internally and might misbehave if a coroutine swallows `asyncio.CancelledError`." https://docs.python.org/3/library/asyncio-task.html
33. `Task.cancelling()` (3.11) returns the number of pending cancellation requests: calls to `cancel()` minus calls to `uncancel()`. If it is above zero and the task still runs, `cancelled()` still returns `False`. https://docs.python.org/3/library/asyncio-task.html
34. `Task.uncancel()` (3.11) decrements that count and returns the remaining number. Docs: "isn't expected to be used by end-user code"; if user code suppresses `CancelledError` it "needs to call this method to remove the cancellation state." In 3.13, reaching zero rescinds a not-yet-delivered cancellation. https://docs.python.org/3/library/asyncio-task.html
35. What a failing TaskGroup does: the first non-`CancelledError` failure cancels the other tasks; then, if the `async with` body is still running, "the task directly containing the `async with` statement is also cancelled. The resulting `asyncio.CancelledError` will interrupt an `await`, but it will not bubble out of the containing `async with` statement." https://docs.python.org/3/library/asyncio-task.html
36. If a TaskGroup is cancelled externally and also must raise an `ExceptionGroup`, it calls the parent task's `cancel()` so a `CancelledError` still arrives at the next `await` and "the cancellation is not lost." https://docs.python.org/3/library/asyncio-task.html
37. `tg.create_task()` on an inactive group (not entered, finished, or shutting down) closes the coroutine and raises `RuntimeError` (since 3.13 the coroutine is closed). https://docs.python.org/3/library/asyncio-task.html
38. `TaskGroup.cancel()` exists only from Python 3.15: a non-exceptional early exit that cancels unfinished tasks and the body; the group "will exit without `asyncio.CancelledError` being raised"; idempotent. Do not use on 3.11 to 3.14. https://docs.python.org/3/library/asyncio-task.html
39. `await asyncio.shield(aw)`: protects `aw` from cancellation of the caller. If the outer coroutine is cancelled, the inner task keeps running "Although its caller is still cancelled, so the 'await' expression still raises a `CancelledError`." If the inner is cancelled from within, that also cancels `shield()`. A coroutine passed is wrapped in a Task. Docs call ignoring cancellation this way "not recommended". Keep a reference to the task (weak references). https://docs.python.org/3/library/asyncio-task.html
40. `asyncio.Timeout` methods: `when()` (deadline or `None`), `reschedule(when)`, `expired()` (True if the deadline passed). `async with asyncio.timeout(None) as cm:` then `cm.reschedule(loop.time() + 10)` sets a deadline later. `when < loop.time()` triggers on the next loop iteration. https://docs.python.org/3/library/asyncio-task.html
41. `wait_for` since 3.12 is implemented using `asyncio.timeout()`; since 3.11 raises built-in `TimeoutError`. https://docs.python.org/3/library/asyncio-task.html

### 1B. as_completed and wait (added 2026-11, deepening)

42. `asyncio.as_completed(aws, *, timeout=None)`: runs awaitables concurrently; the result "can be iterated to obtain the results of the awaitables as they finish." https://docs.python.org/3/library/asyncio-task.html
43. Since 3.13 it can be used as an async iterator (`async for earliest in as_completed(tasks): result = await earliest`) and yields the original tasks/futures if you passed tasks, so you can match results to inputs. As a plain iterator each step yields a new coroutine that returns or raises the next completed result. 3.12 added support for generators yielding tasks. https://docs.python.org/3/library/asyncio-task.html
44. `as_completed` raises `TimeoutError` if the timeout hits before all are done, and does NOT cancel the tasks: "if a timeout occurs or the iteration is cancelled, the remaining tasks continue to run." https://docs.python.org/3/library/asyncio-task.html
45. `asyncio.wait(aws, *, timeout=None, return_when=ALL_COMPLETED)` returns two sets `(done, pending)`; `aws` must not be empty; passing coroutine objects directly is forbidden since 3.11 (wrap them in tasks). https://docs.python.org/3/library/asyncio-task.html
46. `return_when` constants: `FIRST_COMPLETED` = return when any future finishes or is cancelled; `FIRST_EXCEPTION` = return when any future finishes by raising an exception (if none raise, same as `ALL_COMPLETED`); `ALL_COMPLETED` = return when all finish or are cancelled. https://docs.python.org/3/library/asyncio-task.html
47. `wait()` "does not raise `TimeoutError`"; unfinished futures come back in `pending`. Unlike `wait_for()`, it does not cancel them on timeout, and if `wait()` itself is cancelled the futures in `aws` keep running. The caller must cancel `pending` itself. https://docs.python.org/3/library/asyncio-task.html

43a. (Re-opened 2026-12-02 for the lab step 16 item.) The page says: "When asynchronous iteration is used, the originally-supplied awaitables are yielded if they are tasks or futures" and "During asynchronous iteration, implicitly-created tasks will be yielded for supplied awaitables that aren't tasks or futures." So `async for` also accepts plain coroutines; they come back as implicitly created tasks, not as the original objects. The page's async example builds `tasks = [ipv4_connect, ipv6_connect]` first. On timeout, `TimeoutError` "is raised by the `async for` loop during asynchronous iteration". The plain-iterator form "is compatible with Python versions older than 3.13". Changed in 3.13: result usable as async iterator or plain iterator (previously plain only). The page gives no error text for `async for` on 3.11/3.12; that text is not verified. https://docs.python.org/3/library/asyncio-task.html

### 1C. ExceptionGroup members (added 2026-11, deepening)

48. `ExceptionGroup(msg, excs)` / `BaseExceptionGroup(msg, excs)`: `msg` must be a string. `ExceptionGroup` extends `Exception` and can only wrap `Exception` subclasses (else `TypeError`); `BaseExceptionGroup` can wrap anything, and its constructor returns an `ExceptionGroup` if all contents are `Exception` instances. So `except Exception` catches an `ExceptionGroup` but not a `BaseExceptionGroup`. https://docs.python.org/3/library/exceptions.html
49. `.message` is the msg (read-only). `.exceptions` is a tuple of the contained exceptions (read-only); nested groups appear as items. https://docs.python.org/3/library/exceptions.html
50. `.subgroup(condition)` returns a group with only the matching exceptions, or `None` if empty. `condition` is an exception type or tuple of types (matched like `except`), or (3.13+) any callable taking the exception and returning true. Nesting structure and `message`, `__traceback__`, `__cause__`, `__context__`, `__notes__` are preserved; empty nested groups are omitted. https://docs.python.org/3/library/exceptions.html
51. `.split(condition)` returns `(match, rest)` where `match` is `subgroup(condition)` and `rest` is the non-matching remainder. `.derive(excs)` builds a same-message group; a subclass must override it for `subgroup`/`split` to return the subclass. https://docs.python.org/3/library/exceptions.html
52. `BaseExceptionGroup` defines `__new__`, so a subclass with a different constructor must override `__new__`, not `__init__`. https://docs.python.org/3/library/exceptions.html
53. `add_note(note)` (3.11) adds a string to `__notes__`, shown after the exception string in tracebacks; `TypeError` if not a string. https://docs.python.org/3/library/exceptions.html

### 1D. Queues and worker pools (added 2026-11, deepening)

54. `asyncio.Queue(maxsize=0)`: FIFO. `maxsize <= 0` is infinite; if `> 0`, `await put()` blocks when full until `get()` frees a slot. "This class is not thread safe." https://docs.python.org/3/library/asyncio-queue.html
55. Methods: `await put(item)`, `put_nowait(item)` (raises `QueueFull`), `await get()`, `get_nowait()` (raises `QueueEmpty`), `qsize()`, `empty()`, `full()` (never True when `maxsize=0`), `task_done()`, `await join()`. https://docs.python.org/3/library/asyncio-queue.html
56. Accounting rule: `join()` "Blocks until all items are received and processed"; `task_done()` signals a retrieved item is finished; it raises `ValueError` if called more times than items were placed. https://docs.python.org/3/library/asyncio-queue.html
57. `Queue.shutdown(immediate=False)` (3.13): later `put()` raises `QueueShutDown`; with `immediate=False`, consumers drain the queue and `get()` raises `QueueShutDown` once empty; with `immediate=True` the queue is drained at once and blocked `get()` raises `QueueShutDown`. Docs warn `join()` with `immediate=True` "unblocks the join even when no work has been done". https://docs.python.org/3/library/asyncio-queue.html
58. `PriorityQueue` gets lowest first (entries like `(priority_number, data)`); `LifoQueue` gets most recent first. https://docs.python.org/3/library/asyncio-queue.html
59. Official worker-pool pattern: create N `asyncio.create_task(worker(name, queue))` tasks with `while True: item = await queue.get(); ...; queue.task_done()`, `await queue.join()`, then `task.cancel()` each worker and `await asyncio.gather(*tasks, return_exceptions=True)`. See Reference code E. https://docs.python.org/3/library/asyncio-queue.html

### 1E. Async iteration, async generators, async context managers (added 2026-11, deepening)

60. `async for` / `async with` / `await` "can only be used in the body of a coroutine function"; using `async for` or `async with` outside one is a `SyntaxError`. https://docs.python.org/3/reference/compound_stmts.html
61. Async iterator protocol: `object.__aiter__(self)` must return an asynchronous iterator (since 3.7 anything else gives `TypeError`); `object.__anext__(self)` "Must return an awaitable resulting in a next value" and "Should raise a `StopAsyncIteration` error when the iteration is over." https://docs.python.org/3/reference/datamodel.html
62. `async for TARGET in ITER: SUITE else: SUITE2` is equivalent to calling `ITER.__aiter__()`, then `await iter.__anext__()` in a loop until `StopAsyncIteration`. https://docs.python.org/3/reference/compound_stmts.html
63. An `async def` containing `yield` is an asynchronous generator function; calling it returns an async generator object, normally consumed with `async for`. `yield from` is a syntax error inside it. `__anext__()` resumes with `None`; `asend(value)` resumes with `value`. https://docs.python.org/3/reference/expressions.html
64. Failure mode: if an async generator exits early by `break`, caller cancellation or an exception, its async cleanup "may raise exceptions or access context variables in an unexpected context", possibly after the tasks it depends on are gone. "the caller must explicitly close the async generator by calling `aclose()`." https://docs.python.org/3/reference/expressions.html
65. `contextlib.aclosing(thing)` (3.10) is an async context manager calling `await thing.aclose()` on exit: `async with aclosing(my_generator()) as values: async for value in values: ...`. The docs say this runs the generator's exit code in the same context as its iterations. https://docs.python.org/3/library/contextlib.html
66. Async context manager protocol: `__aenter__(self)` and `__aexit__(self, exc_type, exc_value, traceback)`, both must return awaitables (they may suspend). Semantically `async with` awaits `__aenter__`, runs the body, and awaits `__aexit__(*sys.exc_info())` on error (re-raising if it returns falsy) or `__aexit__(None, None, None)` otherwise. https://docs.python.org/3/reference/datamodel.html and https://docs.python.org/3/reference/compound_stmts.html
67. `@contextlib.asynccontextmanager` "must be applied to an asynchronous generator function"; code before `yield` is setup, `try/finally` around `yield` guarantees cleanup. Since 3.10 usable as a decorator too. https://docs.python.org/3/library/contextlib.html
68. `contextlib.AsyncExitStack`: combines sync and async context managers and coroutine cleanups; `await stack.enter_async_context(cm)`, `stack.push_async_callback(cb, *args)`, and `await stack.aclose()` (`close()` is not implemented). https://docs.python.org/3/library/contextlib.html
69. `contextlib.AbstractAsyncContextManager` is the ABC for classes with `__aenter__`/`__aexit__`; default `__aenter__` returns `self`. https://docs.python.org/3/library/contextlib.html

### 1F. Sync/async bridging and blocking code (added 2026-11, deepening)

70. `asyncio.run()` and `Runner.run()`: "This function cannot be called when another asyncio event loop is running in the same thread." The page gives no message text and no Jupyter guidance. https://docs.python.org/3/library/asyncio-runner.html
71. `asyncio.Runner(*, debug=None, loop_factory=None)` (3.11): context manager for several top-level calls in one loop and one `contextvars.Context`; `runner.run(coro, *, context=None)`, `close()`, `get_loop()`. Lazily initialised. `close()` finalizes async generators, shuts down the default executor and closes the loop. https://docs.python.org/3/library/asyncio-runner.html
72. `asyncio.run_coroutine_threadsafe(coro, loop)` (3.5.1) submits a coroutine to a loop from another OS thread and returns a `concurrent.futures.Future`. Unlike other asyncio functions "this function requires the loop argument to be passed explicitly." Pattern: `future.result(timeout)`, on `TimeoutError` call `future.cancel()`. https://docs.python.org/3/library/asyncio-task.html
73. `loop.call_soon_threadsafe(callback, *args, context=None)` must be used when scheduling callbacks from another thread; "Almost all asyncio objects are not thread safe"; example `loop.call_soon_threadsafe(fut.cancel)`. It raises `RuntimeError` if the loop is closed. https://docs.python.org/3/library/asyncio-dev.html and https://docs.python.org/3/library/asyncio-eventloop.html
74. "While a Task is running in the event loop, no other Tasks can run in the same thread. When a Task executes an `await` expression, the running Task gets suspended, and the event loop executes the next Task." Signals need the loop in the main thread. https://docs.python.org/3/library/asyncio-dev.html
75. Debug mode: "Many non-threadsafe asyncio APIs (such as `loop.call_soon()` and `loop.call_at()` methods) raise an exception if they are called from a wrong thread." The exact message text was NOT on the page. https://docs.python.org/3/library/asyncio-dev.html
76. `awaitable loop.run_in_executor(executor, func, *args)`: `executor` is a `concurrent.futures.Executor` or `None` (default executor, a lazily created `ThreadPoolExecutor`, set via `loop.set_default_executor()`, which since 3.11 must be a `ThreadPoolExecutor`). Returns an `asyncio.Future`. Keyword arguments need `functools.partial()`. https://docs.python.org/3/library/asyncio-eventloop.html
77. The `if __name__ == '__main__':` guard "is required" for `ProcessPoolExecutor` (multiprocessing). Pickling requirements are not stated on this page. Docs comments: file operations such as logging block the loop (use a thread pool); CPU-bound work is better in a process pool. https://docs.python.org/3/library/asyncio-eventloop.html
78. "There is currently no way to schedule coroutines or callbacks directly from a different process"; use `run_in_executor` with `ProcessPoolExecutor` or the subprocess APIs. Network logging can block the loop; use a separate thread for log handling. https://docs.python.org/3/library/asyncio-dev.html

### 1G. contextvars (added 2026-11, deepening)

79. `contextvars.ContextVar(name[, *, default])`. `get()` returns the value, else the method default, else the variable default, else raises `LookupError`. `set(value)` returns a `Token`; `reset(token)` restores the previous value and a token cannot be used twice. https://docs.python.org/3/library/contextvars.html
80. "Context Variables should be created at the top module level and never in closures." https://docs.python.org/3/library/contextvars.html
81. `create_task(coro, *, context=None)`: "The current context copy is created when no context is provided"; the Task copies the current context and runs the coroutine in the copy. Official example: set a `ContextVar` for the client address in a request handler and read it in nested code without passing it. https://docs.python.org/3/library/asyncio-task.html and https://docs.python.org/3/library/contextvars.html
82. `contextvars.copy_context()` returns a copy; `Context.run(callable, *args, **kwargs)` runs inside it. https://docs.python.org/3/library/contextvars.html

### 1H. Locks, events, conditions, rate limiting, alternatives (added 2026-11, deepening)

83. asyncio primitives are not thread-safe, and their methods take no `timeout` argument; use `asyncio.wait_for()`. https://docs.python.org/3/library/asyncio-sync.html
84. `asyncio.Lock`: `async with lock:` is the preferred use; `acquire()` is fair (first waiter proceeds); `release()` on an unlocked lock raises `RuntimeError`; `locked()`. https://docs.python.org/3/library/asyncio-sync.html
85. `asyncio.Event`: flag starts False; `await wait()`, `set()` wakes all waiters, `clear()`, `is_set()`. https://docs.python.org/3/library/asyncio-sync.html
86. `asyncio.Condition(lock=None)` "combines the functionality of an Event and a Lock". `wait()` and `notify(n=1)`/`notify_all()` need the lock held or `RuntimeError`. A waiter "may return from this call spuriously", so re-check state or use `await cond.wait_for(predicate)`. https://docs.python.org/3/library/asyncio-sync.html
87. `asyncio.BoundedSemaphore(value=1)` raises `ValueError` in `release()` if it would raise the counter above the initial value; plain `Semaphore` allows extra `release()` calls. `asyncio.Barrier(parties)` (3.11) blocks until `parties` tasks wait; `BrokenBarrierError` (subclass of `RuntimeError`) on reset/abort. https://docs.python.org/3/library/asyncio-sync.html
88. The Semaphore docs page describes a counter only (concurrency cap) and says nothing about requests per second or rate limits. A semaphore limits how many run at once, not how often they start. (My reading; the page is silent.) https://docs.python.org/3/library/asyncio-sync.html
89. `aiolimiter.AsyncLimiter(max_rate, time_period=60)` is "A leaky bucket rate limiter" for asyncio; `async with limiter:` limits entries to `max_rate` per `time_period` seconds. Capacity allows a burst up to `max_rate`; for no bursts use `max_rate=1` and `time_period` as the minimum gap. Install `pip install aiolimiter`; needs Python 3.10+. https://aiolimiter.readthedocs.io/en/latest/
90. AnyIO: "an asynchronous networking and concurrency library that works on top of either asyncio or Trio", with "Trio-like structured concurrency (SC) on top of asyncio" and task groups. https://anyio.readthedocs.io/en/stable/index.html
91. AnyIO cancellation uses cancel scopes (context managers, nestable; a task group has `tg.cancel_scope`). `anyio.move_on_after()` exits the block silently on timeout; `anyio.fail_after()` raises `TimeoutError`; `CancelScope(shield=True)` shields. https://anyio.readthedocs.io/en/stable/cancellation.html
92. AnyIO cancellation is level-based: a task in a cancelled scope "will get hit with a cancellation exception any time it hits a yield point", unlike asyncio's one-shot (edge) `CancelledError`. The page warns this can trouble asyncio code that expects a single cancel (e.g. `asyncio.Condition` can busy-wait). https://anyio.readthedocs.io/en/stable/cancellation.html

## 2. Setup facts

- Everything in key facts 1-26 is standard library: no install needed. `TaskGroup`, `asyncio.timeout` and `except*` need Python 3.11 or newer. The "Added in version 3.11" notes at https://docs.python.org/3/library/asyncio-task.html are on `TaskGroup`, `asyncio.Timeout` and `timeout_at()`; `timeout()` has no note of its own but is documented with them. `except*` is in the tutorial (https://docs.python.org/3/tutorial/errors.html). `to_thread` needs 3.9.
- Added 2026-11-27 (deepening): all new facts in 1A to 1G are standard library, no install. Only the optional extras need packages: `pip install aiolimiter` (https://aiolimiter.readthedocs.io/en/latest/) and `pip install anyio` (https://pypi.org/project/anyio/). Process-pool examples need the `if __name__ == '__main__':` guard (https://docs.python.org/3/library/asyncio-eventloop.html). Reference code F reads `/dev/urandom`, so it is Unix/macOS only.
- No API key, account or cost: the lesson can use `await asyncio.sleep(n)` as a stand-in "slow call".
- Testing async code (from 1.1's pytest): `pip install pytest-asyncio`; PyPI shows latest stable 1.5.0 (released November 12, 2026), requires Python >=3.10. https://pypi.org/project/pytest-asyncio/
- Mark a test: `@pytest.mark.asyncio` on an `async def` test. https://pytest-asyncio.readthedocs.io/en/stable/
- `asyncio_mode` is set with `--asyncio-mode` or under `[tool.pytest.ini_options]`. Strict (default) runs only tests with the `asyncio` marker. Auto adds the marker to all async tests; the source recommends it as the simplest default for asyncio-only projects. https://pytest-asyncio.readthedocs.io/en/stable/concepts.html

## 3. Reference code

### A. TaskGroup (official example)
Source: https://docs.python.org/3/library/asyncio-task.html
```python
async def main():
    async with asyncio.TaskGroup() as tg:
        task1 = tg.create_task(some_coro(...))
        task2 = tg.create_task(another_coro(...))
    print(f"Both tasks have completed now: {task1.result()}, {task2.result()}")
```
Unchanged. (`some_coro`, `another_coro` are placeholders in the docs; the lesson must define them.)

### B. Timeout (official example)
Source: https://docs.python.org/3/library/asyncio-task.html
```python
async def main():
    try:
        async with asyncio.timeout(10):
            await long_running_task()
    except TimeoutError:
        print("The long operation timed out, but we've handled it.")

    print("This statement will run regardless.")
```
Unchanged. (`long_running_task` is a placeholder in the docs.)

### C. Handling a group with except* (official tutorial example)
Source: https://docs.python.org/3/tutorial/errors.html
```python
>>> try:
...     f()
... except* OSError as e:
...     print("There were OSErrors")
... except* SystemError as e:
...     print("There were SystemErrors")
```
Shortened: only the `try/except*` part is shown; the `f()` definition with nested groups and the printed traceback were omitted.

### D. Cancellation with cleanup (added 2026-11, deepening)
Source: https://docs.python.org/3/library/asyncio-task.html (Task.cancel example)
```python
async def cancel_me():
    try:
        await asyncio.sleep(3600)
    except asyncio.CancelledError:
        print('cancel_me(): cancel sleep')
        raise
    finally:
        print('cancel_me(): after sleep')
```
Unchanged.

### E. Queue worker pool (added 2026-11, deepening)
Source: https://docs.python.org/3/library/asyncio-queue.html
```python
import asyncio, random, time

async def worker(name, queue):
    while True:
        sleep_for = await queue.get()
        await asyncio.sleep(sleep_for)
        queue.task_done()
        print(f'{name} has slept for {sleep_for:.2f} seconds')

async def main():
    queue = asyncio.Queue()
    total_sleep_time = 0
    for _ in range(20):
        sleep_for = random.uniform(0.05, 1.0)
        total_sleep_time += sleep_for
        queue.put_nowait(sleep_for)
    tasks = []
    for i in range(3):
        task = asyncio.create_task(worker(f'worker-{i}', queue))
        tasks.append(task)
    started_at = time.monotonic()
    await queue.join()
    total_slept_for = time.monotonic() - started_at
    for task in tasks:
        task.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    print('====')
    print(f'3 workers slept in parallel for {total_slept_for:.2f} seconds')
    print(f'total expected sleep time: {total_sleep_time:.2f} seconds')

asyncio.run(main())
```
Changed: comments removed to shorten; imports merged onto one line. Logic unchanged. Not run by me.

### F. run_in_executor with thread and process pools (added 2026-11, deepening)
Source: https://docs.python.org/3/library/asyncio-eventloop.html
```python
import asyncio
import concurrent.futures

def blocking_io():
    with open('/dev/urandom', 'rb') as f:
        return f.read(100)

def cpu_bound():
    return sum(i * i for i in range(10 ** 7))

async def main():
    loop = asyncio.get_running_loop()
    result = await loop.run_in_executor(None, blocking_io)
    print('default thread pool', result)
    with concurrent.futures.ThreadPoolExecutor() as pool:
        result = await loop.run_in_executor(pool, blocking_io)
        print('custom thread pool', result)
    with concurrent.futures.ProcessPoolExecutor() as pool:
        result = await loop.run_in_executor(pool, cpu_bound)
        print('custom process pool', result)

if __name__ == '__main__':
    asyncio.run(main())
```
Changed: removed option 4 (`InterpreterPoolExecutor`, newer and not needed) and the comments. `/dev/urandom` is Unix only.

### G. Early exit from an async generator (added 2026-11, deepening)
Source: https://docs.python.org/3/library/contextlib.html (`aclosing`)
```python
from contextlib import aclosing

async with aclosing(my_generator()) as values:
    async for value in values:
        if value == 42:
            break
```
Unchanged. (`my_generator` is a placeholder; the lesson must define an async generator.)

### H. asynccontextmanager (added 2026-11, deepening)
Source: https://docs.python.org/3/library/contextlib.html
```python
from contextlib import asynccontextmanager

@asynccontextmanager
async def get_connection():
    conn = await acquire_db_connection()
    try:
        yield conn
    finally:
        await release_db_connection(conn)

async def get_all_users():
    async with get_connection() as conn:
        return conn.query('SELECT ...')
```
Unchanged. (`acquire_db_connection` etc. are placeholders.)

### I. Thread-to-loop bridge (added 2026-11, deepening)
Source: https://docs.python.org/3/library/asyncio-dev.html
```python
async def coro_func():
     return await asyncio.sleep(1, 42)

# Later in another OS thread:
future = asyncio.run_coroutine_threadsafe(coro_func(), loop)
result = future.result()
```
Unchanged. The docs fragment assumes `loop` is the loop running in the main thread; the lesson must show how to get it.

### J. Timeout inside a TaskGroup (answer to the audit's "Sample B" gap; composed by me, NOT from the docs, not run)
Built only from facts 7, 8, 9, 14, 15. Pattern: put `asyncio.timeout()` INSIDE each child coroutine (so one slow call times out alone and the group is not cancelled) or OUTSIDE the `async with TaskGroup()` (one deadline for the whole group; expiry cancels the children and `TimeoutError` is raised outside the `async with asyncio.timeout`).
```python
async def call(n):                       # child with its own deadline
    try:
        async with asyncio.timeout(2):
            await asyncio.sleep(n)
            return n
    except TimeoutError:
        return None                      # one slow call does not cancel siblings

async def main():
    try:
        try:
            async with asyncio.timeout(5):   # whole-group deadline
                async with asyncio.TaskGroup() as tg:
                    ts = [tg.create_task(call(n)) for n in (1, 3)]
        except* ValueError as eg:            # failures from children arrive as a group
            print(eg.exceptions)
    except TimeoutError:                     # separate try: except and except* cannot be mixed (fact 27)
        print("group deadline hit")
```
Not run; the lesson writer should run it before use.

## 4. Versions (checked 2026-11-25)

- Python docs pages fetched show "Python 3.15.2" in the page title (https://docs.python.org/3/library/asyncio-runner.html). The `/3/` URL tracks the latest; I did not separately confirm which Python release is the recommended install. Some APIs on these pages are labelled for 3.15 (`TaskGroup.cancel()`), so do not teach them as available on 3.11 to 3.14.
- pytest-asyncio 1.5.0, released November 12, 2026; a pre-release 2.0.0a1 (November 13, 2026) exists and is not the latest stable. https://pypi.org/project/pytest-asyncio/
- Minimum Python for this lesson: 3.11 (TaskGroup, timeout, except*).
- Added 2026-11-27 (deepening): version gates found in the docs: `Task.cancelling()`/`uncancel()` 3.11; `asyncio.Runner` 3.11; `asyncio.Barrier` 3.11; `Queue.shutdown()` and `QueueShutDown` 3.13; `as_completed` usable with `async for` 3.13; `ExceptionGroup.subgroup` callable condition 3.13; `contextlib.aclosing` and async-context-manager decorators 3.10; `TaskGroup.cancel()` 3.15 only. https://docs.python.org/3/library/asyncio-task.html, https://docs.python.org/3/library/asyncio-queue.html, https://docs.python.org/3/library/exceptions.html
- PyPI, checked 2026-11-27: `anyio` 4.16.0 (released November 1, 2026, Python >=3.10) https://pypi.org/project/anyio/ ; `aiolimiter` 1.3.0 (released September 7, 2026, Python >=3.10) https://pypi.org/project/aiolimiter/

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Coroutines and Tasks (asyncio docs) | https://docs.python.org/3/library/asyncio-task.html | create_task, TaskGroup, gather, timeout, wait_for, to_thread | 1.1, functions | 45 min | Essential |
| Developing with asyncio | https://docs.python.org/3/library/asyncio-dev.html | debug mode, blocking code, never-awaited coroutine, unretrieved exceptions | The page above | 20 min | Essential |
| Errors and Exceptions, sections on ExceptionGroup and except* | https://docs.python.org/3/tutorial/errors.html | Raising and catching exception groups | try/except | 15 min | Essential |
| Compound statements, try / except* clause (language reference) | https://docs.python.org/3/reference/compound_stmts.html | Rules: no mixing except and except* in one try; no break/continue/return in except* | try/except | 10 min | Essential |
| Synchronization primitives (Semaphore) | https://docs.python.org/3/library/asyncio-sync.html | Limiting how many tasks run at once | Tasks | 10 min | Optional |
| Runners (asyncio.run) | https://docs.python.org/3/library/asyncio-runner.html | Entry point and its restriction | none | 5 min | Optional |
| Queues (asyncio) (added 2026-11, deepening) | https://docs.python.org/3/library/asyncio-queue.html | Queue, task_done/join, shutdown, worker-pool example | Tasks | 15 min | Essential |
| Built-in exceptions: Exception groups (added 2026-11, deepening) | https://docs.python.org/3/library/exceptions.html | .exceptions, subgroup, split, derive | except* | 15 min | Essential |
| contextlib: asynccontextmanager, aclosing, AsyncExitStack (added 2026-11, deepening) | https://docs.python.org/3/library/contextlib.html | Writing async context managers, closing async generators | with statements | 15 min | Essential |
| Data model 3.4.3-3.4.4 and expressions 6.2.8 (added 2026-11, deepening) | https://docs.python.org/3/reference/datamodel.html and https://docs.python.org/3/reference/expressions.html | `__aiter__`/`__anext__`, `__aenter__`/`__aexit__`, async generators | classes | 20 min | Essential (needed before 2.5 streaming) |
| Event loop: run_in_executor (added 2026-11, deepening) | https://docs.python.org/3/library/asyncio-eventloop.html | Thread and process pool example | Tasks | 10 min | Essential |
| contextvars (added 2026-11, deepening) | https://docs.python.org/3/library/contextvars.html | ContextVar, tokens, asyncio example | Tasks | 10 min | Optional |
| aiolimiter docs (added 2026-11, deepening) | https://aiolimiter.readthedocs.io/en/latest/ | Leaky-bucket rate limiter | Semaphore | 10 min | Optional |
| AnyIO cancellation (added 2026-11, deepening) | https://anyio.readthedocs.io/en/stable/cancellation.html | Cancel scopes, level vs edge cancellation | Cancellation | 15 min | Optional |
| pytest-asyncio docs | https://pytest-asyncio.readthedocs.io/en/stable/ | Testing coroutines; modes | 1.1 pytest | 15 min | Optional |

## 6. Maturity

Added 2026-11-27 (deepening): stdlib items in 1A to 1G are Established. `Queue.shutdown()`, `as_completed` async iteration (3.13) and `TaskGroup.cancel()` (3.15) are newer; treat as Emerging and check the learner's Python version. `aiolimiter` and AnyIO are third-party: Established as projects, Optional for this course.

Established. `asyncio` is in the standard library; `TaskGroup`, `timeout` and `except*` have been in Python since 3.11 per the docs. Caveat: the docs call TaskGroup a more modern alternative with stronger safety guarantees (it cancels the remaining tasks when one raises; gather does not, per key fact 13), so older tutorials using `asyncio.wait_for` + `gather` show an older style. The docs do not say "recommended".

## 7. Team advice, not from the docs

- Use `await asyncio.sleep(...)` as the fake slow call with one that raises, so the exercise needs no network. Time the run to show 3 calls of 1s finish in about 1s, not 3s.
- Teach TaskGroup + `asyncio.timeout` as the main pattern; show `gather(return_exceptions=True)` as the choice when you want partial results and every failure kept. Point out that TaskGroup cancels siblings on first failure, which is the opposite of what a "collect all results" job needs. (Combination is my conclusion from the documented behaviours in facts 8, 11, 12.)
- Common beginner faults to put in the debug task: calling a coroutine without `await`; `except TimeoutError` placed inside the `async with asyncio.timeout`; catching `except ValueError` around a TaskGroup and missing the `ExceptionGroup`; a blocking `time.sleep` inside a coroutine.
- Link forward: later topics (1.5 HTTP clients, 2.5 streaming, 5.3 MCP server) use async; say that real calls will replace `sleep`. A semaphore limit is a sensible habit for rate-limited APIs.
- Teach one failure in a worker should return a clear error record to the caller, not crash silently (design opinion).

### Added 2026-11-27 (deepening), team advice, not from the docs

- Race conditions: since only one task runs until it hits an `await` (fact 74), a read-modify-write on shared state is safe only if there is no `await` between read and write. Put a `Lock` around sequences that span an `await`. This is my conclusion from fact 74.
- Teach TaskGroup vs `asyncio.timeout` placement: timeout outside the group = one shared deadline; timeout inside each child = per-call deadline that does not cancel siblings (Sample J, unrun).
- Worker pool: a bounded `Queue(maxsize=N)` gives back-pressure for producers; workers should catch per-item exceptions and call `task_done()` in `finally`, otherwise `join()` hangs. My advice.
- Rate limits: use both a semaphore (concurrency cap) and a limiter (rate). Whether a token bucket differs from aiolimiter's leaky bucket was not verified; do not claim they are identical.
- Always wrap async generators that may be abandoned early in `aclosing()` (fact 65).
- Do not use `uncancel()` in lesson code; show only "re-raise `CancelledError`".
- Alternatives: anyio is optional enrichment; the lesson should stay on stdlib asyncio.
- Verify Reference code D to J by running them on Python 3.11+ before they go into a lesson.

## 8. Could not verify

- Whether Python 3.15.2 is the version a learner should install today; docs show it in titles but I did not open python.org downloads.
- The "(N sub-exceptions)" wording of a printed ExceptionGroup traceback: not seen in the tutorial prose.
- Behaviour of pytest-asyncio strict mode on an unmarked async test: the concepts page was read only for the mode definitions in Setup facts, not for what happens to such a test.
- (Resolved 2026-11-27: `ExceptionGroup.subgroup()` / `split()` are now verified from https://docs.python.org/3/library/exceptions.html, see facts 48-53.)
- Added 2026-11-27: the exact `RuntimeError` text when `asyncio.run()` is called inside a running loop; Jupyter / `nest_asyncio` guidance; the debug-mode wrong-thread error message; `asend`/`athrow`/`aclose` method reference on the built-in types page (only `aclose` guidance from the expressions page was read); pickling rules for process pools; an official token-bucket description; Trio docs (read only via AnyIO); official docs showing `asyncio.timeout` inside a `TaskGroup`; PEP 525 and PEP 654 not opened; the data-model page was read in two parts and results came via WebFetch summaries.
- pytest-asyncio pages did not state a version on the docs site; version comes from PyPI only.
- Whether `asyncio.TimeoutError` is still an alias of built-in `TimeoutError` beyond the 3.11 change note on wait_for.
- No lesson.md for 1.1 existed, so names were not aligned with it.
- Added 2026-12-02: the exact error a learner sees on Python 3.11/3.12 when using `async for` over `as_completed(...)`; the docs page gives only the 3.13 version note, no error text. The lab should have the learner record the observed message.
