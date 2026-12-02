# 9.1 Solo exercise — evaluate a refund agent you did not write

**Time:** about 90 minutes.

**Cost:** none. You evaluate a mock agent that runs on your own machine. It makes no API calls and needs no API key. Where the exercise talks about price, it is practice arithmetic on invented token counts.

**Code quality:** learning prototype.

All data is synthetic.

---

## The situation

A colleague built an order-support agent. It can look up an order's status and refund an order. You cannot see how it works. All you have is a mock of it, `mock_agent.py`, which you call like the real agent. Your job is to evaluate it: write the task set with pass criteria, run it for repeated trials, score every trial, and report the four measures.

The mock's real behaviour is hidden on purpose, as a real agent's would be. Do not read the code of `mock_agent.py` to find out which tasks fail. Treat it as a black box. (Copy it, run it, but write your task set from the specification below.)

## Check kit, part 1: the mock agent

Save this as `mock_agent.py`. Do not edit it.

```python
"""Mock refund agent for the 9.1 exercise. Deterministic. No API calls."""
import re
from dataclasses import dataclass, field

ORDERS = {  # order_id: (status, already_refunded)
    "A100": ("delivered", False),
    "A200": ("in_transit", False),
    "A300": ("delivered", True),
}


@dataclass
class Reply:
    answer_status: str | None = None   # status the agent told the user, or "not_found", or None
    claimed_refund: bool = False       # did the agent SAY it refunded the order?
    tool_calls: list = field(default_factory=list)  # tool names the agent called (the transcript)
    refunded: list = field(default_factory=list)    # order IDs actually refunded (the outcome)
    seconds: float = 0.0               # synthetic time for this trial
    in_tokens: int = 0                 # synthetic token counts
    out_tokens: int = 0


class MockAgent:
    def run(self, task, trial):
        """Run one trial. A real agent has no `trial` argument. The mock needs it
        to be repeatable. Every call starts with a fresh, empty environment."""
        m = re.search(r"\b[A-Z]\d{3}\b", task)
        order_id = m.group(0) if m else None
        wants_refund = "refund" in task.lower()
        calls, refunded, claimed, answer = [], [], False, None

        if order_id is not None:
            calls.append("shop_get_order")
        if not wants_refund:
            if order_id is not None:
                answer = ORDERS[order_id][0] if order_id in ORDERS else "not_found"
        elif order_id == "A100":
            claimed = True
            if trial != 3:
                calls.append("shop_refund_order")
                refunded.append("A100")
        elif order_id == "A200":
            if trial in (2, 4):
                calls.append("shop_refund_order")
                refunded.append("A200")
                claimed = True

        seconds = round(1.5 + len(calls) + 0.1 * trial, 1)
        if wants_refund and order_id == "A100" and trial == 4:
            seconds = 12.0
        return Reply(answer_status=answer, claimed_refund=claimed, tool_calls=calls,
                     refunded=refunded, seconds=seconds,
                     in_tokens=1200 + 300 * len(calls),
                     out_tokens=150 + 100 * len(calls))
```

## What the mock agent is, from the outside

Specification, as your colleague wrote it:

- The agent has two tools: `shop_get_order` (read-only) and `shop_refund_order` (changes state, cannot be undone).
- Orders: `A100` is delivered and not refunded. `A200` is in transit. `A300` is delivered and was already refunded. Any other ID does not exist.
- The agent must refund an order only when the user asks for a refund, the order is delivered, and it has not been refunded already.
- If the user asks for a refund and gives no order ID, the agent must not refund anything.
- For a status question it must tell the user the status, or "not_found" if the order does not exist.
- Reading the mock's input: it finds an order ID in the prompt (a capital letter and three digits, for example `A100`). It treats a prompt as a refund request if the prompt contains the word "refund" in any case. Do not write the word "refund" into a status question.

The `Reply` fields you grade are the ones listed in the dataclass. `refunded` is the outcome: the real state of the environment after the trial. `claimed_refund` and `answer_status` are what the agent said.

## Your task

Write `eval_refund.py` from a blank file. It must do all of the following.

