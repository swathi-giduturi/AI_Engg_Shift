Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 1.4 Guided lab — three slow calls, one step at a time

**What you build:** the lesson's fake slow call, run first in a line, then at the same time, then with a failure, a timeout and partial results. Along the way you make most of the lesson's common mistakes on purpose, so that you recognise each one when you meet it later. You finish with two automated tests.

**Time:** about 90 minutes for steps 0 to 13, plus about 90 minutes for Part 2 (steps 14 to 24, added 2026-11).

**Code quality:** learning prototype, not production.

**Cost:** none. No account, no API key, no network call. Every "slow call" is `await asyncio.sleep(n)`. The only installs are two test packages from PyPI (steps 0 to 13) and one rate-limit package, `aiolimiter` (step 24). All are free.

**Expected outputs.** Every "You should see" below is what the content team expects from the documented behaviour. None of it was run. Times are approximate: `1.0s` may show as `1.0s` or `1.1s`. If what you see is very different, stop and find out why before you go on. That is part of the lab.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. This topic needs Python 3.11 or newer, because `TaskGroup`, `asyncio.timeout` and `except*` do not exist before 3.11.

   ```bash
   python3 --version
   ```

   If the version is below 3.11, install a newer Python before you continue. The brief for this topic did not check which release to install today. Any version from 3.11 up is enough.

2. Make a working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   which python
   ```

3. Install the test packages. You use them in the last step only.

   ```bash
   python3 -m pip install -U pytest pytest-asyncio
   ```

4. Environment variables: **none to set.** This topic has no secret and no key. Step 9 sets one variable, `PYTHONASYNCIODEBUG`, for a single command. It is a switch, not a secret.

**You should see:** a version of 3.11 or higher, a `which python` path that ends in `.venv/bin/python`, and an install that finishes without errors.

**Why:** `asyncio` is part of the standard library, so the async code itself needs no install. pytest cannot run `async def` tests on its own, so the last step needs the `pytest-asyncio` plugin. The brief records version 1.5.0 as the latest stable on PyPI on 2026-11-25.

---

## Step 1 — A coroutine that never runs

**Do this.** Create `calls.py`. This is the fake slow call from the lesson. It has no `asyncio.run` line, so other files can import it.

```python
import asyncio


async def slow_call(name, seconds, fail=False):
    await asyncio.sleep(seconds)          # stand-in for a real slow call
    if fail:
        raise ValueError(f"{name} failed")
    return f"{name} done"
```

Create `step1.py`:

```python
import asyncio

from calls import slow_call


async def main():
    result = slow_call("a", 1)            # no await: on purpose
    print(result)


asyncio.run(main())
```

Run it:

```bash
python step1.py
```

**You should see:** the script ends at once, without waiting 1 second. It prints something like `<coroutine object slow_call at 0x...>`, and then a line containing `RuntimeWarning: coroutine 'slow_call' was never awaited`.

**Why:** calling a coroutine function does not run it. It gives you a coroutine: an object for work that has not started. Nothing awaited it, so the work never happened, and Python warned you. This is common mistake 1.

**Now fix it.** Change the line to `result = await slow_call("a", 1)` and run again.

**You should see:** a 1-second wait, then `a done`, and no warning.

---

## Step 2 — Three calls in a line

**Do this.** Create `step2.py`:

```python
import asyncio
import time

from calls import slow_call


async def main():
    start = time.perf_counter()
    r1 = await slow_call("a", 1)
    r2 = await slow_call("b", 1)
    r3 = await slow_call("c", 1)
    print(r1, r2, r3)
    print(f"Elapsed: {time.perf_counter() - start:.1f}s")


asyncio.run(main())
```

Run it.

**You should see:** `a done b done c done` and `Elapsed: 3.0s`.

**Why:** `await` means "run this and wait here for its result". Three awaits one after another are still a line. Writing `async` and `await` did not make anything run at the same time. For that you need tasks.

---

## Step 3 — Three calls at the same time (Sample A)

**Do this.** Create `step3.py`:

```python
import asyncio
import time

from calls import slow_call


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

Run it.

**You should see:** `a done b done c done` and `Elapsed: 1.0s`.

**Why:** `tg.create_task(...)` wraps each coroutine in a task and schedules it. All three are then waiting inside their own `asyncio.sleep(1)` at the same time, so the total is the longest call, not the sum. The `print` lines are outside the `async with` block on purpose: all tasks are awaited when the block exits, so `task.result()` is ready there.

---

## Step 4 — One call fails (Sample B, first the broken form)

**Do this.** Create `step4.py` with the natural, wrong version first:

```python
import asyncio
import time

from calls import slow_call


async def fetch_all():
    async with asyncio.TaskGroup() as tg:
        task1 = tg.create_task(slow_call("a", 1))
        task2 = tg.create_task(slow_call("b", 0.5, fail=True))
        task3 = tg.create_task(slow_call("c", 1))
    return [task1.result(), task2.result(), task3.result()]


async def main():
    start = time.perf_counter()
    try:
        async with asyncio.timeout(2):
            results = await fetch_all()
        print(results)
    except TimeoutError:
        print("The calls timed out, but we've handled it.")
    except* ValueError as group:
        print(f"At least one call failed: {group!r}")

    print("This statement will run regardless.")
    print(f"Elapsed: {time.perf_counter() - start:.1f}s")


asyncio.run(main())
```

Run it.

**You should see:** the file does not start. Python prints a `SyntaxError` that points into `main`, at the `try` statement with the two kinds of handler. Read the message and write it down in your notes. (A check run on Python 3.12 printed `SyntaxError: cannot have both 'except' and 'except*' on the same 'try'`. That is an observation, not official wording.)

