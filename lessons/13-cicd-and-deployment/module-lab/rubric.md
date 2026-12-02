Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 13 rubric: grade yourself

Be strict. Give a point only for what you can show: a command output, a file, a number in `RESULTS.md`. A claim with no evidence scores zero.

How to score: each must-have is pass or fail. Each quality item is 0, 1 or 2. Then read the gaps.

Pass the lab when you pass every must-have. Quality items tell you how good it is.

---

## Must-have items

| # | Item | Evidence |
|---|---|---|
| M1 | The repository has `main`, a `.gitignore` written before the first commit, a resolved conflict, and a bad change undone with a history-keeping command | `git log --oneline`; `git status` clean; no marker lines left in tracked files |
| M2 | No secret in any file, image, log line, trace or commit | Searches for `sk-ant` and for your key value find nothing; `.env` is ignored by Git and Docker |
| M3 | The ticket server runs in a container over HTTP, with the Host allowlist, no published port and a healthcheck | The agent log lists the server's tools in `list` mode, with no model call |
| M4 | The agent container reads every setting from the environment and stops with a clear message if the model key is missing in `model` mode | The message is shown; it never prints the key |
| M5 | The "ticket not found" error text holds no key, proved by a test you saw fail first | `tests/test_ticket_api.py` |
| M6 | A pipeline runs the tests and a failing test turns the check red | `pytest; echo $?` gives 1 with a failing test; or the red check on GitHub |
| M7 | `tests/test_workflows.py` fails when a timeout, a limit or a guardrail is removed, and passes otherwise | You removed `timeout-minutes` and saw it fail |
| M8 | The review workflow has least-privilege `permissions:`, the key from a secret, `concurrency`, a timeout, `--max-turns`, `--max-budget-usd`, an explicit permission mode and the inline-comment tool | `review.yml` and the lint test |
| M9 | You wrote down why the review is not a required check | One sentence in `NOTES.md` |
| M10 | `gate.py` passes the spec tests, exits 0 on the unchanged run, exits 1 on the planted regression, and tolerates one flaky trial | The three exit codes from the local run |
| M11 | The gate fails on an incomplete run and on a changed model | The two matching tests |
| M12 | The eval workflow has `paths`, `concurrency`, `needs`, a step timeout, an upload before the gate, no `continue-on-error`, and unique job names | `eval-gate.yml` and the lint test |
| M13 | A cost estimate for one gate run is written, with the arithmetic, and a total cap is set | `NOTES.md` |
| M14 | The policy files pass `tests/test_policy.py`: a trust policy with a service principal, a permissions policy with no `Principal`, no `*` in an allow `Action`, an explicit deny of delete, and a budget with both alert types | `pytest` output |
| M15 | Your three simulator predictions were written before any simulation | `NOTES.md` |
| M16 | `/health` returns 200 only when settings are present and the MCP port accepts a connection; it never calls a model | The spec tests; v2 is unhealthy with a reason that names the setting |
| M17 | Bad release 2 is unhealthy at start. Bad release 3 is healthy but fails on use. Both were rolled back to v1 with one command | The logs, and the version line after the rollback |
| M18 | `main` matches what runs: each bad change has a commit that undoes it | `git log --oneline` |
| M19 | The service exposes request, error (with `error_type`), cost and latency metrics, and the three alert rules load | The metrics page and the alerts view |
| M20 | You saw the error alert go pending, firing and resolved, and recorded the times | `RESULTS.md` |
| M21 | You predicted the 20 second fault result before running it, and explained the outcome | `NOTES.md` |
| M22 | `first_bad.py` names the first bad span per failing trace and counts failures per release | Its output |
| M23 | The diagnosis has at least two hypotheses and a test with mutually exclusive outcomes, with the meaning of each result written before the run | `NOTES.md` |
| M24 | The runbook entry follows the lesson's shape and has a "Last tested" line that is honest | `incident/runbook.md` |
| M25 | The postmortem is blameless and has at least three action items, each with type, priority, one owner and a tracking line | `incident/postmortem.md` |
| M26 | The evaluation task fails on the broken answers (0 of 5) and passes on the fixed ones (5 of 5), with pass criteria that check the outcome | The grader output |
| M27 | `RESULTS.md` states the spend of every paid run against the 5 dollar cap, or says no paid part was run | `RESULTS.md` |
| M28 | Nothing left your machine without your approval | Your own record |

---

## Quality items (0, 1 or 2 each)

