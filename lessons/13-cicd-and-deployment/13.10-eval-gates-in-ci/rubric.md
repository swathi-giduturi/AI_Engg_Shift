# 13.10 Rubric — grade your own exercise

Use this on your `gate_v2.py` and `.github/workflows/eval-gate-v2.yml` from `exercise.md`. Grade before you read `solution.md`. Be strict. For each item, point at a line of code or output that proves it. If you cannot point at one, it is not met.

---

## 1. Must-have items

All must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `pytest check_gate_v2.py -v` passes every test | Run it |
| M2 | `check_workflow.py` prints `PASS` on every line | Run it |
| M3 | `evaluate` reads no file, prints nothing and never exits | Read the function |
| M4 | The expected record count comes from the baseline, not from the records | Find the line that computes it |
| M5 | Every one of the eight rules in Part A item 2 exists and its message holds the required word | Tests for each rule |
| M6 | A tolerance is used, and a one-trial drop on an unchanged agent does not block | `test_one_flaky_trial_tolerated` |
| M7 | The job summary is written before the exit, so it is written on failure too | `test_main_blocks_and_writes_summary` |
| M8 | A missing or invalid input file ends in a non-zero exit with a clear message | The two file tests |
| M9 | The gate step in the workflow has no setting that lets a failure pass | Search for `continue-on-error` |
| M10 | The eval job has `needs` on the unit-test job | Read the file |
| M11 | The API key is passed by `${{ secrets.NAME }}` to the eval job only, and no key value is in any file | Read both files |
| M12 | The upload step comes before the gate step and fails when the file is missing | `check_workflow.py` and reading |
| M13 | (added 2026-11, deepening) The trigger has no `paths:`, a `changes` job publishes `run_eval`, and the `eval` job skips itself with a job-level `if` | `check_workflow.py` and reading |
| M14 | (added 2026-11, deepening) `pytest check_gate_extra.py -v` passes every test | Run it |
| M15 | (added 2026-11, deepening) `gate_extra.py` functions are pure, a `None` cost is counted and not treated as zero, and error-subtype and cached records are problems | Read the code; the cost, subtype and cache tests |
| M16 | (added 2026-11, deepening) `eval-drift.yml` has `schedule`, a job and a step timeout, a per-run artifact name, no `pull_request` trigger and a gate with no `continue-on-error` | `check_drift.py` and reading |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20 for Q1 to Q10, and 30 with the items added 2026-11 (Q11 to Q15).

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | All problems reported | `evaluate` collects every problem, and the exit message lists them all |
| Q2 | Messages | Each says what was found, the numbers, and the tolerance, so a reader can act without opening the code |
| Q3 | Counts shown | The table shows counts (baseline and now), not only rates |
| Q4 | Tolerance chosen with a reason | A comment or note says the value is a team choice and how you would tune it by running the unchanged agent |
| Q5 | Spend-limit message | Says that it is not a regression and tells the reader where to look |
| Q6 | Own tests | You wrote a `test_gate_v2.py` that runs in the unit-test job, beyond the checker |
| Q7 | Small, readable functions | `load`, `evaluate`, `main` are separate and each fits on one screen |
| Q8 | Workflow comments or notes | Each cost control in the file can be named, and you can say which layer of the five it is |
| Q9 | Names | Job names are unique and descriptive, not `test` or `build` |
| Q10 | Honest limits | You wrote down what your gate cannot catch |
| Q11 | (added 2026-11, deepening) Trade-offs stated | Part E answers say what each choice costs: a loose tolerance hides small drops, strict per-task rules fail more on noise, a cached replay hides regressions |
| Q12 | (added 2026-11, deepening) Interval reported honestly | You print rate and bounds, and say a small sample gives a wide interval, with no claim of precision |
| Q13 | (added 2026-11, deepening) Measured, not guessed | Tolerance comes from `tolerance_from_runs` or your own N runs, with the value and date written next to it, and you say ten runs is itself small |
| Q14 | (added 2026-11, deepening) Verified versus assumed | Your notes separate what the docs say from what is team design (`$GITHUB_OUTPUT`, `fetch-depth`, the manual-run condition) and say you will test it with a docs-only pull request |
| Q15 | (added 2026-11, deepening) Ownership and refresh | Part E names an owner for the suite, a separate reviewed refresh process, and a calibration job for any judge |

**Reading your score:** for Q1 to Q10, 16 to 20 with all must-haves is strong. 11 to 15: fix the zeros and re-run. 10 or below: re-read lesson sections 3 and 5 before moving on. With the added items, 24 to 30 is strong, 16 to 23 means fix the zeros, and below 16 means re-read lesson sections 3.8 to 3.14.

