Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`mock_services.py`, `check_board.py`) and the outputs stated for it.

# 1.4 Solo exercise — a service status board

Build this from a blank file. Do not copy your lab files and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 90 minutes.

**Cost:** none. The services are fake and live in memory. No network, no account, no API key.

**Before you start.** Work in the lab's `work/` folder with its virtual environment active (`source .venv/bin/activate`). You need Python 3.11 or newer, and `pytest` and `pytest-asyncio` from lab step 0. There are no environment variables to set and no secrets in this exercise.

---

## Goal

An operations team wants a status board. It asks six internal services "are you up?" and shows the answers. Some services are slow, and some are down. You will write the code that asks them all at the same time and copes with both.

The team needs two different behaviours, and you will build both:

- **The board.** Show whatever each service answered. One broken or slow service must not hide the others.
- **The release gate.** A release may go ahead only if every service in a list is up. As soon as one is known to be down, stop asking the rest.

All data is synthetic. No real system is touched.

---

## Starter: the mock services

This is the mock API, not part of your answer. Copy it into a file named `mock_services.py`. Do not change it.

```python
"""Fake internal services. Synthetic data. Test scaffolding only: do not edit."""
import asyncio


class ServiceError(Exception):
    """Raised when a fake service answers with an error."""


SERVICES = {
    "auth":      {"delay": 0.3, "mode": "ok"},
    "billing":   {"delay": 0.5, "mode": "error"},
    "search":    {"delay": 5.0, "mode": "ok"},     # far too slow
    "profile":   {"delay": 0.4, "mode": "ok"},
    "inventory": {"delay": 0.2, "mode": "ok"},
    "email":     {"delay": 0.6, "mode": "ok"},
}

# Counters the check script reads. "peak" is the most calls in flight at one moment.
STATS = {"started": 0, "running": 0, "peak": 0, "finished": 0, "cancelled": 0}


async def call_service(name):
    """Ask one fake service for its status. Unknown names raise KeyError."""
    spec = SERVICES[name]
    STATS["started"] += 1
    STATS["running"] += 1
    STATS["peak"] = max(STATS["peak"], STATS["running"])
    try:
        await asyncio.sleep(spec["delay"])        # stand-in for a real slow call
        if spec["mode"] == "error":
            raise ServiceError(f"{name} returned HTTP 503")
        STATS["finished"] += 1
        return {"service": name, "status": "up"}
    except asyncio.CancelledError:
        STATS["cancelled"] += 1
        raise
    finally:
        STATS["running"] -= 1
```

What you need to know about it:

- `await call_service(name)` waits for the service's `delay`, then returns `{"service": name, "status": "up"}`.
- `billing` raises `ServiceError` after 0.5 seconds.
- `search` takes 5 seconds. Nobody wants to wait that long.
- A name that is not in `SERVICES` raises `KeyError`. Treat that as a failure you did not plan for.

---

## Requirements

Write everything below in a new file named `board.py`.

### R1. Module layout

`board.py` must expose these three coroutine functions, because the check script imports them:

| Name | What it does |
|---|---|
| `check_one(name, limit)` | Asks one service, with a time limit in seconds. Always returns a record. |
| `check_all(names, limit, max_at_once)` | The board. Asks every service in `names` at the same time. Returns a list of records. |
| `check_all_or_nothing(names, overall_limit)` | The release gate. Returns one result dictionary. |

It also has a `main()` coroutine (R5). Importing `board` must not run anything. Put the entry point at the very end of the file like this, so that it runs only when you type `python board.py`:

```python
if __name__ == "__main__":
    asyncio.run(main())
```

(`__name__` equals `"__main__"` only in the file you run directly, not in a file that is imported.)

### R2. `check_one(name, limit)`

- Calls `call_service(name)` with a time limit of `limit` seconds.
- Never raises for the two failures you expect. It returns a record instead:

| Outcome | Record |
|---|---|
| The service answered | `{"name": name, "ok": True, "value": <what call_service returned>}` |
| The limit ran out | `{"name": name, "ok": False, "error": <text that contains "timed out">}` |
| `ServiceError` | `{"name": name, "ok": False, "error": <the text of the exception>}` |

- It handles `TimeoutError` and `ServiceError` only. Do not write `except Exception` in this function.

### R3. `check_all(names, limit, max_at_once)` — the board

