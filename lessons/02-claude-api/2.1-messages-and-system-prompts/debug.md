Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_bot.py`, `repro.py` and the outputs stated for them.

# 2.1 Debug task — the onboarding helper bot

A colleague wrote this bot for new starters at a made-up company and says it is finished. A single question gets a good answer. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 40 minutes.

**Cost:** none, if you use the offline route below. You do not need the real API or an API key for this task.

**Before you start.** Activate the lab's virtual environment first (`source .venv/bin/activate` in your lab `work/` folder). `buggy_bot.py` imports `anthropic` at the top, so the package must be installed even on the offline route.

All data is synthetic.

---

## The code

Save this as `buggy_bot.py`.

```python
"""Onboarding helper bot. Learning prototype."""
import anthropic

MODEL = "claude-haiku-5-5"

SYSTEM = (
    "You are the onboarding helper for a made-up company called Larkfield. "
    "Answer questions from new starters in at most three short sentences. "
    "Facts you may use: the office opens at 08:30. Laptops are collected from "
    "the IT desk on floor 2. The first-week buddy is assigned by the team lead. "
    "If a question is not covered by these facts, say that you do not know."
)

QUESTIONS = [  # synthetic
    "Where do I collect my laptop?",
    "Which floor is that on?",
    "And what time does the building it is in open?",
]

STOP_NOTES = {
    "end_turn": "finished naturally",
    "max_tokens": "hit the max_tokens limit",
    "stop_sequence": "stopped at a stop sequence",
}


def text_of(response):
    return "".join(b.text for b in response.content if b.type == "text")


def ask(history, question, client):
    messages = history + [{"role": "user", "content": question}]
    response = client.messages.create(
        model=MODEL, max_tokens=200, system=SYSTEM, messages=messages
    )
    messages.append({"role": "assistant", "content": text_of(response)})
    return response


def run_chat(questions, client):
    history = []
    answered = 0
    for turn, question in enumerate(questions, start=1):
        try:
            response = ask(history, question, client)
        except Exception as exc:
            print(f"[turn {turn}] request failed: {type(exc).__name__}")
            break
        note = STOP_NOTES[response.stop_reason]
        usage = response.usage
        print(f"[turn {turn}] stop_reason={response.stop_reason} | {note} | "
              f"in={usage.input_tokens} out={usage.output_tokens}")
        print(text_of(response))
        answered += 1
    return f"{answered} of {len(questions)} questions answered in full"


if __name__ == "__main__":
    print(run_chat(QUESTIONS, anthropic.Anthropic()))
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "I asked where to collect my laptop and got a good answer. Then I asked 'Which floor is that on?' and the bot asked me what I was talking about. It forgets everything between questions." A developer adds: "The `in=` number in the trace barely changes from turn to turn. I expected it to grow."

**Symptom 2.** "One answer stopped in the middle of a sentence. The bot went straight on to my next question, and at the end it told me '3 of 3 questions answered in full'. That was not true." No exception was raised, and nothing was printed by the `except` branch.

**Symptom 3.** "One run died with a Python traceback. The last line was `KeyError: 'refusal'`." The developer checked: the HTTP request had succeeded.

---

## Reproduce the symptoms offline (free)

You need `fake_client.py` from `exercise.md` (section "Check kit, part 1"). Copy only the `fake_client.py` code block into the same folder as `buggy_bot.py`. Then save this as `repro.py`.

```python
"""Reproduces the three symptoms with scripted replies. No API calls, no cost."""
import sys

from buggy_bot import QUESTIONS, run_chat
from fake_client import FakeClient, reply, text

scenario = sys.argv[1]

if scenario == "1":
    # Scenario for symptom 1.
    client = FakeClient([
        reply("end_turn", text("From the IT desk."), input_tokens=60, output_tokens=6),
        reply("end_turn", text("Floor 2."), input_tokens=80, output_tokens=4),
        reply("end_turn", text("At 08:30."), input_tokens=100, output_tokens=5),
    ])
elif scenario == "2":
    # Scenario for symptom 2.
    client = FakeClient([
        reply("end_turn", text("From the IT desk."), input_tokens=60, output_tokens=6),
        reply("max_tokens", text("The IT desk is on"), input_tokens=80, output_tokens=200),
        reply("end_turn", text("At 08:30."), input_tokens=100, output_tokens=5),
    ])
elif scenario == "3":
    # Scenario for symptom 3.
    client = FakeClient([
        reply("refusal"),
        reply("end_turn", text("Floor 2.")),
        reply("end_turn", text("At 08:30.")),
    ])
elif scenario == "3b":
    # A second scenario for symptom 3: a stop reason this script has never seen.
    client = FakeClient([
        reply("brand_new_reason", text("Some text.")),
        reply("end_turn", text("Floor 2.")),
        reply("end_turn", text("At 08:30.")),
    ])
else:
    raise SystemExit("Usage: python repro.py 1|2|3|3b")

print(run_chat(QUESTIONS, client))
print("requests made:", client.messages.calls)
print("messages sent per request:", [len(r["roles"]) for r in client.messages.requests])
```

Run each scenario:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
python repro.py 3b
```

**With the code as given**, you should see this.

| Scenario | What the last lines show |
|---|---|
| 1 | `3 of 3 questions answered in full`, `requests made: 3`, `messages sent per request: [1, 1, 1]` |
| 2 | The text `The IT desk is on` printed as an answer, then `3 of 3 questions answered in full` and `requests made: 3` |
| 3 | A traceback ending in `KeyError: 'refusal'` |
| 3b | A traceback ending in `KeyError: 'brand_new_reason'` |

The fake client returns the same scripted replies whatever you send it, so in scenario 1 the answers look fine. With the real API they would not.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_bot.py`. Change as little as you can. Do not rewrite the system prompt or `text_of`.
3. Prove each fix by running the four scenarios again.

**When all three are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | `3 of 3 questions answered in full`, `requests made: 3`, `messages sent per request: [1, 3, 5]` |
| 2 | The reader is told that the second answer is incomplete. The summary line is `1 of 3 questions answered in full`. `requests made: 2` |
| 3 | No traceback. The trace line for turn 1 says in plain words what happened. The summary line is `0 of 3 questions answered in full`. `requests made: 1` |
| 3b | No traceback. The trace line for turn 1 warns that the script does not know this stop reason. The summary line is `0 of 3 questions answered in full`. `requests made: 1` |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

**Optional, with a very small cost:** after fixing, run the real thing once. It makes three short requests on `claude-haiku-5-5`, which is well under one US cent at the listed prices.

```bash
python buggy_bot.py
```

Check that the second and third answers make sense, and that `in=` grows on every turn.

Then compare your work with `solution.md`.
