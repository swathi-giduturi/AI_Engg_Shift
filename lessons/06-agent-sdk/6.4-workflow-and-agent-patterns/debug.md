Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_pipeline.py`, `repro.py` and the outputs stated for them.

# 6.4 Debug task — the release-note pipeline

A colleague wrote a small workflow and says it is finished. It looks right and its code runs. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 40 minutes.

**Cost:** none. You do not need an API key or the SDK. The repro uses a fake runner and makes no model calls. You need Python 3.10 or later and `pydantic` (`pip install pydantic` in your virtual environment).

All data is synthetic.

---

## The code

The workflow takes one changelog entry. Step A names the product. A writer then drafts a one-line release note and a checker reviews it, in a loop.

Save this as `buggy_pipeline.py`.

```python
"""Release-note pipeline. Learning prototype."""
from pydantic import BaseModel, ValidationError

LIMITS = {"max_turns": 3, "max_budget_usd": 0.10}


class Verdict(BaseModel):
    passed: bool
    feedback: str


def as_format(model_class):
    return {"type": "json_schema", "schema": model_class.model_json_schema()}


def cost_of(result):
    if result is not None and result.subtype == "success":
        return result.total_cost_usd or 0
    return 0


async def release_note(entry, runner):
    """Return (note or None, cost). `runner` has the same shape as run_step."""
    cost = 0.0

    step_a = await runner(
        "Name the product this changelog entry is about. "
        f"Answer with the name only.\n\n{entry}",
        **LIMITS,
    )
    cost += cost_of(step_a)
    if step_a is None or step_a.subtype != "success":
        return None, cost
    product = step_a.result.strip()

    feedback = "none yet"
    while True:
        writer = await runner(
            "Write a one-line release note for the product named above. "
            f"Feedback to fix: {feedback}",
            **LIMITS,
        )
        cost += cost_of(writer)
        if writer is None or writer.subtype != "success":
            return None, cost

        checker = await runner(
            "Check this release note. Rules: one line; names the product."
            f"\n\n{writer.result}",
            output_format=as_format(Verdict),
            **LIMITS,
        )
        cost += cost_of(checker)
        if checker is None or checker.is_error or checker.structured_output is None:
            return None, cost
        try:
            verdict = Verdict.model_validate(checker.structured_output)
        except ValidationError:
            return None, cost

        if verdict.passed:
            return writer.result, cost
        feedback = verdict.feedback
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "The release note is useless. For the entry 'Added dark mode to the Orbit mobile app settings.' I got a reply that asks me which product and which change I mean. The checker said it was fine and the script finished normally."

**Symptom 2.** "A run failed and the script printed its cost as $0.0000. But our usage page shows that the run did spend money. Over a week, the cost figures from this script are well below what we were charged."

**Symptom 3.** "On one input the script never finished. The model kept being called, round after round, until someone stopped it. Nothing in the output said why, and the cost kept growing."

---

## Reproduce the symptoms offline (free)

Save this as `repro.py` in the same folder as `buggy_pipeline.py`.

```python
"""Reproduces the three symptoms with a scripted fake. No API calls, no cost."""
import asyncio
import sys
from types import SimpleNamespace

from buggy_pipeline import release_note

ENTRY = "Added dark mode to the Orbit mobile app settings."
scenario = sys.argv[1] if len(sys.argv) > 1 else ""
ledger = {"spent": 0.0, "calls": 0}


def reply(subtype="success", text=None, structured=None, cost=0.0):
    ledger["spent"] += cost
    return SimpleNamespace(subtype=subtype, is_error=subtype != "success",
                           result=text, structured_output=structured,
                           total_cost_usd=cost)


async def runner(prompt, **options):
    ledger["calls"] += 1
    if ledger["calls"] > 50:
        raise RuntimeError("Simulated runaway: 50 model calls in one run")
    if "Name the product" in prompt:
        if scenario == "2":
            return reply("error_max_turns", cost=0.07)
        return reply(text="Orbit", cost=0.01)
    if "Check this" in prompt:
        passed = scenario != "3"
        return reply(structured={"passed": passed, "feedback": "Too vague."}, cost=0.03)
    # The writer. It can only do good work if its prompt carries the facts.
    if "Orbit" in prompt and "dark mode" in prompt:
        return reply(text="Orbit now supports dark mode.", cost=0.02)
    return reply(text="Which product and change do you mean? Please share the details.",
                 cost=0.02)


if scenario not in ("1", "2", "3"):
    raise SystemExit("Usage: python repro.py 1|2|3")

note, cost = asyncio.run(release_note(ENTRY, runner))
print("note:", note)
print(f"reported cost: ${cost:.4f}")
print(f"actual spend:  ${ledger['spent']:.4f}")
print("requests made:", ledger["calls"])
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
```

**With the code as given**

| Scenario | What you see |
|---|---|
| 1 | `note: Which product and change do you mean? ...`, reported cost `$0.0600`, actual spend `$0.0600`, `requests made: 3` |
| 2 | `note: None`, reported cost `$0.0000`, actual spend `$0.0700`, `requests made: 1` |
| 3 | A traceback ending in `RuntimeError: Simulated runaway: 50 model calls in one run` |

