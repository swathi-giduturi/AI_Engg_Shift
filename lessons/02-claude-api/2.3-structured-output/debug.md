Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_claims.py`, `repro.py` and the outputs stated for them.

# 2.3 Debug task — the expense-claim agent

A colleague wrote this agent and says it is finished. It reads a receipt with a tool and returns an `ExpenseClaim` object, which a second function routes to the right queue. On a normal receipt it works. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. You do not need the real API or an API key for this task.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). `buggy_claims.py` imports `anthropic` and `pydantic` at the top, so both must be installed even on the offline route.

All data is synthetic.

---

## The code

Save this as `buggy_claims.py`.

```python
"""Expense-claim agent. Learning prototype."""
import json
import sys

import anthropic
from pydantic import BaseModel, Field, ValidationError

MODEL = "claude-sonnet-5-5"
MAX_TURNS = 10
MAX_REPAIRS = 2

RECEIPTS = {  # synthetic data
    "R-501": {"merchant": "Northline Rail", "amount": 84.50, "note": "Train to client site"},
    "R-502": {"merchant": "Cafe Lumen", "amount": 12.00, "note": "Team lunch"},
}

TOOLS = [
    {
        "name": "finance_get_receipt",
        "description": (
            "Return one receipt by its ID: merchant, amount and the employee's note. "
            "Use this before you say anything about a receipt. Do not use it to "
            "search for receipts by merchant. receipt_id is the exact ID the user "
            "gave, such as R-501. The amount is in the company's home currency."
        ),
        "input_schema": {
            "type": "object",
            "properties": {"receipt_id": {"type": "string"}},
            "required": ["receipt_id"],
        },
    },
]


def run_tool(name, tool_input):
    if name == "finance_get_receipt":
        receipt_id = tool_input.get("receipt_id")
        if not isinstance(receipt_id, str) or receipt_id not in RECEIPTS:
            raise ValueError(
                f"No receipt with ID {receipt_id!r}. Receipt IDs look like 'R-501'. "
                "Ask the user to check the ID. Do not guess another one."
            )
        return {"receipt_id": receipt_id, **RECEIPTS[receipt_id]}
    raise ValueError(f"Unknown tool: {name}. Available: finance_get_receipt.")


class ExpenseClaim(BaseModel):
    receipt_id: str
    merchant: str
    amount: float = Field(gt=0)
    category: str


SCHEMA = {
    "type": "object",
    "properties": {
        "receipt_id": {"type": "string"},
        "merchant": {"type": "string"},
        "amount": {"type": "number"},
        "category": {"type": "string", "enum": ["travel", "meals", "other"]},
    },
    "required": ["receipt_id", "merchant", "amount", "category"],
    "additionalProperties": False,
}
OUTPUT_CONFIG = {"format": {"type": "json_schema", "schema": SCHEMA}}


def run_all_tools(response):
    results = []
    for block in response.content:
        if block.type == "tool_use":
            try:
                out = json.dumps(run_tool(block.name, block.input))
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": out})
            except Exception as exc:
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": str(exc), "is_error": True})
    return results


def run_agent(task, client):
    messages = [{"role": "user", "content": task}]
    repairs = 0
    for _ in range(MAX_TURNS):
        response = client.messages.create(
            model=MODEL, max_tokens=1024, tools=TOOLS,
            messages=messages, output_config=OUTPUT_CONFIG,
        )
        messages.append({"role": "assistant", "content": response.content})
        if response.stop_reason == "tool_use":
            messages.append({"role": "user", "content": run_all_tools(response)})
            continue
        text = next((b.text for b in response.content if b.type == "text"), "")
        try:
            return ExpenseClaim.model_validate_json(text)
        except ValidationError:
            repairs += 1
            if repairs > MAX_REPAIRS:
                raise RuntimeError(f"Still invalid after {MAX_REPAIRS} repairs")
            messages.append({"role": "user", "content":
                "That answer was not valid. Try again and return a JSON object only."})
    raise RuntimeError(f"Stopped after {MAX_TURNS} turns without a valid answer.")


