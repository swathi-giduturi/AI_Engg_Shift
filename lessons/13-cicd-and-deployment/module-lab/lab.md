Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 13: milestones

Read `README.md` first: cost, approvals and setup. Build every milestone yourself. Use `starter.md` only for plumbing, and for a fallback if your earlier work is missing.

Rules for the whole lab:

- No real secret in any file. Keys come from your shell. A key never goes in a workflow file, a Dockerfile, a compose file, a log line or a trace.
- Everything leaves your machine only after you approve it. NEEDS YOUR APPROVAL marks those steps.
- Write what you see in `NOTES.md` as you go: each idea, each test, each result. You need it in Milestone 9.
- All code you write is a **learning prototype**.

---

## Milestone 0: Setup and plumbing (0.2 h)

**Requirements**

1. Do the README setup. Check `python --version`, `docker --version`, `git --version`.
2. Copy the Part A plumbing files from `starter.md` into place: `tests/conftest.py`, `triage_service/spans.py`, `fake_harness.py`, `baseline.json`, `incident/make_incident.py`.
3. Run `pytest`. With no tests yet it ends with "no tests collected". That is exit code 5. Run `echo $?` and confirm you see 5.

**Hints**

- Exit code 5 means no tests were collected. A pipeline must treat that as a failure. (`../13.2-ci-pipeline-basics/lesson.md`, section 3.7 and mistake 4.)

**How to check**

- `echo $?` prints 5 after `pytest` finds nothing. Write why a green pipeline that ran zero tests would be wrong.

---

## Milestone 1: Repository and history (0.4 h) — topic 13.1

**Requirements**

1. Create the repository with `main` as the first branch. Set name and email for this repository only (no `--global`).
2. Write a `.gitignore` before the first commit. It must keep out `.venv/`, `.env`, `__pycache__/`, `results.json`, `traces.jsonl`, `spend.jsonl` and `incident/out/`.
3. First commit on `main`: `README.md`, `.gitignore`, `requirements.txt` (one line: `pytest`).
4. Make a branch. Change the same line of `README.md` on `main` and on the branch. Merge. Resolve the conflict by hand. Commit.
5. Commit a deliberately bad change on `main`, then undo it with a command that keeps history.
6. Local remote: create a bare folder as the remote, connect it, and push `main` and your branch to it. This never leaves your machine.
7. Optional, NEEDS YOUR APPROVAL: a private GitHub repository, push, and a pull request for your branch. Keep it small, with a description that says why.

**Hints**

- `git init -b main`, `git config user.name`, `git config user.email` (no `--global`). (`../13.1-git-and-pull-requests/lesson.md`, section 5, Part 1.)
- Conflict markers: the block after `<<<<<<< HEAD` is your side when you merge on your own branch. Confirm it. Delete all three marker lines.
- The undo ladder: not staged, staged, committed locally, committed and shared. Which one fits a shared branch? (Section 3.8.)
- Local-only remote: `git init --bare` in another folder, then `git remote add origin <path>`. (Section 5, Part 4, "The local-only route".)
- Do not guess how to merge a pull request. The lesson gives no commands for it. Use the merge button, or read the `gh` manual.

**How to check**

- `git status` is clean and lists no `.env` or `.venv` files, even after you create empty ones to test.
- `git log --oneline` shows the merge, the bad commit and the commit that undoes it.
- No line starting `<<<<<<<`, `=======` or `>>>>>>>` is left in any tracked file. Search for them.
- Search your files for the text `sk-ant`. Nothing should match.

---

## Milestone 2: Package the server and the agent (0.8 h) — topic 13.3

Reuses Lab 5 (the ticket server) and Lab 6 (the agent). Fallbacks: `starter.md`, Parts B and C.

**Requirements**

