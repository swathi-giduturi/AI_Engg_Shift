# 1.4 Async code

**Outcome:** you can run several slow calls at the same time with a timeout, and handle one of them failing.

**Maturity:** **Established.** `asyncio` is part of the Python standard library. `TaskGroup` and `except*` have been in Python since version 3.11. The docs mark `asyncio.Timeout` and `timeout_at()` as added in 3.11, and document `asyncio.timeout()` alongside them. Two separate statements from the docs apply. (a) "The TaskGroup class provides a more modern alternative to create_task()". (b) "TaskGroup provides stronger safety guarantees than gather ... will, while gather will not, cancel the remaining scheduled tasks". ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) The docs do not call `gather` or `wait_for` an "older style". That label is the team's own observation: older tutorials use `asyncio.wait_for` plus `gather`.

**Cost note:** none. No install, no account, no API key. Every "slow call" in this lesson is a fake one made with `await asyncio.sleep(n)`.

**Python version:** 3.11 or newer. `TaskGroup` and `except*` need 3.11, and so do `asyncio.Timeout` and `timeout_at()`, which sit next to `asyncio.timeout()` in the docs. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html), [errors tutorial](https://docs.python.org/3/tutorial/errors.html))

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." In module 1, a topic supports a JD line rather than covering it alone. This topic supports R1: an agent spends most of its time waiting for slow calls, and async code is how Python waits for several of them at once.

**In real systems**

Later topics in this curriculum use async code: 1.5 (HTTP clients), 2.5 (streaming) and 5.3 (building an MCP server). In those topics, real network calls replace the `sleep` you use here. The shape of the code stays the same.

Three questions come up every time a program makes several slow calls:

1. Can they run at the same time, so the total wait is the longest call and not the sum?
2. What happens if one never answers? (You need a timeout.)
3. What happens if one fails? (You need to decide: stop everything, or keep the rest.)

This lesson answers all three.

---

## 2. Prerequisites

You need one earlier topic.

- **1.1 Python working environment.** You must be able to create a project folder, run a script, install a dependency and run a test with pytest. The lab for this topic uses all four.

Beyond that, only basic Python is assumed: functions, loops, imports and `try` / `except`.

---

## 3. Concept in plain English

We take one idea at a time.

A note on wording: the short definitions of "coroutine", "event loop" and "await" below are the content team's plain-English summaries. The facts attached to them carry a source link. Read the first Essential resource in section 10 for the official wording.

### 3.1 The problem: waiting in a line

Say you make three calls and each takes 1 second. Ordinary Python code makes them one after another. Total: about 3 seconds. But during each second your program does nothing. It only waits.

**Async code** lets the program start all three, and wait for all three at once. Total: about 1 second. You will measure this yourself in section 5.

### 3.2 Coroutine

A **coroutine function** is a function defined with `async def` instead of `def`. Calling it does **not** run it. Calling it gives you a **coroutine**: an object that represents work that has not started yet.

This is the first surprise for every beginner. If you call a coroutine function and do nothing with the result, the work never happens, and Python prints `RuntimeWarning: coroutine 'test' was never awaited`. The fix in the docs: "either await the coroutine or call the `asyncio.create_task()` function". ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))

### 3.3 `await`

`await` means "run this and wait here for its result". You can only write `await` inside an `async def` function.

`await asyncio.sleep(1)` is the fake slow call used in this lesson. It waits 1 second. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))

### 3.4 The event loop and `asyncio.run`

The **event loop** is the part of `asyncio` that runs your coroutines. You start it with `asyncio.run(main())`, where `main` is your top-level coroutine function. This is the entry point of an async program. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))

One restriction: `asyncio.run` "cannot be called when another asyncio event loop is running in the same thread." (A **thread** is a separate line of execution inside one program. This is a content-team summary.) So you call it once, at the top, and not from inside a coroutine. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))

### 3.5 Task

Awaiting coroutines one after another is still a line. To run them at the same time you need tasks.

A **task** is a coroutine that has been scheduled to run. `asyncio.create_task(coro)` wraps a coroutine in a Task and schedules it. It raises `RuntimeError` if no event loop is running. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

Two warnings about bare `create_task`:

- You must keep a reference to the task. The docs say: "Save a reference to the result of this function, to avoid a task disappearing mid-execution. The event loop only keeps weak references to tasks." ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) (A **weak reference** does not keep an object alive, so with no other reference the task can be thrown away. This gloss is a content-team summary.)
- If a task fails and nobody ever awaits it, the error is only logged as `Task exception was never retrieved`. Your program carries on as if nothing happened. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))

The next idea removes both problems.

### 3.6 TaskGroup

A **TaskGroup** is "an asynchronous context manager holding a group of tasks". (A **context manager** is an object you use with a `with` block: it does set-up on entry and clean-up on exit. An **asynchronous** one is used with `async with`. This gloss is a content-team summary.) You open it with `async with asyncio.TaskGroup() as tg:` and add tasks with `tg.create_task(...)`. "All tasks are awaited when the context manager exits." ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

In plain words: when the code leaves the `async with` block, every task in the group has finished. None can be lost, and none can fail silently.

**Cancelled** means the task is stopped before it finishes. `asyncio.CancelledError` is the exception a cancelled task receives (section 3.11 has the detail).

**The failure rule.** The first time a task in the group fails (with any exception other than `asyncio.CancelledError`), the remaining tasks in the group are cancelled, and no new tasks can be added. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

### 3.7 ExceptionGroup and `except*`

Several tasks can fail at the same time. One ordinary exception cannot describe that. So after all the tasks finish, the TaskGroup combines their exceptions "in an ExceptionGroup or BaseExceptionGroup... which is then raised." ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

An **ExceptionGroup** wraps a list of exception instances and "is an exception itself". The tutorial's code example builds one with `raise ExceptionGroup('there were problems', excs)`. ([errors tutorial](https://docs.python.org/3/tutorial/errors.html)) The content team expects a traceback to show a count such as `(2 sub-exceptions)`, but the brief does not verify that wording. Check it in the lab.

The consequence: a caller catches the group, not the bare error. If a task raises `ValueError`, then `except ValueError:` around the TaskGroup does not match. This follows from the rule above (content-team inference). The docs page only says the errors are combined into an ExceptionGroup. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

