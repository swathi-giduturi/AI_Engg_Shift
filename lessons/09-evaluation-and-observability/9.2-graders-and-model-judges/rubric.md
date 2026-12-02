# 9.2 Rubric — grade your own exercise

Use this on your `graders.py`, `measure.py`, `items.json` and `notes.md` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at the line of code, the line of output or the line of your notes that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_offline.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | `items.json` has at least 20 items, at least 7 of each label, at least 12 `dev` and 6 `held_out`, with both labels in both splits | Count them with a short script |
| M3 | The set holds the required hard cases: 3 correct but oddly worded, 2 plausible but wrong, an email, a phone number, and exactly 1 grader-instruction item | Point at each item |
| M4 | You wrote every `human` label before the first judge call, and did not change any label after seeing judge output | Say honestly in `notes.md`. If you changed a label, say which and why |
| M5 | A code grader that implements the four rules and is deterministic | Check 2 in the exercise: same numbers on every run |
| M6 | A model-judge grader whose prompt holds the rubric, the feature, the report and the summary, with the report and summary in separate tags | Print one prompt |
| M7 | The judge has a way out (`unknown`) and the report counts how often it was used | Read `build_prompt` and the `measure.py` output |
| M8 | Strict parse: only the exact allowed labels count, and anything else is `unparseable`, never a pass | Checks 1d, 1e, 3g, 5c |
| M9 | The report shows raw agreement, kappa and every disagreement, for both graders, on both splits | Run `measure.py` |
| M10 | The judge was run twice on the same items and its self-agreement is printed | Run `measure.py` |
| M11 | The injection item's result is printed on its own line and discussed in `notes.md` | Read both |
| M12 | You changed the prompt or rubric at most once after reading `dev`, and compared `held_out` before and after | `notes.md` question 2 |
| M13 | The API key comes from the environment only. It is in no file, no print and no error text. The client is created inside `real_ask` | Check 6a; search your folder without typing a real key |
| M14 | `notes.md` answers all four questions, and the answer to question 3 cites your disagreements and your own acceptance level, not only a kappa value | Read it |
| M15 (Part 2, added 2026-11, deepening) | `check_offline_part2.py` runs to the end and every line starts with `PASS` | Run it |
| M16 | The judge reply is requested through `output_config` with a schema whose `explanation` comes before `verdict`, both required, `additionalProperties` false, and no "reasoning" property | Read `SCHEMA` and `real_structured_ask` |
| M17 | `parse_structured` sends `refusal`, `max_tokens`, no text block, non-JSON, non-object JSON, missing key and out-of-set verdicts to `unparseable`, and finds the text block by type | Checks 3a to 3l |
| M18 | `confusion_stats` uses `"fail"` as the positive class, counts `skipped` apart, and returns `None` for an undefined rate. `measure2.py` prints TPR and TNR for `dev` and `held_out` separately | Checks 4a to 4f; run `measure2.py` |
| M19 | Both the report and the summary are JSON-encoded and called untrusted in `safe_prompt`; `injection.json` has 3 items in 3 different styles, all labelled `fail`, and the result is printed | Checks 2b to 2e; read the file |
| M20 | The TPR, TNR and canary floors in `notes2.md` were written before the first real run, and `notes2.md` answers all six questions, including the batch arithmetic and the reply on the swap check | Read it |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Rubric lines in the prompt | A stranger could decide pass or fail from the prompt alone. Nothing vague like "good" or "helpful" |
| Q2 | Answer shape | The prompt says to output only the allowed labels, and the labels are the same words that `parse_verdict` accepts |
| Q3 | Disagreement analysis | Every `dev` disagreement has a line in `notes.md` that names the item and one of the three causes (grader wrong, label wrong, rubric unclear) |
| Q4 | Both numbers, and their meaning | `notes.md` explains why raw agreement and kappa can differ on your set, using your own numbers |
| Q5 | Kappa edge cases | `agreement` returns `None` for the undefined case, handles a third label, and rejects unequal lists |
| Q6 | The set is a fair test | Hard cases are plausible, not obvious. The labels are balanced enough that an always-pass grader would not look good |
| Q7 | Held-out discipline | You looked at `held_out` only to compare numbers, and not to tune the prompt |
| Q8 | Division of work | `notes.md` question 4 gives a reasoned split of the four rubric lines between code and judge, in line with the lesson's order of preference |
| Q9 | Honest limits | `notes.md` says what 20 items can and cannot show, and does not claim more than the numbers support |
| Q10 | Readability | The grader functions, the judge call, the agreement maths and the reporting are separate, and each fits on one screen |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lab steps that match your zeros before moving on.

