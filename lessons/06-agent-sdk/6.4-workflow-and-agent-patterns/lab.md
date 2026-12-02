Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.4 Guided lab — support triage as a fixed workflow and as an agent

**What you build:** the lesson's support-triage task, twice. First as a fixed chain with a gate. Then as a free-running agent. You measure both on cost, speed and correctness over several tickets and several runs. After that you build the other three workflow patterns (routing, parallel steps, a checker that reviews a writer) on the same tickets, and you break a few things on purpose so that you recognise each failure later.

**Time:** about 2 hours.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Every step from 1 to 10 calls a model, and calls are billed to your API key. Each single workflow step is capped with `max_budget_usd=0.10`, and each agent run with `max_budget_usd=0.25`. The lab makes about 40 single-step calls and 9 agent runs, so the worst case for the whole lab is about 6.25 USD (40 x 0.10 plus 9 x 0.25). A cap can be passed by a small amount, because the SDK's estimate can go over the value. We do not know the per-call cost. Step 1 prints it, so check that number before you run the later steps. The content team did not run the lab and did not apply a price table, so we cannot give you a measured figure. Your scripts print the SDK's cost estimate for every run. Watch those lines, and watch the usage page of your account. To spend less, set `RUNS = 1` in step 6. There is no mock route for this lab, because its purpose is to measure real runs. The exercise and the debug task do have free offline checks. Steps 11 to 13 (added 2026-11) have their own cost note at the start of step 11.

**Safety.** The agent version may use the `Read` tool. Run every script from the throwaway `work/lab/` folder you make in step 0, and nowhere else.

**Steps 14 to 19 (added 2026-11, deepening) run offline and are free.** They use stand-ins for the model and need only Python and `pydantic`. Each has an optional live variant with its own cost note.

**Run the lab outside the course workspace.** The "fixed workflow" here is built on `query()`, so each step is a full Claude Code agent loop, not a bare model call. The SDK may load project settings, memory files and skills from the folder you run in and from `~/.claude/`. The brief did not verify this (lesson section 4), so run outside the workspace to be safe. The course workspace has a `CLAUDE.md`. If you ran the lab inside it, that file could be loaded into every step and change cost and turns. So make the `work/` folder in step 0 somewhere outside the `Agentic_AI_engg` folder (for example `~/sdk-lab/`), and note that what else is read from `~/.claude/` is unverified here. You cannot remove every source of extra context, so the lab also has you print `num_turns` for every step, so that you can see it in the numbers.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. The SDK needs Python 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make the folders and a virtual environment (topic 1.1). Start from a folder OUTSIDE the `Agentic_AI_engg` workspace (for example `mkdir -p ~/sdk-lab && cd ~/sdk-lab`), so the workspace's `CLAUDE.md` is not loaded. The virtual environment sits outside `work/lab/`, the folder the agent works in.

   ```bash
   mkdir -p work/lab
   cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the SDK and Pydantic, and write down the SDK version you got.

   ```bash
   pip install claude-agent-sdk pydantic
   pip freeze | grep claude-agent-sdk
   ```

   The brief for this topic saw version 0.2.189 on 2026-11-25; yours may differ. The package is a 0.x version, so fields can change between releases. If a step below behaves differently from what this lab says, your version is the first thing to check.

4. Set `ANTHROPIC_API_KEY` in your shell, the way you learned in topic 1.6. Type the key in the shell only. Do not write it into any file. Do not put it in a `.env` file: the SDK does not load `.env` files.

5. Confirm the key is visible to Python, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

6. Go into the lab folder. Every later command is run from `work/lab/`.

   ```bash
   cd lab
   ```

7. Create the synthetic tickets. Save this as `make_tickets.py` and run it once.

   ```python
   """Create three synthetic support tickets. Run it again to reset them."""
   from pathlib import Path

   TICKETS = {
       "t1.txt": (
           "Hello, I was charged twice for my November subscription. The order "
           "number is ORD-1042. I want a refund for the second charge of 12.00 "
           "right now. This is the second time it has happened and I am very "
           "annoyed. Sam"
       ),
       "t2.txt": (
           "The mobile app closes by itself every time I open the Reports tab. "
           "I am on app version 4.2. I reinstalled it and it still happens. "
           "Priya"
       ),
       "t3.txt": (
           "Please change the email address on my profile from "
           "lee.old@example.com to lee.new@example.com, and correct the "
           "spelling of my surname to Wong. Lee"
       ),
   }

   # The known right answers. This is what makes correctness checkable.
   EXPECTED = {"t1.txt": "billing", "t2.txt": "technical", "t3.txt": "account"}

   if __name__ == "__main__":
       folder = Path(__file__).parent / "tickets"
       folder.mkdir(exist_ok=True)
       for name, text in TICKETS.items():
           (folder / name).write_text(text + "\n")
       print(f"Tickets ready: {folder}")
   ```

   ```bash
   python make_tickets.py
   ```

**You should see:** a Python version of 3.10 or higher, an install with no errors, a line like `claude-agent-sdk==0.2.x` (the brief saw 0.2.189 on 2026-11-25; yours may differ, and that is not a failure), `key set`, and `Tickets ready: ...`.

**Why:** the SDK reads `ANTHROPIC_API_KEY` from the process environment and bundles its own Claude Code binary, so nothing else needs installing. Each ticket has one known category. That gives you a pass/fail check in code, so "correctness" will be a number and not an opinion.

**Model.** The lab uses the alias `"sonnet"`, as the lesson does. Current API model IDs (`claude-haiku-5-5`, `claude-sonnet-5-5` and so on) are listed in lesson 3.10 and are used by the Client SDK steps. For the Agent SDK, keep the `"sonnet"` alias, because passing a full ID to the Agent SDK `model` option was not verified. If the SDK says the model is unknown, change the one `model=` line in `triage_lib.py`.

---

## Step 1 — One call, and look at what comes back

**Do this.** Save this as `triage_lib.py`. It is Part 1 of the lesson plus the `as_format` helper. You will add functions to this file in later steps. It never runs anything by itself.

```python
"""Shared code for the 6.4 lab. Learning prototype, not production."""
import asyncio
import time
from typing import Literal

from pydantic import BaseModel, ValidationError
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage

TURNS = []  # num_turns of every call made, so steps can print it

STEP_LIMITS = {"max_turns": 3, "max_budget_usd": 0.10}   # one workflow step
AGENT_LIMITS = {"max_turns": 8, "max_budget_usd": 0.25}  # one agent run


class Triage(BaseModel):
    category: Literal["billing", "technical", "account"]


class TriageReply(Triage):
    reply: str


async def run_step(prompt, **options):
    """Run one query() call. Return its ResultMessage, or None if it failed."""
    result = None
    try:
        async for message in query(
            prompt=prompt,
            options=ClaudeAgentOptions(model="sonnet", **options),
        ):
            if isinstance(message, ResultMessage):
                result = message
    except Exception as error:
        print(f"Call failed: {error}")
    if result is not None:
        TURNS.append(result.num_turns)
    return result


def cost_of(result):
    return (result.total_cost_usd or 0) if result else 0


def as_format(model_class):
    return {"type": "json_schema", "schema": model_class.model_json_schema()}
```

Two changes from the lesson: the limits live in two dictionaries at the top, so you can change them in one place, and `run_step` records each call's `num_turns` in the list `TURNS`. You will print that list in steps 2 and 6.

Now save this as `step1.py` and run it.

```python
import asyncio

from triage_lib import STEP_LIMITS, Triage, as_format, cost_of, run_step


async def main():
    with open("tickets/t1.txt") as f:
        ticket_text = f.read()
    result = await run_step(
        f"Classify this support ticket.\n\n{ticket_text}",
        output_format=as_format(Triage), **STEP_LIMITS,
    )
    if result is None:
        print("No ResultMessage. Read the 'Call failed' line above.")
        return
    print("subtype:          ", result.subtype)
    print("is_error:         ", result.is_error)
    print("num_turns:        ", result.num_turns)
    print("duration_ms:      ", result.duration_ms)
    print("structured_output:", result.structured_output)
    print("total_cost_usd:   ", result.total_cost_usd)
    print(f"cost_of:           ${cost_of(result):.4f} (estimate)")


