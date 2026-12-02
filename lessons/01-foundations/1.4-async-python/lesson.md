# 1.4 Async code: doing many slow things at once

## In one minute

- **What it is.** Async code lets one Python program wait for many slow calls at the same time, instead of one after another.
- **Why an agent engineer needs it.** An agent spends most of its time waiting for model calls and tools. This is JD line R1 ("Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API"). Topics 1.5 (HTTP clients), 2.5 (streaming) and 5.3 (MCP server) all build on it.
- **The picture in words.** One worker. It starts a slow job, and while that job waits, it starts another. It never does two things at the exact same instant. It just never sits idle.
- **After this lesson you can** run several slow calls together, put a time limit on them, handle one of them failing, and keep the others' results when you want to.
- **You need:** topic 1.1 (run a script, install a package, run pytest) and basic Python. Python 3.11 or newer. No account, no key, no cost: every "slow call" here is `await asyncio.sleep(n)`.
- **Maturity: Established.** `asyncio` is in the standard library. A few newer pieces (marked 3.13+ below) are Emerging.

---

## The mental model

### The pain

You make three calls. Each takes 1 second. Ordinary Python does them one after another, so the program takes 3 seconds. But look at what the program does during each second: nothing. It only waits. If the three calls were independent, the waiting could overlap, and the whole thing could take about 1 second.

Async code is how you make the waits overlap.

### An analogy (an analogy only: it is not how Python is built)

Picture one cook in a kitchen. The cook puts a pot of water on the stove. Water takes a while to boil, and standing and staring at it wastes time. So the cook starts chopping vegetables. When the water boils, the cook goes back to it.

- The **cook** is one thread of your program. There is only one cook. The cook never chops two things at once.
- Each **dish** is a task: a job with waiting parts.
- **Putting a pot on to boil** is `await`: "this will take a while, I will give up my turn."
- The **kitchen routine** that decides which dish gets attention next is the event loop.

Where the analogy is faithful: the speed-up comes from using waiting time, not from doing two things at once.

Where it can mislead you: a real cook can see the clock and decide when to switch. In asyncio, a task gives up its turn when it reaches an `await` that has to wait (simplification, not the docs' wording). If one task does a long calculation and never awaits, the cook is stuck chopping and every other dish waits, even ones that are ready. We come back to this in "Blocking code" below.

A caveat on that simplification. Not every `await` hands over the turn: awaiting a coroutine that never actually suspends keeps the turn (team inference). Also, `create_task` has an `eager_start` option; see the docs. The docs sentence that the picture below rests on is quoted exactly.

### The picture

```mermaid
sequenceDiagram
    participant L as Event loop (one thread)
    participant A as Task A
    participant B as Task B
    L->>A: your turn
    A->>L: await sleep(1) - I am waiting, take the turn
    L->>B: your turn
    B->>L: await sleep(1) - I am waiting, take the turn
    Note over L: both waits now run together
    L->>A: your wait is over, your turn
    A->>L: finished
    L->>B: your wait is over, your turn
    B->>L: finished
```

This matches the docs: "While a Task is running in the event loop, no other Tasks can run in the same thread. When a Task executes an `await` expression, the running Task gets suspended, and the event loop executes the next Task." ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))

### The one-sentence rule

**A task runs until it hits an `await` that has to wait; at that moment it hands the turn to another task, and it only gets the turn back when the thing it is waiting for is ready.** (simplification, not the docs' wording)

The docs say that when a task executes an `await` expression, the running task gets suspended and the loop runs the next one. They do not say "only at `await`", and the caveat above still applies.

Everything below is a consequence of this rule: why waits overlap, why blocking code breaks everything, why two tasks cannot change shared data "at the same time" but can still get in each other's way.

### Three questions every program with slow calls must answer

1. Can the calls overlap, so the total wait is the longest call and not the sum?
2. What if one never answers? You need a timeout.
3. What if one fails? You must decide: stop everything, or keep the rest.

The rest of the lesson answers these three, simplest first.

---

## Build it up

Each idea below follows the same pattern: explanation, a tiny example with the output to expect, and the common trap. All outputs are expectations from the documented behaviour; you will check them in the lab. Times are approximate. All code in this lesson is a **learning prototype**, not production-ready.

All examples use the same fake slow call:

```python
import asyncio

async def slow_call(name, seconds, fail=False):
    await asyncio.sleep(seconds)          # stand-in for a real slow call
    if fail:
        raise ValueError(f"{name} failed")
    return f"{name} done"
```

Not run by the content team — you will run and verify it in the lab.

### 1. A coroutine is work that has not started

A **coroutine function** is a function defined with `async def`. Calling it does not run it. It gives you a **coroutine**: an object that stands for work that has not started yet.

```python
async def main():
    result = slow_call("a", 1)     # no await
    print(result)

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Expected: the script ends at once, prints something like `<coroutine object slow_call at 0x...>`, and then a warning `RuntimeWarning: coroutine 'slow_call' was never awaited`.

**The trap.** Forgetting `await`. The work silently never happens. The docs' fix: "either await the coroutine or call the `asyncio.create_task()` function". ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))

### 2. `await` and `asyncio.run`

`await` means "run this and wait here for its result". You can only write `await` inside an `async def` function. `await asyncio.sleep(1)` is the fake slow call: it waits 1 second. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))

Something has to start the **event loop**: the part of asyncio that runs your coroutines and hands out turns. That is `asyncio.run(main())`, where `main` is your top-level coroutine. It is the entry point of an async program. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))

```python
async def main():
    r1 = await slow_call("a", 1)
    r2 = await slow_call("b", 1)
    r3 = await slow_call("c", 1)
    print(r1, r2, r3)

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Expected: `a done b done c done` after about **3 seconds**.

This is the surprise: writing `async` and `await` did not make anything overlap. Each `await` waits for its call to finish before the next line starts. It is still a line. To overlap, you need tasks.

**The trap.** `asyncio.run` "cannot be called when another asyncio event loop is running in the same thread." (A **thread** is a separate line of execution inside one program.) So call it once, at the top, and never from inside a coroutine. Inside a coroutine, use `await`. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))

### 3. A task is a coroutine that has been scheduled

A **task** is a coroutine that has been handed to the event loop to run. `asyncio.create_task(coro)` wraps the coroutine in a Task and schedules it. It raises `RuntimeError` if no event loop is running. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

Scheduled means: the loop will run it whenever it gets the turn. You can then carry on, and the task makes progress at your `await` points.

**The traps.** Bare `create_task` has two:

- **It can vanish.** The docs: "Save a reference to the result of this function, to avoid a task disappearing mid-execution. The event loop only keeps weak references to tasks." A **weak reference** does not keep an object alive, so with no other reference the task can be thrown away. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- **Its failure is silent.** If a task fails and nobody awaits it, the error is only logged as `Task exception was never retrieved`. Your program carries on as if nothing happened. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))

The next idea removes both traps.

### 4. TaskGroup: run tasks together and wait for all of them

A **context manager** is an object you use with a `with` block. It does set-up on entry and clean-up on exit. An **asynchronous** one is used with `async with`.

A **TaskGroup** is "an asynchronous context manager holding a group of tasks". You open it with `async with asyncio.TaskGroup() as tg:` and add tasks with `tg.create_task(...)`. "All tasks are awaited when the context manager exits." ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

In plain words: when the code leaves the `async with` block, every task in the group has finished. None can be lost, and none can fail silently.

```python
async def main():
    async with asyncio.TaskGroup() as tg:
        task1 = tg.create_task(slow_call("a", 1))
        task2 = tg.create_task(slow_call("b", 1))
        task3 = tg.create_task(slow_call("c", 1))
    print(task1.result(), task2.result(), task3.result())

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Expected: `a done b done c done` after about **1 second**, not 3.

Why: all three tasks reach `await asyncio.sleep(1)` and hand the turn back, so all three waits run together. The total is the longest call, not the sum.

The `print` is **outside** the block on purpose. Once the block exits, all tasks have been awaited, so `task.result()` is ready. TaskGroup is the docs' "more modern alternative to create_task()". ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**The trap.** Reading `.result()` inside the block, before the tasks have finished. Read results after the block.

**Step by step: the happy path.**

1. `asyncio.run(main())` starts the program and runs the top-level `main()` coroutine. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))
2. `main` opens a TaskGroup with `async with asyncio.TaskGroup() as tg:`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
3. `main` adds three tasks with `tg.create_task(...)`. Each call wraps a coroutine in a Task and schedules it. `main` keeps each returned task in a variable.
4. `main` reaches the end of the `async with` block. The block does not exit yet: all tasks are awaited when the context manager exits.
5. The three tasks wait at the same time, each inside its own `await asyncio.sleep(1)`.
6. All three finish and the block exits.
7. `main` reads the results with `task.result()`, as the official example does.

What if one task fails, or the work runs too long? Ideas 5 and 6 explain those, and "Putting it together" after idea 6 walks through both paths.

### 5. When one task fails: ExceptionGroup and `except*`

**Cancelled** means a task is stopped before it finishes. A cancelled task receives an exception called `asyncio.CancelledError` at the `await` where it is waiting.

**The failure rule.** The first time a task in the group fails (with any exception other than `CancelledError`), the remaining tasks in the group are cancelled, and no new tasks can be added. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

Several tasks can fail at once, and one ordinary exception cannot describe that. So, after all tasks finish, the TaskGroup combines the exceptions "in an ExceptionGroup or BaseExceptionGroup... which is then raised." An **ExceptionGroup** wraps a list of exception instances and "is an exception itself". `KeyboardInterrupt` and `SystemExit` are the exception: they are re-raised as themselves, not inside a group. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html), [errors tutorial](https://docs.python.org/3/tutorial/errors.html))

The consequence: the caller catches the **group**, not the bare error. If a task raises `ValueError`, then a plain `except ValueError:` around the TaskGroup does not match (team inference: the docs only say the errors are combined into a group).

The tool is `except*` (say "except star"). `except* ValueError` handles only the matching exceptions inside a group, including nested groups. The rest carry on to other clauses and are re-raised. ([errors tutorial](https://docs.python.org/3/tutorial/errors.html))

```python
async def main():
    try:
        async with asyncio.TaskGroup() as tg:
            tg.create_task(slow_call("a", 1))
            tg.create_task(slow_call("b", 0.5, fail=True))
            tg.create_task(slow_call("c", 1))
    except* ValueError as group:
        print(f"At least one call failed: {group!r}")

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Expected: after about **0.5 seconds** (not 1), a line like `At least one call failed: ExceptionGroup('...', [ValueError('b failed')])`.

