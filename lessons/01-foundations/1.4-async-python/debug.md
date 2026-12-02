Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_report.py`, `repro.py` and the outputs stated for them.

# 1.4 Debug task — the nightly report builder

A colleague wrote this program and says it is finished. On a normal night it builds the report correctly. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8. (Part 2, added 2026-11, further down, is a second small program with 1 more planted fault, so there are 4 in all.)

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. Everything is fake and in memory. No network, no API key, no environment variables.

**Before you start.** Work in the lab's `work/` folder with its virtual environment active. You need Python 3.11 or newer.

All data is synthetic.

---

## The code

Save this as `buggy_report.py`.

```python
"""Nightly report builder. Learning prototype. All data is synthetic."""
import asyncio

SOURCES = {"sales": 0.3, "stock": 0.4, "returns": 0.2}   # seconds each fake source takes
BROKEN = set()   # names of sources that are down
AUDIT = []       # audit lines end up here


async def load_section(name):
    await asyncio.sleep(SOURCES[name])            # stand-in for a real slow call
    if name in BROKEN:
        raise ValueError(f"{name} source is down")
    return f"{name}: 100 rows"


async def write_audit(line):
    await asyncio.sleep(0.05)                     # stand-in for a slow write
    AUDIT.append(line)


async def load_all(limit):
    """Load every section at the same time, or give up after `limit` seconds."""
    async with asyncio.timeout(limit):
        try:
            async with asyncio.TaskGroup() as tg:
                tasks = [tg.create_task(load_section(name)) for name in SOURCES]
            return [task.result() for task in tasks]
        except TimeoutError:
            print("Loading timed out, returning no sections.")
            return []


async def build_report(limit):
    report = {"ok": False, "sections": [], "note": ""}
    try:
        report["sections"] = await load_all(limit)
        report["ok"] = len(report["sections"]) == len(SOURCES)
        report["note"] = "complete" if report["ok"] else "timed out"
    except ValueError as exc:
        report["note"] = f"a source failed: {exc}"
    write_audit(f"ok={report['ok']} note={report['note']}")
    return report


if __name__ == "__main__":
    print(asyncio.run(build_report(2)))
```

What the author meant it to do:

- Load three report sections at the same time.
- Give up after `limit` seconds and return a report that says it timed out.
- If a source is down, return a report that says which failure happened.
- In every case, write one line to the audit log and return the report. It should never crash.

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "The report is fine every night, but the audit log has been empty since the day this went live. The compliance team noticed. There is some kind of warning in the job output that nobody has read."

**Symptom 2.** "Last Tuesday the returns system was down. The job did not produce a report that said so. It crashed with a long traceback, even though the code clearly has a handler for the error the source raises."

**Symptom 3.** "The stock system hung one night. The job did give up after the time limit, which is good. But it crashed with a traceback instead of returning the 'timed out' report, and the message `Loading timed out, returning no sections.` was never printed. The handler is right there in the code."

---

## Reproduce the symptoms

Save this as `repro.py` in the same folder. The number you type after the file name picks the scenario.

```python
"""Reproduces the three symptoms. No network, no cost."""
import asyncio
import sys
import time

import buggy_report

scenario = sys.argv[1] if len(sys.argv) > 1 else ""
limit = 2

if scenario == "1":
    pass                                   # a normal night
elif scenario == "2":
    buggy_report.BROKEN.add("returns")     # the returns source is down
elif scenario == "3":
    buggy_report.SOURCES["stock"] = 5.0    # the stock source hangs
    limit = 1
else:
    raise SystemExit("Usage: python repro.py 1|2|3")

start = time.perf_counter()
report = asyncio.run(buggy_report.build_report(limit))
print("report:", report)
print("audit:", buggy_report.AUDIT)
print(f"elapsed: {time.perf_counter() - start:.1f}s")
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
```

**With the code as given, you should see:**

| Scenario | What happens |
|---|---|
| 1 | A report with `'ok': True` and three sections. Then `audit: []`. A `RuntimeWarning` line also appears somewhere in the output. |
| 2 | A crash. The traceback is expected to contain the word `ExceptionGroup` and a line like `(1 sub-exception)` (the exact wording is not verified, so record what you actually see), and below it `ValueError: returns source is down`. No `report:` line. |
| 3 | A crash after about 1 second. The last line of the traceback is `TimeoutError`. No `Loading timed out` message and no `report:` line. |

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_report.py`. Change as little as you can. Do not change `load_section`, `write_audit`, `SOURCES`, `BROKEN` or `AUDIT`, and do not change `repro.py`.
3. Prove each fix by running the three scenarios again.