asyncio.run(main())
```

```bash
python step1.py
```

**You should see:** `subtype: success`, `is_error: False`, a small `num_turns`, and `structured_output: {'category': 'billing'}`. `total_cost_usd` is a small number. It can be `None` on some setups, and then `cost_of` prints `$0.0000`.

**Why:** one `query()` call ends with one `ResultMessage`, and that message carries everything you will measure. `output_format` made the SDK return data that matches the `Triage` schema in `structured_output`. `cost_of` exists because `total_cost_usd` is optional in Python.

**Write down** the `num_turns` value. This is your **single-step value**: the turn count of one plain call with `output_format`. The lesson could not verify how many turns such a call uses. You will compare every workflow step against it.

**If something else happens**

- `subtype: error_max_turns`: the guess of 3 turns was too low for your SDK version. Change `"max_turns": 3` to `5` in `STEP_LIMITS` and run again.
- `subtype: error_max_budget_usd`: the 0.10 cap was too low for your setup. Raise `max_budget_usd` in `STEP_LIMITS` (and `AGENT_LIMITS` if agent runs stop the same way), then rerun. `cost_of` still reports what this result spent.
- `Call failed: ... Not logged in` or `Invalid API key`: the key is not in this shell's environment. Go back to step 0.
- `structured_output` is not a dictionary: note what it is. The lesson lists this as unverified. `Triage.model_validate(...)` in the next step is the real check.

---

## Step 2 — The fixed workflow: a chain with a gate

**Do this.** Add this function to the end of `triage_lib.py`. It is Part 2 of the lesson.

```python
async def fixed_workflow(ticket_text):
    # Step A: classify. Our code decides this step runs first.
    step_a = await run_step(
        f"Classify this support ticket.\n\n{ticket_text}",
        output_format=as_format(Triage), **STEP_LIMITS,
    )
    cost = cost_of(step_a)

    # Gate: plain code decides whether the chain continues.
    if step_a is None or step_a.is_error or step_a.structured_output is None:
        return None, cost
    try:
        category = Triage.model_validate(step_a.structured_output).category
    except ValidationError:
        return None, cost

    # Step B: reply. A new session, so the prompt carries everything.
    step_b = await run_step(
        f"Write a reply of at most three sentences to this {category} "
        f"support ticket.\n\n{ticket_text}",
        **STEP_LIMITS,
    )
    cost += cost_of(step_b)
    if step_b is None or step_b.subtype != "success":
        return None, cost
    return TriageReply(category=category, reply=step_b.result), cost
```

Save this as `step2.py` and run it.

```python
import asyncio
import time

from triage_lib import TURNS, fixed_workflow


async def main():
    with open("tickets/t1.txt") as f:
        ticket_text = f.read()
    start = time.perf_counter()
    answer, cost = await fixed_workflow(ticket_text)
    seconds = time.perf_counter() - start
    print("answer:", answer)
    print(f"seconds={seconds:.1f} cost=${cost:.4f} (estimate)")
    print("num_turns per step (A, B):", TURNS)


asyncio.run(main())
```

**You should see:** an answer with `category='billing'` and a short `reply`, then one line with the seconds and the cost. The cost is higher than the single call in step 1, because it is two calls added together.

**Why:** this is a workflow because you can point at the lines that say "now do step A" and "now do step B". The model fills in each step. It does not choose the order. The gate between the steps is ordinary code: it stops the chain when step A failed or returned data that does not validate. `cost += cost_of(step_b)` is there because each independent `query()` call reports only its own cost.

**Check the turns.** Compare each number in `num_turns per step` with your single-step value from step 1. Any step with a higher `num_turns` was not one plain call: the model took extra turns (for example it called a tool), and extra turns cost extra money. A workflow step built on `query()` is a whole agent loop with a fixed prompt, and it may also carry extra context from settings or memory files. That can weaken the claim that a fixed workflow is cheaper because its steps are fixed. Step 6 lets you test that claim with numbers. This lab does not set `tools=[]` to switch tools off for a no-tool step. Whether that works was not tested by the content team, so do not rely on it.

Read the reply. Did it promise a refund? Remember your answer for step 10.

---

## Step 3 — Prove that step B remembers nothing

**Do this.** Save this as `step3.py` and run it. It sends step B's prompt without the ticket text, the way a person would write it if they thought the two calls shared a conversation.

```python
import asyncio

from triage_lib import STEP_LIMITS, cost_of, run_step


async def main():
    result = await run_step(
        "Write a reply of at most three sentences to the billing support "
        "ticket above.",
        **STEP_LIMITS,
    )
    print("subtype:", result.subtype if result else None)
    print("reply:  ", result.result if result else None)
    print(f"cost=${cost_of(result):.4f} (estimate)")


asyncio.run(main())
```

**You should see:** a reply that is generic, or one that says it cannot see any ticket and asks for it. It does not mention a double charge, order ORD-1042 or Sam.

**Why:** each `query()` call starts a new session with no memory of earlier calls, unless you pass `continue_conversation=True` or `resume`. There is no "above". This is common mistake 2 in the lesson. In a fixed workflow, your code carries data from one step to the next by putting it in the next prompt.

---

## Step 4 — The agent, with its steps visible

**Do this.** Save this as `step4.py` and run it. It calls `query()` directly, so that you can print what the model does while it works. The printing part is adapted from the quickstart code you ran in 6.1.

```python
import asyncio

from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, ResultMessage

from triage_lib import AGENT_LIMITS, TriageReply, as_format


async def main():
    try:
        async for message in query(
            prompt=("Read the support ticket in tickets/t1.txt. Decide its "
                    "category and write a reply of at most three sentences."),
            options=ClaudeAgentOptions(
                model="sonnet",
                allowed_tools=["Read"],  # auto-approves Read; does not restrict
                output_format=as_format(TriageReply),
                **AGENT_LIMITS,
            ),
        ):
            if isinstance(message, AssistantMessage):
                for block in message.content:
                    if hasattr(block, "text"):
                        print(block.text)
                    elif hasattr(block, "name"):
                        if block.name == "StructuredOutput":
                            print("(StructuredOutput: added by the SDK, not a step)")
                        else:
                            print(f"Tool: {block.name}")
            elif isinstance(message, ResultMessage):
                print("subtype:          ", message.subtype)
                print("num_turns:        ", message.num_turns)
                print("structured_output:", message.structured_output)
                print(f"cost: ${message.total_cost_usd or 0:.4f} (estimate)")
    except Exception as error:
        print(f"Call failed: {error}")


asyncio.run(main())
```

**You should see:** at least one `Tool: Read` line, possibly some text from the model, a line about `StructuredOutput`, then `subtype: success` and a `structured_output` with a `category` and a `reply`. `num_turns` is higher than in step 1.

**Why:** you made ONE call and stated the goal, not the steps. The model decided to read the file, and decided when it was done. That is what makes this an agent. `StructuredOutput` is a tool you did not define. It appears in the message stream whenever `output_format` is set, so skip it when you count the agent's steps.

**Check two things the lesson could not verify**

- Did the agent find `tickets/t1.txt` from the relative path? If the answer talks about a missing file, you are not running from `work/lab/`.
- Do you see any `Tool:` line other than `Read`? `allowed_tools` only pre-approves tools. It does not restrict the agent to them. Write down what you see.

---

## Step 5 — One comparison, the lesson's way

**Do this.** Add this function to the end of `triage_lib.py`. It is the agent from Part 3 of the lesson.

```python
async def agent_version(ticket_path):
    run = await run_step(
        f"Read the support ticket in {ticket_path}. Decide its category "
        "and write a reply of at most three sentences.",
        allowed_tools=["Read"], output_format=as_format(TriageReply),
        **AGENT_LIMITS,
    )
    cost = cost_of(run)
    if run is None or run.is_error or run.structured_output is None:
        return None, cost
    try:
        return TriageReply.model_validate(run.structured_output), cost
    except ValidationError:
        return None, cost
```

Save this as `step5.py` and run it.

```python
import asyncio
import time

from triage_lib import agent_version, fixed_workflow

EXPECTED = "billing"


async def main():
    with open("tickets/t1.txt") as f:
        ticket_text = f.read()
    versions = [("workflow", fixed_workflow(ticket_text)),
                ("agent", agent_version("tickets/t1.txt"))]
    for name, run in versions:
        start = time.perf_counter()
        answer, cost = await run
        seconds = time.perf_counter() - start
        correct = answer is not None and answer.category == EXPECTED
        print(f"{name}: correct={correct} seconds={seconds:.1f} "
              f"cost=${cost:.4f} (estimate)")


asyncio.run(main())
```

**You should see:** two lines, one per version, each with `correct=True`, a number of seconds and a cost.

**Why:** both versions go through `run_step`, so they use the same model and report cost the same way. The timer wraps the whole run, which is what a user would wait. `correct` is a pass/fail check in code against a known answer. The agent's answer goes through the same gate as a workflow step: it gets no more trust.

Do not draw a conclusion yet. One run of each is not evidence.

---

## Step 6 — A fair comparison: three tickets, several runs

**Do this.** Save this as `step6.py` and run it. This is the most expensive step: with `RUNS = 2` it makes 12 single-step calls and 6 agent runs.

```python
import asyncio
import time

from make_tickets import EXPECTED
from triage_lib import TURNS, agent_version, fixed_workflow

RUNS = 2  # runs per ticket, per version. Set to 1 to spend less.


def read(ticket):
    with open(f"tickets/{ticket}") as f:
        return f.read()