Why 0.5: `b` failed first, so the group cancelled `a` and `c`.

**Two rules for `except*`.** "A try statement can have either except or except* clauses, but not both." And: "break, continue and return cannot appear in an except* clause." ([language reference](https://docs.python.org/3/reference/compound_stmts.html))

**The traps.**

- Writing `except ValueError` around a TaskGroup. The program crashes with an `ExceptionGroup` traceback even though you "caught" the error. Use `except*`.
- Mixing `except` and `except*` in one `try`. It is a `SyntaxError`. Use two nested `try` statements (the first worked example shows this).

### 6. Timeouts

A **timeout** is a limit on how long you are willing to wait.

`asyncio.timeout(delay)` returns an async context manager. `delay` is a number of seconds, or `None` for no limit. When the time runs out, it cancels the current task and turns the resulting `CancelledError` into `TimeoutError`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

```python
async def main():
    try:
        async with asyncio.timeout(0.2):
            print(await slow_call("a", 1))
    except TimeoutError:
        print("Timed out, handled outside.")
    print("This statement will run regardless.")

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Expected: after about 0.2 seconds, `Timed out, handled outside.` then `This statement will run regardless.`

**The trap, and the placement rule.** The `TimeoutError` "can only be caught *outside* of the context manager". The `try` / `except TimeoutError` goes **around** the `async with`. If you put it inside, the timeout fires and your handler never runs. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**Deadlines.** `asyncio.timeout_at(when)` takes an absolute deadline instead, for example `loop.time() + 20`. Timeout context managers "can be safely nested", so a per-call limit can sit inside an overall limit. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**A timeout together with a TaskGroup.** Where you put the timeout changes the meaning (team summary built from the documented TaskGroup and timeout rules; not a docs example):

- **Outside the group** (around the whole `async with TaskGroup`): one shared deadline. On expiry the children are cancelled, and `TimeoutError` appears outside the `async with asyncio.timeout`.
- **Inside each child**: a per-call deadline. One slow call times out alone and, if it returns a value instead of raising, it is not a failure, so the group is not cancelled.

The second worked example below shows both.

**`wait_for`.** `asyncio.wait_for(aw, timeout)` is a timeout for one awaitable. "If a timeout occurs, it cancels aw and raises TimeoutError." It waits for the cancellation to finish, so the total wait may be longer than the timeout. Wrap in `shield()` to prevent the cancel. Since 3.11 it raises the built-in `TimeoutError`, not `asyncio.TimeoutError`. Since 3.12 it is implemented using `asyncio.timeout()`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

### Putting it together: the failure path and the timeout path

Now that cancel, `ExceptionGroup`, `except*`, `CancelledError` and `asyncio.timeout` are defined, here are the two paths that the happy path in idea 4 left out.

**Step by step: one task fails.**

1. Steps 1 to 5 of the happy path (idea 4) are the same.
2. One task raises an exception. This is the first failure in the group.
3. The TaskGroup cancels the remaining tasks. No new tasks can be added.
4. After all tasks finish, the TaskGroup raises an ExceptionGroup that holds the non-cancellation exceptions.
5. The caller handles it with `except*` (idea 5). ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html), [errors tutorial](https://docs.python.org/3/tutorial/errors.html))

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

**Step by step: a timeout fires** (idea 6 has the detail).

1. Code enters `async with asyncio.timeout(2):`. A 2-second limit starts.
2. The work inside is still running when the limit is reached.
3. The timeout cancels the current task.
4. The timeout turns the `CancelledError` into `TimeoutError`.
5. An `except TimeoutError` placed outside the `async with` catches it. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

### 7. gather: when you want every result, even if some fail

A TaskGroup is "all or nothing". Often you want the opposite: "give me whatever worked, and tell me what failed".

`asyncio.gather(*aws)` runs awaitables concurrently. (An **awaitable**, shortened to `aws` in the docs, is anything you can `await`, such as a coroutine or a task.) Results come back as a list in the order you passed the awaitables, not the order they finished. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

It has a switch, `return_exceptions`:

| Setting | What happens on a failure |
|---|---|
| `return_exceptions=False` (default) | The first exception goes to the code awaiting `gather`. The other awaitables "**won't be cancelled** and will continue to run." |
| `return_exceptions=True` | Exceptions are treated like successful results and placed in the result list. |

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

results = await asyncio.gather(      # fragment: must sit inside an async def
    safe_call("a", 1, limit=2),
    safe_call("b", 1, limit=2, fail=True),
    safe_call("c", 5, limit=2),
    return_exceptions=True,
)
```

Fragment: the `await` line must sit inside an `async def` (Example 4 has the full program).

Not run by the content team — you will run and verify it in the lab.

Expected: three dictionaries in the order `a`, `b`, `c`: `a` ok, `b` failed with `b failed`, `c` timed out after 2s. The run takes about 2 seconds, not 5. Each call has its own limit and turns its own failure into a record, so `b` did not cost you `a`.

Notice the plain `except ValueError` inside `safe_call` is correct: no TaskGroup sits between `slow_call` and this `try`, so no ExceptionGroup is involved (team inference).

**Choosing between the two.** The docs state: "TaskGroup provides stronger safety guarantees than gather for scheduling a nesting of subtasks: if a task (or a subtask, a task scheduled by a task) raises an exception, TaskGroup will, while gather will not, cancel the remaining scheduled tasks." ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) Putting that together (team summary, not stated by the docs):

- Every call must succeed for the result to be useful: **TaskGroup**. A failure cancels the rest, so you stop paying for work you will throw away.
- You want whatever succeeded plus a record of what failed: **`gather(return_exceptions=True)`**.

**The traps.**

- Expecting plain `gather` to cancel the others on failure. It does not: after an exception the other calls still run and still have effects.
- Assuming results come in finish order. They come in the order you passed them. Match by position.
- With `return_exceptions=True`, an item in the list may be an exception object, not your record. Real code must check for that.

### 8. Blocking code: the one thing that breaks everything

Go back to the one-sentence rule (a simplification). A task hands over the turn at an `await` that waits. **Blocking code** is code that holds on and does not give other tasks a turn. The docs: "Blocking (CPU-bound) code should not be called directly. For example, if a function performs a CPU-intensive calculation for 1 second, all concurrent asyncio Tasks and IO operations would be delayed by 1 second." ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))

**CPU-bound** means the time is spent calculating. **IO-bound** means the time is spent waiting for something outside the program, such as a network or a disk. Async helps with IO-bound work.

In the kitchen: `time.sleep(1)` is the cook standing and staring at the pot. No other dish moves.

```python
import time

async def slow_call(name, seconds):
    time.sleep(seconds)              # blocking: on purpose, the fault
    return f"{name} done"
```

Not run by the content team — you will run and verify it in the lab.

Run the three-task TaskGroup from idea 4 with this version. Expected: about **3 seconds**, not 1.

If you must call a blocking function, `await asyncio.to_thread(func, *args)` runs it in a separate thread and gives you something to await. It is meant for IO-bound blocking functions. Because of the GIL it generally does not help CPU-bound work. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

The **GIL** (global interpreter lock) lets only one thread run Python code at a time, so extra threads cannot speed up calculation. (Team summary: the docs sentence above only says the GIL is why `to_thread` generally does not help CPU-bound work.)

**The trap, and how to spot it.** Three 1-second calls take 3 seconds instead of about 1. Debug mode (see "Bridging" below) logs callbacks over 100 ms.

### 9. Capping how many run at once: Semaphore

Starting 500 calls at once is a good way to hit an API's limit. A **semaphore** is a counter that caps how many tasks are inside a block at the same time. `asyncio.Semaphore(value=1)` holds an internal counter. `acquire()` decreases it and `release()` increases it. It never goes below zero, and `acquire()` blocks when it is at zero. The preferred use is `async with sem:`. ([asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html))

```python
sem = asyncio.Semaphore(2)        # at most 2 calls inside the block at once

async def limited_call(name):
    async with sem:
        return await slow_call(name, 1)
```

