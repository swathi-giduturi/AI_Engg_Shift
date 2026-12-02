Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_chat.py`, `repro.py` and the outputs stated for them.

# 1.8 Debug task — the chat runner with a context check

A colleague wrote this chat runner and says it is finished. It checks every request against the context window before sending, and short chats work. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8. Part 2 at the end of this file (added 2026-11, deepening) has a second small file with 3 more planted faults, so there are 6 in all.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. You do not need the real API or an API key for this task.

**Before you start.** Activate the lab's virtual environment first (`source .venv/bin/activate` in your lab `work/` folder). `buggy_chat.py` imports `anthropic` at the top, so the package must be installed even on the offline route.

All data is synthetic.

---

## The code

Save this as `buggy_chat.py`.

```python
"""Chat runner with a context check. Learning prototype."""
import os
import sys

import anthropic

WINDOWS = {
    "claude-haiku-4-5-20251001": 200_000,
    "claude-opus-5-5": 1_000_000,
}


def fits(client, model, system, messages, max_tokens):
    count = client.messages.count_tokens(
        model=model, system=system, messages=messages[-1:]
    )
    return count.input_tokens, count.input_tokens <= WINDOWS[model]


def run_chat(client, model, system, user_texts, max_tokens):
    messages = []
    for turn, user_text in enumerate(user_texts, start=1):
        messages.append({"role": "user", "content": user_text})
        counted, ok = fits(client, model, system, messages, max_tokens)
        if not ok:
            print(f"turn {turn}: counted={counted} NOT SENT, it would not fit")
            break
        response = client.messages.create(
            model=model, max_tokens=max_tokens, system=system, messages=messages
        )
        messages.append({"role": "assistant", "content": response.content})
        print(f"turn {turn}: counted={counted} used={response.usage.input_tokens} "
              f"out={response.usage.output_tokens} answer complete")
    return messages


if __name__ == "__main__":
    if not os.environ.get("ANTHROPIC_API_KEY"):
        sys.exit("ANTHROPIC_API_KEY is not set. Set it and run again.")
    run_chat(anthropic.Anthropic(), "claude-haiku-4-5-20251001",
             "You are a patient tutor. Answer in one sentence.", sys.argv[1:], 200)
```

What the code is meant to do: for each user message, add it to the conversation, check that the request fits, send it, add the reply to the conversation, and print one log line. In the log, `counted` is the number from the check, `used` is the input tokens the request really consumed, and `out` is the output tokens of the reply.

One line you have not met yet: `messages.append({"role": "assistant", "content": response.content})` adds the model's reply to the conversation, unchanged. Topic 2.1 teaches what is inside `response.content`. That line is correct. Do not change it.

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "In a long chat, the `counted` number in the log is almost the same on every turn, but `used` climbs on every turn. After a while the script died with an HTTP 400 error that said the prompt is too long. The log line just before the crash showed a tiny `counted` number."

**Symptom 2.** "I sent one long message. The check passed it: the log says `counted=900` against a window of 1,000. I had asked for up to 200 tokens of answer, but only 100 arrived, and the answer stops in the middle."

**Symptom 3.** "Every log line ends with `answer complete`. That includes replies that were clearly cut short, such as one where `out` is exactly the `max_tokens` I set."

---

## Reproduce the symptoms offline (free)

You need `fake_client.py` from `exercise.md` (section "Check kit, part 1"). Copy the `fake_client.py` code block into the same folder as `buggy_chat.py`, and read the short "How the fake behaves" list under it. Its token rule is made up: tokens = words x 3 for the model `fake-a`, which has a pretend window of 1,000 tokens. Then save this as `repro.py`.

```python
"""Reproduces the symptoms with a fake client. No API calls, no cost."""
import sys

import buggy_chat
from fake_client import FakeClient

buggy_chat.WINDOWS["fake-a"] = 1000   # made-up small window
SYSTEM = "You are a support assistant."  # 5 words, so 15 fake tokens

scenario = sys.argv[1]

if scenario == "1":
    # Eight short questions of 20 words. The fake model wants 90 tokens per reply.
    client = FakeClient(wants=[90])
    user_texts = ["question " * 20] * 8
    max_tokens = 200
