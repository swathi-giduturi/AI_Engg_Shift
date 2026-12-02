# 16.3 Rubric — grade your own exercise

Use this on your `mock_round.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_round.py` runs to the end and every line starts with `PASS` | Run it |
| M2 | `ROLE_COUNTS` matches the lesson's table for all four roles, six per role | Checks "area counts per role" |
| M3 | `A2` is in every round that has Multi-agent questions | Check "A2 always included" |
| M4 | The pass mark is exactly: total 42 or more, no Weak answer, no 0 on Correct | Check "round_result pass mark" and read the function |
| M5 | `apply_check` raises when any criterion goes up and never changes its inputs | Check "apply_check lower only" |
| M6 | Scores are validated: `True`, `1.5`, `"2"`, `None`, 3 and -1 are all rejected | Check "score_answer validation" |
| M7 | The pass logic is one function that does not print or read files | Read `round_result` |
| M8 | `main` shows one question at a time, then the follow-up, then asks for the before-check scores, then the after-check scores | Run a manual round and watch the screen |
| M9 | The notes row has the five `INTERVIEW_NOTES.md` columns, escapes `|`, and refuses an empty "What to improve" | Checks "notes_row", "append_row" |
| M10 | No secret appears anywhere, and no network call is made | Read your imports and search your folder |
| M11 | `draw_round` never returns a fallback id unless `fallback=True`, never returns `S1` or `P1` when it is, and the bank has at least 3 Production debugging questions | Check "fallback ids only when asked" |
| M12 | `ROUND_RESULTS.md` shows a PASS for each of the four roles, each round run with your runner, with failed attempts kept | Open the file. Each role needs a PASS row (total 42 or more, no Weak, no 0 on Correct) |

### 1.A Must-have items for Part 2 (added 2026-11, deepening)

| # | Item | How to prove it |
|---|---|---|
| M13 | `check_ext.py` runs to the end and every line starts with `PASS` | Run it |
| M14 | `rrf_fuse` uses `1/(rank + k)` with rank starting at 1 and `k=60` by default, and the lab's example order (d1, d3, d2, d5, d4) is reproduced | Check "rrf_fuse"; run the lab step 10 lists through it |
| M15 | `paired_ci` takes the standard error of the differences, not a sum of two separate errors, and reports the correlation | Read the function; compare with lab step 9 (paired SE about 0.0565) |
| M16 | `triage_error` reads `error.details.error_code` before `retry-after`, and a spend-cap 429 returns `retry` False | Check "triage_error" |
| M17 | `swap_questions` never removes `A2`, swaps at most two, respects the `roles` tag and does not change its inputs | Check "swap_questions" |
| M18 | Your five new questions each have a three-level ladder and a facts line that cites a lesson section, and none depends on a fact the lesson marks unverified | Open your question file |
| M19 | Lab steps 9 to 15 were run and the printed output matched, or the differences are written down | Your lab notes |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Data, not branches | Role weightings live in one dictionary. No `if role == ...` chain |
| Q2 | Repeatable draws | A local `random.Random(seed)`, not the global `random` module |
| Q3 | Bank is not changed | Drawn questions are copies; the caller's list is untouched |
| Q4 | Reasons | A failing round lists every broken rule with the question number |
| Q5 | Error messages | Each `ValueError` says what was wrong and what value was seen |
| Q6 | Before and after scores kept apart | The before-check scores are saved before the after-check scores are asked |
| Q7 | Recorded quality | The quality written in the notes row is based on the after-check score |
| Q8 | Re-prompt on bad input | A bad score or a raised score asks again, with a short message, and does not crash |
| Q9 | Separation | Input and output code are in `main` and its helpers. The rest is pure functions |
| Q10 | Readability | Each function fits on one screen and has a clear name |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: re-read lesson sections 3 and 4, then redo the weak functions.

### 2.A Quality items for Part 2 (added 2026-11, deepening)

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 8. Add it to your Part 1 score only to see the whole picture. Judge Part 2 on its own too.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Error messages | Each `ValueError` says what was wrong and the value seen |
| Q12 | Edge cases handled, not hidden | No variance gives `None` for the correlation. A non-numeric `retry-after` does not crash. A missing `error` key does not crash |
| Q13 | Reasons written down | Your notes say why `error_code` is read first, why pairing shrinks the error, and why `A2` is protected |
| Q14 | Honest limits | Your notes say that 1.96 times SEM is rough for 0/1 scores on a small set, and that the lab's pgvector loop is a stand-in |

---

## 3. Gaps to look for