The tool for this is `except*` (say "except star"). `except* ValueError` handles only the matching exceptions inside a group, including nested groups. The rest carry on to other clauses and are re-raised. ([errors tutorial](https://docs.python.org/3/tutorial/errors.html))

Two language rules apply to `except*`. First: "A try statement can have either except or except* clauses, but not both." Second: "break, continue and return cannot appear in an except* clause." ([language reference](https://docs.python.org/3/reference/compound_stmts.html))

One exception to the rule: `KeyboardInterrupt` and `SystemExit` are re-raised as themselves, not inside a group. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

### 3.8 Timeout

A **timeout** is a limit on how long you are willing to wait.

`asyncio.timeout(delay)` returns an async context manager. `delay` is a number of seconds, or `None` for no limit. When the time runs out, it cancels the current task and turns the resulting `CancelledError` into `TimeoutError`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

One placement rule: the `TimeoutError` "can only be caught *outside* of the context manager". The `try` / `except TimeoutError` goes **around** the `async with`, not inside it. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

### 3.9 `gather`: when you want every result, even if some fail

`asyncio.gather(*aws)` also runs things at the same time. (**Awaitable**, shortened to `aws` in the docs, means anything you can `await`, such as a coroutine or a task.) Results come back as a list in the order you passed the awaitables, not in the order they finished. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

It has a switch, `return_exceptions`:

| Setting | What happens on a failure |
|---|---|
| `return_exceptions=False` (default) | The first exception goes to the code awaiting `gather`. The other awaitables "**won't be cancelled** and will continue to run." |
| `return_exceptions=True` | Exceptions are treated like successful results and placed in the result list. |

Source: [asyncio-task](https://docs.python.org/3/library/asyncio-task.html)

So the two tools make opposite choices:

- **TaskGroup:** one fails, the others are cancelled. Right for "all or nothing".
- **`gather(return_exceptions=True)`:** every call finishes and you see every result and every failure. Right for "collect what you can".

The cancel difference itself is documented. The docs say: "TaskGroup provides stronger safety guarantees than gather for scheduling a nesting of subtasks: if a task (or a subtask, a task scheduled by a task) raises an exception, TaskGroup will, while gather will not, cancel the remaining scheduled tasks." ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

The advice that pairs each tool with a job ("TaskGroup for all-or-nothing, `gather(return_exceptions=True)` for partial results") is the content team's advice, drawn from those documented behaviours. The docs do not state it.

### 3.10 Blocking code: the one thing that breaks all of this

**Blocking code** is code that holds on and does not give other tasks a turn. A long calculation is one example. The docs say: "Blocking (CPU-bound) code should not be called directly. For example, if a function performs a CPU-intensive calculation for 1 second, all concurrent asyncio Tasks and IO operations would be delayed by 1 second." ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))

(**CPU-bound** means the time is spent calculating. **IO-bound** means the time is spent waiting for something outside the program, such as a network or a disk.)

If you must call a blocking function, `await asyncio.to_thread(func, *args)` runs it in a separate thread and gives you something to await. It is meant for IO-bound blocking functions. Because of the GIL it generally does not help CPU-bound work. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

The **GIL** (global interpreter lock) lets only one thread run Python code at a time, so extra threads cannot speed up calculation. This definition is unsourced: the brief only says the GIL is why `to_thread` generally does not help CPU-bound work. It is a content-team summary.

### 3.11 Cancellation in depth (added 2026-11, deepening)

Timeouts and TaskGroups both work by cancelling tasks. So you need to know exactly what cancelling does.

**`Task.cancel(msg=None)`** "Request[s] the Task to be cancelled." It returns `False` if the task is already done or cancelled, and `True` otherwise. It is a request, not a kill. The docs say it does not guarantee cancellation, and that "suppressing cancellation completely is not common and is actively discouraged." `msg` was added in 3.9. Since 3.11 the message is "propagated from cancelled task to its awaiter". ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**How a cancel arrives.** The task gets an `asyncio.CancelledError` raised at the `await` where it is waiting. `CancelledError` "directly subclasses `BaseException`", so `except Exception:` does **not** catch it. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**The cleanup rule.** The docs say: "It is recommended that coroutines use `try/finally` blocks to robustly perform clean-up logic. In case `asyncio.CancelledError` is explicitly caught, it should generally be propagated when clean-up is complete." The official example:

```python
async def cancel_me():
    try:
        await asyncio.sleep(3600)
    except asyncio.CancelledError:
        print('cancel_me(): cancel sleep')
        raise                                  # propagate it
    finally:
        print('cancel_me(): after sleep')
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Unchanged from the official example. Source: [asyncio-task](https://docs.python.org/3/library/asyncio-task.html)

**Why you must re-raise.** The docs warn that `asyncio.TaskGroup` and `asyncio.timeout()` "are implemented using cancellation internally and might misbehave if a coroutine swallows `asyncio.CancelledError`." If your code catches it and carries on, a timeout may not fire as expected and a TaskGroup may not stop. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**`cancelling()` and `uncancel()` (3.11).** `Task.cancelling()` returns the number of pending cancellation requests: calls to `cancel()` minus calls to `uncancel()`. While it is above zero and the task still runs, `cancelled()` still returns `False`. `Task.uncancel()` lowers the count. The docs say it "isn't expected to be used by end-user code"; code that suppresses `CancelledError` "needs to call this method to remove the cancellation state." In 3.13, reaching zero rescinds a cancellation that was not yet delivered. This lesson does not use `uncancel()` in any sample. The safe habit is simple: re-raise `CancelledError`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**What a failing TaskGroup does to the code that opened it.** When the first task fails, the group cancels the other tasks. Then, if the `async with` body is still running, "the task directly containing the `async with` statement is also cancelled. The resulting `asyncio.CancelledError` will interrupt an `await`, but it will not bubble out of the containing `async with` statement." If the group is cancelled from outside and must also raise an `ExceptionGroup`, it calls the parent task's `cancel()`, so a `CancelledError` still arrives at the next `await` and "the cancellation is not lost." ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

In plain words: a failing group stops its children, interrupts its own body, and then raises the group of errors. Calling `tg.create_task()` on a group that is not active (not entered, finished, or shutting down) closes the coroutine and raises `RuntimeError`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**`TaskGroup.cancel()` exists only in Python 3.15.** It is a non-exceptional early exit. Do not use it on 3.11 to 3.14. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**`asyncio.shield(aw)`** protects `aw` from the caller being cancelled. If the outer coroutine is cancelled, the inner task keeps running, "Although its caller is still cancelled, so the 'await' expression still raises a `CancelledError`." If the inner task is cancelled from within, that also cancels the `shield()`. A coroutine passed in is wrapped in a Task, so keep a reference (the loop holds only weak references). The docs call ignoring cancellation this way "not recommended". ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**The `Timeout` object.** `async with asyncio.timeout(None) as cm:` gives you the `asyncio.Timeout` object. It has `when()` (the deadline, or `None`), `reschedule(when)` and `expired()` (true if the deadline has passed). For example `cm.reschedule(loop.time() + 10)` sets a deadline later. A `when` earlier than `loop.time()` triggers on the next loop iteration. Since 3.12, `wait_for` is implemented using `asyncio.timeout()`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

### 3.12 `as_completed` and `wait` (added 2026-11, deepening)

Sometimes you do not want to wait for all results before using the first.

A word you will meet below: a **future** is an object that will hold a result (or an exception) later. A Task is one kind of future. The docs use "futures" for things `wait()` and `as_completed()` accept. (This gloss is a content-team summary; it is not quoted from the docs, and the asyncio-future page is not in `resources.md`.) Section 3.16 meets two kinds: `asyncio.Future` and `concurrent.futures.Future`.

**`asyncio.as_completed(aws, *, timeout=None)`** runs awaitables concurrently. The result "can be iterated to obtain the results of the awaitables as they finish." As a plain iterator, each step gives a new coroutine that returns or raises the next completed result. Since 3.13 it can also be used as an async iterator, and it yields the original tasks or futures if you passed tasks, so you can match results to inputs:

```python
async for earliest in asyncio.as_completed(tasks):   # 3.13+
    result = await earliest
```

Fragment: must sit inside an `async def`; Python 3.13+. Not run by the content team.

If the timeout hits before all are done, it raises `TimeoutError` and does **not** cancel the tasks: "if a timeout occurs or the iteration is cancelled, the remaining tasks continue to run." ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**`asyncio.wait(aws, *, timeout=None, return_when=ALL_COMPLETED)`** returns two sets, `(done, pending)`. `aws` must not be empty. Passing bare coroutine objects is forbidden since 3.11, so wrap them in tasks. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

| `return_when` | `wait` returns when |
|---|---|
| `FIRST_COMPLETED` | any future finishes or is cancelled |
| `FIRST_EXCEPTION` | any future finishes by raising an exception (if none raise, same as `ALL_COMPLETED`) |
| `ALL_COMPLETED` (default) | all futures finish or are cancelled |

`wait()` "does not raise `TimeoutError`". On timeout the unfinished futures come back in `pending`. Unlike `wait_for()`, it does not cancel them. If `wait()` itself is cancelled, the futures in `aws` keep running. So the caller must cancel `pending` itself. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

### 3.13 Reading the exceptions inside an ExceptionGroup (added 2026-11, deepening)

Section 3.7 showed how to catch a group. Here is how to look inside one. ([exceptions](https://docs.python.org/3/library/exceptions.html))

- `ExceptionGroup(msg, excs)`: `msg` must be a string. It extends `Exception` and can only wrap `Exception` subclasses (otherwise `TypeError`). The wrapped items must be instances, not types ([errors tutorial](https://docs.python.org/3/tutorial/errors.html)).
- `BaseExceptionGroup(msg, excs)` can wrap anything. Its constructor returns an `ExceptionGroup` if all contents are `Exception` instances. So `except Exception` catches an `ExceptionGroup` but not a `BaseExceptionGroup`.
- `.message` is the message (read-only). `.exceptions` is a tuple of the contained exceptions (read-only). Nested groups appear as items.
- `.subgroup(condition)` returns a group with only the matching exceptions, or `None` if none match. `condition` is an exception type or tuple of types (matched like `except`), or, from 3.13, any callable that takes the exception and returns true. Nesting and `message`, `__traceback__`, `__cause__`, `__context__` and `__notes__` are preserved. Empty nested groups are left out.
- `.split(condition)` returns `(match, rest)`. `match` is `subgroup(condition)`. `rest` is the non-matching remainder.
- `.derive(excs)` builds a group with the same message. A subclass must override `derive` for `subgroup` and `split` to return the subclass. A subclass with a different constructor must override `__new__`, not `__init__`.
- `add_note(note)` (3.11) adds a string to `__notes__`. Notes show after the exception string in tracebacks. It raises `TypeError` if the note is not a string.

### 3.14 Queues and worker pools (added 2026-11, deepening)

Starting one task per item is fine for 3 calls. For 10,000 items you want a fixed number of workers pulling from a line of work. That is what `asyncio.Queue` is for. ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html))

- `asyncio.Queue(maxsize=0)` is first-in, first-out. `maxsize <= 0` means unlimited. If `maxsize > 0`, `await put()` blocks when the queue is full until a `get()` frees a slot. That gives **back-pressure**: a fast producer is slowed down by slow workers (content-team gloss). "This class is not thread safe."
- Methods: `await put(item)`, `put_nowait(item)` (raises `QueueFull`), `await get()`, `get_nowait()` (raises `QueueEmpty`), `qsize()`, `empty()`, `full()` (never true when `maxsize=0`), `task_done()`, `await join()`.
- **Accounting rule.** `join()` "Blocks until all items are received and processed." Each `get()` must be matched by one `task_done()`. `task_done()` raises `ValueError` if called more times than items were placed.
- Team advice, not from the docs: in a worker, put `task_done()` in a `finally` block and catch per-item errors. If an item raises before `task_done()`, `join()` waits forever.
- `Queue.shutdown(immediate=False)` (3.13): later `put()` raises `QueueShutDown`. With `immediate=False`, consumers drain what is left and `get()` raises `QueueShutDown` once the queue is empty. With `immediate=True` the queue is drained at once and blocked `get()` calls raise `QueueShutDown`. The docs warn that `join()` with `immediate=True` "unblocks the join even when no work has been done".
- `PriorityQueue` gives the lowest entry first (use entries like `(priority_number, data)`). `LifoQueue` gives the most recent first.

### 3.15 Async iteration, async generators and async context managers (added 2026-11, deepening)

Topic 2.5 (streaming) depends on this. Streamed model output arrives piece by piece, and you read it with `async for`.

- `async for`, `async with` and `await` "can only be used in the body of a coroutine function". Using `async for` or `async with` outside one is a `SyntaxError`. ([compound statements](https://docs.python.org/3/reference/compound_stmts.html))
- **Async iterator protocol.** `__aiter__(self)` must return an asynchronous iterator (since 3.7 anything else gives `TypeError`). `__anext__(self)` "Must return an awaitable resulting in a next value" and "Should raise a `StopAsyncIteration` error when the iteration is over." ([data model](https://docs.python.org/3/reference/datamodel.html))
- `async for x in it:` is equivalent to calling `it.__aiter__()`, then `await iter.__anext__()` in a loop until `StopAsyncIteration`. ([compound statements](https://docs.python.org/3/reference/compound_stmts.html))
- **Async generator.** An `async def` that contains `yield` is an asynchronous generator function. Calling it returns an async generator object, normally consumed with `async for`. `yield from` is a syntax error inside it. `__anext__()` resumes it with `None`; `asend(value)` resumes it with `value`. ([expressions](https://docs.python.org/3/reference/expressions.html))
- **Failure mode: early exit.** If an async generator stops early (by `break`, caller cancellation or an exception), its async cleanup "may raise exceptions or access context variables in an unexpected context", possibly after the tasks it depends on are gone. "the caller must explicitly close the async generator by calling `aclose()`." ([expressions](https://docs.python.org/3/reference/expressions.html))
- **`contextlib.aclosing(thing)`** (3.10) is an async context manager that calls `await thing.aclose()` on exit. The docs say this runs the generator's exit code in the same context as its iterations. ([contextlib](https://docs.python.org/3/library/contextlib.html))
- **Async context manager protocol.** `__aenter__(self)` and `__aexit__(self, exc_type, exc_value, traceback)` must both return awaitables, so they may suspend. `async with` awaits `__aenter__`, runs the body, then awaits `__aexit__(*sys.exc_info())` on error (re-raising if it returns a falsy value) or `__aexit__(None, None, None)` otherwise. ([data model](https://docs.python.org/3/reference/datamodel.html), [compound statements](https://docs.python.org/3/reference/compound_stmts.html))
- **`@contextlib.asynccontextmanager`** "must be applied to an asynchronous generator function". Code before `yield` is setup. A `try/finally` around `yield` guarantees cleanup. Since 3.10 it also works as a decorator. ([contextlib](https://docs.python.org/3/library/contextlib.html))
- **`contextlib.AsyncExitStack`** combines sync and async context managers and coroutine cleanups: `await stack.enter_async_context(cm)`, `stack.push_async_callback(cb, *args)`, `await stack.aclose()`. (`close()` is not implemented.) `contextlib.AbstractAsyncContextManager` is the abstract base class for classes with `__aenter__`/`__aexit__`; its default `__aenter__` returns `self`. ([contextlib](https://docs.python.org/3/library/contextlib.html))

### 3.16 Bridging sync and async, and where a loop already runs (added 2026-11, deepening)

- **`asyncio.Runner(*, debug=None, loop_factory=None)`** (3.11) is a context manager for several top-level calls in one loop and one `contextvars.Context`. It has `runner.run(coro, *, context=None)`, `close()` and `get_loop()`, and is lazily initialised. `close()` finalizes async generators, shuts down the default executor and closes the loop. `asyncio.run()` and `Runner.run()` both "cannot be called when another asyncio event loop is running in the same thread." ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))
- **Not verified:** the exact `RuntimeError` text for that case, and any official guidance for notebooks (Jupyter) or `nest_asyncio`. The docs page gives neither. Inside a running loop, use `await`, as in mistake 10.
- **Threads.** "While a Task is running in the event loop, no other Tasks can run in the same thread." "Almost all asyncio objects are not thread safe." ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))
- **`asyncio.run_coroutine_threadsafe(coro, loop)`** (3.5.1) submits a coroutine to a loop from another OS thread (a thread run by the operating system; content-team gloss) and returns a `concurrent.futures.Future`. Unlike other asyncio functions "this function requires the loop argument to be passed explicitly." The documented pattern: call `future.result(timeout)` and, on `TimeoutError`, call `future.cancel()`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- **`loop.call_soon_threadsafe(callback, *args, context=None)`** must be used to schedule a callback from another thread, for example `loop.call_soon_threadsafe(fut.cancel)`. It raises `RuntimeError` if the loop is closed. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html), [asyncio-eventloop](https://docs.python.org/3/library/asyncio-eventloop.html))
- **Debug mode** makes many non-threadsafe APIs (such as `loop.call_soon()` and `loop.call_at()`) raise an exception when called from the wrong thread. The exact message was not on the page. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))
- **`loop.run_in_executor(executor, func, *args)`** returns an `asyncio.Future`. `executor` is a `concurrent.futures.Executor`, or `None` for the default executor: a lazily created `ThreadPoolExecutor`, set with `loop.set_default_executor()` (since 3.11 it must be a `ThreadPoolExecutor`). Keyword arguments need `functools.partial()`. ([asyncio-eventloop](https://docs.python.org/3/library/asyncio-eventloop.html))
- **Process pools.** The `if __name__ == '__main__':` guard "is required" for `ProcessPoolExecutor`. The docs say "There is currently no way to schedule coroutines or callbacks directly from a different process". Use `run_in_executor` with a `ProcessPoolExecutor`, or the subprocess APIs. (**Pickling** is turning a Python object into bytes so it can be sent to another process; content-team summary.) The docs pages used here did not state the pickling rules, so this lesson does not teach them. Network logging can also block the loop, so use a separate thread for log handling. ([asyncio-eventloop](https://docs.python.org/3/library/asyncio-eventloop.html), [asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))

### 3.17 contextvars: per-request context (added 2026-11, deepening)

A **context variable** holds a value that is different for each task, without passing it through every function. Typical use: a request id for logging and tracing. ([contextvars](https://docs.python.org/3/library/contextvars.html))

- `contextvars.ContextVar(name[, *, default])`. `get()` returns the value, else the method default, else the variable default, else raises `LookupError`. `set(value)` returns a `Token`. `reset(token)` restores the previous value, and a token cannot be used twice.
- "Context Variables should be created at the top module level and never in closures."
- `create_task(coro, *, context=None)`: "The current context copy is created when no context is provided". The Task copies the current context and runs the coroutine in the copy. So a `set()` inside one task is not seen by its siblings. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) The official example sets a `ContextVar` for a client address in a request handler and reads it in nested code. ([contextvars](https://docs.python.org/3/library/contextvars.html))
- `contextvars.copy_context()` returns a copy. `Context.run(callable, *args, **kwargs)` runs inside it.

### 3.18 Locks, events, conditions and race conditions (added 2026-11, deepening)

"While a Task is running in the event loop, no other Tasks can run in the same thread" and a task is suspended only at an `await` ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html)). The content team's conclusion from that: a read-modify-write on shared state is safe only if there is **no `await` between the read and the write**. If an `await` sits between them, another task can change the state in the gap. That is a **race condition**. Put a `Lock` around any sequence that spans an `await`.

All asyncio primitives are not thread-safe, and their methods take no `timeout` argument; use `asyncio.wait_for()`. ([asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html))

| Primitive | What it does |
|---|---|
| `asyncio.Lock` | One holder at a time. `async with lock:` is preferred. `acquire()` is fair (first waiter proceeds). `release()` on an unlocked lock raises `RuntimeError`. `locked()` tells you the state. |
| `asyncio.Event` | A flag, starting false. `await wait()` blocks until it is set. `set()` wakes all waiters. `clear()` resets. `is_set()` reads it. |
| `asyncio.Condition(lock=None)` | "combines the functionality of an Event and a Lock". `wait()`, `notify(n=1)` and `notify_all()` need the lock held, or `RuntimeError`. A waiter "may return from this call spuriously", so re-check the state or use `await cond.wait_for(predicate)`. |
| `asyncio.BoundedSemaphore(value=1)` | Like `Semaphore`, but `release()` raises `ValueError` if it would raise the counter above the initial value. Plain `Semaphore` allows extra `release()` calls. |
| `asyncio.Barrier(parties)` (3.11) | Blocks until `parties` tasks are waiting. `BrokenBarrierError` (a subclass of `RuntimeError`) on reset or abort. |

Source: [asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html)

**A small `Condition` example (added 2026-11, deepening).** One task changes shared state and wakes the others. Consumers wait until a test on that state is true. Built by the content team from the documented `Condition` facts in the table; it is not a docs example.

```python
import asyncio

async def consumer(name, cond, state):
    async with cond:                              # lock must be held
        await cond.wait_for(lambda: state["ready"])   # re-checks the test
        print(name, "saw ready")

async def producer(cond, state):
    await asyncio.sleep(0.1)
    async with cond:                              # lock held for set + notify
        state["ready"] = True
        cond.notify_all()                         # wake every waiter

async def main():
    cond = asyncio.Condition()
    state = {"ready": False}
    async with asyncio.TaskGroup() as tg:
        tg.create_task(consumer("c1", cond, state))
        tg.create_task(consumer("c2", cond, state))
        tg.create_task(producer(cond, state))

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Source for the facts used: [asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html)

- `async with cond:` takes the lock. `wait()`, `notify()` and `notify_all()` raise `RuntimeError` without it.
- `wait_for(predicate)` covers the documented spurious return: it keeps checking the state.
- Expected: both consumers print `saw ready` after about 0.1 s. That is the content team's expectation. Failure mode to try: remove `async with cond:` around `notify_all()` and read the error. Expect `RuntimeError`, but record what you see.
- The matching lab sub-step has not been added: `lab.md` is outside this edit's scope.

### 3.19 Concurrency cap versus rate limit (added 2026-11, deepening)

A semaphore limits **how many calls run at once**. A rate limit is **how many calls may start per unit of time**. The semaphore docs describe only a counter and say nothing about requests per second. So a semaphore alone does not enforce a per-second limit: fast calls free their slot quickly and the next ones start at once. (This is the content team's reading; the page is silent.) ([asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html))

`aiolimiter` is a third-party package for the rate side. Section 6 shows it.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant R as asyncio.run
    participant M as main()
    participant G as TaskGroup
    participant A as task a
    participant B as task b
    participant C as task c

    R->>M: run the top-level coroutine
    M->>G: async with asyncio.TaskGroup() as tg
    M->>G: tg.create_task(...) three times
    G->>A: scheduled
    G->>B: scheduled
    G->>C: scheduled
    Note over M,G: main reaches the end of the block and waits
    Note over A,C: all three wait at the same time
    A-->>G: result
    B-->>G: result
    C-->>G: result
    G-->>M: block exits, all tasks are finished
    M-->>R: main returns
```

### The failure path

```text
task b raises ValueError
        |
        v
TaskGroup cancels task a and task c      (first failure cancels the rest)
        |
        v
TaskGroup waits until all tasks have finished
        |
        v
TaskGroup raises ExceptionGroup containing the ValueError
        |
        v
caller's  except* ValueError  handles it
```

Source for each arrow: [asyncio-task](https://docs.python.org/3/library/asyncio-task.html), and for the last one [errors tutorial](https://docs.python.org/3/tutorial/errors.html).

### Step by step: the happy path

1. **`asyncio.run(main())` starts the program.** It runs the top-level `main()` coroutine. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))
2. **`main` opens a TaskGroup** with `async with asyncio.TaskGroup() as tg:`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
3. **`main` adds three tasks** with `tg.create_task(...)`. Each call wraps a coroutine in a Task and schedules it. `main` keeps each returned task in a variable. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
4. **`main` reaches the end of the `async with` block.** The block does not exit yet. All tasks are awaited when the context manager exits. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
5. **The three tasks wait at the same time.** Each one is inside its own `await asyncio.sleep(1)`.
6. **All three finish.** The block exits.
7. **`main` reads the results** with `task.result()`, as the official example does. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

### Step by step: one task fails

1. Steps 1 to 5 are the same.
2. **One task raises an exception.** This is the first failure in the group.
3. **The TaskGroup cancels the remaining tasks.** No new tasks can be added. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
4. **After all tasks finish, the TaskGroup raises an ExceptionGroup** that holds the non-cancellation exceptions. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
5. **The caller handles it with `except*`.** ([errors tutorial](https://docs.python.org/3/tutorial/errors.html))

### Step by step: a timeout fires

1. **Code enters `async with asyncio.timeout(2):`.** A 2-second limit starts.
2. **The work inside is still running when the limit is reached.**
3. **The timeout cancels the current task.** ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
4. **The timeout turns the `CancelledError` into `TimeoutError`.** ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
5. **An `except TimeoutError` placed outside the `async with` catches it.** ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

### Internals: what cancellation does inside a TaskGroup (added 2026-11, deepening)

```text
task b raises ValueError (first non-CancelledError failure)
   |
   +--> group cancels tasks a and c           -> CancelledError raised at their awaits
   |        a: try/finally runs cleanup, CancelledError propagates (re-raised)
   |
   +--> group cancels the task that holds the `async with` body (if body still running)
   |        -> CancelledError interrupts an await in the body,
   |           but does not bubble out of the `async with`
   v
all tasks finished  -->  ExceptionGroup([ValueError]) raised after the block
```

Source: [asyncio-task](https://docs.python.org/3/library/asyncio-task.html)

### Step by step: a worker pool (added 2026-11, deepening)

1. **Create a `Queue`** and put the work items in it. ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html))
2. **Start N worker tasks** with `asyncio.create_task`. Keep the tasks in a list.
3. **Each worker loops:** `await queue.get()`, do the work, then `queue.task_done()`.
4. **The main coroutine awaits `queue.join()`.** It returns when every item has been received and processed.
5. **Cancel the workers.** They are stuck in `while True` at `await queue.get()`, so call `task.cancel()` on each.
6. **`await asyncio.gather(*tasks, return_exceptions=True)`** so the cancellations are collected, not raised. This is the official pattern. ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html))

### Step by step: an async generator that is abandoned early (added 2026-11, deepening)

1. The caller runs `async for value in gen():` and hits `break`.
2. The generator is left suspended at its `yield`. Its cleanup has not run.
3. Without `aclosing`, cleanup runs later, in an unexpected context, perhaps after the tasks it needs are gone.
4. With `async with aclosing(gen()) as values:`, the exit of the block awaits `aclose()`, so the generator's cleanup runs right there. ([expressions](https://docs.python.org/3/reference/expressions.html), [contextlib](https://docs.python.org/3/library/contextlib.html))

---

## 5. Small working example

Three short samples. Each builds on the one before. Put them in separate files, or run them one at a time.

All three use the same fake slow call, `slow_call`. It waits, then either returns a string or raises `ValueError`. The official examples use placeholder names (`some_coro`, `long_running_task`) that the docs do not define, so we define our own.

### Sample A — three calls at the same time (learning prototype)

```python
import asyncio
import time

async def slow_call(name, seconds, fail=False):
    await asyncio.sleep(seconds)          # stand-in for a real slow call
    if fail:
        raise ValueError(f"{name} failed")
    return f"{name} done"

async def main():
    start = time.perf_counter()
    async with asyncio.TaskGroup() as tg:
        task1 = tg.create_task(slow_call("a", 1))
        task2 = tg.create_task(slow_call("b", 1))
        task3 = tg.create_task(slow_call("c", 1))
    print(task1.result(), task2.result(), task3.result())
    print(f"Elapsed: {time.perf_counter() - start:.1f}s")

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the official TaskGroup example. What we changed: the docs' placeholders `some_coro(...)` and `another_coro(...)` became our `slow_call`, we added a third task, and we added the timing lines. Source: [asyncio-task](https://docs.python.org/3/library/asyncio-task.html)

**What each important part does**

- `async def slow_call` makes a coroutine function. Calling it returns a coroutine and runs nothing yet (section 3.2).
- `await asyncio.sleep(seconds)` is the fake slow call. A real network call will replace it in topic 1.5.
- `async with asyncio.TaskGroup() as tg:` opens the group. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `tg.create_task(...)` adds a task to the group and schedules it. We keep each task in a variable so that we can read its result later. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- The `print` lines are **outside** the block on purpose. Once the block has exited, all tasks have been awaited, so `task.result()` is ready. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `time.perf_counter()` returns a clock reading in seconds. Subtracting two readings gives the elapsed time. (Content-team gloss.) `f"{... :.1f}"` prints a number with one digit after the decimal point. The point to check in the lab: three 1-second calls should take about 1 second, not 3. This expectation is the content team's, not a measured result.
- `asyncio.run(main())` is the entry point. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))

### Sample B — one call fails, and the whole group has a time limit (learning prototype)

Replace `main` from Sample A with this. Keep `slow_call` and the imports.

```python
async def fetch_all():
    async with asyncio.TaskGroup() as tg:
        task1 = tg.create_task(slow_call("a", 1))
        task2 = tg.create_task(slow_call("b", 0.5, fail=True))
        task3 = tg.create_task(slow_call("c", 1))
    return [task1.result(), task2.result(), task3.result()]

async def main():
    try:
        async with asyncio.timeout(2):
            results = await fetch_all()
        print(results)
    except TimeoutError:
        print("The calls timed out, but we've handled it.")
    except* ValueError as group:
        print(f"At least one call failed: {group!r}")

    print("This statement will run regardless.")

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

**Stop: this sample has a deliberate fault for you to find.** Python does not let one `try` statement mix `except` and `except*` clauses: "A try statement can have either except or except* clauses, but not both." ([language reference](https://docs.python.org/3/reference/compound_stmts.html)) So this file will not start. Run it in the lab and read the error. The corrected `main` is below. We show the broken form first because it is the natural thing to write.

```python
async def main():
    try:
        try:
            async with asyncio.timeout(2):
                results = await fetch_all()
            print(results)
        except* ValueError as group:
            print(f"At least one call failed: {group!r}")
    except TimeoutError:
        print("The calls timed out, but we've handled it.")

    print("This statement will run regardless.")

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the official timeout example and the official `except*` tutorial example. What we changed: the docs' placeholder `long_running_task()` became `fetch_all()`, the limit became 2 seconds, and the `except*` clause handles `ValueError` in an inner `try`. Sources: [asyncio-task](https://docs.python.org/3/library/asyncio-task.html), [errors tutorial](https://docs.python.org/3/tutorial/errors.html), [language reference](https://docs.python.org/3/reference/compound_stmts.html)

**What each important part does**

- `slow_call("b", 0.5, fail=True)` fails after half a second, while `a` and `c` are still waiting.
- That failure is the first in the group. The TaskGroup cancels `a` and `c`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- The TaskGroup then raises an `ExceptionGroup`, so the `return` line in `fetch_all` is never reached. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `except* ValueError as group` handles the `ValueError` inside the group. A plain `except ValueError` here would miss it, because what arrives is the group. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html), [errors tutorial](https://docs.python.org/3/tutorial/errors.html))
- `{group!r}` inside an f-string prints the repr (the developer-facing text form) of the group itself. To pull the individual exceptions out of a group, use `.exceptions`, `.subgroup()` or `.split()` (section 3.13); Sample D shows them.
- `async with asyncio.timeout(2):` puts a 2-second limit on everything inside. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `except TimeoutError` sits outside the `async with asyncio.timeout(...)`. That is the only place it can be caught. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**To check in the lab, because the brief does not state it:** what exactly reaches `main` when the timeout fires while the TaskGroup is still waiting. Test it by setting the limit to `0.2` and removing `fail=True`. The content team expects the "timed out" line. A separate check run on Python 3.12 (recorded in `code-check.md`, not an official source) printed that line, with elapsed time about 0.2s. The docs do not describe this case, so treat it as observed behaviour. Sample E below puts a timeout inside a TaskGroup in both places.

### Sample C — keep the partial results (learning prototype)

Sample B throws away the work of `a` and `c`. Often you want the opposite: every call gets its own time limit, and one failure must not cost you the others. Replace `fetch_all` and `main` with this.

```python
async def safe_call(name, seconds, limit, fail=False):
    try:
        async with asyncio.timeout(limit):
            value = await slow_call(name, seconds, fail)
        return {"name": name, "ok": True, "value": value}
    except TimeoutError:
        return {"name": name, "ok": False, "error": f"timed out after {limit}s"}
    except ValueError as exc:
        return {"name": name, "ok": False, "error": str(exc)}

async def main():
    results = await asyncio.gather(
        safe_call("a", 1, limit=2),
        safe_call("b", 1, limit=2, fail=True),
        safe_call("c", 5, limit=2),
        return_exceptions=True,
    )
    for result in results:
        print(result)

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Built by the content team from the official timeout example and the documented behaviour of `gather`. There is no single docs example for this sample. Source: [asyncio-task](https://docs.python.org/3/library/asyncio-task.html)

**What each important part does**

- `safe_call` wraps one slow call. It always returns a dictionary and says clearly whether the call worked. Returning a clear error record instead of failing silently is the content team's design advice, not a statement from the docs.
- `async with asyncio.timeout(limit):` gives each call its own limit. Call `c` needs 5 seconds and has 2, so it should time out. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `except TimeoutError` is outside the `async with`, as the rule requires. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `except ValueError` is an ordinary `except` here, and that is correct. No TaskGroup sits between `slow_call` and this `try`, so no ExceptionGroup is involved.
- `asyncio.gather(...)` runs the three awaitables concurrently. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `return_exceptions=True` is the safety net. If `safe_call` raises something we did not plan for, the exception is placed in the result list instead of being raised. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- The results come back in the order `a`, `b`, `c`, the order they were passed in, whichever finished first. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**What these prototypes do not do**

- They do not limit how many calls run at once (section 6 covers this).
- They do not retry a failed call. Topic 2.4 covers retries.
- In Sample C, a result in the list could be an exception object rather than a dictionary. The loop only prints it. Real code must check for that.

### Sample D — read the exceptions inside a group (learning prototype) (added 2026-11, deepening)

This uses only `ExceptionGroup`, so you can run it without asyncio. It is built from the documented members in section 3.13.

```python
excs = [ValueError("a"), TypeError("b"), ValueError("c")]
group = ExceptionGroup("there were problems", excs)   # instances, not types

print(group.message)                  # there were problems
print(group.exceptions)               # tuple of the three exceptions

match, rest = group.split(ValueError)
print(match.exceptions)               # the two ValueError items
print(rest.exceptions)                # the TypeError item

only_type = group.subgroup(TypeError)
print(only_type.exceptions)
print(group.subgroup(KeyError))       # None: nothing matched

try:
    raise group
except* ValueError as eg:
    print("handled", [str(e) for e in eg.exceptions])
```

Not run by the content team — you will run and verify it in the lab.

Built from the documented `message`, `exceptions`, `split` and `subgroup` members and the tutorial's `except*`. Sources: [exceptions](https://docs.python.org/3/library/exceptions.html), [errors tutorial](https://docs.python.org/3/tutorial/errors.html)

- `ExceptionGroup("...", excs)` needs a string message and exception **instances**.
- `split(ValueError)` gives `(match, rest)`. Both are groups. `subgroup` returns `None` when nothing matches.
- The last `try` ends with an unhandled `TypeError` inside the group. `except* ValueError` handles the two `ValueError`s, and the rest is re-raised, so the script ends with a traceback for the `TypeError`. That is the documented behaviour of `except*` (the rest propagate). Add a second `except* TypeError` clause to handle it too.

### Sample E — a timeout inside a TaskGroup, in two places (learning prototype) (added 2026-11, deepening)

This answers the question left open under Sample B. It is composed by the content team from the documented behaviour of `TaskGroup`, `asyncio.timeout()` and `except*`. It is not a docs example.

```python
import asyncio

async def call(n):                           # child with its own deadline
    try:
        async with asyncio.timeout(2):
            await asyncio.sleep(n)
            return n
    except TimeoutError:
        return None                          # one slow call does not cancel siblings

async def main():
    try:
        try:
            async with asyncio.timeout(5):   # whole-group deadline
                async with asyncio.TaskGroup() as tg:
                    ts = [tg.create_task(call(n)) for n in (1, 3)]
            print([t.result() for t in ts])  # [1, None]
        except* ValueError as eg:            # child failures arrive as a group
            print(eg.exceptions)
    except TimeoutError:                     # separate try: except and except* cannot mix
        print("group deadline hit")

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

- **Timeout inside each child** (`call`): the 3-second call times out alone after 2 seconds. It returns `None`, so it is not a failure, and the group is not cancelled.
- **Timeout outside the group** (`asyncio.timeout(5)`): one shared deadline. On expiry the children are cancelled and `TimeoutError` appears outside the `async with asyncio.timeout`.
- The two `try` statements are separate because one `try` cannot hold both `except` and `except*`. ([compound statements](https://docs.python.org/3/reference/compound_stmts.html))
- Expected output `[1, None]` is the content team's expectation; the lab will confirm it.

### Sample F — a bounded worker pool with per-item errors (learning prototype) (added 2026-11, deepening)

Based on the official worker-pool example. We changed it so a failing item cannot hang `join()`: `task_done()` is in a `finally` block, and the queue is bounded.

```python
import asyncio

async def worker(name, queue, results):
    while True:
        n = await queue.get()
        try:
            await asyncio.sleep(0.1)
            if n == 3:
                raise ValueError(f"item {n} failed")
            results.append((n, "ok"))
        except ValueError as exc:
            results.append((n, str(exc)))
        finally:
            queue.task_done()                # always, or join() hangs

async def main():
    queue = asyncio.Queue(maxsize=2)         # back-pressure on the producer
    results = []
    workers = [asyncio.create_task(worker(f"w{i}", queue, results))
               for i in range(3)]
    for n in range(6):
        await queue.put(n)                   # blocks while the queue is full
    await queue.join()
    for w in workers:
        w.cancel()
    await asyncio.gather(*workers, return_exceptions=True)
    print(sorted(results))

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Sources: [asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html). The `finally` advice and the bounded queue are the content team's advice.

- `await queue.put(n)` blocks when two items are waiting, so the producer cannot run far ahead.
- `except ValueError` is an ordinary `except` because no TaskGroup is involved.
- `queue.task_done()` in `finally` runs even when the item fails.
- Cancelling the workers raises `CancelledError` inside each, which is not caught by `except ValueError`, so they stop. `gather(..., return_exceptions=True)` collects the cancellations.

### Sample G — an async generator, closed safely (learning prototype) (added 2026-11, deepening)

```python
import asyncio
from contextlib import aclosing, asynccontextmanager

async def numbers():                         # async generator: async def + yield
    try:
        for i in range(100):
            await asyncio.sleep(0.01)
            yield i
    finally:
        print("numbers: cleanup ran")

@asynccontextmanager
async def connection():
    print("open")                            # setup before yield
    try:
        yield "conn"
    finally:
        print("close")                       # guaranteed cleanup

async def main():
    async with connection() as conn:
        async with aclosing(numbers()) as values:
            async for value in values:
                if value == 3:
                    break                    # early exit
    print("done", conn)

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Built from the contextlib examples for `aclosing` and `asynccontextmanager`. Sources: [contextlib](https://docs.python.org/3/library/contextlib.html), [expressions](https://docs.python.org/3/reference/expressions.html)

- `numbers` is an async generator. `async for` drives it with `__anext__`.
- `break` leaves it suspended. Leaving the `aclosing` block awaits `aclose()`, so the `finally` runs at that point.
- `connection` is written with `@asynccontextmanager` instead of a class with `__aenter__`/`__aexit__`.

### Sample H — a blocking function and a CPU-bound function, off the loop (learning prototype) (added 2026-11, deepening)

Based on the official `run_in_executor` example. We removed the `InterpreterPoolExecutor` option and replaced the file read so it runs on any system.

```python
import asyncio
import concurrent.futures
import time

def blocking_io():
    time.sleep(1)                            # stands in for a blocking IO call
    return "io done"

def cpu_bound():
    return sum(i * i for i in range(10 ** 7))

async def main():
    loop = asyncio.get_running_loop()
    results = await asyncio.gather(
        loop.run_in_executor(None, blocking_io),          # default thread pool
        asyncio.to_thread(blocking_io),                   # same idea, shorter
    )
    print(results)                           # about 1 s total, not 2
    with concurrent.futures.ProcessPoolExecutor() as pool:
        print(await loop.run_in_executor(pool, cpu_bound))

if __name__ == '__main__':                   # required for ProcessPoolExecutor
    asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Source: [asyncio-eventloop](https://docs.python.org/3/library/asyncio-eventloop.html) (the official version reads `/dev/urandom`, which is Unix and macOS only; ours uses `time.sleep` in a thread so it is portable). The "about 1 s" figure is the content team's expectation.

- `time.sleep` is safe here because it runs in a worker thread, not on the loop.
- `loop.run_in_executor(None, f)` uses the default `ThreadPoolExecutor`.
- The process pool gets the CPU-bound function. The `__main__` guard is required, as the docs say.

### Sample I — a thread submits work to the loop (learning prototype) (added 2026-11, deepening)

Based on the `run_coroutine_threadsafe` fragment in the asyncio-dev docs. The docs assume `loop` is the main thread's loop; here we show how to get it.

```python
import asyncio
import threading

async def coro_func():
    return await asyncio.sleep(1, 42)

def other_thread(loop):
    future = asyncio.run_coroutine_threadsafe(coro_func(), loop)
    print("from thread:", future.result(timeout=5))

async def main():
    loop = asyncio.get_running_loop()        # pass the loop explicitly
    t = threading.Thread(target=other_thread, args=(loop,))
    t.start()
    await asyncio.to_thread(t.join)          # keep the loop free while waiting

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Source: [asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html) and [asyncio-task](https://docs.python.org/3/library/asyncio-task.html). The `to_thread(t.join)` wait and the `threading` set-up are the content team's additions. The loop must stay free so it can run `coro_func`; a blocking `t.join()` would block it.

---

## 6. Real-world use

The skeleton stays the same in production. `slow_call` becomes a real network call, and a few things are added around it.

**Limit how many calls run at once**

A real API has a rate limit (a cap on how many requests it accepts in a given time; content-team summary). Starting 500 calls at once is a good way to hit it. A **semaphore** is a counter that caps how many tasks are inside a block at the same time. `asyncio.Semaphore(value=1)` holds an internal counter. `acquire()` decreases it and `release()` increases it. It never goes below zero, and `acquire()` blocks when it is at zero. The preferred use is `async with sem:`. ([asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html))

```python
sem = asyncio.Semaphore(2)        # at most 2 calls inside the block at once

async def limited_call(name):
    async with sem:
        return await slow_call(name, 1)
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Built by the content team from the documented `async with sem:` usage. Source: [asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html)

Two cautions from the docs: a semaphore is "Not thread-safe", and a starting value below zero raises `ValueError`. ([asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html)) Using a semaphore as a habit for rate-limited APIs is the content team's advice. A semaphore caps calls in flight, not calls per second; see section 3.19 and step 24 for a rate limiter.

**Keep blocking code off the event loop**

- A blocking IO function goes through `await asyncio.to_thread(func, *args)`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- `loop.run_in_executor(executor, func, *args)` is the lower-level route. The docs' comments say file operations such as logging can block the loop and should run in a thread pool, and CPU-bound work should run in a process pool. (A **thread pool** is a set of ready-made threads that run jobs for you. A **process pool** is the same idea with separate processes, each a separate running copy of Python. Both glosses are content-team summaries.) ([asyncio-eventloop](https://docs.python.org/3/library/asyncio-eventloop.html))

**Use deadlines, not only durations**

`asyncio.timeout_at(when)` works like `asyncio.timeout` but takes an absolute deadline, for example `loop.time() + 20`. Timeout context managers "can be safely nested", so a per-call limit can sit inside an overall limit. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**Turn on debug mode while developing**

Debug mode logs callbacks that take longer than 100 ms (`loop.slow_callback_duration`) and adds creation tracebacks to warnings. That makes blocking code and never-awaited coroutines easy to find. Turn it on with any of these: the environment variable `PYTHONASYNCIODEBUG=1`, Python Development Mode, `asyncio.run(main(), debug=True)`, or `loop.set_debug()`. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))

**Rate limits: use a semaphore and a limiter together (added 2026-11, deepening)**

The semaphore above caps calls in flight. It does not cap calls per second (section 3.19). For that, `aiolimiter.AsyncLimiter(max_rate, time_period=60)` is "A leaky bucket rate limiter" for asyncio. `async with limiter:` limits entries to `max_rate` per `time_period` seconds. Its capacity allows a burst up to `max_rate`. For no bursts, use `max_rate=1` and set `time_period` to the minimum gap. Install with `pip install aiolimiter`; it needs Python 3.10+, and PyPI showed 1.3.0 on 2026-11-27. ([aiolimiter docs](https://aiolimiter.readthedocs.io/en/latest/), [PyPI](https://pypi.org/project/aiolimiter/))

```python
import asyncio
from aiolimiter import AsyncLimiter

limiter = AsyncLimiter(5, 1)       # at most 5 entries per 1 second
sem = asyncio.Semaphore(3)         # and at most 3 in flight

async def limited_call(name):
    async with sem:                # cap on calls in flight
        async with limiter:        # cap on start rate
            return await slow_call(name, 1)
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Combines the documented `async with limiter:` usage with the semaphore snippet above. The nesting order is the content team's choice. Whether a leaky bucket differs from a token bucket was not verified, so do not treat them as identical. Source: [aiolimiter docs](https://aiolimiter.readthedocs.io/en/latest/)

**Pass request context without passing arguments (added 2026-11, deepening)**

Create a `ContextVar` at module level (never in a closure). Set it at the start of a request. Every task created afterwards gets a copy of the context, so nested code can read the request id for logs and traces. Each task's `set()` stays inside its own copy. ([contextvars](https://docs.python.org/3/library/contextvars.html), [asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

```python
import asyncio
import contextvars

request_id = contextvars.ContextVar("request_id")     # module level

async def log(msg):
    print(request_id.get(), msg)

async def handle(rid):
    token = request_id.set(rid)
    try:
        await asyncio.sleep(0.1)
        await log("handled")
    finally:
        request_id.reset(token)

async def main():
    async with asyncio.TaskGroup() as tg:
        tg.create_task(handle("r1"))
        tg.create_task(handle("r2"))

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Built from the documented `ContextVar` API (`get`, `set`, `reset`). Expected output: `r1 handled` and `r2 handled`, each with its own id. Source: [contextvars](https://docs.python.org/3/library/contextvars.html)

**Design habits (content-team advice, not from the docs)**

- Return a clear error record from a failed call instead of failing silently.
- In a worker pool, catch per-item errors and call `task_done()` in `finally`.
- Wrap async generators that may be abandoned early in `aclosing()`.
- Do not use `uncancel()` in your own code. Re-raise `CancelledError`.
- Stay on standard-library asyncio for this course. AnyIO (section 7) is optional enrichment.

**Test async code**

pytest (topic 1.1) needs a plugin to run `async def` tests.

- Install: `pip install pytest-asyncio`. The latest stable version on PyPI when the brief was built (2026-11-25) was 1.5.0, which requires Python 3.10 or newer. ([PyPI](https://pypi.org/project/pytest-asyncio/))
- Mark a test with `@pytest.mark.asyncio` on an `async def` test function. ([pytest-asyncio](https://pytest-asyncio.readthedocs.io/en/stable/))
- `asyncio_mode` is set with `--asyncio-mode` or under `[tool.pytest.ini_options]`. Strict mode is the default and runs only tests that carry the `asyncio` marker. Auto mode adds the marker to all async tests. The docs say it is "meant for projects that use asyncio as their only async library", and that it "makes for the simplest test and fixture configuration and is the recommended default". ([pytest-asyncio concepts](https://pytest-asyncio.readthedocs.io/en/stable/concepts.html))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Async does not make calculation faster.** It helps when the time is spent waiting. A 1-second CPU-intensive calculation delays every other task and IO operation by 1 second. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))
- **`to_thread` is not a fix for CPU-bound work.** Because of the GIL (section 3.10) it generally does not help there. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- **One event loop per thread at a time.** `asyncio.run` cannot be called while another loop is running in the same thread. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))
- **A timeout is not always exact.** `wait_for` waits for the cancellation to finish, so the total wait may be longer than the timeout. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- **Version floor.** `TaskGroup` and `except*` need Python 3.11. The docs mark `asyncio.Timeout` and `timeout_at()` as added in 3.11, and `timeout()` is documented with them. `to_thread` needs 3.9. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**Alternatives**

| Tool | What it does | Trade-off | Maturity |
|---|---|---|---|
| `asyncio.TaskGroup` + `asyncio.timeout` | Runs tasks together; first failure cancels the rest; errors arrive as an ExceptionGroup. | You lose the other tasks' work on a failure. You must use `except*`. | Established (3.11+). The docs say TaskGroup is "a more modern alternative to create_task()" and "provides stronger safety guarantees than gather". |
| `asyncio.gather(return_exceptions=True)` | Runs awaitables together; failures come back in the result list, in input order. | You must inspect every result yourself. Nothing is cancelled for you. | Established |
| `asyncio.gather()` with the default | First exception goes to the awaiter. | The other awaitables are **not** cancelled and keep running. Easy to leak work. | Established. The docs say TaskGroup, unlike gather, will cancel the remaining scheduled tasks. "Older tutorials use it" is the team's own observation. |
| `asyncio.wait_for(aw, timeout)` | Timeout for one awaitable. On timeout it cancels `aw` and raises `TimeoutError`. Wrap in `shield()` to prevent the cancel. | Total wait may exceed the timeout. Since 3.11 it raises the built-in `TimeoutError`, not `asyncio.TimeoutError`. | Established; older style (predates TaskGroup) |
| `asyncio.wait()` | Lower-level waiting. | It "does not raise TimeoutError", so a timeout is easy to miss. | Established |
| `asyncio.to_thread` | Runs a blocking IO function in a thread. | Not for CPU-bound work. | Established (3.9+) |

Source for every row: [asyncio-task](https://docs.python.org/3/library/asyncio-task.html)

**More alternatives (added 2026-11, deepening)**

| Tool | What it does | Trade-off | Maturity |
|---|---|---|---|
| `asyncio.as_completed` | Yields results as each finishes. Async iteration from 3.13. | On timeout it raises `TimeoutError` but does not cancel the rest. | Established; the async-iterator form is Emerging (3.13+) |
| `asyncio.wait(return_when=...)` | `(done, pending)` sets; `FIRST_COMPLETED`, `FIRST_EXCEPTION`. | No `TimeoutError`; you must cancel `pending` yourself. | Established |
| `asyncio.Queue` worker pool | Fixed number of workers; bounded queue gives back-pressure. | You must pair every `get()` with `task_done()` or `join()` hangs. | Established; `shutdown()` is Emerging (3.13+) |
| `asyncio.Semaphore` | Caps calls in flight. | Does not cap calls per second. | Established |
| `aiolimiter.AsyncLimiter` | Leaky-bucket rate limit. | Third-party; needs Python 3.10+. | Established as a project; optional for this course |
| `run_in_executor` + `ProcessPoolExecutor` | CPU-bound work in other processes. | Needs the `__main__` guard; cannot schedule coroutines from another process. | Established |
| `TaskGroup.cancel()` | Early non-exceptional exit of a group. | Python 3.15 only. | Emerging; do not use on 3.11 to 3.14 |
| AnyIO | Library on top of asyncio or Trio with structured concurrency, task groups and cancel scopes. | Third-party. Its cancellation is level-based, unlike asyncio's one-shot `CancelledError`. | Established as a project; optional |

Sources: [asyncio-task](https://docs.python.org/3/library/asyncio-task.html), [asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html), [asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html), [asyncio-eventloop](https://docs.python.org/3/library/asyncio-eventloop.html), [aiolimiter docs](https://aiolimiter.readthedocs.io/en/latest/)

**AnyIO in a little more detail (added 2026-11, deepening).** AnyIO is "an asynchronous networking and concurrency library that works on top of either asyncio or Trio", with "Trio-like structured concurrency (SC) on top of asyncio" and task groups. Cancellation uses **cancel scopes**: context managers that can be nested; a task group has `tg.cancel_scope`. `anyio.move_on_after()` exits the block silently on timeout. `anyio.fail_after()` raises `TimeoutError`. `CancelScope(shield=True)` shields. The key difference: AnyIO cancellation is level-based. A task in a cancelled scope "will get hit with a cancellation exception any time it hits a yield point", while asyncio's `CancelledError` is delivered once. The AnyIO page warns this can trouble asyncio code that expects a single cancel (for example `asyncio.Condition` can busy-wait). ([AnyIO index](https://anyio.readthedocs.io/en/stable/index.html), [AnyIO cancellation](https://anyio.readthedocs.io/en/stable/cancellation.html)) Trio's own docs were not read.

**Version gates (added 2026-11, deepening).** `Task.cancelling()`/`uncancel()`, `asyncio.Runner` and `asyncio.Barrier`: 3.11. `contextlib.aclosing` and async-context-manager decorators: 3.10. `Queue.shutdown()`, `QueueShutDown`, `as_completed` with `async for`, and callable `subgroup` conditions: 3.13. `TaskGroup.cancel()`: 3.15 only. Check your own version before using the 3.13+ items. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html), [asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html), [exceptions](https://docs.python.org/3/library/exceptions.html))

**How to choose between TaskGroup and gather**

- Every call must succeed for the result to be useful: TaskGroup. A failure cancels the rest, so you stop paying for work you will throw away.
- You want whatever succeeded, plus a record of what failed: `gather(return_exceptions=True)`, as in Sample C. TaskGroup's cancel-on-first-failure is the opposite of what this job needs.

This rule of thumb is the content team's conclusion from the documented behaviours.

**When not to use async code**

- The work is CPU-bound. Async will not speed it up, and it will hold up everything else. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))
- There is only one slow call, or the calls must happen one after another anyway. There is nothing to run at the same time, so async adds new failure modes (section 8) for no gain. This is the content team's judgement.

---

## 8. Common mistakes

**1. Calling a coroutine function without `await`**

- *How to spot it:* the work never happens, and you see `RuntimeWarning: coroutine '...' was never awaited`.
- *How to fix it:* `await` the coroutine, or schedule it with `asyncio.create_task()`. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))

**2. `except TimeoutError` placed inside the `async with asyncio.timeout(...)`**

- *How to spot it:* the timeout fires but your handler never runs.
- *How to fix it:* put the `try` / `except TimeoutError` around the `async with`. The error can only be caught outside the context manager. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**3. `except ValueError` around a TaskGroup**

- *How to spot it:* the program crashes with an `ExceptionGroup` traceback even though you "caught" the error. The message looks like `ExceptionGroup: unhandled errors in a TaskGroup (1 sub-exception)`. This wording is not in the official docs; it was observed in a check run on Python 3.12 (`code-check.md`), so confirm it in your lab.
- *How to fix it:* use `except* ValueError`. The TaskGroup raises a group, not the bare error. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html), [errors tutorial](https://docs.python.org/3/tutorial/errors.html))

**4. A blocking call inside a coroutine, such as `time.sleep`**

- *How to spot it:* three 1-second calls take 3 seconds instead of about 1. In debug mode, callbacks over 100 ms are logged.
- *How to fix it:* use the async version (`await asyncio.sleep`), or move a blocking IO function to `await asyncio.to_thread(...)`. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html), [asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**5. `create_task` with no saved reference**

- *How to spot it:* a background task sometimes never finishes, with no error.
- *How to fix it:* save the returned task, or use a TaskGroup, which holds its tasks until they finish. The event loop keeps only weak references to tasks. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**6. A task that fails and is never awaited**

- *How to spot it:* a log line `Task exception was never retrieved`, while the program carries on.
- *How to fix it:* await every task, or use a TaskGroup so that all tasks are awaited when the block exits. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html), [asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**7. Expecting plain `gather` to cancel the others on failure**

- *How to spot it:* after an exception, the other calls still run and still have effects.
- *How to fix it:* use a TaskGroup if you want the rest cancelled. With the default `gather`, the other awaitables are not cancelled. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**8. Using a TaskGroup when you wanted partial results**

- *How to spot it:* one failing call wipes out the results of calls that would have succeeded.
- *How to fix it:* catch errors inside each call and return an error record, or use `gather(return_exceptions=True)`, as in Sample C. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**9. Assuming `gather` results are in completion order**

- *How to spot it:* results are matched to the wrong inputs.
- *How to fix it:* results are in the order of the awaitables you passed. Match by position. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**10. Calling `asyncio.run` from inside a coroutine**

- *How to spot it:* an error about an event loop that is already running.
- *How to fix it:* call `asyncio.run` once, at the top level. Inside coroutines, use `await`. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))

**11. Catching `asyncio.TimeoutError` out of habit from old tutorials**

- *How to spot it:* older code imports or names `asyncio.TimeoutError`.
- *How to fix it:* catch the built-in `TimeoutError`. Since 3.11, `wait_for` raises the built-in one. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) Whether the old name still works as an alias was not verified in the brief.

### More mistakes (added 2026-11, deepening)

**12. Catching `CancelledError` and not re-raising it**

- *How to spot it:* a timeout never fires, or a TaskGroup does not stop when a sibling fails, or the program will not shut down.
- *How to fix it:* use `try/finally` for cleanup. If you catch `asyncio.CancelledError`, re-raise it after cleanup. Also remember `except Exception` does not catch it, because it is a `BaseException`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**13. `task_done()` missing on a failed item**

- *How to spot it:* `await queue.join()` never returns after one item raises.
- *How to fix it:* call `task_done()` in a `finally` block. Calling it more times than items were placed raises `ValueError`. ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html))

**14. Forgetting to cancel idle workers**

- *How to spot it:* the program does not finish after `join()` returns, because workers are still waiting in `await queue.get()`.
- *How to fix it:* cancel each worker, then `await asyncio.gather(*tasks, return_exceptions=True)`, as in the official pattern. ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html))

**15. Treating `asyncio.wait()` or `as_completed()` timeouts as cancels**

- *How to spot it:* after a timeout, work you thought was stopped is still running and still costs money.
- *How to fix it:* `wait()` returns unfinished tasks in `pending`, and `as_completed()` leaves them running. Cancel them yourself. Use `wait_for()` or `asyncio.timeout()` if you want the cancel done for you. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**16. Breaking out of an async generator without closing it**

- *How to spot it:* cleanup code in the generator runs late, or raises in a strange context.
- *How to fix it:* wrap it in `async with aclosing(gen()) as values:`. ([expressions](https://docs.python.org/3/reference/expressions.html), [contextlib](https://docs.python.org/3/library/contextlib.html))

**17. Using a semaphore to enforce a per-second rate limit**

- *How to spot it:* the API still returns rate-limit errors although at most N calls were in flight.
- *How to fix it:* add a rate limiter such as `aiolimiter.AsyncLimiter`. A semaphore limits concurrency, not start rate. ([asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html), [aiolimiter docs](https://aiolimiter.readthedocs.io/en/latest/))

**18. Touching asyncio objects from another thread**

- *How to spot it:* odd failures, or in debug mode an exception from a non-threadsafe API called in the wrong thread.
- *How to fix it:* use `asyncio.run_coroutine_threadsafe(coro, loop)` or `loop.call_soon_threadsafe(...)`. Almost all asyncio objects are not thread safe. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))

**19. A read-modify-write on shared state that spans an `await`**

- *How to spot it:* a counter or list ends up with the wrong value, only under concurrency.
- *How to fix it:* guard the sequence with an `asyncio.Lock` (`async with lock:`), or keep it free of `await`. (Content-team conclusion from the documented one-task-at-a-time behaviour.) ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html), [asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html))

**20. Creating a `ContextVar` inside a function**

- *How to spot it:* values are not found, or variables pile up.
- *How to fix it:* create it at module top level. ([contextvars](https://docs.python.org/3/library/contextvars.html))

**21. Using 3.13 or 3.15 APIs on 3.11 or 3.12**

- *How to spot it:* an error on `Queue.shutdown`, `async for` over `as_completed`, or `TaskGroup.cancel()`. The docs give only the version gates, not the error types. The content team expects `AttributeError` for the missing methods and `TypeError` for `async for` over a plain iterator. This is an expectation, not a documented fact. Record what you see.
- *How to fix it:* check `python --version` against the version gates in section 7.

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Three calls each take 1 second. Explain why Sample A should finish in about 1 second and not 3. Then say what one line, written inside `slow_call`, would push it back to 3 seconds, and why.
2. In a TaskGroup of three tasks, the second one raises `ValueError` after half a second. Describe everything that happens next, in order, until your code prints a message. Say why `except ValueError` would not catch it and what you write instead.
3. You must call ten services and show the user whatever answers arrive within 2 seconds. Would you use a TaskGroup or `gather(return_exceptions=True)`? Defend the choice, and say exactly where the `except TimeoutError` goes relative to `async with asyncio.timeout(...)`.

**More prompts (added 2026-11, deepening)**

4. A coroutine catches `asyncio.CancelledError`, prints a message and returns normally. Explain what can go wrong for a TaskGroup or `asyncio.timeout()` around it, and write the corrected shape from memory.
5. A worker pool with three workers hangs after one item raises. Explain why `join()` never returns and how you fix it. Then say what you do after `join()` returns, and why.
6. An API allows 10 requests per second. A `Semaphore(10)` still triggers rate-limit errors. Explain why, and what you add.
7. You loop over a stream with `async for` and `break` early. Explain what can go wrong with cleanup and which tool prevents it.
8. A TaskGroup raises an `ExceptionGroup` holding a `ValueError` and a `KeyError`. Show two ways to handle only the `ValueError` and keep the `KeyError` propagating.

---

## 10. Sources

All taken from this topic's `resources.md`.

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Coroutines and Tasks (asyncio docs) | https://docs.python.org/3/library/asyncio-task.html | create_task, TaskGroup, gather, timeout, wait_for, to_thread | 1.1, functions | 45 min | Essential |
| Developing with asyncio | https://docs.python.org/3/library/asyncio-dev.html | debug mode, blocking code, never-awaited coroutine, unretrieved exceptions | The page above | 20 min | Essential |
| Errors and Exceptions, sections on ExceptionGroup and except* | https://docs.python.org/3/tutorial/errors.html | Raising and catching exception groups | try/except | 15 min | Essential |
| Compound statements, try / except* clause (language reference) | https://docs.python.org/3/reference/compound_stmts.html | No mixing except and except* in one try; no break/continue/return in except* | try/except | 10 min | Essential |
| Synchronization primitives (Semaphore) | https://docs.python.org/3/library/asyncio-sync.html | Limiting how many tasks run at once | Tasks | 10 min | Optional |
| Runners (asyncio.run) | https://docs.python.org/3/library/asyncio-runner.html | Entry point and its restriction | none | 5 min | Optional |
| pytest-asyncio docs | https://pytest-asyncio.readthedocs.io/en/stable/ | Testing coroutines; modes | 1.1 pytest | 15 min | Optional |

Added 2026-11 (deepening), from the updated `resources.md`:

| Title | URL | Covers | Rating |
|---|---|---|---|
| Queues (asyncio) | https://docs.python.org/3/library/asyncio-queue.html | Queue, task_done/join, shutdown, worker pool | Essential |
| Built-in exceptions: exception groups | https://docs.python.org/3/library/exceptions.html | .exceptions, subgroup, split, derive | Essential |
| contextlib | https://docs.python.org/3/library/contextlib.html | asynccontextmanager, aclosing, AsyncExitStack | Essential |
| Data model | https://docs.python.org/3/reference/datamodel.html | `__aiter__`/`__anext__`, `__aenter__`/`__aexit__` | Essential |
| Expressions (async generators) | https://docs.python.org/3/reference/expressions.html | async generators, `aclose()` | Essential |
| Event loop: run_in_executor | https://docs.python.org/3/library/asyncio-eventloop.html | thread and process pools | Essential |
| contextvars | https://docs.python.org/3/library/contextvars.html | ContextVar, tokens | Optional |
| aiolimiter docs | https://aiolimiter.readthedocs.io/en/latest/ | leaky-bucket rate limiter | Optional |
| aiolimiter on PyPI | https://pypi.org/project/aiolimiter/ | version, Python floor | Optional |
| AnyIO index | https://anyio.readthedocs.io/en/stable/index.html | structured concurrency library | Optional |
| AnyIO cancellation | https://anyio.readthedocs.io/en/stable/cancellation.html | cancel scopes, level vs edge cancellation | Optional |

Also used for single facts:

- Event loop reference (`run_in_executor`) — https://docs.python.org/3/library/asyncio-eventloop.html
- pytest-asyncio concepts (modes) — https://pytest-asyncio.readthedocs.io/en/stable/concepts.html
- pytest-asyncio on PyPI (version) — https://pypi.org/project/pytest-asyncio/

**Not verified in the brief — check in the lab before relying on it**

- The content team did not run this code. A separate check run (`code-check.md`, Python 3.12) ran most samples; the `aiolimiter` samples and fragments were not run.
- The "(N sub-exceptions)" wording of a printed ExceptionGroup traceback is not in the official docs. It was only observed in a check run (`code-check.md`, Python 3.12).
- The pytest-asyncio docs pages were not read for what happens to an unmarked async test in strict mode. The check run observed that pytest reported it as FAILED (`async def functions are not natively supported`), not skipped; this is an observation, not a docs claim.
- What reaches the caller when `asyncio.timeout` fires while a TaskGroup is still waiting (Sample B) is not stated in the docs. It was observed in a check run; Sample E shows the two timeout placements, composed by the content team.
- (Now covered, section 3.13: reading exceptions out of an `ExceptionGroup` with `.exceptions`, `subgroup()` and `split()`.)
- Not verified (deepening): the exact `RuntimeError` text when `asyncio.run()` is called inside a running loop; Jupyter or `nest_asyncio` guidance; the debug-mode wrong-thread message; pickling rules for process pools; an official token-bucket description (and whether it differs from aiolimiter's leaky bucket); Trio's own docs; any official docs example of `asyncio.timeout` inside a `TaskGroup`; PEP 525 and PEP 654 were not opened.
- Samples D to I are built or adapted by the content team from documented behaviour and have not been run by the team.
- The plain-English definitions of "coroutine", "event loop" and "await" in section 3 are content-team summaries, not quotes from the docs.
- Which Python release to install today. The docs pages showed "Python 3.15.2" in their titles, and some APIs on those pages are labelled for 3.15 only (`TaskGroup.cancel()`), so this lesson does not teach them. The minimum for this lesson is 3.11.
- Whether `asyncio.TimeoutError` is still an alias of the built-in `TimeoutError`.
- The pytest-asyncio version comes from PyPI only; the docs site did not state one.
- The docs pages were read through a tool that returns a processed summary, so quoted sentences are as that tool returned them.
- No `lesson.md` existed for topic 1.1 when this was written, so names and examples were not aligned with it.
