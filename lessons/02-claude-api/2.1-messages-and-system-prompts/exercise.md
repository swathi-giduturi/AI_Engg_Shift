Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`fake_client.py`, `check_offline.py`) and the outputs stated for it.

# 2.1 Solo exercise — a bug-report intake assistant

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 75 minutes.

**Cost.** Checks 1 and 2 use a scripted fake client and cost nothing. Check 3 makes two real runs of at most 4 short requests each on `claude-haiku-5-5`. At the listed prices (from $0.10 per million input tokens and $0.50 per million output tokens) that is well under one US cent. Prices can change, so look at the usage page of your account afterwards.

**Before you start.** Activate the lab's virtual environment first (`source .venv/bin/activate` in your lab `work/` folder). `intake.py` imports `anthropic` at the top, so the package must be installed even for the free offline checks. The offline checks do not need an API key.

---

## Goal

A tester types a vague bug description, such as "the export button does nothing". You will write a script that holds a short conversation with the tester. The model asks for one missing detail at a time. When it has enough, it writes a bug report and then writes an end marker. Your script uses that marker as a stop sequence, so the stop reason tells your code that the report is finished.

The model is told what to do by a system prompt that you write. The tester's lines are a fixed list in the file, so that repeated runs can be compared. All data is synthetic. No real bug tracker is touched.

In the lab, the script reported each stop reason. Here it must also **act** on each one.

---

## Starter data

This is data, not logic. Copy it to the top of a new file named `intake.py`.

```python
MODEL = "claude-haiku-5-5"
MAX_TOKENS = 400
DONE_MARKER = "REPORT-END"

USER_TURNS = [  # synthetic tester lines
    "The export button does nothing.",
    "Steps: log in as a viewer, open the Orders page, click Export CSV.",
    "Expected: a CSV file downloads. Actual: nothing happens and no error is shown.",
    "That is everything I know. Please write the report now.",
]
```

---

## Requirements

### R1. Module layout

`intake.py` must expose these names, because the check script imports them.

| Name | What it is |
|---|---|
| `MODEL`, `MAX_TOKENS`, `DONE_MARKER`, `USER_TURNS` | The starter data. |
| `SYSTEM` | The system prompt, a plain string that you write. |
| `text_of(response)` | Returns the reply text as one string. |
| `run_intake(user_turns, client)` | Runs one conversation and returns a dictionary. `client` is passed in. Do not create the client inside this function. |

When the file is run as a script, it creates `anthropic.Anthropic()`, calls `run_intake(USER_TURNS, client)`, then prints the status and the final text.

### R2. The system prompt

Write `SYSTEM` yourself, using what you learned in topic 1.9. It must tell the model:

- Its job: help a tester turn a vague bug description into a clear bug report.
- To ask for one missing detail at a time, in one short sentence.
- Which details it needs: steps to reproduce, expected result, actual result.
- Not to invent details the tester did not give.
- The format of the finished report: four headings, `Title`, `Steps`, `Expected`, `Actual`.
- To write `REPORT-END` on its own line after the report, and at no other time.

Build the marker into the string from `DONE_MARKER`, so that the two can never disagree.

### R3. `text_of`

- Joins the text of every content block whose type is `"text"`, in order.
- Skips blocks of any other type without failing.
- Returns an empty string when there are no text blocks.

### R4. The conversation

For each line in `user_turns`, in order:

- Append it to the history as a `user` message.
- Send one request with `model`, `max_tokens`, `system`, the **whole** history, and `stop_sequences` holding `DONE_MARKER`.
- Print exactly one trace line in this fixed format:

  ```text
  [turn N] stop_reason=<reason> | <note> | in=<input tokens> out=<output tokens>
  ```

  `<note>` is a short plain-English meaning of the stop reason. For a stop reason your code has no branch for, the note must contain the word `WARNING`.
- Then act on the stop reason, using the table in R5.

The history lives in one list inside `run_intake`. The system prompt is never an entry in that list.