async def measure(name, make_run):
    passed = total = 0
    cost = seconds = 0.0
    for ticket, want in EXPECTED.items():
        for _ in range(RUNS):
            TURNS.clear()
            start = time.perf_counter()
            answer, run_cost = await make_run(ticket)
            run_seconds = time.perf_counter() - start
            ok = answer is not None and answer.category == want
            print(f"  {name} {ticket}: correct={ok} "
                  f"seconds={run_seconds:.1f} cost=${run_cost:.4f} "
                  f"turns={TURNS}")
            passed += ok
            total += 1
            cost += run_cost
            seconds += run_seconds
    print(f"{name}: passed {passed} of {total}  total seconds={seconds:.1f}  "
          f"total cost=${cost:.4f} (estimate)\n")


async def main():
    await measure("workflow", lambda ticket: fixed_workflow(read(ticket)))
    await measure("agent", lambda ticket: agent_version(f"tickets/{ticket}"))


asyncio.run(main())
```

**You should see:** six lines and a summary for the workflow, then six lines and a summary for the agent. Each summary says `passed N of 6`.

**Now fill in this table in your notes**, from your own output.

| Version | Passed | Total cost (estimate) | Total seconds | Cheapest run | Dearest run | num_turns per step (list the values you saw) |
|---|---|---|---|---|---|---|
| workflow | of 6 | | | | | |
| agent | of 6 | | | | | |

For the workflow rows, compare each `turns=[...]` value with your single-step value from step 1. If any workflow step shows more turns than that value, it was not one plain call. Say so in your notes, because it means the "fixed steps" were not as cheap as the pattern promises. Each workflow line shows two numbers (step A, step B). Each agent line shows one, because the agent is one call.

**Why:** this is a fair comparison: same task, same model, same three tickets, the same number of runs. Correctness is "passed N of M". Cost is the sum of `total_cost_usd` over the runs, and it is labelled an estimate because the SDK computes it on your machine from a bundled price table. It is not billing data.

**What to look for.** The content team's expectation, which your numbers must confirm or contradict: on a task with known steps, the fixed workflow is cheaper and steadier. Compare the gap between the cheapest and dearest run for each version. If your numbers disagree with the expectation, trust your numbers and write one sentence on why you think it happened. Extra turns in the workflow steps, or extra context from a loaded settings or memory file, are two possible reasons. Your `num_turns` column tells you whether the first one applies.

---

## Step 7 — Hit a limit, and still read the cost

**Do this.** Save this as `step7.py` and run it. It gives the agent only one turn.

```python
import asyncio

from triage_lib import TriageReply, as_format, cost_of, run_step


async def main():
    run = await run_step(
        "Read the support ticket in tickets/t1.txt. Decide its category "
        "and write a reply of at most three sentences.",
        allowed_tools=["Read"], output_format=as_format(TriageReply),
        max_turns=1, max_budget_usd=0.25,
    )
    print("subtype:          ", run.subtype if run else None)
    print("is_error:         ", run.is_error if run else None)
    print("structured_output:", run.structured_output if run else None)
    print(f"cost=${cost_of(run):.4f} (estimate)")


asyncio.run(main())
```

**You should see:** `subtype: error_max_turns`, `is_error: True`, `structured_output: None`, and a cost above zero. You may also see a `Call failed:` line before them. That is fine: `run_step` kept the `ResultMessage` it received before the error was raised.

**Why:** a limit stops the run, and the `subtype` tells you which limit. The run produced no answer but it still spent money. Error results carry cost too, so `cost_of` is called on every result, whatever its subtype. If you read cost only inside an `if subtype == "success":` branch, this run would show as free. That is common mistake 4.

If the run ends with `success` instead, the agent finished in one turn on your SDK version. Write that down and move on.

---

## Step 8 — Routing

**Do this.** Add this to the end of `triage_lib.py`. `classify` is step A of the chain, pulled out into its own function. `PROMPTS` and `routed_reply` are from the lesson.

```python
async def classify(ticket_text):
    """Step A alone. Return (category or None, cost)."""
    step = await run_step(
        f"Classify this support ticket.\n\n{ticket_text}",
        output_format=as_format(Triage), **STEP_LIMITS,
    )
    cost = cost_of(step)
    if step is None or step.is_error or step.structured_output is None:
        return None, cost
    try:
        return Triage.model_validate(step.structured_output).category, cost
    except ValidationError:
        return None, cost


PROMPTS = {
    "billing": "Reply to this billing ticket. Never promise a refund.",
    "technical": "Reply to this technical ticket. Ask for the error text.",
    "account": "Reply to this account ticket. Never ask for a password.",
}


async def routed_reply(category, ticket_text):
    return await run_step(f"{PROMPTS[category]}\n\n{ticket_text}", **STEP_LIMITS)
```

Save this as `step8.py` and run it.

```python
import asyncio

from make_tickets import EXPECTED
from triage_lib import classify, cost_of, routed_reply


async def main():
    for ticket in EXPECTED:
        with open(f"tickets/{ticket}") as f:
            ticket_text = f.read()
        category, cost = await classify(ticket_text)
        if category is None:
            print(f"{ticket}: classify failed, nothing routed. cost=${cost:.4f}")
            continue
        reply = await routed_reply(category, ticket_text)
        cost += cost_of(reply)
        print(f"{ticket} -> {category}  cost=${cost:.4f} (estimate)")
        print("  ", reply.result if reply and reply.subtype == "success" else None)


asyncio.run(main())
```

**You should see:** three tickets, each sent to its own category. The billing reply does not promise a refund. The technical reply asks for the error text. The account reply does not ask for a password.

**Why:** routing is a classification step followed by a dictionary lookup. The lookup is the router, and it is a line of your code, so this is still a workflow. Each category gets its own specialised prompt. Compare the billing reply with the one from step 2, where every ticket got the same general instruction. `PROMPTS[category]` cannot fail with a `KeyError`, because `category` came through the gate and can only be one of the three `Literal` values.

---

## Step 9 — Parallel steps

**Do this.** Add this to the end of `triage_lib.py`. It is the lesson's sectioning example.

```python
TONE_PROMPT = "Is this ticket angry? Answer yes or no.\n\n"
FACTS_PROMPT = "List the order numbers in this ticket.\n\n"


async def parallel_checks(ticket_text):
    tone, facts = await asyncio.gather(
        run_step(TONE_PROMPT + ticket_text, **STEP_LIMITS),
        run_step(FACTS_PROMPT + ticket_text, **STEP_LIMITS),
    )
    return tone, facts, cost_of(tone) + cost_of(facts)
```

Save this as `step9.py` and run it. It runs the two checks in parallel, then the same two one after the other.

```python
import asyncio
import time

from triage_lib import (FACTS_PROMPT, STEP_LIMITS, TONE_PROMPT, cost_of,
                        parallel_checks, run_step)


async def main():
    with open("tickets/t1.txt") as f:
        ticket_text = f.read()

    start = time.perf_counter()
    tone, facts, cost = await parallel_checks(ticket_text)
    parallel_seconds = time.perf_counter() - start
    print("angry?       ", tone.result if tone else None)
    print("order numbers", facts.result if facts else None)
    print(f"parallel:   seconds={parallel_seconds:.1f} cost=${cost:.4f} (estimate)")

    start = time.perf_counter()
    tone = await run_step(TONE_PROMPT + ticket_text, **STEP_LIMITS)
    facts = await run_step(FACTS_PROMPT + ticket_text, **STEP_LIMITS)
    sequential_seconds = time.perf_counter() - start
    cost = cost_of(tone) + cost_of(facts)
    print(f"sequential: seconds={sequential_seconds:.1f} cost=${cost:.4f} (estimate)")


asyncio.run(main())
```

**You should see:** an answer of yes for the tone, the order number `ORD-1042`, and two timing lines. The parallel time should be clearly shorter than the sequential time, close to the time of the slower of the two calls. The two costs should be about the same.

**Why:** the two subtasks do not depend on each other, so neither has to wait. `asyncio.gather` (topic 1.4) starts both and waits for both. Parallel steps buy speed, not savings: you still pay for both calls. The subtasks are fixed in your code, which keeps this a workflow. If the two timings are close, run it once more. One timing proves little.

A caution for later: many calls at the same moment can hit rate limits (topic 2.4). Two is fine.

---

## Step 10 — A checker that reviews a writer

**Do this.** Add this to the end of `triage_lib.py`. It is the lesson's loop with three small changes: the rules and the cap are parameters, each round prints one line, and the verdict is validated inside `try`.

```python
class Verdict(BaseModel):
    passed: bool
    feedback: str


MAX_ROUNDS = 3  # added by us: without a cap this loop can run forever
RULES = "at most three sentences; no promise of a refund."


async def write_with_checker(ticket_text, rules=RULES, max_rounds=MAX_ROUNDS):
    feedback, cost = "none yet", 0.0
    for round_number in range(1, max_rounds + 1):
        writer = await run_step(
            f"Write a reply of at most three sentences to this ticket.\n\n"
            f"{ticket_text}\n\nFeedback to fix: {feedback}",
            **STEP_LIMITS)
        cost += cost_of(writer)
        if writer is None or writer.subtype != "success":
            return None, cost
        checker = await run_step(
            f"Check this reply. Rules: {rules}\n\n{writer.result}",
            output_format=as_format(Verdict), **STEP_LIMITS)
        cost += cost_of(checker)
        if checker is None or checker.is_error or checker.structured_output is None:
            return None, cost
        try:
            verdict = Verdict.model_validate(checker.structured_output)
        except ValidationError:
            return None, cost
        print(f"  round {round_number}: passed={verdict.passed} "
              f"feedback={verdict.feedback!r}")
        if verdict.passed:
            return writer.result, cost
        feedback = verdict.feedback
    return None, cost  # the cap ran out: report failure, do not guess
