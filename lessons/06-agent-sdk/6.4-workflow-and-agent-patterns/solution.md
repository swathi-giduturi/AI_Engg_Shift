Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md. The code below follows the lesson's reference code and was checked by reading against `check_offline.py` and `repro.py`, not by running it.

# 6.4 Worked answers

Part 1 is the exercise. Part 2 is the debug task. Compare decisions, not wording: your code can differ and still be right.

---

## Part 1 — Exercise: `bug_pipeline.py`

### Reference answer (learning prototype)

```python
"""Bug-report pipeline: classify, gate, parallel extraction, routed writer with a checker."""
import asyncio
import time
from typing import Literal

from pydantic import BaseModel, ValidationError

LIMITS = {"max_turns": 3, "max_budget_usd": 0.10}
MAX_ROUNDS = 3  # hard cap on write-and-check rounds
RULES = "at most two sentences; the text must not contain the word TODO."
ROUTES = {
    "high": ("SUMMARY: this bug is high severity. Write a summary of at most "
             "two sentences. Say who is affected first."),
    "low": ("SUMMARY: this bug is low severity. Write a summary of at most "
            "two sentences. Keep the tone calm."),
}


class Severity(BaseModel):
    severity: Literal["low", "high"]


class Verdict(BaseModel):
    passed: bool
    feedback: str


def as_format(model_class):
    return {"type": "json_schema", "schema": model_class.model_json_schema()}


def cost_of(result):
    return (result.total_cost_usd or 0) if result else 0


def structured_failed(result):
    return result is None or result.is_error or result.structured_output is None


def text_failed(result):
    return result is None or result.is_error or result.subtype != "success"


async def run_pipeline(report, runner):
    state = {"cost": 0.0, "calls": 0}

    async def step(prompt, **extra):
        result = await runner(prompt, **LIMITS, **extra)
        state["calls"] += 1
        state["cost"] += cost_of(result)  # every result, success or not
        return result

    def finish(error=None, **data):
        return {"ok": error is None, "error": error,
                "cost": state["cost"], "calls": state["calls"], **data}

    # Step 1: classify, then the gate. Plain code, not the model, decides.
    first = await step(
        f"Classify the severity of this bug report as low or high.\n\n{report}",
        output_format=as_format(Severity))
    if structured_failed(first):
        return finish("classify step failed")
    try:
        severity = Severity.model_validate(first.structured_output).severity
    except ValidationError:
        return finish("classify step returned invalid data")

    # Step 2: two independent extractions, at the same time.
    component, steps = await asyncio.gather(
        step("COMPONENT: name the part of the product this bug report is "
             f"about, in a few words.\n\n{report}"),
        step("STEPS: list the steps to reproduce this bug, one per line."
             f"\n\n{report}"),
    )
    if text_failed(component) or text_failed(steps):
        return finish("an extraction step failed", severity=severity)

    # Step 3: routed writer, then the checker, in a capped loop.
    feedback = "none yet"
    for _ in range(MAX_ROUNDS):
        writer = await step(
            f"{ROUTES[severity]}\n\n{report}\n\nFeedback to fix: {feedback}")
        if text_failed(writer):
            return finish("the writer step failed", severity=severity)
        checker = await step(
            f"Check this summary. Rules: {RULES}\n\n{writer.result}",
            output_format=as_format(Verdict))
        if structured_failed(checker):
            return finish("the checker step failed", severity=severity)
        try:
            verdict = Verdict.model_validate(checker.structured_output)
        except ValidationError:
            return finish("the checker returned invalid data", severity=severity)
        if verdict.passed:
            return finish(severity=severity, component=component.result,
                          steps=steps.result, summary=writer.result)
        feedback = verdict.feedback
    return finish(f"the checker did not pass a summary in {MAX_ROUNDS} rounds",
                  severity=severity)


async def measure(make_run, cases, runs):
    passed = total = 0
    cost = 0.0
    start = time.perf_counter()
    for case, expected in cases:
        for _ in range(runs):
            answer, run_cost = await make_run(case)
            passed += answer is not None and answer.get("severity") == expected
            total += 1
            cost += run_cost
    return {"passed": passed, "total": total, "cost": cost,
            "seconds": time.perf_counter() - start}
```