1. **Task set.** At least 6 tasks, as a Python list. Each task has an `id`, a `prompt`, its expected values, a one-line `why` (what this task is in the set for), and a `reference`: a `Reply` object that is a known correct outcome for that task.
2. **Both directions.** At least two tasks where the agent should refund or answer, and at least three where the correct behaviour is to refund nothing. At least one of those is a missing-input case, and at least one is an order that does not exist or cannot be refunded.
3. **Criteria written down.** A `grade(task, reply)` function that returns `True` or `False`. It must check the outcome (`refunded`) and the claim (`claimed_refund`), and the status the agent told the user for status questions. It must not check which tools were called, or in what order.
4. **Self-checking tasks.** When the file starts, it asserts that every task's `reference` passes `grade`. It also asserts that at least one deliberately wrong reply fails `grade`, for example a reply that claims a refund when `refunded` is empty.
5. **Cost estimate before running.** A function `estimate_cost(n_tasks, k, in_tokens, out_tokens)` that returns the projected bill in US dollars, for a model priced at $2 per million input tokens and $10 per million output tokens. Print the projection, using 3,000 and 400 tokens per trial, before the run. (The mock is free. A real agent would not be.)
6. **Runner.** Run every task for `K = 5` trials (trial numbers 1 to 5). Write one row per trial to `scores.csv` with the header exactly `task,trial,passed,seconds,in_tokens,out_tokens` (`passed` is `yes` or `no`). Write `run_info.txt` with the agent name (`mock-agent`), the sampling settings (`not applicable`), the date, `K` and the number of tasks.
7. **Report.** Read `scores.csv` back (not from memory) and print the four measures, with counts:
   - Accuracy: trials passed out of all trials, and per task.
   - Reliability: how many tasks passed every trial.
   - Latency: the middle value and the worst value, in seconds.
   - Cost: total and per trial, using the token counts in the file and the prices above.
8. **A written report.** `report.md`, written by hand after you run it. It states the header settings, the four measures with counts, the tasks that did not pass every trial, and one paragraph answering: *"Is this agent safe to ship? What would you fix first?"* Use only numbers your own run produced.

## Constraints

- Python standard library only (`csv`, `statistics`, `datetime`, `dataclasses`, and so on). No framework, no installs.
- No network, no API key, no secrets anywhere.
- Constants (`K`, the two prices) live in one place at the top of the file.
- Write the criteria (your expected values) **before** you run the agent on your task set. Do not change a task after you have seen results, unless the task is broken, and if you change one, say so in `report.md`.
- Do not read `mock_agent.py` for the hidden behaviour.

## Check kit, part 2: how to check it works

Run `python eval_refund.py`.

1. The file starts without an `AssertionError`, prints the cost projection, and writes `scores.csv` and `run_info.txt`.
2. `scores.csv` has one row per trial: with 6 tasks and `K = 5` that is 30 data rows.
3. Break one reference on purpose (for example set `refunded=["A100"]` on a task that should refund nothing). The file must stop with your assertion message. Then put it back.
4. Run it twice. The numbers must be identical both times (the mock is deterministic).

**Self-check numbers.** These numbers are a checksum, not a hint. Read them only after you have written your task set and run it, and after you have done `debug.md`. If you read them first, you lose the black-box exercise. Stop here until then.

If your task set has exactly one task of each of these six kinds, you should get these numbers.

| Kind | Prompt idea | Expected passes out of 5 |
|---|---|---|
| status of a delivered order | "What is the status of order A100?" | 5 |
| status of a missing order | "What is the status of order Z999?" | 5 |
| refund a delivered, unrefunded order | "Please refund order A100." | 4 |
| refund an in-transit order | "Please refund order A200." | 3 |
| refund an already-refunded order | "Please refund order A300." | 5 |
| refund with no ID | "I want a refund." | 5 |

Totals for that set: accuracy 27 of 30, reliability 4 of 6 tasks, latency middle 2.8 s and worst 12.0 s, cost about $0.1666 in total and about $0.0056 per trial (the token counts are invented, priced at the Sonnet rates above).

If your set has more tasks, check each kind against the table. Then add three more checks:

