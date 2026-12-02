Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 2.1 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the bug-report intake assistant

### A.1 Reference `intake.py`

```python
"""Bug-report intake assistant. Learning prototype, not production."""
import anthropic

MODEL = "claude-haiku-5-5"
MAX_TOKENS = 400
DONE_MARKER = "REPORT-END"

USER_TURNS = [  # synthetic tester lines
    "The export button does nothing.",
    "Steps: log in as a viewer, open the Orders page, click Export CSV.",
    "Expected: a CSV file downloads. Actual: nothing happens and no error is shown.",
    "That is everything I know. Please write the report now.",
]

SYSTEM = (
    "You help a software tester turn a vague bug description into a clear bug report. "
    "You need three details: the steps to reproduce, the expected result and the actual result. "
    "If one is missing, ask for it. Ask for one detail at a time, in one short sentence. "
    "Do not invent details the tester has not given. "
    "When you have all three, write the report with exactly four headings, each on its "
    "own line: Title, Steps, Expected, Actual. "
    f"After the report, write {DONE_MARKER} on a line of its own. "
    f"Never write {DONE_MARKER} at any other time, not even to explain it."
)


def text_of(response):
    return "".join(b.text for b in response.content if b.type == "text")


def stop_note(response):
    reason = response.stop_reason
    if reason == "end_turn":
        return "finished naturally"
    if reason == "max_tokens":
        return "CUT OFF at the max_tokens limit; the text is incomplete"
    if reason == "stop_sequence":
        return f"stopped at sequence {response.stop_sequence!r}; the report is finished"
    if reason == "refusal":
        return "the model declined to respond"
    return "WARNING: this script has no branch for this reason"


def run_intake(user_turns, client):
    messages = []
    turns = []
    status = "unfinished"
    final_text = ""

    for number, user_text in enumerate(user_turns, start=1):
        messages.append({"role": "user", "content": user_text})
        response = client.messages.create(
            model=MODEL,
            max_tokens=MAX_TOKENS,
            system=SYSTEM,
            messages=messages,
            stop_sequences=[DONE_MARKER],
        )
        reason = response.stop_reason
        usage = response.usage
        final_text = text_of(response)
        turns.append({"turn": number, "stop_reason": reason,
                      "input_tokens": usage.input_tokens,
                      "output_tokens": usage.output_tokens})
        print(f"[turn {number}] stop_reason={reason} | {stop_note(response)} | "
              f"in={usage.input_tokens} out={usage.output_tokens}")

        if reason == "end_turn" and final_text.strip():
            messages.append({"role": "assistant", "content": final_text})
            continue  # the only path that goes on to the next tester line

        if reason == "end_turn":
            status = "empty"
        elif reason == "stop_sequence":
            status = "done"
        elif reason == "max_tokens":
            status = "cut_off"
            final_text += " [incomplete: cut off at max_tokens]"
        elif reason == "refusal":
            status = "refused"
        else:
            status = "unknown"
        break

    return {"status": status, "final_text": final_text,
            "turns": turns, "messages": messages}


if __name__ == "__main__":
    outcome = run_intake(USER_TURNS, anthropic.Anthropic())
    print("status:", outcome["status"])
    print(outcome["final_text"])
```

### A.2 Expected output of `check_offline.py`

28 lines, each starting with `PASS`: 1a to 1c (3), 2a eleven times, 2b four times, 2c twice, 2d three times, 2e three times, 2f twice. You do not see the `[turn N]` trace lines, because the check script captures them to inspect them.

### A.3 The reasoning for each decision

**The system prompt is a top-level setting, sent on every request.** `system=SYSTEM` is its own argument. It is never an entry in `messages`. The API keeps nothing between calls, so the instructions must travel with every request, just as the history does.

**The system prompt says what, how, and in what format.** It gives the job, the three details needed, the one-question-at-a-time rule, the report headings and the marker rule. That is topic 1.9 applied: a clear instruction, the context the task needs, and the format asked for. "Do not invent details" is there because a model asked to write a complete report will otherwise fill gaps.

**The marker is built into the string from `DONE_MARKER`.** The same constant is used in `stop_sequences`. If the two were typed separately, one could be changed without the other, and the stop sequence would silently never match.

**The marker rule is stated twice, once each way.** "Write it after the report" and "never write it at any other time". A stop sequence stops the reply wherever it appears. If the model mentioned the marker while asking a question, the script would report `done` with no report.

**`text_of` filters on `block.type`.** The reply is a list of blocks, not a string. Reading `response.content[0].text` would fail on an empty list and on a first block that is not text. Joining over a filter handles both, and returns an empty string when there is no text.

**`run_intake` takes the client as an argument.** That makes the conversation testable with the scripted fake at no cost. It also means the function never touches the API key.

**One list, appended to in place, sent whole.** `messages` is created once. The user turn is appended before the call and the assistant turn after it. `messages=messages` sends everything. Check 2a proves it: the requests carry 1, 3 and 5 messages.

