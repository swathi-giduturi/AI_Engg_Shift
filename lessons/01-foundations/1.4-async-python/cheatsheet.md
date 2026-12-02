# Cheat sheet 1.4 — Async code

## What it is

`asyncio` lets Python wait on several slow calls at the same time, with a timeout, and handle one failing. **Maturity: Established** (standard library; `TaskGroup`, `asyncio.timeout`, `except*` need Python 3.11+). Code in the lesson is a learning prototype, "not run by the content team".

## Key terms

| Term | Meaning |
|---|---|
| Coroutine function | Function defined with `async def`. Calling it runs nothing. |
| Coroutine | Object returned by that call: work not started yet. |
| `await` | Run this and wait here for the result. Only inside `async def`. |
| Event loop | Part of `asyncio` that runs coroutines. Started by `asyncio.run(main())`. |
| Task | A coroutine that has been scheduled (`create_task`). |
| TaskGroup | Async context manager holding tasks; all awaited on exit; first failure cancels the rest. |
| ExceptionGroup | An exception that wraps a list of exceptions. TaskGroup raises one. |
| `except*` | Handles matching exceptions inside a group; the rest re-raise. |
| `asyncio.timeout(delay)` | Async context manager; on expiry cancels current task, `CancelledError` becomes `TimeoutError`. |
| `gather` | Runs awaitables together; results in input order. |
| Blocking code | Holds on and gives other tasks no turn (CPU-bound, `time.sleep`). |
| GIL | Only one thread runs Python code at a time (content-team summary). |
| Semaphore | Counter capping how many tasks are in a block at once. |

## How it works (happy path, then failure)

1. `asyncio.run(main())` starts the top-level coroutine.
2. `main` opens `async with asyncio.TaskGroup() as tg:`.
3. `tg.create_task(...)` x N wraps and schedules each coroutine. Keep the returned task.
4. End of block: it waits. All tasks wait at the same time (total = longest call).
5. All finish, block exits, read `task.result()` after the block.
6. Failure: first task to raise cancels the others, no new tasks can be added.
7. After all finish, the group raises an `ExceptionGroup`; caller uses `except*`.
8. Timeout: limit hit, current task cancelled, `CancelledError` becomes `TimeoutError`, caught by `except TimeoutError` outside the `async with`.

## Syntax and commands

```python
async with asyncio.TaskGroup() as tg:
    task1 = tg.create_task(slow_call("a", 1))
print(task1.result())          # after the block
asyncio.run(main())
```

```python
try:
    try:
        async with asyncio.timeout(2):
            results = await fetch_all()
    except* ValueError as group:
        print(f"At least one call failed: {group!r}")
except TimeoutError:
    print("The calls timed out, but we've handled it.")
```

```python
results = await asyncio.gather(
    safe_call("a", 1, limit=2),
    safe_call("b", 1, limit=2, fail=True),
    return_exceptions=True,
)
```

```python
sem = asyncio.Semaphore(2)
async def limited_call(name):
    async with sem:
        return await slow_call(name, 1)
```

Other names: `asyncio.timeout_at(when)` (absolute, e.g. `loop.time() + 20`; timeouts nest safely), `await asyncio.to_thread(func, *args)` (3.9+), `loop.run_in_executor(executor, func, *args)`, `asyncio.wait_for(aw, timeout)` (older style).

Debug mode: `PYTHONASYNCIODEBUG=1`, Python Development Mode, `asyncio.run(main(), debug=True)`, or `loop.set_debug()`.

Testing: `pip install pytest-asyncio`; `@pytest.mark.asyncio` on `async def` tests; `asyncio_mode` via `--asyncio-mode` or `[tool.pytest.ini_options]` (strict is default; auto marks all async tests).

## Added 2026-11 (deepening): key new facts

**Cancellation** (asyncio-task docs)
- `Task.cancel(msg=None)` is a request; returns `False` if already done. `CancelledError` subclasses `BaseException`: `except Exception` misses it.
- Cleanup in `try/finally`. If you catch `CancelledError`, re-raise it. Swallowing it breaks `TaskGroup` and `asyncio.timeout()`.
- `cancelling()` / `uncancel()` (3.11): not for end-user code; do not use.
- Failing TaskGroup: cancels children, interrupts its own body (the `CancelledError` does not bubble out of the `async with`), then raises the group.
- `shield(aw)`: inner keeps running, caller still gets `CancelledError`. `TaskGroup.cancel()`: 3.15 only.
- `Timeout` object: `when()`, `reschedule(when)`, `expired()`. `wait_for` uses `timeout()` since 3.12.

**Waiting on many**
- `as_completed(aws, timeout=)`: results as they finish; `async for` from 3.13; timeout raises `TimeoutError`, does NOT cancel the rest.
- `wait(aws, timeout=, return_when=)` returns `(done, pending)`; `FIRST_COMPLETED`, `FIRST_EXCEPTION`, `ALL_COMPLETED`; no `TimeoutError`; you cancel `pending`; coroutines must be wrapped in tasks (3.11+).

