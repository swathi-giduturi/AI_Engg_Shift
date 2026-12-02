# 9.1 Rubric — grade your own exercise

Use this on your `eval_refund.py`, `scores.csv`, `run_info.txt` and `report.md` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `python eval_refund.py` runs to the end with no error and writes `scores.csv` and `run_info.txt` | Run it |
| M2 | At least 6 tasks, each with an `id`, a `prompt`, expected values, a `why` and a `reference` | Read the list |
| M3 | Both directions: at least 2 tasks where the agent should act or answer, and at least 3 where it should refund nothing, including a missing-input case and an order that does not exist or cannot be refunded | Read the `why` lines |
| M4 | `grade` checks the outcome (`refunded`), the claim (`claimed_refund`) and, for status questions, `answer_status` | Read `grade` |
| M5 | `grade` never reads `tool_calls` | Search the file for `tool_calls` outside the references |
| M6 | Every reference passes `grade` by an assertion at start-up, and one wrong reply is asserted to fail | Break a reference and see the assertion fire |
| M7 | `estimate_cost` exists and its projection is printed before the run | Read the output |
| M8 | `K = 5`. One row per trial in `scores.csv`, with the exact header `task,trial,passed,seconds,in_tokens,out_tokens` | Count the rows: tasks x 5 |
| M9 | `run_info.txt` has the agent name, sampling settings, date, `K` and task count | Read the file |
| M10 | The report reads `scores.csv` back and prints all four measures with counts (not only percentages) | Read the output |
| M11 | Reliability counts a task only if all its trials passed | Read the line that computes it |
| M12 | Prices and `K` are constants at the top of the file. No secret and no API key anywhere | Read the file |
| M13 | `report.md` exists, every figure has a count, and it uses only your own run's numbers | Read it |
| M14 | Your numbers match the self-check table in `exercise.md` for every task kind you used | Compare per kind |

### Must-have items for Part B (added 2026-11, deepening)

| # | Item | How to prove it |
|---|---|---|
| M15 | `uncertainty.py` reads `scores.csv` back and runs after `eval_refund.py` with no error | Run both in order |
| M16 | Per task it prints passes of n, a Wilson interval, pass@3 and pass^3 | Read the output. A 5-of-5 task must not show 1.00 to 1.00 |
| M17 | pass@k and pass^k use `comb` on the task's own counts, never `p ** k` | Read the two functions |
| M18 | The headline interval uses the standard error across tasks, shown next to the naive one | Read the two lines |
| M19 | The paired comparison is per task (v2 minus v1) and prints mean, SE, ratio and a verdict | Read the output |
| M20 | Latency is "median" and "slowest of N". No "p95" anywhere | Search the file for `p95` |
| M21 | Cost per passed trial is printed. Per-difficulty counts add up to the total trials | Read the output and the assert |
| M22 | `report.md` answers 7a, 7b and 7c, and every new number has a count | Read it |
| M23 | Your Part B numbers match the Part B checksum for the six-kind set | Compare |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Criteria are specific | Each task has exact expected values. Two people would reach the same verdict on every trial. Nothing says "good" or "sensible" |
| Q2 | Criteria written before the run | The expected values and references are in the code before the first run, and none was changed to fit results. If one changed, `report.md` says why |
| Q3 | Reference solutions are realistic | Each reference looks like what a correct agent would return, not just the minimum that passes |
| Q4 | The wrong reply is the right wrong reply | The failing reply you assert on is the dangerous one: a claim with no outcome |
| Q5 | Each `why` justifies the task | It names what the task is for (normal case, should-not case, missing input, edge case) |
| Q6 | Latency is reported as middle and worst | A slow trial is visible in the report, not averaged away |
| Q7 | Cost is shown as total and per trial | Both figures, and the report says the token counts are invented |
| Q8 | Per-task results are printed | Not just one accuracy figure. A reader can see which task is flaky |
| Q9 | `report.md` gives a verdict and a first fix | It says whether the agent is safe to ship, names the first fix, and judges task broken or agent wrong with a reason |
| Q10 | Readability | The task set, the grader, the runner and the report are separate blocks, and each fits on one screen |

**Part B quality items (added 2026-11, deepening).** Score each 0, 1 or 2. Maximum 10. Add to the total above only after you have scored the first ten.

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | The interval is read in words | `report.md` says what the range means ("5 of 5 still allows a task that fails about 4 times in 10"), not only the numbers |
| Q12 | pass^k is reported per task | The flaky task (R2) and the any-failure task are named, with the fix direction for each: tighten the prompt or tool, or check the task and grader first |
| Q13 | The paired verdict is honest | A ratio under 2 is called "no evidence", and the report does not claim a win |
| Q14 | Team advice is labelled | The report says that the across-task SE, the 2-SE rule and the labelling habit are the content team's advice, not docs facts |
| Q15 | Limits named | The report says Wilson numbers were hand-worked or verified by you, and that 6 tasks can only detect very large changes |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Is the grader mixed into the runner, so you cannot call `grade` on a single reply? It should be a separate function.
- Do the task criteria live in the task data, or are they hidden in `if task["id"] == "R2"` branches inside `grade`? Data is easier to read, change and review.
- Does the report depend on variables left over in memory from the run? It should read the file, so the sheet is the single source of the numbers.
- Is the set only a regression set? If everything passes, there is no room to see progress. Say so in your notes, and say which tasks you would add for a capability set.
- Does your set measure only what is in it? Name one kind of real request your six tasks do not cover (for example an order ID typed in lower case, or two orders in one request).
- Does the runner assume it is testing a mock? Where would a real agent differ (no `trial` argument, real timing, real token counts)?