Write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the pass mark spread across `main` and other functions? It should be in one place.
- Is the role table duplicated in the code (once in a dict and once in `if` branches)?
- Does the A2 rule live in `draw_round`, or only in the question bank order? The first holds even if the bank changes.
- Can `draw_round` still work if the bank is missing an area? It should refuse with a clear error, not return fewer than six questions.
- Does the tool know the difference between a before-check and an after-check score? If it stores one set of scores, the "lower only" rule cannot be enforced.
- Is the notes file format (header and separator) written in one place?
- Does the bank have a way to avoid asking a Lab-based question and its own fallback in the same round? Without a third Production debugging question and a fallback switch, the Lead round asks both.

### Code

- `isinstance(v, int)` used for score checks. `True` passes it.
- `random.shuffle` or `random.sample` called on the module, not a seeded generator. The same seed then gives different rounds.
- `sorted(set(...))` or a `dict` of questions used in a way that changes the order, so the same seed gives a different round after an edit.
- Drawn questions are the same objects as the bank's, and later code edits them.
- The `Weak` rule uses the wrong boundary (for example `< 5` written as `<= 5`). Check 4 and 5 points.
- `round_result` checks the total only. A high total with a Weak answer then passes.
- The Correct check reads the total instead of the `correct` score.
- Table cells with a `|` are written unescaped, which breaks the table.
- The file opened in write mode `"w"` instead of append mode `"a"`, wiping earlier rows.
- `input()` converted with `int()` and no `try`. One typo ends the round and loses the rows.

### Security

- A key, token or password in the file, in a prompt, or in a message. The tool needs none.
- The bank path or notes path built from untrusted text without a check. Here the paths come from your own command line; say so if you leave it.
- A real answer, a real client name or private project detail saved in a file you plan to publish. Topic 16.4 is about public proof. Rows in `INTERVIEW_NOTES.md` may name real decisions, so check before committing them.
- The tool runs `eval` or `exec` on input. It must not.

### Performance

- Re-reading the bank file for every question. It is small, but read it once.
- Opening and closing the notes file once per row is fine for six rows. Say so if you left it.
- Any API call. The tool must make none, so there is no cost.
- `draw_round` that loops until it finds a valid round (random retry). A direct draw per area needs no retry and always ends.
- The real performance question is the learner's time: a tool that adds typing without adding scoring honesty is not helping. Is it fast enough to use for every question?

---

### 3.A Gaps to look for in Part 2 (added 2026-11, deepening)

**Architecture**

- Is the retry decision spread over several places? `triage_error` should be the one place that decides stop, wait, slow, back off or retry.
- Does the statistics code compare two models without pairing? If so it overstates the uncertainty (lab step 9: 0.0926 against 0.0565).
- Does `swap_questions` live outside `draw_round`? It should, so the Part 1 draw and its checks stay unchanged.
- Does a retry layer exist in more than one place (SDK, your code, a queue)? The lesson's timeout-cascade explanation is team reasoning, not a sourced fact; if you rely on it, label it.

**Code**

- Zero-based rank in RRF.
- `isinstance(v, int)` accepting `True` in `paired_ci` or `swap_questions`.
- Dividing by a zero standard deviation when computing the correlation.
- Reading `body["error"]["details"]["error_code"]` without guarding for missing keys.
- Comparing header names case-sensitively (`Retry-After` against `retry-after`).
- Using the global `random` instead of a seeded generator in `swap_questions`.
- Mutating the round or the bank when swapping.
- Treating 400 as retryable. A workspace or org spend limit you set yourself returns 400, which a blind retry will never fix.

**Security**

- A question in your extended bank that asks the learner to paste a real key or token. Use environment variables, and use synthetic data.
- Written answers in the notes file that name real client systems or real incidents, before you publish anything (topic 16.4).
- Facts in your new questions that you could not source, for example named MCP attacks that the lesson says it could not verify. A wrong "fact" in a bank teaches a wrong answer.
- A stand-in script (`fnmatch`, the secret-word list, the fake server) presented as the real rule. Each is a stand-in, and the lab says so.

**Performance**

- Recomputing the mean inside the loop in `paired_ci`. It is small data, but it should be computed once.
- Sorting inside the loop in `rrf_fuse`. Sort once at the end.
- Any network call or API call. Part 2 needs none, so it has no cost.
- Retrying a request that cannot succeed (a spend cap). This is the real performance bug: it burns time and quota and gains nothing.

---

## 4. After grading

1. Fix every must-have gap and re-run `check_round.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
5. Run the required final part of `exercise.md`: one full round for each of the four roles, recorded in `ROUND_RESULTS.md`. The topic is complete only when each round meets the pass mark. After a failed round, revise, then re-draw with a new seed and record the new row. A round you never run is a tool you did not need.