**When all three are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | `'ok': True`, three sections, `'note': 'complete'`. The audit list holds one line, `ok=True note=complete`. No warning. Elapsed about `0.5s`. |
| 2 | No traceback. `'ok': False`, `'sections': []`, and a note that starts with `a source failed:` and mentions `returns source is down`. The audit list holds one line. Elapsed about `0.3s`. |
| 3 | No traceback. The line `Loading timed out, returning no sections.` is printed. `'ok': False`, `'note': 'timed out'`. The audit list holds one line. Elapsed about `1.1s`. |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. One more question to answer in writing: in scenario 2 after your fix, the run takes about 0.3 seconds although `stock` needs 0.4. Why?

Then do Part 2 below, and compare all your work with `solution.md`.

---

# Part 2 — the batch loader (added 2026-11, deepening)

Another colleague wrote a small batch loader with a pool of workers. It has **1 planted fault**, a common mistake from `lesson.md` section 8 (mistakes 12 to 21 are the 2026-11 additions). Symptoms only; the answer is in `solution.md`.

**Time:** about 20 minutes. **Cost:** none. Synthetic data, no network, no keys.

## The code

Save as `buggy_pool.py`.

```python
"""Batch loader with a worker pool. Learning prototype. All data is synthetic."""
import asyncio

BAD = set()      # item numbers whose data is corrupt
DONE = []        # one entry per item that was handled


async def load_item(n):
    await asyncio.sleep(0.05)                     # stand-in for a slow load
    if n in BAD:
        raise ValueError(f"item {n} is corrupt")
    return n * 10


async def worker(queue):
    while True:
        n = await queue.get()
        try:
            DONE.append(await load_item(n))
            queue.task_done()
        except ValueError as exc:
            DONE.append(f"skipped: {exc}")


async def run_batch(items, workers=2):
    queue = asyncio.Queue(maxsize=4)
    tasks = [asyncio.create_task(worker(queue)) for _ in range(workers)]
    for n in items:
        await queue.put(n)
    await queue.join()
    for task in tasks:
        task.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    return sorted(DONE, key=str)
```

What the author meant: load every item with a pool of workers, skip a corrupt item with a note, and always return the sorted list when all items are handled.

## The symptom

**Symptom 4.** "On most nights the batch job finishes in a fraction of a second. On the night when one item in the file was corrupt, the job never finished. Nobody saw an error. It just sat there until someone killed it."

## Reproduce it

Save as `repro_pool.py`. It adds a 3-second limit so that your terminal does not hang for ever.

```python
"""Reproduces symptom 4. No network, no cost."""
import asyncio
import sys
import time

import buggy_pool

scenario = sys.argv[1] if len(sys.argv) > 1 else ""
if scenario == "1":
    pass                                   # a normal night
elif scenario == "2":
    buggy_pool.BAD.add(3)                  # item 3 is corrupt
else:
    raise SystemExit("Usage: python repro_pool.py 1|2")


async def main():
    start = time.perf_counter()
    try:
        async with asyncio.timeout(3):
            result = await buggy_pool.run_batch([1, 2, 3, 4, 5, 6])
        print("result:", result)
    except TimeoutError:
        print("gave up waiting after 3s; DONE so far:", buggy_pool.DONE)
    print(f"elapsed: {time.perf_counter() - start:.1f}s")


asyncio.run(main())
```

**With the code as given, you should see:**

| Scenario | What happens |
|---|---|
| 1 | `result: [10, 20, 30, 40, 50, 60]` and an `elapsed` of about `0.2s` (three rounds of 0.05s, so `0.1s` or `0.2s` is possible). |
| 2 | After 3 seconds: `gave up waiting after 3s; DONE so far: [...]`. The list holds five numbers and one `skipped: item 3 is corrupt` entry. `elapsed: 3.0s`. |

## Your task (Part 2)

1. Write one sentence naming the cause and the line responsible, before you change code.
2. Fix it with the smallest change. Do not change `load_item`, `run_batch`, `BAD`, `DONE` or `repro_pool.py`.
3. Prove it: scenario 2 should now print `result: [10, 20, 40, 50, 60, 'skipped: item 3 is corrupt']` and `elapsed` of about `0.2s` (0.1s is possible); scenario 1 must be unchanged.
4. Write down which numbered common mistake from `lesson.md` section 8 it matches.
5. In writing: after your fix, a different exception type (say a `KeyError` from `load_item`) is still not handled by the worker. What happens to that worker, what happens to the job if several items do this, and what would you do about it?
