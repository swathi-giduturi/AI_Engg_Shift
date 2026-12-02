Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.4 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the service status board

### A.1 Reference `board.py`

```python
"""Service status board. Learning prototype, not production."""
import asyncio
import time

from mock_services import ServiceError, call_service


async def check_one(name, limit):
    """Ask one service, with a time limit. Always returns a record."""
    try:
        async with asyncio.timeout(limit):
            value = await call_service(name)
        return {"name": name, "ok": True, "value": value}
    except TimeoutError:
        return {"name": name, "ok": False, "error": f"timed out after {limit}s"}
    except ServiceError as exc:
        return {"name": name, "ok": False, "error": str(exc)}


async def limited_check(name, limit, sem):
    """Wait for a free slot, then run check_one. The limit starts after the wait."""
    async with sem:
        return await check_one(name, limit)


async def check_all(names, limit, max_at_once):
    """The board: one record per name, in input order, whatever happens."""
    if max_at_once < 1:
        raise ValueError(f"max_at_once must be 1 or more, got {max_at_once!r}")
    sem = asyncio.Semaphore(max_at_once)
    results = await asyncio.gather(
        *[limited_check(name, limit, sem) for name in names],
        return_exceptions=True,
    )
    records = []
    for name, result in zip(names, results):
        if isinstance(result, dict):
            records.append(result)
        else:   # an exception object that check_one did not plan for
            records.append({"name": name, "ok": False,
                            "error": f"unexpected {type(result).__name__}: {result}"})
    return records


async def check_all_or_nothing(names, overall_limit):
    """The release gate: every service must answer, or the answer is no."""
    outcome = None
    try:
        try:
            async with asyncio.timeout(overall_limit):
                async with asyncio.TaskGroup() as tg:
                    tasks = [tg.create_task(call_service(name)) for name in names]
            outcome = {"ok": True, "values": [task.result() for task in tasks]}
        except* ServiceError as group:
            outcome = {"ok": False, "error": f"at least one service failed: {group!r}"}
    except TimeoutError:
        outcome = {"ok": False, "error": f"timed out after {overall_limit}s"}
    return outcome


async def main():
    names = ["auth", "billing", "search", "profile", "inventory", "email"]
    start = time.perf_counter()
    records = await check_all(names, limit=1.0, max_at_once=3)
    for record in records:
        if record["ok"]:
            print(f"{record['name']:<10} up")
        else:
            print(f"{record['name']:<10} DOWN  {record['error']}")
    print(f"Board built in {time.perf_counter() - start:.1f}s")

    gate = await check_all_or_nothing(["auth", "profile", "inventory"], 2.0)
    print(f"Release gate: {gate}")


if __name__ == "__main__":
    asyncio.run(main())
```

### A.2 Reference `test_board.py`

```python
import pytest

from board import check_all, check_one


@pytest.mark.asyncio
async def test_check_one_success():
    record = await check_one("inventory", 1.0)
    assert record == {"name": "inventory", "ok": True,
                      "value": {"service": "inventory", "status": "up"}}


@pytest.mark.asyncio
async def test_check_one_timeout():
    record = await check_one("search", 0.1)
    assert record["ok"] is False
    assert "timed out" in record["error"]


@pytest.mark.asyncio
async def test_check_all_keeps_good_results_when_one_fails():
    records = await check_all(["inventory", "billing", "auth"], 1.0, 3)
    assert [r["name"] for r in records] == ["inventory", "billing", "auth"]
    assert [r["ok"] for r in records] == [True, False, True]
```

### A.3 Expected output of `python board.py`

The content team's expectation, not a tested result:

```text
auth       up
billing    DOWN  billing returned HTTP 503
search     DOWN  timed out after 1.0s
profile    up
inventory  up
email      up
Board built in 1.3s
Release gate: {'ok': True, 'values': [{'service': 'auth', 'status': 'up'}, {'service': 'profile', 'status': 'up'}, {'service': 'inventory', 'status': 'up'}]}
```

