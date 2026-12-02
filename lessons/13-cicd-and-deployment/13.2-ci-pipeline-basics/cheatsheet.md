# 13.2 Cheat sheet: CI pipeline basics

**What it is:** a GitHub Actions workflow that runs the tests on every change on a clean runner, and, with branch protection, blocks a failing change. Maturity: **Established** (action tags like `@v6`/`@v5` move, so check them). All code below is a learning prototype, **not run by the content team**.

## 1. Key terms

| Term | Meaning |
|---|---|
| CI / pipeline | Check every change automatically; the pipeline is the automated sequence. |
| Workflow | GitHub's pipeline: a YAML file in `.github/workflows/`. |
| Event / trigger | Repo activity (push, PR) that starts one run; listed under `on`. |
| Runner | Server that runs a job, one job at a time. Starts with none of your files. |
| Job | Set of steps on the same runner. Parallel by default. |
| Step | One unit in a job: `uses:` (an action) or `run:` (shell). |
| Action | Reusable piece of work written by someone else, e.g. checkout. |
| Exit code | Number a program returns. 0 = success, non-zero = failure. |
| Secret | Private value stored in repo settings, read as `${{ secrets.NAME }}`. |
| Status check | Pass / fail / skipped result a job reports on a commit or PR. |
| Required check | Check that branch protection says must pass before merge. |

## 2. How it works

1. Event happens (push, PR opened/reopened, new commits to a PR = `synchronize`).
2. GitHub compares the event and filters with `on`; match starts a run.
3. For a PR, the code tested is the merge of PR and base. A PR with a merge conflict is not tested.
4. Each job gets a runner (`runs-on`); jobs parallel unless `needs`.
5. Steps run in order; each `run` is a new process.
6. `${{ secrets.NAME }}` is filled in; unset secret = empty string.
7. Runner reads each exit code; non-zero fails the step (`bash -e`) and the job.
8. Job reports its status check.
9. Branch protection: required + failed = merge blocked; required + passed = allowed; required job skipped by `if:` = reports Success, allowed; job whose `needs` failed = "is skipped and may not block merging" (use `always()` with `needs`); workflow skipped by a paths/branches filter = no check reported = Pending, blocked.

```text
workflow file (.github/workflows/tests.yml)
└── on:    events
└── jobs:
    └── test:  one job -> one runner
        ├── uses: checkout / setup-python
        └── run: install, pytest   <- exit code decides pass/fail
```

## 3. Syntax and commands

Workflow (Sample 1):

```yaml
name: Tests

on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v6
      - name: Set up Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.12'
          cache: 'pip'
      - name: Install dependencies
        run: |
          python -m pip install --upgrade pip
          pip install -r requirements.txt
      - name: Test with pytest
        run: |
          pip install pytest pytest-cov
          pytest
```

Secret passed to a step (Sample 2, replaces the last step of Sample 1):

```yaml
      - name: Test with pytest
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
        run: |
          pip install pytest pytest-cov
          pytest
```

Local-only route (Sample 3) and secrets CLI:

```bash
python -m pip install --upgrade pip
pip install -r requirements.txt
pip install pytest pytest-cov
pytest
echo $?            # 0 pass, 1 fail
gh secret set SECRET_NAME
gh secret list
```

Block the merge: branch protection rule on `main`, enable "Require status checks to pass before merging", choose the check. Push and run the workflow once first so GitHub knows the check.

Triggers: `push` (filters `branches`, `tags`, `paths`, plus `-ignore`), `pull_request` (`branches` or `branches-ignore`, not both), `workflow_dispatch` (button only if file is on default branch), `schedule` (cron, UTC, default branch).

## 4. Decision rules

- Use `pull_request` plus `push` to `main` when you want the change tested before and after merge; not `schedule` or `workflow_dispatch` as the gate (late / manual).
- Use mocks when tests would call a model; not a real key (costs money, random results, no secrets on forks).
- Use `env:` / stdin for a secret when one is needed; not the command line, not printed, not in the YAML.
- Use `needs` when one job must finish first; not on a gate job that may be skipped.
- Use `if: ${{ always() }}` on artifact upload when you want reports even on failure.
- Use OIDC for cloud access when possible; not long-lived stored cloud credentials.
- Use `pull_request_target` only when not running PR code; not for a test pipeline.
- Pin actions by commit SHA in real projects; major tag is fine for a prototype.