elif scenario == "2":
    # One long message of 295 words. The fake model wants 150 tokens.
    client = FakeClient(wants=[150])
    user_texts = ["question " * 295]
    max_tokens = 200
elif scenario == "3":
    # One message of 95 words. The fake model wants 150 tokens, but max_tokens is 60.
    client = FakeClient(wants=[150])
    user_texts = ["question " * 95]
    max_tokens = 60
elif scenario == "4":
    # As scenario 2, but the count is 200 tokens too low (an exaggerated estimate error).
    client = FakeClient(wants=[150], count_error=-200)
    user_texts = ["question " * 295]
    max_tokens = 200
else:
    raise SystemExit("Usage: python repro.py 1|2|3|4")

buggy_chat.run_chat(client, "fake-a", SYSTEM, user_texts, max_tokens)
print("requests made:", len(client.messages.create_calls))
```

Run the first three scenarios:

```bash
python repro.py 1
python repro.py 2
python repro.py 3
```

**With the code as given**, you should see this.

Scenario 1:

```text
turn 1: counted=75 used=75 out=90 answer complete
turn 2: counted=75 used=225 out=90 answer complete
turn 3: counted=75 used=375 out=90 answer complete
turn 4: counted=75 used=525 out=90 answer complete
turn 5: counted=75 used=675 out=90 answer complete
turn 6: counted=75 used=825 out=90 answer complete
turn 7: counted=75 used=975 out=25 answer complete
Traceback (most recent call last):
  ...
fake_client.FakeAPIError: Simulated 400 invalid_request_error: prompt is too long
```

(The `...` stands for the middle of the traceback. Yours will list lines from `repro.py`, `buggy_chat.py` and `fake_client.py`. What matters is the last line.)

Scenario 2:

```text
turn 1: counted=900 used=900 out=100 answer complete
requests made: 1
```

Scenario 3:

```text
turn 1: counted=300 used=300 out=60 answer complete
requests made: 1
```

Scenario 4 is for after your fixes. It is described below.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_chat.py`. Change as little as you can. Keep the shape of the log line (`turn`, `counted`, `used`, `out`), and keep the `NOT SENT` line.
3. Prove each fix by running the scenarios again.

**When all three are fixed, you should see:**

| Scenario | Output |
|---|---|
| 1 | Turns 1 to 5 are sent. On each of them `counted` equals `used`: 75, 225, 375, 525, 675. Turn 6 prints `counted=825 NOT SENT`. Then `requests made: 5`. No traceback. |
| 2 | `turn 1: counted=900 NOT SENT` and `requests made: 0`. |
| 3 | One sent turn with `counted=300 used=300 out=60`. The line does not say `answer complete`. It says the answer was cut off, and it says why. Then `requests made: 1`. |
| 4 | One sent turn with `counted=700 used=900 out=100`. The line does not say `answer complete`. It says the answer was cut off, and it says why. Then `requests made: 1`. |

Scenario 4 imitates a count that is too low, so a request passes a correct check and still fills the window. In real use the docs say the difference is "a small amount". The fake exaggerates it so that you can see the effect.

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

5. Answer in one or two sentences each:
   - Compare the `out=` values across turns 1 to 7 in the scenario 1 log. What do you notice, and what does it mean?
   - After your fixes, scenario 1 stops at turn 6 although `counted=825` is under the window of 1,000. Why is stopping there the right decision?

**Optional, with a very small cost:** after fixing, run the real thing once with two short questions. That is two real requests to `claude-haiku-4-5-20251001`, each a few dozen input tokens and at most 200 output tokens: at most about $0.002 in total.

```bash
python buggy_chat.py "What is a token?" "And what is a context window?"
```

You should see two lines. On turn 2, `counted` and `used` are both larger than on turn 1, and they are equal or very close to each other.

Then do Part 2 below, and compare all your work with `solution.md`.

---

# Part 2 (added 2026-11, deepening) — the trim and budget helpers

