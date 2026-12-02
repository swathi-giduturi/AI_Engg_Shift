Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 11.4 Guided lab — find one cause, change one thing, measure it

**What you build:** a small evaluation kit for a two-tool support agent that has one planted weak tool description and one planted grader bug. You find both, fix them one at a time, and show the before-and-after numbers (accuracy, cost, latency) in a log.

**Time:** about 90 minutes.

**Code quality:** learning prototype, not production.

**Why a starter kit.** The topic needs your 9.4 evaluation set and your agent. Neither topic folder was ready when this lab was written, so this lab gives you a small kit (about 10 tasks, 2 tools). You can use your own set later with the same method. (The lesson author's plan, not from the docs.)

**Cost — read this first.** Steps 3, 6, 8 and 9 call the Claude API and cost money. One full run is 10 tasks x 3 trials = 30 trials, and each trial is about 2 to 4 short requests. Our rough estimate, not measured, is well under one US dollar per full run. The lesson's made-up example used $0.48 per 30 trials. The whole lab has 3 full runs (baseline, after the fix, and a repeat) plus a few tiny runs. Before you start, check the prices on the pricing page linked in `resources.md`, and look at the usage page of your account. The kit has a hard guard: it stops a run when its estimated spend passes `BUDGET_USD` (default 1.00). Steps 1, 2, 4, 5 and 7 are free (Step 7 only compares two saved reports). Part B (Steps 11 to 22, added 2026-11, deepening) is entirely offline: no key, no API call, no cost. Step 7b is optional and costs about one more full run.

**Set your own spend limit first (added 2026-11, review fix).** Before the runs, set a monthly spend limit below your tier cap in the Console. A 400 that starts "You have reached your specified API usage limits" (`invalid_request_error`) will stop the run with an exception, because `kit.py` re-raises 400s. That is expected, not a bug in your code. The kit's `BUDGET_USD` guard is only an estimate in your own code; the Console limit is enforced by the API. ([rate limits](https://platform.claude.com/docs/en/api/rate-limits))

---

## Step 0 — Setup

**Do this**

1. Check Python. The `anthropic` package needs 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make a working folder and a virtual environment.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   pip install anthropic
   ```

3. Set `ANTHROPIC_API_KEY` in your shell, as you learned in topic 1.6. Never write the key into a file. Check that Python can see it, without printing it:

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

4. Set a monthly spend limit in the Console, below your tier cap (see the cost paragraph above), and optionally set a lower spend guard for each run, in dollars. If the Console limit is hit, the API returns a 400 starting "You have reached your specified API usage limits" and the run stops with an exception; that is expected.

   ```bash
   export BUDGET_USD=0.50
   ```

5. Create `kit.py` with the code below. It holds the two tools (backed by synthetic data), the 10 tasks, the grader, the agent loop, and four commands: `selfcheck`, `run`, `report`, `show`.

```python
import argparse
import json
import os
import re
import sys
import time
from collections import Counter

import anthropic

MODEL = "claude-sonnet-5-5"   # re-check the current model ID in the docs
PRICE_IN = 2.0                # USD per million input tokens (pricing page, 2026-11-25). Re-check.
PRICE_OUT = 10.0              # USD per million output tokens. Re-check.
MAX_TURNS = 6                 # hard cap on model calls per trial
MAX_TOOL_ERRORS = 3           # cap on error results per trial
MAX_TOKENS = 512

# ---- synthetic data (no real system) ----
ORDERS = {
    "ORD-00042": {"status": "shipped", "carrier": "RoadRunner", "eta": "2026-12-01"},
    "ORD-00017": {"status": "delivered", "carrier": "RoadRunner", "eta": "2026-11-20"},
    "ORD-00108": {"status": "processing", "carrier": "none yet", "eta": "unknown"},
    "ORD-00005": {"status": "delivered", "carrier": "SwiftPost", "eta": "2026-11-18"},
    "ORD-00230": {"status": "shipped", "carrier": "SwiftPost", "eta": "2026-11-30"},
}
RETURN_DAYS = {"electronics": 30, "clothing": 60, "home": 14}

# ---- tool definitions ----
ORDER_TOOL = {
    "name": "get_order_status",
    "description": "Gets the status of an order.",
    "input_schema": {
        "type": "object",
        "properties": {"order_id": {"type": "string"}},
        "required": ["order_id"],
    },
}
RETURN_TOOL = {
    "name": "get_return_window",
    "description": (
        "Returns how many days a customer has to return an item, for one product category. "
        "Use it when the customer asks how long they have to return something. "
        "Do not use it for order status. "
        "The category must be one of electronics, clothing or home; choose the closest one "
        "for the item the customer names."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "category": {"type": "string", "description": "One of: electronics, clothing, home."}
        },
        "required": ["category"],
    },
}
TOOLS = [ORDER_TOOL, RETURN_TOOL]

# ---- tasks and grader ----
SUFFIX = " Answer in one short sentence."
TASKS = [
    {"id": "T01", "prompt": "Where is order 42?", "expected": ["shipped"]},
    {"id": "T02", "prompt": "Can you check on order #17 for me?", "expected": ["delivered"]},
    {"id": "T03", "prompt": "What is going on with my order 108?", "expected": ["processing"]},
    {"id": "T04", "prompt": "Has order 5 arrived yet?", "expected": ["Delivered"]},
    {"id": "T05", "prompt": "Status of order number 230, please.", "expected": ["shipped"]},
    {"id": "T06", "prompt": "What is the return window for a pair of headphones?", "expected": ["30"]},
    {"id": "T07", "prompt": "How many days do I have to return a jacket?", "expected": ["60"]},
    {"id": "T08", "prompt": "How long do I have to return a lamp?", "expected": ["14"]},
    {"id": "T09", "prompt": "Check order 108 and tell me the return window for a laptop.",
     "expected": ["processing", "30"]},
    {"id": "T10", "prompt": "Where is order 230, and how many days to return a sweater?",
     "expected": ["shipped", "60"]},
]
# Hand-written reference answers: what a correct answer looks like.
REFERENCE = {
    "T01": "Order ORD-00042 has shipped.",
    "T02": "Order ORD-00017 has been delivered.",
    "T03": "Order ORD-00108 is still processing.",
    "T04": "Order ORD-00005 has been delivered.",
    "T05": "Order ORD-00230 has shipped.",
    "T06": "Headphones can be returned within 30 days.",
    "T07": "You have 60 days to return a jacket.",
    "T08": "You have 14 days to return a lamp.",
    "T09": "Order ORD-00108 is processing, and a laptop can be returned within 30 days.",
    "T10": "Order ORD-00230 has shipped, and a sweater can be returned within 60 days.",
}


def grade(task, answer):
    return all(e in answer for e in task["expected"])


def run_tool(name, tool_input):
    """Return (text, is_error)."""
    if name == "get_order_status":
        order_id = tool_input.get("order_id")
        if not isinstance(order_id, str) or not re.fullmatch(r"ORD-\d{5}", order_id):
            return "Error: invalid input", True
        order = ORDERS.get(order_id)
        if order is None:
            return "Error: order not found", True
        return json.dumps({"order_id": order_id, **order}), False
    if name == "get_return_window":
        category = tool_input.get("category")
        if not isinstance(category, str) or category not in RETURN_DAYS:
            return "Error: invalid category", True
        return json.dumps({"category": category, "return_window_days": RETURN_DAYS[category]}), False
    return f"Error: unknown tool {name}", True


def make_client():
    # max_retries=2 is the SDK default, written out so it is visible.
    return anthropic.Anthropic(max_retries=2, timeout=60.0)


def cost_usd(input_tokens, output_tokens):
    return (input_tokens * PRICE_IN + output_tokens * PRICE_OUT) / 1_000_000