def route(claim):
    """Pick the queue that handles this claim."""
    if claim.category == "travel":
        return "travel-desk"
    return "general-queue"


if __name__ == "__main__":
    claim = run_agent(
        f"Read receipt {sys.argv[1]} and file it as an expense claim. "
        "Use category travel for transport, meals for food and drink, other for the rest.",
        anthropic.Anthropic(),
    )
    print(claim)
    print("route:", route(claim))
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** The model declined one request. The user saw only `RuntimeError: Still invalid after 2 repairs`. The usage page shows three requests for that run, not one. Nothing in the output says the model declined. The same pattern was seen once more, on a run where the model's answer was cut short.

**Symptom 2.** For receipt R-502 the model's first answer had an `amount` of 0. The agent asked again, twice. The model sent back the identical answer both times, and the run failed. A colleague then pasted the same conversation into a chat window, added one sentence about the amount, and the model corrected it at once.

**Symptom 3.** The travel desk complains that some rail tickets never reach them. Those claims are found in the general queue. There is no error in any log, and the claims themselves look correct. It happens on some runs and not on others, for the same receipt.

---

## Reproduce the symptoms offline (free)

You need `fake_client.py` from `exercise.md` (section "Check kit, part 1"). Copy only the `fake_client.py` code block into the same folder as `buggy_claims.py`. Do not reuse the 2.2 file with the same name. Then save this as `repro.py`.

```python
"""Reproduces the three symptoms with scripted responses. No API calls, no cost."""
import json
import sys

from buggy_claims import route, run_agent
from fake_client import FakeClient, call, reply, reply_when, text

GET = "finance_get_receipt"


def claim_reply(receipt_id, merchant, amount, category):
    return reply("end_turn", text(json.dumps({
        "receipt_id": receipt_id, "merchant": merchant,
        "amount": amount, "category": category})))


scenario = sys.argv[1]

if scenario == "1":
    # Scenario for symptom 1.
    client = FakeClient([
        reply("refusal", text("I can't help with that request.")),
    ], repeat_last=True)
elif scenario == "2":
    # Scenario for symptom 2.
    client = FakeClient([
        reply("tool_use", call("toolu_1", GET, receipt_id="R-502")),
        reply_when("amount",
                   then=claim_reply("R-502", "Cafe Lumen", 12.0, "meals"),
                   otherwise=claim_reply("R-502", "Cafe Lumen", 0, "meals")),
    ], repeat_last=True)
elif scenario == "3":
    # Scenario for symptom 3.
    client = FakeClient([
        reply("tool_use", call("toolu_1", GET, receipt_id="R-501")),
        claim_reply("R-501", "Northline Rail", 84.5, "Travel"),
    ], repeat_last=True)
else:
    raise SystemExit("Usage: python repro.py 1|2|3")

try:
    claim = run_agent("scripted task", client)
    print("claim:", claim)
    print("route:", route(claim))
except RuntimeError as exc:
    print("FAILED:", exc)
print("requests made:", client.messages.calls)
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
```

**With the code as given**, you should see:

| Scenario | Output |
|---|---|
| 1 | `FAILED: Still invalid after 2 repairs` and `requests made: 3` |
| 2 | `FAILED: Still invalid after 2 repairs` and `requests made: 4` |
| 3 | A claim for Northline Rail, then `route: general-queue` and `requests made: 2` |

Scenario 3 does not fail. That is the problem.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_claims.py`. Change as little as you can. Do not rewrite the tool, the model class or the schema unless a fault is there.
3. Prove each fix by running the three scenarios again.

**When all three are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | A `FAILED:` line that gives the real reason the run has no result, and `requests made: 1` |
| 2 | A claim with an amount of 12.0, `route: general-queue`, and `requests made: 3` |
| 3 | The same claim as before, `route: travel-desk`, and `requests made: 2` |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

**Optional, with a very small cost:** after fixing, run the real thing once.

```bash
python buggy_claims.py R-501
```

Then compare your work with `solution.md`.
