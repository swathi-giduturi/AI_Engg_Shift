# 13.2 Rubric — grade your own exercise

Use this on your `ticket-ci` project from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `pytest` passes locally and `echo $?` prints `0` | Run it |
| M2 | Breaking one assertion makes `echo $?` print `1` | Run it, then undo |
| M3 | `python check_workflow.py` shows `PASS` on every line | Run it |
| M4 | The workflow file is at `.github/workflows/ci.yml` | Look at the path |
| M5 | Triggers are `push` to `main`, `pull_request` and `workflow_dispatch` | Read the `on:` block |
| M6 | The job ID is `tests` and the job has `timeout-minutes` of 15 or less | Read the job |
| M7 | Steps run in this order: checkout, set up Python 3.12 with pip cache, install from `requirements.txt`, `pytest` | Read the steps |
| M8 | Nothing makes the test step pass when `pytest` fails: no `continue-on-error`, no `if:`, no `\|\| true` | Search the file for each |
| M9 | `permissions` is limited to `contents: read` | Read the file |
| M10 | `concurrency` has a group that differs per branch or pull request, and `cancel-in-progress: true` | Read the file |
| M11 | No secret, no key-looking text, and no `secrets.` anywhere in the workflow or the code | Search the folder |
| M12 | `classify_ticket` calls the client exactly once for a good ticket, and not at all for a bad one | Your tests for 4 and 6 |
| M13 | The tests use only your fake client. No real model is called | Read your imports |
| M14 | At least 6 tests, covering the six cases listed in the exercise | Count and match |

### Part B must-haves (added 2026-11, deepening)

Grade these only if you did exercise Part B. All must be met.

| # | Item | How to prove it |
|---|---|---|
| M15 | `merge_decision` loops over the **required** names, so a required check that never reported is Pending and blocks, with the text `<name>: pending (no check reported)` | Test for the empty `reported` dict |
| M16 | All seven table rows pass, as whole-result comparisons, plus one case of your own | Read your tests |
| M17 | `pr-gate.yml` triggers on `pull_request` and `merge_group` with no `paths` or `branches` filter, and `python check_gate.py` shows `PASS` on every line | Run it |
| M18 | `github.event` appears only as the value of an `env:` entry. The data path uses a step `id`, job `outputs:`, `needs:` and `$GITHUB_OUTPUT`, and `$GITHUB_STEP_SUMMARY` gets the line | Read the file |