| # | Item | 0 | 1 | 2 |
|---|---|---|---|---|
| Q1 | Commit and pull request habits | One large commit, no description | Small commits | Small commits, and a description that says why |
| Q2 | Why the failures happened | Fixes with no explanation | A symptom is written down | The symptom, the cause and the one fix are written for each failure you caused |
| Q3 | The gate numbers | A tolerance with no reason | A tolerance tuned once | A tolerance chosen after running the unchanged agent several times, with the spread written down |
| Q4 | The two permission layers | Not named | Named | Named, with where each is written and what each cannot stop |
| Q5 | Cost layers | `--max-budget-usd` only | Two layers | All five: per run, per run total, step timeout, concurrency, Console limit; and a note that the estimate is not a bill |
| Q6 | Health check design | Always 200 | Checks one thing | Checks settings and reachability, with reasons in the body, and a reason it does not call the model |
| Q7 | Release discipline | The good version was guessed | Written down once | Written down before each release, and tested after each rollback |
| Q8 | Alert design | Raw counts, no `for` | A ratio with `for` | A ratio with `for`, annotations that name the first check, and a note on lesson values against production values |
| Q9 | Diagnosis method | Jumped to a cause | Followed first bad span | First bad span, scope by release, a rejected hypothesis, and notes of each test |
| Q10 | Limits stated | None | A few | The traces' blind spots, the fake data, the stand-in service and what rollback does not undo |
| Q11 | Tests | Few | Tests for each part | Tests that you saw fail, run in the pipeline, and no model call needed |
| Q12 | Reading the evidence honestly | Claimed a result with no output | Mostly backed | Every claim has a command, a file or a number behind it |

Total possible: 24. Under 12 means go back to the milestones where you scored 0 or 1.

---

## Gaps to look for

Check your own work against these. Each one is a gap if you find it.

### Architecture

- The pipeline has one job that does everything. Cheap tests and the paid eval should be separate, with `needs`.
- Only the happy path was built. There is no bad release, no rollback and no failed gate.
- The review is a required check, or an agent can merge. A person should be the last gate.
- `mcp` has a `ports:` entry although it has no authentication.
- The service and the agent start with only "running" ordering, not `service_healthy`.
- The health check and the real work test different things, so a release can be healthy and broken (release 3). You did not write that down.
- Metrics, traces and logs each have a job. You used one of them for all three.
- The incident has no change record. Traces alone cannot name the cause.
- The rollback was treated as the root cause.
- The baseline and the agent can change in the same pull request.
- You did not say what Compose cannot simulate: immutable revisions, a traffic split, a secret store, a host-side identity check.

### Code

- A workflow, a Dockerfile or a test was never seen to fail, so you do not know it can.
- `continue-on-error` somewhere in a workflow.
- The gate checks the drop but not the count of records, so an incomplete run passes.
- The gate compares different models without noticing.
- Costs of `None` are counted as zero.
- The fake harness hides a harness problem: your real harness writes a different shape.
- A job named the same as one in another workflow.
- The error ratio divides one labelled series by another with no `sum`, or `sum` outside `rate()` instead of inside.
- A metric name copied from code, not from the metrics page.
- Label values that are unbounded (a user ID, a ticket text).
- A health check that depends on a command the image does not have.
- A task that checks the path the agent took, not the outcome it produced.
- The action tags (`checkout`, `setup-python`, `upload-artifact`) were copied and not checked.

### Security

- A key in a workflow, a Dockerfile, a compose file, `.env`, a log line, a trace or an error message.
- `ENV` holding a key. A key passed on a command line.
- A key stays valid after it was pasted somewhere it should not be. It must be revoked.
- `pull_request_target` used to get secrets on fork pull requests.
- The review job has more tools than it needs: a bare `Write`, a bare `Bash`, `Bash(git:*)`, or no deny of `git push`.
- The agent is left on auto mode and treated as a boundary.
- `show_full_output` turned on and left on.
- An IAM user with access keys where a role fits. Wildcards in `Action`. The root user used for anything.
- Prompt text, ticket text or personal data in a span, a metric label or an evaluation task. Use synthetic data.
- A runbook that asks someone to paste a key.
- Content-logging flags turned on to make debugging easier.
- The service runs as root, and you did not note it as a known weakness.
- The Console spend limit was set after the secret, not before.
- Anything pushed, posted or deployed without your approval.

### Performance

- No `paths` filter, so every push starts a paid run.
- No `concurrency` group, so stale runs keep spending.
- No timeouts at step or job level, so a hung harness runs for hours.
- The paid eval runs before the cheap tests.
- A large sample or many trials in the pipeline, so one run costs more than you can afford on every push.
- A tolerance so tight that it blocks at random, or so loose that real regressions pass.
- Histogram buckets stop at 10 seconds, so p95 is pinned and tells you nothing. Yours reach 120.
- A very short `rate()` window with a short `for`, so a blip pages someone. Or a long window that clears for minutes after the fault.
- The cost estimate ignores prompt caching, so it runs high.
- Every request opens a new MCP client connection. Fine for the lab, slow at scale.
- Image layers rebuild every time because `COPY . .` comes before the install step.
- Probes that call the model, so the health check itself costs money.

---

## After scoring

1. List every must-have you failed and the milestone it came from.
2. List the three lowest quality scores.
3. Pick the gap that worries you most for real users, and write what you would change first.
4. Put all three in `RESULTS.md`. Redo the weakest milestone, then read `solution.md`.