A colleague also wrote three small helpers for a long tool-using agent run. They are used next to the chat runner above. They look reasonable and they run. They have **3 planted faults**, each one matching a common mistake from `lesson.md` section 8 (the mistakes marked "added 2026-11, deepening"). This part is fully offline, needs no key and costs nothing. All data is synthetic.

**Time:** about 30 minutes.

## The code

Save this as `buggy_trim.py`.

```python
"""Trim and budget helpers for a long tool-using run. Learning prototype."""


def trim_oldest(messages, count_fn, budget):
    """Drop the oldest user+assistant pair until the count fits the budget."""
    msgs = list(messages)
    while len(msgs) > 1 and count_fn(msgs) > budget:
        del msgs[:2]
    return msgs


def estimate_total_input(tokens_per_turn, turns):
    """Estimate the input tokens sent over a whole conversation.
    tokens_per_turn is the number of NEW tokens each turn adds."""
    return tokens_per_turn * turns


def itpm_used(usages):
    """Input tokens that count toward the per-minute input limit, over a list of usage dicts."""
    return sum(u["input_tokens"] + u["cache_read_input_tokens"] + u["cache_creation_input_tokens"]
               for u in usages)
```

## The symptoms

**Symptom 4.** "After trimming a long run that used tools, I printed the first kept message. It is a user message made of a `tool_result` block, and the tool call it answers is gone. The history I send no longer makes sense." (We did not verify which error, if any, the real API returns for this, so do not rely on one.)

**Symptom 5.** "Finance estimated the input for a 20-turn conversation of about 500 new tokens per turn at 10,000 tokens. The usage log summed to 105,000."

**Symptom 6.** "The dashboard says we used 1,520,000 input tokens in the last minute against a limit of 2,000,000, so we slowed the service down. But the API never returned a 429, and the `anthropic-ratelimit-input-tokens-remaining` header stayed high. Each request had `input_tokens` of 2,000 and `cache_read_input_tokens` of 150,000."

## Reproduce them offline

Save this as `repro_trim.py`.

```python
"""Reproduces symptoms 4 to 6 with synthetic data. No API calls, no cost."""
import buggy_trim as b


def plain(text):
    return {"role": "user", "content": text}


def reply(text):
    return {"role": "assistant", "content": text}


CONVO = [
    plain("q1"),
    {"role": "assistant", "content": [{"type": "tool_use", "id": "t1", "name": "lookup", "input": {}}]},
    {"role": "user", "content": [{"type": "tool_result", "tool_use_id": "t1", "content": "ok"}]},
    reply("a1"), plain("q2"), reply("a2"), plain("q3"),
]


def ten_per_message(messages):  # made up. Claude does not count like this.
    return 10 * len(messages)


print("--- trimming")
kept = b.trim_oldest(CONVO, ten_per_message, 50)
first = kept[0]
holds = "plain text" if isinstance(first["content"], str) else first["content"][0]["type"]
print("kept", len(kept), "messages; first is a", first["role"], "message holding:", holds)

print("--- cost estimate")
print("estimated:", b.estimate_total_input(500, 20))

print("--- rate limit")
USAGES = [{"input_tokens": 2000, "cache_read_input_tokens": 150000,
           "cache_creation_input_tokens": 0}] * 10
print("counted toward ITPM:", b.itpm_used(USAGES))
```

Run `python repro_trim.py`. With the code as given you should see:

```text
--- trimming
kept 5 messages; first is a user message holding: tool_result
--- cost estimate
estimated: 10000
--- rate limit
counted toward ITPM: 1520000
```

## Your task

1. For each symptom, write one sentence that names the cause and the line responsible, before you change any code.
2. Fix `buggy_trim.py`. Change as little as you can. Keep the function names and signatures.
3. Prove each fix by running `repro_trim.py` again. After the fixes, the trimming line must show a first message that is plain user text, the estimate must equal the sum a log would show for 500 new tokens per turn over 20 turns, and the ITPM figure must be what the API's default rule counts for ten of those requests.
4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
5. In one or two sentences: the trimmer's loop stops when one turn is left, even if that is over budget. Is that a fault? What should the caller do?

Then compare your work with `solution.md` Part D.
