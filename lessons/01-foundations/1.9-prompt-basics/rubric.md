# 1.9 Rubric — grade your own exercise

Use this on your `bug_triage.py`, your `notes.md` and your raw files from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at the line of code, the line of prompt text or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | Success criteria were written before the prompt, and each one has a number that code can check | Read `notes.md`. "The output should be good" does not count |
| M3 | The clear prompt uses all four techniques: numbered instructions, context with a reason, 3 to 5 examples, and an exact format | Point at each one in `CLEAR_PROMPT` |
| M4 | The team policy (all three areas, all three severities, the tie rule) is in the prompt | Read the prompt as a stranger would. Checks 1e |
| M5 | Each kind of text has its own XML tag, and the input sits in `<report>` tags | Check 1g, and your eyes |
| M6 | `ask` reads text by block `type` and returns `None` for a cut-off reply | Checks 2a, 2f |
| M7 | The request holds no `temperature`, `top_p` or `top_k`, and ends with a user message | Check 2 runs without a `Simulated 400` |
| M8 | Both versions use the same `MODEL` and the same `REPORTS` | Read `main`. Compare the `"model"` line of the two raw files |
| M9 | The test reports rates over repeated runs: valid, agreement and correct, each out of the total | Check 3a, 3c, and your two printed lines |
| M10 | Raw outputs are saved unedited, with the model ID and the version name | Check 3b, 3d |
| M11 | A hard cap on calls that stops the run before any call is made | Check 3e |
| M12 | The API key is read from the environment only. It is in no file, no print, no log line and no error text | Search your folder for the text `ANTHROPIC_API_KEY` and for any string literal passed to `Anthropic(...)`. Do not type any part of your real key into a search command, because that puts it in your shell history |
| M13 | The claim in `notes.md` is stated as numbers from your own run, with the model ID, and says what the test does not show | Read it. On the free route it must say "stub, not a model result" |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Reasons, not bare rules | The prompt says who reads the reply and why the shape matters. No rule is written in capitals in place of a reason |
| Q2 | Format stated positively | The format instruction describes the reply wanted. It does not start with "Do not" |
| Q3 | Example diversity | The examples cover all three areas and all three severities, differ in length and wording, and include at least one tie-rule case |
| Q4 | Examples are not test data | No test report, and no light rewording of one, is used as an example |
| Q5 | Edge-case rule placement | The tie rule sits next to the step where the area is chosen, and an example shows it |
| Q6 | Colleague test done | Someone with no context (or you, reading only the printed prompt) could produce the right line for report 6 |
| Q7 | Graders are separate and tested | `normalise`, `parse_reply` and the exact-match grader are small functions with no API call inside |
| Q8 | Log | `log.txt` has one line per version per run with date, model ID, version and the three rates. Old lines are kept when you re-run |
| Q9 | One change at a time | If you revised the prompt, each revision changed one thing, and the log shows the rates before and after |
| Q10 | Cost reported with the gain | `notes.md` gives the input token count of both prompts next to the rates |

**Reading your score (Part A):** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

### Part B items (added 2026-11, deepening)

Grade `triage_extras.py` and your notes separately. Part B must-haves must all be met. Part B quality items add up to a maximum of 8.

| # | Must-have item | How to prove it |
|---|---|---|
| M14 | `check_part_b.py` runs to the end and every line starts with `PASS` (21 lines) | Run it |
| M15 | The comparison is paired: one rate per report, the same reports in the same order, an interval on the differences, and a verdict that is `not_shown` when the interval includes 0 | Checks B1d to B1h, and the code |
| M16 | The hostile report is JSON-encoded, cut-off replies are counted apart from obedient ones, and a cap stops the loop before any call | Checks B2a to B2f |
| M17 | `ask_pinned` puts `effort` in `output_config`, not in `thinking`, sends no sampling settings, and does not crash when `thinking_tokens` is missing | Checks B3b, B3d |
| M18 | `notes.md` states the paired verdict with its interval, and says what the hostile-report counts can and cannot show | Read it |

| # | Quality item (0, 1 or 2) | What "fully" looks like |
|---|---|---|
| Q11 | Honest wording of results | The note says "not shown" when the interval includes 0, gives counts next to rates, and never calls the policy sentence a guarantee |
| Q12 | The report is the unit | You can say in one sentence why 5 runs of one report are not 5 independent samples |
| Q13 | Settings are held fixed and recorded | The same `effort` is used for both versions and is written to the raw file or the log, next to the model ID |
| Q14 | Tags are not trusted as a defence | Your notes say the report text can contain a closing tag, name the layers the docs add, and name the one weaker point of your own test (a plain user turn, not a `tool_result`) |

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Is the client created at import time, or inside `run_version`? Then the test cannot run without a key, and you cannot test the test for free.
- Is the prompt text written inline inside the call, or built up by string edits scattered through the file? Then the text you tested may not be the text you ship. It belongs in named constants.
- Are grading and calling mixed in one function? Then you cannot re-grade saved outputs without calling the model again.
- Does anything other than the prompt differ between the two versions: the model, the reports, the number of runs, `max_tokens`?
- Can the raw files be re-graded without the script? They need the input, the outputs, the model ID and the version name. The expected value helps too.
- Does the test change all four techniques at once? It does, by design. Can you say what that stops you from concluding?
- Is there exactly one place that decides what a failed output is, or are `None` checks scattered around?
- (Added 2026-11) Are the thinking settings (`thinking`, `effort`) decided in one place and shared by both versions, or typed at each call site? Are they written to the raw file with the model ID?
- (Added 2026-11) Is the prompt text in a versioned constant or file, with the version in the log line? Can you say which prompt text produced a past result?
- (Added 2026-11) Does your hostile-report test sit in the same harness as the main test, or is it a separate script that can drift from the prompt you ship?