```

Save this as `step10.py`.

```python
import asyncio
import sys

from triage_lib import write_with_checker

PINEAPPLE = "the reply must contain the word PINEAPPLE."


async def main():
    with open("tickets/t1.txt") as f:
        ticket_text = f.read()
    mode = sys.argv[1] if len(sys.argv) > 1 else "a"
    if mode == "a":
        reply, cost = await write_with_checker(ticket_text)
    elif mode == "b":
        reply, cost = await write_with_checker(ticket_text, rules=PINEAPPLE, max_rounds=1)
    else:
        reply, cost = await write_with_checker(ticket_text, rules=PINEAPPLE, max_rounds=2)
    print("reply:", reply)
    print(f"cost=${cost:.4f} (estimate)")


asyncio.run(main())
```

Run it three ways.

```bash
python step10.py a
python step10.py b
python step10.py c
```

**You should see**

- **a:** one to three `round` lines. Ticket t1 demands a refund, so the writer may promise one in round 1. If it does, the checker fails it, and a later round passes. If round 1 passes, that is also a correct result. The reply printed at the end promises no refund.
- **b:** one `round 1: passed=False` line, then `reply: None`. The cost is above zero.
- **c:** `round 1: passed=False`, then most likely `round 2: passed=True` and a reply that contains PINEAPPLE. Its cost is about twice the cost of b.

**Why:** the checker's prompt lists the rules. Those are the clear evaluation criteria the pattern needs. The checker answers with a `Verdict`, so your code branches on `passed` and never has to read prose. Run b shows the cap: when the rounds run out, the function returns `None` and still reports what it spent. It does not return the last draft as if it had passed. Run c shows the feedback doing its job: the writer was never told the rule, and learned it only from the checker's feedback. It also shows the price: every round is two calls.

---

## Step 11 — Plan in code, then execute (added 2026-11)

**Cost — read this first.** This step makes real model calls. The most it can make is 14 calls with `RUNS = 1` (two tasks; the plan version makes a planner call plus up to 5 worker calls, the plain version makes 1 call). That is 12 planner and worker calls capped at 0.10 USD each, plus 2 plain calls capped at 0.25 USD each (the plain call uses the agent limits). The worst case is about 1.70 USD (12 x 0.10 plus 2 x 0.25). A cap can be passed by a small amount. We do not know the per-call cost. Step 1 prints it, so check that number before you run the later steps. Watch the printed estimates.

**Do this.** Add this to the end of `triage_lib.py`. It is the lesson's `plan_then_execute`, with the lab's `STEP_LIMITS` and one added `print` so that you can see the plan.

```python
class Plan(BaseModel):
    steps: list[str]


MAX_STEPS = 5  # added by us: cap the plan length


async def plan_then_execute(task):
    planner = await run_step(
        f"Break this task into at most {MAX_STEPS} short ordered steps. "
        f"Do not do them.\n\n{task}",
        output_format=as_format(Plan), **STEP_LIMITS)
    cost = cost_of(planner)
    if planner is None or planner.is_error or planner.structured_output is None:
        return None, cost
    try:
        steps = Plan.model_validate(planner.structured_output).steps[:MAX_STEPS]
    except ValidationError:
        return None, cost
    print(f"  plan: {steps}")
    done = []
    for number, step in enumerate(steps, start=1):
        worker = await run_step(
            f"Task: {task}\nPlan: {steps}\nResults so far: {done}\n"
            f"Now do step {number} only: {step}",
            **STEP_LIMITS)
        cost += cost_of(worker)
        if worker is None or worker.subtype != "success":
            return None, cost
        done.append(worker.result)
    return done, cost
```

Save this as `step11.py` and run it. It builds the plan version and a plain single call for two tasks: one with several dependent steps, one with a single step. The plain call is the baseline.

```python
import asyncio
import time

from triage_lib import (AGENT_LIMITS, TURNS, cost_of, plan_then_execute,
                        run_step)

RUNS = 1  # runs per task, per version. Raise it for a fairer comparison.

CHANGELOG = ("- Added dark mode to the settings screen.\n"
             "- Fixed the export button on the Reports page.\n"
             "- Login now remembers your email address.")

# (label, task, words the final text must contain)
TASKS = [
    ("several dependent steps",
     "Read this changelog, group the changes into 'new' and 'fixes', then "
     "write a friendly three-sentence release announcement that mentions "
     "every change. The final step must write the finished announcement."
     f"\n\n{CHANGELOG}",
     ["dark mode", "export", "login"]),
    ("one step",
     "Rewrite this sentence with the spelling fixed: 'Please recieve our "
     "apology.' Answer with the sentence only.",
     ["receive"]),
]


async def plain_call(task):
    run = await run_step(task, **AGENT_LIMITS)
    if run is None or run.subtype != "success":
        return None, cost_of(run)
    return run.result, cost_of(run)


async def plan_version(task):
    done, cost = await plan_then_execute(task)
    return (done[-1] if done else None), cost


async def main():
    for label, task, words in TASKS:
        print(f"Task: {label}")
        for name, make_run in [("plain", plain_call), ("plan", plan_version)]:
            for _ in range(RUNS):
                TURNS.clear()
                start = time.perf_counter()
                text, cost = await make_run(task)
                seconds = time.perf_counter() - start
                correct = text is not None and all(
                    w in text.lower() for w in words)
                print(f"  {name}: correct={correct} seconds={seconds:.1f} "
                      f"cost=${cost:.4f} (estimate) calls={len(TURNS)}")


asyncio.run(main())
```

```bash
python step11.py
```

**You should see:** for each task, a line for the plain call and a line for the plan version, plus a `plan: [...]` line before the plan version's numbers. On the several-steps task the plan has two to five steps and the plan version makes more calls than the plain one. On the one-step task the plan may be one or two steps. `calls` counts the calls that returned a result.

**Why:** the planner is one call that returns a list (structured output, as in step 1). The gate is the same gate as in step 2. Your code owns the loop over the steps, so it is still a workflow. Each worker call is a new session, so its prompt carries the task, the plan and the results so far (step 3 showed why). `calls` and `cost` show the price of the plan: one extra call, plus one call per step.

**Fill in this table from your own output.**

| Task | Version | Correct | Calls | Cost (estimate) | Seconds |
|---|---|---|---|---|---|
| several dependent steps | plain | | | | |
| several dependent steps | plan | | | | |
| one step | plain | | | | |
| one step | plan | | | | |

The content team's expectation, which your numbers must confirm or contradict: the plan costs more on both tasks, and it only earns that cost if it makes the several-steps task more correct. On the one-step task a plan has nothing to add (lesson mistake 16). With `RUNS = 1`, one result proves little. Raise `RUNS` to 3 if you want a fairer reading, and the worst-case cost rises with it. The correctness check is crude (it looks for words), so say in your notes what it cannot tell you.

---

## Step 12 — Watch the agent's own plan (added 2026-11)

**Cost — read this first.** Two model runs, each capped at 0.50 USD by `max_budget_usd`, so the worst case is about 1.00 USD for the step. We do not know the per-call cost. Step 1 prints it, so check that number before you run the later steps.

**Safety.** These scripts let the agent write files (`acceptEdits`). Run them only from an empty scratch folder, never from `work/lab/` itself.

```bash
mkdir -p plan_scratch
cd plan_scratch
```

### 12a — Todo tools

**Do this.** Save this as `step12.py` in `work/lab/` (one level up) and run it from inside `plan_scratch/`. It is the docs' todo-monitoring example, with `model="sonnet"` and a budget limit added by us, and a branch that prints `TodoWrite` calls.

```python
import asyncio

from claude_agent_sdk import (query, ClaudeAgentOptions, AssistantMessage,
                              ResultMessage, ToolUseBlock)