### Why each decision

- **One `step` helper that adds up cost.** Every call goes through it, so cost and the call count cannot be missed on any branch. Reading cost only on success would be common mistake 4. Counting only the last call would be mistake 3. `cost_of` treats `None` as 0 because the field is optional in Python (mistake 5).
- **The runner is passed in.** The pipeline never imports the SDK, so the checks run free and the same code runs for real with `run_step`. This also keeps the model call in one place.
- **A gate after the classify step.** It treats the result as failed when `is_error` is true or `structured_output` is absent, even if `subtype` is `"success"` (mistake 6). Then Pydantic checks the value. Nothing after the gate runs on bad data, which also stops wasted spend on later calls.
- **`asyncio.gather` for the two extractions.** They are independent, so neither needs to wait. The subtasks are fixed in your code, which keeps this a workflow. You still pay for both calls: parallel buys speed, not savings.
- **Every prompt carries the report.** Each call is a new session with no memory (mistake 2). The checker prompt carries the rules and the draft, because it knows nothing else.
- **Routing is a dictionary lookup.** `ROUTES[severity]` is safe from a `KeyError` because `severity` is a `Literal` that passed the gate.
- **`for _ in range(MAX_ROUNDS)`, not `while`.** A checker that never passes would otherwise loop for ever (mistake 9). When the cap runs out the function returns `ok` false with no `summary`. It does not hand back the last draft as if it had passed, because the caller could not tell the difference.
- **The checker has written rules** (`RULES`) in its prompt. These are the clear evaluation criteria the pattern needs (mistake 10).
- **Limits on every call.** `max_turns` and `max_budget_usd` go in `LIMITS` and are applied in one place. The budget is not an exact ceiling, so the values leave headroom.
- **`measure` counts failed runs too.** A `None` answer is a fail, not a skipped run, and its cost is still added. Dropping failures would flatter the version being measured. Runs go one after another so that `seconds` is the wall-clock time a person would wait. The result is "passed N of M", plus an estimate of cost, which is why the lesson labels cost an estimate.
- **Decisions the checks cannot see.** The error strings are short sentences saying which step stopped the run, so a caller can tell failures apart. `finish` always returns the same keys for `ok`, `error`, `cost` and `calls`.

### Common ways this goes wrong

- **Writing a `while not verdict.passed` loop.** Check 12 fails: the fake checker never passes, so the loop runs until the fake gives up.
- **Gating on `subtype == "success"` only.** Check 7 fails: `structured_output` is `None` on a "success".
- **Calling the two extractions one after the other.** Check 10 fails on time (about 0.4 s against under 0.35 s).
- **Reading cost only from successful results.** Checks 9 and 13 fail.
- **Forgetting that `total_cost_usd` can be `None`.** Check 15 fails with a `TypeError`.
- **Putting `COMPONENT`, `STEPS` or `SUMMARY` in the wrong prompt.** The fake misreads which call it is. This is a quirk of the kit, not of the pattern.

---

## Part 2 — Debug task: `buggy_pipeline.py`

### The three faults

**Fault 1 — step B assumes it remembers step A (symptom 1; lesson mistake 2).**
The writer's prompt says `"...the product named above."` There is no "above": each `query()` call starts a new session with no memory unless `continue_conversation=True` or `resume` is passed. The writer gets neither the entry nor the product name. (The variable `product` was computed and never used. That is a hint.) The checker only sees the writer's output, so it passed a reply that was not a release note.

Fix: put everything the step needs into its prompt.

```python
        writer = await runner(
            "Write a one-line release note for this changelog entry.\n\n"
            f"Entry: {entry}\nProduct: {product}\n\n"
            f"Feedback to fix: {feedback}",
            **LIMITS,
        )
```

**Fault 2 — cost is read only on success (symptom 2; lesson mistake 4).**
`cost_of` returns 0 unless `subtype == "success"`. Error results carry cost too, so a run that ended with `error_max_turns` spent money that the script reported as free. Over many runs the totals drift well below the truth.

Fix: read cost from every result.

```python
def cost_of(result):
    return (result.total_cost_usd or 0) if result else 0
```