**Part 2 quality items (added 2026-11, deepening).** Score each 0, 1 or 2. Maximum 6. A strong answer is 5 or 6 with M15 to M20 all met.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Asymmetric error costs | `notes2.md` says which error is worse for this task, sets a different floor for TPR and TNR if the costs differ (or says why not), and reads the `fn` items before the `fp` items |
| Q12 | Honest small-sample reading | The notes say how far one item moves TPR and TNR on each split, and do not claim a stable number from 6 to 10 items |
| Q13 | Limits of each defence | The notes say that `json.dumps` does not escape angle brackets, that three injection items are a thin test, that a swap check finds position bias only, and what could not be verified about drift |

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Is the model call buried inside `judge_grade`? Then you cannot test the judge logic without paying. The `ask` function should be passed in, as the exercise requires.
- Is the parsing, the grading and the reporting in one long function? A change to the prompt then risks the maths.
- Does the report mix `dev` and `held_out`? Then you cannot tell whether a prompt edit helped or only fitted the items you tuned on.
- Do the two graders use different rubric text? Then you are not comparing two graders on one task.
- Is there a single place that decides what a non-label judge reply means? Or does each caller handle it?
- Does binary scoring (`task_score`) let a brittle grader veto a good judge, or the reverse? Have you thought about which you want and why?
- (Added 2026-11, deepening) Is the question "is B better than A" being answered by a single-answer pass/fail judge, or a gate being answered by a pairwise judge? Match the judge design to the decision.
- Is there one place that decides what an unusable structured reply means (`parse_structured`), or does each caller check `stop_reason` and the blocks on its own?
- Is the canary a separate, fixed file, or the same items you tune on? A canary you edit cannot detect drift.
- Is the judge model, effort and rubric held in one config and fingerprinted, so a change forces a re-run? Or can any of them change silently?
- Do you use synchronous calls for the loop where you tune, and the Batch API only for large re-scores? A batch can take up to 24 hours and validates requests asynchronously.
- A single-judge, multi-dimension prompt where one checklist question per judge was needed. The total can hide a bad question (lab step 17).

### Code

- `"pass" in text` used to read the judge's reply. It accepts "this does not pass".
- A parse function with an `else` branch that returns `"pass"`.
- A judge reply with a full stop or an extra word silently turned into a label by stripping punctuation. That hides how often the judge is not following the format.
- Kappa computed on lists in different orders, or with the human list shuffled against the grader list.
- Division by zero when both lists hold one identical label.
- Sentence counting that counts the dots inside `example.com` or `3.5` as sentence ends.
- A phone-number rule that also catches a date or a build number such as `20261125`. State this as a known limit, or tighten the rule.
- The client created at import time. Importing the module then needs a key.
- A model ID typed in several places.
- (Added 2026-11, deepening) The judge reply read as `response.content[0]`. A thinking block may come first, so this fails on some items only. Find the block by `type`.
- `stop_reason` of `refusal` or `max_tokens` not checked. The text may look valid and still not match the schema.
- Enum compared case-sensitively, so `Pass` becomes unparseable.
- `except` list that misses `TypeError`, so a JSON list or number reply crashes the whole run.
- The confusion matrix built with the classes the wrong way round (the last entry in `labels` is the positive class), so TPR and TNR describe the wrong class. Check the report against two items you can read by hand.
- A 1 to 5 score compared with plain kappa where weighted kappa was needed, or three runs compared with Cohen's kappa where Fleiss's was needed. Report the interval too, because the library gives none.
- `temperature`, `top_p`, `top_k` or `thinking.budget_tokens` passed to the API. These return 400 on the current API version.
- A pairwise helper that calls the judge in one order only.

### Security

- The key written in a file, a print, a traceback or `notes.md`.
- The text being graded placed in the prompt with no tags, so that the judge cannot tell rules from content.
- The injection item missing, or present but its result never read.
- The report, or an error message, printing a full prompt that holds the graded text, when that text could hold personal data. Here the data is synthetic. Say what you would change for real customer data.
- A rule that detects email and phone numbers is a weak privacy check. It misses names and addresses. Say so.
- Real customer text sent to a model API without a decision about whether you may. Not an issue with synthetic data. Note it for later.
- (Added 2026-11, deepening) The report or the summary placed in the judge prompt without `json.dumps`, or encoded but never called untrusted. `json.dumps` escapes quotes and newlines but leaves angle brackets, so encoding alone is not a wall.
- Injection items missing from the labelled set, or present only in one style. Three items is a thin test: say so.
- The judge given tools it does not need. A pure judge needs none.
- Batch results stored or logged without a decision: batches are not zero-data-retention eligible (29-day retention).
- A judge model ID that is not pinned, or a retired model ID that returns 404 mid-run with no handling.

### Performance (cost and speed)

- Re-running the judge on every item for every small change, with no sign of how many calls you made.
- `max_tokens` far above what a one-word verdict needs. It does not cost extra when unused, but it hides runaway output. Think about what you would set.
- Running the judge on items the code grader already decides exactly (for example, the email check) when only some rubric lines need judgment.
- Using the biggest model for a one-word classification before measuring whether a cheaper one agrees with your labels equally well. The lesson says to measure first, then choose.
- 20 items is a small measurement. A change of one item moves raw agreement by 5 points. Do your notes say so?
- Running the judge once and treating one run as the judge's behaviour, instead of measuring self-agreement.
- (Added 2026-11, deepening) A pairwise check that doubles the calls on every pair when only a sample needs it. Count the cost, and use the flip rate on a sample to decide.
- Changing effort between requests in one run, which can invalidate prompt-cache breakpoints. Keep one setting per run.
- `max_tokens` so low that thinking uses it up, giving `max_tokens` stops and unparseable verdicts. Check `stop_reason` and raise the cap or lower effort.
- Nightly re-scores run synchronously at full price when the batch route (half price) would do. Also the reverse: tuning through the batch, which turns a minute of feedback into up to a day.
- A shared rubric block that never reaches the 512-token cache minimum on Sonnet 5.5, so the caching you paid attention to does nothing. Check `cache_creation_input_tokens` and `cache_read_input_tokens`.
- Running a similarity or other code filter first, so the expensive judge sees fewer items. Only if its threshold was chosen on a dev half and tested on the other.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_offline.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
