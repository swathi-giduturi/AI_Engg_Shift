# 11.4 Rubric — grade your own exercise

Use this on your `compare.py` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `check_compare.py` ends with `ALL CHECKS PASSED` | Run it |
| M2 | Runs of different shape (task IDs or trials per task) are refused with `NOT COMPARABLE` and exit code 3, with no table | Check F |
| M3 | A missing or empty file prints one clear line and exits 3, with no traceback | Check H, and run it by hand with an empty file |
| M4 | Cost is computed from the token fields and two named price constants, not a stored or hard-coded cost | Read the cost function |
| M5 | All nine required lines are printed in the exact `before -> after` form | Check A, G |
| M6 | The verdict follows the four rules in the stated order, with `MIN_GAIN` and `COST_LIMIT_PCT` as named constants | Checks A to E |
| M7 | A task that got worse is marked `REGRESSION` | Check C |
| M8 | Exit codes are 0 (KEEP), 1 (REVERT), 2 (REVIEW), 3 (not comparable) | Checks A to F |
| M9 | "Finished trials" pass rate excludes `api_error` trials, and `api errors` is its own line | Check G |
| M10 | The log row is printed, with `(not given)` for a missing option | Check A, and a run with no options |
| M11 | Standard library only, no network, no API call | Read your imports |

**Part B must-haves (added 2026-11, deepening)** — for your `ladder.py`. Same rule: all must be met.

| # | Item | How to prove it |
|---|---|---|
| M12 | `check_ladder.py` ends with `ALL CHECKS PASSED` | Run it |
| M13 | One breaker per rung with closed, open and half-open behaviour, tested with a fake clock and no `sleep` | Checks S1 and S2; search your file for `sleep` |
| M14 | `SpendCap` and any other unexpected exception propagate; only `Transient` triggers a fallback | Checks S4 and S6 |
| M15 | A `refusal` is detected by `stop_reason`, moves to the next rung, and does not count as a breaker failure | Check S3 |
| M16 | Every rung's outcome is counted separately, and `report()` prints the five required lines, with the fallback rate over all requests | Checks S1, S2, S5, S7 |
| M17 | You answered the three written questions (calls saved, why refusals are not failures, the one dashboard number) | Read your notes |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20 for Q1 to Q10 (Part A), and 8 more for Q11 to Q14 (Part B, added 2026-11, deepening).

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Separation | Loading, summarising and deciding are separate functions. The decision function takes summaries, not files |
| Q2 | Pure decision | You can call the decision function in a test with two small dictionaries |
| Q3 | Rule order | Cost is checked before gain, so an expensive improvement cannot be kept |
| Q4 | Per-task view | The tool reports per-task changes, not only the mean |
| Q5 | Division safety | No crash when there are zero finished trials or a zero baseline cost |
| Q6 | Error messages | Every refusal says what is wrong and which file or field |
| Q7 | Output wording | The "because" line explains the verdict in words that a teammate would understand |
| Q8 | Readability | Each function fits on one screen, names say what they hold |
| Q9 | Constants | Prices and thresholds are at the top, with a comment that they must be re-checked or tuned |
| Q10 | Your own test | You added at least one scenario of your own to the check script (for example two regressions, or a cost drop) |
| Q11 | Breaker as a class (Part B) | `Breaker` can be tested alone, with `now` passed in, not read from a global clock |
| Q12 | Honest give-up (Part B) | The last rung returns an explicit "nobody served" result, not an exception or a fake answer |
| Q13 | Report design (Part B) | The fallback rate cannot count a request that raised, and the give-up count is its own line |
| Q14 | Your own ladder test (Part B) | You added a scenario, for example two breakers open at once, or a refusal on the last rung |