**The stop reason is recorded and printed before anything is decided.** The trace line and the `turns` entry are written for every response, whatever happens next. This is the docs' habit: check `stop_reason` in your response handling. The fixed format means two runs can be compared line by line.

**Only one path continues.** A reply is appended and the loop goes on only when the stop reason is `end_turn` and there is text. Every other outcome sets a status and breaks. This keeps a cut-off, refused or empty reply out of the history, so the next request is never built on a broken turn. It also means a new stop reason can never fall through into "carry on as normal".

**`stop_sequence` means success here.** The script does not search the text for the marker. It asks the API to stop at the marker and reads `stop_reason`. That is what the constraint "decide from `stop_reason`" is about.

**`max_tokens` adds a notice.** The partial text is kept, because it may be useful to a person, but it is marked as incomplete. The stop-reasons page shows a notice example for context-window truncation, and applying the same practice to `max_tokens` is our choice. The documented next actions are to raise `max_tokens` or to continue the response. This exercise stops, which is the simplest safe choice.

**`refusal` has its own branch.** A refusal arrives as a normal HTTP 200 response. No exception is raised, so a `try` / `except` around the call would never see it.

**An empty `end_turn` reply stops the run.** The docs say not to retry an empty response unmodified. This script does not retry at all. The documented last resort, a new user message such as "Please continue", is left out to keep the exercise small.

**The `else` branch is a warning, not a crash.** The list of stop reasons can grow. `tool_use`, `pause_turn` and `model_context_window_exceeded` already exist and this script has no use for them. All of them land in `unknown` with a `WARNING` in the trace.

**`unfinished` is the default status.** If the loop runs out of tester lines, no branch has set a status, and the default is the truthful answer: the marker never came. A system prompt is an instruction, not a guarantee, so the code must have an outcome for "the model never did what it was told".

**No sampling settings.** Consistency comes from the system prompt. `temperature`, `top_p` and `top_k` return a 400 error on current models.

**`MAX_TOKENS` is a ceiling, not the length control.** Short questions come from the instruction "in one short sentence". The 400-token ceiling is there to bound cost. If the model thinks by default, thinking tokens count toward it (per the working-with-messages page), and you may need to raise it.

### A.4 Known limits of this answer

These are outside this topic. Do not fix them now.

- API errors (4xx, 5xx, rate limits) are not handled. They would arrive as exceptions from `client.messages.create`. Topic 2.4 covers them.
- The report format is asked for, not checked. Topic 2.3 covers structured output and validation.
- The tester lines are fixed. A real intake tool would read them from a person, and would store the history somewhere durable (topic 6.3).
- The history grows on every turn and is never trimmed. Four turns is small. Topic 8.1 deals with long conversations.

---

## Part B — Debug task: the onboarding helper bot

### B.1 The three faults

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | The turns are appended to a copy, so `history` stays empty | `messages = history + [...]` and `messages.append(...)` in `ask` | 1 (not appending the assistant reply). The effect is the same as 2 (sending only the newest message) |
| 2 | The stop reason is printed but never acted on | `answered += 1` runs for every response in `run_chat` | 5 (never checking `stop_reason`), in the form described in 6: the only handling is a `try` / `except` |
| 3 | A stop reason that is not in the dictionary crashes the script | `note = STOP_NOTES[response.stop_reason]` | 11 (crashing on a stop reason you did not plan for) |

### B.2 Why each symptom appears

**Symptom 1 — the bot forgets.** `history + [...]` builds a new list. The user turn goes into that new list, and so does the assistant turn. The new list is thrown away when `ask` returns. `history` in `run_chat` is still `[]`, so every request carries exactly one message: the newest question. The model answers "Which floor is that on?" with nothing to tell it what "that" is. The `in=` number barely changes because every request is the system prompt plus one short question. The code looks right at a glance, because there is an `append` with the role `assistant` in the right place. It appends to the wrong list.

**Symptom 2 — the half answer counted as a full one.** The trace line prints `stop_reason=max_tokens` and even the note "hit the max_tokens limit". Then the code does the same thing it does for every response: prints the text, adds one to `answered`, and goes on. Nothing branches on the stop reason. No exception was raised because a cut-off reply is a successful response. The `try` / `except` could never have caught it. A stop reason is not an error.

**Symptom 3 — the `KeyError`.** `STOP_NOTES` has three keys. The docs list seven stop reasons, and the list can grow. Indexing the dictionary with `[...]` raises `KeyError` for any value that is not a key. The request had succeeded: a refusal arrives as HTTP 200 with a normal response body. The crash was in the script's own reporting line.

### B.3 Fixed code

Three parts of the file change: `STOP_NOTES`, `ask` and `run_chat`. The rest stays as it was.