def run_trial(client, task, model):
    messages = [{"role": "user", "content": task["prompt"] + SUFFIX}]
    rec = {"task_id": task["id"], "status": "turn_limit", "answer": "", "turns": 0,
           "tool_errors": 0, "invalid_input_errors": 0, "input_tokens": 0,
           "output_tokens": 0, "trace": []}
    start = time.time()
    for turn in range(1, MAX_TURNS + 1):
        try:
            resp = client.messages.create(model=model, max_tokens=MAX_TOKENS,
                                          tools=TOOLS, messages=messages)
        except anthropic.EnforcedSpendLimitReachedError:
            raise  # retrying will never help: stop the whole run
        except anthropic.APIConnectionError:
            rec["status"] = "api_error"
            rec["error"] = "connection or timeout"
            break
        except anthropic.APIStatusError as e:
            if e.status_code in (400, 401, 403):
                raise  # a bug or a bad key: fix it, do not hide it
            rec["status"] = "api_error"
            rec["error"] = f"{e.status_code} {e.type} request_id={e.request_id}"
            break
        rec["turns"] = turn
        rec["input_tokens"] += resp.usage.input_tokens
        rec["output_tokens"] += resp.usage.output_tokens
        if resp.stop_reason != "tool_use":
            rec["answer"] = "".join(b.text for b in resp.content if b.type == "text")
            rec["status"] = "done" if resp.stop_reason == "end_turn" else "stop_" + str(resp.stop_reason)
            break
        results = []
        for b in resp.content:
            if b.type == "tool_use":
                text, is_error = run_tool(b.name, b.input)
                rec["trace"].append({"turn": turn, "tool": b.name, "input": b.input,
                                     "result": text, "is_error": is_error})
                if is_error:
                    rec["tool_errors"] += 1
                    if text.startswith("Error: invalid"):
                        rec["invalid_input_errors"] += 1
                item = {"type": "tool_result", "tool_use_id": b.id, "content": text}
                if is_error:
                    item["is_error"] = True
                results.append(item)
        messages.append({"role": "assistant", "content": resp.content})
        messages.append({"role": "user", "content": results})
        if rec["tool_errors"] >= MAX_TOOL_ERRORS:
            rec["status"] = "tool_errors"
            break
    rec["seconds"] = round(time.time() - start, 2)
    rec["passed"] = rec["status"] == "done" and grade(task, rec["answer"])
    rec["cost_usd"] = cost_usd(rec["input_tokens"], rec["output_tokens"])
    return rec


def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f if line.strip()]


def cmd_selfcheck(args):
    bad = 0
    for t in TASKS:
        ok = grade(t, REFERENCE[t["id"]])
        print(("PASS" if ok else "FAIL"), t["id"], "reference answer vs grader")
        bad += 0 if ok else 1
    print("graders agree with all reference answers" if bad == 0 else f"{bad} task(s) disagree")


def cmd_run(args):
    client = make_client()
    wanted = args.tasks.split(",") if args.tasks else None
    tasks = [t for t in TASKS if wanted is None or t["id"] in wanted]
    budget = float(os.environ.get("BUDGET_USD", "1.00"))
    os.makedirs("runs", exist_ok=True)
    path = f"runs/{args.label}.jsonl"
    spent = 0.0
    stop = False
    with open(path, "w") as f:
        for t in tasks:
            for k in range(args.trials):
                if spent >= budget:
                    print(f"BUDGET GUARD: estimated spend ${spent:.4f} reached BUDGET_USD={budget}. Stopping.")
                    stop = True
                    break
                try:
                    rec = run_trial(client, t, args.model)
                except anthropic.EnforcedSpendLimitReachedError as e:
                    print("Monthly spend cap reached:", e.api_message)
                    sys.exit(1)
                rec["trial"] = k
                spent += rec["cost_usd"]
                f.write(json.dumps(rec) + "\n")
                f.flush()
                print(f"{t['id']} trial {k}: {rec['status']:<11} passed={rec['passed']} "
                      f"turns={rec['turns']} tool_errors={rec['tool_errors']}")
            if stop:
                break
    print(f"saved {path}; estimated spend ${spent:.4f}")


def cmd_report(args):
    recs = load(args.path)
    n = len(recs)
    passed = sum(1 for r in recs if r["passed"])
    per_task = {}
    for r in recs:
        per_task.setdefault(r["task_id"], []).append(r["passed"])
    all_pass = sum(1 for v in per_task.values() if all(v))
    in_tok = sum(r["input_tokens"] for r in recs) / n
    out_tok = sum(r["output_tokens"] for r in recs) / n
    total = sum(cost_usd(r["input_tokens"], r["output_tokens"]) for r in recs)
    print("file:", args.path)
    print(f"trials: {n}   passed: {passed} ({100 * passed / n:.1f}%)")
    print(f"tasks passing all trials: {all_pass} of {len(per_task)}")
    print("statuses:", dict(Counter(r["status"] for r in recs)))
    print("tool errors:", sum(r["tool_errors"] for r in recs),
          "  invalid-input errors:", sum(r["invalid_input_errors"] for r in recs))
    print(f"mean input tokens: {in_tok:.0f}   mean output tokens: {out_tok:.0f}")
    print(f"mean cost per trial: ${total / n:.5f}   run cost: ${total:.4f}")
    print(f"mean seconds per trial: {sum(r['seconds'] for r in recs) / n:.2f}")
    print("per task:")
    for tid, v in per_task.items():
        print(f"  {tid}  {sum(v)}/{len(v)}")


def cmd_show(args):
    for r in load(args.path):
        if args.failed and r["passed"]:
            continue
        print(f"== {r['task_id']} trial {r['trial']}  status={r['status']}  passed={r['passed']}")
        for step in r["trace"]:
            flag = "ERROR" if step["is_error"] else "ok"
            print(f"   turn {step['turn']}: {step['tool']}({step['input']}) -> {flag}: {step['result']}")
        print("   answer:", r["answer"])


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("selfcheck").set_defaults(fn=cmd_selfcheck)
    r = sub.add_parser("run")
    r.add_argument("--label", required=True)
    r.add_argument("--trials", type=int, default=3)
    r.add_argument("--tasks", default="")
    r.add_argument("--model", default=MODEL)
    r.set_defaults(fn=cmd_run)
    rp = sub.add_parser("report")
    rp.add_argument("path")
    rp.set_defaults(fn=cmd_report)
    s = sub.add_parser("show")
    s.add_argument("path")
    s.add_argument("--failed", action="store_true")
    s.set_defaults(fn=cmd_show)
    args = p.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
```

**You should see:** nothing yet, because you have not run anything.

**Why:** the kit is built from the lesson's reference code. `make_client` writes out the SDK defaults (`max_retries=2`) and sets `timeout=60.0`, which is our value, not a docs recommendation. `run_trial` catches errors by kind, most specific first: the spend-cap error is re-raised, 400/401/403 are re-raised, and other API failures are recorded as `api_error`. Every `tool_use` gets a `tool_result`, errors carry `is_error`, and `MAX_TURNS` and `MAX_TOOL_ERRORS` cap the cost. The SDK page shows `Anthropic(timeout=...)`; our value `60.0` is used from Step 3 on, so the first run already tests that it is accepted.

The two tools return `Error: invalid input` for a bad order ID. That bare message is part of the planted weakness. Leave it alone: you change only one thing in this lab.

---

## Step 1 — Free check: does the grader agree with a known-good answer? (no API call)

**Do this**

```bash
python kit.py selfcheck
```

**You should see:** nine lines starting `PASS` and one line `FAIL T04 reference answer vs grader`, then `1 task(s) disagree`.

**Why:** a reference answer is a known-good answer. If a correct answer fails the grader, the grader is wrong, not the agent. Task T04 expects the capital-D word `Delivered`, but a correct sentence says `delivered`. That is a grading bug. The lesson says to rule out grading bugs before you touch the agent, because a score that includes a bug tells you nothing about the agent.

---

## Step 2 — Fix the grader first

**Do this.** In `kit.py`, change `grade` so that it ignores case:

```python
def grade(task, answer):
    return all(e.lower() in answer.lower() for e in task["expected"])