- Runs `check_one` for every name at the same time, each with its own `limit`.
- At most `max_at_once` calls to the service are in flight at any moment.
- The time a call spends waiting for its turn does not count against its `limit`. The limit is for the call itself.
- Returns a list with exactly one record per name, in the same order as `names`, whichever finished first.
- One failure never costs you the other results, and `check_all` itself never raises because of one call. That includes a failure you did not plan for, such as the `KeyError` for an unknown name. Such a call ends up as a record with `"ok": False` and an `error` text that names the kind of exception.
- Every item in the returned list is a dictionary. Never an exception object.
- If `max_at_once` is below 1, raise `ValueError` with a clear message before any call starts.
- An empty `names` list returns an empty list.

### R4. `check_all_or_nothing(names, overall_limit)` — the release gate

- Runs `call_service` for every name at the same time. No per-call limit and no `max_at_once` here.
- One time limit, `overall_limit` seconds, covers the whole group.
- As soon as one call fails with `ServiceError`, the calls that are still running are cancelled. Do not wait for them.
- Returns one dictionary:

| Outcome | Result |
|---|---|
| Every service answered | `{"ok": True, "values": [...]}` with the values in the order of `names` |
| At least one `ServiceError` | `{"ok": False, "error": <text>}`. The text must not contain "timed out" |
| The overall limit ran out | `{"ok": False, "error": <text that contains "timed out">}` |

### R5. `main()`

When you run `python board.py`, it:

1. Calls `check_all` for all six services with `limit=1.0` and `max_at_once=3`.
2. Prints one line per service: the name, then `up`, or `DOWN` followed by the error text.
3. Prints how long the board took, to one decimal place.
4. Calls `check_all_or_nothing(["auth", "profile", "inventory"], 2.0)` and prints the result.

### R6. Your own tests

Write `test_board.py` with at least three async tests, using `pytest-asyncio` as in lab step 13:

- one for a `check_one` success,
- one for a `check_one` timeout,
- one that proves `check_all` keeps the good results when one service fails.

Keep every test fast: no test should wait more than about 1 second.

---

## Constraints

These constraints are for Part 1 (`board.py`). Part 2, added below, has its own.

- Standard library only in `board.py` (`asyncio`, `time`), plus the import from `mock_services`.
- Use what the lesson taught: `asyncio.TaskGroup`, `asyncio.timeout`, `except*`, `asyncio.gather`, `asyncio.Semaphore`. Do not use `asyncio.wait_for` or `asyncio.wait`.
- No `time.sleep` anywhere.
- No bare `asyncio.create_task`. Every task belongs to a TaskGroup or is passed to `gather`.
- Call `asyncio.run` once, in the entry point only.
- Do not edit `mock_services.py`.
- No secrets are needed. If you ever swap in a real service, its key comes from an environment variable, never from a file.

**Two notes, so that you do not lose time on them**

