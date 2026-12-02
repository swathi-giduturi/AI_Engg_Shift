# 1.4 Rubric — grade your own exercise

Use this on your `board.py` and `test_board.py` from `exercise.md`. Grade them before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_board.py` runs to the end and all 21 lines start with `PASS` | Run it |
| M2 | `check_one` puts a time limit on the call with `asyncio.timeout`, and the `except TimeoutError` is outside the `async with` | Checks 1c, 1d; read the function |
| M3 | A timed-out call is cancelled, not left running | Check 1e |
| M4 | `check_one` returns a record for success, timeout and `ServiceError`, and raises for none of them | Checks 1a, 1b, 1c |
| M5 | `check_all` runs the calls at the same time, not in a line | Check 2d |
| M6 | `check_all` returns one dictionary per name, in input order | Check 2a |
| M7 | One failing call never costs the other results, including a failure nobody planned for | Checks 2b, 2f |
| M8 | Calls in flight never exceed `max_at_once` | Checks 2c, 2g |
| M9 | `check_all_or_nothing` uses a TaskGroup, and a failed service is handled with `except*` | Checks 3c, 3e; read the function |
| M10 | The first failure in the release gate cancels the unfinished calls | Checks 3d, 3e |
| M11 | The overall time limit is handled and reported as "timed out" | Checks 3f, 3g |
| M12 | `python board.py` prints the board with no warning and no traceback | Run it and read every line of output |
| M13 | At least three async tests in `test_board.py` pass with `python -m pytest` | Run it |
| M14 | Importing `board` runs nothing: `asyncio.run` is called once, behind the `__name__` check | Read the last lines of the file |
| M15 | Part 2: `check_pipeline.py` runs to the end and all 15 lines start with `PASS` (added 2026-11) | Run it |
| M16 | Part 2: `run_pool` uses a bounded `asyncio.Queue` and exactly `workers` worker tasks, and `task_done()` is in a `finally` block (added 2026-11) | Checks 4c, 4g; read `worker` |
| M17 | Part 2: after `run_pool` returns, no worker is left running, and the cancel-and-collect sits in a `finally` (added 2026-11) | Check 4c; read `run_pool` |
| M18 | Part 2: the tally is correct when calls finish at the same moment, because the read-modify-write is guarded by an `asyncio.Lock` (added 2026-11) | Checks 4e, 4i |
| M19 | Part 2: the request id is read with a module-level `ContextVar` inside the worker, not passed as an argument (added 2026-11) | Check 4f; read the signatures |
| M20 | Part 2: `stream_checks` is an async generator, yields in finish order, and cancels leftover calls when closed (added 2026-11) | Checks 5a, 5c, 5d |
| M21 | Part 2: `Stopwatch` is an async context manager that sets `seconds` and does not swallow errors (added 2026-11) | Checks 6a, 6b |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Right tool for each job | The board uses `gather(return_exceptions=True)`. The release gate uses a TaskGroup. You can say in one sentence why not the other way round |
| Q2 | Narrow handlers | `check_one` names `TimeoutError` and `ServiceError`. No `except Exception`, and no bare `except:` anywhere |
| Q3 | The safety net is real | A result that is an exception object is turned into an error record that names the exception type. It is not dropped, and not passed on as it is |
| Q4 | The limit is for the call | The time limit starts after the call gets its slot, not while it waits for one (check 2b, `email`) |
| Q5 | Clear error records | Every failure record has `name`, `ok` and an `error` text that a person can act on. A timeout says how long the limit was |
| Q6 | Input check | `max_at_once` below 1 raises `ValueError` with a message that names the bad value, before any call starts |
| Q7 | No lost tasks | No bare `asyncio.create_task`. Every task belongs to a TaskGroup or to `gather` |
| Q8 | Results read in the right place | In the release gate, `task.result()` is read after the TaskGroup block has exited |
| Q9 | Tests | Tests cover success, timeout and partial results. Each asserts on the record's content, not only that "something came back". None waits more than about 1 second |
| Q10 | Readability | One function per job. Each fits on one screen. The nested `try` in the release gate has no extra code mixed into it |
| Q11 | Part 2: safety net in the worker (added 2026-11) | `except Exception`, not a bare `except:`, so `CancelledError` still stops the worker. The record names the exception type. `task_done()` is in `finally`, not in an `except` as well |
| Q12 | Part 2: back-pressure (added 2026-11) | The queue is bounded by `workers`. You can say what would happen with `maxsize=0` and 500 names |
| Q13 | Part 2: cleanup on early exit (added 2026-11) | `stream_checks` cancels and collects leftover tasks in `finally`, and your test or caller uses `aclosing`. You can say what goes wrong without it |
| Q14 | Part 2: lock scope (added 2026-11) | The lock covers only the read-modify-write, not the whole `check_one` call, so the checks still run at the same time. You can say why no lock is needed when there is no `await` in the gap |

**Reading your score (Part 1 only, items Q1 to Q10, maximum 20):** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

**Reading your score (Part 1 and Part 2, items Q1 to Q14, maximum 28, added 2026-11):** 22 to 28 with all must-haves M1 to M21 is a strong answer. 15 to 21: fix the zeros and re-run both check scripts. 14 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the board built on a TaskGroup? Then one failure cancels the calls that would have succeeded. That is the opposite of what a board needs.
- Is the release gate built on `gather`? With the default setting, the other calls are not cancelled when one fails, so the gate keeps paying for answers it will not use.
- Does `check_all` return a mix of dictionaries and exception objects? Then every caller must remember to check, and one day one will not.
- Can the caller tell a timeout from a service error from an unplanned fault? If all three produce the same text, the board hides information the team needs.
- Is the semaphore a module-level variable? Then its size cannot come from `max_at_once`, and every caller shares one counter.
- Is the "how many at once" logic mixed into `check_one`? Then `check_one` cannot be used or tested on its own.
- Is `asyncio.run` called anywhere other than the entry point? It cannot be called while another event loop is running in the same thread.
- (Part 2, added 2026-11) Is there one task per name instead of a fixed pool? With 500 names that starts 500 calls at once, which is the problem the pool exists to solve.
- (Part 2) Is the queue unbounded? Then a fast producer fills memory while slow workers fall behind. A bounded queue slows the producer down.
- (Part 2) Does `run_pool` return results in finish order? Callers then cannot match them to names. Carry the index with each item.
- (Part 2) Does the pool rely on workers never failing? One bad item then kills a worker, and the pool shrinks until the queue stops draining.
- (Part 2) Does the worker know about the request id because it was passed down through three function signatures? That is what `ContextVar` is for.

### Code

- A coroutine function called without `await`. Look for a `RuntimeWarning: coroutine '...' was never awaited` in your output.
- `except TimeoutError` written inside the `async with asyncio.timeout(...)` block. It never runs.
- `except ServiceError` (no star) around the TaskGroup. The traceback shows `sub-exception`.
- `except` and `except*` on the same `try` statement. The language reference says a `try` can have either, not both (https://docs.python.org/3/reference/compound_stmts.html).
- Results matched to names by guessing from the content, where position would do. `gather` returns results in input order.
- `task.result()` read inside the TaskGroup block, before the tasks have been awaited.
- `asyncio.wait_for` or `asyncio.wait` used although the exercise excludes them.
- The success `return` of `check_one` placed so that a second, unrelated failure could be reported as a timeout.
- The star missing in `asyncio.gather(*calls)`, so `gather` receives one list where it expects separate awaitables.
- A catch-all handler that turns a programming error, such as a misspelled name, into a quiet "service down".
- (Part 2, added 2026-11) `task_done()` only on the success path. If one item raises, `join()` waits for ever.
- (Part 2) `except CancelledError` with no `raise`, or `except BaseException`. The timeout or the worker shutdown may then misbehave.
- (Part 2) A read, an `await` and a write on shared state with no `Lock`. The tally ends too low, and only when calls finish together, so a lazy test will not find it.
- (Part 2) Breaking out of `async for` over an async generator with no `aclosing`. Cleanup can run late or in a strange place.
- (Part 2) `__aexit__` that returns `True`, which swallows the body's error.
- (Part 2) `ContextVar` created inside a function.
- (Part 2) Workers left running after `join()`. The program does not end, or ends with warnings.
- (Part 2) `async for` over `as_completed`, `Queue.shutdown()` or other 3.13 APIs on a 3.11 or 3.12 interpreter.

### Security

This exercise has no secret and no outside system, so the list is short. These are the habits to check now, before real calls replace the fake ones in topic 1.5.

- Service names are used without a check. Here an unknown name only raises `KeyError`. With a real system, an unchecked name supplied by a user could reach somewhere it should not.
- Error text is passed on as it arrives. Here it is your own synthetic text. A real service's error text is written by someone else and may hold internal details. Decide what the board is allowed to show.
- No cap on calls in flight, or a cap the caller can set to any size. Flooding a shared internal service is a way to take it down.
- Failures hidden by a broad handler. A problem nobody can see cannot be investigated.
- Any key, token or password written in a file. None is needed here. When one is needed, it comes from an environment variable.
- (Part 2, added 2026-11) A request id or trace id stored in a global instead of a `ContextVar`. With concurrent requests, one request's id can end up in another's logs, which is a way to leak data between users.
- (Part 2) A pool size the caller can set to any number. Flooding a shared service is a way to take it down; cap it.
- (Part 2) Error text copied into records unchanged. With a real service it may hold internal details.

### Performance

- Calls awaited one after another in a `for` loop. The total is the sum, not the longest.
- `time.sleep`, or any other blocking call, inside a coroutine. It holds up every other task. Run with `PYTHONASYNCIODEBUG=1` to have asyncio log anything that takes longer than 100 ms.
- No per-call limit on the board, so one hung service decides how long the whole board takes.
- The limit counts waiting time, so healthy services are reported as timed out when the queue is long.
- `max_at_once` not enforced, or set far higher than the service can take.
- The release gate waits for every call to finish after one has already failed.
- Tests that wait for real timeouts of several seconds. Small numbers prove the same thing.
- Using `asyncio.to_thread` for work that is calculation. It is meant for blocking functions that wait, and generally does not help CPU-bound work.
- (Part 2, added 2026-11) A lock held around the whole call (`check_one` and all) instead of only the read-modify-write. It turns the pool back into a line.
- (Part 2) Workers capped, but no cap on start rate. Workers limit calls in flight, not calls per second; a fast service frees its worker at once.
- (Part 2) `stream_checks` over thousands of names starts every task at once. Bound it with the pool pattern.
- (Part 2) Leftover calls not cancelled after an early `break`. They keep running and keep costing money.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_board.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