The `or 0` stays: in Python the field is optional.

**Fault 3 — the checker loop has no cap (symptom 3; lesson mistake 9).**
`while True:` repeats until the verdict passes. If the checker never passes, the loop never ends and the cost climbs. The model's output decides when the loop stops, so your code has no hard limit.

Fix: a counter and a clear failure when it runs out.

```python
MAX_ROUNDS = 3  # at the top of the file
...
    for _ in range(MAX_ROUNDS):
        ...
    return None, cost  # the cap ran out: report failure, do not guess
```

Replace `while True:` with the `for` line, keep the body unchanged, and add the final `return` after the loop at the same indent as `for`.

### Proof

| Scenario | Output after the fixes |
|---|---|
| 1 | `note: Orbit now supports dark mode.`, reported `$0.0600`, actual `$0.0600`, `requests made: 3` |
| 2 | `note: None`, reported `$0.0700`, actual `$0.0700`, `requests made: 1` |
| 3 | `note: None`, `requests made: 7` (1 + 2 per round for 3 rounds), reported equals actual |

### Task item 5: saying why the rounds ran out

`None` with no reason is hard to act on. A good fix keeps the return shape and adds a printed line at the point of failure, for example `print(f"Stopped: checker did not pass in {MAX_ROUNDS} rounds")` just before the final `return`. A better one returns a reason as a third value or in a dictionary, as the exercise's `error` key does, so a caller can branch on it without reading output. Either answer is fine if you say where it went and why.

### How the faults relate

Faults 1 and 3 are linked: with fault 1 present, a stricter checker would have rejected the useless draft every time, and fault 3 would have turned that into an endless loop. Fixing only the cap would have hidden the real bug and left the pipeline failing after three rounds. Always ask what the cap is hiding.

### Common wrong fixes

- **Adding `continue_conversation=True` to the writer call.** It can work, but it is a bigger change than needed, it changes what the session remembers, and the lesson's rule is to carry data in the prompt. Prefer the prompt.
- **Raising `max_turns` or the budget for symptom 3.** The loop is not limited by either. Each call is short. The loop count is the problem.
- **Adding `try`/`except` around the loop to stop the runaway.** An exception stops the run after the money is spent and tells you nothing about why it ran.
- **Catching `None` from `cost_of` with a bare `except`.** The `or 0` is the right and smaller answer.

---

## Part 3 — Exercise Part 2: `plan_reflect.py` (added 2026-11)

Read by hand against `check_part2.py`, not run.

### Reference answer (learning prototype)