### R5. Acting on each stop reason

| What came back | What your code does | `status` |
|---|---|---|
| `end_turn` with text | Append the reply to the history as an `assistant` message. Go on to the next tester line. | (continue) |
| `end_turn` with no text | Stop. Do not append it. Do not send the same request again. | `empty` |
| `stop_sequence` | The report is finished. Stop. | `done` |
| `max_tokens` | Stop. Do not append the cut-off reply. | `cut_off` |
| `refusal` | Stop. | `refused` |
| Any other value | Stop. Do not crash. | `unknown` |
| The tester lines ran out and the marker never came | (the loop ended) | `unfinished` |

A reply is appended to the history only in the first row.

### R6. The return value

`run_intake` returns a dictionary with exactly these keys.

| Key | Value |
|---|---|
| `status` | One of `done`, `unfinished`, `cut_off`, `refused`, `empty`, `unknown`. |
| `final_text` | The text of the last reply received. When the status is `cut_off`, the text must have a notice added to it that contains the word `incomplete`. |
| `turns` | A list with one dictionary per request: `turn` (1, 2, 3, ...), `stop_reason`, `input_tokens`, `output_tokens`. |
| `messages` | The history list as it stands at the end. |

---

## Constraints

- Only the Python standard library and the `anthropic` package.
- The API key comes from the `ANTHROPIC_API_KEY` environment variable. It never appears in a file, in a print, or in an error message.
- No `temperature`, `top_p` or `top_k`. Control the behaviour with the system prompt.
- No prefill: every request ends with a `user` message.
- No `"role": "system"` message in the history. Use the top-level `system` parameter.
- Decide what to do from `stop_reason`. Never search the reply text for the marker.
- No keyboard input, no files, no network calls other than the Claude API.
- No tools. They belong to topic 2.2.

---

## How to check it works

### Check kit, part 1 — `fake_client.py`

This is test scaffolding, not part of your answer. Copy it into the same folder as `intake.py`. It is a scripted stand-in for the Anthropic client. It returns the replies you give it, in order, and it records what your code sent. It also copies three rules from the lesson: no sampling settings, no `system` message as the first entry, and no `assistant` message as the last entry. It checks far less than the real API does.

```python
"""Scripted stand-in for the Anthropic client. Costs nothing. Test scaffolding only."""
from types import SimpleNamespace

SAMPLING_SETTINGS = ("temperature", "top_p", "top_k")


def text(value):
    return SimpleNamespace(type="text", text=value)


def other_block():
    """A content block that is not text. It has no .text attribute."""
    return SimpleNamespace(type="other")


def reply(stop_reason, *blocks, stop_sequence=None, input_tokens=10, output_tokens=5):
    return SimpleNamespace(
        id="msg_fake",
        type="message",
        role="assistant",
        model="fake-model",
        content=list(blocks),
        stop_reason=stop_reason,
        stop_sequence=stop_sequence,
        usage=SimpleNamespace(input_tokens=input_tokens, output_tokens=output_tokens),
    )


class FakeMessages:
    def __init__(self, script):
        self.script = list(script)
        self.calls = 0
        self.requests = []

    def create(self, **kwargs):
        for name in ("model", "max_tokens", "messages"):
            if name not in kwargs:
                raise RuntimeError(f"Simulated 400: the required setting {name!r} is missing")
        for name in SAMPLING_SETTINGS:
            if name in kwargs:
                raise RuntimeError(f"Simulated 400: {name} is not supported on current models")
        messages = kwargs["messages"]
        if not messages:
            raise RuntimeError("Fake client: the messages list is empty")
        roles = [message["role"] for message in messages]
        if roles[0] == "system":
            raise RuntimeError(
                "Simulated 400: a system message cannot be the first entry in messages"
            )
        if roles[-1] == "assistant":
            raise RuntimeError(
                "Simulated 400: messages ends with an assistant message (prefill)"
            )
        if self.calls >= len(self.script):
            raise RuntimeError(
                "Fake client: the script has no more replies. "
                "The code made more requests than this scenario expects."
            )
        self.requests.append({
            "system": kwargs.get("system"),
            "stop_sequences": list(kwargs.get("stop_sequences") or []),
            "roles": roles,  # a snapshot of the roles at the time of the call
        })
        self.calls += 1
        return self.script[self.calls - 1]


class FakeClient:
    def __init__(self, script):
        self.messages = FakeMessages(script)
```