```

Run `python kit.py selfcheck` again.

**You should see:** ten `PASS` lines and `graders agree with all reference answers`.

**Why:** this is a grader change, not an agent change. It comes before the baseline so that the baseline and the later run use the same, fixed grader. Freeze the grader and the task list now. Do not edit either again in this lab. (Team advice from the lesson.)

---

## Step 3 — The baseline run (costs a little)

**Do this**

```bash
python kit.py run --label baseline --trials 3
python kit.py report runs/baseline.jsonl
```

**You should see:** 30 progress lines, then `saved runs/baseline.jsonl; estimated spend $...`. The report shows trials passed, tasks passing all trials, a count of statuses, tool errors, invalid-input errors, mean tokens, mean cost per trial, and mean seconds. Copy the whole report into a new file `log.md` under the heading `BASELINE`. Your numbers will differ from the lesson's made-up example.

Most likely the order tasks (T01 to T05, T09, T10) show tool errors. The return tasks (T06 to T08) most likely pass.

**Why:** you need a saved baseline of accuracy, tasks passing all trials, cost per trial and latency before any change. The estimated spend uses `usage` from each response and the price constants at the top of the file. That is the 11.1 method in a few lines.

A status that starts with `stop_` (for example `stop_refusal`) means the model ended the turn with a stop reason other than `end_turn` or `tool_use`. A refusal is a normal response, not an API error. The kit counts it as not passed and shows it in the statuses line, so it is visible. If you see one, read the refusals-and-fallback page listed in `resources.md`, and count it separately from wrong answers.

If the report shows 0 invalid-input errors and 27 or more trials passed, the model guessed the order format on its own. That is a real result: there is little to fix. Write it in your log, continue with steps 4 to 7 anyway to practise the method, and say in the log that the measured gain is too small to claim.

---

## Step 4 — Read the transcripts and decide whether each failure is fair

**Do this**

```bash
python kit.py show runs/baseline.jsonl --failed
```

For each failed trial, write one label in `log.md`. Use categories such as `invalid order_id format`, `wrong tool`, `answer right but graded wrong`, `API error`, `turn or error cap hit`. Then count each category.

**You should see:** for the order tasks, lines such as `get_order_status({'order_id': '42'}) -> ERROR: Error: invalid input`, perhaps followed by another try with a different guess such as `ORD-42`. The `answer:` line is often an apology or a request for the customer's order number.

**Why:** reading the transcripts is the first step. For each failure ask: is it fair? A failure is fair when it is clear what the agent got wrong and why. Here the model never saw the format rule, because the only description is `Gets the status of an order.` and the only error message is `Error: invalid input`. That makes the failure fair, and it points at the tool definition. Check that no trial is in the category `answer right but graded wrong`. If one is, your grader still has a bug: stop and fix it before you go on.

Also check that no task failed all 3 trials for a reason outside the agent. A 0% task is most often a broken task. Here, the T01 to T05 tasks each have a reference answer that passes, so they are solvable.

---

## Step 5 — Write one hypothesis

**Do this.** Add this to `log.md`, filled in with your own counts:

```text
hypothesis : trials fail because the get_order_status description does not say the order_id format (ORD- plus five digits)
expected   : invalid-input errors fall from <your count> to near 0; passed trials rise
change     : (not made yet)
```

**You should see:** no output. This is a written step.

**Why:** a hypothesis names a cause and the number you expect to move. Without it you cannot tell later whether the change did what you thought. It must be a sentence that the next run can prove wrong.

---

## Step 6 — Make the one change and re-run (costs a little)

**Do this.** In `kit.py`, replace the whole `ORDER_TOOL` definition with this one. Change nothing else: not the prompt, not the other tool, not the error messages, not the model.

```python
ORDER_TOOL = {
    "name": "get_order_status",
    "description": (
        "Returns the current status of one customer order, with its carrier and estimated "
        "delivery date. Use it when the customer asks where an order is, or whether it has "
        "shipped or arrived. Do not use it for return or refund questions. "
        "The order_id must be in the exact form ORD- followed by five digits, for example "
        "ORD-00042. If the customer gives a short number such as 42, pad it with zeros to "
        "five digits and add the ORD- prefix. It does not accept email addresses or names."
    ),
    "input_schema": {
        "type": "object",
        "properties": {
            "order_id": {"type": "string",
                         "description": "Order ID in the form ORD-00042 (ORD- plus five digits)."}
        },
        "required": ["order_id"],
    },
}
```

Then run:

```bash
python kit.py run --label fix1 --trials 3
python kit.py report runs/fix1.jsonl
```

Fill in the `change` line of your log: `description rewritten (1 sentence -> 6), parameter description added`.

**You should see:** the order tasks now pass much more often, and the invalid-input error count is lower than in the baseline. Mean input tokens are higher than in the baseline.

**Why:** the new description follows the four parts the docs ask for: what the tool does, when to use it and when not, what each parameter means, and caveats. The name and the schema shape are unchanged, so the experiment has one change. The input tokens rise because the `tools` parameter, including every description, counts as input on every request.

---

## Step 7 — Compare four numbers, and look for a cost surprise

**Do this.** Put the two reports side by side in `log.md` in a table:

| Measure | Baseline | fix1 | Change |
|---|---|---|---|
| Trials passed (of 30) | | | |
| Tasks passing all 3 trials (of 10) | | | |
| Invalid-input errors | | | |
| Mean input tokens per trial | | | |
| Mean cost per trial | | | |
| Run cost | | | |
| Mean seconds per trial | | | |

Then look at the per-task lines of both reports. Did any task get worse?

Write the decision line, using this rule from the lesson: keep the change if the number named in the hypothesis moved and the cost rise is one you can explain; otherwise revert.

**You should see:** a higher pass rate, fewer invalid-input errors, and a cost per trial that rose a little (or fell, because fewer error turns mean fewer model calls). A change of a few percent in cost is a change you can explain: the extra description tokens times the number of requests per trial.

**Why:** an improvement is finished only when accuracy and cost are in the same table. Per-task lines catch a task that got worse while the average rose. If cost per trial doubled, that is a cost surprise: investigate before you keep the change.

---

## Step 7b — Optional: a prompt-only fix, as its own experiment (costs about one full run; added 2026-11, review fix)

Steps 4 to 7 changed a tool definition. This step changes only the **prompt text**, which is what lesson 3.5b means by a prompt fix. It uses one item from the 3.5b menu: give the reason behind an instruction (the prompting page's example is the text-to-speech reason for "never use ellipses"; "Claude can generalize from the explanation"). ([prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices))

**Do this.** Make a copy that keeps the thin tool description, so the tool definition stays fixed and only the prompt moves: `cp kit.py kit_prompt.py`. In `kit_prompt.py`:

1. Put the thin `ORDER_TOOL` back, exactly as in Step 9 (`"description": "Gets the status of an order."`, and no `description` on `order_id`).
2. Add a system prompt below `SUFFIX`:

   ```python
   SYSTEM = (
       "You help customers of a shop. Order IDs in our system have the exact form ORD- "
       "followed by five digits, for example ORD-00042, because the order tool rejects "
       "any other form. If a customer gives a short number such as 42, pad it with zeros "
       "to five digits and add the ORD- prefix before you call the tool."
   )
   ```

3. In `run_trial`, add `system=SYSTEM,` to the `client.messages.create(...)` call.

(The `system` field is the standard Messages API system prompt. The define-tools page confirms the API folds a user-specified system prompt into the tool-use prompt, but this run did not open the Messages API reference page for the field name. If the call raises a `TypeError`, check the current SDK docs.)

Then run, with the same tasks, trials and grader as the baseline:

```bash
python kit_prompt.py run --label prompt1 --trials 3
python kit_prompt.py report runs/prompt1.jsonl
```

Log it like any experiment: hypothesis (the model fails because it never learns the ID format; telling it in the prompt should do what the description did), change line (`system prompt added, tool description unchanged`), a table with `baseline`, `fix1` and `prompt1` side by side, and a cost line.

**You should see:** most likely the invalid-input errors fall against `baseline`, which would show that the cause was missing information and that a prompt line can supply it. Mean input tokens rise a little, because the system prompt is sent on every request. If `prompt1` and `fix1` end close together, that is a result too: both put the same fact where the model can read it. Compare cost: the description rides along in `tools`, the system prompt rides along in `system`; both are input tokens on every request. Do not claim one beats the other from 30 trials; run `python paired_from_runs.py runs/baseline.jsonl runs/prompt1.jsonl` after Step 20 if you want the interval.

**Why:** a prompt fix and a tool-description fix are different single changes. Only one may move per experiment, so the thin description stays and only the prompt changes. If you also want a cheaper variant of the same idea, change only `SUFFIX` to include a reason (for example `" Answer in one short sentence; it is read aloud by a phone assistant."`) on top of `fix1`; expect little change, because the order failures come from the ID format, not the answer style. That is also useful to log: a prompt fix aimed at the wrong cause does not move the number. (The experiment design is team advice; the "give the reason" technique is from the prompting page.)

---

## Step 8 — Repeat the run, and see an API failure that a retry cannot fix (costs a little)

**Do this**

1. Repeat the `fix1` run under a new label, with no changes:

   ```bash
   python kit.py run --label fix1_repeat --trials 3
   python kit.py report runs/fix1_repeat.jsonl
   ```

2. Run one trial with a model name that does not exist, to see a failure that is not transient:

   ```bash
   python kit.py run --label badmodel --trials 1 --tasks T01 --model not-a-real-model
   python kit.py report runs/badmodel.jsonl
   ```

**You should see:**

1. A second set of numbers close to, but not the same as, `fix1`. The difference between the two is noise: you now know how big it is for this agent. A gain smaller than that gap is not proof of a gain.
2. The progress line shows `status api_error`, and the run file has an `error` field. Most likely it says `404 not_found_error` with a request ID, but read what yours says. It may also stop with an exception if the API reports a 400. In that case read the message: it is not hidden. The report shows `api_error` in the statuses line and `passed: 0`.

**Why:** run 1 shows why the lesson says to repeat the run and to distrust small differences. Run 2 shows a failure that a retry cannot fix: the same request would fail again, so the SDK does not retry a 404 (it retries connection errors, timeouts, 408, 409, 429 and 5xx). The kit records it as `api_error` and the report counts it, so a run full of API errors cannot pass for a run full of wrong answers. A retry setting would not have raised any accuracy here. A retry can only fix a failed call.

The SDK page shows `Anthropic(timeout=...)` on the client. Only the value `timeout=60.0` is our own choice. Steps 3 to 8 all built the client with `timeout=60.0` without an error, so the value is accepted. If one of them did raise an error from `anthropic.Anthropic(...)`, read the message and compare with the Timeouts section of the Python SDK page.

---

## Step 9 — Cap tool-level retries (costs very little)

**Do this.** Copy the good kit, so it stays untouched: `cp kit.py kit_cap.py`. Make every edit in `kit_cap.py`. To see the cap fire, put the old thin description back in `ORDER_TOOL`: use `"description": "Gets the status of an order."` again and remove the `description` from the `order_id` property. Change `MAX_TOOL_ERRORS = 3` to `MAX_TOOL_ERRORS = 1`. Then run:

```bash
python kit_cap.py run --label cap --trials 1 --tasks T01,T02,T03
python kit_cap.py show runs/cap.jsonl
```

**You should see:** most likely at least one trial with `status tool_errors`: the first error result ended the trial, with no final answer. The trace shows a single error. With the cap at 3 (the baseline run), a stuck trial could make up to three error calls first. Nothing guarantees the model errs on T01 to T03 with the thin description. If no trial hits the cap, raise `--trials` or use `--tasks T01,T02,T03,T04,T05`, and note in the log that the cap did not fire.

**Why:** after an `is_error` result the model may call the tool again, and each retry is a full extra model call with the whole conversation as input. The cap bounds the cost of one stuck trial. The trade-off: a very low cap such as 1 stops trials that could have corrected themselves. Choose the cap by measuring.

`kit.py` still holds your good tool and `MAX_TOOL_ERRORS = 3`, so nothing needs restoring.

---

## Step 10 — Optional: count the fallback separately

**Do this.** In `kit.py`, the trials that end with `status` `api_error` are the kit's "could not complete" fallback. Look at the `statuses:` line of `python kit.py report runs/badmodel.jsonl` from Step 8. Write one extra line in `log.md` for each report you saved: `fallbacks (api_error trials): <n> of <trials>`, and next to it the pass rate over finished trials only (trials whose status is not `api_error`). Report the two numbers on separate lines, never merged.

**You should see:** for `badmodel`, 1 fallback of 1 trial, and no finished trials, so the finished-trial pass rate is n/a. For `baseline` and `fix1`, most likely 0 fallbacks.

**Why:** a fallback can hide the main failure rate. Counting it on its own line keeps the pass rate honest. (Team advice from the lesson.) The kit does not call another model on failure; this step measures the fallback path it has.

---

## Part B — the reliability toolkit, offline (added 2026-11, deepening)

Steps 11 to 22 need **no API key and cost nothing**. They use a fake clock and fake models, so nothing waits and nothing is billed. They practise the pieces from sections 3.6b, 3.7b, 3.9 and 3.10 of the lesson: jittered retry with a time budget, a retry budget and client-side ramp, a circuit breaker, a fallback ladder with counts, idempotency keys, validate-then-re-ask, stop reasons, a paired comparison and judge calibration. Steps 4 to 7 above practise a tool-description fix, not a prompt fix: lesson 3.5b defines a prompt fix as a change to the instructions text, not to the tool definitions. The optional Step 7b above practises a prompt-only fix on the live agent, and Step 22 below practises streaming errors offline. Part B does not practise regression gating (3.11) or SLO metrics (3.12). All of the code is our own illustration (team advice in the lesson), not an official sample.

## Step 11 — Create `reliability.py` (free)

**Do this.** In your `work` folder (virtual environment active, no key needed), create `reliability.py` with the code below. It uses only the standard library.

```python
import json
import random
import statistics as st
import sys
import time
import uuid
from collections import Counter