1. `ticket_mcp/`: your Lab 5 ticket server, switched to Streamable HTTP. It must answer on port 8000 from other containers, and accept the Host name `mcp`.
2. `agent/`: a one-shot agent container with two modes chosen by the environment variable `AGENT_MODE`. `list` (the default) connects to the server and prints the tool names. It makes no model call and costs nothing. `model` runs the SDK agent against the server (PAID, a few calls). In `model` mode a missing `ANTHROPIC_API_KEY` must stop the program with a clear message that never prints the key.
3. A Dockerfile and a `.dockerignore` for each. Pinned versions in `requirements.txt`. No key anywhere in an image.
4. `compose.yaml` with services `mcp` and `agent`. `mcp` has a healthcheck, has no `ports:` entry, and is restarted if it stops. `agent` waits for `mcp` to be healthy and takes its settings from the environment.
5. Fix the known weakness: the "ticket not found" error must not contain `TICKETS_API_KEY`. Add a test that sets a fake key and proves the text is clean.
6. Break it on purpose, once, and fix it. Pick one: remove the Host allowlist (expect `421` in the server log), or bind the server to `127.0.0.1` (the agent cannot connect). Write the symptom you saw in `NOTES.md`.
7. `.env.example` with names only. A `.env` you create must be ignored by Git and Docker.

**Hints**

- Build the app with `mcp.streamable_http_app(transport_security=...)` and run it with `uvicorn`. Use `TransportSecuritySettings(allowed_hosts=[...])`. List the bare name and the `:*` form. (`../13.3-containerise-agent-services/lesson.md`, section 3.7 and Part 1.)
- Do not use a non-localhost `host=` to "fix" the 421. It switches the check off.
- The agent's `mcp_servers` entry is `{"type": "http", "url": ...}`. The URL comes from the environment and uses the service name, not `localhost`.
- Print the init message status. Check for `"failed"` and `"needs-auth"`. A failed connection does not raise. (Section 4, step 11.)
- Environment: `${VAR:-default}` and `${VAR:?message}` differ. Decide which fits the key, given that `list` mode needs no key. Write your reasoning in `NOTES.md`.
- Healthcheck for `mcp`: a command run inside the container. The lesson's check connects to port 8000 from inside. It does not prove the endpoint works.
- Tests need no `mcp` package: test the mock API on its own.

**How to check**

- `pytest` passes, including the key-leak test (it must fail first if you test the unfixed code).
- `docker compose up --build` (the lesson marks `--build` as not confirmed; check it in the Compose docs). The agent log shows the tool names of your server. No model call was made.
- `docker compose down` removes the containers.
- Search your Dockerfiles and `compose.yaml` for the key value: nothing. No `ENV` line holds a key.
- Your `NOTES.md` has the symptom of the failure you caused, and the one change that fixed it.

---

## Milestone 3: A pipeline that runs the tests (0.4 h) — topic 13.2

**Requirements**

1. `.github/workflows/tests.yml`: runs on pushes to `main` and on pull requests. One job named `test`. It checks out the code, sets up Python, installs `requirements.txt` and runs `pytest`.
2. The job has a timeout. No `continue-on-error` anywhere.
3. A test that reads the workflow files as text and fails if a guardrail is missing: every workflow has `timeout-minutes`; none has `continue-on-error`, `pull_request_target` or the text `sk-ant`. Write it as `tests/test_workflows.py`. It costs nothing and runs in the pipeline.
4. Local-only route: run the same commands the job runs and read `echo $?`. Do this first. It works with no GitHub.
5. NEEDS YOUR APPROVAL. On a private throwaway repository: push the workflow and see a run. Then push a branch with one deliberately failing test, open a pull request, and see the red check. Turn on "Require status checks to pass before merging" for `test` and see the block. Fix the test.

**Hints**

- Start from the sample in `../13.2-ci-pipeline-basics/lesson.md`, section 5. Use the action versions your own lesson shows. Check they are current.
- Nobody writes "if the tests fail, fail the build". `pytest` exits with 1.
- A skipped check counts as passing. Do not put an `if` on the gate job.
- The required check is named by the job. Do not rename the job afterwards without updating the rule.

**How to check**

- `pytest; echo $?` gives 0 on good code and 1 with a failing test.
- Remove `timeout-minutes` from a workflow on purpose. `tests/test_workflows.py` must fail. Restore it.
- (With GitHub) the failing branch shows a red check and a blocked merge. Without the required-check rule, the merge button still works. Observe both, and write both in `NOTES.md`.

---

## Milestone 4: Agent review job (0.5 h) — topic 13.4

PAID if you run it. The free parts: writing the workflow and its lint test.

**Requirements**