async def main():
    try:
        async for message in query(
            prompt=("Create a static website with a home page, an about page, "
                    "and a shared stylesheet, and track progress with todos"),
            options=ClaudeAgentOptions(
                model="sonnet", max_turns=15, max_budget_usd=0.50,
                permission_mode="acceptEdits",
                env={"CLAUDE_CODE_ENABLE_TODO_TOOLS": "1"}),
        ):
            if isinstance(message, AssistantMessage):
                for block in message.content:
                    if not isinstance(block, ToolUseBlock):
                        continue
                    if block.name == "TaskCreate":
                        print(f"+ {block.input.get('subject', '')}")
                    elif block.name == "TaskUpdate" and block.input.get("status"):
                        task_id = (block.input.get("taskId")
                                   or block.input.get("id")
                                   or block.input.get("task_id"))
                        if task_id:
                            print(f"  {task_id} -> {block.input['status']}")
                    elif block.name == "TodoWrite":
                        print("(TodoWrite call)")
            elif isinstance(message, ResultMessage):
                print("subtype:", message.subtype, "num_turns:", message.num_turns)
                print(f"cost: ${message.total_cost_usd or 0:.4f} (estimate)")
    except Exception as error:
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```

```bash
python ../step12.py
ls
cd ..
```

**You should see:** several `+ ...` lines (the agent writing its plan), then `... -> in_progress` and `... -> completed` lines as it works, then the result line, and a few new files from `ls`. If you see no `+` lines, the task tools were not on: check your SDK version and the `env` option (lesson mistake 17). You may see `TodoWrite` lines instead, which is the older tool for the same job. Write down which you saw.

**Why:** the todo list is the agent's plan, made visible. You did not write the plan and you cannot predict it, which is the difference from step 11, where your code owns the loop. `max_turns` can end the run early, and a single-shot `query()` raises after yielding an `error_max_turns` result, so the loop sits inside `try`/`except`.

### 12b — Plan mode, then switch to doing (optional)

**Do this.** Delete the files in `plan_scratch/` first, so that you can see what gets created. Save this as `step12b.py` in `work/lab/` and run it from inside `plan_scratch/` the same way. It is the docs' `set_permission_mode` example with `"default"` changed to `"plan"`. The docs do not show that combined example, so this step tests it for you.

```python
import asyncio

from claude_agent_sdk import (ClaudeSDKClient, ClaudeAgentOptions,
                              AssistantMessage, ResultMessage, ToolUseBlock)


async def show(client):
    async for message in client.receive_response():
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, ToolUseBlock):
                    print(f"Tool: {block.name}")
                elif hasattr(block, "text"):
                    print(block.text)
        elif isinstance(message, ResultMessage):
            print("subtype:", message.subtype)
            print(f"cost: ${message.total_cost_usd or 0:.4f} (estimate)")


async def main():
    try:
        async with ClaudeSDKClient(
            options=ClaudeAgentOptions(
                model="sonnet", permission_mode="plan",
                max_turns=10, max_budget_usd=0.50),
        ) as client:
            await client.query(
                "Plan a static website with a home page, an about page and a "
                "shared stylesheet. Show me the plan. Do not build it yet.")
            await show(client)
            print("--- switching to acceptEdits ---")
            await client.set_permission_mode("acceptEdits")
            await client.query("The plan is approved. Build it now.")
            await show(client)
    except Exception as error:
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```

```bash
python ../step12b.py
ls
cd ..
```

**You should see:** in the first half a plan in text and no files in `ls` yet; after the switch, tool lines for file writing and new files. If something different happens (an error, a different tool name, files in the first half), write it down. The content team could not check this combined flow.

Note on the first half: in plan mode, edits made with Claude's file tools go to the `canUseTool` callback, and step 12b passes no `canUseTool`. With no callback, an edit attempted during planning will not be approved (the docs do not say exactly how it ends). So a denial or error line in the first half is expected and is not a failure.

**Why:** plan mode is "Claude explores and plans", and edits go to your `canUseTool` callback. The switch is the "review the plan, then let it work" idea. Plan mode holds for subagents: a subagent set to `acceptEdits` would still plan only while the main session is in `plan` (lesson mistake 18).

---

## Step 13 — Reflection with a code check (added 2026-11)

**Cost — read this first.** At most 3 single-step calls for run a and 2 for run b, each capped at 0.10 USD, so about 0.50 USD in the worst case (caps can be passed slightly). We do not know the per-call cost. Step 1 prints it, so check that number before you run the later steps.

**Do this.** Add this to the end of `triage_lib.py`. It is the lesson's `code_check` and `reflect`, with the check passed in as a parameter and one printed line per round (problems and cost so far).

```python
def code_check(reply):
    problems = []
    if len([s for s in reply.split(".") if s.strip()]) > 3:
        problems.append("more than three sentences")
    if "refund" in reply.lower():
        problems.append("mentions a refund")
    return problems


async def reflect(ticket_text, check=code_check, rounds=3):
    feedback, cost = "none yet", 0.0
    for round_number in range(1, rounds + 1):
        writer = await run_step(
            f"Write a reply of at most three sentences to this ticket.\n\n"
            f"{ticket_text}\n\nFeedback to fix: {feedback}",
            **STEP_LIMITS)
        cost += cost_of(writer)
        if writer is None or writer.subtype != "success":
            return None, cost
        problems = check(writer.result)
        print(f"  round {round_number}: problems={problems} "
              f"cost so far=${cost:.4f} (estimate)")
        if not problems:  # stop early on PASS
            return writer.result, cost
        feedback = "; ".join(problems)
    return None, cost  # the cap ran out: report failure, do not guess
```

Save this as `step13.py`.

```python
import asyncio
import sys

from triage_lib import reflect


def pineapple_check(reply):
    return [] if "PINEAPPLE" in reply else ["the reply must contain the word PINEAPPLE"]


async def main():
    with open("tickets/t1.txt") as f:
        ticket_text = f.read()
    mode = sys.argv[1] if len(sys.argv) > 1 else "a"
    if mode == "a":
        reply, cost = await reflect(ticket_text)
    else:
        reply, cost = await reflect(ticket_text, check=pineapple_check, rounds=2)
    print("reply:", reply)
    print(f"cost=${cost:.4f} (estimate)")


asyncio.run(main())
```

```bash
python step13.py a
python step13.py b
```

**You should see**

- **a:** one to three `round` lines. Ticket t1 demands a refund, so a writer may mention one in round 1 and be sent back with the feedback `mentions a refund`. Look at your result: `code_check` is crude. It fails ANY use of the word "refund", even in "I cannot promise a refund", and it counts sentences by splitting on periods, so a reply that writes `12.00` may be counted as extra sentences. Note any round that failed for a bad reason.
- **b:** `round 1: problems=[...]`, most likely a second round that passes with PINEAPPLE (the writer learned the rule only from the feedback), or two failed rounds and `reply: None`. Either is a valid result. The cap and the cost are printed.

**Why:** the check is plain code, so its verdict cannot flip between runs. That is the "ground truth" idea: a real signal beats a model's opinion. The feedback string goes into the next writer prompt, which is where reflection lives in the code. Compare the cost of run a with step 10 run a: each round here is one call, not two, because there is no checker model. The price is that your rules must be expressible in code.

**Compare in your notes:** which of the two (step 10's model checker or this code check) caught a bad reply for the right reason, and which gave a false alarm?

---

## Steps 14 to 19 — Deepening (added 2026-11, deepening)

**Setup for these steps.** Work in `work/lab/` with the virtual environment active. You need Python 3.10 or later and `pydantic` (already installed in step 0). No API key and no Agent SDK are needed for the offline runs. The expected output of every offline step is shown, and it should match exactly, apart from the timing lines, which are rounded. The optional live variants need `pip install anthropic` and `ANTHROPIC_API_KEY` exported in your shell (never in a file). The offline samples were run on 2026-11-27 (see `code-check.md`; outputs matched). The live variants were not run by the content team.

The point of these steps: the lesson's Client SDK code (3.10 to 3.18) has failure modes that a happy-path run never shows. You provoke each one with a stand-in, so that you recognise it later.

---

## Step 14 — A Client SDK workflow, a safe router, and cost from tokens (added 2026-11, deepening)

**Do this.** Save this as `client_workflow.py`. It is the lesson's "route with a fallback" code, with one change: the `client` is passed in, so a stand-in can replace the real API. (Lesson 3.10 and 3.13.)

```python
"""Client SDK style workflow. The client is passed in so it can run offline."""
from typing import Literal

from pydantic import BaseModel

FAST, STRONG = "claude-haiku-5-5", "claude-sonnet-5-5"
# USD per million tokens (input, output). Haiku is printed as a "From" price.
PRICE = {FAST: (0.10, 0.50), STRONG: (2.0, 10.0)}


class Route(BaseModel):
    label: Literal["billing", "technical", "account", "unsure"]


PROMPTS = {
    "billing": "Reply to this billing ticket. Never promise a refund.",
    "technical": "Reply to this technical ticket. Ask for the error text.",
}


def make_triage(client):
    tokens = []  # (model, input_tokens, output_tokens)

    def call(model, prompt, max_tokens=400):
        m = client.messages.create(
            model=model, max_tokens=max_tokens,
            messages=[{"role": "user", "content": prompt}])
        tokens.append((model, m.usage.input_tokens, m.usage.output_tokens))
        return "".join(b.text for b in m.content if b.type == "text")

    def route(ticket):
        try:
            r = client.messages.parse(
                model=FAST, max_tokens=1000, output_format=Route,  # headroom for adaptive thinking
                messages=[{"role": "user", "content": f"Classify:\n{ticket}"}])
            tokens.append((FAST, r.usage.input_tokens, r.usage.output_tokens))
            return r.parsed_output.label
        except Exception:
            return "unsure"  # parse failure: take the safe path

    def triage(ticket):
        label = route(ticket)
        prompt = PROMPTS.get(label)          # .get: no KeyError on a bad key
        model = FAST if prompt else STRONG   # unsure or no handler: stronger model
        prompt = prompt or "Reply to this support ticket in three sentences."
        return label, model, call(model, f"{prompt}\n\n{ticket}")

    def cost_usd():  # an estimate: tokens times the price table
        return sum(i * PRICE[m][0] + o * PRICE[m][1]
                   for m, i, o in tokens) / 1_000_000

    return triage, cost_usd, tokens