Part B quality items, scored 0, 1 or 2 (maximum 8):

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Pending versus failed | Two separate branches and two separate messages in `merge_decision` |
| Q12 | Test strength | Tests compare the whole tuple, and one test fails if the sort or de-duplication is removed |
| Q13 | `needs` risk | Your notes say that if `meta` fails, `tests` "is skipped and may not block merging", and name either remedy: `if: always()` with `needs` on `tests` (the page's recommendation), or marking both jobs required. Either earns 2. Naming the risk with no remedy earns 1 |
| Q14 | `merge_group` note | Your one sentence says what `title_len` probably is on a queued merge, and says it is unverified |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Error messages | `ValueError` text says what is wrong, and the unknown-label error shows the bad reply |
| Q2 | Test names | Each name says the behaviour, for example `test_bad_ticket_raises_and_client_not_called` |
| Q3 | Fake client | Records the prompts it received, so tests can check count and content |
| Q4 | Test independence | No test depends on another, or on order, and none uses shared state |
| Q5 | Step names | Every `run` step has a `name:` that reads clearly in the Actions log |
| Q6 | Concurrency group | Built from `github.workflow` and a ref expression, so one pull request cannot cancel another's run |
| Q7 | Gate simplicity | The pytest step is one command with no wrapper logic |
| Q8 | Proof of the block | You tested a failing change on a pull request and saw the red check and blocked merge (or you said honestly that you skipped GitHub) |
| Q9 | Honest notes | Your three sentences are specific, and name what you would change for real use |
| Q10 | Readability | Both Python files and the workflow each fit on one screen |

**Reading your score:** 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: re-read the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Is the client created inside `classify_ticket`? Then the tests cannot run without a key and a paid call, and the pipeline cannot be free and repeatable.
- Does the pipeline depend on anything outside the repository, such as a secret, a local file or a network service?
- Is the required check name tied to a job ID you may later rename? Branch protection would then wait on a check that never reports.
- Is there one job doing everything? That is fine here. Know why you would split it later (`needs`, a matrix) and what the cost is: a job whose `needs` dependency failed "is skipped and may not block merging" (troubleshooting required checks page), and a job skipped by an `if:` conditional reports Success.
- Does the pipeline gate only pushes to `main`, or does it also gate the pull request? Only the second blocks a bad change before it lands.
- Without the branch protection rule, nothing blocks. Did you write that down as a separate step that lives in repository settings, not in the file?

### Code

- A bare `except` or a catch-all in `classify_ticket` that turns a bad reply into a default label. That hides the very failure the pipeline should show.
- Validation placed after the client call, so a bad ticket still costs a call.
- Tests with no assertion, or assertions so loose that they always pass. Break each on purpose and see it fail.
- A test that passes because the fake client returns the label you asked for, but never checks the prompt.
- YAML with tabs, wrong indentation, or a step that is not under `steps:`. `check_workflow.py` catches only some of these.
- An `if:` condition or `|| true` added "to be safe". Either one can make a failing run green or skipped.
- Tests placed where pytest does not look, giving exit code 5. Note that this is a correct failure.

### Security

- Any real or key-looking string in a file, in history or in the workflow. If you ever typed one, treat it as leaked and replace it.
- A workflow that reads `secrets.` when the tests do not need it. It also gives fork pull requests an empty value and a confusing failure. (A fork is a copy of someone else's repository under your own account, from which you can open pull requests to the original.)
- `pull_request_target` as a trigger. It runs with base-repository access while the job runs the pull request's code.
- No `permissions` key, which leaves the token with default access. With the key, only `contents: read` is given.
- Actions pinned by major tag only. Say what the safer choice is (a commit SHA) and why you did not use it here.
- Printing a variable that could hold a secret, or passing one on a command line.
- Admins can bypass branch protection by default. Did you check whether your rule allows it?

### Performance (cost and speed)

- No `timeout-minutes`, so a hung test can run for 360 minutes.
- No pip cache, so the same packages download on every run.
- No `concurrency` cancellation, so an old commit uses runner time after a newer push.
- Running on a macOS runner, which the GitHub billing page lists at $0.062 per minute against $0.006 for standard Linux (about 10 times: the content team's ratio from those rates, not a figure stated by the page), when Linux does the job.
- A matrix or extra jobs added without a reason. Each one is more runner minutes.
- Tests that call a paid model. They cost money on every push and give a different result from run to run.

### Part B gaps to look for (added 2026-11, deepening)

**Architecture**

- A `paths` or `branches` filter on a workflow whose job is required. The workflow never starts, so the check stays Pending and blocks, for example on a README-only change.
- No `merge_group` trigger if a merge queue is used. Queued merges fail because the required check is never reported.
- A required job behind `needs` on another job, with no remedy. If the dependency fails, the dependent job "is skipped and may not block merging". Either remedy is accepted: `if: always()` alongside `needs` on the dependent job (the page: "Use `always()` with `needs` for required checks that depend on other jobs"; name it in your notes, because exercise B2 forbids `if:` in `pr-gate.yml`), or marking both jobs required. A final always-running gate job, as in `solution.md`, is a third accepted design.
- Reusable workflows and composite actions are not needed for this exercise. If you added one, say what it saves and what it costs (a second file, a nesting limit of ten levels).

**Code**

- `merge_decision` loops over `reported` instead of `required`, so it never sees a missing check.
- A status outside the three passing ones treated as passing by default.
- `$GITHUB_OUTPUT` written by a step with no `id`, or read as `steps.<id>.outputs.x` from another job. Outputs cross jobs only through `outputs:` and `needs`.
- Reading `$GITHUB_ENV` values in the step that wrote them. They arrive in later steps only.
- A multiline value whose own text contains the delimiter on a line by itself. The value is cut short.

**Security**

- A `${{ github.event... }}` expression inside a `run:` script. Untrusted text such as a title can then become part of the script. Use `env:` and `"$VAR"`.
- A secret or key passed between jobs as an output. The docs page states nothing about secrets in outputs, so do not.
- `pull_request_target` added to get secrets for a fork. It runs the base-repository context while running untrusted code.
- Missing `permissions: contents: read`, leaving the token at its repository default.

**Performance**

- A cache key that never changes, or no `cache: 'pip'`. Packages download on every run.
- An extra `meta` job costs a whole runner start for a one-line job. Know that trade-off: a job outputs data across runners, a step output is free.
- No `timeout-minutes` on the new `tests` job.

---

## 4. After grading

1. Fix every must-have gap and re-run `pytest` and `check_workflow.py`.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