1. `.github/workflows/review.yml`: on pull requests (`opened`, `synchronize`, `ready_for_review`, `reopened`), one job named `review`, using `anthropics/claude-code-action@v1` with the code-review plugin, posting findings as comments.
2. Tight permissions at the workflow level. The key from a repository secret. A `concurrency` group that cancels stale runs. A job `timeout-minutes`. `--max-turns` and `--max-budget-usd` in `claude_args`. The inline-comment tool named in `--allowedTools`. The permission mode set explicitly, not left on auto.
3. Extend `tests/test_workflows.py` so it also checks `review.yml` for `--max-turns`, `--max-budget-usd`, `concurrency` and a `permissions:` block.
4. Do **not** make `review` a required check. Write one sentence in `NOTES.md` saying why.
5. Local dry run (PAID, small): pipe a diff into `claude -p` with `--max-turns` and `--max-budget-usd`. Prove two limits work: a prompt that asks for `git push` is denied, and `--max-turns 1` stops a run.
6. NEEDS YOUR APPROVAL and a Console spend limit first. Install the Claude GitHub App on the throwaway repository, create the secret `ANTHROPIC_API_KEY`, push the workflow, open a pull request. List what the review posted and what it missed.
7. Stretch: a second job `propose-tests` that returns proposed tests as data, with no write tools.

**Hints**

- Start from `../13.4-ci-code-review-and-tests/lesson.md`, section 5, Samples 1 and 3.
- `permissions:` is layer 1 (GitHub). `--allowedTools` and the permission mode are layer 2 (Claude Code). Name each in `NOTES.md`.
- `--max-budget-usd` is an estimate and can be passed. Set it well below what you would accept losing.
- Without `--comment`, nothing is posted. Without the `--allowedTools` entry, no inline comments appear.
- The review skips drafts, trivial pull requests and forks, and the job can still be green. Observe what yours does with a draft.
- Whether `dontAsk` works inside the action is not confirmed. If you use it and it is rejected, switch to `default` and write down what happened.

**How to check**

- `pytest` passes. It fails if you remove `--max-turns` from `review.yml`.
- Local dry run: the `git push` request is refused, and the `--max-turns 1` run stops early. Record the cost of each run from `total_cost_usd` in `RESULTS.md`.
- On GitHub: comments appear on the pull request, or the log says why not. A green check with no comments is not a review. Say which of the three reasons applied.

---

## Milestone 5: Eval gate (0.9 h) — topic 13.10 (the extension)

The free route uses `fake_harness.py` and no model. Paid route: your Lab 9 / 9.3 harness. Fallbacks: `starter.md`, Part D.

**Requirements**

1. Estimate the cost of one gate run with the arithmetic from 13.10, using your own token counts or the lesson's made-up ones. Write it in `NOTES.md`. Set `TOTAL_BUDGET_USD` (paid route) comfortably above it.
2. `baseline.json`: a known-good run. It stores the model ID, the task set version, the date and trials per task, and the passed count per task.
3. `gate.py` with two pure functions. `check(baseline, records, tolerance)` returns the problems found and the pass counts. It fails on an incomplete run and on a drop bigger than the tolerance. `check_model(baseline, meta)` fails when the results model differs from the baseline model. `main()` loads the files, prints a table, writes the table to the job summary when `GITHUB_STEP_SUMMARY` is set, and ends with `sys.exit(<message>)` on a problem.
4. `tests/test_gate.py` (spec in `starter.md`, Part D) passes.
5. Local proof, free: run the fake harness and the gate and read the exit code. Then plant the regression (`PLANT_REGRESSION=1`) and read it again. Then add one flaky trial (`FLAKE=1`) and show the gate tolerates it.
6. `.github/workflows/eval-gate.yml`: trigger on pull requests with a `paths` filter, plus a manual trigger. A `concurrency` group. Job `unit-tests` first. Job `eval` that `needs` it, runs the harness with a step timeout, uploads `results.json` before the gate step, then runs the gate. No `continue-on-error`. Job names unique across workflows.
7. Your lint test from Milestone 3 must pass on this file too.
8. NEEDS YOUR APPROVAL. With GitHub: push; prove no false block with the unchanged agent; plant a regression on a branch (edit the fake harness so `order-number` fails, or break your real agent); see the red check; with `eval` required, see the merge blocked; revert.
9. Paid route only: a separate Anthropic workspace and key for CI, with its own spend limit, set before the secret is created.