Not run by the content team — you will run and verify it in the lab.

Expected for six names started in a TaskGroup: two start at once, two about 1 s later, two about 2 s later, about 3 s in all.

Cautions from the docs: a semaphore is "Not thread-safe", and a starting value below zero raises `ValueError`. ([asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html))

**The trap.** A semaphore caps calls **in flight**, not calls **per second**. See "Rate limits" below.

---

## Going further

Everything above covers the outcome of this topic. What follows is the deeper material you need for real agent code. Read it in order the first time. Each part stands on the basics above.

### 10. Cancellation in depth

**When you need this:** whenever you use a timeout or a TaskGroup, because both work by cancelling tasks.

**The one thing to remember:** if you catch `CancelledError`, clean up and then re-raise it.

Timeouts and TaskGroups both work by cancelling tasks. So you must know exactly what cancelling does.

**`Task.cancel(msg=None)`** "Request[s] the Task to be cancelled." It returns `False` if the task is already done or cancelled, and `True` otherwise. It is a request, not a kill. The docs say it does not guarantee cancellation, and that "suppressing cancellation completely is not common and is actively discouraged." `msg` was added in 3.9. Since 3.11 the message is "propagated from cancelled task to its awaiter". ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**How a cancel arrives.** The task gets `asyncio.CancelledError` raised at the `await` where it is waiting. `CancelledError` "directly subclasses `BaseException`", so `except Exception:` does **not** catch it. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**The cleanup rule.** "It is recommended that coroutines use `try/finally` blocks to robustly perform clean-up logic. In case `asyncio.CancelledError` is explicitly caught, it should generally be propagated when clean-up is complete." The official example:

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

Unchanged from the official example (resources.md, Reference code D). Not run by the content team — you will run and verify it in the lab.

Expected after `task.cancel()`: `cancel_me(): cancel sleep`, then `cancel_me(): after sleep`. `await task` then raises `CancelledError`.

**Why you must re-raise.** The docs warn that `asyncio.TaskGroup` and `asyncio.timeout()` "are implemented using cancellation internally and might misbehave if a coroutine swallows `asyncio.CancelledError`." If your code catches it and carries on, a timeout may not fire as expected and a TaskGroup may not stop. The docs say "might misbehave" and do not describe the exact output, so in the lab write down what you see. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**Common trap:** catching `CancelledError` and not re-raising. Spot it: a timeout never fires, a TaskGroup does not stop when a sibling fails, or the program will not shut down.

**`cancelling()` and `uncancel()` (3.11).** `Task.cancelling()` returns the number of pending cancellation requests: calls to `cancel()` minus calls to `uncancel()`. While it is above zero and the task still runs, `cancelled()` still returns `False`. `Task.uncancel()` lowers the count. The docs say it "isn't expected to be used by end-user code"; code that suppresses `CancelledError` "needs to call this method to remove the cancellation state." In 3.13, reaching zero rescinds a cancellation that was not yet delivered. This lesson never uses `uncancel()` in a sample. The safe habit: re-raise `CancelledError`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**What a failing TaskGroup does to its own body.** When the first task fails, the group cancels the other tasks. Then, if the `async with` body is still running, "the task directly containing the `async with` statement is also cancelled. The resulting `asyncio.CancelledError` will interrupt an `await`, but it will not bubble out of the containing `async with` statement." If the group is cancelled from outside and must also raise an `ExceptionGroup`, it calls the parent task's `cancel()`, so a `CancelledError` still arrives at the next `await` and "the cancellation is not lost." Calling `tg.create_task()` on a group that is not active (not entered, finished, or shutting down) closes the coroutine and raises `RuntimeError`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

```text
task b raises ValueError (first non-CancelledError failure)
   |
   +--> group cancels tasks a and c      -> CancelledError raised at their awaits
   |        a: try/finally runs cleanup, CancelledError propagates (re-raised)
   |
   +--> group cancels the task holding the `async with` body (if still running)
   |        -> CancelledError interrupts an await in the body,
   |           but does not bubble out of the `async with`
   v
all tasks finished  -->  ExceptionGroup([ValueError]) raised after the block
```

**`TaskGroup.cancel()` exists only in Python 3.15.** It is a non-exceptional early exit. Do not use it on 3.11 to 3.14. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**`asyncio.shield(aw)`** protects `aw` from the caller being cancelled. If the outer coroutine is cancelled, the inner task keeps running, "Although its caller is still cancelled, so the 'await' expression still raises a `CancelledError`." If the inner task is cancelled from within, that also cancels the `shield()`. A coroutine passed in is wrapped in a Task, so keep a reference (the loop holds only weak references). The docs call ignoring cancellation this way "not recommended". ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**The `Timeout` object.** `async with asyncio.timeout(None) as cm:` gives you the `asyncio.Timeout` object. It has `when()` (the deadline, or `None`), `reschedule(when)` and `expired()` (true if the deadline has passed). For example `cm.reschedule(loop.time() + 10)` sets a deadline later. A `when` earlier than `loop.time()` triggers on the next loop iteration. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

### 11. as_completed and wait: use results as they arrive

**When you need this:** when you want to use the first answer before the slowest one has finished.

**The one thing to remember:** a timeout on `wait()` or `as_completed()` does not cancel anything. You cancel the leftovers yourself.

Sometimes you do not want to wait for all results before using the first.

A **future** is an object that will hold a result (or an exception) later. A Task is one kind. The docs use "futures" for what `wait()` and `as_completed()` accept.

**`asyncio.as_completed(aws, *, timeout=None)`** runs awaitables concurrently. The result "can be iterated to obtain the results of the awaitables as they finish." As a plain iterator, each step gives a new coroutine that returns or raises the next completed result. Since 3.13 it can also be used as an async iterator, and it yields the original tasks or futures if you passed tasks, so you can match results to inputs (Emerging, 3.13+):

```python
async for earliest in asyncio.as_completed(tasks):   # 3.13+, inside an async def
    result = await earliest
```

Not run by the content team — you will run and verify it in the lab. (Fragment: must sit inside an `async def`; Python 3.13+.)

Expected, with the plain `for` form and calls of 0.3 s, 0.1 s and 0.2 s: results arrive in finish order (the 0.1 s one first), the opposite of `gather`.

If the timeout hits before all are done, it raises `TimeoutError` and does **not** cancel the tasks: "if a timeout occurs or the iteration is cancelled, the remaining tasks continue to run." ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

**`asyncio.wait(aws, *, timeout=None, return_when=ALL_COMPLETED)`** returns two sets, `(done, pending)`. `aws` must not be empty. Passing bare coroutine objects is forbidden since 3.11, so wrap them in tasks. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))

| `return_when` | `wait` returns when |
|---|---|
| `FIRST_COMPLETED` | any future finishes or is cancelled |
| `FIRST_EXCEPTION` | any future finishes by raising an exception (if none raise, same as `ALL_COMPLETED`) |
| `ALL_COMPLETED` (default) | all futures finish or are cancelled |

`wait()` "does not raise `TimeoutError`". On timeout the unfinished futures come back in `pending`. Unlike `wait_for()`, it does not cancel them. If `wait()` itself is cancelled, the futures in `aws` keep running. So the caller must cancel `pending` itself.

**The trap (mistake 15).** Treating a `wait()` or `as_completed()` timeout as a cancel. After the timeout, work you thought was stopped is still running and still costs money. Cancel it yourself, or use `wait_for()` or `asyncio.timeout()`, which do the cancel for you.

### 12. Queues and worker pools

**When you need this:** when you have a long list of items and want a fixed number of workers, not one task per item.

**The one thing to remember:** every `get()` needs a matching `task_done()`, or `join()` never returns.

Starting one task per item is fine for 3 calls. For 10,000 items you want a fixed number of workers pulling from a line of work. That is what `asyncio.Queue` is for. ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html))

- `asyncio.Queue(maxsize=0)` is first-in, first-out. `maxsize <= 0` means unlimited. If `maxsize > 0`, `await put()` blocks when the queue is full until a `get()` frees a slot. That gives **back-pressure**: a fast producer is slowed down by slow workers. "This class is not thread safe."
- Methods: `await put(item)`, `put_nowait(item)` (raises `QueueFull`), `await get()`, `get_nowait()` (raises `QueueEmpty`), `qsize()`, `empty()`, `full()` (never true when `maxsize=0`), `task_done()`, `await join()`.
- **Accounting rule.** `join()` "Blocks until all items are received and processed." Each `get()` must be matched by one `task_done()`. `task_done()` raises `ValueError` if called more times than items were placed.
- `Queue.shutdown(immediate=False)` (3.13, Emerging): later `put()` raises `QueueShutDown`. With `immediate=False`, consumers drain what is left and `get()` raises `QueueShutDown` once the queue is empty. With `immediate=True` the queue is drained at once and blocked `get()` calls raise `QueueShutDown`. The docs warn that `join()` with `immediate=True` "unblocks the join even when no work has been done".
- `PriorityQueue` gives the lowest entry first (use entries like `(priority_number, data)`). `LifoQueue` gives the most recent first.

**The pattern, step by step** (from the official example):