Why 1.3 seconds: three slots. `auth`, `billing` and `search` start at 0. `auth` ends at 0.3 and `profile` takes its slot until 0.7. `billing` ends at 0.5 and `inventory` takes its slot until 0.7. `email` starts at 0.7 and ends at 1.3. `search` is cut off at 1.0. In a line, the same calls would take about 3 seconds.

### A.4 The reasoning for each decision

**1. Two functions, two tools, because there are two jobs.**
The board wants "collect what you can", so it uses `gather(return_exceptions=True)`. The release gate wants "all or nothing", so it uses a TaskGroup, where the first failure cancels the rest. The lesson's rule of thumb (section 7) is exactly this split. If you built the board with a TaskGroup, check 2f shows the cost: one `KeyError` cancels the good calls and takes down the whole board. That is common mistake 8.

**2. `check_one` returns a record and never raises for the failures it expects.**
The caller gets a clear record that says whether the call worked. It does not have to guess, and one failure cannot end the run. This is Sample C's `safe_call` with a different exception type. The `except ServiceError` is an ordinary `except`, and that is correct: no TaskGroup sits between `call_service` and this `try`, so no exception group is involved.

**3. The `except TimeoutError` goes around the `async with asyncio.timeout(limit)`.**
The `TimeoutError` can only be caught outside the context manager. The `return` for the success case is placed after the block, still inside the `try`.

**4. `check_one` does not catch `Exception`.**
It names the two failures it understands. Anything else is a fault you did not plan for, and it should be visible as one, not disguised as a normal "service down". The safety net for those is the next point.

**5. `return_exceptions=True` plus a type check is the safety net.**
With the default setting, the `KeyError` for `"nope"` would go to the code awaiting `gather`, the board would be lost, and the other calls would keep running with nobody reading their results (common mistake 7). With `return_exceptions=True` the exception is placed in the result list. The lesson warns that real code must then check for it, so the loop turns anything that is not a dictionary into an error record that names the exception type. The caller never sees a mixed list.

**6. Results are matched to names by position.**
`gather` returns results in the order of the awaitables you passed, not the order they finished. So `zip(names, results)` is safe. This is how the error record for `"nope"` knows its own name even though the exception object does not carry it.

**7. The semaphore is outside the timeout.**
`limited_check` first waits for a slot (`async with sem:`), and only then calls `check_one`, where the limit starts. If you put the timeout around the wait as well, a call can time out while standing in the queue. Check 2b catches this: `email` waits 0.7 seconds for a slot and then needs 0.6, which is more than the 1.0 limit in total. The record would say "timed out" about a service that answers in 0.6 seconds. That is a false alarm on a status board.

**8. The semaphore is created inside `check_all`.**
Its size comes from the `max_at_once` argument, and each call to `check_all` gets its own counter. A module-level semaphore, as in the lesson's short sample, has one fixed size and would be shared by every caller.

**9. `max_at_once` is checked before use.**
`asyncio.Semaphore` raises `ValueError` only for a value below zero. A value of zero is accepted, and then every `acquire()` blocks, so the board would hang for ever. The explicit check turns a silent hang into a clear error before any call starts (check 2i).

