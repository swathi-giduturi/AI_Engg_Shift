# 2.1 Rubric — grade your own exercise

Use this on your `intake.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and all 28 lines start with `PASS` | Run it |
| M2 | The system prompt is sent as the top-level `system` setting on every request, and is never an entry in `messages` | Check 2a; read your `create` call |
| M3 | The whole history is sent on every request | Check 2a: 1, 3, 5 messages |
| M4 | The history alternates `user`, `assistant`, and every request ends with a `user` message | Check 2a |
| M5 | The reply text is read from the content blocks whose type is `"text"` | Checks 1b, 1c |
| M6 | `stop_reason` is read and reported for every response, in the fixed trace format with both token counts | Check 2a |
| M7 | `end_turn`, `stop_sequence`, `max_tokens` and `refusal` each lead to a different, named outcome | Checks 2a, 2b, 2c |
| M8 | A stop reason with no branch gives a warning and a status of `unknown`, not a crash | Check 2d |
| M9 | A reply that did not end with `end_turn` is never appended to the history | Check 2b; read your `append` line |
| M10 | The request has no `temperature`, `top_p` or `top_k` | Search your file for those three words |
| M11 | The API key is read from the environment only. It is in no file, no print and no error text | Search your folder for the text `ANTHROPIC_API_KEY` and for any string literal passed to `Anthropic(...)`. Do not type any part of your real key into a search command, because that puts it in your shell history |
| M12 | A real run reaches `done` with a four-heading report at least once in two runs | Check 3 |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | System prompt content | It states the job, the three details needed, one question at a time, no invented details, the four headings, and the marker rule |
| Q2 | System prompt clarity | Short, direct sentences. One instruction per sentence. A person could follow it without asking you a question (topic 1.9) |
| Q3 | One source for the marker | `DONE_MARKER` is used both inside `SYSTEM` and in `stop_sequences`. The text `REPORT-END` is typed once in the file |
| Q4 | Cut-off output is marked | The `cut_off` final text carries a notice that it is incomplete, and the trace note says so too |
| Q5 | Empty reply | An `end_turn` reply with no text stops the run with status `empty` and is not sent again unchanged (check 2f) |
| Q6 | No text parsing | Decisions use `stop_reason` only. No code searches the reply for the marker or for any other word |
| Q7 | One continue path | Exactly one branch appends the reply and goes on. Every other branch stops. A new stop reason cannot fall into "carry on" |
| Q8 | Truthful default | The status when the tester lines run out is `unfinished`, and no code path can return `done` without a `stop_sequence` stop reason |
| Q9 | Trace usefulness | Each note is plain English that a person who has not read the code would understand |
| Q10 | Readability | Reading text, describing a stop reason and running the conversation are separate functions, and each fits on one screen |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the client created inside `run_intake`? Then the conversation cannot be tested without paying for API calls.
- Where does the conversation live? If there is more than one list (a "history" and a "messages"), can they drift apart? One list, appended in place, is the safe shape.
- Can the caller tell how the run ended without reading the wording of the final text? If `status` is missing or is free text, it cannot.
- Is there one place that decides what each stop reason means, or are checks scattered through the file?
- Does the code assume the model will always write the marker? A system prompt is an instruction, not a guarantee. There must be an outcome for "it never did".
- Is the system prompt built or changed inside the loop? It should be one constant, the same on every call.

### Code

- `response.content[0].text` used to read the reply. It fails on an empty list and on a first block that is not text.
- `print(response)` or `print(response.content)` where clean text was meant.
- A new list built on each turn (`history + [...]`) with the reply appended to the copy.
- `messages=[{"role": "user", "content": user_text}]`: only the newest message is sent.
- The assistant reply appended before `stop_reason` is checked.
- The user message appended after the call, so the request ends with an `assistant` message.
- A dictionary lookup such as `NOTES[reason]` with no default. An unknown stop reason raises `KeyError`.
- A `try` / `except` around the call as the only handling. It cannot see `max_tokens` or `refusal`.
- `stop_sequences` passed as a string where a list of strings is required.
- The marker typed twice, once in the prompt and once in the call.

### Security

- The API key in a file, a print, a trace line or an error message.
- A broad `except` that prints the whole exception or the whole request. Ask what could be in it before you print it (topic 1.6).
- The whole `messages` list printed in the trace. Here the data is synthetic. A real tester's lines could hold personal data, and a trace is a log.
- The final report passed on as trusted. The model wrote it. Your code asked for a format and did not check it, and a system prompt does not guarantee it.
- A refusal treated as an error, or ignored. It is a normal response, and your code must say clearly that it happened.

### Performance (cost and speed)

- The whole history is resent on every turn, so `in=` grows each time. That is correct, and it is a cost. Did you look at the numbers in check 3?
- No end to the conversation other than the marker. Here the fixed list of tester lines bounds it. Say what would bound it if a person were typing.
- `MAX_TOKENS` set far higher than a short question and a short report need, or so low that the report is cut off.
- A tiny `max_tokens` used to force short questions. That cuts text off. Length belongs in the system prompt.
- A system prompt padded with repetition. It is sent, and paid for, on every request.
- A request sent again after an empty reply or a cut-off, with nothing changed.
- A larger model chosen with no reason given. The exercise asks for `claude-haiku-5-5`.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
