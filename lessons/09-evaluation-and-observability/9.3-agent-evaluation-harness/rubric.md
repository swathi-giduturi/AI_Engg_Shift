# 9.3 Rubric — grade your own exercise

Use this on your `harness_ex.py` and `NOTE.md` from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | Five tasks (`always`, `coin`, `never`, `hits-limit`, `flaky-net`), each run `TRIALS` times with `TRIALS` between 3 and 5 | Count the lines of `results.jsonl`: tasks times `TRIALS` |
| M2 | `run_agent(task, workdir)` is the only function that touches `fake_query` and `FakeResult`, catches every exception, returns `(final, error)`, and never prints or grades | Read the function and search the file for `fake_query` |
| M3 | Each trial gets a fresh temporary folder with the task's files written in | `mock_agent.LEAKS` is `[]` after the run (check 6) |
| M4 | `grade` handles `None` without crashing | Call `grade(None, "x")` |
| M5 | The grader runs only when a result exists and its `subtype` is `success` | Read the line that decides `passed`; check that `hits-limit` and `flaky-net` crash records are `passed` false |
| M6 | One record per trial, always, including crashed and limit-hit trials, with `no_result` as the label when no result arrived | Check 2 and 4 of the exercise: subtype counts add up to the number of records |
| M7 | Every record is appended to `results.jsonl` and flushed as the trial ends; the file is overwritten at the start of a run | Read the write and open mode; interrupt a run and look at the file |
| M8 | An unknown cost is not counted as zero, in the report or in the budget check, with a comment justifying the assumption used in the check | Search for `or 0` on any cost |
| M9 | The report is built by reading `results.jsonl`, and prints accuracy with counts, per-task pass counts with all / any, reliability, median and p95 latency, known cost total, unknown-cost count, known cost per task, subtype counts and a zero-pass warning | Run it and tick each line |
| M10 | The small-budget run stops early with a message and the report counts only the trials that ran | Check 7 |
| M11 | No expected counts are hard-coded; numbers come from the records | Search for literal numbers such as 20 in the report code |
| M12 | No concurrency, no edits to `mock_agent.py`, standard library only, no key in any file | Read imports; diff `mock_agent.py` against the original |
| M13 | `NOTE.md` has 6 to 10 lines: three additions a framework would bring that your harness lacks, two costs, one situation to keep your own harness | Read it aloud (check 9) |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Separation | Running, grading, recording and reporting are separate functions, each fitting on one screen |
| Q2 | Single door | Swapping `run_agent` for the real Agent SDK `query()` would change only that function |
| Q3 | Latency | Measured with a monotonic clock around `run_agent` only, and the p95 index is computed correctly for any number of records |
| Q4 | Honest rates | Every rate is printed next to its count |
| Q5 | Failure labels | The report says why trials failed (subtype breakdown), not only that they failed |
| Q6 | Zero-pass warning | The warning is data-driven, names the task and says to check the task and the grader first |
| Q7 | Empty input | The report handles a file with no records without a crash or a division by zero |
| Q8 | Budget guard | The assumed cost for an unknown value is a named constant with a comment, and the check runs before each trial |
| Q9 | Recount | You wrote a short independent recount from the file and it agreed with the report |
| Q10 | NOTE.md quality | Costs are specific (for example the adapter for `AgentState`, Python 3.11), not generic phrases like "more complexity" |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own file. An honest list of gaps is worth more than a high score.

### Architecture

- Does anything outside `run_agent` import or call the agent? Then the harness cannot be moved to a framework or the real SDK without edits across the file.
- Does the report read the in-memory list instead of the file? Then the file is untested and later topics (9.4, 11.1) cannot reuse old runs.
- Is the budget guard mixed into the trial function? The loop should decide whether to run; the trial function should only run.
- Do the grader, the task set and the harness live in one file with no way to import the grader alone? Fine for a prototype, but say so.
- Does the harness assume which tasks exist (for example a special case for `never`)? It should work for any task set.
- Is there a way to tell two runs apart? A file overwritten each run loses history. Say whether that matters for you.