### Check kit, part 2 — `check_offline.py`

Copy this into the same folder too.

```python
"""Offline checks for intake.py. No API calls, no cost."""
import contextlib
import io

import intake
from fake_client import FakeClient, other_block, reply, text

TURNS = [
    "The export button does nothing.",
    "I click Export CSV on the Orders page.",
    "I expected a file to download. Nothing happens.",
]
MARKER = intake.DONE_MARKER


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def run(script):
    """Run one scripted conversation. Returns the result, the requests and the trace lines."""
    fake = FakeClient(script)
    captured = io.StringIO()
    with contextlib.redirect_stdout(captured):
        result = intake.run_intake(list(TURNS), fake)
    trace = [line for line in captured.getvalue().splitlines() if line.startswith("[turn ")]
    return result, fake.messages.requests, trace


# --- Check 1: the system prompt and text_of ---
check("1a SYSTEM is a string of several sentences that names the marker",
      isinstance(intake.SYSTEM, str) and MARKER in intake.SYSTEM
      and intake.SYSTEM.count(".") >= 3)
check("1b text_of joins text blocks and skips other blocks",
      intake.text_of(reply("end_turn", other_block(), text("Hello, "), text("tester.")))
      == "Hello, tester.")
check("1c text_of returns an empty string when there is no text",
      intake.text_of(reply("end_turn")) == "")

# --- Check 2a: two questions, then the finished report ---
result, requests, trace = run([
    reply("end_turn", text("What steps lead to the problem?"),
          input_tokens=40, output_tokens=8),
    reply("end_turn", text("What did you expect to happen?"),
          input_tokens=70, output_tokens=9),
    reply("stop_sequence", text("Title: Export CSV does nothing\nSteps: ..."),
          stop_sequence=MARKER, input_tokens=100, output_tokens=30),
])
check("2a status is done", result["status"] == "done")
check("2a made exactly 3 requests", len(requests) == 3)
check("2a sent the whole history every time",
      [len(r["roles"]) for r in requests] == [1, 3, 5])
check("2a roles alternate and end with user",
      requests[-1]["roles"] == ["user", "assistant", "user", "assistant", "user"])
check("2a sent the system prompt as the top-level setting on every request",
      all(r["system"] == intake.SYSTEM for r in requests))
check("2a sent the marker as a stop sequence on every request",
      all(MARKER in r["stop_sequences"] for r in requests))
check("2a final_text holds the report",
      "Export CSV does nothing" in result["final_text"])
check("2a turns records each stop reason",
      [t["stop_reason"] for t in result["turns"]]
      == ["end_turn", "end_turn", "stop_sequence"])
check("2a turns records the token counts",
      [(t["input_tokens"], t["output_tokens"]) for t in result["turns"]]
      == [(40, 8), (70, 9), (100, 30)])
check("2a one trace line per turn, in the fixed format",
      len(trace) == 3
      and all("stop_reason=" in line and "in=" in line and "out=" in line for line in trace))
check("2a the third trace line shows its stop reason and counts",
      len(trace) == 3 and "stop_reason=stop_sequence" in trace[2]
      and "in=100" in trace[2] and "out=30" in trace[2])

# --- Check 2b: the second reply is cut off ---
result, requests, trace = run([
    reply("end_turn", text("What steps lead to the problem?")),
    reply("max_tokens", text("The steps you gave are")),
    reply("end_turn", text("This reply must never be requested.")),
])
check("2b status is cut_off", result["status"] == "cut_off")
check("2b stopped after 2 requests", len(requests) == 2)
check("2b final_text keeps the partial text and says it is incomplete",
      "The steps you gave are" in result["final_text"]
      and "incomplete" in result["final_text"].lower())
check("2b the cut-off reply is not in the history",
      [m["role"] for m in result["messages"]] == ["user", "assistant", "user"])

# --- Check 2c: a refusal ---
result, requests, trace = run([
    reply("refusal"),
    reply("end_turn", text("This reply must never be requested.")),
])
check("2c status is refused", result["status"] == "refused")
check("2c stopped after 1 request", len(requests) == 1)

# --- Check 2d: a stop reason the code has never seen ---
result, requests, trace = run([
    reply("brand_new_reason", text("Some text.")),
    reply("end_turn", text("This reply must never be requested.")),
])
check("2d status is unknown, and nothing crashed", result["status"] == "unknown")
check("2d stopped after 1 request", len(requests) == 1)
check("2d the trace line carries a WARNING", len(trace) == 1 and "WARNING" in trace[0])

# --- Check 2e: the tester lines run out before the marker comes ---
result, requests, trace = run([
    reply("end_turn", text("What steps lead to the problem?")),
    reply("end_turn", text("What did you expect to happen?")),
    reply("end_turn", text("What happened instead?")),
])
check("2e status is unfinished", result["status"] == "unfinished")
check("2e made one request per tester line", len(requests) == 3)
check("2e final_text is the last reply", result["final_text"] == "What happened instead?")

# --- Check 2f: an empty reply ---
result, requests, trace = run([
    reply("end_turn"),
    reply("end_turn", text("This reply must never be requested.")),
])
check("2f status is empty", result["status"] == "empty")
check("2f the empty reply was not retried", len(requests) == 1)
```

