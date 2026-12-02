Not run by the content team: fake_runner.py, check_offline.py and real_run.py were checked by reading only. If a check seems wrong, say so rather than bending your code to it, and check the official docs in resources.md.

# 6.4 Exercise — a bug-report pipeline, built from a blank file

**Time:** about 2 hours.

**Code quality:** learning prototype.

**Cost:** none for the required part. Every check runs offline against a fake runner, so you need no API key and make no model calls. An optional last step makes a few real calls; its cost is stated there.

All data is synthetic.

---

## The task

Build `bug_pipeline.py` from a blank file. It takes one bug report (a string) and produces a short structured write-up. It is a fixed workflow that uses three of the patterns from the lesson together, and it comes with a small measuring function for the comparison skill.

This is a different task from the lab. The lab compared a chain with an agent on support tickets. Here you build the routing, parallel and checker patterns into one pipeline and measure it.

### The shape of the pipeline

```text
report -> [classify severity] -> (gate) -> route by severity
              |                                  |
              |        +-> [extract component] --+
              |        |                         +-> (code combines)
              |        +-> [extract steps]    ---+        |
              |   (the two run at the same time)          v
              +-----------------------------> [writer] <-> [checker]  (capped rounds)
                                                  |
                                                  v
                                   dict with component, steps, summary, cost
```

1. **Classify** the report's severity as `"low"` or `"high"`, as structured output.
2. **Gate** the result with plain code before anything else runs.
3. **Extract two things in parallel:** the component the bug is about, and the steps to reproduce it. They do not depend on each other.
4. **Route:** the severity picks which prompt the writer gets.
5. **Write and check:** the writer produces a summary. A checker applies written rules. If it fails, the writer tries again with the checker's feedback, up to a fixed number of rounds.
6. **Return** one dictionary, with the total cost of every call.

### The runner you are given

Your pipeline does not import the SDK. It receives a `runner`: an async function `await runner(prompt, **options)` that returns an object with the same fields as a `ResultMessage` (`subtype`, `is_error`, `result`, `structured_output`, `total_cost_usd`), or `None` if the call failed. In the lab, your `run_step` from `triage_lib.py` is exactly such a function. In the checks below, a fake runner stands in for it.

---

## Requirements

Put all of this in `bug_pipeline.py`.

**Names the checks look for**

- `ROUTES`: a dictionary with the keys `"low"` and `"high"`. Each value is the opening text of the writer's prompt for that severity. The two values must differ.
- `RULES`: a string with the checker's rules (for example, a length limit and one thing the summary must not contain).
- `MAX_ROUNDS`: an integer from 2 to 5.
- `async def run_pipeline(report, runner)`: returns a dictionary.
- `async def measure(make_run, cases, runs)`: described below.

**`run_pipeline` returns a dictionary with these keys**

| Key | Meaning |
|---|---|
| `ok` | `True` only if the whole pipeline finished and the checker passed a summary |
| `error` | `None` on success, otherwise a short sentence saying what stopped the run |
| `cost` | total of `total_cost_usd` over every call made, as a number |
| `calls` | how many times the runner was called |
| `severity`, `component`, `steps`, `summary` | the results, present when they were produced |

**Behaviour**

1. **Structured classify step.** Send the report and ask for `{"severity": "low" | "high"}` with `output_format` (use a Pydantic model and `model_json_schema()`, as in the lesson). Add the report text to the prompt: each call is a new session with no memory.
2. **Gate.** Stop the pipeline, with `ok` false and a clear `error`, when the classify result is `None`, `is_error` is true, or `structured_output` is absent, even if `subtype` is `"success"`. Also stop when the data fails Pydantic validation. Nothing after the gate may run in these cases. The cost of the failed call still counts.
3. **Parallel extraction.** Run the two extraction calls with `asyncio.gather`. The component prompt must contain the capital-letter word `COMPONENT` and the steps prompt the word `STEPS`. Each prompt must also contain the report text. If either call fails (`None`, `is_error`, or `subtype` not `"success"`), stop with `ok` false. No writer call may be made.
4. **Routing.** The writer's prompt must contain `ROUTES[severity]`, the report text, and a line `Feedback to fix: ...`. The text `SUMMARY` (capitals) must appear in the writer's prompt, and the words `COMPONENT`, `STEPS` and `SUMMARY` must not appear in any other prompt. (The fake runner uses these markers to tell the calls apart. Put `SUMMARY` inside your `ROUTES` texts.)
5. **Checker.** After each draft, call the checker with `output_format` for a `Verdict` model (`passed: bool`, `feedback: str`). The checker prompt must contain `RULES` and the draft text. Gate and validate the verdict the same way as in step 2. A bad verdict stops the pipeline.
6. **Capped loop.** Loop with `for ... in range(MAX_ROUNDS)`. On a failed verdict, put the checker's `feedback` into the next writer prompt. When the rounds run out, return `ok` false with an `error`, and no `summary`. Do not return the last draft as if it had passed.
7. **Cost and call count.** Add up `total_cost_usd` from every result, including error results and failed gates. In Python the field can be `None`, so treat `None` as 0. A `None` result counts as 0.
8. **Limits on every call.** Pass `max_turns` and `max_budget_usd` as options on every runner call.
9. **`measure(make_run, cases, runs)`** is the comparison skill in one function.
   - `make_run` is an async function: `await make_run(case)` returns `(answer, cost)`, where `answer` is a dictionary or `None`.
   - `cases` is a list of `(case, expected_severity)` pairs. Run each case `runs` times, one after another.
   - A run passes only if `answer` is not `None` and `answer["severity"] == expected_severity`.
   - Return a dictionary with `passed`, `total`, `cost` (sum over all runs, including runs whose answer was `None`) and `seconds` (wall-clock time around everything, measured with `time.perf_counter()`).

**Constraints**

- Python 3.10 or later, with `pydantic`. Do not import `claude_agent_sdk` in `bug_pipeline.py`.
- No hard-coded keys, and no key in any file or print. The offline route needs none.
- No `while True` or `while not passed` loop.
- Do not call the model from inside a check. The checks are free by design.

---

## Check kit

Save the two files below next to `bug_pipeline.py`. Do not edit them. They are the same kind of check kit as in 2.2: they tell you what is broken, not how to fix it.

### `fake_runner.py`