- Outside the lesson: to pass a list of coroutines to `gather`, unpack it with a star: `asyncio.gather(*my_list, return_exceptions=True)`.
- Taught in lesson 3.7: `return` is not allowed inside an `except*` block (language reference: https://docs.python.org/3/reference/compound_stmts.html).

---

## How to check it works

### Check kit — `check_board.py`

This is test scaffolding, not part of your answer. Copy it into the same folder. It runs your three functions against the mock services and reads the `STATS` counters. It takes about 6 seconds.

```python
"""Offline checks for board.py. No network, no cost. Takes about 6 seconds."""
import asyncio
import time

import board
from mock_services import STATS

ALL = ["auth", "billing", "search", "profile", "inventory", "email"]


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def reset():
    for key in STATS:
        STATS[key] = 0


def up(name):
    return {"service": name, "status": "up"}


async def timed(coro):
    start = time.perf_counter()
    result = await coro
    return result, time.perf_counter() - start


async def run_checks():
    # --- Check 1: check_one ---
    reset()
    record, seconds = await timed(board.check_one("auth", 1.0))
    check("1a success gives the success record",
          record == {"name": "auth", "ok": True, "value": up("auth")})

    record, seconds = await timed(board.check_one("billing", 1.0))
    check("1b ServiceError becomes an error record with the exception text",
          record.get("name") == "billing" and record.get("ok") is False
          and "503" in record.get("error", ""))

    reset()
    record, seconds = await timed(board.check_one("search", 0.5))
    check("1c a timeout becomes an error record that says 'timed out'",
          record.get("ok") is False and "timed out" in record.get("error", ""))
    check("1d gave up after about 0.5s, not 5s", seconds < 1.5)
    check("1e the slow call was cancelled, not left running",
          STATS["cancelled"] == 1 and STATS["running"] == 0)

    # --- Check 2: check_all, the board ---
    reset()
    records, seconds = await timed(board.check_all(ALL, 1.0, 3))
    all_dicts = all(isinstance(r, dict) for r in records)
    check("2a one dictionary per name, in input order",
          all_dicts and [r.get("name") for r in records] == ALL)
    check("2b only billing and search are down",
          all_dicts and [r.get("ok") for r in records]
          == [True, False, False, True, True, True])
    check("2c never more than 3 calls in flight, and 3 were used",
          STATS["peak"] == 3)
    check("2d the calls overlapped (about 1.3s, not 3s)", seconds < 2.2)
    check("2e nothing is still running", STATS["running"] == 0)

    reset()
    records, seconds = await timed(board.check_all(["auth", "nope", "inventory"], 1.0, 3))
    all_dicts = all(isinstance(r, dict) for r in records)
    check("2f an unplanned failure becomes a record and the others survive",
          all_dicts and [r.get("name") for r in records] == ["auth", "nope", "inventory"]
          and [r.get("ok") for r in records] == [True, False, True])

    reset()
    records, seconds = await timed(board.check_all(["auth", "inventory", "profile"], 1.0, 1))
    check("2g max_at_once=1 runs one call at a time",
          STATS["peak"] == 1 and all(r.get("ok") for r in records))

    records, seconds = await timed(board.check_all([], 1.0, 3))
    check("2h an empty list gives an empty list", records == [])

    reset()
    try:
        async with asyncio.timeout(2):
            await board.check_all(["auth"], 1.0, 0)
        check("2i max_at_once=0 is rejected with ValueError", False)
    except ValueError:
        check("2i max_at_once=0 is rejected with ValueError before any call starts",
              STATS["started"] == 0)
    except TimeoutError:
        check("2i max_at_once=0 is rejected with ValueError (your code hung instead)", False)

    # --- Check 3: check_all_or_nothing, the release gate ---
    reset()
    names = ["auth", "profile", "inventory"]
    result, seconds = await timed(board.check_all_or_nothing(names, 2.0))
    check("3a all up gives ok=True and the values in input order",
          result.get("ok") is True and result.get("values") == [up(n) for n in names])
    check("3b the calls ran at the same time (about 0.4s, not 0.9s)", seconds < 0.7)

    reset()
    result, seconds = await timed(
        board.check_all_or_nothing(["auth", "billing", "email", "search"], 2.0))
    check("3c one ServiceError gives ok=False, and the text does not say 'timed out'",
          result.get("ok") is False and "timed out" not in result.get("error", "timed out"))
    check("3d stopped at the first failure (about 0.5s), not at the 2s limit", seconds < 1.2)
    check("3e the two unfinished calls were cancelled",
          STATS["cancelled"] == 2 and STATS["finished"] == 1)

    reset()
    result, seconds = await timed(board.check_all_or_nothing(["auth", "search"], 0.5))
    check("3f the overall limit gives ok=False and says 'timed out'",
          result.get("ok") is False and "timed out" in result.get("error", ""))
    check("3g gave up at about 0.5s and cancelled the slow call",
          seconds < 1.2 and STATS["cancelled"] == 1)


asyncio.run(run_checks())
```

Run it:

```bash
python check_board.py
```

**Pass mark:** every line starts with `PASS`. There are 21 lines.

If a line says `FAIL`, or the script crashes, read this table before you change code:

| What you see | What it usually means |
|---|---|
| A `ServiceError` or `TimeoutError` traceback out of `check_one` | A handler is missing, or the `except TimeoutError` is in the wrong place |
| `2b` fails and `email` is the one that is wrong | Your time limit also counts the time spent waiting for a turn |
| `2c` fails | No limit on calls in flight, or the limit is not the one passed in |
| `2d` fails | Something runs the calls in a line |
| A `KeyError` traceback, or an `ExceptionGroup` traceback, at `2f` | One unplanned failure took down the whole board |
| `2i` says your code hung | `max_at_once` was not checked before use |
| A `SyntaxError` when `board` is imported | Read the notes under Constraints |
| `3d` or `3e` fails | The release gate waits for calls it no longer needs |
| `3f` crashes with `TimeoutError` | The handler cannot catch it where you put it |

### Check your script output

```bash
python board.py
```

Expected: six lines in the order `auth`, `billing`, `search`, `profile`, `inventory`, `email`. `billing` and `search` are `DOWN`, with an error text that mentions `503` for one and `timed out` for the other. The other four are `up`. The board time is about `1.3s`. The last line shows `ok` as `True` with three values. No warning and no traceback appears.

### Check your own tests

```bash
python -m pytest
```

Expected: at least three tests pass, and the run takes only a few seconds.

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `board.py`. Topic 1.5 replaces a fake call with a real HTTP call, and this shape is the one you will reuse.

**Part 2 (added 2026-11) follows. Finish Part 1 first: Part 2 imports your `check_one`.**

---

# Part 2 — worker pool, live results and shared state (added 2026-11, deepening)

**Time:** about 60 minutes. **Cost:** none. Same mock services, no network, no key, no secrets.

## Goal (Part 2)

The team now has 500 services, not six. Starting one task per service is no longer sensible. You will write `pipeline.py` with a fixed pool of workers, a way to see results as they arrive, a timing helper and a shared tally that stays correct under concurrency.

Use your own `check_one` from `board.py`: `from board import check_one`. Do not change `mock_services.py`.

## Starter (Part 2)

Copy this function into `pipeline.py` unchanged. It stands in for a slow write to a shared store:

```python
async def slow_store_add(store, key):
    """Add 1 to store[key]. Slow on purpose. Test scaffolding: do not edit."""
    value = store.get(key, 0)
    await asyncio.sleep(0.01)
    store[key] = value + 1
```

## Requirements (Part 2)

### R7. `run_pool(names, workers, limit, store)`

- A coroutine function in `pipeline.py`. Starts exactly `workers` worker tasks that pull `(index, name)` items from one `asyncio.Queue`.
- The queue is bounded: `maxsize` equals `workers`. The producer uses `await queue.put(...)`.
- Each worker runs `check_one(name, limit)` for its item.
- A failure you did not plan for (for example the `KeyError` for an unknown name) must not kill the worker and must not hang `join()`. The item becomes a record `{"name": name, "ok": False, "error": <text that names the exception type>}`.
- Returns a list with one record per name, in the order of `names`, whichever finished first. Every item is a dictionary.
- When the work is done, no worker task is left running. They are cancelled and collected with `gather(..., return_exceptions=True)`, and this happens even if something goes wrong while the producer is putting items.
- `workers` below 1 raises `ValueError` before any task is created or any call starts.
- An empty `names` list returns an empty list.

### R8. Shared tally

- After each record is made, the worker adds 1 to `store["ok"]` or `store["down"]` by calling `await slow_store_add(store, key)`.
- When `run_pool` returns, `store` must hold the right totals even when many workers finish at the same moment. (Hint: read lesson 3.18 and common mistake 19.)

### R9. Request id from a `ContextVar`

- At module level in `pipeline.py`: `request_id = contextvars.ContextVar("request_id", default="-")`.
- Every record returned by `run_pool` gets a key `"request_id"` whose value is read **inside the worker** with `request_id.get()`. The id is not passed to `run_pool` or to the worker as an argument. The caller sets it before calling `run_pool`.

### R10. `stream_checks(names, limit)`

- An **async generator** (`async def` with `yield`). It starts one `check_one` task per name and yields each record as soon as it finishes, in finish order. (Use `asyncio.as_completed`.)
- If the caller stops early (`break`), the calls that are still running must be cancelled, and the cleanup must run when the caller closes the generator with `aclosing`. Keep every task in a list so that you can cancel them in a `finally` block and collect them with `gather(..., return_exceptions=True)`.

### R11. `Stopwatch`

- A class with `async def __aenter__` and `async def __aexit__`. Used as `async with Stopwatch() as sw:`.
- After the block, `sw.seconds` holds the elapsed time. It is set even when the body raised.
- It must not swallow errors from the body.

### R12. Tests

Add at least three more async tests to `test_board.py` (or a new `test_pipeline.py`): one for `run_pool` order and totals, one for `stream_checks` finish order, one for `Stopwatch` not swallowing an error. Keep each under about 1.5 seconds.

## Constraints (Part 2)

- Standard library only: `asyncio`, `contextvars`, `contextlib`, `time`.
- `except Exception` is allowed in the worker only, for the per-item safety net. It does not catch `CancelledError`, which is a `BaseException`. Do not write a bare `except:`.
- No `time.sleep`. No `asyncio.wait`. `asyncio.run` stays out of `pipeline.py`.
- A task made with `asyncio.create_task` is allowed in Part 2, but you must keep it in a list and cancel and collect it, as the lesson's worker-pool pattern shows.
- Do not use `Queue.shutdown()` or `async for` over `as_completed` (they need Python 3.13). Your code must run on 3.11.

## How to check it works (Part 2)

### Check kit — `check_pipeline.py`

Test scaffolding, not part of your answer. Put it next to `pipeline.py`. About 5 seconds.

```python
"""Offline checks for pipeline.py. No network, no cost. Takes about 5 seconds."""
import asyncio
import time
from contextlib import aclosing

import pipeline
from mock_services import STATS

ALL = ["auth", "billing", "search", "profile", "inventory", "email"]


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def reset():
    for key in STATS:
        STATS[key] = 0


async def timed(coro):
    start = time.perf_counter()
    result = await coro
    return result, time.perf_counter() - start


async def run_checks():
    pipeline.request_id.set("req-42")

    # --- run_pool ---
    reset()
    store = {}
    records, seconds = await timed(pipeline.run_pool(ALL, 2, 1.0, store))
    all_dicts = all(isinstance(r, dict) for r in records)
    check("4a one dictionary per name, in input order",
          all_dicts and [r.get("name") for r in records] == ALL)
    check("4b only billing and search are down",
          all_dicts and [r.get("ok") for r in records]
          == [True, False, False, True, True, True])
    check("4c never more than 2 calls in flight, and nothing left running",
          STATS["peak"] == 2 and STATS["running"] == 0)
    check("4d the calls overlapped (about 1.7s, not 3s)", seconds < 2.6)
    check("4e the tally is right", store == {"ok": 4, "down": 2})
    check("4f every record carries the request id read in the worker",
          all_dicts and all(r.get("request_id") == "req-42" for r in records))

    reset()
    store = {}
    try:
        async with asyncio.timeout(3):
            records, seconds = await timed(
                pipeline.run_pool(["auth", "nope"], 2, 1.0, store))
        check("4g an unknown name becomes a record that names KeyError, and join() does not hang",
              [r.get("ok") for r in records] == [True, False]
              and "KeyError" in records[1].get("error", "")
              and store == {"ok": 1, "down": 1})
    except TimeoutError:
        check("4g an unknown name becomes a record (your code hung instead)", False)

    reset()
    try:
        await pipeline.run_pool(["auth"], 0, 1.0, {})
        check("4h workers=0 is rejected with ValueError", False)
    except ValueError:
        check("4h workers=0 is rejected with ValueError before any call starts",
              STATS["started"] == 0)

    reset()
    store = {}
    await pipeline.run_pool(["auth"] * 4, 4, 1.0, store)
    check("4i four calls finishing at the same moment are all counted",
          store == {"ok": 4})

    # --- stream_checks ---
    reset()
    seen = []
    async for record in pipeline.stream_checks(ALL, 1.0):
        seen.append(record)
    names_seen = [r.get("name") for r in seen]
    check("5a records arrive in finish order (inventory, auth, profile, billing, email, search)",
          names_seen == ["inventory", "auth", "profile", "billing", "email", "search"])

    reset()
    start = time.perf_counter()
    async with aclosing(pipeline.stream_checks(ALL, 1.0)) as stream:
        async for record in stream:
            first = record
            break
    seconds = time.perf_counter() - start
    check("5b the first record is the fastest service", first.get("name") == "inventory")
    check("5c breaking out cancelled the other five and left nothing running",
          STATS["cancelled"] == 5 and STATS["running"] == 0)
    check("5d it did not wait for the slow calls", seconds < 1.0)

    # --- Stopwatch ---
    async with pipeline.Stopwatch() as sw:
        await asyncio.sleep(0.2)
    check("6a Stopwatch measures the block", 0.15 <= sw.seconds < 0.6)

    try:
        async with pipeline.Stopwatch() as sw2:
            raise ValueError("boom")
        check("6b Stopwatch does not swallow errors", False)
    except ValueError:
        check("6b Stopwatch does not swallow errors, and seconds is set",
              sw2.seconds is not None)


asyncio.run(run_checks())
```

The finish order with `limit=1.0` is: `inventory` at 0.2s, `auth` at 0.3s, `profile` at 0.4s, `billing` at 0.5s, `email` at 0.6s, `search` (timed out) at 1.0s. This is what check 5a expects.

Run it:

```bash
python check_pipeline.py
```

**Pass mark:** every line starts with `PASS`. There are 15 lines.

| What you see | What it usually means |
|---|---|
| `4a` or `4b` fails | Results are not stored by index, or the safety net is missing |
| `4c` fails with a peak of 3 or more | More workers than asked for, or one task per name |
| `4d` fails | The workers wait for each other |
| `4e` or `4i` fails | The tally is updated without a lock |
| `4f` fails | The id is read in `run_pool`, not in the worker, or never set |
| `4g` says your code hung | A failed item skipped `task_done()` |
| `4h` fails | `workers` was not checked first |
| `5a` fails | You yield in input order, or `gather` was used |
| `5c` fails | The leftover calls are not cancelled when the generator is closed |
| `6b` fails | `__aexit__` returns a true value |
| The script ends but the process does not | A worker was not cancelled |

### Then grade yourself (Part 2)

Open `rubric.md`, the items marked "Part 2", and grade `pipeline.py` the same way. Then read `solution.md`, Part A2.