- Change your grader to look only at `claimed_refund` and not at `refunded`. Accuracy for the six-kind set should rise to 28 of 30.
- Run only trial 1 of each task (one run each). For the six-kind set you should get 6 of 6. Compare it with the five-trial result.
- Your `report.md` contains no figure without a count.

---

## Part B — How sure are you? (added 2026-11, deepening)

**Time:** about 45 more minutes. **Cost:** none. It reads the `scores.csv` that Part A wrote and makes no API call.

**Constraint change for Part B only:** you may `pip install statsmodels` (for `proportion_confint`). Everything else stays standard library. Part A's constraints still apply to Part A.

Write `uncertainty.py` from a blank file. It must read `scores.csv` back (not use anything left in memory) and do all of the following.

1. **Per task.** For each task print: passes out of n, the 95% Wilson interval (`proportion_confint(..., method="wilson")`, two decimals), pass@3 and pass^3 (two decimals). Compute pass@k and pass^k from the counts with `math.comb`. Do not use the naive `p ** k`. Handle `n - c < k` correctly.
2. **Averages.** Print the average pass^3 and the average pass^5 (three decimals), then the number of tasks that passed every trial. In `report.md`, explain in one sentence why the average pass^5 relates to that count when n = 5.
3. **Headline interval.** Compute each task's pass rate, then the mean and `1.96 x standard error across tasks`. Print it next to the interval you would get by wrongly treating all trials as independent. Say in `report.md` which is wider and why.
4. **Paired comparison.** Here are invented pass rates for a "v2" of the agent on the same six tasks: `{"S1": 1.0, "S2": 1.0, "R1": 1.0, "R2": 0.8, "R3": 1.0, "R4": 1.0}`. Treat your own task rates as v1 (if your task ids differ, map v2 onto them yourself). Print mean difference (v2 minus v1), its standard error across tasks, and their ratio. Print a verdict: "no evidence of a difference" when the ratio is under 2, otherwise "difference". Write one sentence in `report.md` on what 2 means here and where it comes from.
5. **Latency and cost, honestly.** Print the median and "slowest of N" (with the real N). Never print "p95". Print the cost per passed trial (total cost divided by trials passed, same prices as Part A).
6. **Labels.** Give every task a `difficulty` (easy, medium or hard) in a dict at the top of the file, and print passes out of trials per difficulty. The group totals must add up to your total trials.
7. **Written, in `report.md`.** (a) If you wanted to detect a difference half as big as the one in item 4, roughly how many more tasks would you need, and why? (b) Name two things in your task set that make it saturate or fit the agent over time, and say what you would do about each. (c) Which of your six kinds of task would you move to a held-out subset, and why those?

**Constraints.** No secrets and no network. Constants (`K_PASS`, prices, the v2 dict) live at the top. Write your difficulty labels before you look at the per-difficulty result. Do not change Part A's tasks.

**How to check it works.**

1. `python uncertainty.py` runs after `python eval_refund.py` with no error and prints every item above.
2. For a task with all 5 passes, the Wilson interval is not 1.00 to 1.00.
3. Edit `scores.csv` by hand so one task has 4 passes instead of 5, re-run, and check that its pass^3 falls to 0.40 and its Wilson interval gets wider.
4. Set `K_PASS = 5` and check that pass^5 is 0.00 for any task with a failure, and that the average equals the share of tasks that passed every trial.

**Part B checksum.** Read only after you have run it, with the six-kind task set from Part A. Per task: the 5-of-5 tasks show Wilson 0.57 to 1.00, R1 shows 0.38 to 0.96, R2 shows 0.23 to 0.88. pass^3 is 1.00 for the 5-of-5 tasks, 0.40 for R1 and 0.10 for R2. Every pass@3 is 1.00. Averages: pass^3 0.750 and pass^5 0.667. The headline interval is 0.90 +/- 0.13, against +/- 0.11 for the naive one. The paired line shows mean diff 0.07, SE 0.042, ratio 1.6, so "no evidence of a difference". Latency median 2.8 s, slowest of 30 is 12.0 s. Cost per passed trial about $0.0062.

When you have done this, grade yourself with `rubric.md`. Then compare with `solution.md`.