class FakeClock:
    """A clock you move by hand, so the demos never wait."""
    def __init__(self):
        self.t = 0.0
        self.slept = []

    def now(self):
        return self.t

    def sleep(self, seconds):
        self.slept.append(seconds)
        self.t += seconds


class TransientError(Exception):
    def __init__(self, retry_after=None):
        super().__init__("transient")
        self.retry_after = retry_after   # seconds, as from a retry-after header


class SpendCapError(Exception):
    """Stand-in for the monthly spend-cap 429: retrying never helps."""


# ---- retry with full jitter and a total time budget ----
def call_with_budget(fn, max_attempts=4, total_budget_s=30.0, base=0.5, cap=8.0,
                     now=time.monotonic, sleep=time.sleep, budget=None):
    start = now()
    for attempt in range(max_attempts):
        try:
            return fn()
        except TransientError as e:
            delay = e.retry_after or random.uniform(0, min(cap, base * 2 ** attempt))
            out_of_time = now() - start + delay > total_budget_s
            # the retry budget is asked last, so a token is spent only for a retry that will happen
            if out_of_time or attempt == max_attempts - 1 or (budget is not None and not budget.try_spend()):
                raise
            sleep(delay)


class RetryBudget:
    """A token bucket for retries (our own illustration). Each retry spends one token."""
    def __init__(self, capacity=3, refill_per_s=0.1, now=time.monotonic):
        self.capacity, self.refill_per_s, self.now = capacity, refill_per_s, now
        self.tokens, self.last = float(capacity), now()

    def try_spend(self, cost=1.0):
        t = self.now()
        self.tokens = min(self.capacity, self.tokens + (t - self.last) * self.refill_per_s)
        self.last = t
        if self.tokens >= cost:
            self.tokens -= cost
            return True
        return False