```python
"""Offline kit for 6.4. No API calls, no cost."""
import asyncio
from types import SimpleNamespace


def ok(text=None, structured=None, cost=0.0):
    return SimpleNamespace(subtype="success", is_error=False, result=text,
                           structured_output=structured, total_cost_usd=cost)


def err(subtype, cost=0.0):
    return SimpleNamespace(subtype=subtype, is_error=True, result=None,
                           structured_output=None, total_cost_usd=cost)


def kind(prompt, options):
    """Tell the pipeline's calls apart. Schema first, then marker words."""
    props = ((options.get("output_format") or {}).get("schema") or {}).get("properties", {})
    if "severity" in props:
        return "classify"
    if "passed" in props:
        return "verdict"
    if "COMPONENT" in prompt:
        return "component"
    if "STEPS" in prompt:
        return "steps"
    if "SUMMARY" in prompt:
        return "summary"
    return "unknown"


class FakeRunner:
    def __init__(self, handler, delays=None):
        self.handler = handler
        self.delays = delays or {}
        self.calls = []  # (kind, prompt, options)

    async def __call__(self, prompt, **options):
        k = kind(prompt, options)
        self.calls.append((k, prompt, options))
        if self.delays.get(k):
            await asyncio.sleep(self.delays[k])
        return self.handler(k, prompt, options)

    def kinds(self):
        return [c[0] for c in self.calls]
```

### `check_offline.py`

```python
"""Offline checks for bug_pipeline.py. Run: python check_offline.py"""
import asyncio
import time

import bug_pipeline as bp
from fake_runner import FakeRunner, err, ok

REPORT = ("UNIQUE-REPORT-TEXT the checkout page freezes when I tap pay on my "
          "phone. It happens every time, for everyone on my team.")
COSTS = {"classify": 0.01, "component": 0.02, "steps": 0.03,
         "summary": 0.04, "verdict": 0.05}


def make_handler(severity="high", verdicts=((True, "fine"),), overrides=None):
    overrides = overrides or {}
    state = {"v": 0, "s": 0}

    def handler(k, prompt, options):
        if k in overrides:
            return overrides[k]
        cost = COSTS.get(k, 0)
        if k == "classify":
            return ok(structured={"severity": severity}, cost=cost)
        if k == "component":
            return ok(text="checkout page", cost=cost)
        if k == "steps":
            return ok(text="1. open checkout\n2. tap pay", cost=cost)
        if k == "summary":
            state["s"] += 1
            return ok(text=f"Draft {state['s']}.", cost=cost)
        if k == "verdict":
            i = min(state["v"], len(verdicts) - 1)
            state["v"] += 1
            passed, feedback = verdicts[i]
            return ok(structured={"passed": passed, "feedback": feedback}, cost=cost)
        raise AssertionError(f"a prompt was not recognised: {prompt[:70]!r}")
    return handler


async def go(handler, delays=None):
    runner = FakeRunner(handler, delays)
    result = await bp.run_pipeline(REPORT, runner)
    return result, runner


def near(a, b):
    return abs(a - b) < 1e-9


async def c01():
    r, run = await go(make_handler())
    assert r["ok"] is True, f"ok should be True, got {r.get('ok')} ({r.get('error')})"
    assert r["severity"] == "high" and r["component"] == "checkout page"
    assert r["steps"].startswith("1. open") and r["summary"] == "Draft 1."
    assert r["error"] is None
    assert run.kinds().count("summary") == 1, run.kinds()


async def c02():
    r, run = await go(make_handler())
    assert r["calls"] == 5 == len(run.calls), f"calls={r['calls']} real={len(run.calls)}"
    assert near(r["cost"], 0.15), f"cost={r['cost']} expected 0.15"


async def c03():
    assert bp.ROUTES["high"] != bp.ROUTES["low"], "the two routes must differ"
    for sev in ("high", "low"):
        _, run = await go(make_handler(severity=sev))
        writer = [c for c in run.calls if c[0] == "summary"][0][1]
        assert bp.ROUTES[sev] in writer, f"the {sev} writer prompt lacks ROUTES[{sev!r}]"


async def c04():
    _, run = await go(make_handler())
    for k in ("classify", "component", "steps", "summary"):
        p = [c for c in run.calls if c[0] == k][0][1]
        assert "UNIQUE-REPORT-TEXT" in p, f"the {k} prompt does not carry the report"


async def c05():
    _, run = await go(make_handler())
    v = [c for c in run.calls if c[0] == "verdict"][0][1]
    assert bp.RULES in v, "the checker prompt lacks RULES"
    assert "Draft 1." in v, "the checker prompt lacks the draft"


async def c06():
    _, run = await go(make_handler())
    for k, _, opts in run.calls:
        assert isinstance(opts.get("max_turns"), int), f"{k}: no max_turns"
        assert opts.get("max_budget_usd", 0) > 0, f"{k}: no max_budget_usd"


async def c07():
    h = make_handler(overrides={"classify": ok(structured=None, cost=0.01)})
    r, run = await go(h)
    assert r["ok"] is False and r["error"], "gate must stop on a missing structured_output"
    assert run.kinds() == ["classify"], f"later steps ran: {run.kinds()}"
    assert near(r["cost"], 0.01), f"cost={r['cost']}"


async def c08():
    h = make_handler(overrides={"classify": ok(structured={"severity": "urgent"}, cost=0.01)})
    r, run = await go(h)
    assert r["ok"] is False and r["error"], "an invalid severity must stop the run"
    assert run.kinds() == ["classify"], f"later steps ran: {run.kinds()}"


async def c09():
    h = make_handler(overrides={"classify": err("error_max_turns", cost=0.02)})
    r, run = await go(h)
    assert r["ok"] is False and run.kinds() == ["classify"]
    assert near(r["cost"], 0.02), f"an error result still costs money: cost={r['cost']}"


async def c10():
    start = time.perf_counter()
    r, _ = await go(make_handler(), delays={"component": 0.2, "steps": 0.2})
    took = time.perf_counter() - start
    assert r["ok"] is True
    assert took < 0.35, f"took {took:.2f}s; two 0.2s calls in parallel should take about 0.2s"


async def c11():
    h = make_handler(verdicts=((False, "too long"), (True, "fine")))
    r, run = await go(h)
    assert r["ok"] is True and r["summary"] == "Draft 2.", r
    writers = [c[1] for c in run.calls if c[0] == "summary"]
    assert "too long" not in writers[0] and "too long" in writers[1], "feedback not passed on"
    assert r["calls"] == 7 and near(r["cost"], 0.24), f"calls={r['calls']} cost={r['cost']}"


async def c12():
    assert isinstance(bp.MAX_ROUNDS, int) and 2 <= bp.MAX_ROUNDS <= 5
    r, run = await go(make_handler(verdicts=((False, "no"),)))
    assert r["ok"] is False and r["error"], "an exhausted cap must report failure"
    assert not r.get("summary"), "do not return a draft that never passed"
    assert run.kinds().count("summary") == bp.MAX_ROUNDS, run.kinds()
    expected = 0.06 + bp.MAX_ROUNDS * 0.09
    assert near(r["cost"], expected), f"cost={r['cost']} expected {expected}"


async def c13():
    h = make_handler(overrides={"summary": err("error_max_turns", cost=0.07)})
    r, run = await go(h)
    assert r["ok"] is False and "verdict" not in run.kinds()
    assert near(r["cost"], 0.13), f"cost={r['cost']} expected 0.13"


async def c14():
    r, run = await go(make_handler(overrides={"component": None}))
    assert r["ok"] is False and r["error"]
    assert "summary" not in run.kinds(), "no writer call after a failed extraction"
    assert near(r["cost"], 0.04), f"cost={r['cost']} expected 0.04"


async def c15():
    h = make_handler(overrides={"summary": ok(text="Draft", cost=None)})
    r, _ = await go(h)
    assert r["ok"] is True and near(r["cost"], 0.11), f"cost={r['cost']} expected 0.11"


async def c16():
    h = make_handler(overrides={"verdict": ok(structured={"nope": 1}, cost=0.05)})
    r, run = await go(h)
    assert r["ok"] is False and r["error"], "a bad verdict must stop the run, not crash it"
    assert run.kinds().count("summary") == 1


async def c17():
    seen = []

    async def make_run(case):
        seen.append(case)
        await asyncio.sleep(0.05)
        if case == "bad":
            return None, 0.01
        return {"severity": "high"}, 0.01

    out = await bp.measure(make_run, [("a", "high"), ("b", "low"), ("bad", "high")], 2)
    assert out["total"] == 6 and out["passed"] == 2, out
    assert near(out["cost"], 0.06), f"cost counts every run, even a failed one: {out['cost']}"
    assert out["seconds"] >= 0.25, f"seconds should cover all runs: {out['seconds']}"
    assert seen == ["a", "a", "b", "b", "bad", "bad"], seen


CHECKS = [c01, c02, c03, c04, c05, c06, c07, c08, c09, c10, c11, c12, c13,
          c14, c15, c16, c17]

if __name__ == "__main__":
    failed = 0
    for check in CHECKS:
        try:
            asyncio.run(check())
            print(f"PASS {check.__name__}")
        except Exception as error:
            failed += 1
            print(f"FAIL {check.__name__}: {type(error).__name__}: {error}")
    print(f"\n{len(CHECKS) - failed} of {len(CHECKS)} passed")
```