```python
STOP_NOTES = {
    "end_turn": "finished naturally",
    "max_tokens": "hit the max_tokens limit",
    "stop_sequence": "stopped at a stop sequence",
    "refusal": "the model declined to respond",               # fix 3: a named case
}


def ask(history, question, client):
    history.append({"role": "user", "content": question})     # fix 1: the real list
    return client.messages.create(
        model=MODEL, max_tokens=200, system=SYSTEM, messages=history
    )


def run_chat(questions, client):
    history = []
    answered = 0
    for turn, question in enumerate(questions, start=1):
        try:
            response = ask(history, question, client)
        except Exception as exc:
            print(f"[turn {turn}] request failed: {type(exc).__name__}")
            break
        reason = response.stop_reason
        note = STOP_NOTES.get(                                 # fix 3: no KeyError
            reason, "WARNING: this script has no note for this stop reason")
        usage = response.usage
        print(f"[turn {turn}] stop_reason={reason} | {note} | "
              f"in={usage.input_tokens} out={usage.output_tokens}")
        print(text_of(response))
        if reason != "end_turn":                               # fix 2: act on it
            if reason == "max_tokens":
                print("[the answer above is incomplete: it was cut off at max_tokens]")
            break
        history.append({"role": "assistant", "content": text_of(response)})  # fix 1
        answered += 1
    return f"{answered} of {len(questions)} questions answered in full"
```

### B.4 Expected output after the fix

```text
$ python repro.py 1
[turn 1] stop_reason=end_turn | finished naturally | in=60 out=6
From the IT desk.
[turn 2] stop_reason=end_turn | finished naturally | in=80 out=4
Floor 2.
[turn 3] stop_reason=end_turn | finished naturally | in=100 out=5
At 08:30.
3 of 3 questions answered in full
requests made: 3
messages sent per request: [1, 3, 5]

$ python repro.py 2
[turn 1] stop_reason=end_turn | finished naturally | in=60 out=6
From the IT desk.
[turn 2] stop_reason=max_tokens | hit the max_tokens limit | in=80 out=200
The IT desk is on
[the answer above is incomplete: it was cut off at max_tokens]
1 of 3 questions answered in full
requests made: 2
messages sent per request: [1, 3]

$ python repro.py 3
[turn 1] stop_reason=refusal | the model declined to respond | in=10 out=5
(an empty line)
0 of 3 questions answered in full
requests made: 1
messages sent per request: [1]

$ python repro.py 3b
[turn 1] stop_reason=brand_new_reason | WARNING: this script has no note for this stop reason | in=10 out=5
Some text.
0 of 3 questions answered in full
requests made: 1
messages sent per request: [1]
```

The token numbers are the ones scripted in `repro.py`. They are not real counts.

### B.5 The reasoning for each fix

**Fix 1: append to the list that lives across turns.** The user turn is appended to `history` itself, and `messages=history` sends the whole list. The assistant turn is appended in `run_chat`, after the stop reason has been checked. A tempting smaller fix is to keep `ask` as it is and add `history.extend(messages[-2:])` at the end of it. That cures symptom 1 but appends the reply before anyone has looked at its stop reason, so a cut-off reply ends up in the history. Fixing fault 1 and fault 2 together is cleaner: the append moves to the one place where the reply is known to be complete.

**Fix 2: only `end_turn` counts, and anything else stops the chat.** This is the same design choice as the lesson's script: do not build on an incomplete or refused reply. The summary line was the lie in the bug report, so `answered` now goes up only for a reply that finished naturally. The extra line after a cut-off answer tells the reader the text is incomplete (our choice, borrowed from the notice example the docs show for context-window truncation). A tempting wrong fix is to wrap more code in the `try` block, or to add another `except`. No exception is raised for a cut-off reply, so that changes nothing.

**Fix 3: `.get` with a warning, and a named entry for `refusal`.** Adding `"refusal"` to the dictionary is not enough on its own. It fixes scenario 3 and leaves scenario 3b crashing, and the next new stop reason would crash it again. `.get(..., "WARNING ...")` is the dictionary form of the `else` branch in the lesson. Together with fix 2, an unknown stop reason is now reported and stops the chat, and no longer kills the script.

**What was not a fault.**

- The system prompt is in the top-level `system` parameter, not in `messages`.
- `text_of` reads the text blocks correctly.
- There are no sampling settings, and every request ends with a `user` message.
- The `try` / `except` around the request is fine as far as it goes. It is the right kind of handling for errors, and it prints the exception type and not its message, which keeps secrets out of the output. It was simply the only handling. Topic 2.4 improves it.
- `max_tokens=200` is a reasonable ceiling for three short sentences. Do not "fix" symptom 2 by raising it. A higher ceiling makes a cut-off less likely. It does not make the code handle one.

If you "fixed" any of these, check that you did not change behaviour that was correct.

### B.6 If you found a different cause

Compare by behaviour, not by wording. Your fix is right if all four scenarios give the outputs in the table in `debug.md`, and the system prompt and `text_of` are unchanged. If your scenario 3 prints different words for the refusal, that is fine, as long as a reader can tell from the trace line what happened.