**ExceptionGroup members** (exceptions docs)
- `.message`, `.exceptions` (tuple), `.subgroup(cond)` (group or `None`), `.split(cond)` -> `(match, rest)`, `.derive(excs)`, `add_note()`. Condition: type, tuple of types, or callable (3.13+).
- `ExceptionGroup` wraps `Exception` instances only; `BaseExceptionGroup` wraps anything. `except Exception` catches the first, not the second.

**Queue worker pool** (asyncio-queue docs)
- `Queue(maxsize=0)`: bounded gives back-pressure. `put/get/task_done/join`, `put_nowait` -> `QueueFull`, `get_nowait` -> `QueueEmpty`. `task_done()` more times than items -> `ValueError`.
- Pattern: N workers, `await queue.join()`, `cancel()` workers, `await gather(*workers, return_exceptions=True)`. Put `task_done()` in `finally` (team advice).
- `shutdown(immediate=False)` and `QueueShutDown`: 3.13. `PriorityQueue`: lowest first. `LifoQueue`: latest first.

**Async iteration and context managers**
- `__aiter__` returns an async iterator; `__anext__` returns an awaitable and raises `StopAsyncIteration` at the end. `async def` + `yield` = async generator (no `yield from`).
- Early `break` can leave async cleanup running late: use `async with aclosing(gen()) as values:` (3.10).
- `__aenter__` / `__aexit__` both return awaitables. `@asynccontextmanager` on an async generator: setup, `try: yield ... finally:` cleanup. `AsyncExitStack`: `enter_async_context`, `push_async_callback`, `aclose()`.
- `async for` / `async with` outside `async def`: `SyntaxError`.

**Sync/async bridging**
- `asyncio.Runner` (3.11): several top-level calls, one loop. `run()` cannot run inside a running loop (exact error text and Jupyter advice: not verified).
- `run_coroutine_threadsafe(coro, loop)` (loop passed explicitly; returns `concurrent.futures.Future`; `future.result(timeout)`). `loop.call_soon_threadsafe(cb)` for callbacks. Almost all asyncio objects are not thread safe.
- `loop.run_in_executor(None | executor, func, *args)`; kwargs via `functools.partial`. `ProcessPoolExecutor` needs `if __name__ == '__main__':`. No way to schedule coroutines directly from another process.

**contextvars**: `ContextVar("name")` at module level; `get()` (`LookupError` if unset and no default), `set()` returns a `Token`, `reset(token)`. Each task runs in a copy of the context.

**Sync primitives**: `Lock` (`async with`), `Event` (`set`/`wait`/`clear`), `Condition` (re-check or `wait_for(predicate)`), `BoundedSemaphore` (extra `release()` -> `ValueError`), `Barrier` (3.11). No `timeout` argument: use `wait_for`. Race rule (team conclusion): safe only if no `await` between read and write; otherwise use a `Lock`.

**Rate limiting**: `Semaphore` caps calls in flight, not calls per second. `aiolimiter.AsyncLimiter(max_rate, time_period=60)` with `async with limiter:` (`pip install aiolimiter`, 3.10+). For no bursts: `max_rate=1`, `time_period` = minimum gap.

**Timeout placement in a TaskGroup**: inside each child = per-call deadline, siblings not cancelled; outside the group = one shared deadline. Needs two `try` statements if you also use `except*`.

**AnyIO (optional)**: cancel scopes, `move_on_after()` (silent), `fail_after()` (raises `TimeoutError`); level-based cancellation, unlike asyncio's one-shot `CancelledError`.

**Observed in a check run, not in the docs**: an unhandled TaskGroup error prints as `ExceptionGroup: unhandled errors in a TaskGroup (1 sub-exception)`; an unmarked async test in pytest-asyncio strict mode is reported FAILED, not skipped.

## Decision rules