### Code

- A bare `except:` that also swallows keyboard interrupts, or an `except` that records nothing.
- `passed` stored as `None` for failed runs instead of `False`. It breaks `sum(...)` and reads badly in JSON.
- A record only built on success, so crashed trials vanish and accuracy is inflated.
- Writing all records at the end, so a crash at trial 15 loses 14 good trials. Or writing without flushing.
- Opening the results file in append mode at the start, so two runs mix in one report.
- A p95 index that goes out of range for a short list, or that is off by one.
- Dividing by `len(records)` with no empty check.
- `cost or 0` anywhere on a cost value.
- The temporary folder created once outside the loop (the exercise's check 6 breaks it on purpose).
- The grader called on `final.result` when `final` is `None`.

### Security

- A key, or part of one, typed in any file. This exercise needs none.
- The harness trusting agent output: here the output is only compared as a string, which is safe. Ask what changes if a grader ever runs agent output as code or builds a file path from it.
- Task files written to the temporary folder using names taken from the task dictionary. Here they are yours, but a task set from outside could contain `../` in a file name. Say whether you check for it.
- Error text stored in `results.jsonl`. With a real agent it could contain sensitive text from a prompt or a path. Check what you store before you share a results file.
- A temporary folder is not a sandbox. It stops leftover files, not access to the network or other files. Did your NOTE.md say so?
- No total budget on a real run. In this offline exercise there is no money at risk, but the habit is the point: every real run needs per-trial and per-run caps.

### Performance (cost and speed)

- The budget check runs after the trial instead of before, so one extra trial can run after the cap is reached.
- An unknown cost charged at a number far above the per-trial cap, which stops the run too early, or at zero, which never stops it.
- Re-reading and re-sorting the whole file on every trial. Once at the end is enough.
- Trials run one at a time. That is required here, but you should be able to say what concurrency would change (a semaphore, rate limits) and why it needs topic 1.4.
- Too few trials for the claim. With 3 to 5 trials a rate such as 67% is very uncertain. Did your report show counts so a reader sees that?
- The latency measure includes setup you do not want (writing files, creating the folder). Check what sits between your two clock calls.

---

## 3b. Part B items (added 2026-11, deepening)

Use these on `harness_b.py`, `compare_ex.py` and the Part B lines of `NOTE.md`. Same rule: point at a line of code or output for every item.

### Must-have items (all required)

| # | Item | How to prove it |
|---|---|---|
| MB1 | Trials run through `asyncio.gather` with an `asyncio.Semaphore(N)`; `N` comes from the command line; only the agent call is inside the semaphore | Read the code; run with `N = 1` and `N = 4` and compare the wall-clock time |
| MB2 | Every attempt, including every retry, gets its own fresh folder, and `LEAKS` is `[]` after a run with retries | Print `mock_agent.LEAKS` after `N = 4` |
| MB3 | Every record has a `label` of `pass`, `fail`, `limit` or `infra_error`, and only a run with no result is `infra_error` | Count labels; check `never` is `fail` and `hits-limit` is `limit` |
| MB4 | Only infra errors are retried, at most `MAX_RETRIES = 2` times, with a jittered backoff; `attempts` is stored; `fail` and `limit` records have `attempts` 0 | Inspect `results_b.jsonl` for `never` and `hits-limit` |
| MB5 | `--stop-after` and `--resume` work: no overwrite on resume, finished pairs are skipped, infra-error pairs are rerun, the last line per pair wins | Run the check 4 sequence; count lines against distinct pairs |
| MB6 | The total-budget check happens when a job wins its slot, and an unknown cost is charged at the per-trial cap | Set a tiny budget with `N = 1`; the run stops early |
| MB7 | The report adds label counts, accuracy over non-infra trials beside the infra-error count, the retry count and `pass_k` for `k = 2` as `C(c, 2) / C(n, 2)` | Run it; a task with 4 trials and 3 correct prints 0.50 |
| MB8 | A lying agent, a message grader and a state grader; the state grader runs first; each grader's answer is stored by name; grading happens inside the `with` block | Message-only 4/4, state-first 2/4; move the call and watch it break |
| MB9 | `compare` aligns by task id, ignores infra errors, prints moved tasks, the mean difference and the standard error, and says `Inconclusive` when the mean is under two standard errors | The Run A / Run B table gives `+0.08` and `0.08` and `Inconclusive` |
| MB10 | Part B lines in `NOTE.md` name an Inspect feature for each of the four items, one thing no framework gives, and one thing you would keep writing yourself | Read them aloud |

### Quality items (0, 1 or 2 each, maximum 12)

| # | Item | What "fully" looks like |
|---|---|---|
| QB1 | Fresh folder per attempt | The retry loop sits outside the folder block, and you can say why a retry in the old folder is wrong |
| QB2 | Failure taxonomy | The label function is one small function, with a comment on which outcomes you counted as agent failures and which as infrastructure |
| QB3 | Honest accuracy | Accuracy over non-infra trials is never printed without the infra-error count |
| QB4 | Resume correctness | Reading the file is separate from running; a missing file on `--resume` does not crash |
| QB5 | Statistics wording | The compare output and your note say "inconclusive" or "no evidence at this size", never "no difference", and mention that the two-standard-error rule is rough |
| QB6 | Hand check | You worked out the compare numbers on paper before running, and the output matched |

**Reading your Part B score:** 10 must-haves plus 9 to 12 quality points is strong. 5 to 8: fix the zeros and re-run the checks. Below 5: redo lab steps 12 to 19.

### Gaps to look for in Part B

**Architecture**

- A retry that reuses the failed attempt's folder or state. Retries are new attempts.
- The budget checked when jobs are created, so it never stops anything with `gather`.
- No separation between running a trial and deciding its label or its rerun. The label should be a pure function of the record.
- A resume that reads the results into memory with no key by `(task_id, trial)`, so a rerun double-counts.
- Run settings not recorded anywhere: you cannot tell later which model, limits, task set or concurrency made a file. (The lab's `write_run_meta` shows the idea.)

**Code**

- Retrying every record with `passed` false, which is retrying plain failures until they pass.
- Retrying `limit` results as if they were infrastructure errors.
- A bare `except` that turns a spend-cap or authentication error into a retry.
- `asyncio.gather` with the grading and the file writing inside the semaphore, so a slow grader holds a slot.
- Computing the standard error with the population standard deviation, or dividing by the wrong count; one task makes `statistics.stdev` fail, so check `n > 1`.
- `comb(c, k)` with `k` above the number of trials, which divides by zero.
- Comparing runs by pooled accuracy instead of per task.

**Security**

- A state grader that builds a path from agent output (`../` in a file name) or executes anything the agent wrote. Here the file is only read and compared.
- Task dictionaries from outside carrying file names with `..`; check them before writing into the folder.
- Results files that store raw error text, prompts or transcripts. With a real agent they can hold sensitive text.
- A folder is not a sandbox. If you adopted tasks that run code, say you would move to a container with no network (for example Inspect's `sandbox="docker"` and `network_mode: none`).
- Retrying an authentication or spend-cap error blindly: it can hammer an account that has already said stop.

**Performance (cost and speed)**

- `N` set so high that real runs would meet 429 errors; the lesson says to start at 3 to 5 and lower it.
- Stacked retries: the Anthropic SDK already retries twice by default, and a harness-level retry on top multiplies the wait and the cost. Retry only whole-trial infra errors, with a small cap.
- A budget that is only checked per process, so a resumed run starts again from zero. Say whether that matters.
- Charging a retried attempt's cost nowhere: the cost of infra-error attempts is usually unknown, so say how you treat it.
- Latency that includes the time waiting for a semaphore slot or the backoff sleep. Decide which you measure and say so.

---

## 4. After grading

1. Fix every must-have gap and re-run the exercise's checks.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