```

Now save this as `step14.py`. `FakeClient` copies the shape of the two calls the lesson uses (`messages.create` and `messages.parse`), returns fixed token counts, and lets you script what the router "says".

```python
from collections import Counter
from types import SimpleNamespace as NS

from client_workflow import PROMPTS, make_triage


class FakeMessages:
    def __init__(self, labels):
        self.labels = list(labels)
        self.calls = []

    def parse(self, *, model, max_tokens, output_format, messages):
        self.calls.append(("parse", model))
        label = self.labels.pop(0)
        parsed = output_format(label=label)  # pydantic raises on an invented label
        return NS(usage=NS(input_tokens=100, output_tokens=10), parsed_output=parsed)

    def create(self, *, model, max_tokens, messages):
        self.calls.append(("create", model))
        return NS(usage=NS(input_tokens=200, output_tokens=50),
                  content=[NS(type="text", text=f"[{model}] reply")])


class FakeClient:
    def __init__(self, labels):
        self.messages = FakeMessages(labels)


fake = FakeClient(["billing", "unsure", "Billing issue", "account"])
triage, cost_usd, tokens = make_triage(fake)

labels = []
for n in range(1, 5):
    label, model, reply = triage(f"ticket {n}")
    labels.append(label)
    print(f"T{n} {label} {model}")
print("route counts:", dict(Counter(labels)))
print("API calls:", len(fake.messages.calls), "token records:", len(tokens))
print(f"cost=${cost_usd():.6f} (estimate)")

try:
    PROMPTS["Billing issue"]  # what a cookbook-style routes[key] would do
except KeyError as error:
    print("cookbook-style lookup raises KeyError", error)
```

```bash
python step14.py
```

**You should see**

```text
T1 billing claude-haiku-5-5
T2 unsure claude-sonnet-5-5
T3 unsure claude-sonnet-5-5
T4 account claude-sonnet-5-5
route counts: {'billing': 1, 'unsure': 2, 'account': 1}
API calls: 8 token records: 7
cost=$0.002790 (estimate)
cookbook-style lookup raises KeyError 'Billing issue'
```

**Why**

- T1: a valid label with a handler stays on the cheap model. T2: the router said `unsure`, so the stronger model answers. T3: the router returned the invented label `Billing issue`. The `Literal` rejects it, `route` catches the failure and returns `unsure`, and the stronger model answers. The workflow did not crash. T4: `account` is a valid label but has no entry in `PROMPTS`. `.get` returns `None`, so it also goes to the stronger model. A valid label with no handler is a gap that `routes[key]` would turn into a `KeyError`.
- The last line shows what the cookbook's `routes[route_key]` would do with the invented label: raise `KeyError`. (Lesson 3.11 and 3.13.)
- Cost is tokens times the price table. Work it out by hand: Haiku has 500 input and 80 output tokens, so (500 x 0.10 + 80 x 0.50) / 1,000,000 = 0.000090. Sonnet has 600 input and 150 output tokens, so (600 x 2 + 150 x 10) / 1,000,000 = 0.002700. The total is 0.002790. This is a self-computed estimate. Do not put it beside an Agent SDK `total_cost_usd` without a label (lesson mistake 19).
- Note "token records: 7" against "API calls: 8". The stand-in raised before any tokens were recorded for T3, so that call is missing from your tally. What the real `messages.parse` does on a validation failure was not read, and whether such a call is billed was not checked. Treat a tally built this way as possibly too low. (Content team's caution.)

**Try this.** Change the script so the router says `"technical"` for ticket 3. Predict the new route counts and whether the cost goes up or down, then run it. Cheap-model replies cost less than strong-model replies, so the cost should go down.

**Optional live variant (small cost).** Replace `FakeClient([...])` with `anthropic.Anthropic()` (after `pip install anthropic`, key in your shell) and send four real ticket texts. If every output hit its `max_tokens` cap, then at Haiku's listed "From" price this is about 2 US cents (4 replies of 400 output tokens at Sonnet's 10 USD per million is 0.016, plus 4 router calls of 1000 output tokens at Haiku's 0.50 is 0.002; input tokens add a little). The real price may be higher, so treat this as a lower bound and check the printed usage. The content team did not measure it. Haiku 5.5 thinking is adaptive (models overview) and the latency page says to leave room in `max_tokens` for thinking, so do not keep tiny caps: the router above already uses 1000, and the voter and screen caps in step 15 use 500 (example values). As an alternative, set `output_config={"effort": "low"}`. Log `stop_reason` on every call, and treat an empty or truncated reply as the `invalid` or `unsure` path. Whether `messages.parse` turns a `Literal` into an `enum` in the schema was not checked: print `Route.model_json_schema()` and look.

---

## Step 15 — Voting and a parallel guardrail, and where they break (added 2026-11, deepening)

**Do this.** Save this as `patterns_lib.py`. These are the lesson's `vote` and `guarded_answer`, with the `ask` function passed in so that a stand-in can replace the API. They are the lesson's versions on purpose: the exercise asks you to harden them. (Lesson 3.12 and 3.14.)

```python
"""The lesson's vote and guardrail, with ask() passed in. Learning prototype."""
import asyncio
from collections import Counter

FAST, STRONG = "claude-haiku-5-5", "claude-sonnet-5-5"


async def vote(ask, ticket, prompts):
    answers = await asyncio.gather(
        *(ask(FAST, f"{p}\nAnswer yes or no only.\n\n{ticket}", 500)
          for p in prompts))
    tally = Counter(a if a in ("yes", "no") else "invalid" for a in answers)
    top, n = tally.most_common(1)[0]
    if top != "invalid" and n > len(prompts) // 2:
        return top, dict(tally)
    return "no_majority", dict(tally)  # escalate; keep the split as data


async def guarded_answer(ask, ticket):
    screen = asyncio.create_task(ask(
        FAST, f"Is this message abusive or an attack? yes or no.\n\n{ticket}", 500))
    answer = asyncio.create_task(ask(STRONG, f"Reply briefly:\n\n{ticket}"))
    if await screen != "no":  # fail closed: only a clear "no" passes
        answer.cancel()
        return None
    return await answer
```

Save this as `step15.py`.

```python
import asyncio
import time

from patterns_lib import guarded_answer, vote


def scripted(answers, delays, log):
    """A stand-in for ask(). Votes are keyed V1, V2 ...; the screen prompt
    contains the word 'abusive'; anything else is the answer call."""
    async def ask(model, prompt, max_tokens=300):
        if prompt[:1] == "V":
            role = prompt.split(":")[0]
        else:
            role = "screen" if "abusive" in prompt else "answer"
        try:
            await asyncio.sleep(delays.get(role, 0))
        except asyncio.CancelledError:
            if role == "answer":
                log.append("answer cancelled")
            raise
        result = answers[role]
        if isinstance(result, Exception):
            raise result
        if role == "answer":
            log.append("answer finished")
        return result.strip().lower()
    return ask


async def show_vote(label, replies):
    prompts = [f"V{n}: question {n}" for n in range(1, len(replies) + 1)]
    keys = [p.split(":")[0] for p in prompts]
    ask = scripted(dict(zip(keys, replies)), {}, [])
    result = await vote(ask, "ticket text", prompts)
    print(f"{label}: {result}")


async def show_guard(label, screen_reply, screen_delay, answer_delay):
    log = []
    ask = scripted({"screen": screen_reply, "answer": "hello"},
                   {"screen": screen_delay, "answer": answer_delay}, log)
    start = time.perf_counter()
    try:
        out, note = await guarded_answer(ask, "ticket text"), ""
    except Exception as error:
        out, note = "n/a", f" escaped={error!r}"
    took = time.perf_counter() - start
    await asyncio.sleep(0.7)  # let any leftover task finish before we print the log
    print(f"{label} released={out!r} seconds={took:.1f} log={log}{note}")


async def main():
    await show_vote("3 voters, yes yes no  ", ["yes", "yes", "no"])
    await show_vote("3 voters, yes maybe no", ["yes", "maybe", "no"])
    await show_vote("4 voters, yes yes no no", ["yes", "yes", "no", "no"])
    await show_vote("3 voters, idk idk yes ", ["idk", "idk", "yes"])
    await show_guard("clear:  ", "no", 0.1, 0.3)
    await show_guard("flagged:", "yes", 0.2, 0.6)
    await show_guard("unclear:", "maybe", 0.2, 0.6)
    await show_guard("error:  ", RuntimeError("screen down"), 0.2, 0.6)