**Hints**

- A gate on exact equality fails at random. Use a tolerance and several trials. The lesson's starting value is 1. It is a team choice. Tune it by running the unchanged agent several times. (`../13.10-eval-gates-in-ci/lesson.md`, section 3.6.)
- Count records against the expected total. A run the budget cut short has not measured everything and must not pass.
- `sys.exit("message")` prints to stderr and gives exit code 1. A bare `sys.exit(0)` or `None` gives 0.
- Do not put `continue-on-error` on the gate step. A failing check blocks only when it is required.
- The upload step goes before the gate step, so the results are kept either way.
- Fork pull requests get no secrets. A paid eval cannot spend there. Do not use `pull_request_target`.
- Keep `baseline.json` a reviewed file. Do not change the agent and the baseline in the same pull request.

**How to check**

- `pytest` passes (`test_gate.py` has four cases from the lesson plus your model checks).
- `python fake_harness.py && python gate.py; echo $?` gives 0. With `PLANT_REGRESSION=1` it gives 1 and the message says passed trials fell. With `FLAKE=1` it gives 0.
- Change the model string in the fake harness. The gate must fail with a model message.
- (With GitHub) the planted regression turns `eval` red. Required, it blocks. After the revert it goes green.

---

## Milestone 6: Cloud identity and spending files (0.3 h) — topic 13.6

Files only. An AWS account is optional.

**Requirements**

1. `policy/trust-policy.json`: only the EC2 service may assume the role.
2. `policy/permissions-policy.json` for a made-up bucket `lab13-notes-bucket`. List the bucket. Get and put objects in it. Name the exact actions. No `*` in `Action`. Add an explicit deny of `s3:DeleteObject` on the objects.
3. `policy/budget.json` and `policy/notifications.json`: a monthly cost budget of 5 USD with an 80 percent actual alert and a forecasted alert, to the made-up address `example@example.com`.
4. `tests/test_policy.py` checks the files: the trust policy names a service principal and the action `sts:AssumeRole`; the permissions policy has no `Principal`; no `*` in any allow `Action`; the deny is present; the budget has the required fields (name, time unit, budget type, limit with amount and unit) and both notification types.
5. Write the table "what each permission allows" and the three predicted simulator answers (`allowed`, `implicitDeny`, `explicitDeny`) in `NOTES.md`, before any simulation.
6. Optional, with an account, NEEDS YOUR APPROVAL: use your administrative user (not root), create the role, simulate your three requests one resource per command, then delete the role and the budget.
7. Write in `NOTES.md` the name mapping you will need in Milestone 7: this lab's service identity on AWS (role) against Google Cloud (service account).

**Hints**

- Trust policy: who may assume. Permissions policy: what the role may do. Do not mix them. (`../13.6-cloud-basics/lesson.md`, section 3.4.)
- List goes on the bucket ARN. Object actions go on the ARN that ends in `/*`. The lesson says this is its own reading of the sample. Confirm it with the simulator if you have an account.
- An explicit deny overrides an allow. Without a matching allow the answer is implicit deny.
- Cloud budget alerts are warnings, not caps. Data refreshes up to three times a day.
- Never paste an access key anywhere. Use a role, not an IAM user.

**How to check**

- `pytest` passes. Add `"s3:*"` to an allow on purpose. The test must fail. Remove it.
- Your three predictions are written before you simulate. If you simulate, compare and explain any difference.

---

## Milestone 7: Release, two bad releases, rollback (0.6 h) — topics 13.7 and 13.3

Local route: Docker Compose with image tags. It simulates a hosted rollback. It does not equal one. Fallback files: `starter.md`, Part E.

**Requirements**