**Reading your score:** the Part A items (Q1 to Q10) have a maximum of 20; the Part B items (Q11 to Q14) have a maximum of 8. For Part A: 16 to 20 with all must-haves is a strong answer; 11 to 15: fix the zeros and re-run the checks; 10 or below: redo lesson sections 3.4 and 3.8 before moving on. For Part B: 6 to 8 with M12 to M17 met is strong; 4 or 5: fix the zeros; 3 or below: redo lesson sections 3.6b and 3.7b.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Does the verdict depend on reading files, so you cannot test the rules alone?
- Are the thresholds buried inside an `if` line? Then you cannot tune them from one place.
- Can two runs that used different graders or different prompts be compared by mistake? The run file records neither. Say so, even if you do not fix it.
- Is the comparison a one-time script, or could it be used as a gate before a change is kept? The exit codes decide that.
- Does the tool give one answer when the change moved several things? It cannot know that. The log row relies on the person to change one thing.
- (Part B, added 2026-11, deepening) Is the clock injected, or is `time.monotonic` called inside the breaker? A hidden clock cannot be tested without waiting.
- Is there one retry layer or several? Your ladder moves on at once; if you also retry inside each model function, plus the SDK's own retries, the layers multiply load.
- Does the ladder know which failures are transient? A `Transient` class that you raise for 400s turns a bug into a fallback.
- Where does the last rung go? A ladder that ends in `None` with no human handoff or user message leaves a hole.

### Code

- Task counts computed from the first file only, so a task missing from the second file raises `KeyError`.
- `passed` compared with `== True` or read as a string, where a missing field breaks it.
- Pass rate computed as `passed / n` with no check for `n == 0`.
- Percent change computed against zero baseline cost.
- Verdict rules in the wrong order, so that a change with a big cost rise and a big gain is kept.
- Means taken over only `done` trials for cost, so that trials lost to API errors disappear from the cost view.
- Output formatted differently from the required lines, so that a later script cannot parse it.
- A traceback on bad input instead of one line.
- (Part B) `except Exception` around the model call, which swallows `SpendCap` and bugs.
- (Part B) Refusal recorded as a breaker failure, or not checked at all because it "is not an error".
- (Part B) Half-open implemented as "always allow", so a still-broken rung is called on every request after the timer ends. Check what your breaker does after a failed trial.
- (Part B) Fallback rate computed as `requests - first - gave_up`, which counts an exception as a fallback.
- (Part B) Counter keys built from user text instead of fixed rung names.

### Security

- Reading run files without limits: a run file can be large. Here the data is yours and synthetic, but a file from another person would need a size check and field validation.
- Treating text fields (`answer`, `error`) as trusted when printed. This tool does not print them. If you extended it to print answers, a model-written answer could carry control characters or text that looks like an instruction. Say how you would handle it.
- Any API key, path or personal text copied into the run files or into the log row. Run files should hold only what the comparison needs.
- Trusting a stored `cost_usd` from a run file that someone else produced. Recomputing from tokens removes that.
- (Part B) Falling back to another model sends the same request, with the same user data, to a second dependency. Did you consider whether that is allowed for your data? The lesson names no rule; say it as an open question.
- (Part B) A `SpendCap` that is swallowed keeps spending: every extra rung is another billed attempt against a hard cap.
- (Part B) Request text or `stop_details.explanation` printed or logged unescaped. The page says the explanation text is not stable; display it, do not parse it, and treat model-written text as untrusted.
- (Part B) Logging the request itself in the ladder's counters or errors, where it may hold personal data. Log the `request_id` and the rung name instead.

### Performance (cost and speed)

- Is the experiment cost visible? The tool should make the cost of the change visible next to the gain.
- Does the verdict encourage a re-run when the gain is small (`REVIEW`), instead of an extra run every time? A repeat run costs a full run, so it should be a decision, not a habit.
- Reading a large run file fully into memory. This is fine for 30 trials. Say what changes at 10,000.
- Computing the sums more than once with separate passes. For this size it is harmless; note it.
- Does the tool help you spot a cost surprise when the pass rate does not move at all (for example a longer description that did not help)? Rule 2 sends that to `REVERT`, and the cost line shows why.
- (Part B) Does an open breaker really skip the call, so you save the timeout? Compare calls made with and without the breaker in S1 (4 versus 7).
- (Part B) Each rung that fails or refuses is a paid or timed-out attempt. A long ladder multiplies worst-case latency: add up the timeouts of every rung and say what your total is.
- (Part B) A refusal that arrives mid-stream is billed before the fallback is tried. Does your cost report show the refused attempt, or only the call that served?
- (Part B) Re-asks for invalid output (lab Step 16) are retries too: does your cost table count them?

---

## 4. After grading

1. Fix every must-have gap and re-run `check_compare.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