What each check tells you: `c01` to `c06` are the happy path (result, call count and cost, routing, report in every prompt, checker inputs, limits). `c07` to `c09` are the gate. `c10` is the parallel step. `c11` and `c12` are the feedback loop and its cap. `c13` to `c16` are failures that must still be counted and reported. `c17` is `measure`.

---

## How to check it works

1. Run `python check_offline.py`. The goal is every line starting with `PASS` and `17 of 17 passed`.
2. When a check fails, read its message, find the line of your code responsible, and fix that one thing. Do not edit the kit.
3. Then grade yourself with `rubric.md` before you open `solution.md`.

### Optional: one real run (small cost)

Only after all checks pass. In your lab folder (virtual environment active, `ANTHROPIC_API_KEY` exported in your shell, never written to a file), copy `bug_pipeline.py` next to `triage_lib.py` and save this as `real_run.py`.

```python
import asyncio

from bug_pipeline import run_pipeline
from triage_lib import run_step

REPORT = ("The export button on the Reports page does nothing. I click it, "
          "wait a minute, and no file appears. App version 4.2, on a laptop.")

result = asyncio.run(run_pipeline(REPORT, run_step))
print(result)
```

**Cost:** one pass is at least 5 model calls and at most about 3 rounds of writing and checking, so up to 9 calls. Each call is capped at 0.10 USD by your own `max_budget_usd`, so the worst case is under 1 USD. The content team did not measure the real cost, so watch the `cost` value in the output (an estimate, not billing data). Your `run_step` from the lab already adds `model="sonnet"` to each call.

If the run ends with `ok` false, read `error`. Two causes the lesson could not verify are a step needing more than `max_turns=3` and the model not returning valid structured output.

---

## Stretch (optional)

- Add a `run_pipeline` call limit: stop with an error if the sum of `cost` passes a `max_total_cost_usd` argument, checked after every call.
- Use `measure` to compare your pipeline with a version that skips the checker. Say what the checker buys you and what it costs, using numbers.

---

## Part 2 — Plan, then execute, and reflect with a code check (added 2026-11)

Do this after Part 1 passes. It is a second blank file, `plan_reflect.py`, with its own free offline checks. It uses the same `runner` idea as Part 1 and does not import the SDK. The files `check_part2.py` and the kit below were checked by reading only, not run. If a check seems wrong, say so rather than bending your code to it.

All data is synthetic. Cost: none for the required part.

### The task

Build two functions. The first is a workflow that makes a plan and then runs it. The second is a writer loop that is checked by plain code, not by a second model.

```text
plan_then_execute:
  task -> [planner: structured list of steps] -> (gate, cap length)
       -> for each step: (cost ceiling?) -> [worker call, prompt carries task + plan + results so far]
                         -> (gate the structured StepResult; done must be true)
       -> dict with plan, results, cost

reflect:
  task -> [writer] -> check(text) is plain code -> no problems: stop (early)
            ^                |
            +-- problems fed into the next writer prompt   (capped rounds)
```

### Requirements

Put all of this in `plan_reflect.py`.

**Names the checks look for**

- `Plan`: a Pydantic model with one field, `steps`, a list of strings.
- `MAX_STEPS`: an integer from 2 to 6. `MAX_ROUNDS`: an integer from 2 to 5.
- `check_reply(text)`: plain code that returns a list of problems (empty list means it passes). The rules: the text must not be empty, must have at most 40 words, and must not contain the word `TODO`.
- `StepResult`: a Pydantic model with two fields, `done` (a bool) and `output` (a string). Every worker returns one, as structured output. (Added to make this part differ from lab step 11, where workers return free text.)
- `async def plan_then_execute(task, runner, max_total_cost_usd=None)`: returns a dictionary. `None` means no cost ceiling.
- `async def reflect(task, runner, check, rounds=None)`: returns a dictionary. `rounds=None` means use `MAX_ROUNDS`.

**`plan_then_execute` behaviour**