### Code

- `message.content[0].text`. It breaks when the first block is a `thinking` block.
- No `stop_reason` check, so a cut-off reply is graded as if it were whole.
- A `None` output reaching `.strip()`. The run then crashes part-way and the outputs collected so far are lost.
- Grading without normalising, so `"API/High\n"` fails, or normalising in one grader and not in another.
- `parse_reply` that accepts too much: a check such as `"api" in text and "high" in text` passes a whole sentence. The program that reads the reply would not.
- `parse_reply` that splits at `/` and does not check that there are exactly two parts.
- Agreement computed on raw text, where the valid rate is computed on normalised text. Whitespace differences then lower one rate and not the other.
- Five cut-off replies count as full agreement in your code. In the lesson's prototype they do. Did you notice, and do you report agreement next to the valid rate so that it cannot mislead?
- A stray `{` or `}` in the prompt text, which makes `template.format(...)` fail.
- The raw file is written only at the very end of the script, so a crash in the second version loses the first.
- `sys.argv` or `input()` used to pick the model per version. That makes fault 1 of the debug task easy to repeat.
- (Added 2026-11) `statistics.stdev` on one report, which raises an error, or a verdict computed from an interval that was clipped to 0..1.
- (Added 2026-11) Pooling all outputs into one rate and building an interval from the pooled count, as if every run were independent. The report is the unit.
- (Added 2026-11) A verdict function with no "not shown" branch, so the code can only say better or worse.
- (Added 2026-11) `effort` placed inside `thinking`, or a `budget_tokens` field. The first is the wrong place, and the second returns a 400 error on Claude 4.7 and later.
- (Added 2026-11) Reading `thinking_tokens` with a plain attribute access, so a response without the field crashes the run. Also: assuming a thinking block is always present.
- (Added 2026-11) `template.format` on a prompt that shows a JSON example with single braces. It raises `KeyError`.
- (Added 2026-11) Counting a cut-off reply as "did not obey". It hides a prompt that is failing for another reason.

### Security

- The API key in a file, a print, a log line, a raw output file or an error message. The key check must name the variable and never show a value.
- A `.env` file or the `work/` folder committed with a key inside. Topic 1.6 covered this.
- The raw files and the log hold every input and output. Here the data is synthetic. With real bug reports or tickets they could hold customer names and other personal data. Where would those files be stored, and who could read them?
- The report text is pasted into the prompt. Is it inside its own `<report>` tags, so that the model can tell your instructions from the input? Text from outside your team should never sit unmarked next to your instructions.
- (Added 2026-11) Is third-party text only wrapped in tags? A report can contain `</report>` and then write its own instructions. Tags organise, they do not protect. Did you JSON-encode it, add a policy sentence, and test with a hostile report? Did you say these are layers and not a guarantee?
- (Added 2026-11) The docs say untrusted content belongs in `tool_result` blocks, not in plain user text. Does your notes file say that your test does not do this yet (topic 2.2)?
- (Added 2026-11) Does the agent or service that reads the triage line have more power than it needs? Least privilege is one of the docs' layers. A wrong or hijacked line should file a bug under a wrong area, not delete data.
- (Added 2026-11) Do raw files and logs now also hold hostile text and thinking-token counts? Where are they stored, and who reads them?
- Does your code trust the reply? `parse_reply` must check the values against `AREAS` and `SEVERITIES`. A prompt steers. It does not guarantee the shape, so the program that files the bug validates before it acts.

### Performance (cost and speed)

- No cap on calls, or a cap checked only after the calls are made.
- A cap that ignores the number of versions, so that two versions together make twice the planned calls.
- `RUNS` raised "to be sure" without working out the number of calls first. Reports × runs × versions grows fast.
- The clear prompt padded with repeated sentences. Detail helps. Repetition is paid for as input tokens on every call. Did you measure both prompts with `count_tokens`?
- `max_tokens` set very low to save money. Thinking tokens count toward it, so replies get cut off and the run is wasted. Or set far higher than needed with no thought for the worst-case cost.
- Re-running both versions after a change to one. Only the changed version needs a new run, as long as the model and the inputs are the same.
- Forgetting that the SDK retries up to two times by default on some errors, so the number of HTTP requests can be higher than your count of calls.
- (Added 2026-11) Thinking tokens are billed as output tokens. Did you record them per run, or only the visible text length? A change in effort can also invalidate prompt-cache breakpoints.
- (Added 2026-11) A hostile-report loop with no cap of its own, run for "a better estimate". Ten runs give a very wide interval. More reports help more than more runs of one report.
- (Added 2026-11) A model-graded or embedding-based check added to every run without counting its cost. A grader call doubles the calls.
- The 60 calls run one after another. That is acceptable here. Running them at the same time (topic 1.4) would be faster, but it is not needed for a test of this size, and it makes rate limits more likely.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them. If the fix changes the prompt, it is a new version: log it and run only that version.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