1. Create a `Queue` and put the work items in it.
2. Start N worker tasks with `asyncio.create_task`. Keep the tasks in a list.
3. Each worker loops: `await queue.get()`, do the work, then `queue.task_done()`.
4. The main coroutine awaits `queue.join()`. It returns when every item has been received and processed.
5. Cancel the workers. They are stuck in `while True` at `await queue.get()`, so call `task.cancel()` on each.
6. `await asyncio.gather(*tasks, return_exceptions=True)` so the cancellations are collected, not raised. ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html))

The "Worked examples" section has a full version with per-item error handling.

**The traps.**

- **`task_done()` missing on a failed item (mistake 13).** If an item raises before `task_done()`, `join()` waits forever. Put `task_done()` in a `finally` block and catch per-item errors (team advice).
- **Idle workers not cancelled (mistake 14).** The program does not end after `join()` returns, because workers still wait in `await queue.get()`. Cancel them and collect with `gather`.

### 13. Async iteration, async generators and async context managers

**When you need this:** when you read a stream piece by piece with `async for`, or write your own async set-up and clean-up.

**The one thing to remember:** if you may leave an async generator early, wrap it in `aclosing()`.

Topic 2.5 (streaming) depends on this. Streamed model output arrives piece by piece, and you read it with `async for`.