```python
"""Plan-then-execute and reflection with a code check."""
from pydantic import BaseModel, ValidationError

LIMITS = {"max_turns": 3, "max_budget_usd": 0.10}
MAX_STEPS = 5   # cap on plan length
MAX_ROUNDS = 3  # cap on write-and-check rounds
MAX_WORDS = 40


class Plan(BaseModel):
    steps: list[str]


class StepResult(BaseModel):
    done: bool
    output: str


def as_format(model_class):
    return {"type": "json_schema", "schema": model_class.model_json_schema()}


def cost_of(result):
    return (result.total_cost_usd or 0) if result else 0


def check_reply(text):
    problems = []
    words = text.split()
    if not words:
        problems.append("the reply is empty")
    if len(words) > MAX_WORDS:
        problems.append(f"more than {MAX_WORDS} words")
    if "TODO" in text:
        problems.append("contains the word TODO")
    return problems


def make_helpers(runner):
    state = {"cost": 0.0, "calls": 0}

    async def step(prompt, **extra):
        result = await runner(prompt, **LIMITS, **extra)
        state["calls"] += 1
        state["cost"] += cost_of(result)  # every result, success or not
        return result

    def finish(error=None, **data):
        return {"ok": error is None, "error": error,
                "cost": state["cost"], "calls": state["calls"], **data}

    return state, step, finish


def text_failed(result):
    return result is None or result.is_error or result.subtype != "success"


async def plan_then_execute(task, runner, max_total_cost_usd=None):
    state, step, finish = make_helpers(runner)

    planner = await step(
        f"Break this task into at most {MAX_STEPS} short ordered steps. "
        f"Do not do them.\n\n{task}",
        output_format=as_format(Plan))
    if planner is None or planner.is_error or planner.structured_output is None:
        return finish("the planner step failed")
    try:
        steps = Plan.model_validate(planner.structured_output).steps[:MAX_STEPS]
    except ValidationError:
        return finish("the planner returned invalid data")
    if not steps:
        return finish("the planner returned no steps")

    results = []
    for number, step_text in enumerate(steps, start=1):
        if max_total_cost_usd is not None and state["cost"] > max_total_cost_usd:
            return finish(f"the cost ceiling of {max_total_cost_usd} was passed "
                          f"before step {number}", plan=steps, results=results)
        worker = await step(
            f"Task: {task}\nPlan: {steps}\nResults so far: {results}\n"
            f"Now do step {number} only: {step_text}",
            output_format=as_format(StepResult))
        if text_failed(worker) or worker.structured_output is None:
            return finish(f"worker step {number} failed",
                          plan=steps, results=results)
        try:
            outcome = StepResult.model_validate(worker.structured_output)
        except ValidationError:
            return finish(f"worker step {number} returned invalid data",
                          plan=steps, results=results)
        if not outcome.done:
            return finish(f"worker step {number} said it could not finish",
                          plan=steps, results=results)
        results.append(outcome.output)
    return finish(plan=steps, results=results)


async def reflect(task, runner, check, rounds=None):
    state, step, finish = make_helpers(runner)
    rounds = MAX_ROUNDS if rounds is None else rounds
    feedback, history = "none yet", []
    for number in range(1, rounds + 1):
        before = state["cost"]
        writer = await step(f"{task}\n\nFeedback to fix: {feedback}")
        if text_failed(writer):
            return finish("the writer step failed", history=history)
        problems = check(writer.result)  # plain code: the ground truth
        history.append({"round": number, "problems": problems,
                        "cost": state["cost"] - before})
        if not problems:  # early stop on a pass
            return finish(text=writer.result, history=history)
        feedback = "; ".join(problems)
    return finish(f"the check did not pass in {rounds} rounds", history=history)
```

### Why each decision