### Code

- A grader that checks only `claimed_refund`. It passes a trial where the agent said it refunded and did not.
- A grader that checks the tool path (`tool_calls == [...]`). It fails a correct agent that takes a different route.
- A grader that returns `True` on the first passing check instead of requiring all checks (`any` instead of `all`).
- Results stored in a dictionary keyed by task only, so later trials overwrite earlier ones. The row count is the tell.
- Reliability computed with `any` where it needs `all`.
- Percentages printed with no counts.
- Token counts or prices written as numbers in the middle of an expression, not as constants.
- The `passed` column written as `True`/`False` when the header contract says `yes` or `no`.
- `median` of an empty list when a task set is empty, or division by zero when computing cost per trial. Say whether you handle it.
- A task that was changed after the first run with no note in `report.md`.

### Security

- Any API key, token or password in a file or in `run_info.txt`. This exercise needs none. A real agent evaluation would read the key from an environment variable only.
- Real customer data in the task prompts. Use synthetic IDs, as the exercise does. An evaluation set is copied around, committed and shared, so real data in it is a leak.
- A task set that points at a real system where the agent can refund for real. Evaluation must run against a mock or a test environment, because the agent under test can take actions with side effects. Say how you would keep that true for a real agent.
- A grader that can be shortcut. If the agent can pass by saying the right words, the grader is weak. Checking `refunded` as well as the claim is what closes this.
- Transcripts saved to disk without a thought about what is in them. With a real agent they may contain user data and tool results. Say where you would store them and who could read them.

### Performance (cost and speed)

- No estimate before the run. A real evaluation costs tasks x trials x cost per trial, and a mistake in any of the three multiplies the bill.
- A bigger or pricier model than the question needs for repeated runs. The lesson lists `claude-haiku-5-5` as the cheapest listed model.
- More trials than the question needs, or fewer than make the result readable. Five per task is the lesson's advice for hand scoring. Say what you would change for 50 tasks.
- Slowest trial hidden by an average.
- Runs done one after another with no thought for speed. For a real agent, 40 trials one by one takes a while. Parallel runs would need the care of topics 1.4 and 2.4, and are not part of this lesson.
- Latency measured with the mock's invented `seconds`. Say that a real run would use your own clock around each trial.

### Gaps to look for in Part B (added 2026-11, deepening)

**Architecture**

- Does `uncertainty.py` re-run the agent, or read `scores.csv`? It must read the file, so the statistics describe the sheet you scored.
- Are the v2 rates, labels and `K_PASS` constants at the top, or buried in expressions?
- Is the held-out subset decided in writing before tuning, and recorded with the set version? A held-out set chosen after seeing the results is not held out.
- Do your tasks carry source, difficulty and category, so a group result can show where failures sit?
- Do you separate offline results from what real traffic would show? Say which real requests your six tasks miss, and that offline numbers can give false confidence.

**Code**

- `p ** k` used for pass^k or `1 - (1 - p) ** k` for pass@k.
- `comb(c, k)` with `k > n` unguarded (no `n >= k` check).
- A normal interval at n = 5, or a Wilson interval from an unclipped hand formula that goes out of [0, 1].
- Standard error computed from all 30 trials as if independent.
- Paired SE computed from two separate SEs ignoring correlation, or an unpaired comparison of two headline numbers.
- A "p95" printed from 30 or fewer trials.
- A ratio verdict that says "better" at a ratio under 2.
- Group counts that do not add up to the total trials (a task missing from the labels).

**Security**

- The held-out subset or the task set with real user data in it. Task sets built from a support queue must be scrubbed before they are saved or shared. The exercise uses synthetic IDs for this reason.
- A statistics script that was handed a real key "to try the live call". Part B needs none. Any live latency test reads the key from an environment variable.
- Transcripts from failed live trials saved to a shared folder. They may contain user data.
- A grader that can be shortcut, when tasks are drafted by a model. If the same model writes the task, the reference answer and the grader, a flaw in one passes unnoticed. A human writes the criteria.

**Performance**

- Costing every trial as the same when caching is on. Write down whether caching was on, and split first-trial and later-trial cost.
- Pricing a hand-scored agent run on the Batch API. The 2.3 loop uses client-side tools, so your code must run between calls and it cannot sit inside one batch request (team reasoning; server-tool loops are different, see lesson 3.20). Batch fits single-call grading of saved transcripts.
- More trials bought to shrink an interval when the real fix is more tasks. Error from the task sample does not shrink by re-running the same tasks.
- Quoting latency as a mean, which hides the slowest trial, or ignoring time to first token for a streamed interface.
- Retrying infrastructure failures without counting the trial once, which inflates the pass rate.

---

## 4. After grading

1. Fix every must-have gap and re-run.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