**Where you may write them.** `async for`, `async with` and `await` "can only be used in the body of a coroutine function". Using `async for` or `async with` outside one is a `SyntaxError`. ([compound statements](https://docs.python.org/3/reference/compound_stmts.html))

**The async iterator protocol.** `__aiter__(self)` must return an asynchronous iterator (since 3.7 anything else gives `TypeError`). `__anext__(self)` "Must return an awaitable resulting in a next value" and "Should raise a `StopAsyncIteration` error when the iteration is over." `async for x in it:` is equivalent to calling `it.__aiter__()`, then `await iter.__anext__()` in a loop until `StopAsyncIteration`. ([data model](https://docs.python.org/3/reference/datamodel.html), [compound statements](https://docs.python.org/3/reference/compound_stmts.html))

**Async generators.** An `async def` that contains `yield` is an asynchronous generator function. Calling it returns an async generator object, normally consumed with `async for`. `yield from` is a syntax error inside it. `__anext__()` resumes it with `None`; `asend(value)` resumes it with `value`. ([expressions](https://docs.python.org/3/reference/expressions.html))

**The failure mode: leaving early.** If an async generator stops early (by `break`, caller cancellation or an exception), its async cleanup "may raise exceptions or access context variables in an unexpected context", possibly after the tasks it depends on are gone. "the caller must explicitly close the async generator by calling `aclose()`." ([expressions](https://docs.python.org/3/reference/expressions.html))

**`contextlib.aclosing(thing)`** (3.10) is an async context manager that calls `await thing.aclose()` on exit. The docs say this runs the generator's exit code in the same context as its iterations. ([contextlib](https://docs.python.org/3/library/contextlib.html))

What happens on an early `break`:

1. The caller runs `async for value in gen():` and hits `break`.
2. The generator is left suspended at its `yield`. Its cleanup has not run.
3. Without `aclosing`, cleanup runs later, in an unexpected context, perhaps after the tasks it needs are gone.
4. With `async with aclosing(gen()) as values:`, leaving the block awaits `aclose()`, so the cleanup runs right there.

**Async context managers.** `__aenter__(self)` and `__aexit__(self, exc_type, exc_value, traceback)` must both return awaitables, so they may suspend. `async with` awaits `__aenter__`, runs the body, then awaits `__aexit__(*sys.exc_info())` on error (re-raising if it returns a falsy value) or `__aexit__(None, None, None)` otherwise. ([data model](https://docs.python.org/3/reference/datamodel.html), [compound statements](https://docs.python.org/3/reference/compound_stmts.html))

**`@contextlib.asynccontextmanager`** "must be applied to an asynchronous generator function". Code before `yield` is setup. A `try/finally` around `yield` guarantees cleanup. Since 3.10 it also works as a decorator.

**`contextlib.AsyncExitStack`** combines sync and async context managers and coroutine cleanups: `await stack.enter_async_context(cm)`, `stack.push_async_callback(cb, *args)`, `await stack.aclose()`. (`close()` is not implemented.) `contextlib.AbstractAsyncContextManager` is the abstract base class for classes with `__aenter__`/`__aexit__`; its default `__aenter__` returns `self`. ([contextlib](https://docs.python.org/3/library/contextlib.html))

**The trap (mistake 16).** Breaking out of an async generator without closing it. Spot it: cleanup code in the generator runs late or raises in a strange context. Fix: wrap it in `aclosing()`.

### 14. Reading the exceptions inside an ExceptionGroup

**When you need this:** when you must look inside a group, or handle one kind of error and let the others carry on.

**The one thing to remember:** `.split(type)` gives you the matching part and the rest; you handle the first and re-raise the second.

`except*` handles a group for you. Sometimes you want to look inside one. ([exceptions](https://docs.python.org/3/library/exceptions.html))

- `ExceptionGroup(msg, excs)`: `msg` must be a string. It extends `Exception` and can only wrap `Exception` subclasses (otherwise `TypeError`). The wrapped items must be instances, not types ([errors tutorial](https://docs.python.org/3/tutorial/errors.html)).
- `BaseExceptionGroup(msg, excs)` can wrap anything. Its constructor returns an `ExceptionGroup` if all contents are `Exception` instances. So `except Exception` catches an `ExceptionGroup` but not a `BaseExceptionGroup`.
- `.message` is the message (read-only). `.exceptions` is a tuple of the contained exceptions (read-only). Nested groups appear as items.
- `.subgroup(condition)` returns a group with only the matching exceptions, or `None` if none match. `condition` is an exception type or tuple of types (matched like `except`), or, from 3.13, any callable that takes the exception and returns true. Nesting and `message`, `__traceback__`, `__cause__`, `__context__` and `__notes__` are preserved. Empty nested groups are left out.
- `.split(condition)` returns `(match, rest)`. `match` is `subgroup(condition)`. `rest` is the non-matching remainder.
- `.derive(excs)` builds a group with the same message. A subclass must override `derive` for `subgroup` and `split` to return the subclass. A subclass with a different constructor must override `__new__`, not `__init__`.
- `add_note(note)` (3.11) adds a string to `__notes__`. Notes show after the exception string in tracebacks. It raises `TypeError` if the note is not a string.

A group holding a `ValueError` and a `KeyError`: you can handle only the `ValueError` in two ways. Either `except* ValueError`, or catch the group with `except ExceptionGroup`, call `eg.split(ValueError)`, handle `match`, and `raise rest`. A plain `except ExceptionGroup` works because `ExceptionGroup` extends `Exception`. The full example is in "Worked examples".

### 15. Shared state: races, Lock, Event, Condition

**When you need this:** when several tasks read and change the same counter, list or dictionary.

**The one thing to remember:** if an `await` sits between a read and the write that depends on it, guard the sequence with a `Lock`.

Go back to the one-sentence rule (a simplification). The docs say that when a task executes an `await`, the running task is suspended and the loop runs the next one ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html)). So a read-modify-write on shared data is safe only if there is **no `await` between the read and the write** (team inference from that sentence). If an `await` sits between them, another task can change the data in the gap. That is a **race condition**. Put a `Lock` around any sequence that spans an `await`.

```python
counter = 0

async def bump_unsafe():
    global counter
    value = counter                  # read
    await asyncio.sleep(0)           # another task runs here
    counter = value + 1              # write
```

Not run by the content team — you will run and verify it in the lab.

With 100 such tasks in a TaskGroup, the counter is expected to end at about 1, not 100: every task reads 0 before any writes. Wrap the three lines in `async with lock:` (with `lock = asyncio.Lock()`) and it is expected to reach 100. (Team inference from the documented one-task-at-a-time behaviour, not a docs statement.)

All asyncio primitives are not thread-safe, and their methods take no `timeout` argument; use `asyncio.wait_for()`. ([asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html))

| Primitive | What it does |
|---|---|
| `asyncio.Lock` | One holder at a time. `async with lock:` is preferred. `acquire()` is fair (first waiter proceeds). `release()` on an unlocked lock raises `RuntimeError`. `locked()` tells you the state. |
| `asyncio.Event` | A flag, starting false. `await wait()` blocks until it is set. `set()` wakes all waiters. `clear()` resets. `is_set()` reads it. |
| `asyncio.Condition(lock=None)` | "combines the functionality of an Event and a Lock". `wait()`, `notify(n=1)` and `notify_all()` need the lock held, or `RuntimeError`. A waiter "may return from this call spuriously", so re-check the state or use `await cond.wait_for(predicate)`. |
| `asyncio.BoundedSemaphore(value=1)` | Like `Semaphore`, but `release()` raises `ValueError` if it would raise the counter above the initial value. Plain `Semaphore` allows extra `release()` calls. |
| `asyncio.Barrier(parties)` (3.11) | Blocks until `parties` tasks are waiting. `BrokenBarrierError` (a subclass of `RuntimeError`) on reset or abort. |

Source: [asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html). A `Condition` example is in "Worked examples".

**The trap (mistake 19).** A counter or list ends up with the wrong value, only under concurrency. Guard the sequence with a `Lock`, or keep it free of `await`.

### 16. Rate limits are not concurrency caps

**When you need this:** when an API limits requests per second, not just how many are in flight.

**The one thing to remember:** a semaphore caps calls in flight; a limiter caps how fast calls start. Use both.

A semaphore limits **how many calls run at once**. A **rate limit** is how many calls may start per unit of time. The semaphore docs describe only a counter and say nothing about requests per second. So a semaphore alone does not enforce a per-second limit (team inference; the page is silent): fast calls free their slot quickly, and the next ones start at once. ([asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html))

`aiolimiter` is a third-party package for the rate side. `aiolimiter.AsyncLimiter(max_rate, time_period=60)` is "A leaky bucket rate limiter" for asyncio. `async with limiter:` limits entries to `max_rate` per `time_period` seconds. Its capacity allows a burst up to `max_rate`. For no bursts, use `max_rate=1` and set `time_period` to the minimum gap. Install with `pip install aiolimiter`; it needs Python 3.10+. ([aiolimiter docs](https://aiolimiter.readthedocs.io/en/latest/), [PyPI](https://pypi.org/project/aiolimiter/))

Use both tools together (team advice): the semaphore caps calls in flight, the limiter caps the start rate.

```python
from aiolimiter import AsyncLimiter

limiter = AsyncLimiter(5, 1)       # at most 5 entries per 1 second
sem = asyncio.Semaphore(3)         # and at most 3 in flight

async def limited_call(name):
    async with sem:                # cap on calls in flight
        async with limiter:        # cap on start rate
            return await slow_call(name, 1)
```

Not run by the content team — you will run and verify it in the lab. (`aiolimiter` was not run in the separate check either.)

**The trap (mistake 17).** The API still returns rate-limit errors although at most N calls were in flight. Add a limiter.

### 17. contextvars: per-request context

**When you need this:** when every log line should carry a request id without passing it through every function.

**The one thing to remember:** create the `ContextVar` at module level; each task works on its own copy of the context.

A **context variable** holds a value that is different for each task, without passing it through every function. Typical use: a request id for logging and tracing. ([contextvars](https://docs.python.org/3/library/contextvars.html))

- `contextvars.ContextVar(name[, *, default])`. `get()` returns the value, else the method default, else the variable default, else raises `LookupError`. `set(value)` returns a `Token`. `reset(token)` restores the previous value, and a token cannot be used twice.
- "Context Variables should be created at the top module level and never in closures."
- `create_task(coro, *, context=None)`: "The current context copy is created when no context is provided". The Task copies the current context and runs the coroutine in the copy. So a `set()` inside one task is not seen by its siblings. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) The official example sets a `ContextVar` for a client address in a request handler and reads it in nested code.
- `contextvars.copy_context()` returns a copy. `Context.run(callable, *args, **kwargs)` runs inside it.

A full example is in "Worked examples". **The trap (mistake 20):** creating a `ContextVar` inside a function. Create it at module top level.

### 18. Bridging sync and async, threads, and a loop that is already running

**When you need this:** when blocking code, another thread, or another process has to work with the event loop.

**The one thing to remember:** keep blocking work off the loop, and never touch asyncio objects from another thread directly.

- **`asyncio.Runner(*, debug=None, loop_factory=None)`** (3.11) is a context manager for several top-level calls in one loop and one `contextvars.Context`. It has `runner.run(coro, *, context=None)`, `close()` and `get_loop()`, and is lazily initialised. `close()` finalizes async generators, shuts down the default executor and closes the loop. `asyncio.run()` and `Runner.run()` both "cannot be called when another asyncio event loop is running in the same thread." ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html)) Inside a running loop, use `await`.
- **Threads.** "While a Task is running in the event loop, no other Tasks can run in the same thread." "Almost all asyncio objects are not thread safe." ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))
- **`asyncio.run_coroutine_threadsafe(coro, loop)`** (3.5.1) submits a coroutine to a loop from another OS thread (a thread run by the operating system) and returns a `concurrent.futures.Future`. Unlike other asyncio functions "this function requires the loop argument to be passed explicitly." The documented pattern: call `future.result(timeout)` and, on `TimeoutError`, call `future.cancel()`. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- **`loop.call_soon_threadsafe(callback, *args, context=None)`** must be used to schedule a callback from another thread, for example `loop.call_soon_threadsafe(fut.cancel)`. It raises `RuntimeError` if the loop is closed. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html), [asyncio-eventloop](https://docs.python.org/3/library/asyncio-eventloop.html))
- **`loop.run_in_executor(executor, func, *args)`** returns an `asyncio.Future`. `executor` is a `concurrent.futures.Executor`, or `None` for the default executor: a lazily created `ThreadPoolExecutor`, set with `loop.set_default_executor()` (since 3.11 it must be a `ThreadPoolExecutor`). Keyword arguments need `functools.partial()`. The docs' comments say file operations such as logging can block the loop and should run in a thread pool, and CPU-bound work should run in a process pool. (A **thread pool** is a set of ready-made threads that run jobs for you. A **process pool** is the same idea with separate processes.) ([asyncio-eventloop](https://docs.python.org/3/library/asyncio-eventloop.html))
- **Process pools.** The `if __name__ == '__main__':` guard "is required" for `ProcessPoolExecutor`. The docs say "There is currently no way to schedule coroutines or callbacks directly from a different process". Use `run_in_executor` with a `ProcessPoolExecutor`, or the subprocess APIs. Network logging can also block the loop, so use a separate thread for log handling. ([asyncio-eventloop](https://docs.python.org/3/library/asyncio-eventloop.html), [asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))
- **Debug mode** logs callbacks that take longer than 100 ms (`loop.slow_callback_duration`) and adds creation tracebacks to warnings. Turn it on with any of: the environment variable `PYTHONASYNCIODEBUG=1`, Python Development Mode, `asyncio.run(main(), debug=True)`, or `loop.set_debug()`. It also makes many non-threadsafe APIs (such as `loop.call_soon()` and `loop.call_at()`) raise an exception when called from the wrong thread. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))

**Traps.** Touching asyncio objects from another thread (mistake 18): use `run_coroutine_threadsafe` or `call_soon_threadsafe`. Calling `asyncio.run` inside a running loop (mistake 10).

### 19. Testing async code

**When you need this:** when you write pytest tests for `async def` functions.

**The one thing to remember:** mark each async test with `@pytest.mark.asyncio` (strict mode, the default), or switch to auto mode.

pytest (topic 1.1) needs a plugin to run `async def` tests.

- Install: `pip install pytest-asyncio`. The latest stable version on PyPI when the brief was built (2026-11-25) was 1.5.0, which requires Python 3.10 or newer. ([PyPI](https://pypi.org/project/pytest-asyncio/))
- Mark a test with `@pytest.mark.asyncio` on an `async def` test function. ([pytest-asyncio](https://pytest-asyncio.readthedocs.io/en/stable/))
- `asyncio_mode` is set with `--asyncio-mode` or under `[tool.pytest.ini_options]`. Strict mode is the default and runs only tests that carry the `asyncio` marker. Auto mode adds the marker to all async tests. The docs say it is "meant for projects that use asyncio as their only async library", and that it "makes for the simplest test and fixture configuration and is the recommended default". ([pytest-asyncio concepts](https://pytest-asyncio.readthedocs.io/en/stable/concepts.html))

Keep async tests fast: use small delays such as 0.1 seconds.

---

## Worked examples

All code here is a **learning prototype**, not production-ready. Samples are adapted from the official examples; the sources section says which parts are the team's own. Each sample carries its own "Not run" line below it.

All samples reuse `slow_call` from the top of "Build it up". Add `import asyncio` and `import time` where needed.

### Example 1: three calls at once, timed

```python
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

Not run by the content team — you will run and verify it in the lab. (A separate check run did run this program; see Sources.)

- `time.perf_counter()` returns a clock reading in seconds; subtracting two readings gives elapsed time. `:.1f` prints one digit after the decimal point.
- Each `tg.create_task(...)` result is kept in a variable so we can read it later.
- The `print` lines are outside the block: results are ready only after the block exits.
- Expected: `a done b done c done` and `Elapsed: 1.0s` (about).

### Example 2: one failure plus a time limit (first the broken form)

```python
async def fetch_all():
    async with asyncio.TaskGroup() as tg:
        task1 = tg.create_task(slow_call("a", 1))
        task2 = tg.create_task(slow_call("b", 0.5, fail=True))
        task3 = tg.create_task(slow_call("c", 1))
    return [task1.result(), task2.result(), task3.result()]

async def main():                       # BROKEN: do not fix it yet
    try:
        async with asyncio.timeout(2):
            results = await fetch_all()
        print(results)
    except TimeoutError:
        print("The calls timed out, but we've handled it.")
    except* ValueError as group:
        print(f"At least one call failed: {group!r}")
```

Not run by the content team — you will run and verify it in the lab.

This file will not start: one `try` cannot mix `except` and `except*`. Run it and read the error. It is the natural thing to write, so see it once. The fixed `main`:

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

Not run by the content team — you will run and verify it in the lab. (A separate check run did run this program; see Sources.)

- `b` fails after 0.5 s, while `a` and `c` are still waiting. It is the first failure, so the group cancels them.
- The group raises an `ExceptionGroup`, so the `return` in `fetch_all` is never reached.
- `except* ValueError` handles the `ValueError` inside the group. A plain `except ValueError` would miss it (team inference).
- `{group!r}` prints the repr (developer-facing text form) of the group. To pull exceptions out, use `.exceptions`, `.subgroup()` or `.split()`.
- `except TimeoutError` sits outside `async with asyncio.timeout(...)`: the only place it can be caught.
- Expected: `At least one call failed: ExceptionGroup('...', [ValueError('b failed')])`, then the "regardless" line, after about 0.5 s.
- To test the other case, set the limit to `0.2` and remove `fail=True`. Expected: the "timed out" line, after about 0.2 s. The docs do not describe this exact case, so write down what you see.

### Example 3: a timeout inside a TaskGroup, in both places

```python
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

Not run by the content team — you will run and verify it in the lab. (Composed by the team from documented rules; not a docs example.)

- Inside `call`: the 3-second call times out alone after 2 seconds and returns `None`. It is not a failure, so the group is not cancelled.
- Outside the group (`timeout(5)`): one shared deadline. On expiry the children are cancelled and `TimeoutError` appears outside the `async with asyncio.timeout`.
- Expected: `[1, None]` after about 2 s. Change `5` to `1.5` and expect `group deadline hit` after about 1.5 s.

### Example 4: keep partial results

Take the `safe_call` function from idea 7 (not the `results = await asyncio.gather(...)` fragment below it, which only works inside an `async def`). Put it in the same file as `slow_call`, then add this `main`:

```python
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

Not run by the content team — you will run and verify it in the lab. (A separate check run did run this program; see Sources.)

- `safe_call` always returns a dictionary that says clearly whether the call worked.
- `async with asyncio.timeout(limit)` gives each call its own limit. Call `c` needs 5 s and has 2, so it should time out.
- `return_exceptions=True` is the safety net: if `safe_call` raises something unplanned, the exception goes into the list instead of being raised.
- Assembled this way (`import asyncio`, `slow_call`, `safe_call`, then this `main`), the file has no top-level `await`.

**What these prototypes do not do** (Examples 1 to 4):

- They do not limit how many calls run at once (idea 9 and idea 16 cover this).
- They do not retry a failed call. Topic 2.4 covers retries.
- In Example 4, a result in the list could be an exception object rather than a dictionary. The loop only prints it. Real code must check for that.

### Example 5: reading a group (no asyncio needed)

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

- `ExceptionGroup("...", excs)` needs a string message and exception **instances**.
- `split(ValueError)` gives `(match, rest)`, both groups. `subgroup` returns `None` when nothing matches.
- The last `try` ends with an unhandled `TypeError` inside the group. `except* ValueError` handles the two `ValueError`s and the rest is re-raised, so the script ends with a traceback for the `TypeError`. Add `except* TypeError` to handle it too.

### Example 6: a bounded worker pool with per-item errors

```python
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

- `await queue.put(n)` blocks when two items are waiting, so the producer cannot run far ahead.
- `except ValueError` is an ordinary `except` because no TaskGroup is involved.
- `task_done()` in `finally` runs even when the item fails (team advice).
- The bounded `maxsize=2` queue is there for back-pressure (team advice).
- Cancelling the workers raises `CancelledError` inside each. `except ValueError` does not catch it, so they stop. `gather(..., return_exceptions=True)` collects the cancellations.
- Expected (team inference, not run): `[(0, 'ok'), (1, 'ok'), (2, 'ok'), (3, 'item 3 failed'), (4, 'ok'), (5, 'ok')]`.
- Try it broken: move `task_done()` into the `try` body after `results.append(...)`, and wrap `join()` in `asyncio.timeout(2)`. Expect a `TimeoutError` after about 2 s (team inference, not run).

### Example 7: an async generator, closed safely

```python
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

- `numbers` is an async generator. `async for` drives it with `__anext__`.
- `break` leaves it suspended. Leaving the `aclosing` block awaits `aclose()`, so the `finally` runs at that point.
- `connection` uses `@asynccontextmanager` instead of a class with `__aenter__`/`__aexit__`.
- Expected output order: `open`, `numbers: cleanup ran`, `close`, `done conn`.

### Example 8: blocking and CPU-bound work, off the loop

```python
import concurrent.futures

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

- `time.sleep` is safe here because it runs in a worker thread, not on the loop.
- `loop.run_in_executor(None, f)` uses the default `ThreadPoolExecutor`.
- The process pool gets the CPU-bound function. The `__main__` guard is required.
- Expected: `['io done', 'io done']` after about 1 s.

### Example 9: a thread submits work to the loop

```python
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

- The loop must stay free so it can run `coro_func`. Replacing `to_thread(t.join)` with a blocking `t.join()` blocks the loop; expect the thread's `result(timeout=5)` to fail after 5 s (team inference, not run), and record what you see.
- Expected: `from thread: 42` after about 1 s.

### Example 10: a Condition

```python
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

- `async with cond:` takes the lock. `wait()`, `notify()` and `notify_all()` raise `RuntimeError` without it.
- `wait_for(predicate)` covers the documented spurious return: it keeps checking the state.
- Expected: both consumers print `saw ready` after about 0.1 s. Remove `async with cond:` around `notify_all()` and expect a `RuntimeError`; record the message.

### Example 11: context variables

```python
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

Expected: `r1 handled` and `r2 handled`, each with its own id (in either order). `log` reads the id without being passed it, because each task runs in its own copy of the context.

---

## In real agent code (team advice)

The skeleton stays the same in production: `slow_call` becomes a real network call (topic 1.5), and a few things are added around it.

- **Cap in-flight calls** with a `Semaphore`, and **cap the start rate** with a limiter if the API has a per-second limit.
- **Give every call its own deadline**, and wrap the whole job in an overall one. Nested timeouts are allowed.
- **Return a clear error record** from each failed call instead of failing silently, so one bad service does not hide the others.
- **Use a bounded queue and a fixed number of workers** when the work list is long.
- **Keep blocking code off the loop**: `to_thread` for blocking IO, a process pool for CPU-bound work.
- **Use `aclosing()`** around any async generator (such as a streamed model response, topic 2.5) that may be abandoned early.
- **Re-raise `CancelledError`**, and do not use `uncancel()` in your own code.
- **Carry a request id in a `ContextVar`** so every log line can say which request it belongs to.
- **Turn on debug mode while developing** to find blocking code and never-awaited coroutines.
- **Test with pytest-asyncio**, using small delays.

Stay on standard-library asyncio for this course. AnyIO is optional enrichment (below).

---

## Limits and alternatives

**Limits**

- **Async does not make calculation faster.** It helps when the time is spent waiting. A 1-second CPU-intensive calculation delays every other task and IO operation by 1 second. ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html))
- **`to_thread` is not a fix for CPU-bound work.** Because of the GIL it generally does not help there. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html))
- **One loop per thread at a time.** `asyncio.run` cannot be called while another loop is running in the same thread. ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html))
- **A timeout is not always exact.** `wait_for` waits for the cancellation to finish, so the total wait may exceed the timeout.
- **Version floor.** `TaskGroup` and `except*` need Python 3.11. `asyncio.Timeout` and `timeout_at()` are marked as added in 3.11, and `timeout()` is documented with them. `to_thread` needs 3.9.
- **Version gates.** `Task.cancelling()`/`uncancel()`, `asyncio.Runner` and `asyncio.Barrier`: 3.11. `contextlib.aclosing` and the async-context-manager decorators: 3.10. `Queue.shutdown()`, `QueueShutDown`, `as_completed` with `async for`, and callable `subgroup` conditions: 3.13. `TaskGroup.cancel()`: 3.15 only. Check your own version before using the 3.13+ items. ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html), [asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html), [exceptions](https://docs.python.org/3/library/exceptions.html))

**When not to use async code**

- The work is CPU-bound. Async will not speed it up, and it will hold up everything else.
- There is only one slow call, or the calls must happen one after another anyway. There is nothing to overlap, and async adds new failure modes for no gain.

**Alternatives**

| Tool | What it does | Trade-off | Maturity |
|---|---|---|---|
| `TaskGroup` + `asyncio.timeout` | First failure cancels the rest; errors arrive as an ExceptionGroup. | You lose the other tasks' work on a failure. You must use `except*`. | Established (3.11+) |
| `gather(return_exceptions=True)` | Failures come back in the result list, in input order. | You must inspect every result. Nothing is cancelled for you. | Established |
| `gather()` default | First exception goes to the awaiter. | The others are **not** cancelled and keep running. Easy to leak work. | Established |
| `wait_for(aw, timeout)` | Timeout for one awaitable; cancels it on timeout. | Total wait may exceed the timeout. | Established |
| `wait()` | `(done, pending)` sets; `FIRST_COMPLETED`, `FIRST_EXCEPTION`. | No `TimeoutError`; you cancel `pending` yourself. | Established |
| `as_completed` | Yields results as each finishes. | On timeout raises `TimeoutError` but does not cancel the rest. | Established; async-iterator form Emerging (3.13+) |
| `Queue` worker pool | Fixed workers; bounded queue gives back-pressure. | Pair every `get()` with `task_done()` or `join()` hangs. | Established; `shutdown()` Emerging (3.13+) |
| `Semaphore` | Caps calls in flight. | Does not cap calls per second. | Established |
| `aiolimiter.AsyncLimiter` | Leaky-bucket rate limit. | Third-party; Python 3.10+. | Established as a project; optional |
| `run_in_executor` + `ProcessPoolExecutor` | CPU-bound work in other processes. | Needs the `__main__` guard; cannot schedule coroutines from another process. | Established |
| `TaskGroup.cancel()` | Early non-exceptional exit of a group. | Python 3.15 only. | Emerging; do not use on 3.11 to 3.14 |
| `to_thread` | Runs a blocking IO function in a thread. | Not for CPU-bound work. | Established (3.9+) |
| AnyIO | Structured concurrency on top of asyncio or Trio. | Third-party. Cancellation is level-based, unlike asyncio's one-shot `CancelledError`. | Established as a project; optional |

Sources: [asyncio-task](https://docs.python.org/3/library/asyncio-task.html), [asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html), [asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html), [asyncio-eventloop](https://docs.python.org/3/library/asyncio-eventloop.html), [aiolimiter docs](https://aiolimiter.readthedocs.io/en/latest/)

**AnyIO in a little more detail.** AnyIO is "an asynchronous networking and concurrency library that works on top of either asyncio or Trio", with "Trio-like structured concurrency (SC) on top of asyncio" and task groups. Cancellation uses **cancel scopes**: context managers that can be nested; a task group has `tg.cancel_scope`. `anyio.move_on_after()` exits the block silently on timeout. `anyio.fail_after()` raises `TimeoutError`. `CancelScope(shield=True)` shields. The key difference: AnyIO cancellation is level-based. A task in a cancelled scope "will get hit with a cancellation exception any time it hits a yield point", while asyncio's `CancelledError` is delivered once. The AnyIO page warns this can trouble asyncio code that expects a single cancel (for example `asyncio.Condition` can busy-wait). ([AnyIO index](https://anyio.readthedocs.io/en/stable/index.html), [AnyIO cancellation](https://anyio.readthedocs.io/en/stable/cancellation.html))

---

## Common mistakes

Numbers are kept the same as in earlier versions of this lesson, so the lab and quiz still point at the right rows.

| # | Symptom | Cause | Fix |
|---|---|---|---|
| 1 | Work never happens; `RuntimeWarning: coroutine '...' was never awaited` | Called a coroutine function without `await` | `await` it, or `asyncio.create_task()` ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html)) |
| 2 | Timeout fires but your handler never runs | `except TimeoutError` is inside the `async with asyncio.timeout(...)` | Put the `try`/`except` around the `async with` ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) |
| 3 | Crash with an `ExceptionGroup` traceback though you "caught" the error | `except ValueError` around a TaskGroup; what arrives is a group | Use `except* ValueError` ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html), [errors tutorial](https://docs.python.org/3/tutorial/errors.html)) |
| 4 | Three 1-second calls take 3 s; debug mode logs callbacks over 100 ms | Blocking call such as `time.sleep` inside a coroutine | `await asyncio.sleep`, or `await asyncio.to_thread(...)` for blocking IO ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html)) |
| 5 | A background task sometimes never finishes, no error | `create_task` result not saved; the loop keeps weak references | Save the task, or use a TaskGroup ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) |
| 6 | Log line `Task exception was never retrieved`; program carries on | A failed task was never awaited | Await every task, or use a TaskGroup ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html)) |
| 7 | After an exception the other calls still run and have effects | Plain `gather` does not cancel the others | Use a TaskGroup if you want the rest cancelled ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) |
| 8 | One failing call wipes out results of calls that would have worked | TaskGroup used where partial results were wanted | Catch errors inside each call and return an error record, or `gather(return_exceptions=True)` |
| 9 | Results matched to the wrong inputs | Assumed `gather` returns completion order | Results are in input order; match by position |
| 10 | Error about an event loop that is already running | `asyncio.run` called inside a coroutine | Call it once at the top; use `await` inside ([asyncio-runner](https://docs.python.org/3/library/asyncio-runner.html)) |
| 11 | Old code names `asyncio.TimeoutError` | Habit from old tutorials | Catch the built-in `TimeoutError`; since 3.11 `wait_for` raises it |
| 12 | Timeout never fires; TaskGroup does not stop; program will not shut down | `CancelledError` caught and not re-raised | `try/finally` for cleanup; re-raise after cleanup. `except Exception` does not catch it (it is a `BaseException`) ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) |
| 13 | `await queue.join()` never returns after one item raised | `task_done()` skipped for the failed item | `task_done()` in `finally`. Calling it too often raises `ValueError` ([asyncio-queue](https://docs.python.org/3/library/asyncio-queue.html)) |
| 14 | Program does not finish after `join()` returns | Workers still wait in `await queue.get()` | Cancel each worker, then `await asyncio.gather(*tasks, return_exceptions=True)` |
| 15 | After a timeout, work you thought stopped still runs and costs money | `wait()` and `as_completed()` timeouts do not cancel | Cancel `pending` yourself, or use `wait_for()` / `asyncio.timeout()` ([asyncio-task](https://docs.python.org/3/library/asyncio-task.html)) |
| 16 | Generator cleanup runs late or in a strange context | `break` out of an async generator without closing it | `async with aclosing(gen()) as values:` ([expressions](https://docs.python.org/3/reference/expressions.html), [contextlib](https://docs.python.org/3/library/contextlib.html)) |
| 17 | Rate-limit errors although at most N calls were in flight | Semaphore limits concurrency, not start rate | Add a rate limiter such as `aiolimiter.AsyncLimiter` ([asyncio-sync](https://docs.python.org/3/library/asyncio-sync.html)) |
| 18 | Odd failures; in debug mode an exception from a wrong-thread call | Touching asyncio objects from another thread | `run_coroutine_threadsafe` or `loop.call_soon_threadsafe(...)` ([asyncio-dev](https://docs.python.org/3/library/asyncio-dev.html)) |
| 19 | A counter or list has the wrong value, only under concurrency | Read-modify-write spanning an `await` | Guard with `asyncio.Lock` (`async with lock:`), or keep the sequence free of `await` |
| 20 | Context values not found, or variables pile up | `ContextVar` created inside a function | Create it at module top level ([contextvars](https://docs.python.org/3/library/contextvars.html)) |
| 21 | Error on `Queue.shutdown`, `async for` over `as_completed`, or `TaskGroup.cancel()` | Using 3.13 or 3.15 APIs on 3.11 or 3.12 | Check `python --version` against the version gates above. Record the error you see |

---

## Check yourself

Answer each in your own words, in writing, without looking at the lesson. Vague answers will be challenged. A good answer names the rule, not just the outcome.

1. Three calls each take 1 second. Explain why the TaskGroup version should finish in about 1 second and not 3. Use the "one cook" idea or your own picture. Then say what one line, written inside `slow_call`, would push it back to 3 seconds, and why.
2. In a TaskGroup of three tasks, the second one raises `ValueError` after half a second. Describe everything that happens next, in order, until your code prints a message. Say why `except ValueError` would not catch it and what you write instead. (The failure path under "Putting it together", after idea 6, is the model answer's outline; try without it first.)
3. You must call ten services and show the user whatever answers arrive within 2 seconds. Would you use a TaskGroup or `gather(return_exceptions=True)`? Defend the choice, and say exactly where `except TimeoutError` goes relative to `async with asyncio.timeout(...)`.
4. A coroutine catches `asyncio.CancelledError`, prints a message and returns normally. Explain what can go wrong for a TaskGroup or `asyncio.timeout()` around it, and write the corrected shape from memory. Why does `except Exception` not help?
5. A worker pool with three workers hangs after one item raises. Explain why `join()` never returns and how you fix it. Then say what you do after `join()` returns, and why.
6. An API allows 10 requests per second. A `Semaphore(10)` still triggers rate-limit errors. Explain the difference between a concurrency cap and a rate limit, and say what you add.
7. You loop over a stream with `async for` and `break` early. Explain what can go wrong with cleanup and which tool prevents it.
8. A TaskGroup raises an `ExceptionGroup` holding a `ValueError` and a `KeyError`. Show two ways to handle only the `ValueError` and keep the `KeyError` propagating.

---

## Where the lab, quiz and solution point

The lab, quiz, exercise, solution and debug files were written for an earlier layout of this lesson. They name its samples (A to I), numbered sections (3.1 to 3.19, 5, 6, 7, 8, 9) and one bullet list. Use this table to find each in the layout above. The mistake numbers (1 to 21) and the Check-yourself question numbers (1 to 8) are unchanged.

| Old reference | New location in this lesson |
|---|---|
| Lesson header (quiz answer 4) | "In one minute" (needs, Python version, cost) |
| Sample A | Example 1, and idea 4 |
| Sample B (broken form, then fixed) | Example 2, and ideas 5 and 6 |
| Sample C | Example 4, and idea 7 |
| Sample D | Example 5, and idea 14 |
| Sample E | Example 3, and idea 6 ("A timeout together with a TaskGroup") |
| Sample F | Example 6, and idea 12 |
| Sample G | Example 7, and idea 13 |
| Sample H | Example 8, and idea 18 |
| Sample I | Example 9, and idea 18 |
| Section 3.1 | "The pain" in The mental model |
| Section 3.2 | Idea 1 |
| Section 3.3 and 3.4 | Idea 2 |
| Section 3.5 | Idea 3 |
| Section 3.6 | Idea 4 (and the failure rule in idea 5; failure and timeout walk-throughs are under "Putting it together", after idea 6) |
| Section 3.7 | Idea 5 |
| Section 3.8 | Idea 6 |
| Section 3.9 | Idea 7 |
| Section 3.10 | Idea 8 |
| Section 3.11 | Idea 10 |
| Section 3.12 | Idea 11 |
| Section 3.13 | Idea 14 |
| Section 3.14 | Idea 12 |
| Section 3.15 | Idea 13 |
| Section 3.16 | Idea 18 |
| Section 3.17 | Idea 17 |
| Section 3.18 | Idea 15 (Condition example: Example 10) |
| Section 3.19 | Idea 16 |
| Section 5 (Sample C, "What these prototypes do not do") | Example 4 and the list headed "What these prototypes do not do" just under it |
| Section 6 (semaphore, rate limit, debug mode, context, testing) | Ideas 9, 16, 17, 18 (debug mode) and 19, and "In real agent code" |
| Section 7 (choosing TaskGroup or gather, alternatives) | Idea 7 ("Choosing between the two") and "Limits and alternatives" |
| Section 8 (Common mistakes) | "Common mistakes" (same numbers) |
| Section 9 (Explain it back) | "Check yourself" (same numbers) |
| The semaphore snippet in lab step 11 and step 24 | Idea 9 and idea 16 |
| The question left open after Sample B (lab step 6) | Example 2, last bullet, and Example 3 |
| Step-by-step happy path (original section 4) | Idea 4, under "Step by step: the happy path" |
| Step-by-step failure and timeout paths (original section 4) | "Putting it together: the failure path and the timeout path", right after idea 6 |

---

## Sources and what could not be verified

### How to read the claims in this lesson

- **Docs' own wording** appears in quotation marks with a link. Everything with a link after it comes from the page named.
- **Plain-English definitions** of "coroutine", "event loop", "await", "thread", "weak reference", "context manager", "back-pressure", "future", "OS thread", "thread pool", "process pool" and "GIL" are the content team's summaries, not quotes from the docs. The brief only says the GIL is why `to_thread` generally does not help CPU-bound work. The "kitchen" analogy is a teaching aid, not a statement from the docs.
- **Team inferences from documented behaviour** (not stated by the docs): that `except ValueError` around a TaskGroup does not match (a consequence of the group being raised); that TaskGroup suits "all-or-nothing" and `gather(return_exceptions=True)` suits "collect what you can"; that a read-modify-write is safe only with no `await` between read and write (inferred from "no other Tasks can run in the same thread" until an `await`); that a semaphore does not enforce a per-second rate (the semaphore page is silent on rates).
- **Team advice, not from the docs:** return a clear error record from a failed call; put `task_done()` in `finally`; use a bounded queue for back-pressure; wrap abandonable async generators in `aclosing()`; do not use `uncancel()`; stay on standard-library asyncio; use a semaphore for rate-limited APIs together with a limiter; the nesting order of semaphore and limiter.
- **Code.** The team did not run any code here. Samples are adapted from official examples (TaskGroup, timeout, `except*`, `Task.cancel`, queue worker pool, `run_in_executor`, `aclosing`, `asynccontextmanager`, `run_coroutine_threadsafe`, contextvars) or composed from documented behaviour (the failure-in-a-group, `safe_call`, timeout-inside-TaskGroup, `Condition`, bounded worker pool with `finally`, `aiolimiter` and bridge examples). The official placeholders (`some_coro`, `long_running_task`, `my_generator`) were replaced with our own definitions. Example 8 replaces the official `/dev/urandom` read (Unix and macOS only) with `time.sleep` and drops the `InterpreterPoolExecutor` option. Example 9 adds `to_thread(t.join)` and the `threading` set-up to the docs fragment.
- **Expected outputs** are expectations from documented behaviour, not measured results. Timings are approximate.
- **Observed in a separate check run (Python 3.12.13, 2026-11-27, recorded in `code-check.md`), not official wording.** What was run: the three-call TaskGroup program (Example 1), the broken and fixed forms of Example 2, and Example 4, and they matched what the text promised. Lab programs for the semaphore, blocking code, `to_thread`, timeout placement and the lab tests were also run and matched. What was not run: the `aiolimiter` code (idea 16), the `as_completed` async-for fragment (idea 11), and any fragments. For the other deepening samples (Examples 3 and 5 to 11, the race counter) `code-check.md` gives results by block number only, and those blocks could not be matched to lesson samples, so treat them as not run. Two lab programs differed from the lab text: the order of the cleanup lines for `a` and `c` can swap, and an `as_completed` timestamp line was printed before the wait. The traceback line `ExceptionGroup: unhandled errors in a TaskGroup (1 sub-exception)` and the "(N sub-exceptions)" wording are not in the docs. The case of a timeout firing while a TaskGroup is still waiting (Example 2, limit 0.2) printed the "timed out" line at about 0.2 s; the docs do not describe this case. Pytest reported an unmarked async test in strict mode as FAILED (`async def functions are not natively supported`), not skipped; the pytest-asyncio pages were not read for this case.

### Not verified. Check in the lab before relying on it

- The exact `RuntimeError` text when `asyncio.run()` is called inside a running loop; any official guidance for notebooks (Jupyter) or `nest_asyncio`.
- The exact message from the debug-mode wrong-thread check.
- Pickling rules for process pools (the lesson does not teach them).
- An official token-bucket description, and whether it differs from `aiolimiter`'s leaky bucket. Do not treat them as identical.
- Trio's own docs; any official docs example of `asyncio.timeout` inside a `TaskGroup`; PEP 525 and PEP 654 were not opened.
- Which Python release to install today. The docs pages showed "Python 3.15.2" in their titles, and some APIs on those pages are 3.15 only (`TaskGroup.cancel()`), so this lesson does not teach them. The minimum is 3.11.
- Whether `asyncio.TimeoutError` is still an alias of the built-in `TimeoutError` (only the 3.11 change note on `wait_for` was seen).
- The pytest-asyncio version comes from PyPI only; the docs site did not state one. PyPI showed 1.5.0 on 2026-11-25 for pytest-asyncio and 1.3.0 on 2026-11-27 for `aiolimiter`.
- The docs pages were read through a tool that returns a processed summary, so quoted sentences are as that tool returned them.
- No `lesson.md` existed for topic 1.1 when this was written, so names and examples were not aligned with it.
- The order in which a failing group cancels its children is not stated in the docs pages used here. A check run saw the order of the cleanup lines for the sibling tasks vary, so do not depend on it.

### Source list

| Title | URL | Covers | Rating |
|---|---|---|---|
| Coroutines and Tasks (asyncio docs) | https://docs.python.org/3/library/asyncio-task.html | create_task, TaskGroup, gather, timeout, wait_for, to_thread, cancel, wait, as_completed | Essential |
| Developing with asyncio | https://docs.python.org/3/library/asyncio-dev.html | debug mode, blocking code, never-awaited coroutine, unretrieved exceptions, threads | Essential |
| Errors and Exceptions (ExceptionGroup, except*) | https://docs.python.org/3/tutorial/errors.html | Raising and catching exception groups | Essential |
| Compound statements (language reference) | https://docs.python.org/3/reference/compound_stmts.html | No mixing except and except*; async for / async with rules | Essential |
| Queues (asyncio) | https://docs.python.org/3/library/asyncio-queue.html | Queue, task_done/join, shutdown, worker pool | Essential |
| Built-in exceptions: exception groups | https://docs.python.org/3/library/exceptions.html | .exceptions, subgroup, split, derive | Essential |
| contextlib | https://docs.python.org/3/library/contextlib.html | asynccontextmanager, aclosing, AsyncExitStack | Essential |
| Data model | https://docs.python.org/3/reference/datamodel.html | `__aiter__`/`__anext__`, `__aenter__`/`__aexit__` | Essential |
| Expressions (async generators) | https://docs.python.org/3/reference/expressions.html | async generators, `aclose()` | Essential |
| Event loop: run_in_executor | https://docs.python.org/3/library/asyncio-eventloop.html | thread and process pools | Essential |
| Synchronization primitives | https://docs.python.org/3/library/asyncio-sync.html | Semaphore, Lock, Event, Condition, Barrier | Optional |
| Runners (asyncio.run) | https://docs.python.org/3/library/asyncio-runner.html | Entry point, Runner, restriction | Optional |
| contextvars | https://docs.python.org/3/library/contextvars.html | ContextVar, tokens | Optional |
| pytest-asyncio docs | https://pytest-asyncio.readthedocs.io/en/stable/ | Testing coroutines; markers | Optional |
| pytest-asyncio concepts | https://pytest-asyncio.readthedocs.io/en/stable/concepts.html | strict and auto modes | Optional |
| pytest-asyncio on PyPI | https://pypi.org/project/pytest-asyncio/ | version, Python floor | Optional |
| aiolimiter docs | https://aiolimiter.readthedocs.io/en/latest/ | leaky-bucket rate limiter | Optional |
| aiolimiter on PyPI | https://pypi.org/project/aiolimiter/ | version, Python floor | Optional |
| AnyIO index | https://anyio.readthedocs.io/en/stable/index.html | structured concurrency library | Optional |
| AnyIO cancellation | https://anyio.readthedocs.io/en/stable/cancellation.html | cancel scopes, level vs edge cancellation | Optional |