asyncio.run(main())
```

```bash
python step15.py
```

**You should see** (the `seconds` values are rounded; they should match)

```text
3 voters, yes yes no  : ('yes', {'yes': 2, 'no': 1})
3 voters, yes maybe no: ('no_majority', {'yes': 1, 'invalid': 1, 'no': 1})
4 voters, yes yes no no: ('no_majority', {'yes': 2, 'no': 2})
3 voters, idk idk yes : ('no_majority', {'invalid': 2, 'yes': 1})
clear:   released='hello' seconds=0.3 log=['answer finished']
flagged: released=None seconds=0.2 log=['answer cancelled']
unclear: released=None seconds=0.2 log=['answer cancelled']
error:   released='n/a' seconds=0.2 log=['answer finished'] escaped=RuntimeError('screen down')
```

**Why**

- Vote lines. A strict majority wins. An unparsable vote is its own value (`invalid`), so it can never win, and a split that has no majority comes back as `no_majority` with the tally kept as data. With four voters a 2-2 split has no majority: an even number of voters makes ties possible, which is why the lesson says to use an odd number for yes/no. The core page gives no rule for any of this, so these are design choices. (Lesson 3.12.)
- Guardrail lines. In `clear`, the screen takes 0.1 s and the answer 0.3 s, and the total is about 0.3 s, not 0.4 s: the two calls ran together. In `flagged` and `unclear`, the run ended at about 0.2 s, when the screen returned, and the answer task was cancelled instead of waited for. The `unclear` line is the fail-closed rule: anything other than a clear `no` blocks. Cancelling saves waiting, not money: you started both calls, so treat both as paid. (Lesson 3.14.)
- **The last line is a defect.** When the screen call itself raises, the exception escapes, which is not a release, but nothing cancels the answer task. It runs to the end (`answer finished`) and you pay for it. A cancelled-but-forgotten task is a leak of cost. This lesson code does not handle it. The exercise's Part 3 asks you to.

**Try this.** In `show_guard`, change the clear case so the screen replies `"No"` with a capital letter. Predict whether it is released, and why. (`scripted` lower-cases replies, as the lesson's `ask` does, so it is released. If your `ask` did not lower-case, a strict `!= "no"` would block it. Fail closed means a false block is possible. Which would you rather have?)

---

## Step 16 — Timeouts, retries, a deadline, and a step with side effects (added 2026-11, deepening)

**Do this.** Save this as `step16.py`. It makes no API calls. The two exception classes copy the parent-and-child shape the lesson describes (`APITimeoutError` is a subclass of `APIConnectionError`), as stand-ins. (Lesson 3.16.)

```python
import asyncio


class APIConnectionError(Exception):
    pass


class APITimeoutError(APIConnectionError):  # same family tree as in the SDK
    pass


def wrong_order(error):
    try:
        raise error
    except APIConnectionError:
        return "cannot reach the API"
    except APITimeoutError:   # never reached: the parent matched first
        return "timed out"


def right_order(error):
    try:
        raise error
    except APITimeoutError:
        return "timed out"
    except APIConnectionError:
        return "cannot reach the API"


print("wrong order:", wrong_order(APITimeoutError()))
print("right order:", right_order(APITimeoutError()))

# How long can one step wait before your code sees an error?
for timeout, retries in [(20, 2), (20, 0), (10, 1), (600, 2)]:
    attempts = retries + 1
    print(f"timeout={timeout} max_retries={retries} -> up to {timeout * attempts} s plus backoff")


# An overall deadline around the whole workflow, keeping partial results.
async def slow_step(n):
    await asyncio.sleep(0.1)
    return n


async def workflow(done):
    for n in range(1, 6):
        done.append(await slow_step(n))


async def main():
    done = []
    try:
        await asyncio.wait_for(workflow(done), timeout=0.25)
    except asyncio.TimeoutError:
        print("workflow deadline reached after steps:", done)


asyncio.run(main())

# A retry on a step with a side effect.
sent = []
tries = {"n": 0}


def flaky_send(to):
    sent.append(to)          # the side effect happens ...
    tries["n"] += 1
    if tries["n"] == 1:
        raise TimeoutError("the reply was lost")   # ... but the reply never arrives


def send_with_retry(to):
    for _ in range(2):
        try:
            return flaky_send(to)
        except TimeoutError:
            pass


send_with_retry("sam@example.com")
print("emails sent, plain retry:", sent)

# The receiver ignores a key it has already seen (content team's sketch).
seen, sent_once = set(), []
tries["n"] = 0


def server_send(to, key):
    if key not in seen:
        seen.add(key)
        sent_once.append(to)
    tries["n"] += 1
    if tries["n"] == 1:
        raise TimeoutError("the reply was lost")


def send_with_key(to, key):
    for _ in range(2):
        try:
            return server_send(to, key)
        except TimeoutError:
            pass


send_with_key("sam@example.com", "ticket-1042-reply")
print("emails sent, same key on every try:", sent_once)
```

```bash
python step16.py
```

**You should see**

```text
wrong order: cannot reach the API
right order: timed out
timeout=20 max_retries=2 -> up to 60 s plus backoff
timeout=20 max_retries=0 -> up to 20 s plus backoff
timeout=10 max_retries=1 -> up to 20 s plus backoff
timeout=600 max_retries=2 -> up to 1800 s plus backoff
workflow deadline reached after steps: [1, 2]
emails sent, plain retry: ['sam@example.com', 'sam@example.com']
emails sent, same key on every try: ['sam@example.com']
```

(With `max_retries=0` there is no retry, so the "plus backoff" words do not apply to that line. The loop prints them anyway; read it as "no backoff".)

**Why**

- The first two lines: if you catch the parent class first, a timeout is handled as a generic connection error, and the `APITimeoutError` branch can never run. List the subclass first. (Lesson mistake 23.)
- The table is the lesson's arithmetic: the SDK retries timeouts twice by default, so a 20 s timeout can take about 60 s, and the 10-minute default timeout can in principle mean 30 minutes. That is why the SDK retry setting multiplies your wait, and why you also wrap the whole workflow in a deadline. (Lesson mistake 24.) Backoff is on top.
- The deadline line: each step is 0.1 s, the deadline is 0.25 s, so two steps finish and the third is cancelled. Because `done` is built outside the awaited function, the partial results survive. If `done` were a local variable inside `workflow`, they would be lost.
- The retry lines: the first send happened but its reply was lost, so the plain retry sent the email twice. Retrying a step with a side effect is mistake 25. The second version sends the same key on every try and the receiver ignores a key it has seen. The lesson only says such steps "need an idempotency design first"; the key sketch is the content team's, and it works only if the receiving system honours the key.

**Optional live variant (should cost nothing, not verified).** With `pip install anthropic` and the key in your shell:

```python
import anthropic

client = anthropic.Anthropic(timeout=0.001, max_retries=0)
try:
    client.messages.create(model="claude-haiku-5-5", max_tokens=20,
                           messages=[{"role": "user", "content": "Say hi"}])
except anthropic.APIError as error:
    print(type(error).__name__, isinstance(error, anthropic.APIConnectionError))
```

The lesson says a timeout raises `APITimeoutError`, and that it is a subclass of `APIConnectionError`. You should see `APITimeoutError True`. A 1 ms timeout will almost certainly expire before a reply, so the call should be cancelled early. The content team did not check whether such a call is billed. If you see something else, write down what, and check the Python SDK page in `resources.md`.

---

## Step 17 — Is the gap real? Pass rates, paired differences (added 2026-11, deepening)

**Do this.** Save this as `step17.py`. The two functions are the lesson's (3.17 and its code in section 5). The scores are synthetic: per-task pass rates over 4 runs for 6 tasks.

```python
import math


def pass_rate(scores):                    # scores: list of 0/1 over runs
    n = len(scores)
    p = sum(scores) / n
    return p, math.sqrt(p * (1 - p) / n)  # rate and standard error


def paired_diff(a, b):                    # per-task pass rates, same task order
    d = [x - y for x, y in zip(a, b)]
    n = len(d)
    mean = sum(d) / n
    var = sum((x - mean) ** 2 for x in d) / (n - 1)
    return mean, math.sqrt(var / n)       # gap and its standard error


def verdict(gap, se):
    return "significant" if abs(gap) > 2 * se else "not significant"


p, se = pass_rate([1, 1, 1, 1, 0, 1, 1, 0, 1, 1])
print(f"pass rate p={p:.3f} se={se:.3f}")
p, se = pass_rate([1, 1, 1, 1])
print(f"all pass   p={p:.3f} se={se:.3f}")

workflow = [1.0, 0.75, 1.0, 0.5, 1.0, 0.75]
agent = [1.0, 0.5, 0.75, 0.5, 1.0, 0.75]
gap, se = paired_diff(workflow, agent)
print(f"workflow vs agent: gap={gap:.3f} se={se:.3f} -> {verdict(gap, se)}")