---

## 3. Gaps to look for

Go through each heading and write every gap you find in your own work. An honest list is worth more than a high score.

### Architecture

- Does `evaluate` depend on anything but its arguments? Then it is hard to test without files.
- Is the gate a separate step after the harness, or has the grading moved into the harness? The harness measures. The gate decides. Keep them apart.
- Can the same pull request change the agent and the baseline and pass? Your design should make the baseline a reviewed file, changed on its own.
- Is the baseline tied to a model ID and a task-set version, so a model change forces a deliberate new baseline?
- Does the pipeline distinguish "the agent got worse" from "the run failed to measure" (incomplete, unknown cost, spend limit)? Those need different reactions.
- Is the gate a regression check only? It guards the tasks in the sample, and a regression outside the sample passes.
- (added 2026-11, deepening) Is there only a per-PR gate? Nothing then watches for the same code scoring differently over time. The scheduled run on `main` covers that, and you must know it can be disabled after 60 idle days in a public repository.
- (added 2026-11, deepening) Does the gate judge only the total? A collapse of one task can hide behind a rise in another. Add the per-task view.
- (added 2026-11, deepening) Who owns the sample, and when is it reviewed for saturation?

### Code

- Is the expected count taken from `len(records)` or from the set of tasks seen in the records? That lets a short run pass.
- `passed` counted as a number without `bool(...)`, or a missing key raising a bare `KeyError` with no message.
- A bare `except:` around the file loading that hides the real error.
- `sys.exit(0)` or a return in a failure path.
- Mutating the dictionaries passed in.
- Float comparison of costs with `==` instead of a limit.
- The summary file opened with `"w"` instead of append, which overwrites earlier steps.
- A workflow step named like the job, or a duplicate job name that clashes with another workflow.
- (added 2026-11, deepening) A division by zero or a `KeyError` on an empty or short run, instead of a clear failure to measure.
- (added 2026-11, deepening) Quoting a 1.96 x SEM interval on a handful of trials where an exact interval is called for.
- (added 2026-11, deepening) Matching batch results by position instead of by `custom_id`, or counting `expired` and `canceled` as passes.
- (added 2026-11, deepening) A `None` cost treated as `0`, so the mean looks cheap.
- (added 2026-11, deepening) Records from a cache reaching the gate.

### Security

- The API key written in the YAML, in a test, in a print or in an error message. Use the secret reference only.
- The key given to the unit-test job, which does not need it.
- Any use of `pull_request_target` to run code from a pull request. Forks get no secrets on `pull_request`, so a paid job there cannot spend and would fail on an empty key. Decide on purpose how fork pull requests are handled. A job skipped by a conditional reports Success and does not block, while a path-skipped workflow stays Pending and does block.
- (added 2026-11, deepening) A judge model that is unpinned, or a judge prompt that can change without review. Also a PR comment step with `pull-requests: write` given to the whole workflow when only one job needs it, or run on fork pull requests where the token is read-only.
- (added 2026-11, deepening) A refresh workflow that can write `baseline.json` without a reviewer.
- Real data in the test fixtures. Use synthetic data only.
- Printing the whole record list into the log, where it may hold model output with private text.
- Making the baseline editable in the same change as the agent without review.

### Performance (cost and speed)

- No `changes` job and job-level `if`, so docs-only changes run the paid eval. (Corrected 2026-11: do not fix this with a `paths` filter on the trigger of a required check. A path-skipped workflow leaves the check Pending and blocks the merge.)
- (added 2026-11, deepening) No job-level `timeout-minutes` on a paid or scheduled job, so the default of 360 minutes applies.
- (added 2026-11, deepening) A scheduled run with no limit of its own, which spends weekly with nobody watching.
- (added 2026-11, deepening) Using the Batch API for the blocking PR gate (results can take up to 24 hours), or a cache in the real gate.
- No concurrency group, so each push in a row is paid for in full.
- The paid job not waiting for the cheap tests.
- No step timeout, so a hung agent runs until a default limit that this brief did not verify.
- A sample so large that the eval is too slow or too costly to run on every change. Consider a schedule or a manual trigger.
- Relying on one layer only. `max_budget_usd` is an estimate and "can pass this value". Only the Console limit is a hard stop.
- A tolerance so loose that a real small regression hides inside it, or so tight that noise fails the gate. Say which risk you chose to take.
- A long artifact retention for a small file you do not need.

---

## 4. After grading

1. Fix every must-have gap and re-run both checkers.
2. Pick your two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
