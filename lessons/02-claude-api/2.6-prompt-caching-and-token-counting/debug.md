Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_report.py`, `repro.py` and the outputs stated for them.

# 2.6 Debug task — the release-notes cost report

A colleague added prompt caching to a release-notes helper and wrote a script that reports the before and after cost. The script runs without errors and prints a tidy report with a large saving. It has **3 planted faults**.
Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. You do not need the real API or an API key for this task.

**Before you start.** Activate the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder). `buggy_report.py` imports `anthropic` at the top, so the package must be installed even on the offline route.

All data is synthetic.

---

## The code

Save this as `buggy_report.py`.

```python
"""Before-and-after caching report for a release-notes helper. Learning prototype."""
import uuid

import anthropic

MODEL = "claude-sonnet-5-5"

# USD per million tokens. Read from the pricing page on 2026-11-25. Re-check before use.
PRICES = {
    "claude-sonnet-5-5": {"input": 2.00, "write_5m": 2.50, "read": 0.10, "output": 10.00},
    "claude-haiku-4-5-20251001": {"input": 1.00, "write_5m": 1.25, "read": 0.10, "output": 5.00},
}
PRICE = PRICES["claude-haiku-4-5-20251001"]

NOTES = "\n".join(
    f"Release {i}: fixed defect {1000 + i} in module-{i % 7}, "
    f"and changed the default timeout to {i + 30} seconds."
    for i in range(1, 121)
)

QUESTIONS = [
    "Which release fixed defect 1042?",
    "What is the default timeout after release 15?",
    "Which module did release 99 change?",
]


def build_request(question, cached):
    notes_block = {"type": "text", "text": NOTES}
    if cached:
        notes_block["cache_control"] = {"type": "ephemeral"}
    return {
        "model": MODEL,
        "max_tokens": 200,
        "system": [
            {"type": "text",
             "text": f"Request ID: {uuid.uuid4()}. You answer questions about release "
                     "notes. Use only the notes."},
            notes_block,
        ],
        "messages": [{"role": "user", "content": question}],
    }


def cost_of(usage, prices):
    """Cost in USD of one call."""
    return (usage.input_tokens * prices["input"]
            + usage.output_tokens * prices["output"]) / 1_000_000


def measure(client, cached):
    rows = []
    for question in QUESTIONS:
        usage = client.messages.create(**build_request(question, cached)).usage
        rows.append({
            "input": usage.input_tokens,
            "write": usage.cache_creation_input_tokens,
            "read": usage.cache_read_input_tokens,
            "output": usage.output_tokens,
            "cost": cost_of(usage, PRICE),
        })
    return rows


def print_report(label, rows):
    print(label)
    print("call | total input | cache write | cache read | output | cost USD")
    for number, row in enumerate(rows, start=1):
        print(number, "|", row["input"], "|", row["write"], "|", row["read"], "|",
              row["output"], "|", f"{row['cost']:.6f}")
    print("total input:", sum(row["input"] for row in rows),
          "| total cost:", f"{sum(row['cost'] for row in rows):.6f}")


def print_saving(before, after):
    before_cost = sum(row["cost"] for row in before)
    after_cost = sum(row["cost"] for row in after)
    print(f"Saving: {(before_cost - after_cost) / before_cost * 100:.1f} percent")


if __name__ == "__main__":
    client = anthropic.Anthropic()
    before = measure(client, cached=False)
    after = measure(client, cached=True)
    print_report("BEFORE (no caching)", before)
    print_report("AFTER (caching)", after)
    print_saving(before, after)
```

---

## The symptoms

These are written as reports from made-up colleagues. They describe what was seen, not the cause.

**Symptom 1.** "In the AFTER table, every call shows tokens in the cache write column. The cache read column is 0 on every call, however many times I run it and however quickly."

**Symptom 2.** "The report says each cached call used fewer than 100 input tokens in total, and that caching saves over 90 percent. But the prompt did not get shorter: we still send all 120 release notes with every question. And the usage page of our account shows that we spent more on input after turning caching on, not less."

**Symptom 3.** "Forget caching for a moment. Even in the BEFORE table, with no caching at all, the cost the script prints for a call is exactly half of what I get when I work that call out by hand from the pricing page."

---

## Reproduce the symptoms offline (free)

You need `fake_cache_client.py` from `exercise.md` (section "Check kit, part 1"). Copy only that code block into the same folder as `buggy_report.py`. It imitates the cache and keeps its own meter of the true total input of every call. Its token numbers are a rough stand-in, not real token counts.

Save this as `repro.py`.

```python
"""Reproduces the three symptoms with a fake cache. No API calls, no cost."""
from buggy_report import measure, print_report, print_saving
from fake_cache_client import FakeClient

client = FakeClient()
before = measure(client, cached=False)
after = measure(client, cached=True)
print_report("BEFORE (no caching)", before)
print_report("AFTER (caching)", after)
print_saving(before, after)
print("metered total input, calls 1-3 BEFORE then 1-3 AFTER:", client.messages.metered_input)
```

Run it:

```bash
python repro.py
```

**With the code as given, you should see:**

| Symptom | Where to look in the output |
|---|---|
| 1 | AFTER table: cache write above 0 and cache read 0 on all three calls |
| 2 | AFTER table: "total input" under 100 on each call, while the metered line shows thousands for the same calls. The saving line is over 90 percent |
| 3 | BEFORE table, call 1: take the "total input" and "output" numbers, work out the cost of BEFORE call 1 by hand from the pricing page and compare with the cost printed |

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_report.py`. Change as little as you can. Keep the function names and the report layout, because `repro.py` uses them.
3. Prove each fix by running `repro.py` again.

**When all three are fixed, you should see:**

| What | Expected |
|---|---|
| BEFORE table | Cache write 0 and cache read 0 on all three calls |
| AFTER table, call 1 | Cache write above 0, cache read 0 |
| AFTER table, calls 2 and 3 | Cache write 0, cache read above 0 |
| Every printed number | Agrees with the metered line and with a hand calculation at the prices of the model you call |
| AFTER call 1 cost | Higher than BEFORE call 1 cost |
| Saving line | Still positive, but far below 90 percent. By our hand arithmetic on the fake's numbers it is about half. We did not run it |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. One more question to answer in writing: before your fixes, was caching saving this team money, costing them money, or neither? Give the reason from the price multipliers.

**Optional, with a small cost:** after fixing, run the real thing once. It makes 6 calls with a prompt of a few thousand tokens each, a few US cents at the prices read on 2026-11-25.

```bash
python buggy_report.py
```

Then compare your work with `solution.md`.