## 5. Common mistakes

- Red check but merge works -> turn on required status checks and mark the check required.
- `continue-on-error: true` on test step/job -> remove it.
- No run appears -> file must be in `.github/workflows/`; check `on` and branch filter.
- Exit code 5 (no tests collected) -> run `pytest` from repo root; keep the failure, zero tests must not be green.
- Required job skipped -> by `if:` it reports Success (not blocked); with a failed `needs` it "is skipped and may not block merging". Fix: `always()` with `needs` for required checks that depend on other jobs; no conditions on the gate job.
- Renamed job after making it required -> update the required check (name-based is the content team's inference).
- Secret in the YAML -> use a repo secret, treat the old value as leaked.
- Misspelled/missing secret -> it is an empty string with no error; compare with `gh secret list`.
- Fork PR fails (needs secret) -> use mocks; do not switch to `pull_request_target`.
- `export` in one step empty in next -> each `run` is a new process; use `env:`.
- No check on PR with conflict -> resolve the conflict.
- No timeout -> set `timeout-minutes` (default 360).

## 6. Numbers and limits

- pytest exit codes: 0 passed, 1 failed, 2 interrupted, 3 internal error, 4 usage error, 5 no tests collected, 6 max warnings exceeded (pytest docs).
- `timeout-minutes` default 360 (workflow-syntax page).
- `schedule` shortest interval 5 minutes, UTC by default (events page).
- `strategy.fail-fast` default `true` (workflow-syntax page).
- Runner cost, private repos: Linux 2-core $0.006/min, macOS $0.062/min (runner pricing page); "about 10x" is the content team's own ratio. Public repos are free.
- Specify any `permissions` and all unspecified ones become `none`.
- Only one branch protection rule applies per branch; rulesets lift that.

## 6b. Deepening additions (added 2026-11, deepening)

**Required check stuck Pending.** Workflow skipped by `paths`, `branches` or commit message -> no check reported -> "Waiting for status to be reported", merge blocked. Job skipped by `if:` -> reports Success, not blocked. Fix (content team's design, untested): no filter on the required workflow; path logic inside a job. Use `always()` with `needs` for required checks that depend on other jobs.

**Passing data.**

```bash
echo "name=value" >> "$GITHUB_OUTPUT"   # read: steps.<id>.outputs.name (step needs id)
echo "NAME=value" >> "$GITHUB_ENV"      # later steps only, not the writer
echo "$HOME/.local/bin" >> "$GITHUB_PATH"
```

Job to job: `jobs.<id>.outputs` then `needs.<job>.outputs.<name>`. `GITHUB_STEP_SUMMARY`: Markdown, 1 MiB per step, 20 summaries shown per job. `GITHUB_*` / `RUNNER_*` cannot be overwritten.

**Expressions.** Contexts: `github env vars job jobs steps runner secrets strategy matrix needs inputs`. `success()` is the implicit default; `failure()`, `cancelled()`, `always()` (runs even when cancelled). `outcome` = before `continue-on-error`; `conclusion` = after (values `success`, `failure`, `cancelled`, `skipped`). `needs.<job_id>.result` = a dependency's result, same four values (contexts page). `contains`/`startsWith` case-insensitive; `hashFiles` empty if no match.

**Untrusted input.** Put `${{ ... }}` of event text in `env:` and use `"$VAR"` in `run:`. Avoid `pull_request_target` with PR code.

**Environments.** Reviewers (up to 6, one approves), wait timer, branch/tag limits; environment secrets only after rules pass; Free plan: public repos only (rules ignored if repo goes private). Pro/Team can configure private repos, but "Some features for environments have no or limited availability for private repositories": check each feature's note before paying. Job key: `environment: staging_environment`, or `environment:` with `name:` and `url:` (workflow-syntax page). A missing or misspelled environment name creates a new environment with that name ("Running a workflow that references an environment that does not exist will create an environment with the referenced name", managing-environments page). That new environment has no protection rules, so a typo means the job runs with no reviewer.

**Reuse.** Reusable workflow: in `.github/workflows` (no subfolders), `on: workflow_call`, input types boolean/number/string, `secrets: inherit` (same org/enterprise), missing secret = empty string, max 10 nesting levels. Composite action: `runs: using: "composite"` (docs example has `shell: bash`). `actions/cache@v4`: `path`, `key`, `restore-keys`, output `cache-hit`; 7 days unused removed; 10 GB default; current or default branch only.

**Merge queue.** Add `merge_group:` next to `pull_request:` (type `checks_requested`) or the required check is never reported. Plan availability not verified.

**Token.** Events made by `GITHUB_TOKEN` start no new run, except `workflow_dispatch` and `repository_dispatch` (always create runs) and `pull_request` `opened`/`synchronize`/`reopened`: those runs are created but wait for approval (merge-box banner; a user with write access selects "Approve workflows to run"). `labeled`, `edited`, `closed` create no run. For runs that need no approval, use a GitHub App installation access token or a PAT.

**Supply chain.** SHA-pin actions; Dependabot `package-ecosystem: "github-actions"`, `directory: "/"`, `schedule.interval`; settings can allow or block actions by pattern (`!` blocks, max 1000) and require full-SHA pins. Self-hosted runners: almost never for public repos.

**Rulesets.** Several can apply at once, most restrictive wins, bypass list, Active/Disabled; Team/Enterprise plans (Free cannot try them). Worked shape: target `main`, the rule that requires status checks with `test` listed (rule name unverified), empty bypass list, enforcement Active. Failure mode: Disabled enforces nothing.

**Merge group example.** `merge_group:` with `types: [checks_requested]` and `branches: [main]` (events page).

**Self-hosted `runs-on`.** `runs-on: [self-hosted, linux]` or `[self-hosted, linux, x64, gpu]` (workflow-syntax page).

**OIDC (AWS).** `permissions: id-token: write` + `contents: read`; `aws-actions/configure-aws-credentials` with `role-to-assume`; trust policy on `aud` = `sts.amazonaws.com` and `sub`. Repos created after July 15, 2026 use a new immutable `sub` default.

**`act`.** `act -l pull_request`, `act pull_request`, `act -j 'test'`, `act -s MY_SECRET`, `act --secret-file my.secrets`. Needs Docker; limitations not read.

**GitLab.** `.gitlab-ci.yml`; stages in sequence, jobs in a stage in parallel; a failed job usually stops later stages. CircleCI not verified.

## 7. Interview one-liners

- **A test fails in a PR; how does that stop the merge?** pytest exits 1, runner fails the step and job, check goes red; the "Require status checks to pass before merging" rule with that check required blocks the merge.
- **Which triggers and why?** `pull_request` tests the proposed change, `push` to `main` tests after merge; dispatch is manual, schedule is late; avoid `pull_request_target`.
- **How do you handle an API key?** Best: tests need none (mocks). Otherwise a repo secret via `env:`, never in the file, never printed; not passed to forks or Dependabot.
- **Green pipeline, bug on `main`?** Weak tests, `continue-on-error`, a skipped required job, check not required, admin bypass, or a stale required-check name.
- **Keep it safe and cheap?** `timeout-minutes`, `cache: 'pip'`, `concurrency` with cancel-in-progress, minimal `permissions`, SHA pins, Linux runners, no paid model calls in tests.

## 8. Links

- Understanding GitHub Actions (Essential): https://docs.github.com/en/actions/get-started/understand-github-actions
- About protected branches (Essential): https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
- Troubleshooting required status checks (Essential): https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks
- Workflow commands (Essential): https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands
- Secure use reference (Essential): https://docs.github.com/en/actions/reference/security/secure-use
- Using secrets in GitHub Actions (Essential): https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions
