Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `fake_model.py`, `capital_check.py` and the outputs stated for them.

# 1.7 Debug task — the capital-city checker

A colleague wrote a small script that asks a model one question and then tests the answer. It reads well and they say it is finished. It has **4 planted faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from `lesson.md` section 8.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 55 minutes.

**Cost:** none, if you use the offline route below. The script talks to a fake model that runs on your machine. You do not need an account, an API key or the `anthropic` package.

---

## The fake model

Save this as `fake_model.py`. It is test scaffolding. **It has no planted faults. Do not change it.**

It stands in for the Claude client and copies four behaviours from the lesson:

- It rejects `temperature`, `top_p` and `top_k`, as the current Claude API does.
- It does not word its answer the same way every time.
- It stops at `max_tokens` and reports why it stopped.
- (added 2026-11, deepening) On about one call in three, the reply starts with a block that is not text, and `usage` reports extra thinking tokens as part of `output_tokens`.

Simplifications: it counts each word as one token (real tokens are not words). The thinking tokens are not counted against `max_tokens` here, although on the real API they are. The block type name `"thinking"` is this fake's own choice: the lesson did not verify the real names.

```python
"""A stand-in for the Claude client. Runs offline. Test scaffolding only."""
import random
from types import SimpleNamespace

ANSWERS = [
    "The capital of France is Paris, and the river Seine runs through it.",
    "Paris is the capital of France, and the Seine flows through the city.",
    "France's capital is Paris, which sits on the river Seine.",
]


class FakeMessages:
    def __init__(self):
        self.calls = 0

    def create(self, **kwargs):
        for name in ("temperature", "top_p", "top_k"):
            if name in kwargs:
                raise RuntimeError(
                    f"Simulated 400 error: the request parameter '{name}' is not accepted."
                )
        self.calls += 1
        words = random.choice(ANSWERS).split()
        limit = kwargs["max_tokens"]
        was_cut = len(words) > limit
        words = words[:limit]
        thinks = random.random() < 1 / 3  # about one call in three starts with a thinking block
        thinking_tokens = 40 if thinks else 0
        content = []
        if thinks:
            content.append(SimpleNamespace(type="thinking", thinking="(pretend reasoning)"))
        content.append(SimpleNamespace(type="text", text=" ".join(words)))
        return SimpleNamespace(
            content=content,
            stop_reason="max_tokens" if was_cut else "end_turn",
            usage=SimpleNamespace(
                input_tokens=17,
                output_tokens=len(words) + thinking_tokens,
                output_tokens_details=SimpleNamespace(thinking_tokens=thinking_tokens),
            ),
        )


class FakeClient:
    def __init__(self):
        self.messages = FakeMessages()
```

---

## The code with the faults

Save this as `capital_check.py`.

```python
"""Capital-city checker. Learning prototype."""
import sys

from fake_model import FakeClient

MODEL = "claude-sonnet-5-5"
QUESTION = "In one sentence, what is the capital of France and which river runs through it?"
EXPECTED = "France's capital is Paris, which sits on the river Seine."


def ask(client, question):
    message = client.messages.create(
        model=MODEL,
        max_tokens=12,
        temperature=0,  # same answer every time
        messages=[{"role": "user", "content": question}],
    )
    text = ""
    for block in message.content:
        if block.type == "text":
            text += block.text
    return text


def self_test(client):
    return ask(client, QUESTION) == EXPECTED


def show_usage(client, question):
    message = client.messages.create(
        model=MODEL,
        max_tokens=1000,
        messages=[{"role": "user", "content": question}],
    )
    answer = message.content[0].text
    print("Billed output tokens:", message.usage.output_tokens, "| words shown:", len(answer.split()))


def make_client():
    if len(sys.argv) > 1 and sys.argv[1] == "real":
        import anthropic  # only needed for the optional real run
        return anthropic.Anthropic()
    return FakeClient()


if __name__ == "__main__":
    client = make_client()
    print("Complete answer:", ask(client, QUESTION))
    print("Self-test:", "PASS" if self_test(client) else "FAIL")
    show_usage(client, QUESTION)
```

Run it:

```bash
python3 capital_check.py
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "Every run dies with a traceback. The last line starts with `RuntimeError: Simulated 400 error`. The colleague says the same code worked against Claude last year."

**Symptom 2.** "I got past the crash. Now, on about two runs in three, the line that starts with `Complete answer:` shows a sentence that stops in the middle, like `The capital of France is Paris, and the river Seine runs through`. The script still calls it complete."

**Symptom 3.** "I changed nothing between runs, and the last line says `Self-test: PASS` on some runs and `Self-test: FAIL` on others. Roughly one run in three passes. Every answer I read was correct about France."

**Symptom 4 (added 2026-11, deepening).** "On about one run in three, the script ends with a traceback after the self-test lines: an `AttributeError` that says the object has no attribute `text`. On the other runs the last line starts with `Billed output tokens:` and works. Nobody changed the code between runs."

Symptom 1 hides the other three. You will see symptoms 2, 3 and 4 only after the script gets past symptom 1. The three do not depend on each other: each one stays until you fix its own fault. (Symptom 4 can only show up at the end of a run, so it also needs the earlier lines to get that far.)

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change that part of the code.
2. Fix the four faults in `capital_check.py`. Change as little as you can. Do not change `fake_model.py`.
3. Prove each fix. Run the script at least 10 times after your last change.
4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. One line of the code has a comment that states a belief about models. Write one sentence on why that belief is wrong, even on a system that does accept the setting.

**When all four are fixed, 10 runs in a row should show:**

| What | Expected |
|---|---|
| Tracebacks | None |
| The printed answer | Always one full sentence that names Paris and the Seine |
| The label next to it | Matches the answer: if you force a cut-off answer (for example by setting a tiny `max_tokens` in a test), the printed label is still true |
| The self-test verdict | The same on every one of the 10 runs |
| The last line (added 2026-11, deepening) | Always starts with `Billed output tokens:`. It is never a traceback. On runs where the fake added thinking tokens, the printed count is 40 higher than the words shown, and your fixed code can say so |
| The self-test against the real model (optional) | Still gives the same verdict, even though the wording matches none of the three fake sentences |

---

## Optional: one real run (small cost)

Only after all four faults are fixed. This needs the Part B setup from `lab.md` (virtual environment, `pip install anthropic`, `ANTHROPIC_API_KEY` set in your shell). Never put the key in a file.

```bash
python capital_check.py real
```

This makes a few short calls to `claude-sonnet-5-5`: one for the printed answer, plus one for each answer your fixed self-test asks for, plus one for the usage line. At the prices in `resources.md` that is well under 1 US cent in total for one-sentence answers. Check the current pricing page first.

The real model's wording will not match any of the three sentences in `fake_model.py`. If your fixed self-test still passes, your fix does not depend on wording. That is the point of fault 3.

On the real model, Claude Sonnet 5.5 has adaptive thinking on by default, so the usage line may meet a non-text block there too. Then compare your work with `solution.md`.