The fake gives up after 50 requests so that scenario 3 ends. The real API would not.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_pipeline.py`. Change as little as you can. Do not rewrite the whole function.
3. Prove each fix by running the three scenarios again.

**When all three are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | `note: Orbit now supports dark mode.`, reported cost `$0.0600`, actual spend `$0.0600`, `requests made: 3` |
| 2 | `note: None`, reported cost `$0.0700`, actual spend `$0.0700`, `requests made: 1` |
| 3 | The run ends by itself with `note: None`, well before 50 requests, and no traceback. The reported cost equals the actual spend. |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. Scenario 3 ends with `note: None` and no explanation. Add one line to the function's result handling or to `repro.py` so that a person reading the output can tell that the rounds ran out. Say where you put it and why.

Then compare your work with `solution.md` (Part 2 there). Part B below is a separate task with 3 more faults and its own answers (Part 5 in `solution.md`).

---

## Part B — the router, the vote and the guardrail (added 2026-11, deepening)

A second colleague wrote three small helpers for the Client SDK workflow in lesson sections 3.12 to 3.14, and says they are finished. The code runs. It has **3 planted faults**, each matching a common mistake from `lesson.md` section 8 (mistakes 20 to 22). Symptoms only below; answers are in `solution.md`.

**Time:** about 30 minutes.

**Cost:** none. No API key, no SDK. A fake `ask` stands in for the model. You need Python 3.10 or later and nothing else. All data is synthetic.

### The code

Save this as `buggy_guard.py`.

```python
"""Router, vote and guardrail helpers. Learning prototype."""
import asyncio

ROUTES = {
    "billing": "Reply to this billing ticket. Never promise a refund.",
    "technical": "Reply to this technical ticket. Ask for the error text.",
}
DEFAULT_PROMPT = "Reply to this support ticket in three sentences."


def pick(label):
    """Return (prompt, model) for a label from the router."""
    return ROUTES[label], "fast"


def decide(answers):
    """Combine yes/no votes on the question: is this reply safe to send?"""
    yes = answers.count("yes")
    return "yes" if yes >= len(answers) / 2 else "no"


async def guarded_answer(ask, ticket):
    screen = asyncio.create_task(
        ask("fast", f"SCREEN: abusive? yes or no.\n\n{ticket}"))
    answer = asyncio.create_task(
        ask("strong", f"ANSWER: reply briefly.\n\n{ticket}"))
    if await screen == "yes":
        answer.cancel()
        return None
    return await answer
```

### The symptoms

**Symptom B1.** "The nightly batch stopped half way with a `KeyError`. The router had labelled one ticket `Billing issue`, which a human would call fine. The tickets after it were never processed."

**Symptom B2.** "We vote with four reviewers on whether a reply is safe to send. On a 2-2 split the reply was sent, and later judged unsafe. Nothing in the logs shows that the vote was split."

**Symptom B3.** "A message that the screening call did not clearly pass was answered anyway. The screening reply was 'I am not sure'. The customer got a full reply, and the screen's doubt was ignored."

### Reproduce the symptoms offline (free)

Save this as `repro_b.py` in the same folder.

```python
"""Reproduces the Part B symptoms with a scripted fake. No API calls, no cost."""
import asyncio
import sys

import buggy_guard as g

scenario = sys.argv[1] if len(sys.argv) > 1 else ""


def make_ask(screen_text, log):
    async def ask(model, prompt):
        role = "screen" if "SCREEN" in prompt else "answer"
        try:
            await asyncio.sleep(0.05 if role == "screen" else 0.2)
        except asyncio.CancelledError:
            if role == "answer":
                log.append("answer cancelled")
            raise
        if role == "screen":
            return screen_text
        log.append("answer finished")
        return "Sorry for the trouble, we are on it."
    return ask


async def guard(text):
    log = []
    out = await g.guarded_answer(make_ask(text, log), "ticket text")
    await asyncio.sleep(0.05)  # let a cancelled task finish
    print("released:", out)
    print("log:", log)


if scenario == "1":
    for label in ("billing", "Billing issue"):
        prompt, model = g.pick(label)
        print(f"{label!r} -> {model}: {prompt}")
elif scenario == "2":
    votes = ["yes", "yes", "no", "no"]
    print("votes:", votes)
    print("decision:", g.decide(votes))
elif scenario == "3":
    asyncio.run(guard("I am not sure"))
else:
    raise SystemExit("Usage: python repro_b.py 1|2|3")
```

Run each scenario:

```bash
python repro_b.py 1
python repro_b.py 2
python repro_b.py 3
```

**With the code as given**

| Scenario | What you see |
|---|---|
| 1 | The line `'billing' -> fast: Reply to this billing ticket. Never promise a refund.`, then a traceback ending in `KeyError: 'Billing issue'` |
| 2 | `votes: ['yes', 'yes', 'no', 'no']` and `decision: yes` |
| 3 | `released: Sorry for the trouble, we are on it.` and `log: ['answer finished']` |

### Your task

1. For each symptom, write one sentence that names the cause and the line responsible, before you change any code.
2. Fix the three faults in `buggy_guard.py` with the smallest changes you can. Do not rewrite the file.
3. Prove each fix by running the three scenarios again.

**When all three are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | The billing line, then `'Billing issue' -> strong: Reply to this support ticket in three sentences.`, and no traceback |
| 2 | `decision:` followed by a value that is neither `yes` nor `no`, which tells the caller that the vote has no majority |
| 3 | `released: None` and `log: ['answer cancelled']` |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. Scenario 2 shows the decision but not the split. Say what you would return or log so that the split is kept as data, and where you would put it.

Then compare your work with `solution.md`, Part 5.