def inflight_cap(elapsed_s, start=2, step=2, maximum=10):
    """Client-side ramp for evaluation traffic: raise the cap by `step` every 60 s."""
    return min(maximum, start + step * int(elapsed_s // 60))


def flaky(fail_times, retry_after=None):
    state = {"calls": 0}

    def fn():
        state["calls"] += 1
        if state["calls"] <= fail_times:
            raise TransientError(retry_after)
        return "ok"
    return fn, state


def demo_retry():
    random.seed(1)
    clock = FakeClock()
    fn, state = flaky(2)
    result = call_with_budget(fn, now=clock.now, sleep=clock.sleep)
    within = all(d <= b for d, b in zip(clock.slept, [0.5, 1.0]))
    print(f"A: result={result} attempts={state['calls']} sleeps={len(clock.slept)} within caps={within}")

    clock = FakeClock()
    fn, state = flaky(99)
    try:
        call_with_budget(fn, now=clock.now, sleep=clock.sleep)
    except TransientError:
        print(f"B: gave up after {state['calls']} attempts, waited at most 3.5 s: {clock.t <= 3.5}")

    clock = FakeClock()
    fn, state = flaky(99, retry_after=20)
    try:
        call_with_budget(fn, now=clock.now, sleep=clock.sleep)
    except TransientError:
        print(f"C: gave up after {state['calls']} attempts, clock at {clock.t:.1f} s")


# ---- circuit breaker ----
class Breaker:
    def __init__(self, threshold=3, open_s=30.0, now=time.monotonic):
        self.threshold, self.open_s, self.now = threshold, open_s, now
        self.failures, self.opened_at = 0, None

    def allow(self):
        if self.opened_at is None:
            return True                                   # closed
        return self.now() - self.opened_at >= self.open_s  # half-open once the timer ends

    def record(self, ok):
        if ok:
            self.failures, self.opened_at = 0, None       # close and reset
        else:
            self.failures += 1
            if self.opened_at is not None or self.failures >= self.threshold:
                self.opened_at = self.now()               # open, or re-open and restart the timer


def state(b):
    if b.opened_at is None:
        return "closed"
    return "half-open" if b.allow() else "open"


def demo_breaker():
    clock = FakeClock()
    b = Breaker(now=clock.now)
    for i in (1, 2, 3):
        b.record(False)
        print(f"failure {i}: {state(b)}")
    clock.t = 29.0
    print("t=29:", state(b))
    clock.t = 30.0
    print("t=30:", state(b))
    b.record(False)
    print("trial call fails:", state(b))
    clock.t = 60.0
    print("t=60:", state(b))
    b.record(True)
    print("trial call succeeds:", state(b))


# ---- fallback ladder with a count per rung ----
def demo_ladder():
    clock = FakeClock()
    breakers = {"primary": Breaker(now=clock.now), "backup": Breaker(now=clock.now)}
    rungs, calls = Counter(), Counter()

    def primary():
        calls["primary"] += 1
        raise TransientError()

    def backup():
        calls["backup"] += 1
        return {"stop_reason": "end_turn", "text": "ok"}

    models = {"primary": primary, "backup": backup}

    def answer():
        for name in ("primary", "backup"):
            if not breakers[name].allow():
                rungs["skipped_" + name] += 1
                continue
            try:
                r = models[name]()
            except SpendCapError:
                raise                                   # retrying will not help
            except TransientError:
                breakers[name].record(False)
                rungs["failed_" + name] += 1
                continue
            breakers[name].record(True)
            if r["stop_reason"] == "refusal":           # HTTP 200, not an exception
                rungs["refusal_" + name] += 1
                continue
            rungs["served_" + name] += 1
            return r
        rungs["gave_up"] += 1
        return None

    for _ in range(6):
        answer()
    clock.t = 30.0
    answer()
    print("rungs:", dict(sorted(rungs.items())))
    print("model calls:", dict(sorted(calls.items())))


# ---- idempotency key for a write tool ----
def demo_idem():
    clock = FakeClock()
    rows, n = [], {"calls": 0}

    def naive_write():
        rows.append("book")                 # the row is saved ...
        n["calls"] += 1
        if n["calls"] == 1:
            raise TransientError()          # ... but the reply is lost (timeout)
        return "created"

    call_with_budget(naive_write, now=clock.now, sleep=clock.sleep)
    print("without a key: rows =", len(rows))

    rows2, store, runs = [], {}, {"n": 0}

    def keyed_write(key):
        if key in store:
            return store[key]               # a retry: return the first result, do not write again
        runs["n"] += 1
        rows2.append("book")
        store[key] = "created"
        if runs["n"] == 1:
            raise TransientError()          # same lost reply
        return "created"

    key = str(uuid.uuid4())                 # made ONCE per tool call, reused on every retry
    result = call_with_budget(lambda: keyed_write(key), now=clock.now, sleep=clock.sleep)
    print(f"with a key: rows = {len(rows2)}, tool body ran {runs['n']} time(s), result = {result}")


# ---- validate, then re-ask once or twice ----
def validate(text):
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        return None, f"not valid JSON: {e.msg}"
    if not isinstance(data, dict):
        return None, "top level must be an object"
    if not isinstance(data.get("name"), str):
        return None, "name must be a string"
    if not isinstance(data.get("demo_requested"), bool):
        return None, "demo_requested must be a boolean"
    return data, None


class ScriptedModel:
    def __init__(self, outputs):
        self.outputs, self.seen = list(outputs), []

    def create(self, messages):
        self.seen.append(list(messages))
        return self.outputs.pop(0)


def ask_with_reasks(model, prompt, max_reasks=2):
    messages = [{"role": "user", "content": prompt}]
    calls = 0
    for _ in range(max_reasks + 1):
        text = model.create(messages)
        calls += 1
        data, err = validate(text)
        if err is None:
            return data, calls
        messages.append({"role": "assistant", "content": text})
        messages.append({"role": "user",
                         "content": f"Your JSON was invalid: {err}. Reply with corrected JSON only."})
    return None, calls          # out of re-asks: the caller falls back


def demo_reask():
    bad = '{"name": "Ada", "demo_requested": "yes"}'
    good = '{"name": "Ada", "demo_requested": true}'
    m = ScriptedModel([bad, good])
    data, calls = ask_with_reasks(m, "Extract the contact.")
    print(f"fixed on re-ask: data={data} calls={calls}")
    print("message sent on re-ask:", m.seen[1][-1]["content"])
    m = ScriptedModel(["not json"] * 3)
    data, calls = ask_with_reasks(m, "Extract the contact.")
    print(f"never valid: data={data} calls={calls}")


# ---- stop reasons are successes, not errors ----
ACTIONS = {
    "end_turn": "finished",
    "stop_sequence": "a stop sequence matched: use the text so far",
    "tool_use": "run the tool and send a tool_result",
    "max_tokens": "truncated: retry with a higher max_tokens, or continue",
    "pause_turn": "send the content back so the server tool loop continues",
    "refusal": "discard partial output, read stop_details, try the fallback model",
    "model_context_window_exceeded": "treat the response as truncated",
}


def next_action(resp):
    reason = resp["stop_reason"]
    if reason == "end_turn" and not resp.get("text") and resp.get("output_tokens", 99) <= 3:
        return "empty response: change the request, do not retry it unchanged"
    return ACTIONS.get(reason, "unknown stop reason: log it and treat as a failure")


def demo_stop():
    samples = [
        {"stop_reason": "end_turn", "text": "Order shipped.", "output_tokens": 12},
        {"stop_reason": "end_turn", "text": "", "output_tokens": 2},
        {"stop_reason": "stop_sequence"},
        {"stop_reason": "tool_use"},
        {"stop_reason": "max_tokens"},
        {"stop_reason": "pause_turn"},
        {"stop_reason": "refusal"},
        {"stop_reason": "model_context_window_exceeded"},
        {"stop_reason": "something_new"},
    ]
    for r in samples:
        print(f"{r['stop_reason']} -> {next_action(r)}")


# ---- is the improvement real? paired differences ----
def paired(before, after):
    diffs = [a - b for a, b in zip(after, before)]
    mean = st.mean(diffs)
    sem = st.stdev(diffs) / len(diffs) ** 0.5
    return mean, sem, mean - 1.96 * sem, mean + 1.96 * sem


def demo_stats():
    before = [3, 3, 3, 3, 3, 2, 1, 1, 0, 0]          # passes per task out of 3 trials: 19 of 30
    cases = (("fix", [3, 3, 3, 3, 3, 3, 3, 3, 2, 1]),   # 27 of 30
             ("tiny", [3, 3, 3, 3, 3, 3, 1, 1, 0, 0]))  # 20 of 30
    for label, after in cases:
        mean, sem, lo, hi = paired(before, after)
        print(f"{label}: mean diff {mean:.2f}  SEM {sem:.3f}  "
              f"95% CI ({lo:.2f}, {hi:.2f})  includes 0: {lo <= 0 <= hi}")


# ---- judge calibration: agreement with human grades ----
def demo_judge():
    human = ["pass"] * 12 + ["fail"] * 8
    judge = ["pass"] * 11 + ["fail"] + ["fail"] * 6 + ["pass"] + ["unknown"]
    decided = [(h, j) for h, j in zip(human, judge) if j != "unknown"]
    agree = sum(1 for h, j in decided if h == j)
    false_pass = sum(1 for h, j in decided if j == "pass" and h == "fail")
    false_fail = sum(1 for h, j in decided if j == "fail" and h == "pass")
    print(f"graded by both: {len(human)}  judge said unknown: {judge.count('unknown')}")
    print(f"agreement: {agree}/{len(decided)} = {100 * agree / len(decided):.1f}%")
    print(f"judge passed what the human failed: {false_pass}   judge failed what the human passed: {false_fail}")


# ---- retry budget and client-side ramp ----
def demo_budget():
    clock = FakeClock()
    budget = RetryBudget(capacity=3, refill_per_s=0.1, now=clock.now)
    allowed = refused = 0
    for i in range(8):                       # 8 failing requests, one second apart
        clock.t = float(i)
        if budget.try_spend():
            allowed += 1
        else:
            refused += 1
    print(f"A: requests=8 retries allowed={allowed} refused={refused}")
    clock.t = 17.0                           # 10 s of quiet after the last request
    print("A: after 10 s of quiet, a retry is allowed:", budget.try_spend())

    shared = RetryBudget(3, 0.1, now=clock.now)
    for _ in range(3):
        shared.try_spend()                   # the failing primary drains the shared bucket
    separate = RetryBudget(3, 0.1, now=clock.now)
    print(f"B: healthy backup may retry: shared bucket={shared.try_spend()}, its own bucket={separate.try_spend()}")

    for refill in (2.0, 0.25):               # pretend the rate limit is 60 RPM = 1 request per second
        clock = FakeClock()
        b = RetryBudget(3, refill, now=clock.now)
        granted = 0
        for i in range(20):                  # one retry wanted every 0.5 s for 10 s
            clock.t = i * 0.5
            granted += 1 if b.try_spend() else 0
        print(f"C: refill {refill}/s -> {granted} of 20 retries allowed in 10 s")

    caps = ", ".join(f"{s} s={inflight_cap(s)}" for s in (0, 59, 60, 150, 600))
    print("D: in-flight cap at", caps)

    clock = FakeClock()
    budget = RetryBudget(capacity=2, refill_per_s=0.0, now=clock.now)
    attempts = []
    for _ in range(4):
        fn, state = flaky(99)
        try:
            call_with_budget(fn, now=clock.now, sleep=clock.sleep, budget=budget)
        except TransientError:
            attempts.append(state["calls"])
    print("E: attempts per call with a 2-token budget:", attempts)


# Step 22 adds "stream": demo_stream to this dictionary.
DEMOS = {"retry": demo_retry, "breaker": demo_breaker, "ladder": demo_ladder, "idem": demo_idem,
         "reask": demo_reask, "stop": demo_stop, "stats": demo_stats, "judge": demo_judge,
         "budget": demo_budget}

if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in DEMOS:
        print("usage: python reliability.py", "|".join(DEMOS))
        sys.exit(2)
    DEMOS[sys.argv[1]]()
```

**You should see:** nothing yet. Check the file loads: `python reliability.py` with no argument should print `usage: python reliability.py retry|breaker|ladder|idem|reask|stop|stats|judge|budget`.

**Why:** every function that would wait or read the clock takes `now` and `sleep` as arguments. A `FakeClock` stands in for time, so a "30 second" wait takes no time. This is also how you test a circuit breaker's open state on purpose, which the AWS article says is hard to do. (Lesson 3.7b.)

---

## Step 12 — Retry with jitter and a time budget (free)

**Do this**

```bash
python reliability.py retry
```

**You should see:**

```text
A: result=ok attempts=3 sleeps=2 within caps=True
B: gave up after 4 attempts, waited at most 3.5 s: True
C: gave up after 2 attempts, clock at 20.0 s
```

**Why:**

- A: two transient failures, then success. The two waits were random but inside their caps (at most 0.5 s, then at most 1.0 s). That is exponential backoff with full jitter.
- B: the call never succeeds. It stops at `max_attempts=4`. Three waits happened, each up to 0.5, 1 and 2 seconds, so 3.5 s at most.
- C: the server sent `retry-after` of 20 seconds, so that value is used. The first wait fits the 30 s budget (clock now 20.0). A second 20 s wait would end at 40 s, which is over budget, so the code gives up after only 2 attempts. A time budget stops many short waits from adding up. (Lesson 3.6b.)

Try it: change `total_budget_s` to `60.0` in the `C` call (add `total_budget_s=60.0` to the `call_with_budget(...)` call) and predict the number of attempts and the clock before you re-run. (Answer: the waits end at 20, 40 and 60 s, and 60 is not over a budget of 60, so all three waits happen. The fourth attempt is the last one allowed by `max_attempts=4`, so the result is `C: gave up after 4 attempts, clock at 60.0 s`.)

---

## Step 13 — A circuit breaker, all three states (free)

**Do this**

```bash
python reliability.py breaker
```

**You should see:**

```text
failure 1: closed
failure 2: closed
failure 3: open
t=29: open
t=30: half-open
trial call fails: open
t=60: half-open
trial call succeeds: closed
```

**Why:** three failures in a row reach the threshold, so the breaker opens and starts its 30 s timer. While open, `allow()` is false, so callers skip the dependency instead of waiting on timeouts. At 30 s the timer ends and one trial call is allowed (half-open). A failed trial re-opens the breaker and restarts the timer. A successful trial closes it and resets the count. Simplifications, as in the lesson: the failure count never resets by time, and half-open lets every caller through until one result is recorded. (Lesson 3.7b, Azure circuit-breaker page.)

---

## Step 14 — A fallback ladder with a count per rung (free)

**Do this**

```bash
python reliability.py ladder
```

**You should see:**

```text
rungs: {'failed_primary': 4, 'served_backup': 7, 'skipped_primary': 3}
model calls: {'backup': 7, 'primary': 4}
```

**Why:** the primary model always fails, so every one of the 7 requests was served by the backup. The primary was really called only 4 times: three failures opened its breaker, requests 4 to 6 skipped it, and request 7 (after the 30 s timer) was the half-open trial, which failed. Without the breaker the primary would have been called 7 times, each one possibly waiting on a timeout. The counts are the point: a dashboard that showed only "7 of 7 answered" would hide that the primary failed every time. `served_primary` is missing because it never happened. (Lesson 3.7, "a fallback can hide the main failure rate", and Sample 6c.)

The ladder checks `stop_reason == "refusal"` itself, because a refusal is an HTTP 200 and no `except` block sees it.

---

## Step 15 — A write tool that is retried (free)

**Do this**

```bash
python reliability.py idem
```

**You should see:**

```text
without a key: rows = 2
with a key: rows = 1, tool body ran 1 time(s), result = created
```

**Why:** in both cases the first attempt saved the row and then "timed out", so the caller never saw the reply and retried. Without a key, the retry ran the write again and the table has two rows for one order. With a key, made once before the retry loop, the second attempt found the stored first result and returned it, so the write ran once. If the key were made inside the retry loop, each attempt would get a new key and the protection would be gone. (Lesson 3.6b. The Messages API has no idempotency key that we could verify; this protects your own tools.)

---

## Step 16 — Validate, then re-ask (free)

**Do this**

```bash
python reliability.py reask
```

**You should see:**

```text
fixed on re-ask: data={'name': 'Ada', 'demo_requested': True} calls=2
message sent on re-ask: Your JSON was invalid: demo_requested must be a boolean. Reply with corrected JSON only.
never valid: data=None calls=3
```

**Why:** the first reply had `"yes"` where a boolean was needed. The loop sent one more turn that contained the validation error text, and the second reply was valid. That is 2 paid calls for one answer: count the re-ask as a retry in the cost table. When the model never produces valid output, the loop stops after 1 call plus 2 re-asks (3 calls) and returns `None`, and the caller falls back. Where schema enforcement is available (structured outputs), prefer it. Keep re-asks for the cases the lesson lists: a refusal, `max_tokens`, enum casing. (Lesson 3.6b; the design is team advice.)

---

## Step 17 — Stop reasons are not errors (free)

**Do this**

```bash
python reliability.py stop
```

**You should see:**

```text
end_turn -> finished
end_turn -> empty response: change the request, do not retry it unchanged
stop_sequence -> a stop sequence matched: use the text so far
tool_use -> run the tool and send a tool_result
max_tokens -> truncated: retry with a higher max_tokens, or continue
pause_turn -> send the content back so the server tool loop continues
refusal -> discard partial output, read stop_details, try the fallback model
model_context_window_exceeded -> treat the response as truncated
something_new -> unknown stop reason: log it and treat as a failure
```

**Why:** every one of these arrives as a successful response, so `try/except` never sees any of them. You must branch on `stop_reason` in code. The second line is the empty response case: 2 to 3 tokens with no content and `end_turn`. A plain retry of the same request is the wrong fix; change the request. The last line shows a defensive default: a value you do not know is logged and treated as a failure, not as success. (Lesson 3.6b, "Stop reasons are successes, not errors".)

---

## Step 18 — Is the improvement real? (free)

**Do this**

```bash
python reliability.py stats
```

**You should see:**

```text
fix: mean diff 0.80  SEM 0.291  95% CI (0.23, 1.37)  includes 0: False
tiny: mean diff 0.10  SEM 0.100  95% CI (-0.10, 0.30)  includes 0: True
```

**Why:** the data is paired: the same 10 tasks before and after, so the script subtracts per task and looks at the differences. In `fix`, passes per task rose by 0.8 of 3 on average, and the interval does not include zero, so the gain looks real. It is still wide: divided by 3 it is a gain of about 8 to 46 points. In `tiny`, one task improved by one trial, the interval includes zero, and you cannot claim a gain. The 1.96 x SEM rule and the paired idea come from Anthropic's statistics article; applying `stdev / sqrt(n)` to per-task differences is our own use, and with 10 tasks the normal approximation (treating the average as bell-curve shaped, which is rough with few tasks) is rough. Repeat the run before you claim a win. (Lesson 3.9, Sample 6h.)

---

## Step 19 — Calibrate a judge against human grades (free)

**Do this**

```bash
python reliability.py judge
```

**You should see:**

```text
graded by both: 20  judge said unknown: 1
agreement: 17/19 = 89.5%
judge passed what the human failed: 1   judge failed what the human passed: 1
```

**Why:** this is the routine from lesson 3.10 with synthetic grades. A human graded 20 outputs; the judge graded the same 20 and was allowed to say `unknown`. The agreement rate is computed only over the outputs where the judge gave an answer, and the `unknown` count is shown on its own line, so the judge cannot look better by dodging hard cases. The two kinds of disagreement are shown separately: a judge that passes what a human fails inflates your pass rate, which is the dangerous direction for a before-and-after claim. What agreement is "good enough" is a team choice; the lesson names no threshold.

---

## Step 20 — Apply the paired check to your own lab runs (free)

**Do this.** Create `paired_from_runs.py` next to `reliability.py`. Run it on the files from Steps 3 and 6.

```python
import json
import sys

from reliability import paired


def per_task(path):
    passes = {}
    with open(path) as f:
        for line in f:
            if line.strip():
                r = json.loads(line)
                passes[r["task_id"]] = passes.get(r["task_id"], 0) + (1 if r["passed"] else 0)
    return passes


before, after = per_task(sys.argv[1]), per_task(sys.argv[2])
tasks = sorted(before)
if sorted(after) != tasks:
    sys.exit("NOT COMPARABLE: the two runs have different task ids")
mean, sem, lo, hi = paired([before[t] for t in tasks], [after[t] for t in tasks])
print(f"mean diff {mean:.2f} passes per task  SEM {sem:.3f}  95% CI ({lo:.2f}, {hi:.2f})  includes 0: {lo <= 0 <= hi}")
```

```bash
python paired_from_runs.py runs/baseline.jsonl runs/fix1.jsonl
python paired_from_runs.py runs/baseline.jsonl runs/fix1_repeat.jsonl
python paired_from_runs.py runs/fix1.jsonl runs/fix1_repeat.jsonl
```

**You should see:** one line per command, with your own numbers. The first two should show a positive mean difference, probably with an interval that excludes 0 if your fix worked. The third compares two runs with no change between them: the mean difference should be near 0 and the interval should include 0. If the third shows an interval that excludes 0, your agent is noisier than the method assumes, or a task changed.

**Why:** the third comparison is a free noise check, like the repeat run in Step 8. A method that finds a "significant" difference between two identical runs cannot be trusted. Write all three lines in `log.md`. Note: if every task has the same difference, `stdev` is 0 and the interval collapses to a point; that is a sign the data is too small to say more.

---

## Step 21 — A retry budget that runs dry, and a client-side ramp (free)

**Do this**

```bash
python reliability.py budget
```

**You should see:**

```text
A: requests=8 retries allowed=3 refused=5
A: after 10 s of quiet, a retry is allowed: True
B: healthy backup may retry: shared bucket=False, its own bucket=True
C: refill 2.0/s -> 20 of 20 retries allowed in 10 s
C: refill 0.25/s -> 5 of 20 retries allowed in 10 s
D: in-flight cap at 0 s=2, 59 s=2, 60 s=4, 150 s=6, 600 s=10
E: attempts per call with a 2-token budget: [3, 1, 1, 1]
```

**Why:**

- A: the bucket holds 3 tokens and refills 0.1 per second (one token per 10 s). Eight failing requests arrive one second apart. The first three retries spend the full bucket (the small refill in between is not enough for a fourth), and the other five are refused. After 10 quiet seconds one token is back. When a dependency is down, a retry budget stops retries from multiplying the load on it.
- B: failure mode, one bucket shared across models. The failing primary emptied the shared bucket, so a healthy backup that has one transient blip is refused its retry. Give each model its own bucket.
- C: failure mode, refill rate above the rate limit. We pretend the limit is 60 requests per minute, which is 1 per second (a made-up number for this demo). A refill of 2 tokens per second never runs dry here, so retries never stop and the budget protects nothing. A refill of 0.25 per second lets 5 retries through. Set the refill below the share of your limit that retries may use.
- D: the client-side limiter. `inflight_cap` is the number of evaluation trials you let run at once. It starts at 2 and goes up by 2 each minute until 10. Use it as the size of a semaphore, or as the number of worker threads, so you do not start every trial at once. The rate-limits page in `resources.md` says to ramp traffic up gradually. The start value, the step and the maximum are our own numbers. This is client-side and separate from the server-side token bucket the page describes.
- E: the budget wired into `call_with_budget`. The first call used both tokens and made 3 attempts; the next three calls had no token left and gave up after 1 attempt. A call that gives up here goes to your fallback or is counted as failed, not hidden. (Team advice from the lesson, our own code.)

Try it: change `capacity=2` in part E to `capacity=5` and predict the list before you run it. (Answer: `max_attempts=4` allows at most 3 retries per call, so the first call spends 3 tokens and makes 4 attempts. The second spends the last 2 and is refused on its third retry, so it makes 3 attempts. The rest make 1: `[4, 3, 1, 1]`.)

---

## Step 22 — An error inside a stream: status branch versus type branch (free; added 2026-11, review fix)

Lesson 3.6b says: after a stream starts, the API has already returned a 200, so it sends an error as an error event and the SDK does not retry. The event reaches Python as `anthropic.APIStatusError`, its HTTP status "is the stream's 200 or is missing", so a branch for one status does not catch it; check `e.type`. ([handle-errors](https://platform.claude.com/docs/en/api/handle-errors)) A tool use block cannot be partially recovered; you can resume from the most recent text block. ([streaming, error recovery](https://platform.claude.com/docs/en/build-with-claude/streaming)) This step shows both with fakes. The fake error is our own stand-in, not the SDK class.

**Do this.** In `reliability.py`, paste this above the line `DEMOS = {`:

```python
class FakeStreamError(Exception):
    """Stand-in for the APIStatusError an error event becomes. status_code is 200 or None."""
    def __init__(self, status_code, type_, api_message="Overloaded"):
        super().__init__(api_message)
        self.status_code, self.type, self.api_message = status_code, type_, api_message


def fake_stream(events, error):
    for ev in events:
        yield ev
    raise error                                   # the error event arrives after some output


def by_status(e):                                 # the WRONG branch for a stream
    s = e.status_code
    if s == 429 or (s is not None and s >= 500):
        return "retry"
    return "MISSED (status is 200 or None)"


def by_type(e):                                   # the right branch (which types to retry is our choice)
    return "retry" if e.type in ("overloaded_error", "api_error", "timeout_error", "rate_limit_error") else "raise"


def recovery(seen):
    in_tool = any(ev["type"] == "tool_use_start" for ev in seen)
    text = "".join(ev["text"] for ev in seen if ev["type"] == "text")
    if in_tool:
        return "restart the request; never resume inside a tool_use block"
    return f"may resume from the text so far: {text!r}"


def demo_stream():
    events = [{"type": "text", "text": "Let me check. "},
              {"type": "tool_use_start", "name": "get_order_status"},
              {"type": "input_json_delta", "partial_json": '{"order_id": "ORD-0'}]
    for status in (200, None):
        err = FakeStreamError(status, "overloaded_error")
        seen = []
        try:
            for ev in fake_stream(events, err):
                seen.append(ev)
        except FakeStreamError as e:
            print(f"status={e.status_code}: status branch -> {by_status(e)}; type branch -> {by_type(e)}")
    print("dropped inside a tool_use block:", recovery(seen))
    print("dropped after text only:", recovery(events[:1]))
    print("no error event and no message_stop:", "treat as dropped" if not any(
        ev["type"] == "message_stop" for ev in events) else "complete")
```

Then add `"stream": demo_stream` to the `DEMOS` dictionary (the usage line printed by Step 11 now ends with `|stream`). Run:

```bash
python reliability.py stream
```

**You should see:**

```text
status=200: status branch -> MISSED (status is 200 or None); type branch -> retry
status=None: status branch -> MISSED (status is 200 or None); type branch -> retry
dropped inside a tool_use block: restart the request; never resume inside a tool_use block
dropped after text only: may resume from the text so far: 'Let me check. '
no error event and no message_stop: treat as dropped
```

**Why:** the status-based branch is the one you would write for a normal request, and it misses a mid-stream error because the status is 200 or missing. The `e.type` branch catches it. The partial tool block is the part you cannot trust: its JSON was cut off (`'{"order_id": "ORD-0'`), so you restart rather than resume. The last line is the case with no error event at all: in Python a dropped connection is `httpx2.TransportError`, which is not an `APIError` ([errors](https://platform.claude.com/docs/en/api/errors)); the handle-errors page says the connection branch "might not catch" it, and for PHP says to check that a `message_stop` event arrived. A real stream also needs the SDK's message accumulation and a retry cap; none of that is in this fake. Which error types you retry is a team choice (not from the docs). A partial refusal must be discarded, not resumed (refusals page).

Try it: add a second event list that ends with a complete text block and a `{"type": "message_stop"}` and predict what the last line prints. (Answer: `complete`.)

---

## Finish

1. Keep `kit.py`, `runs/`, `reliability.py` and `log.md`. Lab 11 asks for three measured changes to one agent. The log format here is the one to use.
2. Add this final line to `log.md`: a one-sentence answer to "what would I try next, and what number would I expect to move?"
3. Answer the six "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.
4. Leave the virtual environment with `deactivate`.

**Checklist — you have seen each of these with your own eyes**

- [ ] A grader bug found with a reference answer, and fixed before the baseline.
- [ ] A baseline with accuracy, cost per trial and latency saved before any change.
- [ ] Failed transcripts read and counted by category.
- [ ] One hypothesis, one change, and a before-and-after table with cost in it.
- [ ] A repeat run that shows how large the noise is.
- [ ] An `api_error` that was counted and not hidden.
- [ ] A tool-error cap that ended a stuck trial.
- [ ] (Part B, added 2026-11, deepening) A retry that gave up on a time budget, and a breaker seen in all three states.
- [ ] A retry budget that ran dry and made later calls give up after one attempt, and the two ways to set it wrong (shared bucket, refill above the limit).
- [ ] A ladder whose per-rung counts show a failing primary that a plain "answered" count would hide.
- [ ] A double write without an idempotency key, and a single write with one.
- [ ] (Optional, Step 7b) A prompt-only fix logged with before-and-after numbers and a cost line.
- [ ] (Step 22) A status-based branch that misses a mid-stream error, an `e.type` branch that catches it, and a cut tool_use block that leads to a restart.
- [ ] A paired confidence interval for a real gain, and one for a gain that is inside the noise.