Run it:

```bash
python check_offline.py
```

**Pass mark:** 28 lines, and every one starts with `PASS`. If the script crashes instead, read the last line of the traceback:

- `Simulated 400: ...` means your request broke one of the three rules the fake client copies. The message says which.
- `Fake client: the script has no more replies` means your code sent a request after it should have stopped.
- `KeyError` on `result[...]` or `t[...]` means your return value is missing a key from R6.
- `AttributeError` about `text` means `text_of` read a block that is not a text block.

### Check 3 — two real runs (small cost)

```bash
python intake.py
```

Run it twice. The wording will differ from run to run. The shape should not.

Expected on a good run:

- Up to four trace lines, one per request, with `in=` growing from turn to turn.
- The early turns show `stop_reason=end_turn`, and the reply is one short question.
- The last trace line shows `stop_reason=stop_sequence`, and the status is `done`.
- The final text is a report with the four headings `Title`, `Steps`, `Expected` and `Actual`. It contains nothing the tester did not say.

Look at the end of the final text. Is `REPORT-END` in it? The brief could not confirm whether the matched stop sequence is included in the returned text. Write down what you see. If it is there, your script can say so, but do not use it to decide anything.

What to do with other results:

| You see | Likely cause | What to change |
|---|---|---|
| `unfinished` on both runs | The model never wrote the marker. A system prompt is an instruction, not a guarantee. | Make the marker instruction in `SYSTEM` clearer (topic 1.9). Do not change the loop. |
| `done` on turn 1 with no report | The model wrote the marker too early, perhaps while explaining it. | Tell the model in `SYSTEM` never to mention the marker except after the report. |
| `cut_off` | 400 tokens was not enough. On a model that thinks by default, thinking tokens count toward `max_tokens`. | Raise `MAX_TOKENS`, for example to 1000, and run again. |
| A traceback with HTTP 400 | A request setting is wrong. | Compare your call with the constraints above. |

### Then grade yourself

Open `rubric.md` and grade your file. After that, read `solution.md` and compare.

Keep `intake.py`. The stop-reason handling is the base that topic 2.2 builds its loop on.