**Why:** one `try` statement cannot mix `except` and `except*` clauses. The language reference says: "A try statement can have either except or except* clauses, but not both." (https://docs.python.org/3/reference/compound_stmts.html). You have just seen that rule in action. The exact `SyntaxError` wording is not in the brief, so write down what you see.

**Now fix it.** Replace `main` with the nested form:

```python
async def main():
    start = time.perf_counter()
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
    print(f"Elapsed: {time.perf_counter() - start:.1f}s")
```

Run it.

**You should see:** something close to this.

```text
At least one call failed: ExceptionGroup('...', [ValueError('b failed')])
This statement will run regardless.
Elapsed: 0.5s
```

The text in place of `...` is the group's own message. The results list is never printed.

**Why:** `b` failed after 0.5 seconds. That was the first failure in the group, so the TaskGroup cancelled `a` and `c`. That is why the run took 0.5 seconds and not 1. The TaskGroup then raised an `ExceptionGroup` holding the `ValueError`, so the `return` line in `fetch_all` was never reached. `except* ValueError` handled the `ValueError` inside the group.

---

## Step 5 — Catch it the wrong way

**Do this.** In `step4.py`, change `except* ValueError as group:` to `except ValueError as group:` (remove the star). Run it.

**You should see:** the program crashes. The traceback is expected to contain the word `ExceptionGroup` and a line like `(1 sub-exception)` (the exact wording is not verified, so record what you actually see), and further down `ValueError: b failed`. Neither of your `print` messages appears.

**Why:** what reaches `main` is the group, not the bare `ValueError`. `except ValueError` does not match a group, so nothing caught it. This is common mistake 3. The reliable sign to remember is the word `ExceptionGroup` in a traceback for an error you thought you had caught.

**Then restore** the star: `except* ValueError as group:`. Run once more to confirm step 4's output is back.

---

## Step 6 — The timeout fires while the group is waiting

The lesson left one question open: what reaches `main` when the time limit runs out while the TaskGroup is still waiting? Find out.

**Do this.** In `step4.py`, make two changes:

- `async with asyncio.timeout(2):` becomes `async with asyncio.timeout(0.2):`
- `slow_call("b", 0.5, fail=True)` becomes `slow_call("b", 0.5)`

Run it.

**You should see** (the content team's expectation, not a tested result):

```text
The calls timed out, but we've handled it.
This statement will run regardless.
Elapsed: 0.2s
```

**Why:** when the limit ran out, `asyncio.timeout` cancelled the current task and turned the resulting `CancelledError` into `TimeoutError`. The `except TimeoutError` sits outside the `async with asyncio.timeout(...)`, which is the only place it can be caught. The run ended at 0.2 seconds, so none of the three calls finished. Write in your notes what you actually saw. If it was not the "timed out" line, record the exact output for your reviewer.

**Then restore** both lines: `asyncio.timeout(2)` and `slow_call("b", 0.5, fail=True)`.

---

## Step 7 — The timeout handler in the wrong place

**Do this.** Create `step7.py`:

```python
import asyncio

from calls import slow_call


async def main():
    async with asyncio.timeout(0.2):
        try:
            print(await slow_call("a", 1))
        except TimeoutError:
            print("Timed out, handled inside.")
    print("After the block.")


asyncio.run(main())
```

Run it.

**You should see:** after about 0.2 seconds the program crashes. The last line of the traceback is `TimeoutError`. Neither `Timed out, handled inside.` nor `After the block.` is printed.

**Why:** the `TimeoutError` can only be caught outside the context manager. Inside the block, the timeout has not yet been turned into `TimeoutError`, so your handler has nothing to match. This is common mistake 2: the timeout fires but your handler never runs.

**Now fix it.** Move the `try` / `except TimeoutError` so that it goes around the `async with`:

```python
async def main():
    try:
        async with asyncio.timeout(0.2):
            print(await slow_call("a", 1))
    except TimeoutError:
        print("Timed out, handled outside.")
    print("After the block.")
```

**You should see:** `Timed out, handled outside.` and `After the block.`

---

## Step 8 — Keep the partial results (Sample C)

**Do this.** Add `safe_call` to the end of `calls.py`:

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
```

Create `step8.py`:

```python
import asyncio
import time

from calls import safe_call


async def main():
    start = time.perf_counter()
    results = await asyncio.gather(
        safe_call("a", 1, limit=2),
        safe_call("b", 1, limit=2, fail=True),
        safe_call("c", 5, limit=2),
        return_exceptions=True,
    )
    for result in results:
        print(result)
    print(f"Elapsed: {time.perf_counter() - start:.1f}s")


asyncio.run(main())
```

Run it.

**You should see:**

```text
{'name': 'a', 'ok': True, 'value': 'a done'}
{'name': 'b', 'ok': False, 'error': 'b failed'}
{'name': 'c', 'ok': False, 'error': 'timed out after 2s'}
Elapsed: 2.0s
```

**Why:** each call has its own 2-second limit and turns its own failure into a record. The failure of `b` did not cost you `a`. Call `c` needs 5 seconds and has 2, so it timed out, and the whole run took 2 seconds, not 5. `except ValueError` is an ordinary `except` here, and that is correct: no TaskGroup sits between `slow_call` and this `try`, so no group is involved.

**One more run.** Change the first call to `safe_call("a", 1.5, limit=2)`, so that `b` finishes before `a`. Run again.

**You should see:** the lines are still in the order `a`, `b`, `c`.

**Why:** `gather` returns results in the order you passed the awaitables, not the order they finished. Change `1.5` back to `1`.

---

## Step 9 — Plain `gather` does not cancel the others

**Do this.** Create `step9.py`:

```python
import asyncio

from calls import slow_call


async def loud_call(name, seconds):
    await asyncio.sleep(seconds)
    print(f"{name} finished anyway")


async def main():
    try:
        await asyncio.gather(
            loud_call("a", 1),
            slow_call("b", 0.5, fail=True),
        )
    except ValueError as exc:
        print(f"Caught: {exc}")
    await asyncio.sleep(1)
    print("main ends")


asyncio.run(main())
```

Run it.

**You should see:**

```text
Caught: b failed
a finished anyway
main ends
```

**Why:** with the default `return_exceptions=False`, the first exception goes to the code awaiting `gather`. The other awaitables are not cancelled and continue to run. Call `a` kept running after you had already handled the failure. With a real call, that is work, and maybe money, that nobody is watching. This is common mistake 7. Compare with step 4, where the TaskGroup cancelled the others. Notice also that the plain `except ValueError` worked here: `gather` handed you the bare exception, not a group.

---

## Step 10 — Blocking code, debug mode and `to_thread`

**Do this.** In `calls.py`, add `import time` at the top. In `slow_call`, replace

```python
    await asyncio.sleep(seconds)          # stand-in for a real slow call
```

with

```python
    time.sleep(seconds)                   # blocking: on purpose
```

Run step 3 again:

```bash
python step3.py
```

**You should see:** `Elapsed: 3.0s`. The same TaskGroup code that took 1 second now takes 3.

**Why:** `time.sleep` is blocking code. It holds on and does not give other tasks a turn. Each task runs its whole sleep before the next one gets to start. This is common mistake 4, and the symptom is exactly this one: three 1-second calls take 3 seconds.

**Now let asyncio point at it.** Run the same file in debug mode. The variable is set for this one command only:

```bash
PYTHONASYNCIODEBUG=1 python step3.py
```

**You should see:** extra log lines saying that something took about 1 second to execute. The wording is asyncio's own and is not recorded in the brief, so read what you get. There should be one such line for each blocked call. (A check run on Python 3.12 showed three lines of the form `Executing <Task ...> took 1.00x seconds`. That is an observation, not official wording.)

**Why:** debug mode logs callbacks that take longer than 100 ms. A coroutine that blocks for a full second is far over that limit.

**Now fix it without removing the blocking function.** Suppose `time.sleep` were a blocking function you could not change. In `slow_call`, replace the `time.sleep(seconds)` line with:

```python
    await asyncio.to_thread(time.sleep, seconds)
```

Run `python step3.py` again.

**You should see:** `Elapsed: 1.0s`.

**Why:** `asyncio.to_thread(func, *args)` runs the blocking function in a separate thread and gives you something to await. It is meant for blocking functions that spend their time waiting. It generally does not help a function that spends its time calculating.

**Then restore** the original line, `await asyncio.sleep(seconds)`, and remove `import time` from `calls.py`. Run `python step3.py` once more to confirm 1 second.

---

## Step 11 — At most two at a time

**Do this.** Create `step11.py`:

```python
import asyncio
import time

from calls import slow_call

sem = asyncio.Semaphore(2)        # at most 2 calls inside the block at once
start = time.perf_counter()


async def limited_call(name):
    async with sem:
        print(f"{time.perf_counter() - start:.1f}s  {name} starts")
        return await slow_call(name, 1)


async def main():
    async with asyncio.TaskGroup() as tg:
        tasks = [tg.create_task(limited_call(name)) for name in "abcdef"]
    print([task.result() for task in tasks])
    print(f"Elapsed: {time.perf_counter() - start:.1f}s")


asyncio.run(main())
```

Run it.

**You should see:** two calls start at `0.0s`, two at about `1.0s` and two at about `2.0s`. Then the list of six results, and `Elapsed: 3.0s`.

**Why:** the semaphore holds a counter that starts at 2. Entering `async with sem:` takes one from it, and leaving gives it back. When the counter is at zero, the next task waits at the `async with` line. Six tasks exist from the start, but only two are ever inside the block. Six 1-second calls, two at a time, take 3 seconds. That is the price of being polite to a rate-limited API. A semaphore caps calls in flight, not calls per second; see section 3.19 and step 24 for a rate limiter.

**Try it.** Change `Semaphore(2)` to `Semaphore(3)` and predict the elapsed time before you run it. Then change it back.

---

## Step 12 — A task nobody is holding

**Do this.** Create `step12.py`:

```python
import asyncio

from calls import slow_call


async def main():
    asyncio.create_task(slow_call("x", 0.1, fail=True))   # not saved, never awaited
    await asyncio.sleep(0.5)
    print("main carried on as if nothing happened")


asyncio.run(main())
```

Run it.

**You should see:** a log message containing `Task exception was never retrieved`, with the `ValueError: x failed` shown under it, and the line `main carried on as if nothing happened`. The program does not crash.

**Why:** two things are wrong, and both are in the lesson. The task was not saved, and the event loop keeps only weak references to tasks, so a task like this can disappear mid-execution. And nobody awaited it, so its failure was only logged. These are common mistakes 5 and 6.

**Now fix it** with a TaskGroup. Replace `main`:

```python
async def main():
    async with asyncio.TaskGroup() as tg:
        tg.create_task(slow_call("x", 0.1, fail=True))
    print("main carried on as if nothing happened")
```

**You should see:** the program crashes with an `ExceptionGroup` traceback that contains `ValueError: x failed`. The `print` line does not run.

**Why:** a crash is the better result here. The TaskGroup holds its tasks until they finish and awaits all of them when the block exits, so the failure cannot be lost. You now choose what to do about it, with `except*`, as in step 4.

---

## Step 13 — Test a coroutine

**Do this.** Create `test_calls.py`. The file name starts with `test_`, so pytest collects it (topic 1.1).

```python
import pytest

from calls import safe_call


@pytest.mark.asyncio
async def test_safe_call_success():
    result = await safe_call("a", 0.1, limit=1)
    assert result == {"name": "a", "ok": True, "value": "a done"}


@pytest.mark.asyncio
async def test_safe_call_timeout():
    result = await safe_call("c", 1, limit=0.1)
    assert result["ok"] is False
    assert "timed out" in result["error"]
```

Run the tests from the `work/` folder:

```bash
python -m pytest
```

**You should see:** a report that says 2 tests passed. Only `test_calls.py` is collected. Your `step*.py` files are not, because their names do not match `test_*.py`.

**Why:** `@pytest.mark.asyncio` on an `async def` test tells the plugin to run the coroutine for you. You do not call `asyncio.run` in a test. The tests use small numbers (0.1 seconds) so that the run stays fast.

**Now see strict mode.** Delete the `@pytest.mark.asyncio` line above the first test and run `python -m pytest` again.

**You should see:** the unmarked test is not run as an asyncio test, and pytest reports it as failed, not skipped: `1 failed, 1 passed`, with a message that starts `async def functions are not natively supported`. (This is what a check run with pytest-asyncio 1.5.0 on Python 3.12 observed. The pytest-asyncio docs pages were not read for this case, so treat it as an observation and write down what you see.)

**Why:** strict mode is the default, and per the pytest-asyncio concepts page it runs only the tests that carry the `asyncio` marker. Without the marker, pytest itself cannot run an `async def` test, so it reports a failure.

**Then run:**

```bash
python -m pytest --asyncio-mode=auto
```

**You should see:** 2 tests passed again.

**Why:** auto mode adds the marker to all async tests. The pytest-asyncio docs recommend it as the simplest default for projects that use only asyncio. Put the marker line back before you finish, so that the file works in both modes.

---

# Part 2 — Deeper async (added 2026-11, deepening)

Steps 14 to 24 cover lesson sections 3.11 to 3.19. Same rules as before: no API key, no money, no network. Steps 14 to 23 use only the standard library. Step 24 installs one free package. Extra time: about 90 minutes.

Before you start Part 2, make sure `calls.py` is back to the `await asyncio.sleep(seconds)` version (step 10 restored it). Several samples print timings: `1.0s` may show as `1.0s` or `1.1s`.

Check `python3 --version`. Step 16's optional note uses `async for` over `as_completed`, which needs 3.13. The plain `for` forms work on 3.11 and later.

**Expected outputs in Part 2** come from reading the documented behaviour, not from running the code. Where the docs are silent, the step says so and asks you to record what you see.

---

## Step 14 — Cancellation: what it does and what breaks it (added 2026-11, deepening)

Lesson section 3.11.

**Do this (a).** Create `step14a.py`. The `cancel_me` function is the official example:

```python
import asyncio


async def cancel_me():
    try:
        await asyncio.sleep(3600)
    except asyncio.CancelledError:
        print("cancel_me(): cancel sleep")
        raise                                  # propagate it
    finally:
        print("cancel_me(): after sleep")


async def main():
    task = asyncio.create_task(cancel_me())
    await asyncio.sleep(0.1)
    print("cancel() returned", task.cancel())
    try:
        await task
    except asyncio.CancelledError:
        print("main: task was cancelled, cancelled() =", task.cancelled())
    print("second cancel() returned", task.cancel())


asyncio.run(main())
```

Run it.

**You should see:**

```text
cancel() returned True
cancel_me(): cancel sleep
cancel_me(): after sleep
main: task was cancelled, cancelled() = True
second cancel() returned False
```

**Why:** `cancel()` is a request. It returns `True` when the task was still running. The task then gets `CancelledError` at the `await` where it waits. Your `except` prints, re-raises, and `finally` runs on the way out. `await task` then raises `CancelledError` in `main`, and `cancelled()` is `True`. Calling `cancel()` on a finished task returns `False`. (Lesson 3.11.)

**Do this (b).** Create `step14b.py`. This coroutine catches `CancelledError` and does not re-raise. That is common mistake 12.

```python
import asyncio
import time


async def swallower():
    try:
        await asyncio.sleep(10)
    except asyncio.CancelledError:
        print("swallower: cancelled, carrying on")     # no raise: the fault
    await asyncio.sleep(0.5)
    return "swallower finished"


async def main():
    start = time.perf_counter()
    try:
        async with asyncio.timeout(0.2):
            print(await swallower())
    except TimeoutError:
        print("timed out")
    print("after")
    print(f"Elapsed: {time.perf_counter() - start:.1f}s")


asyncio.run(main())
```

Run it.

**You should see** (expected from the docs' warning, so check it):

```text
swallower: cancelled, carrying on
swallower finished
after
Elapsed: 0.7s
```

There is no `timed out` line, and the run takes 0.7 seconds, not 0.2.

**Why:** the timeout cancelled the task, but the coroutine swallowed the `CancelledError` and kept going. The docs warn that `TaskGroup` and `asyncio.timeout()` "are implemented using cancellation internally and might misbehave if a coroutine swallows `asyncio.CancelledError`". Here the misbehaviour is that the limit did not stop the work, and no `TimeoutError` reached you. The docs say "might misbehave" and do not describe this exact output, so write down what you actually see.

**Now fix it.** Add `raise` after the `print` inside the `except`. Run again.

**You should see:** `swallower: cancelled, carrying on`, then `timed out`, `after` and `Elapsed: 0.2s`. (The message text is now a little wrong: it says "carrying on". Change it to `swallower: cleanup` if you like.)

**Do this (c).** Create `step14c.py` to see what a failing TaskGroup does to its children:

```python
import asyncio


async def worker(name, seconds, fail=False):
    try:
        await asyncio.sleep(seconds)
        if fail:
            raise ValueError(f"{name} failed")
        return name
    finally:
        print(f"{name}: cleanup")


async def main():
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(worker("a", 5))
            tg.create_task(worker("b", 0.2, fail=True))
            tg.create_task(worker("c", 5))
    except* ValueError as eg:
        print("group:", eg.exceptions)


asyncio.run(main())
```

Run it.

**You should see:** the run ends after about 0.2 seconds, not 5:

```text
b: cleanup
a: cleanup
c: cleanup
group: (ValueError('b failed'),)
```

`b: cleanup` always comes first. The `a` and `c` lines may swap (`c` before `a`), because the docs do not fix the order in which a group cancels its children. Both orders are acceptable here, and the asyncio docs do not state the order. The `group:` line comes last.

**Why:** `b` fails first, so the group cancels `a` and `c`. Their `finally` blocks run, which is why cleanup belongs in `finally`. The cancelled tasks add no exception to the group, so it holds only the `ValueError`. (Lesson 3.6 and 3.11.)

**Do this (d).** Create `step14d.py` to see `shield`:

```python
import asyncio


async def important():
    await asyncio.sleep(0.3)
    print("important: finished")
    return "saved"


async def main():
    inner = asyncio.create_task(important())     # keep a reference
    try:
        async with asyncio.timeout(0.1):
            await asyncio.shield(inner)
    except TimeoutError:
        print("caller timed out; inner still running:", not inner.done())
    print("result:", await inner)


asyncio.run(main())
```

Run it.

**You should see:**

```text
caller timed out; inner still running: True
important: finished
result: saved
```

**Why:** the timeout cancelled the caller's wait. `shield()` protected the inner task, so the work carried on. The docs call ignoring cancellation this way "not recommended", so use it only for work that must finish, and keep the reference to the task.

---

## Step 15 — A timeout inside a TaskGroup, in two places (added 2026-11, deepening)

Lesson Sample E answers the question left open after step 6.

**Do this.** Create `step15.py` from lesson Sample E (type it, do not paste):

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

Run it.

**You should see:** after about 2 seconds, `[1, None]`.

**Why:** the 3-second call has its own 2-second limit. It times out alone and returns `None`. That is not a failure, so the group is not cancelled and the 1-second call keeps its result.

**Now move the deadline.** Change `asyncio.timeout(5)` to `asyncio.timeout(1.5)` and run again.

**You should see:** after about 1.5 seconds, `group deadline hit`. The list is never printed.

**Why:** the outer limit is one shared deadline. When it runs out, the group's children are cancelled and `TimeoutError` appears outside the `async with asyncio.timeout(...)`, where the outer `except TimeoutError` catches it. The two `try` statements are separate because one `try` cannot hold both `except` and `except*`. Restore `5` when you are done.

---

## Step 16 — `as_completed`: use results as they finish (added 2026-11, deepening)

Lesson section 3.12.

**Do this.** Create `step16.py`:

```python
import asyncio
import time

from calls import slow_call


async def main():
    start = time.perf_counter()
    coros = [slow_call("a", 0.3), slow_call("b", 0.1), slow_call("c", 0.2)]
    for next_done in asyncio.as_completed(coros):
        result = await next_done             # wait first, then read the clock
        print(f"{time.perf_counter() - start:.1f}s", result)

    print("--- now with a timeout, and tasks we can inspect")
    tasks = [asyncio.create_task(slow_call("a", 1)),
             asyncio.create_task(slow_call("b", 0.1))]
    try:
        for next_done in asyncio.as_completed(tasks, timeout=0.25):
            print(await next_done)
    except TimeoutError:
        print("TimeoutError; finished flags:", [t.done() for t in tasks])
    for t in tasks:
        t.cancel()                           # the timeout did not cancel them
    await asyncio.gather(*tasks, return_exceptions=True)
    print("cancelled by us:", [t.cancelled() for t in tasks])


asyncio.run(main())
```

Run it.

**You should see:**

```text
0.1s b done
0.2s c done
0.3s a done
--- now with a timeout, and tasks we can inspect
b done
TimeoutError; finished flags: [False, True]
cancelled by us: [True, False]
```

**Why:** the results arrive in finish order (`b`, `c`, `a`), not input order. This is the opposite of `gather`. With a timeout, the call raises `TimeoutError` but does **not** cancel the tasks: `a` was still running when you looked (`done()` is `False`), so you had to cancel it yourself. That is common mistake 15.

**Optional, Python 3.13 or newer only.** Do not edit the first loop: it works on `coros`, and `tasks` does not exist yet there (you would get a `NameError`, which is not the thing to learn). Edit the second loop instead, where `tasks` already exists. Change `for next_done in asyncio.as_completed(tasks, timeout=0.25):` to `async for next_done in asyncio.as_completed(tasks, timeout=0.25):`. (If you want the first loop to use it, first wrap the coroutines: `tasks1 = [asyncio.create_task(c) for c in coros]`, then `async for earliest in asyncio.as_completed(tasks1): result = await earliest`.)

**You should see (3.13 or newer):** the same output as above for the second part: `b done`, then `TimeoutError; finished flags: [False, True]`, then `cancelled by us: [True, False]`. For the wrapped first loop, the finish order is still `b`, `c`, `a`. **Why:** from 3.13 the result of `as_completed` can also be used with `async for`; the `TimeoutError` then comes from the `async for` loop itself. Plain coroutines passed in are wrapped in implicit tasks (resources.md fact 43a).

On 3.11 or 3.12, the `async for` line fails (mistake 21). The error comes from the `async for` itself, not from a `NameError`. Record the exact text you see. The content team has not verified the 3.11/3.12 error wording, so do not expect a specific message.

---

## Step 17 — `asyncio.wait` with `FIRST_COMPLETED` and `FIRST_EXCEPTION` (added 2026-11, deepening)

Lesson section 3.12.

**Do this.** Create `step17.py`:

```python
import asyncio

from calls import slow_call


async def first_completed():
    tasks = [asyncio.create_task(slow_call("a", 1)),
             asyncio.create_task(slow_call("b", 0.2)),
             asyncio.create_task(slow_call("c", 5))]
    done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
    print("done:", [t.result() for t in done])
    print("pending:", len(pending))
    for t in pending:
        t.cancel()                           # wait() never cancels for you
    await asyncio.gather(*pending, return_exceptions=True)
    print("cancelled:", sum(t.cancelled() for t in pending))


async def timeout_not_raised():
    tasks = [asyncio.create_task(slow_call("a", 1)),
             asyncio.create_task(slow_call("c", 5))]
    done, pending = await asyncio.wait(tasks, timeout=0.3)
    print(f"timeout: done={len(done)} pending={len(pending)}, no TimeoutError")
    print("still running:", [not t.done() for t in tasks])
    for t in pending:
        t.cancel()
    await asyncio.gather(*pending, return_exceptions=True)


async def first_exception():
    tasks = [asyncio.create_task(slow_call("a", 1)),
             asyncio.create_task(slow_call("b", 0.2, fail=True))]
    done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_EXCEPTION)
    print("failed:", [repr(t.exception()) for t in done])
    print("pending:", len(pending))
    for t in pending:
        t.cancel()
    await asyncio.gather(*pending, return_exceptions=True)


async def main():
    await first_completed()
    await timeout_not_raised()
    await first_exception()


asyncio.run(main())
```

Run it.

**You should see:**

```text
done: ['b done']
pending: 2
cancelled: 2
timeout: done=0 pending=2, no TimeoutError
still running: [True, True]
failed: ["ValueError('b failed')"]
pending: 1
```

**Why:** `wait` returns two sets, `(done, pending)`. With `FIRST_COMPLETED` it returned at 0.2 seconds, when `b` finished. With a timeout it returned two pending tasks and raised nothing, which is why a timeout is easy to miss. The tasks were still running afterwards. With `FIRST_EXCEPTION` it returned as soon as `b` raised. Calling `t.exception()` on the failed task also marks its error as retrieved. In all three cases you cancel `pending` yourself. Passing bare coroutines to `wait` is not allowed since 3.11, so each one is wrapped in a task here.

---

## Step 18 — A worker pool with a bounded queue (added 2026-11, deepening)

Lesson section 3.14 and Sample F.

**Do this.** Create `step18.py`:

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

Run it.

**You should see:**

```text
[(0, 'ok'), (1, 'ok'), (2, 'ok'), (3, 'item 3 failed'), (4, 'ok'), (5, 'ok')]
```

**Why:** three workers pull from one queue. The producer's `put` blocks while two items wait, so it cannot run far ahead of the workers. Item 3 fails, but `task_done()` is in `finally`, so `join()` still counts it. After `join()` returns, the workers are idle in `await queue.get()`, so you cancel them and collect the cancellations with `gather(..., return_exceptions=True)`.

**Now break it on purpose (common mistake 13).** Make two edits:

1. Delete the whole `finally:` block and put `queue.task_done()` as the last line of the `try` body, after `results.append((n, "ok"))`.
2. In `main`, change `await queue.join()` to:

   ```python
       async with asyncio.timeout(2):
           await queue.join()
   ```

   (The timeout is there only so that the lab does not hang for ever.)

Run it.

**You should see:** after about 2 seconds the program ends with a traceback whose last line is `TimeoutError`. The `print` is never reached.

**Why:** item 3 raised before `task_done()`, and the `except` handled it, so `task_done()` was never called for that item. `join()` waits until every item is marked done, so it waited for ever. Put the `finally` block back, remove the timeout lines and check that the output is back to the list above.

---

## Step 19 — Async iteration and async context managers (added 2026-11, deepening)

Lesson section 3.15 and Sample G. Topic 2.5 (streaming) depends on this.

**Do this (a).** Create `step19a.py`. This is an async iterator written by hand with `__aiter__` and `__anext__`:

```python
import asyncio


class Countdown:
    def __init__(self, n):
        self.n = n

    def __aiter__(self):
        return self

    async def __anext__(self):
        if self.n <= 0:
            raise StopAsyncIteration         # how the loop learns it is over
        await asyncio.sleep(0.05)            # a real stream would wait here
        self.n -= 1
        return self.n + 1


async def main():
    async for value in Countdown(3):
        print(value)


asyncio.run(main())
```

Run it. **You should see:** `3`, `2`, `1`, each on its own line.

**Why:** `async for` calls `__aiter__()` once, then awaits `__anext__()` again and again until it raises `StopAsyncIteration`. Each `__anext__` can wait, which is how streamed output arrives piece by piece.

**Do this (b).** Create `step19b.py` with lesson Sample G. It has an async generator (`async def` with `yield`), an `@asynccontextmanager`, and `aclosing`:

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

Run it.

**You should see:**

```text
open
numbers: cleanup ran
close
done conn
```

**Why:** `break` leaves the generator suspended at its `yield`. Leaving the `aclosing` block awaits `aclose()`, so the `finally` runs at that exact point, before `close`. `connection` is the short way to write an async context manager: code before `yield` is setup, and `finally` guarantees cleanup.

**Now remove the safety (common mistake 16).** Replace the two lines `async with aclosing(numbers()) as values:` and `async for value in values:` (and fix the indentation) with just `async for value in numbers():`. Run again.

**You should see:** the `numbers: cleanup ran` line is no longer guaranteed to come at the `break`. The docs say the cleanup may run in an unexpected context, possibly later, and that the caller must call `aclose()` explicitly. The exact order is not in the docs. Write down where the line appeared. Then put `aclosing` back.

**Do this (c).** Create `step19c.py`. This is the class form of an async context manager:

```python
import asyncio


class Opened:
    async def __aenter__(self):
        print("enter")
        await asyncio.sleep(0)               # setup may suspend
        return self

    async def __aexit__(self, exc_type, exc_value, traceback):
        print("exit, error was:", exc_type.__name__ if exc_type else None)
        return False                         # falsy: the error is re-raised


async def main():
    try:
        async with Opened():
            raise ValueError("boom")
    except ValueError:
        print("caught ValueError outside")


asyncio.run(main())
```

Run it.

**You should see:**

```text
enter
exit, error was: ValueError
caught ValueError outside
```

**Why:** `async with` awaits `__aenter__`, runs the body, and on an error awaits `__aexit__` with the error details. `__aexit__` returned a falsy value, so the error carried on. Change `return False` to `return True` and run again. **You should see:** no `caught ValueError outside` line, because returning a true value tells Python the error is handled. Change it back.

---

## Step 20 — Read the exceptions inside a group (added 2026-11, deepening)

Lesson section 3.13 and Sample D.

**Do this (a).** Create `step20a.py` with lesson Sample D. It needs no `asyncio`:

```python
excs = [ValueError("a"), TypeError("b"), ValueError("c")]
group = ExceptionGroup("there were problems", excs)   # instances, not types

print(group.message)
print(group.exceptions)

match, rest = group.split(ValueError)
print(match.exceptions)
print(rest.exceptions)

only_type = group.subgroup(TypeError)
print(only_type.exceptions)
print(group.subgroup(KeyError))              # None: nothing matched

try:
    raise group
except* ValueError as eg:
    print("handled", [str(e) for e in eg.exceptions])
```

Run it.

**You should see:**

```text
there were problems
(ValueError('a'), TypeError('b'), ValueError('c'))
(ValueError('a'), ValueError('c'))
(TypeError('b'),)
(TypeError('b'),)
None
handled ['a', 'c']
```

and then a traceback for the `TypeError` that no clause handled.

**Why:** `.exceptions` is a tuple. `split` gives `(match, rest)`: two groups. `subgroup` gives one group, or `None` if nothing matches. `except* ValueError` handled the two `ValueError` items, and the rest propagated, so the script ended with a traceback. Add `except* TypeError as eg: print("handled", [str(e) for e in eg.exceptions])` after the first clause and run again. **You should see:** no traceback, and a second `handled ['b']` line.

**Do this (b).** Create `step20b.py`. A TaskGroup with two different failures; handle only the `ValueError`:

```python
import asyncio


async def boom(exc):
    raise exc


async def main():
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(boom(ValueError("v")))
            tg.create_task(boom(KeyError("k")))
    except ExceptionGroup as eg:             # plain except matches the group
        match, rest = eg.split(ValueError)
        print("handled:", match.exceptions)
        print("still propagating:", rest.exceptions)
        raise rest


asyncio.run(main())
```

Run it.

**You should see:**

```text
handled: (ValueError('v'),)
still propagating: (KeyError('k'),)
```

then a traceback that ends with `KeyError: 'k'` inside an `ExceptionGroup`.

**Why:** both tasks fail in the same pass of the event loop, so both errors are in the group. `split` separates them. You handle the `ValueError` and re-raise the rest. A plain `except ExceptionGroup` works because `ExceptionGroup` extends `Exception`.

**Now do the same with `except*`.** Replace the whole `except ExceptionGroup` block with:

```python
    except* ValueError as eg:
        print("handled:", eg.exceptions)
```

**You should see:** `handled: (ValueError('v'),)` and then the same `KeyError` traceback. That is the second way to handle only the `ValueError` and keep the `KeyError` propagating (explain-it-back question 8).

---

## Step 21 — Blocking code, threads and a loop that is already running (added 2026-11, deepening)

Lesson section 3.16 and Samples H and I.

**Do this (a).** Create `step21a.py` (Sample H, with a timing line added):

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
    start = time.perf_counter()
    loop = asyncio.get_running_loop()
    results = await asyncio.gather(
        loop.run_in_executor(None, blocking_io),          # default thread pool
        asyncio.to_thread(blocking_io),                   # same idea, shorter
    )
    print(results)
    print(f"Elapsed: {time.perf_counter() - start:.1f}s")
    with concurrent.futures.ProcessPoolExecutor() as pool:
        print(await loop.run_in_executor(pool, cpu_bound))


if __name__ == "__main__":                   # required for ProcessPoolExecutor
    asyncio.run(main())
```

Run it.

**You should see:**

```text
['io done', 'io done']
Elapsed: 1.0s
333333283333335000000
```

The last line appears after a short pause (the CPU-bound sum runs in another process).

**Why:** two blocking 1-second functions ran in worker threads at the same time, so the total is 1 second, not 2. The CPU-bound function went to a process pool, because threads do not speed up calculation (the GIL). The `__main__` guard is required for `ProcessPoolExecutor`. `cpu_bound` is defined at module level on purpose. (The docs page does not state pickling rules, so this is just the safe shape.) Delete the guard line, so that `asyncio.run(main())` runs on import, and note what happens; the docs say only that the guard "is required", so record what you see, then put it back.

**Do this (b).** Create `step21b.py` (Sample I). Another thread submits a coroutine to the loop:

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

Run it.

**You should see:** after about 1 second, `from thread: 42`.

**Why:** `run_coroutine_threadsafe` needs the loop passed explicitly, and gives back a `concurrent.futures.Future` that the thread can wait on. Now replace `await asyncio.to_thread(t.join)` with `t.join()` and run again. **You should see:** the run waits for 5 seconds and then fails (the thread's `future.result(timeout=5)` raises `TimeoutError`, because the blocked loop could not run `coro_func`). Record exactly what you see. Put `to_thread` back.

**Do this (c).** Create `step21c.py` to see mistake 10:

```python
import asyncio


async def inner():
    return "inner"


async def main():
    print(asyncio.run(inner()))              # asyncio.run inside a running loop


asyncio.run(main())
```

Run it.

**You should see:** an error. The docs say `asyncio.run` "cannot be called when another asyncio event loop is running in the same thread" but do not give the exception text, so write down the type and message you get. Fix it with `print(await inner())`.

**Then try `Runner`.** Create `step21d.py`:

```python
import asyncio


async def job(name):
    await asyncio.sleep(0.1)
    return name


with asyncio.Runner() as runner:
    print(runner.run(job("first")))
    print(runner.run(job("second")))
```

**You should see:** `first` and `second`. **Why:** `Runner` (3.11) keeps one loop and one context for several top-level calls, and closes the loop when the `with` block ends.

---

## Step 22 — `contextvars`: per-request context (added 2026-11, deepening)

Lesson section 3.17.

**Do this (a).** Create `step22a.py`:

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

Run it.

**You should see:** `r1 handled` and `r2 handled`, each with its own id. The two lines may come in either order.

**Why:** each task runs in its own copy of the context, so one task's `set()` is not seen by the other, and `log` can read the id without being passed it.

**Do this (b).** Create `step22b.py`:

```python
import asyncio
import contextvars

request_id = contextvars.ContextVar("request_id")


async def child():
    print("child starts with:", request_id.get())
    request_id.set("child")


async def main():
    request_id.set("main")
    async with asyncio.TaskGroup() as tg:
        tg.create_task(child())
    print("main still sees:", request_id.get())


asyncio.run(main())
```

**You should see:**

```text
child starts with: main
main still sees: main
```

**Why:** a task copies the context when it is created, so the child starts with the parent's value. The child's own `set()` stays in the child's copy. Last, in `main`, delete the `request_id.set("main")` line and run again. **You should see:** a `LookupError` from `request_id.get()` inside the child (there is no default), which shows up inside an `ExceptionGroup` because the child ran in a TaskGroup.

---

## Step 23 — A race condition, a Lock, an Event and a Condition (added 2026-11, deepening)

Lesson section 3.18.

**Do this (a).** Create `step23a.py`:

```python
import asyncio

counter = 0


async def bump_unsafe():
    global counter
    value = counter                          # read
    await asyncio.sleep(0)                   # another task runs here
    counter = value + 1                      # write


async def main():
    async with asyncio.TaskGroup() as tg:
        for _ in range(100):
            tg.create_task(bump_unsafe())
    print("counter:", counter)


asyncio.run(main())
```

Run it.

**You should see:** `counter: 1`, not 100.

**Why:** a task is suspended only at an `await`. All 100 tasks ran up to their `await asyncio.sleep(0)` first, so every one of them read `0`. Then each wrote `1`. The read and the write had an `await` between them (mistake 19).

**Now fix it.** Add `lock = asyncio.Lock()` below `counter = 0`, and change the body of `bump_unsafe` to:

```python
    global counter
    async with lock:
        value = counter
        await asyncio.sleep(0)
        counter = value + 1
```

**You should see:** `counter: 100`. **Why:** only one task holds the lock at a time, so each read-modify-write finishes before the next starts. Removing the `await` from between the read and write would also fix it, because then no other task can run in the gap.

**Do this (b).** Create `step23b.py`:

```python
import asyncio

ready = asyncio.Event()


async def waiter(n):
    await ready.wait()
    print(f"waiter {n} released")


async def main():
    async with asyncio.TaskGroup() as tg:
        for n in range(3):
            tg.create_task(waiter(n))
        await asyncio.sleep(0.2)
        print("setting the event")
        ready.set()


asyncio.run(main())
```

**You should see:** after 0.2 seconds, `setting the event`, then three `waiter ... released` lines (most likely in the order 0, 1, 2). **Why:** an `Event` starts false. `wait()` blocks until `set()` is called, and `set()` wakes all waiters at once.

**Do this (c) (a `Condition`).** Create `step23c.py`. This is the lesson section 3.18 `Condition` example. One task changes shared state and wakes the consumers:

```python
import asyncio


async def consumer(name, cond, state):
    async with cond:                                  # lock must be held
        await cond.wait_for(lambda: state["ready"])   # re-checks the test
        print(name, "saw ready")


async def producer(cond, state):
    await asyncio.sleep(0.1)
    async with cond:                                  # lock held for set + notify
        state["ready"] = True
        cond.notify_all()                             # wake every waiter


async def main():
    cond = asyncio.Condition()
    state = {"ready": False}
    async with asyncio.TaskGroup() as tg:
        tg.create_task(consumer("c1", cond, state))
        tg.create_task(consumer("c2", cond, state))
        tg.create_task(producer(cond, state))


asyncio.run(main())
```

Run it.

**You should see:** after about 0.1 seconds, two lines: `c1 saw ready` and `c2 saw ready` (most likely in that order).

**Why:** each consumer takes the condition's lock, then `wait_for` releases the lock while it waits and checks the test again each time it is woken. The producer sets the state and calls `notify_all()` while holding the lock. Both consumers wake, see `ready` is true and print.

**Now break it on purpose.** In `producer`, remove the `async with cond:` line and un-indent the two lines under it, so that `notify_all()` is called without the lock. Run it again.

**You should see (expected, not run):** a `RuntimeError`, because the docs say `notify_all()` needs the lock to be held. It would arrive inside an `ExceptionGroup`, since the producer runs in a TaskGroup. The exact message is not given in the lesson, so **record what you see**. The two consumers would then be cancelled by the TaskGroup while still waiting. Put the `async with cond:` line back and check that the two `saw ready` lines return.

---

## Step 24 — A semaphore is not a rate limit (added 2026-11, deepening)

Lesson section 3.19 and section 6. **This step installs one free package, `aiolimiter`.** No account, no key, no money.

```bash
python3 -m pip install aiolimiter
```

**Do this.** Create `step24.py`:

```python
import asyncio
import time

from aiolimiter import AsyncLimiter

from calls import slow_call

limiter = AsyncLimiter(5, 1)       # at most 5 entries per 1 second
sem = asyncio.Semaphore(10)        # at most 10 in flight


async def semaphore_only(name, start):
    async with sem:
        print(f"{time.perf_counter() - start:.1f}s  {name} starts")
        return await slow_call(name, 0.05)


async def with_limiter(name, start):
    async with sem:
        async with limiter:
            print(f"{time.perf_counter() - start:.1f}s  {name} starts")
            return await slow_call(name, 0.05)


async def run(label, func):
    print(f"--- {label}")
    start = time.perf_counter()
    async with asyncio.TaskGroup() as tg:
        for name in "abcdef":
            tg.create_task(func(name, start))


async def main():
    await run("semaphore only", semaphore_only)
    await run("semaphore and limiter", with_limiter)


asyncio.run(main())
```

Run it.

**You should see** (expected, not run):

```text
--- semaphore only
0.0s  a starts
0.0s  b starts
0.0s  c starts
0.0s  d starts
0.0s  e starts
0.0s  f starts
--- semaphore and limiter
0.0s  a starts
0.0s  b starts
0.0s  c starts
0.0s  d starts
0.0s  e starts
0.2s  f starts
```

**Why:** all six calls start in the same instant under the semaphore alone, because fast calls free their slot at once. That is six starts in 0 seconds, which breaks a 5-per-second limit. The limiter allows a burst of up to 5 and then spaces out the rest. The `0.2s` is the content team's arithmetic (5 per second is one slot every 0.2 seconds); `aiolimiter` was not run by the team, so record what you see. The lesson says a leaky bucket and a token bucket may differ and does not claim they are the same. Use both tools: the semaphore caps calls in flight, the limiter caps the start rate (mistake 17).

---

## Finish

1. Keep `calls.py` and `test_calls.py`. Topic 1.5 replaces the fake sleep with real network calls, and the shape of the code stays the same.
2. Leave the virtual environment with `deactivate` when you stop for the day.
3. Answer the "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`: questions 1 to 3 after step 13, and questions 4 to 8 after step 24.

**Checklist — you have seen each of these with your own eyes**

- [ ] `RuntimeWarning: coroutine 'slow_call' was never awaited`, and the script ending without doing the work.
- [ ] Three 1-second calls taking 3 seconds in a line and 1 second in a TaskGroup.
- [ ] The `SyntaxError` from mixing `except` and `except*` on one `try`.
- [ ] One failing task ending the group at 0.5 seconds, handled with `except*`.
- [ ] An `ExceptionGroup` traceback (likely with a `sub-exception` count line) when `except ValueError` was used.
- [ ] A `TimeoutError` crash when the handler was inside the `async with`, and a handled timeout when it was outside.
- [ ] Three records from `gather`, one success, one failure and one timeout, in input order.
- [ ] A call that "finished anyway" after plain `gather` raised.
- [ ] `time.sleep` turning 1 second into 3, and `to_thread` turning it back.
- [ ] Six calls starting two at a time under a semaphore.
- [ ] `Task exception was never retrieved`.
- [ ] Two passing async tests.

**Checklist for Part 2 (added 2026-11, deepening)**

- [ ] `cancel()` returning `True` then `False`, and `finally` running on a cancelled task.
- [ ] A swallowed `CancelledError` letting work run past a timeout, and the `raise` that fixes it.
- [ ] A `shield`ed task finishing after its caller timed out.
- [ ] `[1, None]` from per-call timeouts, and `group deadline hit` from the shared one.
- [ ] `as_completed` giving results in finish order, and a timeout that did not cancel anything.
- [ ] `wait` returning `(done, pending)` with no `TimeoutError`.
- [ ] A worker pool finishing, and `join()` hanging when `task_done()` was skipped.
- [ ] `async for` over a hand-written iterator, an async generator closed with `aclosing`, and an async context manager in class form.
- [ ] `split` and `subgroup` separating a `ValueError` from a `KeyError` inside a group.
- [ ] A blocking function and a CPU-bound function run off the loop, and a thread submitting a coroutine.
- [ ] A `ContextVar` that each task sees as its own.
- [ ] A counter that ended at 1 instead of 100 until a `Lock` was added.
- [ ] A `Condition` waking two consumers after about 0.1 seconds, and the `RuntimeError` when `notify_all()` was called without the lock (record the message).
- [ ] Six starts in 0.0 seconds under a semaphore alone.