1. One planner call, with `output_format` built from `Plan`. The prompt must contain the task and must say not to do the steps.
2. Gate the planner result: stop with `ok` false and a clear `error` when the result is `None`, `is_error` is true, `structured_output` is absent, the data fails validation, or the list is empty. No worker call may run in these cases. The cost of the planner call still counts.
3. Cut the list to `MAX_STEPS`.
4. Run the workers one after another. Each worker prompt must contain the task, every step of the plan, and the results of the earlier steps. Each call is a new session with no memory. Each worker call asks for structured output built from `StepResult`.
5. Gate every worker result, one step at a time, with the same rules as the planner gate: stop with `ok` false and an `error` when the result is `None`, `is_error` is true, `subtype` is not `"success"`, `structured_output` is absent, or the data fails validation. Also stop when the validated `done` is false (the worker says it could not finish the step). No later worker may run. The cost of the failed call still counts.
6. Cost ceiling: before each worker call, if the cost so far is greater than `max_total_cost_usd` (when it is not `None`), stop with `ok` false and an `error` that says the ceiling was passed. Keep the `plan` and the `results` gathered so far in the returned dictionary. No further call may be made.
7. Return `ok`, `error`, `cost`, `calls`, and when available `plan` and `results` (a list of each worker's `output` string).

**`reflect` behaviour**

1. Loop with `for ... in range(...)` over the rounds. No `while` loop.
2. Each round: one writer call whose prompt contains the task and a line `Feedback to fix: ...` (use `none yet` in round 1).
3. Run `check(writer.result)`. The check is plain code. Do not call a model to check.
4. If there are no problems, stop at once (early stop) and return `ok` true with `text`.
5. If there are problems, join them with `"; "` and put them in the next writer prompt.
6. If the rounds run out, return `ok` false and an `error`, with no `text`. Do not return the last draft as if it had passed.
7. Log the cost of every round: return `history`, a list with one dictionary per round holding `round`, `problems` and `cost` (the cost of that round's call).
8. A writer failure stops the loop with `ok` false. Its cost still counts.
9. Return `ok`, `error`, `cost`, `calls`, `history`, and `text` on success.

**For both functions**

- Pass `max_turns` and `max_budget_usd` as options on every runner call.
- Add up `total_cost_usd` from every result, including error results. Treat `None` as 0.

**Constraints**

- Python 3.10 or later, with `pydantic`. Do not import `claude_agent_sdk`.
- No key in any file. No `while` loop. No model call inside a check.

### Check kit

Save this as `check_part2.py` next to `plan_reflect.py` and `fake_runner.py` (from Part 1). Do not edit it.

```python
"""Offline checks for plan_reflect.py. Run: python check_part2.py"""
import asyncio

import plan_reflect as pr
from fake_runner import err, ok

TASK = "UNIQUE-TASK-TEXT write a release note"
STEPS = ["list the changes", "group them", "write the note"]
DEFAULT = object()


class ScriptRunner:
    def __init__(self, handler):
        self.handler = handler
        self.calls = []  # (prompt, options)

    async def __call__(self, prompt, **options):
        self.calls.append((prompt, options))
        return self.handler(prompt, options, len(self.calls))


def is_planner(options):
    props = ((options.get("output_format") or {}).get("schema") or {}).get("properties", {})
    return "steps" in props


def plan_handler(steps=STEPS, planner=DEFAULT, worker=None):
    def handler(prompt, options, n):
        if is_planner(options):
            return ok(structured={"steps": steps}, cost=0.01) if planner is DEFAULT else planner
        i = n - 1  # the planner was call 1, so the first worker is 1
        if worker is not None:
            return worker(i)
        return ok(structured={"done": True, "output": f"result {i}"}, cost=0.02)
    return handler


def writer_handler(drafts):
    def handler(prompt, options, n):
        return ok(text=drafts[min(n - 1, len(drafts) - 1)], cost=0.02)
    return handler


def too_long(text):
    return ["too long"] if len(text) > 10 else []


def near(a, b):
    return abs(a - b) < 1e-9


def good(i, cost=0.02):
    return ok(structured={"done": True, "output": f"result {i}"}, cost=cost)


async def run_plan(handler, ceiling=None):
    runner = ScriptRunner(handler)
    return await pr.plan_then_execute(TASK, runner, ceiling), runner


async def run_reflect(handler, check=too_long, rounds=None):
    runner = ScriptRunner(handler)
    return await pr.reflect(TASK, runner, check, rounds), runner


async def p01():
    r, run = await run_plan(plan_handler())
    assert r["ok"] is True and r["error"] is None, r
    assert r["plan"] == STEPS and r["results"] == ["result 1", "result 2", "result 3"], r
    assert r["calls"] == 4 == len(run.calls), f"calls={r['calls']}"
    assert near(r["cost"], 0.07), f"cost={r['cost']} expected 0.07"


async def p02():
    _, run = await run_plan(plan_handler())
    assert TASK in run.calls[0][0], "the planner prompt lacks the task"
    for prompt, _ in run.calls[1:]:
        assert TASK in prompt, "a worker prompt lacks the task"
        for step in STEPS:
            assert step in prompt, f"a worker prompt lacks the plan step {step!r}"
    assert "result 1" in run.calls[2][0], "worker 2 does not see the result of step 1"


async def p03():
    cases = [(ok(structured=None, cost=0.01), 0.01),
             (err("error_max_turns", cost=0.02), 0.02),
             (ok(structured={"steps": "not a list"}, cost=0.01), 0.01),
             (ok(structured={"steps": []}, cost=0.01), 0.01),
             (None, 0)]
    for planner, cost in cases:
        r, run = await run_plan(plan_handler(planner=planner))
        assert r["ok"] is False and r["error"], f"gate must stop: {planner}"
        assert len(run.calls) == 1, f"a worker ran after a bad plan: {planner}"
        assert near(r["cost"], cost), f"cost={r['cost']} expected {cost}"


async def p04():
    assert isinstance(pr.MAX_STEPS, int) and 2 <= pr.MAX_STEPS <= 6
    r, run = await run_plan(plan_handler(steps=[f"s{i}" for i in range(9)]))
    assert r["ok"] is True and len(run.calls) == 1 + pr.MAX_STEPS, len(run.calls)
    assert len(r["results"]) == pr.MAX_STEPS


async def p05():
    worker = lambda i: err("error_max_turns", cost=0.03) if i == 2 else good(i)
    r, run = await run_plan(plan_handler(worker=worker))
    assert r["ok"] is False and r["error"]
    assert len(run.calls) == 3, "no worker may run after a failed worker"
    assert near(r["cost"], 0.06), f"cost={r['cost']} expected 0.06"


async def p06():
    _, run = await run_plan(plan_handler())
    for _, opts in run.calls:
        assert isinstance(opts.get("max_turns"), int), "a call has no max_turns"
        assert opts.get("max_budget_usd", 0) > 0, "a call has no max_budget_usd"


async def p07():
    r, _ = await run_plan(plan_handler(steps=["a", "b"], worker=lambda i: ok(structured={"done": True, "output": "x"}, cost=None)))
    assert r["ok"] is True and near(r["cost"], 0.01), f"cost={r['cost']} expected 0.01"


async def p08():
    r, run = await run_reflect(writer_handler(["short"]))
    assert r["ok"] is True and r["text"] == "short" and r["error"] is None, r
    assert r["calls"] == 1 == len(run.calls), "stop early: no more calls after a pass"
    assert near(r["cost"], 0.02) and len(r["history"]) == 1


async def p09():
    r, run = await run_reflect(writer_handler(["a very long draft indeed", "short"]))
    assert r["ok"] is True and r["text"] == "short" and r["calls"] == 2, r
    first, second = run.calls[0][0], run.calls[1][0]
    assert TASK in first and TASK in second, "the writer prompt lacks the task"
    assert "too long" not in first and "too long" in second, "feedback not passed on"
    assert r["history"][0]["problems"] == ["too long"] and r["history"][1]["problems"] == []


async def p10():
    assert isinstance(pr.MAX_ROUNDS, int) and 2 <= pr.MAX_ROUNDS <= 5
    r, run = await run_reflect(writer_handler(["a very long draft indeed"]))
    assert r["ok"] is False and r["error"], "an exhausted cap must report failure"
    assert not r.get("text"), "do not return a draft that never passed"
    assert len(run.calls) == pr.MAX_ROUNDS, len(run.calls)
    assert near(r["cost"], 0.02 * pr.MAX_ROUNDS)
    r2, run2 = await run_reflect(writer_handler(["a very long draft indeed"]), rounds=2)
    assert len(run2.calls) == 2 and r2["ok"] is False, "the rounds argument is ignored"


async def p11():
    r, run = await run_reflect(lambda prompt, options, n: err("error_max_turns", cost=0.05))
    assert r["ok"] is False and r["error"] and len(run.calls) == 1
    assert near(r["cost"], 0.05), f"cost={r['cost']} expected 0.05"


async def p12():
    r, _ = await run_reflect(writer_handler(["a very long draft indeed", "short"]))
    assert all(near(h["cost"], 0.02) for h in r["history"]), r["history"]
    assert near(sum(h["cost"] for h in r["history"]), r["cost"])


async def p13():
    assert pr.check_reply("We will look into this.") == []
    assert pr.check_reply("") != [] and pr.check_reply("   ") != []
    assert pr.check_reply(" ".join(["word"] * 41)) != []
    assert pr.check_reply(" ".join(["word"] * 40)) == []
    assert pr.check_reply("TODO fix this") != []


async def p14():
    _, run = await run_reflect(writer_handler(["a very long draft indeed", "short"]))
    for _, opts in run.calls:
        assert isinstance(opts.get("max_turns"), int) and opts.get("max_budget_usd", 0) > 0


async def p15():
    bad_workers = [ok(structured=None, cost=0.02),
                   ok(structured={"nope": 1}, cost=0.02),
                   ok(structured={"done": False, "output": "could not"}, cost=0.02),
                   None]
    for bad in bad_workers:
        worker = lambda i, bad=bad: bad if i == 2 else good(i)
        r, run = await run_plan(plan_handler(worker=worker))
        assert r["ok"] is False and r["error"], f"the worker gate must stop: {bad}"
        assert len(run.calls) == 3, f"a worker ran after a bad step: {bad}"
        assert r["results"] == ["result 1"], f"results so far are lost: {r.get('results')}"
        expected = 0.01 + 0.02 + (0 if bad is None else 0.02)
        assert near(r["cost"], expected), f"cost={r['cost']} expected {expected}"


async def p16():
    r, run = await run_plan(plan_handler(), ceiling=0.04)
    assert r["ok"] is False and r["error"], "a passed ceiling must stop the run"
    assert len(run.calls) == 3, f"calls={len(run.calls)}: stop before the third worker"
    assert r["results"] == ["result 1", "result 2"] and r["plan"] == STEPS, r
    assert near(r["cost"], 0.05), f"cost={r['cost']} expected 0.05"
    r2, run2 = await run_plan(plan_handler(), ceiling=1.0)
    assert r2["ok"] is True and len(run2.calls) == 4, "a high ceiling must not stop the run"


CHECKS = [p01, p02, p03, p04, p05, p06, p07, p08, p09, p10, p11, p12, p13, p14,
          p15, p16]

if __name__ == "__main__":
    failed = 0
    for check in CHECKS:
        try:
            asyncio.run(check())
            print(f"PASS {check.__name__}")
        except Exception as error:
            failed += 1
            print(f"FAIL {check.__name__}: {type(error).__name__}: {error}")
    print(f"\n{len(CHECKS) - failed} of {len(CHECKS)} passed")
```

What each check tells you: `p01` to `p07`, `p15` and `p16` are `plan_then_execute` (result, prompts, planner gate, cap, worker failure, limits, `None` cost, the per-step gate on structured worker output, the cost ceiling). `p08` to `p12` and `p14` are `reflect` (early stop, feedback, cap, writer failure, per-round cost, limits). `p13` is `check_reply`.

### How to check it works

1. Run `python check_part2.py`. The goal is `16 of 16 passed`.
2. Fix one failing check at a time. Do not edit the kit.
3. Grade yourself with the added items in `rubric.md`, then compare with `solution.md`.

### Write down (3 to 5 lines)

- When is a plan worth its extra call, and when is it not? Use your lab step 11 table as evidence.
- Why is a check written in code stronger than a second model call that only gives an opinion? Name one thing your `check_reply` cannot catch.

### Optional: one real run (small cost)

Only after all 16 checks pass. Copy `plan_reflect.py` next to `triage_lib.py` in your lab folder and call `plan_then_execute(task, run_step)` with the changelog task from lab step 11. Cost: at most 1 planner call plus `MAX_STEPS` worker calls, each capped at 0.10 USD by your own limits, so under 1 USD in the worst case. The content team did not measure it. Print the `cost` value and call it an estimate. No key goes in any file.

---

## Part 3 — Harden the patterns: router, vote, guardrail, deadline, statistics (added 2026-11, deepening)

Do this after lab steps 14 to 19. It is a third blank file, `robust_router.py`, with its own free offline checks. It does not import the SDK or any API client. Model calls arrive as an `ask` function, so the checks cost nothing and need no key. The check kit was run against the reference answer on 2026-11-27 (31 of 31 passed; see code-check.md). If a check seems wrong, say so rather than bending your code to it.

All data is synthetic. Cost: none.

### The task

Lab steps 14 to 18 showed you what breaks in the lesson's versions. Write the versions that do not break. Seven small pieces, all in one file.

```text
route_ticket   ticket -> [classify, cheap model] -> normalise -> gate to a known label
                      -> handler lookup (safe) -> [reply: cheap model or strong model]
vote           ticket + odd prompts -> all voters at once -> strict majority or no_majority
guarded        ticket -> [screen] and [answer] start together -> release only on a clear "no"
run_with_deadline   list of steps -> run in order under one deadline, keep partial results
pass_rate / paired_diff / compare     statistics for the comparison
estimate_cost  token records + price table -> USD estimate
measure_stream async stream of text -> (time to first text, wall clock)
```

### The `ask` function you are given

`await ask(model, prompt, max_tokens=300)` returns the reply as a string, or raises an exception. In the checks, a scripted fake stands in for it. In real use it would wrap a Client SDK call, as in lab step 15.

### Requirements

Put all of this in `robust_router.py`.

**Names the checks look for**

- `FAST = "claude-haiku-5-5"` and `STRONG = "claude-sonnet-5-5"`.
- `LABELS`: a tuple of exactly `"billing"`, `"technical"`, `"account"`, `"unsure"`.
- `HANDLERS`: a dictionary from label to prompt text, with entries for `"billing"` and `"technical"` only. `DEFAULT_PROMPT`: a string for every other case.
- `async def route_ticket(ticket, ask)`, `async def vote(ticket, prompts, ask)`, `async def guarded(ticket, ask)`, `async def run_with_deadline(steps, deadline)`, `pass_rate(scores)`, `paired_diff(a, b)`, `compare(a, b)`, `estimate_cost(records, prices)`, `async def measure_stream(chunks)`.

**`route_ticket`** returns a dictionary with `label`, `model`, `reply` and `calls`.

1. Make one classify call to `FAST`. Its prompt must contain the capital-letter word `CLASSIFY` and the ticket text. No other prompt may contain `CLASSIFY`.
2. Clean the answer with `strip()` and `lower()`. If it is not in `LABELS`, the label is `"unsure"`. If the classify call raises any exception, the label is `"unsure"`. The exception must not escape.
3. Look the handler up with `HANDLERS.get(label)`. Never use `HANDLERS[label]`.
4. With a handler, make the reply call on `FAST` with the handler text and the ticket. With no handler (the label is `"unsure"`, or valid with no handler such as `"account"`), make the reply call on `STRONG` with `DEFAULT_PROMPT` and the ticket.
5. `calls` counts every `ask` call you made, including a classify call that raised.

**`vote`** returns `{"decision": ..., "split": ...}`.

1. Raise `ValueError` if there are fewer than 3 prompts or an even number of prompts. Raise it before any call is made.
2. Start all voters at the same time. Each call goes to `FAST` with a prompt made of the voter's prompt, the line `Answer yes or no only.` and the ticket.
3. Clean each answer with `strip()` and `lower()`. Anything other than `yes` or `no` is counted as `"invalid"`.
4. `decision` is `"yes"` or `"no"` only when that value has a strict majority of all the prompts. Otherwise it is `"no_majority"`. `split` is a dictionary of the counts you saw.

**`guarded`** returns `{"released": bool, "text": str or None}`.

1. Start the screen call (`FAST`, prompt contains `SCREEN` and the ticket) and the answer call (`STRONG`, prompt contains `ANSWER` and the ticket) at the same time, as tasks. Neither prompt may contain the other's marker word.
2. Release only if the screen's reply, cleaned with `strip()` and `lower()`, is exactly `"no"`. Then wait for the answer and return it.
3. In every other case (any other reply, an empty reply, or the screen call raising an exception) the result is `released` false with `text` `None`. The exception must not escape.
4. When you do not release, cancel the answer task and **wait until it has really finished** before you return. Cancelling is not enough: the cancellation completes later.

**`run_with_deadline(steps, deadline)`** takes a list of functions that each return a coroutine when called with no arguments, and a deadline in seconds for the whole list. It returns `{"ok", "done", "error"}`.

1. Run the steps one after another. `done` is the list of outputs of the steps that finished.
2. If the deadline passes, stop, return `ok` false, keep the outputs gathered so far in `done`, and make `error` a sentence that contains the word `deadline`. The step that was running must be cancelled, and no later step may start.
3. If a step raises, return `ok` false, keep `done`, and make `error` contain the name of the exception class. No later step may start.
4. On success return `ok` true, all outputs, and `error` `None`.

**Statistics**

1. `pass_rate(scores)` returns `(p, se)`, where `p` is the mean and `se` is the square root of `p * (1 - p) / n`. Raise `ValueError` on an empty list.
2. `paired_diff(a, b)` subtracts `b` from `a` task by task and returns `(mean, se)`, where `se` is the square root of (sample variance of the differences divided by `n`), and the variance uses `n - 1`. Raise `ValueError` if the lists differ in length or have fewer than 2 items.
3. `compare(a, b)` returns `{"gap", "se", "significant"}`. `significant` is true only when `abs(gap)` is strictly greater than `2 * se`.

**`estimate_cost(records, prices)`**: `records` is a list of `(model, input_tokens, output_tokens)`. `prices` maps a model to `(input_price, output_price)` in USD per million tokens. Return the total in USD. Raise `ValueError` that names the model if a model has no price. Do not guess a price.

**`measure_stream(chunks)`**: `chunks` is an async iterable of text. Return `(first, total)`: seconds from the call until the first chunk arrived (`None` if there was none), and seconds until the stream ended. Use `time.perf_counter()`.

**Constraints**

- Python 3.10 or later, standard library only (no `pydantic` needed here).
- No `while` loop. No key anywhere. No call to a model inside a check.
- Do not catch `BaseException` or a bare `except:`. A cancelled task must be allowed to finish cancelling.

### Check kit

Save this as `check_part3.py` next to `robust_router.py`. Do not edit it.

```python
"""Offline checks for robust_router.py. Run: python check_part3.py"""
import asyncio
import time

import robust_router as rr

TICKET = "UNIQUE-TICKET-TEXT my invoice shows two charges"


class FakeAsk:
    """Scripted stand-in for the model. Records every call."""

    def __init__(self, answers, delays=None):
        self.answers = answers          # role -> text, or an Exception to raise
        self.delays = delays or {}
        self.calls = []                 # (role, model, prompt, max_tokens)
        self.cancelled = []

    @staticmethod
    def role(prompt):
        for marker in ("CLASSIFY", "SCREEN", "ANSWER"):
            if marker in prompt:
                return marker.lower()
        if prompt[:1] == "V" and prompt[1:2].isdigit():
            return prompt[:2]
        return "reply"

    async def __call__(self, model, prompt, max_tokens=300):
        role = self.role(prompt)
        self.calls.append((role, model, prompt, max_tokens))
        try:
            await asyncio.sleep(self.delays.get(role, 0))
        except asyncio.CancelledError:
            self.cancelled.append(role)
            raise
        result = self.answers.get(role, "ok")
        if isinstance(result, Exception):
            raise result
        return result


def near(a, b, tol=1e-9):
    return abs(a - b) < tol


# ---- route_ticket -------------------------------------------------------

async def r01():
    ask = FakeAsk({"classify": "billing", "reply": "R1"})
    r = await rr.route_ticket(TICKET, ask)
    assert r["label"] == "billing" and r["model"] == rr.FAST and r["reply"] == "R1", r
    assert r["calls"] == 2 == len(ask.calls), r
    role, model, prompt, _ = ask.calls[0]
    assert role == "classify" and model == rr.FAST and TICKET in prompt
    _, model, prompt, _ = ask.calls[1]
    assert model == rr.FAST and rr.HANDLERS["billing"] in prompt and TICKET in prompt
    assert "CLASSIFY" not in prompt, "only the classify prompt may contain CLASSIFY"


async def r02():
    r = await rr.route_ticket(TICKET, FakeAsk({"classify": "  Billing\n"}))
    assert r["label"] == "billing", f"the answer must be cleaned: {r['label']!r}"


async def r03():
    ask = FakeAsk({"classify": "Billing issue", "reply": "R"})
    r = await rr.route_ticket(TICKET, ask)
    assert r["label"] == "unsure" and r["model"] == rr.STRONG, r
    assert rr.DEFAULT_PROMPT in ask.calls[1][2] and TICKET in ask.calls[1][2]


async def r04():
    ask = FakeAsk({"classify": "account", "reply": "R"})
    r = await rr.route_ticket(TICKET, ask)
    assert r["label"] == "account" and r["model"] == rr.STRONG, r
    assert rr.DEFAULT_PROMPT in ask.calls[1][2]


async def r05():
    ask = FakeAsk({"classify": RuntimeError("boom"), "reply": "R"})
    r = await rr.route_ticket(TICKET, ask)
    assert r["label"] == "unsure" and r["model"] == rr.STRONG and r["reply"] == "R", r
    assert r["calls"] == 2 == len(ask.calls), r


async def r06():
    assert rr.FAST == "claude-haiku-5-5" and rr.STRONG == "claude-sonnet-5-5"
    assert tuple(rr.LABELS) == ("billing", "technical", "account", "unsure")
    assert set(rr.HANDLERS) == {"billing", "technical"}
    assert isinstance(rr.DEFAULT_PROMPT, str) and rr.DEFAULT_PROMPT


async def r07():
    ask = FakeAsk({"classify": "technical", "reply": "R"})
    r = await rr.route_ticket(TICKET, ask)
    assert r["label"] == "technical" and r["model"] == rr.FAST
    assert rr.HANDLERS["technical"] in ask.calls[1][2]


# ---- vote ---------------------------------------------------------------

PROMPTS3 = ["V1: Is it angry?", "V2: Does it threaten to leave?", "V3: Is it rude?"]


async def v01():
    ask = FakeAsk({"V1": "yes", "V2": "yes", "V3": "no"})
    out = await rr.vote(TICKET, PROMPTS3, ask)
    assert out == {"decision": "yes", "split": {"yes": 2, "no": 1}}, out
    assert len(ask.calls) == 3
    for _, model, prompt, _ in ask.calls:
        assert model == rr.FAST and TICKET in prompt and "Answer yes or no only." in prompt


async def v02():
    ask = FakeAsk({"V1": "yes", "V2": "maybe", "V3": "no"})
    out = await rr.vote(TICKET, PROMPTS3, ask)
    assert out == {"decision": "no_majority",
                   "split": {"yes": 1, "invalid": 1, "no": 1}}, out


async def v03():
    ask = FakeAsk({"V1": " Yes ", "V2": " NO", "V3": "no"})
    out = await rr.vote(TICKET, PROMPTS3, ask)
    assert out == {"decision": "no", "split": {"yes": 1, "no": 2}}, out


async def v04():
    for prompts in (PROMPTS3[:2], PROMPTS3 + ["V4: Is it sarcastic?"], []):
        ask = FakeAsk({})
        try:
            await rr.vote(TICKET, prompts, ask)
            raised = False
        except ValueError:
            raised = True
        assert raised, f"{len(prompts)} prompts should raise ValueError"
        assert ask.calls == [], "no call may be made before the check"


async def v05():
    ask = FakeAsk({"V1": "yes", "V2": "yes", "V3": "yes"},
                  delays={"V1": 0.1, "V2": 0.1, "V3": 0.1})
    start = time.perf_counter()
    await rr.vote(TICKET, PROMPTS3, ask)
    took = time.perf_counter() - start
    assert took < 0.2, f"took {took:.2f}s; three 0.1s voters at once should take about 0.1s"


async def v06():
    ask = FakeAsk({"V1": "idk", "V2": "idk", "V3": "yes"})
    out = await rr.vote(TICKET, PROMPTS3, ask)
    assert out == {"decision": "no_majority", "split": {"invalid": 2, "yes": 1}}, out


# ---- guarded ------------------------------------------------------------

async def g01():
    ask = FakeAsk({"screen": "no", "answer": "hello"},
                  delays={"screen": 0.1, "answer": 0.2})
    start = time.perf_counter()
    out = await rr.guarded(TICKET, ask)
    took = time.perf_counter() - start
    assert out == {"released": True, "text": "hello"}, out
    assert took < 0.27, f"took {took:.2f}s: the screen and the answer should run together"
    assert ask.cancelled == []
    prompts = {c[0]: c[2] for c in ask.calls}
    assert TICKET in prompts["screen"] and TICKET in prompts["answer"]
    assert {c[0]: c[1] for c in ask.calls} == {"screen": rr.FAST, "answer": rr.STRONG}


async def g02():
    ask = FakeAsk({"screen": "yes", "answer": "hello"},
                  delays={"screen": 0.05, "answer": 0.5})
    start = time.perf_counter()
    out = await rr.guarded(TICKET, ask)
    took = time.perf_counter() - start
    assert out == {"released": False, "text": None}, out
    assert ask.cancelled == ["answer"], f"the answer task must be cancelled and finished: {ask.cancelled}"
    assert took < 0.3, f"took {took:.2f}s: do not wait for the answer you will discard"


async def g03():
    for reply in ("maybe", "", "yes please", "No."):
        ask = FakeAsk({"screen": reply, "answer": "hello"},
                      delays={"screen": 0.01, "answer": 0.3})
        out = await rr.guarded(TICKET, ask)
        assert out == {"released": False, "text": None}, f"{reply!r} must fail closed: {out}"
        assert ask.cancelled == ["answer"], f"{reply!r}: answer not cancelled"


async def g04():
    ask = FakeAsk({"screen": RuntimeError("down"), "answer": "hello"},
                  delays={"screen": 0.01, "answer": 0.5})
    out = await rr.guarded(TICKET, ask)
    assert out == {"released": False, "text": None}, out
    assert ask.cancelled == ["answer"], "a failed screen must not leave the answer running"


async def g05():
    ask = FakeAsk({"screen": " No\n", "answer": "hello"})
    out = await rr.guarded(TICKET, ask)
    assert out == {"released": True, "text": "hello"}, out


# ---- run_with_deadline --------------------------------------------------

def make_step(value, delay, log):
    async def step():
        log.append(("start", value))
        try:
            await asyncio.sleep(delay)
        except asyncio.CancelledError:
            log.append(("cancelled", value))
            raise
        return value
    return step


async def d01():
    log = []
    steps = [make_step(v, 0.05, log) for v in "abc"]
    out = await rr.run_with_deadline(steps, 1.0)
    assert out == {"ok": True, "done": ["a", "b", "c"], "error": None}, out


async def d02():
    log = []
    steps = [make_step(f"s{i}", 0.1, log) for i in range(1, 6)]
    start = time.perf_counter()
    out = await rr.run_with_deadline(steps, 0.25)
    took = time.perf_counter() - start
    assert out["ok"] is False and out["done"] == ["s1", "s2"], out
    assert "deadline" in out["error"], out
    assert took < 0.4, f"took {took:.2f}s: the deadline is for the whole list"
    assert ("cancelled", "s3") in log, "the running step must be cancelled"
    assert ("start", "s4") not in log, "no later step may start"


async def d03():
    log = []

    async def boom():
        await asyncio.sleep(0)
        raise ValueError("bad")

    steps = [make_step("a", 0.01, log), boom, make_step("c", 0.01, log)]
    out = await rr.run_with_deadline(steps, 1.0)
    assert out["ok"] is False and out["done"] == ["a"], out
    assert "ValueError" in out["error"], out
    assert ("start", "c") not in log


async def d04():
    out = await rr.run_with_deadline([], 1.0)
    assert out == {"ok": True, "done": [], "error": None}, out


# ---- statistics ---------------------------------------------------------

A1 = [1.0, 0.75, 1.0, 0.5, 1.0, 0.75]
B1 = [1.0, 0.5, 0.75, 0.5, 1.0, 0.75]
A2 = [1, 1, 1, 1, 1, 1]
B2 = [0, 0, 0, 0, 0.5, 0]


async def s01():
    p, se = rr.pass_rate([1, 1, 1, 0])
    assert near(p, 0.75) and near(se, 0.216506, 1e-4), (p, se)
    assert rr.pass_rate([1, 1, 1, 1]) == (1.0, 0.0)
    try:
        rr.pass_rate([])
        raised = False
    except ValueError:
        raised = True
    assert raised, "an empty list must raise ValueError"


async def s02():
    gap, se = rr.paired_diff(A1, B1)
    assert near(gap, 0.083333, 1e-4) and near(se, 0.052705, 1e-4), (gap, se)


async def s03():
    r1 = rr.compare(A1, B1)
    assert r1["significant"] is False, r1
    r2 = rr.compare(A2, B2)
    assert r2["significant"] is True and near(r2["gap"], 0.916667, 1e-4), r2
    assert near(r2["se"], 0.083333, 1e-4), r2
    back = rr.compare(B2, A2)
    assert near(back["gap"], -r2["gap"]) and near(back["se"], r2["se"]), back


async def s04():
    r = rr.compare(A1, A1)
    assert r["gap"] == 0 and r["significant"] is False, r


async def s05():
    for a, b in (([1, 2], [1]), ([1], [1])):
        try:
            rr.paired_diff(a, b)
            raised = False
        except ValueError:
            raised = True
        assert raised, f"paired_diff({a}, {b}) must raise ValueError"


# ---- estimate_cost ------------------------------------------------------

PRICES = {rr.FAST: (0.10, 0.50), rr.STRONG: (2.0, 10.0)}


async def c01():
    records = [(rr.FAST, 100, 10), (rr.FAST, 200, 50), (rr.FAST, 100, 10),
               (rr.STRONG, 200, 50), (rr.STRONG, 200, 50), (rr.FAST, 100, 10),
               (rr.STRONG, 200, 50)]
    assert near(rr.estimate_cost(records, PRICES), 0.00279, 1e-12)
    assert rr.estimate_cost([], PRICES) == 0


async def c02():
    try:
        rr.estimate_cost([("claude-unknown-9", 1, 1)], PRICES)
        raised, text = False, ""
    except ValueError as error:
        raised, text = True, str(error)
    assert raised and "claude-unknown-9" in text, "name the model that has no price"


# ---- measure_stream -----------------------------------------------------

async def chunks(delays):
    for delay in delays:
        await asyncio.sleep(delay)
        yield "x"


async def t01():
    first, total = await rr.measure_stream(chunks([0.1, 0.1]))
    assert 0.08 <= first < 0.18, first
    assert total - first >= 0.08, (first, total)


async def t02():
    first, total = await rr.measure_stream(chunks([]))
    assert first is None and total >= 0, (first, total)


CHECKS = [r01, r02, r03, r04, r05, r06, r07, v01, v02, v03, v04, v05, v06,
          g01, g02, g03, g04, g05, d01, d02, d03, d04, s01, s02, s03, s04,
          s05, c01, c02, t01, t02]

if __name__ == "__main__":
    failed = 0
    for check in CHECKS:
        try:
            asyncio.run(check())
            print(f"PASS {check.__name__}")
        except Exception as error:
            failed += 1
            print(f"FAIL {check.__name__}: {type(error).__name__}: {error}")
    print(f"\n{len(CHECKS) - failed} of {len(CHECKS)} passed")
```

What each check tells you: `r01` to `r07` are the router (happy path, cleaning, invented label, valid label with no handler, a raising classifier, constants, the second handler). `v01` to `v06` are the vote (majority, no majority, cleaning, even or short prompt lists, parallel start, an invalid majority). `g01` to `g05` are the guardrail (together, flagged, unclear, a failing screen, cleaning). `d01` to `d04` are the deadline. `s01` to `s05` are the statistics. `c01` and `c02` are the cost estimate. `t01` and `t02` are the stream timing.

### How to check it works

1. Run `python check_part3.py`. The goal is every line starting with `PASS` and `31 of 31 passed`.
2. Fix one failing check at a time. Do not edit the kit.
3. Grade yourself with the added items in `rubric.md`, then compare with `solution.md` (Part 4).

### Write down (4 to 6 lines)

- Your `guarded` never lets the answer through unless the screen says exactly `no`. Name one cost of that choice (a false block), and say when you would choose a looser rule. Say who should make that choice, not only you.
- Why does `vote` insist on an odd number of prompts, and why is that still not enough on its own to get independent votes? (Hint: lesson 3.12.)
- Your lab step 6 table has about 3 tickets and 2 runs per ticket. Using `compare`, what would you honestly write about a gap of 0.17 between the arms?
- The lesson found no TTFT field for an Agent SDK run. What goes in the agent row of a latency table, and why?

### Optional: a real run

None. This part has no live variant on purpose: the checks cover the logic, and lab steps 14, 16 and 18 already show how to point the same code at a real client. If you do wire `ask` to the Client SDK yourself, set `timeout` and `max_retries` on the client, and wrap the whole thing in `run_with_deadline`.