**10. The release gate nests two `try` statements.**
A TaskGroup raises an exception group, so the handler for a failed service must be `except* ServiceError`. A plain `except ServiceError` would not match (common mistake 3). The timeout handler is a plain `except TimeoutError`. The language reference says a `try` can have either `except` or `except*` clauses, but not both (https://docs.python.org/3/reference/compound_stmts.html), so the `except*` goes on an inner `try` and the `except TimeoutError` on an outer one, as in the corrected Sample B.

**11. The gate sets `outcome` and returns once, at the end.**
The language reference says `break`, `continue` and `return` cannot appear in an `except*` clause (https://docs.python.org/3/reference/compound_stmts.html). So the reference sets a variable inside the handlers and returns once, after the `try` statements.

**12. The error text for the gate is the group's `repr`.**
Printing the group itself with `{group!r}`, as Sample B does, is enough here. It is not pretty, but it does contain the failing service's message. The cleaner option is to read `group.exceptions` (or use `split` / `subgroup`, lesson 3.13) and join their `str()` values, for example `'; '.join(str(e) for e in group.exceptions)`.

**13. The gate does not handle `KeyError`.**
An unknown name in the release gate raises an exception group that `except* ServiceError` does not match, so it reaches the caller. For a release gate that is defensible: a misspelled service name is a configuration fault and should stop the run loudly. Say so in a comment if you make the same choice.

**14. No bare `create_task`, and one `asyncio.run`.**
Every task is owned by the TaskGroup or by `gather`, so none can disappear or fail unseen. `asyncio.run` is called once, behind the `__name__` check, so importing `board` in a test runs nothing.

### A.5 What this reference still does not do

- It does not retry a failed service. Topic 2.4 covers retries.
- It does not validate `limit` or `overall_limit`.
- The real elapsed time of a timed-out call can be a little more than the limit.
- The tests use real waits of up to 1 second. That is acceptable for three tests and would be slow for three hundred.

---

## Part A2 — Exercise Part 2: worker pool, live results, shared state (added 2026-11, deepening)

Learning prototype, not production. Not run by the content team.

### A2.1 Reference `pipeline.py`

```python
"""Worker pool, live results and shared state. Learning prototype."""
import asyncio
import contextvars
import time

from board import check_one

request_id = contextvars.ContextVar("request_id", default="-")   # module level


async def slow_store_add(store, key):
    """Add 1 to store[key]. Slow on purpose. Test scaffolding: do not edit."""
    value = store.get(key, 0)
    await asyncio.sleep(0.01)
    store[key] = value + 1


async def worker(queue, results, store, lock, limit):
    while True:
        index, name = await queue.get()
        try:
            try:
                record = await check_one(name, limit)
            except Exception as exc:         # per-item safety net; not CancelledError
                record = {"name": name, "ok": False,
                          "error": f"unexpected {type(exc).__name__}: {exc}"}
            record["request_id"] = request_id.get()
            results[index] = record
            async with lock:                 # the read and write span an await
                await slow_store_add(store, "ok" if record["ok"] else "down")
        finally:
            queue.task_done()                # always, or join() hangs


async def run_pool(names, workers, limit, store):
    if workers < 1:
        raise ValueError(f"workers must be 1 or more, got {workers!r}")
    queue = asyncio.Queue(maxsize=workers)
    results = [None] * len(names)
    lock = asyncio.Lock()
    tasks = [asyncio.create_task(worker(queue, results, store, lock, limit))
             for _ in range(workers)]
    try:
        for index, name in enumerate(names):
            await queue.put((index, name))
        await queue.join()
    finally:
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
    return results


async def stream_checks(names, limit):
    tasks = [asyncio.create_task(check_one(name, limit)) for name in names]
    try:
        for next_done in asyncio.as_completed(tasks):
            yield await next_done
    finally:
        for task in tasks:
            task.cancel()                    # does nothing to finished tasks
        await asyncio.gather(*tasks, return_exceptions=True)


class Stopwatch:
    def __init__(self):
        self.seconds = None
        self._start = None

    async def __aenter__(self):
        self._start = time.perf_counter()
        return self

    async def __aexit__(self, exc_type, exc_value, traceback):
        self.seconds = time.perf_counter() - self._start
        return False                         # falsy: errors are not swallowed
```

### A2.2 Reference tests

```python
import asyncio
from contextlib import aclosing

import pytest

from pipeline import Stopwatch, run_pool, stream_checks


@pytest.mark.asyncio
async def test_run_pool_order_and_totals():
    store = {}
    records = await run_pool(["inventory", "billing", "auth"], 2, 1.0, store)
    assert [r["name"] for r in records] == ["inventory", "billing", "auth"]
    assert [r["ok"] for r in records] == [True, False, True]
    assert store == {"ok": 2, "down": 1}


@pytest.mark.asyncio
async def test_stream_checks_finish_order():
    async with aclosing(stream_checks(["auth", "inventory"], 1.0)) as stream:
        names = [record["name"] async for record in stream]
    assert names == ["inventory", "auth"]


@pytest.mark.asyncio
async def test_stopwatch_does_not_swallow_errors():
    with pytest.raises(ValueError):
        async with Stopwatch() as sw:
            raise ValueError("boom")
    assert sw.seconds is not None
```

### A2.3 What the check kit should print

The content team's expectation, not a tested result: 15 lines, all starting with `PASS`. With 2 workers the six calls take about 1.7 seconds: `auth` and `billing` start at 0; `search` takes `auth`'s worker at 0.3 and is cut off at 1.3; `profile` takes `billing`'s worker at 0.5, then `inventory` at 0.9, then `email` at 1.1, finishing at 1.7. One at a time they would take about 3 seconds.

### A2.4 The reasoning for each decision

**1. A bounded queue and a fixed number of workers.** One task per name would start 500 calls at once. Workers cap calls in flight at `workers`, and `maxsize=workers` makes the producer wait at `put()`, so the queue never holds 500 items either. That is back-pressure.

**2. `task_done()` in `finally`.** `join()` waits until every item is marked done. If the item fails before `task_done()`, `join()` hangs for ever (common mistake 13). `finally` runs for success, failure and cancellation.

**3. `except Exception` in the worker, and nowhere else.** A worker that dies on one bad item stops serving the queue, and with no live workers the producer blocks at `put()`. So the worker needs a per-item net. It is `except Exception` and not a bare `except:` because `CancelledError` is a `BaseException`: the net must not catch the cancel that stops the worker at the end (common mistake 12). The record names the exception type, so the failure is not disguised as "service down".

**4. Results by index.** Workers finish in any order, so each item carries its index and writes `results[index]`. This is the queue version of `gather`'s input-order guarantee.

**5. Cleanup in `finally`.** If `put()` is cancelled or something goes wrong in the producer, the workers would otherwise stay in `await queue.get()` for ever (common mistake 14). The `finally` cancels them and `gather(..., return_exceptions=True)` collects the cancellations, which is the official pattern.

**6. The `Lock` is needed because `slow_store_add` has an `await` between its read and its write.** Four workers finishing together would all read `0`, and all write `1`. Check 4i catches it: the store would end as `{"ok": 1}` and not `{"ok": 4}` (lab step 23 shows the same effect). The lock goes around the whole call, not inside it, because `slow_store_add` is a given function you must not edit. Without the `await`, no lock would be needed, since a task is suspended only at an `await`.

**7. The `ContextVar` is read in the worker.** Workers are created inside `run_pool`, after the caller set the id, so each worker's task starts with a copy of the caller's context. No argument carries the id. The variable is created at module level, never in a function (common mistake 20).

**8. `stream_checks` keeps its tasks in a list and cancels them in `finally`.** If the caller breaks out and calls `aclose()` (which `aclosing` does), the generator gets its cleanup at that moment, and the five slow calls are cancelled instead of running on (common mistake 16). The `for` over `as_completed(tasks)` is the plain form, which works on 3.11. A timeout on `as_completed` would not cancel anything either (common mistake 15), which is why the cancel is explicit here.

**9. `Stopwatch.__aexit__` returns `False`.** A true value would tell Python the error is handled and silently swallow the body's exception. Setting `seconds` before returning means the time is available even after a failure.

**10. `slow_store_add` is not edited.** It is a stand-in for a real slow store, where you also could not change the code. The fix belongs in the caller.

### A2.5 What this reference still does not do

- It does not limit the start rate. Workers cap calls in flight, not calls per second (lesson 3.19).
- A worker that catches `Exception` hides a programming error as a record. For a status board that is acceptable because the record names the type; for other code, log it too.
- `stream_checks` starts every task at once, so it is not bounded. For 500 names, feed it through the pool pattern instead.
- `Queue.shutdown()` (3.13) would end the workers more cleanly, but the exercise keeps to 3.11.

---

## Part B — Debug task: the nightly report builder

### B.1 The three faults

| # | Symptom | Where | Fault | Lesson section 8 |
|---|---|---|---|---|
| 1 | Audit log always empty, a `RuntimeWarning` in the output | `build_report`, the `write_audit(...)` line | The coroutine function is called without `await`, so the write never runs | Mistake 1 |
| 2 | Crash with an `ExceptionGroup` when a source is down | `build_report`, `except ValueError as exc:` | The TaskGroup raises a group, and a plain `except ValueError` does not match a group | Mistake 3 |
| 3 | Crash with `TimeoutError` when a source hangs; handler never runs | `load_all`, the `try` / `except TimeoutError` inside the `async with asyncio.timeout(limit)` | The `TimeoutError` can only be caught outside the context manager | Mistake 2 |

### B.2 Fault 1 — the audit line is never written

**Cause.** `write_audit(...)` is a coroutine function. Calling it gives a coroutine and runs nothing. Nobody awaits the coroutine, so `AUDIT.append` never happens, and Python prints `RuntimeWarning: coroutine 'write_audit' was never awaited`. The report itself is unaffected, which is why this survived every demo.

**Fix.** One word:

```python
    await write_audit(f"ok={report['ok']} note={report['note']}")
```

**Why `await` and not `asyncio.create_task`.** The docs offer both. Here the caller wants the audit line to exist before the report is returned, so it waits. A bare `create_task` would also add two new problems from the lesson: a task nobody holds a reference to, and a failure that is only logged.

**How you could have found it.** The warning names the function. Reading warnings in job output is the whole diagnosis.

### B.3 Fault 2 — the handler that does not match

**Cause.** `load_all` runs the sections in a TaskGroup. When `returns` raises `ValueError`, the TaskGroup cancels the remaining tasks and then raises an `ExceptionGroup` that contains the `ValueError`. `except ValueError` matches a bare `ValueError`, not a group, so the group goes straight past the handler and the program crashes. The reliable sign is the word `ExceptionGroup` in the traceback. A line like `(1 sub-exception)` is expected too, but its exact wording is not verified, so go by what you saw.

**Fix.** Add the star, and print the group. Printing `{group!r}` is enough here; the cleaner option is to read `group.exceptions` (or use `split` / `subgroup`, lesson 3.13) and join their `str()` values, for example `'; '.join(str(e) for e in group.exceptions)`:

```python
    except* ValueError as group:
        report["note"] = f"a source failed: {group!r}"
```

**Why this handler can stay where it is.** It only sets a value in `report`. There is no `return` inside it, and no plain `except` on the same `try`, so the one-character change is enough.

### B.4 Fault 3 — the timeout handler in the wrong place

**Cause.** When the limit runs out, `asyncio.timeout` cancels the current task and turns the `CancelledError` into `TimeoutError` as the block exits. Inside the block there is no `TimeoutError` to catch yet, so the inner handler never runs. The `TimeoutError` appears outside `load_all`, where nothing handles it.

**Fix.** Move the `try` / `except` around the `async with`:

```python
async def load_all(limit):
    """Load every section at the same time, or give up after `limit` seconds."""
    try:
        async with asyncio.timeout(limit):
            async with asyncio.TaskGroup() as tg:
                tasks = [tg.create_task(load_section(name)) for name in SOURCES]
            return [task.result() for task in tasks]
    except TimeoutError:
        print("Loading timed out, returning no sections.")
        return []
```

**Why the two handlers do not clash.** The `except TimeoutError` is in `load_all`, and the `except* ValueError` is in `build_report`. They are on different `try` statements, so the rule against mixing `except` and `except*` on one `try` (language reference, compound statements) does not come up.

### B.5 The fixed `build_report`

```python
async def build_report(limit):
    report = {"ok": False, "sections": [], "note": ""}
    try:
        report["sections"] = await load_all(limit)
        report["ok"] = len(report["sections"]) == len(SOURCES)
        report["note"] = "complete" if report["ok"] else "timed out"
    except* ValueError as group:
        report["note"] = f"a source failed: {group!r}"
    await write_audit(f"ok={report['ok']} note={report['note']}")
    return report
```

### B.6 Expected output after the fixes

The content team's expectation, not a tested result.

| Scenario | Output |
|---|---|
| 1 | `report: {'ok': True, 'sections': ['sales: 100 rows', 'stock: 100 rows', 'returns: 100 rows'], 'note': 'complete'}`, then `audit: ['ok=True note=complete']`, elapsed about `0.5s` |
| 2 | `'ok': False`, `'sections': []`, a note like `a source failed: ExceptionGroup('...', [ValueError('returns source is down')])`, one audit line, elapsed about `0.3s` |
| 3 | `Loading timed out, returning no sections.`, then `'ok': False`, `'note': 'timed out'`, one audit line, elapsed about `1.1s` |

### B.7 The extra question

*In scenario 2 after the fix, the run takes about 0.3 seconds although `stock` needs 0.4. Why?*

`returns` fails after 0.2 seconds. That is the first failure in the group, so the TaskGroup cancels `sales` and `stock` before they finish. Nothing waits for the 0.4 seconds. The rest of the time is the 0.05-second audit write. This is the TaskGroup's failure rule working for you: you stop paying for work you will throw away.

### B.8 What to take from this task

- All three faults leave code that looks handled. Each has a handler or a call in the right-looking place. Only the run tells you otherwise.
- Each has one clear sign: a `never awaited` warning, `ExceptionGroup` in a traceback, and a `TimeoutError` traceback next to a handler that did not run.
- A weakness that remains after the fixes: `load_all` returns `[]` for a timeout, and `build_report` infers "timed out" from the length of the list. A record that says what happened, as `check_one` returns in the exercise, would be clearer. You were asked to change as little as possible, so the reference leaves it.

---

## Part B2 — Debug task Part 2: the batch loader (added 2026-11, deepening)

### B2.1 The fault

| # | Symptom | Where | Fault | Lesson section 8 |
|---|---|---|---|---|
| 4 | The job never finishes on a night with one corrupt item, and nothing is reported | `worker`, the `queue.task_done()` call inside the `try` | `task_done()` runs only when `load_item` succeeds. A corrupt item goes to the `except`, which never calls it, so `queue.join()` waits for ever | Mistake 13 |

### B2.2 Cause

`join()` "Blocks until all items are received and processed." Each `get()` must be matched by one `task_done()`. For item 3, `get()` ran, `load_item` raised, the `except ValueError` handled it, and the loop went round to `get()` again without calling `task_done()`. The count of unfinished items stayed at 1, so `join()` never returned. The other five items were handled, which is why `DONE` looked right when the job was abandoned. Nothing was raised, so there was nothing to see: the only sign is a job that does not end. This also explains why normal nights were fine.

### B2.3 Fix

Move `task_done()` into a `finally` block, so that it runs for success and for failure:

```python
async def worker(queue):
    while True:
        n = await queue.get()
        try:
            DONE.append(await load_item(n))
        except ValueError as exc:
            DONE.append(f"skipped: {exc}")
        finally:
            queue.task_done()
```

Expected output after the fix: scenario 1 is unchanged. Scenario 2 prints `result: [10, 20, 40, 50, 60, 'skipped: item 3 is corrupt']` and `elapsed` of about `0.2s` (the content team's expectation, not a tested result). The list is sorted by `str`, so the numbers come first and the `skipped` text last.

### B2.4 Why not just add a second `task_done()` in the `except`

That would work for this one path, but it needs two calls that must stay in step. Calling `task_done()` more times than items were placed raises `ValueError`, so a later edit that makes both run would turn a hang into a crash. A single call in `finally` is correct on every path, including cancellation.

### B2.5 The extra question

*A `KeyError` from `load_item` is still not handled. What happens to that worker, to the job, and what do you do?*

With `finally`, the `KeyError` still leaves the loop: the `finally` runs `task_done()` and the exception ends that worker task. `join()` can still return, because the item is counted. But the pool is now one worker smaller, and its error is only seen when the final `gather(..., return_exceptions=True)` collects it, which drops it unless you read the list. If every worker meets one such item, nobody drains the queue and the producer blocks at `put()` or `join()` waits for the rest, which is a hang again. The fix is a per-item safety net in the worker: catch `Exception` (not `CancelledError`, which is a `BaseException`), turn the failure into a record that names the exception type, and keep `finally: queue.task_done()`. The exercise's `run_pool` does exactly this.
