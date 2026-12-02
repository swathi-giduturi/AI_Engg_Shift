Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_test.py`, `repro.py` and the outputs stated for them.

# 1.9 Debug task — the ticket-router test that "proves" the new prompt

A colleague wrote this test script and attached its output to a pull request with the words "the clear prompt is more consistent, here are the numbers". The script runs and prints tidy numbers. It has **4 planted faults** (the fourth was added 2026-11, deepening).

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 40 minutes.

**Cost:** none, if you use the offline route below. You do not need the real API or an API key for this task.

**Before you start.** Activate the lab's virtual environment first (`source .venv/bin/activate` in your lab `work/` folder), then make a new folder for this task. `buggy_test.py` imports `anthropic` at the top, so the package must be installed even on the offline route.

All data is synthetic.

---

## The code

Save this as `buggy_test.py`.

```python
"""Ticket-router prompt test. Learning prototype."""
import json
import os
import sys
from collections import Counter

import anthropic

MODEL = "claude-sonnet-5-5"
CHEAP_MODEL = "claude-haiku-5-5"  # the vague prompt is short, so the cheaper model will do

LABELS = {"billing", "technical", "other"}
TICKETS = [  # synthetic data
    "I was billed after I cancelled my plan.",
    "Login fails with error 500 since this morning.",
    "Can I get an invoice with our company address on it?",
    "The export button does nothing on Windows.",
    "Do you sponsor student hackathons?",
]
RUNS = 5
MAX_CALLS = 60  # hard cap: 5 tickets x 5 runs x 2 versions = 50 calls

VAGUE_SYSTEM = None
VAGUE_PROMPT = "What kind of ticket is this?\n\n{ticket}"

CLEAR_SYSTEM = "You are a support ticket router for an online software company."
CLEAR_PROMPT = """<context>
Your reply is read by a program, not a person. The program sends the ticket
to the team whose name matches your reply, so any extra word breaks the routing.
</context>

<instructions>
1. Read the ticket inside the <ticket> tags.
2. Choose the one label that fits best: billing, technical or other.
3. If the ticket is about money in any way (charges, refunds, invoices), choose billing.
4. Reply with the label word only: one lower-case word on one line.
</instructions>

<examples>
<example>
<ticket>I was charged twice this month.</ticket>
<reply>billing</reply>
</example>
<example>
<ticket>The app crashes when I upload a photo.</ticket>
<reply>technical</reply>
</example>
<example>
<ticket>Your update broke the export button and I want a refund.</ticket>
<reply>billing</reply>
</example>
<example>
<ticket>Do you have an office in Pune?</ticket>
<reply>other</reply>
</example>
</examples>

<ticket>
{ticket}
</ticket>"""


def ask(client, model, system, prompt, effort):
    kwargs = {"model": model, "max_tokens": 4096,
              "thinking": {"type": "adaptive"},
              "output_config": {"effort": effort},
              "messages": [{"role": "user", "content": prompt}]}
    if system:
        kwargs["system"] = system
    message = client.messages.create(**kwargs)
    return message.content[0].text


def test_version(client, name, model, system, template, effort):
    passed, agreed, total, raw = 0, 0, 0, []
    for ticket in TICKETS:
        outputs = [ask(client, model, system, template.format(ticket=ticket), effort)
                   for _ in range(RUNS)]
        cleaned = [o.strip().lower() for o in outputs]
        passed += sum(c in LABELS for c in cleaned)
        agreed += Counter(cleaned).most_common(1)[0][1]
        total += RUNS
        raw.append({"ticket": ticket, "outputs": outputs})
    with open(f"raw_{name}.json", "w") as f:
        json.dump({"model": model, "version": name, "results": raw}, f, indent=2)
    print(f"{name}: valid label {passed}/{total}, agreement {agreed}/{total}")


def main(client):
    assert len(TICKETS) * RUNS * 2 <= MAX_CALLS, "Too many calls. Lower RUNS."
    test_version(client, "vague", CHEAP_MODEL, VAGUE_SYSTEM, VAGUE_PROMPT, "low")
    test_version(client, "clear", MODEL, CLEAR_SYSTEM, CLEAR_PROMPT, "high")