- **TaskGroup** when every call must succeed (all or nothing) and you want the rest cancelled; not when you want partial results.
- **`gather(return_exceptions=True)`** when you want what succeeded plus a record of failures; not when one failure should stop the rest.
- **Plain `gather`** (default): avoid for leaks; the other awaitables are not cancelled and keep running.
- **`await` the coroutine** when you need the result first; bare `create_task` only if you keep the reference and await it.
- **`to_thread`** for blocking IO functions; not for CPU-bound work (GIL). CPU-bound work: process pool, not the event loop.
- **Semaphore** to cap calls in flight on rate-limited APIs; it caps how many tasks are inside the block at once (using one as a habit for rate-limited APIs is the content team's advice).
- **Per-call timeout** inside a wrapper for partial results; **one outer timeout** around a TaskGroup for all-or-nothing. (Content team's conclusion from samples B and C; the docs do not state it.)
- **Do not use async** for CPU-bound work, a single slow call, or calls that must run in order.

## Common mistakes

- Coroutine called without `await` (`was never awaited`) → `await` it or `create_task`.
- `except TimeoutError` inside `async with asyncio.timeout` → put it around the `async with`.
- `except ValueError` around a TaskGroup (crash with `ExceptionGroup`) → `except* ValueError`.
- `except` and `except*` in one `try` → nest two `try` statements.
- `return`/`break`/`continue` in an `except*` clause → not allowed (language reference); keep these statements out of the `except*` clause.
- `time.sleep` in a coroutine (3 x 1s takes 3s) → `await asyncio.sleep` or `to_thread`.
- `create_task` with no saved reference (task can vanish) → save it or use a TaskGroup.
- Failed task never awaited (`Task exception was never retrieved`) → await it or use a TaskGroup.
- Expecting plain `gather` to cancel others → use a TaskGroup.
- TaskGroup when you wanted partial results → catch inside each call or `gather(return_exceptions=True)`.
- Assuming `gather` results are in completion order → they are in input order; match by position.
- `asyncio.run` inside a coroutine → call once at top level.
- Catching `asyncio.TimeoutError` out of habit → catch built-in `TimeoutError` (alias status not verified).
- Not checking `gather(return_exceptions=True)` items → an exception object may be in the list; turn it into an error record.

## Numbers and limits

- Python 3.11+ for `TaskGroup`, `except*`, `asyncio.timeout` (lesson, asyncio-task docs); `to_thread` needs 3.9.
- Debug mode logs callbacks longer than 100 ms (`loop.slow_callback_duration`) (asyncio-dev docs).
- A 1 s CPU-bound call delays all tasks and IO by 1 s (asyncio-dev docs).
- Three 1 s calls: about 1 s concurrent vs about 3 s in a line (content-team expectation, not measured).
- `Semaphore` value below 0 raises `ValueError`; "Not thread-safe" (asyncio-sync docs).
- `wait_for` total wait may exceed the timeout (asyncio-task docs).
- pytest-asyncio 1.5.0, requires Python >=3.10 (PyPI; released November 12, 2026; latest stable when the brief was built, 2026-11-25).
- Version gates: 3.13 for `Queue.shutdown()`, `as_completed` with `async for`, callable `subgroup` condition; 3.15 only for `TaskGroup.cancel()` (do not use on 3.11 to 3.14); 3.10 for `aclosing`.
- aiolimiter 1.3.0 (PyPI, 2026-11-27, Python >=3.10). AnyIO 4.16.0 (PyPI, 2026-11-27).
- "(N sub-exceptions)" traceback wording is not in the official docs; seen in a check run only.

## Interview one-liners

1. **What does async give, and not give?** It overlaps waiting (total = longest call). It does not speed up calculation; CPU-bound code delays everything.
2. **TaskGroup or gather?** Decide by failure: TaskGroup cancels the rest on first failure (all or nothing); `gather(return_exceptions=True)` keeps every result and failure.
3. **How do you time-limit calls?** `async with asyncio.timeout(s)`; expiry gives `TimeoutError`, catchable only outside the block.
4. **Overlapping calls run one at a time. Why?** Suspect blocking code (`time.sleep`); find it with debug mode (100 ms slow-callback log); fix with the async call or `to_thread`.
5. **500 calls to a rate-limited API?** Semaphore around each call, wrapper returning records, `gather(return_exceptions=True)`, check for exception objects; retries are separate (topic 2.4).

## Links

- https://docs.python.org/3/library/asyncio-task.html (Essential, 45 min: create_task, TaskGroup, gather, timeout, to_thread)
- https://docs.python.org/3/library/asyncio-dev.html (Essential, 20 min: debug mode, blocking code, never-awaited)
- https://docs.python.org/3/tutorial/errors.html (Essential, 15 min: ExceptionGroup and `except*`)
- https://docs.python.org/3/reference/compound_stmts.html (Essential, 10 min: no mixing `except` and `except*`; no break/continue/return in `except*`)
- https://docs.python.org/3/library/asyncio-queue.html (Essential: Queue, worker pool, shutdown)
- https://docs.python.org/3/library/exceptions.html (Essential: ExceptionGroup members)
- https://docs.python.org/3/library/contextlib.html (Essential: asynccontextmanager, aclosing, AsyncExitStack)
- https://docs.python.org/3/reference/datamodel.html and https://docs.python.org/3/reference/expressions.html (Essential: async protocols, async generators)
- https://docs.python.org/3/library/asyncio-eventloop.html (Essential: run_in_executor)
- https://docs.python.org/3/library/contextvars.html, https://aiolimiter.readthedocs.io/en/latest/, https://anyio.readthedocs.io/en/stable/cancellation.html (Optional)