1. `triage_service/logic.py` with the pure functions named in the spec test (`starter.md`, Part E): `read_settings`, `check_health`, `tcp_reachable`, `usd_cost`, and the error `SettingsError`. The spec tests pass.
2. `triage_service/service.py`: a long-running stand-in for the agent. No model call. Each request records a trace, counts metrics (Milestone 8 uses them), and calls the `get_ticket` tool on your MCP server through `MCP_URL`. It serves `GET /health` on port 8080. `/health` returns 200 only when the settings are present and the MCP server accepts a connection, and 503 with the reasons otherwise. It never calls a model. It logs the version once at start, and logs only error classes, never error text.
3. A Dockerfile, pinned requirements, and `compose.yaml` additions: service `service` with an image tag from `${SERVICE_TAG:-v1}`, `SERVICE_VERSION` set from the same tag, `MCP_URL` set to the service name URL, a healthcheck, and `depends_on` with `service_healthy`.
4. Release v1 and show it healthy. Write the good version name before each release.
5. **Bad release 2 (fails at start):** a code change that makes the service read a differently named variable for the MCP address, while `compose.yaml` still sets the old name. Build it as `triage-service:v2`. It must fail its health check with a reason that names the missing setting.
6. **Bad release 3 (passes health, fails on use):** a code change that calls a tool name that does not exist. Build `triage-service:v3`. Health is green. Errors appear in the logs and the traces.
7. Roll back to v1 with one command. Show the service healthy again and the logs showing the good version.
8. Make main match: put the two bad changes on `main` as normal commits, and undo each with a commit that keeps history. (Mitigation first, code fix after.)
9. Stretch, hosted, PAID, NEEDS YOUR APPROVAL: the same release and rollback on Cloud Run with `--no-traffic`, a tag, a traffic split and `update-traffic`. Read the lesson's Part 2 and Part 4. Delete the services afterwards.

**Hints**

- A health check that returns 200 without testing anything proves nothing. Do not call the model in a health check: probes run every few seconds and calls cost money. (`../13.7-deploy-agent-service/lesson.md`, section 3.6 and Part 3.)
- Compose waits for "running", not "ready". `depends_on` needs `condition: service_healthy`. (`../13.3-containerise-agent-services/lesson.md`, section 3.9.)
- The health server can use Python's standard library. Those pieces are not in the topics' sources. Check them in the Python docs.
- The healthcheck command must exist in the image. A slim Python image may not have `curl`. Use Python in the command, or add a tool. Verify that a 503 really makes the container unhealthy. The lesson does not confirm how Compose judges a command's result.
- Rollback is a settings change, not a rebuild: start again with the earlier tag. `SERVICE_TAG=v1` before the command is one way. The `:-` default form is from 13.3.
- Image tags can move. Record the tag you rolled back to. A digest is the exact fingerprint. (13.7, section 3.2.)
- Rollback does not undo what a bad release already did, and it does not prove the service is healthy. Test after it.

**How to check**

- `pytest` passes including the spec tests.
- v1: healthy; the agent from Milestone 2 and the service both start.
- v2: not healthy. The reason names the missing variable. Nothing depends on it.
- v3: healthy, but `docker compose logs service` shows failures by error class, with no ticket text and no key.
- After the rollback: v1 version line in the logs, healthy.
- `git log --oneline` shows each bad change and its undo commit.

---

## Milestone 8: Alerts (0.6 h) — topic 13.8

Run the service on your host in stand-in mode, so Prometheus can read it with no account and no published ports. Stand-in mode skips the MCP call.

**Requirements**

1. Metrics in `service.py`, with the namespace `agent`: `requests_total`, `errors_total` with an `error_type` label (initialised for each type), `cost_usd_total` (fed from fake token counts and the Haiku price from the lesson), and a latency histogram with buckets that reach 120 seconds.
2. Two fault switches checked on each request, with no restart: a file named `FAULT_ERROR` makes every request fail, a file named `FAULT_SLOW` makes it take 8 seconds.
3. `monitoring/prometheus.yml`: scrape `localhost:8000`, 15 s scrape and evaluation intervals, one rule file.
4. `monitoring/agent_alerts.yml`: three rules. An error ratio above 0.1 for 1 minute. A p95 latency above 5 seconds for 1 minute. Spend above 2 USD in an hour. Every alert has a severity label and annotations: the value and the first thing to check.
5. Show the error alert firing: plant the fault, watch it go pending then firing, query `ALERTS`, remove the fault, watch it clear. Record how long each state took.
6. Try the 20-second fault. Predict first whether the alert fires. Then run it and explain the result.
7. Show the latency alert firing with `FAULT_SLOW`.
8. Write one paragraph: which values are lesson values, which you would use in production, and why.
9. Stretch: one alert that fires when there are no requests or no scrapes. The lesson has no expression for it. Find one in the Prometheus docs and test it.