if __name__ == "__main__":
    if not os.environ.get("ANTHROPIC_API_KEY"):
        sys.exit("ANTHROPIC_API_KEY is not set. Set it and run again.")
    main(anthropic.Anthropic())
```

---

## The symptoms

These are written as reports from made-up colleagues. They describe what was seen, not the cause.

**Symptom 1.** A reviewer opened `raw_vague.json` and `raw_clear.json` side by side, read only the first three lines of each, and rejected the pull request: "These two files cannot be compared. The gap between your two result lines may have nothing to do with the prompt." The script had run without any error.

**Symptom 2.** On some runs the script dies part-way through with a Python traceback. The last line starts with `AttributeError` and mentions `text`. On other runs, with no change to the code, it finishes normally. No raw file is written for the version that was running when it died.

**Symptom 3.** On one run the account's usage page showed that almost every reply had used the full output limit. The script still printed `valid label 25/25` for that version. Nobody trusted the number, and nobody could say what it should have been.

**Symptom 4 (added 2026-11).** A second reviewer, reading the usage page after a real run, wrote: "The clear version's calls used many more output tokens per reply than the vague version's, though both replies are one word. The prompt text alone does not explain that gap. I cannot tell how much of your consistency result comes from the prompt." Scenario 4 below prints one extra line that helps.

---

## Reproduce the symptoms offline (free)

You need `fake_llm.py` from `exercise.md` (section "Check kit, part 1"). Copy only that code block into the same folder as `buggy_test.py`. Then save this as `repro.py`.

```python
"""Reproduces the four symptoms with scripted replies. No API calls, no cost."""
import sys

import buggy_test
from fake_llm import FakeClient, reply, text, thinking

scenario = sys.argv[1] if len(sys.argv) > 1 else ""

if scenario == "1":
    # Scenario for symptom 1.
    client = FakeClient(reply("end_turn", text("billing")))
elif scenario == "2":
    # Scenario for symptom 2.
    client = FakeClient(reply("end_turn", thinking(), text("billing")))
elif scenario == "3":
    # Scenario for symptom 3.
    client = FakeClient(reply("max_tokens", text("billing")))
elif scenario == "4":
    # Scenario for symptom 4 (added 2026-11).
    client = FakeClient(reply("end_turn", text("billing")))
else:
    raise SystemExit("Usage: python repro.py 1|2|3|4")

buggy_test.main(client)
print("requests made:", client.messages.calls)
print("models requested:", sorted({request["model"] for request in client.messages.requests}))
print("efforts requested:", sorted({request["output_config"]["effort"]
                                    for request in client.messages.requests}))
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
python repro.py 4
```

The fake client gives the same scripted reply to every request. It does not read the prompt. Its numbers say nothing about either prompt. They only show how the script handles each kind of reply.

**With the code as given:**

| Scenario | What you see |
|---|---|
| 1 | Two result lines, both `valid label 25/25, agreement 25/25`. Then `requests made: 50`. Then a `models requested:` line and an `efforts requested:` line. Read both, and the first lines of the two raw files. |
| 2 | A traceback. Its last line starts with `AttributeError` and mentions `text`. |
| 3 | Two result lines, both `valid label 25/25, agreement 25/25`, although every scripted reply was cut off. |
| 4 | The same two result lines and `requests made: 50`, then the two lines `models requested:` and `efforts requested:`. Read the second one. |

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the four faults in `buggy_test.py`. Change as little as you can. Do not rewrite the prompts.
3. Prove each fix by running the four scenarios again.

**When all four are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | The same two result lines, `requests made: 50`, and `models requested:` and `efforts requested:` lines that a reviewer would accept: each holds one value. Both raw files agree on their `"model"` line. |
| 2 | No traceback. Two result lines, both `valid label 25/25, agreement 25/25`, and `requests made: 50`. |
| 3 | No cut-off reply is counted as a valid label, and the raw files do not keep a cut-off reply's text as if it were a real answer. |
| 4 | The same result lines, and an `efforts requested:` line with one value. |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. One more question, for after scenario 3 passes. Look at the agreement number it prints. Is that a number you would put in a report? Write two sentences. `solution.md` discusses it.

**Optional, with a small cost:** after fixing, run the real thing once. It makes 50 calls. See the cost note at the top of `lab.md`.

```bash
python buggy_test.py
```

Then compare your work with `solution.md`.