weak = [0, 0, 0, 0, 0.5, 0]
gap, se = paired_diff([1, 1, 1, 1, 1, 1], weak)
print(f"workflow vs weak:  gap={gap:.3f} se={se:.3f} -> {verdict(gap, se)}")
```

```bash
python step17.py
```

**You should see**

```text
pass rate p=0.800 se=0.126
all pass   p=1.000 se=0.000
workflow vs agent: gap=0.083 se=0.053 -> not significant
workflow vs weak:  gap=0.917 se=0.083 -> significant
```

**Why**

- 8 passes out of 10 runs is 0.800, and the standard error is the square root of 0.8 x 0.2 / 10, which is 0.126. That is a wide wobble: the true rate could plausibly be anywhere from about 0.55 to 1.0. Ten runs say little.
- `all pass`: when every run passes, the formula gives a standard error of 0. That does not mean you know the true rate exactly. It means this simple formula breaks down with so few runs. Do not report a standard error of 0 as certainty. (Content team's note on the formula.)
- Paired: the code subtracts the two arms on the same task, then works on the six differences (0, 0.25, 0.25, 0, 0, 0). Their mean is 0.083 and the standard error is 0.053. The gap is less than two standard errors, so it is "not significant": with this data you cannot tell it from noise. The two-standard-errors rule is the content team's rule of thumb, not from the paper. The paper recommends the paired standard error "wherever practicable". (Lesson 3.17.)
- The last line has a gap of 0.917 with a standard error of 0.083: far more than two standard errors, so it stands.

**Do this next.** In your notes, write the report line for your step 6 results: number of tasks, runs per task, pass rate with a standard error for each arm, the paired gap, and the words "not significant" if that is what the numbers say. With 3 tickets, expect "not significant" for most gaps. That is the honest result, not a failure.

---

## Step 18 — Time to first visible text versus wall clock (added 2026-11, deepening)

**Do this.** Save this as `step18.py`. `fake_stream` stands in for a streamed reply: the first text arrives after 0.2 s, and the whole reply takes 0.4 s. `measure_stream` is the logic of the lesson's `timed_step`, written to work on any stream of text. (Lesson 3.18.)

```python
import asyncio
import time


async def fake_stream():
    for delay in (0.2, 0.1, 0.1):
        await asyncio.sleep(delay)
        yield "word "


async def measure_stream(chunks):
    start = time.perf_counter()
    first = None
    async for _ in chunks:
        if first is None:
            first = time.perf_counter() - start   # first visible text
    return first, time.perf_counter() - start     # first visible text, wall clock


async def main():
    first, total = await measure_stream(fake_stream())
    print(f"first_text={first:.1f} s wall={total:.1f} s")
    print("agent arm: first_text=n/a (not measured), wall=measure it with a timer")


asyncio.run(main())
```

```bash
python step18.py
```

**You should see**

```text
first_text=0.2 s wall=0.4 s
agent arm: first_text=n/a (not measured), wall=measure it with a timer
```

**Why:** "First visible text" is the time until the first text appears. It is not the same as time to first event (lesson 3.18): label which one you report, and this script measures the text one. Wall-clock is the time until the whole run ends. A user who sees text arrive after 0.2 s feels a faster product than the 0.4 s total suggests. For a workflow step on the Client SDK you can measure both, because you can stream. For a `query()` agent run, the lesson found no first-text field, and `duration_ms` and `duration_api_ms` are on the result but the pages read do not say how they differ. So the agent row of your table gets wall-clock from your own timer and `n/a` for first visible text. Writing a first-text time you did not measure is lesson mistake 27.

**Optional live variant (tiny cost).** Replace `fake_stream()` with the lesson's `timed_step` from section 5 ("Timing TTFT on a workflow step"; that code measures first visible text) and run it once with `claude-haiku-5-5` and `max_tokens=300`. At most 300 output tokens at Haiku's "From" price of 0.50 USD per million is about 0.00015 USD, plus a few input tokens; if thinking is on, thinking tokens count too. The content team did not measure it. Run all arms at similar times, because latency varies with load.

---

## Step 19 — Test a tool the way the agent will meet it (added 2026-11, deepening)

**Do this.** The lesson says a bad tool description will make a good agent look bad, and that you should run many sample inputs through a tool before the comparison. Save this as `step19.py`. It tests the lookup logic that would sit inside a `get_ticket` tool, without any SDK. The wiring (`@tool`, `create_sdk_mcp_server`, the handler's return shape) is in lesson section 5, "A custom tool for the agent arm"; the handler return shape was not in the brief, so copy it from the custom tools page. (Lesson 3.15.)

```python
import re

TICKETS = {"T-100": "Charged twice in November.",
           "T-101": "App closes on the Reports tab."}


def lookup_ticket(ticket_id):
    """Return (ok, text). On error, say what failed and what to try."""
    if not re.fullmatch(r"T-[0-9]+", ticket_id):
        return False, f"Bad id {ticket_id!r}. Use the form T-100."
    if ticket_id not in TICKETS:
        return False, f"No ticket {ticket_id}. Known ids: T-100, T-101."
    return True, TICKETS[ticket_id]


for arg in ["T-100", "T-101", "t-100", "100", "T-999", "T-100; DROP"]:
    ok, text = lookup_ticket(arg)
    print(f"{arg} -> {'ok' if ok else 'error'}: {text}")
```

```bash
python step19.py
```

**You should see**

```text
T-100 -> ok: Charged twice in November.
T-101 -> ok: App closes on the Reports tab.
t-100 -> error: Bad id 't-100'. Use the form T-100.
100 -> error: Bad id '100'. Use the form T-100.
T-999 -> error: No ticket T-999. Known ids: T-100, T-101.
T-100; DROP -> error: Bad id 'T-100; DROP'. Use the form T-100.
```

**Why:** the pattern check (`fullmatch`) is the poka-yoke from the lesson: it makes a wrong argument impossible to act on, and the error text tells the model what failed and what to try, so a next turn can recover. `fullmatch` rejects the last input; `match` would have let the prefix through. A tool that raised an uncaught exception would return the raw message to the model and the loop would continue. Listing known ids in an error is fine for synthetic data; for real data, ask first whether the list leaks information (content team's advice).

**Do this next.** Add six more sample inputs of your own that a model might plausibly send (extra spaces, lower case, an id with a trailing newline). Predict each result before you run it. A dozen inputs is the lesson's rule of thumb for the check before the comparison. (Content team's advice, section 3.15.)

**What you now have.** Eight hand-built failure demonstrations (an invented label, a valid label with no handler, a tie, an unclear screen, a screen that raises, a catch-order bug, a lost reply, and a standard error of 0) that the lesson's happy path never shows. The exercise's Part 3 asks you to write code that handles all of them.

---

## Finish

1. Keep `triage_lib.py` and your step 6 table. Topic 6.5 turns that table into a decision record. Keep your step 11 table too (added 2026-11).
2. Leave the virtual environment with `deactivate` when you stop for the day.
3. Answer the "Explain it back" questions 1 to 7 in `lesson.md` section 9 (the first three, the fourth added 2026-11, and 5 to 7 added in the deepening), in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] A `ResultMessage` with `subtype`, `num_turns`, `structured_output` and `total_cost_usd`.
- [ ] A two-step chain whose cost is the sum of two calls.
- [ ] A second call that knew nothing about the first.
- [ ] An agent choosing to use `Read`, and the `StructuredOutput` tool you did not define.
- [ ] A results table: passed N of M, total cost labelled as an estimate, total seconds, for both versions.
- [ ] A run stopped by `max_turns` that still reported a cost.
- [ ] Three tickets routed to three different prompts.
- [ ] Two calls in parallel finishing sooner than the same two in sequence.
- [ ] A checker loop that stopped at its cap and returned `None`.
- [ ] (added 2026-11) A planner call returning a list that your code looped over, with the extra cost shown in a table for a task with several steps and one with a single step.
- [ ] (added 2026-11) The agent's own plan printed from `TaskCreate` or `TodoWrite` calls, and a note on whether plan mode followed by `acceptEdits` behaved as described.
- [ ] (added 2026-11) A reflection loop whose check is plain code, stopping early on a pass and at its cap.
- [ ] (step 14, deepening) A safe router: an invented label and a valid label with no handler both sent to the stronger model, with no crash.
- [ ] (step 15, deepening) A tie and an unclear screen reply: the tie returned `no_majority`, and the unclear screen blocked.
- [ ] (step 16, deepening) The catch order (`APITimeoutError` before `APIConnectionError`) and an overall deadline firing.
- [ ] (step 17, deepening) A paired standard error beside a pass rate, and a gap called "not significant".
- [ ] (step 18, deepening) Time to first visible text shown against wall-clock time, with each labelled.
- [ ] (step 19, deepening) Tool input tests: valid, malformed and trailing-newline ids, each predicted before the run.

**Notes to keep.** Your SDK version, the `num_turns` of a single step with `output_format`, whether the relative path worked, and any tool the agent used that was not in `allowed_tools`. The lesson lists all four as unverified. You have now checked them yourself.