**Hints**

- Run it with `STANDIN=1 python triage_service/service.py` from the lab folder, so the fault files are in the working folder.
- Copy series names from `http://localhost:8000/metrics`, not from your code. The `_total` suffix is added when published.
- The ratio of two rates, with `sum(rate(...))` on both sides, is the lesson's own construction. Test it in the query page before you trust the rule.
- Apply `rate()` first, then combine. Do not label metrics with user ID or prompt text.
- The `rate()` window keeps old failures in the answer after they stop. It stacks with `for`.
- A labelled counter with no calls shows no series. Call `.labels()` once for each value you expect.

**How to check**

- Every rule appears in the Prometheus alerts view. None is silent because of a typing error.
- You saw pending, firing and resolved for the error alert, with times in `RESULTS.md`.
- `ALERTS{alertname="AgentHighErrorRatio"}` shows `alertstate="firing"` with the value 1 while firing.
- Your 20-second prediction and the result match, or you explain the gap.
- The latency alert fires with `FAULT_SLOW` and clears after you remove it.
- The cost rule stays quiet in normal running. Show the arithmetic.

---

## Milestone 9: Planted failure: diagnose, runbook, evaluation task (0.6 h) — topic 13.9

The generator in `starter.md` (Part A) writes a trace file, a change record and an answer you must not open yet. It picks one of three failures at random.

**Requirements**

1. Run `python incident/make_incident.py`. Do **not** open `incident/out/private/`. Write the alert that fired and the time in `NOTES.md`.
2. Triage first. Write the mitigation you would apply. Say what evidence you would save first.
3. `incident/first_bad.py`: reads the trace file and prints, per trace, the earliest span that failed, then counts traces per release and the first bad span across failures.
4. Scope: which releases fail, and do old-release traces in the same window fail too?
5. Write at least two hypotheses and a test with mutually exclusive outcomes. Write what each result would mean before you run the test. Then run it.
6. Name the root cause, using the traces and `incident/out/release_notes.md`. State plainly what the traces alone could not tell you.
7. Say whether a rollback would have fixed it. Give the evidence.
8. `incident/runbook.md`: one entry in the lesson's shape, including "Last tested". Have someone else run it once, or write honestly that no one has.
9. `incident/postmortem.md`: blameless, short, with the workbook headings, and at least three action items, each with a type, a priority, one owner and a tracking line.
10. `incident/prod-inc-001.json` and `incident/grade_inc.py`: an evaluation task in the regression set with checkable pass criteria. Run the grader on `broken_answers.json` and on `fixed_answers.json`. It must fail on the first and pass on the second.
11. Only now, open `incident/out/private/answer.txt` and compare. Write what you got right and what you missed.

**Hints**

- Find the first bad span, not the last. (`../13.9-production-debugging/lesson.md`, section 3.6.)
- A release tag gives a correlation, not a cause. A spurious correlation is a named trap. The alert may have fired shortly after a release for another reason.
- A test that fits every hypothesis teaches nothing.
- Pass criteria describe the outcome, not the path. Use synthetic data only.
- The runbook entry shape: title, alert name, symptom, how to confirm in traces, first mitigation, root-cause checks, who to tell, how to verify recovery, links, last tested.
- Postmortem action types: prevent, mitigate, detect, repair, investigate. Priorities P0 to P2 are your team's own scale.

**How to check**

- `python incident/first_bad.py incident/out/traces.jsonl` prints a first bad span for every failing trace and a count per release.
- Your hypothesis test has a prediction written before the result.
- The grader gives 0 of 5 on the broken answers and 5 of 5 on the fixed answers.
- After you open the answer: your root cause and your rollback verdict match it. If not, write which step of the method led you astray.
- Run the generator a second time and diagnose a different failure with the same tools.

---

## Wrap-up: `RESULTS.md` (0.2 h)

One page:

1. The cost: each paid run's `total_cost_usd` and the lab total against the 5 dollar cap. Say which parts you skipped.
2. The timings from Milestone 8.
3. The planted regression: the gate output before and after.
4. The incident: your diagnosis, the answer, the verdict.
5. Three things you would change before putting this in front of real users.

Then grade yourself with `rubric.md`. Read `solution.md` last.