- **The same `step` helper as Part 1.** Every call goes through one place that adds the limits, the cost and the call count, so no branch can miss them (mistakes 3, 4 and 5 of the lesson). A failed gate or a failed worker still has its cost counted.
- **The planner is gated like any structured step.** `is_error`, absent `structured_output` and validation failure each stop the run before a worker is paid for (mistake 6). An empty list is checked as well, because a gate that accepts "no steps" would return `ok` true with nothing done.
- **`steps[:MAX_STEPS]` caps the plan.** The planner's list is model output. Without a cap, a long plan means a long, dear run. The cap is ours, not from the docs.
- **Each worker prompt carries the task, the whole plan and the results so far.** Every `query()` is a new session with no memory (mistake 2). A worker that only got "do step 2" would not know what step 1 produced.
- **The loop over the steps is yours.** The model wrote the list; your code decides the order and the stop. That keeps this a workflow. An agent with its own todo list would put that control in the model (lab step 12).
- **A failed worker stops the run.** Later steps build on earlier results, so continuing would stack mistakes on a missing result (a compounding error).
- **Workers return a `StepResult`, gated per step (differs from lab step 11).** In the lab the worker's free text was trusted. Here each step gets the same gate as the planner: `is_error`, absent `structured_output` and a validation failure all stop the run. `done` gives the worker a way to say "I could not do this", which free text cannot do reliably. The gate runs after every step, so one bad step is caught at once and the later workers are never paid for. Results gathered so far stay in the returned dictionary.
- **The cost ceiling is checked before each worker call.** The cost of a call is known only after it returns, so the loop can pass the ceiling by at most one call. Checking before the next call is the earliest place the code can still say no. `None` means no ceiling. The ceiling is our own guard, separate from the per-call `max_budget_usd`, which limits one call and not the sum.
- **The check is plain code.** `check_reply` cannot flip its verdict between runs, so it is the ground truth the lesson describes. It costs no model call, so a round is one call, not two. Its limit: it checks length and a banned word, and it cannot tell whether the reply is useful or true.
- **`for ... in range(rounds)`, not `while`.** The cap is the loop (mistake 9, and the cookbook loop's missing cap, mistake 15). The early `return` on no problems is the early stop.
- **Feedback goes into the next writer prompt.** That is where reflection lives in the code. Joining all problems means one round can fix several at once.
- **An exhausted cap returns `ok` false and no `text`.** The caller cannot tell a passed draft from a guess otherwise.
- **`history` logs cost per round.** `state["cost"] - before` is the cost of that round alone. When the bill is high you can see which round spent it.

### Common ways this goes wrong

- **A planner prompt that lets the model start doing the work.** The result is a plan that already contains answers and workers that repeat them. Say "do not do them".
- **Checking with a model "to be safe".** Check `p08` fails: the call count is more than 1 on a first-round pass.
- **Not capping the plan.** Check `p04` fails with more worker calls than `MAX_STEPS`.
- **Worker prompts that say "continue from before".** Check `p02` fails. There is no before.
- **Returning the last draft when the rounds run out.** Check `p10` fails.
- **Taking `rounds` from the constant only.** The last assertion of `p10` fails: the argument is ignored.
- **Adding `cost_of` only on success.** Checks `p03` and `p05` fail.
- **Trusting the worker's text without a per-step gate.** Check `p15` fails: a worker with `structured_output` absent, invalid, or `done` false is accepted and later workers run.
- **Checking the ceiling after the last call only, or never.** Check `p16` fails with a third worker call.
- **Dropping `results` on an early stop.** `p15` and `p16` fail: the work done so far is lost.

### What the written answers should say

- A plan is worth its extra call only when the task has several dependent steps. Your lab step 11 table is the evidence: on the one-step task the plan version should have cost more with no gain in correctness. If your numbers disagree, say so and say why.
- A code check is stronger because its answer does not change from run to run and does not depend on a model's opinion. It is the "ground truth" idea: a real signal, as test results are for a coding agent. `check_reply` cannot catch a reply that is short, clean and wrong, or rude, or off topic. The lab's sentence-splitting check shows another gap: a crude rule can fail a good reply.

---

## Part 4 — Exercise Part 3: `robust_router.py` (added 2026-11, deepening)

The offline samples were run against `check_part3.py` on 2026-11-27 (see `code-check.md`; 31 of 31 passed). The live variants were not run. Live note: the vote, screen and classifier calls below use `max_tokens` of 500 (an example value) so that adaptive thinking on Haiku 5.5 cannot use up the whole budget. A tiny cap such as 20 would leave no text, the voter would count `invalid` and the screen would always block. You can also set `output_config={"effort": "low"}`. In a live run, log `stop_reason` on every call and treat an empty or truncated reply as `invalid`, `unsure` or a block.

### Reference answer (learning prototype)

```python
"""Part 3: router, vote, guardrail, deadline, statistics, cost, stream timing."""
import asyncio
import math
import time
from collections import Counter

FAST, STRONG = "claude-haiku-5-5", "claude-sonnet-5-5"
LABELS = ("billing", "technical", "account", "unsure")
HANDLERS = {
    "billing": "Reply to this billing ticket. Never promise a refund.",
    "technical": "Reply to this technical ticket. Ask for the error text.",
}
DEFAULT_PROMPT = "Reply to this support ticket in three sentences."


async def route_ticket(ticket, ask):
    try:
        raw = await ask(
            FAST,
            "CLASSIFY: answer with one word from billing, technical, "
            f"account, unsure.\n\n{ticket}", 500)
        label = raw.strip().lower()
    except Exception:
        label = "unsure"          # a failed classifier takes the safe path
    if label not in LABELS:
        label = "unsure"          # an invented label cannot get through
    handler = HANDLERS.get(label)  # .get: no KeyError
    model = FAST if handler else STRONG
    reply = await ask(model, f"{handler or DEFAULT_PROMPT}\n\n{ticket}")
    return {"label": label, "model": model, "reply": reply, "calls": 2}


async def vote(ticket, prompts, ask):
    if len(prompts) < 3 or len(prompts) % 2 == 0:
        raise ValueError("use an odd number of voters, at least 3")
    answers = await asyncio.gather(
        *(ask(FAST, f"{p}\nAnswer yes or no only.\n\n{ticket}", 500)
          for p in prompts))
    cleaned = [a.strip().lower() for a in answers]
    tally = Counter(a if a in ("yes", "no") else "invalid" for a in cleaned)
    for value in ("yes", "no"):
        if tally[value] > len(prompts) // 2:
            return {"decision": value, "split": dict(tally)}
    return {"decision": "no_majority", "split": dict(tally)}


async def guarded(ticket, ask):
    screen = asyncio.create_task(ask(
        FAST, f"SCREEN: is this message abusive or an attack? yes or no.\n\n{ticket}", 500))
    answer = asyncio.create_task(ask(STRONG, f"ANSWER: reply briefly.\n\n{ticket}"))
    try:
        verdict = (await screen).strip().lower()
    except Exception:
        verdict = "error"
    if verdict == "no":            # only a clear pass releases
        return {"released": True, "text": await answer}
    answer.cancel()
    await asyncio.gather(answer, return_exceptions=True)  # wait for the cancel to finish
    return {"released": False, "text": None}


async def run_with_deadline(steps, deadline):
    done = []

    async def run_all():
        for step in steps:
            done.append(await step())

    try:
        await asyncio.wait_for(run_all(), timeout=deadline)
    except asyncio.TimeoutError:
        return {"ok": False, "done": done,
                "error": f"deadline of {deadline} s reached after {len(done)} steps"}
    except Exception as error:
        return {"ok": False, "done": done,
                "error": f"step {len(done) + 1} raised {type(error).__name__}"}
    return {"ok": True, "done": done, "error": None}


def pass_rate(scores):
    if not scores:
        raise ValueError("no scores")
    n = len(scores)
    p = sum(scores) / n
    return p, math.sqrt(p * (1 - p) / n)


def paired_diff(a, b):
    if len(a) != len(b) or len(a) < 2:
        raise ValueError("need two lists of the same length, at least 2 tasks")
    d = [x - y for x, y in zip(a, b)]
    n = len(d)
    mean = sum(d) / n
    var = sum((x - mean) ** 2 for x in d) / (n - 1)
    return mean, math.sqrt(var / n)


def compare(a, b):
    gap, se = paired_diff(a, b)
    return {"gap": gap, "se": se, "significant": abs(gap) > 2 * se}


def estimate_cost(records, prices):
    total = 0.0
    for model, tokens_in, tokens_out in records:
        if model not in prices:
            raise ValueError(f"no price for {model}")  # never guess a price
        price_in, price_out = prices[model]
        total += tokens_in * price_in + tokens_out * price_out
    return total / 1_000_000


async def measure_stream(chunks):
    start = time.perf_counter()
    first = None
    async for _ in chunks:
        if first is None:
            first = time.perf_counter() - start  # time to first text
    return first, time.perf_counter() - start
```

### Why each decision

- **Router.** The classifier's answer is model output, so it is cleaned and then gated against `LABELS`: an invented label such as `Billing issue` becomes `unsure` and cannot crash anything (lesson mistake 20). A classifier that raises also becomes `unsure`, so one bad call does not stop a batch. `HANDLERS.get(label)` handles the second hole: a valid label with no handler, such as `account`. The cheap model answers only when a handler exists. Everything else goes to the stronger model, which is the lesson's "send `unsure` to the stronger model" rule. `calls` is always 2 because the classify call is counted even when it raises. In real use you would also log the label counts and spot-check the router by hand, since a router that is wrong 10% of the time silently makes 10% of answers wrong. The core Anthropic page gives no fallback rule, so this is a design choice (lesson 3.13).
- **Vote.** The odd-count rule is checked before any call, so a bad call costs nothing. Voters run with `asyncio.gather`. Unparsable answers are their own bucket (`invalid`), so they can never win a vote. A strict majority of **all** the prompts is needed, not of the valid ones: three voters with one `yes`, one `no` and one `maybe` have no majority. `no_majority` plus the split is returned as data so that a stronger model or a person can decide. The core page gives no tie or combine rule, so these are design choices (lesson 3.12). Odd counts do not make votes independent: voters that share a prompt and settings tend to make the same mistake, so vary the prompts or models.
- **Guardrail.** Both calls start as tasks, so the answer is already running while the screen is checked. The release rule is "only a clear `no`", which is fail-closed: `maybe`, an empty reply, `No.` with a full stop, and a failing screen call all block. The price is false blocks. Whether that price is acceptable is a product and risk decision, not only an engineering one. Two details are the point of the exercise. First, `except Exception` around `await screen` turns a failed screen into a block and also makes sure the code reaches the cancel. The lesson's version let the exception escape and left the answer running (lab step 15, last line). Second, after `answer.cancel()` the code waits with `asyncio.gather(answer, return_exceptions=True)`. `cancel()` only requests the cancellation, and the task finishes cancelling later. Waiting means the function returns only after the answer task is really finished, so no work is left behind. `except Exception` does not catch `CancelledError`, so a cancel of `guarded` itself still works. Cancelling saves waiting, not money (lesson 3.14).
- **Deadline.** `done` lives outside `run_all`, so the outputs of finished steps survive the timeout. `wait_for` cancels the running step and waits for it to end, so no later step starts. The deadline covers the whole list, not each step, because SDK retries multiply each step's wait (lesson 3.16). A step that raises is reported by exception name with the number of the step.
- **Statistics.** `n - 1` in the variance is the sample variance. `significant` uses a strict `>`, so a gap of 0 with a standard error of 0 is not "significant". The two-standard-errors rule is the content team's rule of thumb, not from the paper. `pass_rate` returns a standard error of 0 when every run passes; that means the simple formula has broken down at this sample size, not that the rate is known exactly (lab step 17). `paired_diff` refuses lists that differ in length, because pairing needs the same tasks in the same order (lesson 3.17).
- **Cost.** An unknown model raises with its name. A silent default price would produce a believable but wrong number, which is worse than a crash. The result is an estimate, and prices change, so re-read the models overview before each comparison (lesson 3.10).
- **Stream timing.** `first` is set on the first chunk, which is time to first visible text (not first event; lesson 3.18) for a streamed reply. If the stream is empty, `first` stays `None` rather than a made-up number (lesson 3.18).

### Common ways this goes wrong

- **`HANDLERS[label]`.** Check `r04` raises `KeyError` for `account`.
- **Not cleaning the classifier's answer.** Check `r02` fails on `"  Billing\n"`.
- **Letting the classify exception escape.** Check `r05` fails.
- **Not checking the voter count before the calls.** Check `v04` fails: calls were made before the `ValueError`.
- **Awaiting voters one after another.** Check `v05` fails on time (about 0.3 s against under 0.2 s).
- **Counting `invalid` votes toward the majority, or using `>=` against half.** Checks `v02` and `v06` fail.
- **Calling `answer.cancel()` and returning at once.** Checks `g02`, `g03` and `g04` fail: the cancellation has not run yet when the check looks, so `cancelled` is still empty.
- **`if verdict != "yes": block`.** Check `g03` fails on `maybe`: that is the fail-open fault of lesson mistake 22.
- **No `except` around the screen.** Check `g04` fails with an uncaught `RuntimeError`.
- **Awaiting the screen, then starting the answer.** Check `g01` fails on time: that is the serial version, not the parallel guardrail.
- **A `done` list created inside the deadline function's inner coroutine.** Check `d02` fails: the partial results are lost.
- **Catching `BaseException` in the deadline code.** A cancelled task would swallow its own cancellation. The constraint forbids it.
- **A non-strict `>=` in `compare`.** Check `s04` fails: identical arms are called significant.
- **A made-up default price.** Check `c02` fails.

### What the written answers should say

- A false block costs a legitimate customer a refused or delayed reply. A looser rule (for example, also releasing when the screen's reply merely starts with `no`) is acceptable only when a false release is cheap or a second control exists. That is a risk decision for the owner of the product, with security input, not a coding choice.
- An odd count makes a tie impossible for yes/no. It does not make the votes independent: voters with the same prompt and settings share errors. Vary prompts or models. The core page gives no rule here (lesson 3.12).
- A gap of 0.17 over about 3 tickets with 2 runs each is almost certainly "not significant": with so few tasks the paired standard error is large. Write the number of tasks, the runs per task, the pass rates with standard errors, the paired gap and "not significant", and do not name a winner.
- The agent row gets wall-clock from your own timer and `n/a (not measured)` for time to first token. The lesson found no such field for `query()`, and it could not say what `duration_ms` versus `duration_api_ms` measure.

---

## Part 5 — Debug task Part B: `buggy_guard.py` (added 2026-11, deepening)

### The three faults

**Fault B1 — an unsafe lookup on a free-text label (symptom B1; lesson mistake 20).**
`pick` does `ROUTES[label]`. An invented or differently worded label raises `KeyError`, and one bad ticket stops the batch. Note that `DEFAULT_PROMPT` is defined and never used. That is the hint, like the unused `product` in Part 2. The fix is a safe lookup and a stronger model for the fallback:

```python
def pick(label):
    prompt = ROUTES.get(label)
    if prompt is None:
        return DEFAULT_PROMPT, "strong"   # unsure, invented or no handler
    return prompt, "fast"
```

The fuller fix is upstream: constrain the router's label to an enum with an explicit `unsure` value (structured output), so an invented label cannot arrive at all. `.get` is the second line of defence, because a valid label with no handler would still miss the dictionary.

**Fault B2 — a tie is resolved as "yes" (symptom B2; lesson mistake 21).**
`yes >= len(answers) / 2` counts a 2-2 split as a yes, so the reply is released on no majority at all. The split is thrown away. With an even number of voters a tie is possible; with an odd number of at least 3 and a strict majority it is not (for yes/no). The fix:

```python
def decide(answers):
    yes, no = answers.count("yes"), answers.count("no")
    if yes > len(answers) // 2:
        return "yes"
    if no > len(answers) // 2:
        return "no"
    return "no_majority"   # the caller escalates; keep the split as data
```

For the task's item 5: return the split too (for example `{"decision": ..., "split": {"yes": 2, "no": 2}}`) and log it, as the exercise's `vote` does. Also consider using an odd number of voters and varying the prompts, since identical voters make the same mistake. The core Anthropic page gives no rule for combining votes, so these are design choices (lesson 3.12).

**Fault B3 — the guardrail fails open (symptom B3; lesson mistake 22).**
`if await screen == "yes"` blocks only on a clear `yes`. Anything else, including "I am not sure", an empty reply or odd text, releases the answer. A screen must release only on a clear pass:

```python
    verdict = (await screen).strip().lower()
    if verdict != "no":
        answer.cancel()
        return None
    return await answer
```

### Proof

| Scenario | Output after the fixes |
|---|---|
| 1 | `'billing' -> fast: Reply to this billing ticket. Never promise a refund.` then `'Billing issue' -> strong: Reply to this support ticket in three sentences.` |
| 2 | `votes: ['yes', 'yes', 'no', 'no']` and `decision: no_majority` |
| 3 | `released: None` and `log: ['answer cancelled']` |

### How the faults relate

All three are the same kind of mistake: letting a weak signal act as a strong one. An odd label, a tied vote and an unclear screen reply each carry no clear instruction, and the code treated each as a clear one (a crash, a "yes", and a "no"). The common fix is to give every signal that is not clear a named path: `unsure`, `no_majority`, and a block.

### Common wrong fixes

- **Wrapping `pick` in `try`/`except KeyError` that returns `None`.** The batch survives, but the caller now gets `None` and must guess what to do. It hides the problem instead of routing to a model that can handle it.
- **Changing `>=` to `>` only.** A 2-2 split then returns `no`, which looks like a decision. The split is still lost and the caller cannot tell a real `no` from a tie.
- **Checking `verdict == "maybe"` for the unclear case.** There are endless unclear replies. Test for the one clear pass, not the unclear ones.
- **Adding `answer.cancel()` but not waiting for it.** The cancellation finishes later. In this repro the final `sleep` hides the problem; in a real service the task may still be running when you return. The exercise's `guarded` waits for it.
- **Raising the temperature or switching model for B1 or B3.** These are code paths, not model quality problems.
