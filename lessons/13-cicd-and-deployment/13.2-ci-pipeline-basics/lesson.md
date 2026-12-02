# 13.2 CI pipeline basics: triggers, jobs, steps, pipeline secrets, failing a build

**Outcome:** you can build a pipeline that runs the tests on every change and blocks a failing one.

**Maturity:** **Established.** A pipeline with a trigger, jobs, steps, secrets and a required status check is a long-standing practice, and GitHub Actions is a stable, documented product. The version tags of the actions used here (`@v6`, `@v5`) move over time, so check them before you rely on them. Running a model-based review inside a pipeline is Emerging, but that is topic 13.4, not this one. (Maturity as stated in this topic's `resources.md`.)

**Tool used:** GitHub Actions. The curriculum does not name a CI tool. GitHub Actions is the content team's choice. If your 13.1 repository is not on GitHub, use the local-only route in section 5.

**Cost note:** standard GitHub-hosted runners are free for public repositories. Private repositories get an included amount of compute per month, and are billed beyond it; a standard 2-core Linux runner costs $0.006 per minute and a macOS runner costs $0.062 per minute. (Rates from [runner pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing); "about 10 times" is the content team's own ratio from those two rates, not a figure the page states.) Included amounts: [billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions).  The tests in this topic do not call a model, so there is no model cost.

**Approval note — this topic leaves your workspace.** Three actions in this topic send something outside your machine: pushing the workflow file to GitHub, creating a repository secret, and turning on branch protection. **You approve each one before it is done.** Nothing is pushed, posted or changed on GitHub without your explicit yes. If you prefer not to push at all, section 5 has a local-only route.

---

## 1. Why this matters

**In the job description**

- **R4** — the CI/CD and deployment line of `curriculum/JD.md`. Every later topic in module 13 that puts an agent in a pipeline (13.4, 13.5) builds on the pipeline you write here.

**In real systems**

In 13.1 you opened a pull request and a person decided whether to merge it. A person can forget to run the tests. A pipeline does not forget. It runs the same commands on every change, on a clean machine, and reports pass or fail.

A **status check** is the pass or fail result a pipeline job reports on a change. A **required** check is one that branch protection says must pass before merging (section 3.9). When a check is set as required and it fails, the merge is blocked, even for people with push access. ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)) Content team's inference, not stated by that page: a check that is not required only shows red and does not block. The page's "Disabled" row ("no merge restrictions") is the nearest support. This lesson teaches both halves: making the check, and making it block.

---

## 2. Prerequisites

You need one earlier topic.

- **13.1** (repository work). You must be able to create a repository, work on a branch, push it and open a pull request. This lesson uses the words commit, branch, push, pull request, base branch and merge without re-teaching them. The 13.1 lesson was not available when this lesson was written, so the content team has not confirmed which host it uses or which words it teaches. Check that you are comfortable with these words before you start.

Content team's assumption: because 13.1 builds on **1.1**, you can also write and run one passing automated test with `pytest` and install dependencies with `pip`.

One idea from outside that chain is used here: an **environment variable** is a named value that the operating system hands to a program when it starts. Topic 1.6 teaches it in full. This lesson explains the small part it needs.

---

## 3. Concept in plain English

We take one idea at a time. The definitions come from the GitHub documentation, because GitHub Actions is the tool used.

### 3.1 CI and the pipeline

**Continuous integration (CI)** means checking every change automatically as soon as it is proposed. A **pipeline** is the automated sequence that does the checking. In this topic the check is "run the tests".

### 3.2 Workflow

GitHub's name for a pipeline is a **workflow**: "a configurable automated process that will run one or more jobs". You define it in a YAML file that is checked into the repository. ([understand](https://docs.github.com/en/actions/get-started/understand-github-actions))

**YAML** is a plain-text format for settings. Section 5 explains the few YAML rules you need, using the example file.

Workflow files live in the `.github/workflows` directory of the repository. A repository can hold several. ([understand](https://docs.github.com/en/actions/get-started/understand-github-actions))

### 3.3 Event and trigger

An **event** is a specific activity in a repository, such as pushing a commit or opening a pull request. An event **triggers** a workflow: it causes one run of it. Workflows can also run on a schedule, through the REST API, or by hand. ([understand](https://docs.github.com/en/actions/get-started/understand-github-actions))

The `on` key in the workflow file lists the events that trigger it. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

The four triggers you should know:

| Trigger | When it runs | Detail |
|---|---|---|
| `push` | On pushes of commits or tags, including to non-default branches. | Can be filtered with `branches`, `branches-ignore`, `tags`, `tags-ignore`, `paths`, `paths-ignore`. |
| `pull_request` | By default when a pull request is `opened`, `reopened`, or `synchronize` happens (new commits are pushed to the pull request's branch). | Can be filtered with `branches` or `branches-ignore`, but not both. |
| `workflow_dispatch` | When a person clicks a manual "Run workflow" button. | The button appears only if the workflow file exists on the default branch. |
| `schedule` | At set times. | Uses cron syntax (a short text pattern that says which minutes, hours and days to run). Runs in UTC by default (a time zone can be set with `timezone`), runs on the default branch, shortest interval 5 minutes. |

Sources: [events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows), [syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax).

### 3.4 Runner

A **runner** is "a server that runs your workflows when they're triggered". Each runner runs one job at a time. GitHub provides Ubuntu, Windows and macOS runners. ([understand](https://docs.github.com/en/actions/get-started/understand-github-actions))

Content team's explanation, not a quoted fact from the docs: think of it as a machine that starts with none of your files on it. Your workflow must fetch the code and install what the tests need. That is why the example in section 5 begins with a checkout step and an install step.

### 3.5 Job

A **job** is "a set of steps in a workflow that is executed on the same runner". By default, jobs run in parallel unless you configure dependencies between them. ([understand](https://docs.github.com/en/actions/get-started/understand-github-actions))

### 3.6 Step and action

A **step** is one unit inside a job. It either runs a shell script or runs an action. Steps run in order and share the job's runner. ([understand](https://docs.github.com/en/actions/get-started/understand-github-actions))

An **action** is a pre-defined, reusable set of jobs or code. (Content team's example, not from the page: an action that fetches the repository's code.) ([understand](https://docs.github.com/en/actions/get-started/understand-github-actions))

So a step has one of two forms. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

- `uses:` selects an action, written as `{owner}/{repo}@{ref}`. The part after `@` is the version.
- `run:` runs command-line programs through the operating system's shell.

Each `run` starts a new process. A change you make to an environment variable in one step does not carry over to the next step. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

### 3.7 Exit code: how a build fails

Every command-line program ends by returning a number to the shell, called its **exit code**. Zero means success. Anything else means failure.

The pipeline reads that number. The docs say: "The runner will report the status of the step as fail/succeed based on this exit code." On Linux the default shell is `bash -e {0}`. (Bash is the command shell; `-e`, also written `set -e`, means "stop at the first command that fails".) The docs also say "By default, fail-fast behavior is enforced using `set -e`." In practice: a command that exits with a non-zero code fails its step, and a failed step fails the job. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

`pytest` follows the same rule. Its exit codes are: ([pytest exit codes](https://docs.pytest.org/en/stable/reference/exit-codes.html))

| Code | Meaning |
|---|---|
| 0 | All tests passed. |
| 1 | Some tests failed. |
| 2 | The run was interrupted by the user. |
| 3 | Internal error, or a plugin raised while importing. |
| 4 | Command-line usage error (including a `conftest.py` that fails to import). |
| 5 | No tests were collected. |
| 6 | Maximum number of warnings exceeded. |

This is the whole mechanism of "failing a build". Nobody writes "if the tests fail, fail the build". `pytest` exits with 1, the step fails, the job fails, the check turns red.

### 3.8 Pipeline secret

A **secret** is a value that must stay private, such as an API key. You must not write it in the workflow file, because that file is in the repository for everyone with access to read.

A **repository secret** is a value stored in the repository's settings on GitHub, outside the code. A workflow refers to it by name as `${{ secrets.SECRET_NAME }}` and passes it to a step with `with:` or `env:`. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions))

A secret that has not been set evaluates to an empty string. No error is raised at that point. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions))

### 3.9 Status check and branch protection

Each job reports a **status check** on the commit or pull request: passed, failed or skipped.

**Branch protection** is a set of rules on a branch. The rule you need is "Require status checks to pass before merging". With it on, a required check must be successful, skipped or neutral. A failed check blocks the merge, even for people with push access. ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))

Content team's inference, not stated by the protected-branches page: without that rule, a red check is only information and the merge button still works. The nearest support is the page's "Disabled" row ("no merge restrictions"). You will confirm it in the lab.

### 3.10 Passing data between steps and jobs (added 2026-11, deepening)

Remember from 3.6: each `run` step is a new process, so shell variables vanish between steps. GitHub gives you special files to carry data forward. You append a line to the file with `>>`. ([workflow commands](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands))

| File | What you write | Who sees it |
|---|---|---|
| `$GITHUB_OUTPUT` | `echo "{name}={value}" >> "$GITHUB_OUTPUT"` | Later steps, as `steps.<id>.outputs.<name>`. The writing step needs an `id`. |
| `$GITHUB_ENV` | `echo "{environment_variable_name}={value}" >> "$GITHUB_ENV"` | All later steps in the job. **Not** the step that wrote it. |
| `$GITHUB_PATH` | `echo "$HOME/.local/bin" >> "$GITHUB_PATH"` | Adds a directory to the path for later steps, not the running action. |
| `$GITHUB_STEP_SUMMARY` | GitHub-flavoured Markdown | Shown as the job summary. Limit 1 MiB per step; at most 20 step summaries are displayed per job. |

Rules and failure modes from the same page:

- `GITHUB_*` and `RUNNER_*` default variables cannot be overwritten through `GITHUB_ENV`. It also cannot set `NODE_OPTIONS`.
- A multiline value uses a delimiter: `{name}<<{delimiter}`, then the value, then the delimiter on its own line. If the delimiter appears alone on a line inside the value, the value is cut short. For arbitrary content, write it to a file instead.
- The page documents only the `GITHUB_OUTPUT` file for outputs. It does not mention the older `set-output` command, so this lesson does not teach it.

**Job outputs.** A step output stays inside its job. To hand it to another job, declare `jobs.<job_id>.outputs` (values such as `${{ steps.step1.outputs.test }}`). A job with `needs: job1` then reads `needs.job1.outputs.output1`. The page states no size limit and says nothing about secrets in outputs, so do not pass secrets this way. ([pass job outputs](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/pass-job-outputs))

### 3.11 Expressions, contexts and status functions (added 2026-11, deepening)

An **expression** is the `${{ ... }}` syntax. It reads from a **context**, which is a named bundle of data. The contexts are: ([contexts](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts))

- `github`: run and event details. `env`: env vars set at workflow, job or step level.
- `vars`: configuration variables (repository, organization or environment level).
- `job`: the running job. `jobs`: outputs of jobs in a reusable workflow (reusable workflows only).
- `steps`: results and outputs of steps that have an `id`. `needs`: outputs of the jobs this job depends on.
- `runner`: the runner. `secrets`: secrets available to the run.
- `strategy` and `matrix`: matrix information. `inputs`: inputs of a reusable or manually triggered workflow.

Useful values: `github.workflow` is the workflow name (the full file path if there is no `name`). `github.ref` is the full ref: `refs/heads/...` for branches, `refs/tags/...` for tags, `refs/pull/<pr_number>/merge` for unmerged pull request events. `github.event_name` is the name of the triggering event, such as `push`. ([contexts](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts))

**Status functions** decide whether a step or job runs after something failed. ([expressions](https://docs.github.com/en/actions/reference/workflows-and-actions/expressions))

- `success()` is true when all previous steps succeeded. "A default status check of `success()` is applied unless you include one of these functions." So a step with no `if` is skipped after a failure.
- `failure()` is true when any previous step of a job fails (for dependent jobs, also when an ancestor job fails).
- `cancelled()` is true if the workflow was cancelled.
- `always()` runs the step and returns true "even when canceled". The page warns against it for critical setup such as getting the sources.

**Other helpers.** `contains` and `startsWith` are case-insensitive. `format` uses `{N}` placeholders (double braces to escape). `hashFiles(path)` returns one hash for the matching files, an empty string if none match, and reads only inside `GITHUB_WORKSPACE`. ([expressions](https://docs.github.com/en/actions/reference/workflows-and-actions/expressions))

**`outcome` versus `conclusion`.** `steps.<step_id>.outcome` is the result of a completed step before `continue-on-error` is applied. `steps.<step_id>.conclusion` is the result after it is applied. Both take the values `success`, `failure`, `cancelled` or `skipped`. The page says: "When a `continue-on-error` step fails, the `outcome` is `failure`, but the final `conclusion` is `success`." ([contexts](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts)) The same page lists `needs.<job_id>.result`, the result of a job this job depends on, with the same four possible values.

### 3.12 Untrusted input and script injection (added 2026-11, deepening)

Some values in an event, such as a pull request title, are typed by other people. If you put such an expression straight into a `run:` script, the value takes part in building the script. The security guide's preferred fix is to put the expression into an intermediate environment variable and read it as `"$TITLE"` in the script, so the value does not take part in script generation. ([secure use](https://docs.github.com/en/actions/reference/security/secure-use))

```yaml
      - env:
          TITLE: ${{ github.event.pull_request.title }}
        run: echo "$TITLE"
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. The guide's example uses an `env:` entry named `TITLE`; the exact context path `github.event.pull_request.title` is the content team's choice and was not checked on the page. Pair this idea with `pull_request_target` (section 7): both are about letting untrusted text or code near privileged steps.

### 3.13 Environments (added 2026-11, deepening)

An **environment** is a named target (for example "prod") with its own protection rules and secrets. A job that references an environment must follow its protection rules before it runs. ([environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments))

- **Required reviewers:** up to 6 people or teams; only one needs to approve; there is an optional "Prevent self-review".
- **Wait timer:** a delay in minutes (the page states no maximum).
- **Deployment branches and tags:** can be limited, with name patterns added separately for branches and tags.
- **Environment secrets** are available only to jobs that use the environment, and only after the rules (such as required reviewers) pass. **Environment variables** are read through the `vars` context.
- **Plans:** GitHub Free can configure environments only for public repositories. If a repository goes from public to private, its protection rules and environment secrets are ignored. GitHub Pro and Team can configure them for private repositories ("Organizations with GitHub Team and users with GitHub Pro can configure environments for private repositories"). **Caveat from the same page:** "Some features for environments have no or limited availability for private repositories." So a paid plan does not promise every feature on a private repository. Check each feature's own availability note.

**The job key.** "Use `jobs.<job_id>.environment` to define the environment that the job references." It has two forms, both shown on the workflow-syntax page. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

```yaml
    environment: staging_environment
```

```yaml
    environment:
      name: production_environment
      url: https://github.com
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Each form sits under a job ID. The first gives the environment name only. The second gives a `name` and a `url`.

**A name that does not exist (sourced 2026-12).** The managing-environments page says: "Running a workflow that references an environment that does not exist will create an environment with the referenced name." It also says: "Anyone that can edit workflows in the repository can create environments via a workflow file, but only repository admins can configure the environment." ([environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments))

Failure mode (the content team's reading of those sentences, not a page sentence): a typo such as `prd` for `prod` does not fail. It makes a new, unprotected environment. That environment has no reviewer rule and no secrets of its own, so the job runs with no approval. The stray environment stays until an admin deletes it by hand. Check the spelling, and look at the repository's Environments list after any change to an `environment:` name.

### 3.14 Reusable workflows, composite actions and caches (added 2026-11, deepening)

**Reusable workflow.** A workflow another workflow can call. The file must sit directly in `.github/workflows` (subdirectories are not supported), and its `on` must include `workflow_call`. Inputs (types: boolean, number or string) and secrets are declared under `on.workflow_call`. The caller uses `uses: {owner}/{repo}/.github/workflows/{filename}@{ref}`, or `./.github/workflows/{filename}` for the same repository (contexts and expressions are not allowed in that `uses` value). The caller passes inputs with `with` and secrets with `secrets`. ([reuse workflows](https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows))

- `secrets: inherit` passes the caller's secrets implicitly (same organization or enterprise). Secrets go only to the directly called workflow.
- A missing secret resolves to an empty string with no error, unless the secret is declared `required: true`.
- Outputs flow step output, then job output, then `on.workflow_call.outputs`; the caller reads `needs.<job>.outputs.<name>`.
- Nesting is limited to ten levels, with no loops.

**Composite action.** Your own action made of steps. Its `action.yml` has `runs: using: "composite"` and `steps`. The page's example gives every `run` step a `shell: bash`. The page excerpt did not say `shell` is mandatory. `github.action_path` locates files shipped with the action. ([composite action](https://docs.github.com/en/actions/tutorials/create-actions/create-a-composite-action))

**Cache.** `actions/cache@v4` takes `path`, `key` and `restore-keys`. Its output `cache-hit` is "A boolean value to indicate an exact match was found for the key." Runs can restore caches from the current branch or the default branch, not from child or sibling branches. Entries not accessed for over 7 days are removed. The default limit is 10 GB per repository (admins can change it). ([dependency caching](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching))

### 3.15 Merge queue and `merge_group` (added 2026-11, deepening)

A **merge queue** "helps increase velocity by automating pull request merges into a busy branch." Queued pull requests are merged by merge, rebase or squash. To run Actions for queued pull requests you "must use the `merge_group` event". Without it "status checks will not be triggered when you add a pull request to a merge queue" and "The merge will fail as the required status check will not be reported." The queue dispatches a `merge_group` event of type `checks_requested` when it creates a temporary branch. ([merge queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue)) `merge_group` has the one activity type `checks_requested`; `branches` and `branches-ignore` filters limit which merge groups trigger it. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

The events page recommends listing the type: "specifying the activity type will keep your workflow specific if more activity types are added in the future." Its example:

```yaml
on:
  pull_request:
    branches: [main]
  merge_group:
    types: [checks_requested]
    branches: [main]
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. `types: [checks_requested]` pins the one known type. `branches: [main]` limits both events to merges into `main`.

Could not verify: which GitHub plans include merge queue. Treat it as read-only knowledge unless your repository offers it.

### 3.16 Events made by `GITHUB_TOKEN` (added 2026-11, deepening; corrected 2026-12)

`GITHUB_TOKEN` is the automatic token each run gets (section 6). The page's rule: "events triggered by the `GITHUB_TOKEN` will not create a new workflow run, with the following exceptions." Its stated purpose is to prevent recursive runs while still allowing CI on automation-created pull requests. ([GITHUB_TOKEN](https://docs.github.com/en/actions/concepts/security/github_token))

There are two exceptions.

1. `workflow_dispatch` and `repository_dispatch` "always create workflow runs".
2. **`pull_request`.** When a pull request is created or updated through `GITHUB_TOKEN`, events of type `opened`, `synchronize` or `reopened` DO create runs, but "in an approval-required state". The pull request shows a banner in the merge box, and "a user with write access to the repository can start the runs by selecting Approve workflows to run." Other `pull_request` activity types (such as `labeled`, `edited` or `closed`) create no run at all. ([GITHUB_TOKEN](https://docs.github.com/en/actions/concepts/security/github_token); the [events page](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) repeats the `pull_request` exception.)

What you see on an automation-created pull request: not "no check", but runs waiting for approval. If the tests are a required check (section 3.9), the check does not pass until someone approves. To get runs that need no approval, the page says to use a GitHub App installation access token or a personal access token instead of `GITHUB_TOKEN`.

Two terms, in the content team's plain words (not quotes from the docs). A **personal access token (PAT)** is a token tied to your own account, so actions made with it count as yours. A **GitHub App installation access token** is a token issued to a GitHub App (a bot-like integration you install on a repository), so actions made with it count as the app's.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[You push a commit or open a pull request] --> B{Does the event match 'on'?}
    B -- no --> Z[Nothing runs]
    B -- yes --> C[GitHub starts a workflow run]
    C --> D[Job 'test' is given a fresh runner: ubuntu-latest]
    D --> S1[Step 1: checkout - fetch the code]
    S1 --> S2[Step 2: set up Python]
    S2 --> S3[Step 3: install dependencies]
    S3 --> S4[Step 4: run pytest]
    S4 --> E{pytest exit code}
    E -- 0 --> P[Step, job and check: passed]
    E -- not 0 --> F[Step, job and check: failed]
    P --> G{Branch protection requires this check?}
    F --> G
    G -- "no" --> M1[Merge allowed either way]
    G -- "yes, check passed" --> M2[Merge allowed]
    G -- "yes, check failed" --> M3[Merge blocked]
```

### The nesting

```text
workflow file  (.github/workflows/tests.yml)
└── on:    the events that trigger a run
└── jobs:
    └── test:             one job  → one runner
        ├── step 1        uses: an action
        ├── step 2        uses: an action
        ├── step 3        run: shell commands
        └── step 4        run: shell commands  ← exit code decides pass or fail
```

### Step by step

1. **An event happens.** You push a commit, or open a pull request, or push new commits to an open pull request's branch (`synchronize`). ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))
2. **GitHub compares the event with `on`.** If the event and its filters match, a workflow run starts. For example `on.push.branches` limits push runs to matching branches. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
3. **For a pull request, GitHub tests the merged result.** For the `pull_request` event, the commit under test (`GITHUB_SHA`, a variable holding the ID of the commit being tested) is the last merge commit on the pull request's merge branch, and `GITHUB_REF` is `refs/pull/PULL_REQUEST_NUMBER/merge`. If the pull request has a merge conflict, workflows do not run until the conflict is resolved. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))
4. **Each job gets a runner.** `runs-on` picks the machine type. Jobs run in parallel unless one lists another under `needs`. ([understand](https://docs.github.com/en/actions/get-started/understand-github-actions), [syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
5. **Steps run in order on that runner.** A `uses` step runs an action. A `run` step runs shell commands in a new process. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
6. **Secrets are filled in.** Where a step refers to `${{ secrets.NAME }}`, the stored value is passed to that step. An unset secret becomes an empty string. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions))
7. **The runner reads each command's exit code.** A non-zero code fails the step. Under the default `set -e` behaviour, the script stops there, and the job fails. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
8. **The job reports its status check.** It shows on the commit and on the pull request.
9. **Branch protection decides the merge.** If the check is required and it failed, the merge is blocked. If it is required and it passed, the merge is allowed. A required job skipped by an `if:` condition reports Success and does not block. A job whose `needs` dependency failed "is skipped and may not block merging" (the page's words; it does not say "reports Success" for this case). For required checks that depend on other jobs, "Use `always()` with `needs`". A whole workflow skipped by a paths/branches/commit-message filter reports nothing, stays Pending and blocks (see the next subsection and mistake 14). ([troubleshooting required checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks), [protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))

### Why a required check can sit at "Pending" forever (added 2026-11, deepening)

Two different kinds of "skipped" behave differently. ([troubleshooting required checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks))

```mermaid
flowchart TD
    E[Pull request event] --> W{Does the workflow's on-filter match? branches, paths, commit message}
    W -- no --> N[Workflow never starts: no check is reported]
    N --> P[Required check stays Pending: 'Waiting for status to be reported' - merge blocked]
    W -- yes --> J{Does the job's if: condition pass?}
    J -- no --> S[Job skipped: reports Success - merge not blocked]
    J -- yes --> R[Job runs: pass or fail]
```

1. If a workflow is skipped by path filtering, branch filtering or a commit message, its checks stay "Pending" and block merging. The pull request shows "Waiting for status to be reported."
2. A job skipped by an `if:` condition reports "Success" and does not block, even when required.
3. GitHub's advice: avoid requiring workflows that can be skipped. Do not use path or branch filtering to skip a workflow that is required before merging. For a commit-message skip, push a new commit without the skip instruction.
4. "Use `always()` with `needs` for required checks that depend on other jobs." If a check and a commit status share a name, both must pass when that name is required.
5. In the status-check reference, "pending" is used for check runs queued behind a group-based concurrency limit, and "expected" means waiting for a status. (Seen only in a search-result summary; that page was not opened.)

Content team's design, not a documented recipe: leave the workflow with no `paths` filter so it always starts, and put the path logic inside a job as an `if:` or a step. Then the required job reports Success when skipped. Sample 4 shows the shape.

---

## 5. Small working example

Three small samples: the workflow, a secret added to it, and the local-only route.

### Sample 1 — a workflow that runs the tests (learning prototype)

Save this as `.github/workflows/tests.yml` in your repository.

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

Not run by the content team — you will run and verify it in the lab.

Adapted from the official "Building and testing Python" guide (the brief's reference code A, itself assembled from the guide's pytest and pip-caching samples). What we changed: the workflow name (`Python package` became `Tests`); the trigger (`on: [push]` became a `push` limited to `main` plus `pull_request`); the job name (`build` became `test`); and we added `timeout-minutes: 10`. The line `pip install pytest pytest-cov` is kept from the official sample. Nothing in this lesson uses `pytest-cov`, so you may drop it. The lab drops it: there, `pytest` comes from `requirements.txt` and the test step only runs `pytest`. Source: [Python guide](https://docs.github.com/en/actions/tutorials/build-and-test-code/python), with the key names from [syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax).

**How to read the YAML.** This is the content team's reading of the sample above. The brief contains no YAML reference page, so check anything beyond these four points yourself.

- `key: value` is one setting.
- Indentation shows what belongs to what. `test:` is indented under `jobs:`, so it is one of the jobs.
- A line that starts with `- ` is one item in a list. Each `- ` under `steps:` starts a new step.
- `run: |` means "the indented lines below are the commands".

**What each important part does**

- `name: Tests` is the display name of the workflow. If you leave it out, GitHub shows the file path instead. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
- `on:` lists the triggers. `push` with `branches: [main]` runs the workflow when commits land on `main`. `pull_request` with no `types` runs it when a pull request is opened, reopened, or gets new commits. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax), [events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)) Together they cover "every change": the proposed change is tested in the pull request, and `main` is tested again after the merge.
- `jobs:` holds the jobs. `test:` is the job ID we chose. This name matters later, because it is the name of the status check (see mistake 6).
- `runs-on: ubuntu-latest` picks a GitHub-provided Ubuntu runner. The docs note that `-latest` images "might not be the most recent version of the operating system". ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
- `timeout-minutes: 10` cancels the job if it runs longer than 10 minutes. The default is 360 minutes, which is a long time to pay for a stuck test. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)) The value 10 is our choice.
- `uses: actions/checkout@v6` is the checkout action from the official guide. It puts your repository's code on the runner. `@v6` pins the major version. ([Python guide](https://docs.github.com/en/actions/tutorials/build-and-test-code/python))
- `uses: actions/setup-python@v5` installs Python. `with:` passes inputs to the action: the Python version, and `cache: 'pip'` to reuse downloaded packages between runs. ([Python guide](https://docs.github.com/en/actions/tutorials/build-and-test-code/python))
- The `Install dependencies` step runs two shell commands that install what your project lists in `requirements.txt`. ([Python guide](https://docs.github.com/en/actions/tutorials/build-and-test-code/python))
- The `Test with pytest` step is the gate. It has no `if`, no "on failure" logic. `pytest` exits with 0 or non-zero, and the runner turns that into pass or fail. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax), [pytest exit codes](https://docs.pytest.org/en/stable/reference/exit-codes.html))

**What this prototype does not do**

- It pins actions by major tag, not by commit SHA. The docs say a commit SHA is "the safest for stability and security". ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
- It does not set `permissions` or `concurrency` (section 6).
- It does not block anything yet. Blocking needs the branch protection rule described below.

### Sample 2 — passing a secret to the test step (learning prototype)

Your tests should not need a secret (section 6 explains why). If one does, this is the shape. It replaces the last step of Sample 1.

```yaml
      - name: Test with pytest
        env:
          ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
        run: |
          pip install pytest pytest-cov
          pytest
```

Not run by the content team — you will run and verify it in the lab.

Based on the brief's reference code C, the `steps.env` example `GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}` from the [syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) page. What we changed: the name is `ANTHROPIC_API_KEY`, which is the content team's example name and not from the docs, and we placed the `env:` block on the pytest step.

**What each important part does**

- `env:` on a step sets environment variables for that step only.
- `${{ secrets.ANTHROPIC_API_KEY }}` is replaced by the stored secret's value. If no secret of that name exists, the variable is an empty string, and the workflow does not complain. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions))
- The left-hand name is what your Python code reads. The right-hand name is what you called the secret on GitHub. They do not have to match, but matching them avoids confusion.

**Creating the secret (needs your approval — it leaves the workspace).** On GitHub: Settings, then Security > Secrets and variables > Actions, the Secrets tab, New repository secret. From the command line: `gh secret set SECRET_NAME` prompts for the value, and `gh secret list` shows the names that exist. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions))

### Sample 3 — the local-only route (learning prototype)

If you do not want to push anything, run by hand the same commands the workflow runs, then read the exit code yourself.

```bash
python -m pip install --upgrade pip
pip install -r requirements.txt
pip install pytest pytest-cov
pytest
echo $?
```

Not run by the content team — you will run and verify it in the lab.

The first four commands are the ones in the official guide. ([Python guide](https://docs.github.com/en/actions/tutorials/build-and-test-code/python)) The last line is the content team's addition.

**What each important part does**

- The first four lines are exactly what the runner executes in Sample 1.
- `echo $?` prints the exit code of the command just before it. You should see `0` when all tests pass and `1` when a test fails. ([pytest exit codes](https://docs.pytest.org/en/stable/reference/exit-codes.html))

This route proves the pass/fail mechanism. It does not prove the trigger or the merge block, because those live on GitHub. A tool named `act` runs workflows locally; see Sample 8 below (added 2026-11, deepening).

### Making the failing build block the merge

This needs your approval — it changes settings on GitHub.

1. Push the workflow and let it run once, so GitHub knows the check exists.
2. On the `main` branch, add a branch protection rule and enable "Require status checks to pass before merging". Choose the check from your workflow as required. ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))
3. Prove it. On a new branch, add one test that fails on purpose, push it and open a pull request. The check should turn red and the merge should be blocked. Then fix the test and push again. (This proof is the content team's advice.)

The exact screens and the exact wording GitHub shows for a blocked merge were not verified by the content team. You will see them in the lab.

### Sample 4 — path logic inside a job, so the required check always reports (learning prototype) (added 2026-11, deepening)

```yaml
on:
  pull_request:
  merge_group:
jobs:
  changes:
    runs-on: ubuntu-latest
    outputs:
      code: ${{ steps.diff.outputs.code }}
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 0
      - id: diff
        env:
          BASE_REF: ${{ github.base_ref }}
        run: |
          git diff --quiet "origin/$BASE_REF"... -- src tests || echo "code=true" >> "$GITHUB_OUTPUT"
  test:
    needs: changes
    if: needs.changes.outputs.code == 'true'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - name: Set up Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.12'
      - run: pip install -r requirements.txt && pytest
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own assembly, not an official sample. Parts come from the merge-queue snippet, the job-outputs page and the `always()` facts. Changes from the brief's version: the base branch goes through an `env:` variable (section 3.12). The `git diff` step and `fetch-depth: 0` are the content team's and are unverified.

- No `paths` filter on `on`, so the workflow always starts and always reports.
- `changes` writes `code=true` to `$GITHUB_OUTPUT` when `src` or `tests` differ. `git diff --quiet` exits 1 when there are differences, so the `||` branch runs.
- `test` has `needs: changes` and an `if:`. When the `if:` is false, the job is skipped and reports Success (section 4).
- **Known hole:** the contexts page defines `github.base_ref` as the pull request's target branch, and the brief records it as set only for `pull_request` and `pull_request_target` events (paraphrase, not a quote). So on `merge_group` events it is empty (the brief's own note), and this `git diff` will not work there. Do not rely on the sample for a merge queue until you have fixed and tested it.
- **Danger:** if `changes` fails, `test` is skipped (its `needs` failed). The troubleshooting page says such a dependent job "is skipped and may not block merging", and recommends "Use `always()` with `needs` for required checks that depend on other jobs." The documented remedy is `if: ${{ always() }}` on the dependent job alongside `needs`. With `always()` the job also runs when `changes` failed, so the `if:` must still test `needs.changes.outputs.code` (how to combine them has not been tested). Marking both `changes` and `test` as required is the other safeguard. Prove either on a throwaway repository with a failing `changes` job. ([troubleshooting required checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks))
- **Gate job.** The contexts page lists `needs.<job_id>.result`: "The result of a job that the current job depends on. Possible values are `success`, `failure`, `cancelled`, or `skipped`." ([contexts](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts)) That lets one final job read the other jobs' results. The pattern (one final job, `needs` on the others, `if: always()`, named as the single required check) is the content team's design, not a documented recipe. Only its parts are in the docs. It is untested. A short shape, to add under `jobs:` in Sample 4:

```yaml
  gate:
    needs: [changes, test]
    if: ${{ always() }}
    runs-on: ubuntu-latest
    steps:
      - env:
          CHANGES_RESULT: ${{ needs.changes.result }}
          TEST_RESULT: ${{ needs.test.result }}
        run: |
          test "$CHANGES_RESULT" = "success"
          test "$TEST_RESULT" != "failure"
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. `test` may be `skipped` (no code changed), so the gate accepts that. It fails if `changes` did not succeed or `test` failed. The results go through `env:` to follow the rule in section 3.12, even though these values are not typed by outsiders. The `solution.md` file in this folder has a fuller version. Note: at the time of this edit, the solution's gate also accepts `skipped` for `changes`, while this one requires `success`. Two rules for the same design. Follow this lesson's stricter rule (`changes` must be `success`; only `test` may be `skipped`) until `solution.md` is aligned.

**Reproduce the trap first.** On a throwaway repository, add `paths: ['src/**']` under `pull_request`, mark the job required, change only a README, and watch the check stay Pending.

### Sample 5 — job outputs between jobs (learning prototype) (added 2026-11, deepening)

```yaml
jobs:
  job1:
    runs-on: ubuntu-latest
    outputs:
      output1: ${{ steps.step1.outputs.test }}
      output2: ${{ steps.step2.outputs.test }}
    steps:
      - id: step1
        run: echo "test=hello" >> "$GITHUB_OUTPUT"
      - id: step2
        run: echo "test=world" >> "$GITHUB_OUTPUT"
  job2:
    runs-on: ubuntu-latest
    needs: job1
    steps:
      - env:
          OUTPUT1: ${{needs.job1.outputs.output1}}
          OUTPUT2: ${{needs.job1.outputs.output2}}
        run: echo "$OUTPUT1 $OUTPUT2"
```

Not run by the content team — you will run and verify it in the lab.

From the official job-outputs page (two snippets merged into one block). ([pass job outputs](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/pass-job-outputs))

- Each step has an `id` and writes `test=...` to `$GITHUB_OUTPUT`.
- `job1.outputs` maps names to `steps.<id>.outputs.test`.
- `job2` waits with `needs: job1`, reads `needs.job1.outputs.output1` into an `env:` variable, and prints it. Expected output of the last step: `hello world` (content team's reading; not run).

### Sample 6 — reuse and cache, shapes only (learning prototype) (added 2026-11, deepening)

Built by the content team from the documented key names; not official samples. The `path` value and the `python-version` input are our choices.

```yaml
# .github/workflows/test.yml  (the called workflow)
on:
  workflow_call:
    inputs:
      python-version:
        type: string
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5
        with:
          python-version: ${{ inputs.python-version }}
      - uses: actions/cache@v4
        with:
          path: ~/.cache/pip
          key: ${{ runner.os }}-pip-${{ hashFiles('**/requirements.txt') }}
          restore-keys: |
            ${{ runner.os }}-pip-
      - run: pip install -r requirements.txt && pytest
```

```yaml
# the caller, in another workflow file
jobs:
  call-tests:
    uses: ./.github/workflows/test.yml
    with:
      python-version: '3.12'
    secrets: inherit
```

Not run by the content team — you will run and verify it in the lab.

- `on.workflow_call` makes the file callable and declares its input. The caller passes it with `with:`.
- The `key` follows the docs' typical shape (`${{ runner.os }}-...-${{ hashFiles('**/package-lock.json') }}`), here with `requirements.txt`. If the hash changes, the key changes and the cache misses; `restore-keys` falls back to an older entry.
- `secrets: inherit` is limited to the same organization or enterprise. Sample 1 already caches pip through `setup-python`; the content team's view is that `actions/cache` is for other directories. A composite action is a third way to reuse steps. See Sample 6b below.

### Sample 6b — a minimal composite action (learning prototype) (added 2026-11, deepening; caller form sourced 2026-12)

Built from the key names in the composite-action tutorial ([composite action](https://docs.github.com/en/actions/tutorials/create-actions/create-a-composite-action)): `runs: using: "composite"`, a `steps` list, and `shell: bash` on each `run` step. The names and the echo command are our choices. The caller form is the "same repository" form on the workflow-syntax page (`jobs.<job_id>.steps[*].uses`), which shows `uses: ./.github/actions/hello-world-action`. The page adds: "You must check out your repository before using the action." ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

```yaml
# ./.github/actions/say-hello/action.yml
name: 'Say hello'
description: 'One run step in a composite action'
runs:
  using: "composite"
  steps:
    - run: echo "hello from a composite action"
      shell: bash
```

```yaml
# in a job of the caller workflow
    steps:
      - uses: actions/checkout@v6
      - uses: ./.github/actions/say-hello
```

Not run by the content team — you will run and verify it in the lab.

- `action.yml` sits in the action's own folder; the caller's `uses:` points at that folder.
- The checkout step before it is required by the page: "You must check out your repository before using the action." Test it by removing the checkout and reading the error. The folder name `say-hello` is our choice; only the `./` form is from the page.
- Failure mode to test: delete `shell: bash` and see what the run does. The page excerpt did not say `shell` is mandatory, only that its example includes it, so do not assume either way.
- Files shipped with the action are found through `github.action_path`.

### Sample 7 — OIDC step and Dependabot for actions (learning prototype) (added 2026-11, deepening)

OIDC (OpenID Connect) means the run gets a token that is unique to the job and trades it with the cloud for a short-lived key. The token is "an automatically generated JSON web token (JWT) that is unique for each workflow job". (A JWT is a signed token that carries claims about who is asking. That gloss is the content team's, not the page's.) The cloud issues "a short-lived access token that is only valid for a single job." ([OIDC concept](https://docs.github.com/en/actions/concepts/security/openid-connect)) AWS example from the official page: ([OIDC in AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws))

```yaml
permissions:
  id-token: write   # This is required for requesting the JWT
  contents: read    # This is required for actions/checkout
steps:
  - name: configure aws credentials
    uses: aws-actions/configure-aws-credentials@e3dd6a429d7300a6a4c196c26e071d42e0343502
    with:
      role-to-assume: ROLE-TO-ASSUME
      role-session-name: samplerolesession
      aws-region: ${{ env.AWS_REGION }}
```

**Placement and set-up.** This block is a fragment, not a whole workflow. In a real file, `steps:` belongs under `jobs.<job_id>`. `permissions:` may sit at workflow level or inside the job. `${{ env.AWS_REGION }}` is never defined in the fragment, so you must set `AWS_REGION` under `env:` yourself. (Content team's reading of the fragment.)

**Approval and cost note.** This sample needs an AWS account and an IAM role (AWS's identity and permissions service) with a trust policy. Both are outside this workspace and may involve AWS charges. Treat it as read-only unless you decide to create them. Do not run it without your explicit approval.

```yaml
# .github/dependabot.yml  (the official entry; a full file also needs top-level version: 2 and updates:)
  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "weekly"
```

Not run by the content team — you will run and verify it in the lab.

- `id-token: write` lets the job request the JWT. `contents: read` is for `actions/checkout`. Because you named permissions, all unnamed ones become `none` (section 6).
- The AWS role's trust policy conditions on `token.actions.githubusercontent.com:aud` = `sts.amazonaws.com` and `...:sub` = `repo:octo-org/octo-repo:ref:refs/heads/octo-branch`. Without a `sub` condition, the page's example would not limit which repository can assume the role (content team's reading).
- An example `sub` value, `repo:octo-org/octo-repo:environment:prod`, is called "the previous format". Repositories created after July 15, 2026 use an immutable default format that "includes owner and repository IDs." Check which format your repository has before you write a trust policy.
- The action is pinned to a commit SHA, as shown on the page. The content team did not check which release it is.
- Dependabot opens pull requests to update actions when a new version is released. `directory: "/"` is needed so it finds `.github/workflows`. The page says nothing on how Dependabot treats SHA-pinned actions. ([Dependabot for actions](https://docs.github.com/en/code-security/dependabot/working-with-dependabot/keeping-your-actions-up-to-date-with-dependabot))

### Sample 8 — `act`, running workflows locally (learning prototype) (added 2026-11, deepening)

`act` says "Run your GitHub Actions locally!" It reads `.github/workflows/` and "uses the Docker API to either pull or build the necessary images." ([act](https://github.com/nektos/act), [act usage](https://nektosact.com/usage/index.html))

```bash
act -l pull_request          # list workflows for an event
act pull_request             # run them
act -j 'test'                # run jobs named test
act -s MY_SECRET             # value from the environment, or it prompts
act --secret-file my.secrets # .env format
```

Not run by the content team — you will run and verify it in the lab.

You need Docker running. (Docker runs programs inside isolated containers; `act` uses it to build or pull the images, as quoted above. The one-clause gloss is the content team's.) Its list of unsupported features is on a separate page the content team did not read, and the install command was not verified. Expect differences from GitHub-hosted runners; the content team has not measured them. Use throwaway secret values.

---

## 6. Real-world use

A production pipeline keeps the same skeleton. The differences are in the safeguards around it.

**Pinning and permissions**

- Actions are pinned to a commit SHA rather than a tag. The docs call a SHA "the safest for stability and security". ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
- Every workflow run gets an automatic token called `GITHUB_TOKEN`. The `permissions` key narrows what that token may do, at workflow or job level. If you specify any permission, all the ones you did not specify are set to `none`. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

**Secrets**

- Do not pass a secret on the command line, because other processes can see it (through `ps`, a command that lists running processes and their command lines). Prefer an environment variable or standard input. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions))
- Do not print secrets. For a sensitive value that is not a stored secret, `::add-mask::VALUE` redacts it from the logs. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions))
- For cloud access, the docs prefer OIDC (OpenID Connect, a way for the run to prove who it is and get short-lived credentials issued per run) over long-lived cloud credentials stored as secrets. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions))
- A **fork** is a copy of someone else's repository under your own account, from which you can open pull requests to the original. Secrets are not passed to workflows triggered from a forked repository, except `GITHUB_TOKEN`, which is read-only for fork pull requests. They are also not passed to Dependabot-triggered workflows (Dependabot is GitHub's bot that opens pull requests to update dependencies). ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions), [events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))
- A secret cannot be referenced directly in an `if:` condition. Set a job-level environment variable from it and test that. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions))

**Tests that do not call a model**

Content team's advice, not from the docs: tests in CI should not call a paid model. Use mocks, as earlier topics did. A mock (also called a fake client) is a stand-in object that returns a fixed answer instead of calling the real service. Then the pipeline is free to run, gives the same result every time, and needs no API key.

**Several jobs**

- `needs` lists jobs that must succeed first. If a dependency fails or is skipped, the dependent job is skipped, unless its `if` condition lets it continue (for example `always()`). ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
- A **matrix** runs the same job several times with different settings. The official guide uses one to test Python "3.9" to "3.13". `strategy.fail-fast` defaults to `true`: if one matrix job fails, all in-progress and queued matrix jobs are cancelled. ([Python guide](https://docs.github.com/en/actions/tutorials/build-and-test-code/python), [syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
- Test reports are kept as **artifacts** (files saved from a run). The official guide uploads them with `actions/upload-artifact@v4` and adds `if: ${{ always() }}` so the upload still happens when the tests fail. That is the moment you most want the report. ([Python guide](https://docs.github.com/en/actions/tutorials/build-and-test-code/python))

**Saving time and money**

- `concurrency` keeps one run per group. By default a pending run in the same group is cancelled and replaced. `cancel-in-progress: true` also cancels a run that is already going. This stops old commits from using runner time after you push a newer one. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
- (added 2026-11, deepening) "There can be at most one running job or workflow in a concurrency group at any time." The docs' example group is `group: ${{ github.workflow }}-${{ github.ref }}` with `cancel-in-progress: true`. `github.workflow` is used so you "only cancel in-progress runs of the same workflow". ([concurrency](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)) Not verified: how a cancelled run is displayed in the Actions tab; observe it yourself.
- `timeout-minutes` is set well below the 360-minute default. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
- `cache: 'pip'` avoids downloading the same packages on every run. ([Python guide](https://docs.github.com/en/actions/tutorials/build-and-test-code/python))

**Stricter protection**

- "Require branches to be up to date before merging" forces the pull request branch to be current with the base branch before it can merge. ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))
- By default administrators can bypass the rules. "Do not allow bypassing the above settings" removes that. ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))

### Supply chain, runners, rulesets and the token (added 2026-11, deepening; worked ruleset and runner-label examples added 2026-12, deepening)

**Action supply chain.** An action is someone else's code running in your pipeline.

- Pin to a commit SHA ("Pin references to actions to a commit SHA in your workflow files") and check the SHA comes from the action's own repository, not a fork. ([secure use](https://docs.github.com/en/actions/reference/security/secure-use))
- Let Dependabot open update pull requests (Sample 7), so a pin does not rot.
- Repository settings can restrict actions: "Allow OWNER, and select non-OWNER, actions and reusable workflows", or "Allow or block specified actions and reusable workflows". The latter takes comma-separated patterns, `!` blocks (examples `octocat/*, octokit/*` and `*, !space-org/action@*`), at most 1000. There is also the option "Require actions to be pinned to a full-length commit SHA". ([Actions settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository))

**Token and fork settings.** The default `GITHUB_TOKEN` setting is either read and write for all permissions (permissive) or read for `contents` and `packages` only (restricted). Fork pull request approval has three options: first-time contributors new to GitHub, all first-time contributors (the default), or all external contributors. The secure-use guide recommends minimum token permissions: a read-only default for `contents`, raised per job. ([Actions settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository), [secure use](https://docs.github.com/en/actions/reference/security/secure-use))

**Self-hosted runners.** A self-hosted runner is a machine you run yourself and select by labels or groups in `runs-on`. They "should almost never be used for public repositories" because any user can open a pull request, and unlike GitHub-hosted runners they "can be persistently compromised by untrusted code in a workflow." ([secure use](https://docs.github.com/en/actions/reference/security/secure-use), [self-hosted runners](https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners)) The fork pull request approval setting in the paragraph above is a related control.

*The label form.* The self-hosted runners page says only: "To use self-hosted runners in a workflow, you can use labels or groups to specify the runner for a job." It shows no YAML. The workflow-syntax page does, under "Example: Using labels for runner selection": ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

```yaml
runs-on: [self-hosted, linux]
```

Its `runs-on` overview also shows a longer list:

```yaml
runs-on: [self-hosted, linux, x64, gpu]
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Each line sits under a job ID. `self-hosted` is the first label, then OS and other labels. A search-result summary (not a page the content team opened) says default labels come from OS and architecture, that custom labels such as `gpu` are assigned by an admin, and that a runner must carry all listed labels. Treat that last part as unverified. Failure mode to expect: if no runner carries every label, the job has nowhere to run. What the UI shows then was not verified.

**Rulesets.** "A ruleset is a named list of rules that applies to a repository or to multiple repositories in an organization." Unlike branch protection, "Multiple rulesets can apply to the same branch at the same time, while only one branch protection rule applies"; where rules conflict, the most restrictive version applies. You can change enforcement without deleting the ruleset (the page lists the statuses Active and Disabled only). Anyone with read access can view active rulesets. A bypass list can hold roles, teams or GitHub Apps. Repository and organization rulesets are available on GitHub Team and Enterprise; organization-level multi-repository rulesets on Enterprise. ([about rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)) The ruleset screens were not opened.

*A worked description (read-only).* Picture one branch ruleset for `main` that requires your `test` status check:

1. **Target:** the `main` branch.
2. **Rule:** the one that requires status checks to pass, with the check `test` listed. The exact name of that rule and its settings are on the "Available rules for rulesets" page. The content team did not open it, so the rule name here is **unverified**. Read it there.
3. **Bypass list:** left empty. The page says a bypass list can hold roles, teams or GitHub Apps, so an empty list means none of them may skip the rule. (Content team's reading of that sentence.)
4. **Enforcement:** Active. The page lists Active and Disabled.

Effect, in the content team's reading: a pull request whose `test` check is red cannot merge, the same result as the branch protection rule in section 5.

*Failure mode.* Set enforcement to **Disabled** and the ruleset stays in place but enforces nothing, so a red `test` check no longer blocks the merge. The page says enforcement can be changed without deleting the ruleset, which is why this is easy to do by accident. Check the enforcement status first when a merge goes through.

*Why there is no lab step.* The page says repository and organization rulesets are available on GitHub Team and Enterprise. A Free-plan learner cannot create one, so rulesets stay read-only in this topic. The lab uses the branch protection rule instead.

**Environments in production.** Put deploy secrets in an environment, require a reviewer, and limit deployment branches (section 3.13). Prefer OIDC (Sample 7) to a long-lived cloud key.

**Merge queue.** On a busy branch, add the `merge_group` trigger next to `pull_request` (section 3.15), or queued merges fail for want of a reported check.

**Other CI systems.** The concepts map one to one: trigger, job, step, secret, failing exit code. Example, GitLab: pipelines are configured in `.gitlab-ci.yml`; "Stages run in sequence, while the jobs in a stage run in parallel"; "If any job in a stage fails, the next stage is not (usually) executed and the pipeline ends early." ([GitLab pipelines](https://docs.gitlab.com/ci/pipelines/)) The brief could not open a CircleCI page, so nothing is said about it.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A pipeline is only as good as its tests.** A green check means "the tests that ran did not fail". It does not mean the code is correct. (Content team's point.)
- **A red check does not block by itself.** Content team's inference: without the required-status-check rule, the merge still works. (Nearest support: the protected-branches page's "Disabled" row, "no merge restrictions".)
- **Skipped can let a change through, but only for jobs.** A required job skipped by an `if:` condition reports Success and does not block. A job whose `needs` dependency failed "is skipped and may not block merging" (the page's words). The page's remedy: "Use `always()` with `needs` for required checks that depend on other jobs." So a test job that gets skipped can let the change through. A whole workflow skipped by a paths/branches/commit-message filter reports nothing, stays Pending and blocks (section 4, mistake 14). ([troubleshooting required checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks), [protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))
- **Fork pull requests get no secrets.** A test that needs a secret will see an empty string there. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions))
- **Conflicted pull requests are not tested.** Workflows do not run for a pull request with a merge conflict until it is resolved. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))
- **Only one branch protection rule applies per branch.** Rulesets lift that limit. ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))
- **Private repositories have a compute allowance.** Beyond it, runner minutes cost money. A standard Linux runner is $0.006 per minute and a macOS runner is $0.062 per minute (about 10 times; the ratio is the content team's own calculation from those rates). ([runner pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing), [billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions))

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| Running the tests by hand (Sample 3) | No account, nothing leaves your machine. | Nothing enforces it. It relies on each person remembering. (Content team's point.) |
| `workflow_dispatch` (manual button) | A person decides when to run. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)) | It does not run on every change, so it cannot be the gate. |
| `schedule` | Runs at set times, for slow checks. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)) | It runs on the default branch, after the change has merged. It finds problems late. |
| Rulesets instead of a branch protection rule | More than one rule can apply to a branch; most restrictive wins; bypass lists; enforcement can be toggled. ([about rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)) | Plan limits: repository and organization rulesets need GitHub Team or Enterprise (section 6), so a Free-plan learner cannot try them. Screens and rule names not verified. Disabled enforcement lets a merge through. |
| GitLab CI | Stages in sequence, jobs in a stage in parallel, config in `.gitlab-ci.yml`. ([GitLab pipelines](https://docs.gitlab.com/ci/pipelines/)) | Only that page was read. CircleCI could not be opened. No other CI tool is described. |
| `act` (local runner) | Run workflows without pushing (Sample 8). | Needs Docker; unsupported features not read; may differ from hosted runners. |
| Self-hosted runners | Your own machine, chosen by labels. | Can be persistently compromised by untrusted workflow code; almost never for public repositories. |

**A trigger to avoid: `pull_request_target`**

This event runs in the context of the base repository's default branch, with access a normal fork pull request does not get. Running untrusted pull request code under it risks cache poisoning, unintended write privileges, or exposed secrets. Avoid it when the workflow must build or run the pull request's code, which a test pipeline always does. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

**When not to use it**

- Do not put tests that call a paid model, or that give a different result from run to run, behind a required check. They cost money on every push and block merges at random. Mock them. (Content team's advice.)
- Do not use `continue-on-error` on the test job or step. It exists to let a run pass when something fails, which is the opposite of a gate. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))
- If you cannot or do not want to push to GitHub, use the local-only route. A pipeline needs a pushed repository to show a run. ([understand](https://docs.github.com/en/actions/get-started/understand-github-actions))

---

## 8. Common mistakes

**1. Expecting a red check to block the merge**

- *How to spot it:* the check is red, yet the pull request can still be merged.
- *How to fix it:* enable "Require status checks to pass before merging" on the base branch and mark your check as required. ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))

**2. `continue-on-error: true` on the test step or job**

- *How to spot it:* the log shows failing tests, but the run is green. Search the workflow file for `continue-on-error`.
- *How to fix it:* remove it. At job level it allows "a workflow run to pass when this job fails". At step level it "Prevents a job from failing when a step fails." ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

**3. The workflow file is in the wrong place**

- *How to spot it:* you push and no run appears at all.
- *How to fix it:* the file must be in `.github/workflows/`, for example `.github/workflows/tests.yml`. ([understand](https://docs.github.com/en/actions/get-started/understand-github-actions)) Then check that the event matches `on`, including the branch filter. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

**4. No tests were collected (exit code 5)**

- *How to spot it:* the pytest step fails and the log shows no tests ran. It often means the test folder or file names are not where pytest looks.
- *How to fix it:* run `pytest` locally from the repository root and check that it finds your tests. Exit code 5 means "no tests were collected". It is non-zero, so the step fails. ([pytest exit codes](https://docs.pytest.org/en/stable/reference/exit-codes.html), [syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)) Treat that failure as correct: a pipeline that ran zero tests should not be green.

**5. A required test job that gets skipped**

- *How to spot it:* the check shows "skipped" and the merge is allowed (or may be allowed). A job skipped by an `if` that was false reports Success. A job whose `needs` dependency failed "is skipped and may not block merging" (troubleshooting page).
- *How to fix it:* do not put conditions on the gate job. For a required job that depends on others, use `always()` with `needs`, as the troubleshooting page advises, or mark both jobs required. ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches), [syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

**6. Renaming the job after making its check required**

- *How to spot it:* after a rename, pull requests wait on a check that never reports.
- *How to fix it:* update the required check in branch protection whenever you rename the job. That the required check is identified by the job name is the content team's inference, not a direct statement in the docs. The docs do say job names should be unique across workflows, or results can be ambiguous and block pull requests. ([protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches))

**7. A secret written in the workflow file**

- *How to spot it:* a key or password appears as plain text in the YAML, or in the repository history.
- *How to fix it:* store it as a repository secret and refer to it as `${{ secrets.NAME }}`. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions)) Content team's advice: treat the exposed value as leaked and replace it with a new one.

**8. A misspelled or missing secret**

- *How to spot it:* the step fails with an authentication or "key missing" error, although you are sure you created the secret. No error mentions the secret's name.
- *How to fix it:* an unset secret evaluates to an empty string. Compare the name in the workflow with `gh secret list`. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions))

**9. Tests pass on your branch but fail in a pull request from a fork**

- *How to spot it:* the failing run was triggered from a forked repository, and the failing test needs a secret.
- *How to fix it:* secrets are not passed to fork-triggered workflows. Make the tests work without the secret (mocks). Do not switch to `pull_request_target` to get the secret. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions), [events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

**10. Printing a secret, or passing it as a command-line argument**

- *How to spot it:* an `echo` of the variable, or the secret placed directly after a command name in a `run` line.
- *How to fix it:* do not print secrets. Pass them through `env:` or standard input, not the command line. ([secrets](https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions))

**11. Expecting a variable set in one step to exist in the next**

- *How to spot it:* an `export` in one `run` step, and an empty value in a later step.
- *How to fix it:* each `run` starts a new process, so such changes do not carry over. Set the value with `env:` where it is needed. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax)) To carry a value forward on purpose, append to `$GITHUB_ENV` or `$GITHUB_OUTPUT` (section 3.10). Remember the step that writes `$GITHUB_ENV` cannot see the new value itself.

**12. No pipeline run on a pull request**

- *How to spot it:* the pull request shows no check, and it also shows a merge conflict.
- *How to fix it:* resolve the conflict (13.1). Workflows do not run for a conflicted pull request. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

**13. No timeout**

- *How to spot it:* a hung test keeps a job running for hours.
- *How to fix it:* set `timeout-minutes`. The default is 360. ([syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax))

### More mistakes (added 2026-11, deepening)

**14. A `paths` or `branches` filter on a required workflow**

- *How to spot it:* a pull request that touches only docs shows "Waiting for status to be reported." and cannot merge.
- *How to fix it:* the workflow never started, so no check exists (section 4). Remove the filter from the required workflow and put the path logic inside a job with `if:`; a job skipped by `if:` reports Success. Do not skip required workflows with filters or commit-message skips. ([troubleshooting](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks))

**15. No `merge_group` trigger when using a merge queue**

- *How to spot it:* a queued pull request fails to merge and the required check was never reported.
- *How to fix it:* add `merge_group:` under `on`. ([merge queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue))

**16. Putting event text straight into `run:`**

- *How to spot it:* a `${{ github.event... }}` expression for a title or similar inside a script.
- *How to fix it:* move it to an `env:` entry and read `"$VAR"` (section 3.12). ([secure use](https://docs.github.com/en/actions/reference/security/secure-use))

**17. Expecting the same-step value from `$GITHUB_ENV`, or a missing `id` for `$GITHUB_OUTPUT`**

- *How to spot it:* an empty value in the step that wrote it, or `steps.<id>.outputs.x` is empty.
- *How to fix it:* read the value in a later step; give the writing step an `id`. ([workflow commands](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands))

**18. An automation-created pull request whose tests never pass**

- *How to spot it:* a pull request opened by a workflow shows a merge-box banner and runs that are waiting for approval. The required check does not pass until someone approves.
- *How to fix it:* for `opened`, `synchronize` and `reopened`, runs from a `GITHUB_TOKEN` pull request are created but wait for a user with write access to select "Approve workflows to run". Other activity types (`labeled`, `edited`, `closed`) create no run. To get runs that need no approval, use a GitHub App installation access token or a personal access token for that step (section 3.16). ([GITHUB_TOKEN](https://docs.github.com/en/actions/concepts/security/github_token))

**19. Environment protection that silently does nothing**

- *How to spot it:* a private repository on GitHub Free has an environment with reviewers, yet jobs run unreviewed.
- *How to fix it:* on Free, environments work only for public repositories, and rules and secrets are ignored if a repository goes private. Paying for Pro or Team does not remove the risk: the page also says "Some features for environments have no or limited availability for private repositories." Before paying for a plan, read each feature's own availability note (required reviewers, environment secrets, and so on), then test that a job really waits. ([environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments))

**20. A `merge_group` or `base_ref` assumption in a diff step**

- *How to spot it:* a step using `github.base_ref` fails on queued merges (the value is empty there).
- *How to fix it:* test the merge-queue path separately; Sample 4 does not solve it.

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A test fails in a pull request. Trace what happens from `pytest` finishing to the merge being blocked. Name the number `pytest` returns, who reads it, what fails as a result, and the one repository setting without which the merge would still go through.
2. Explain the difference between a workflow, a job and a step, and say where a runner fits. Then explain why Sample 1 needs a checkout step and an install step before it can run `pytest`.
3. Your workflow reads `${{ secrets.ANTHROPIC_API_KEY }}` but nobody created that secret. What value does the step receive, and how would the failure look? Then give two situations in which a secret that does exist is still not passed to the run, and say why switching to `pull_request_target` is the wrong fix.

### More prompts (added 2026-11, deepening)

4. A pull request that changes only a README cannot merge and shows "Waiting for status to be reported." Explain why, how that differs from a job skipped by `if:`, and how you would restructure the workflow. Say what you would reproduce first before trusting your fix.
5. Explain how a value gets from step 1 to step 2 in one job, and from job A to job B. Name the file, the `id`, the `outputs` key and the `needs` context. Then explain why `$GITHUB_ENV` does not help the step that writes it.
6. Your pipeline deploys to the cloud and a teammate asks to store a long-lived cloud key as a secret. Give two alternatives from this lesson (OIDC, environments) and say what each protects. Then say why pinning an action to a SHA and turning on Dependabot for actions work together.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Understanding GitHub Actions — https://docs.github.com/en/actions/get-started/understand-github-actions
- Workflow syntax reference — https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax (the brief did not read the last part of this page)
- Events that trigger workflows — https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- Building and testing Python — https://docs.github.com/en/actions/tutorials/build-and-test-code/python (read through a summary, not the raw page)
- Using secrets in GitHub Actions — https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions
- About protected branches — https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
- GitHub Actions billing — https://docs.github.com/en/billing/concepts/product-billing/github-actions
- GitHub Actions runner pricing — https://docs.github.com/en/billing/reference/actions-runner-pricing
- pytest exit codes — https://docs.pytest.org/en/stable/reference/exit-codes.html

**Added 2026-11, deepening (all from `resources.md`)**

- Troubleshooting required status checks — https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks
- Workflow commands — https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands
- Passing job outputs — https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/pass-job-outputs
- Contexts — https://docs.github.com/en/actions/reference/workflows-and-actions/contexts
- Expressions — https://docs.github.com/en/actions/reference/workflows-and-actions/expressions
- Managing environments — https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
- Reuse workflows — https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows
- Create a composite action — https://docs.github.com/en/actions/tutorials/create-actions/create-a-composite-action
- Dependency caching — https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching
- Managing a merge queue — https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue
- Control workflow concurrency — https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency
- GITHUB_TOKEN concept — https://docs.github.com/en/actions/concepts/security/github_token
- Secure use reference — https://docs.github.com/en/actions/reference/security/secure-use
- Dependabot for actions — https://docs.github.com/en/code-security/dependabot/working-with-dependabot/keeping-your-actions-up-to-date-with-dependabot
- Repository Actions settings — https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
- Self-hosted runners — https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners
- About rulesets — https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets
- OpenID Connect concept — https://docs.github.com/en/actions/concepts/security/openid-connect
- OIDC in AWS — https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws
- act — https://github.com/nektos/act and https://nektosact.com/usage/index.html
- GitLab pipelines — https://docs.gitlab.com/ci/pipelines/

**Still not verified after the deepening**

- Which plans include merge queue; how Dependabot treats SHA-pinned actions; CircleCI (page returned 404); `act` unsupported features and install command; the full status-checks reference page; the exact ruleset rule names (see section 6, Rulesets).
- That `github.base_ref` is empty on `merge_group` events is the brief's own note, not a sourced fact. The contexts page defines `base_ref` as "The `base_ref` or target branch of the pull request in a workflow run." and the brief records it as set only for `pull_request` and `pull_request_target` (that second part was paraphrased by the fetch tool, not quoted). Sample 4 is untested.
- The `github.event.pull_request.title` path and the claim that the OIDC trust policy `sub` condition limits who can assume a role are content-team readings, not quoted from a page.
- All fetches were summaries, not raw page text.

**Not verified in the brief — check in the lab before relying on it**

- No code sample here has been run.
- Sample 1's `on:` block (a `push` limited to `main` plus a bare `pull_request`) was written by the content team from the documented key names. The docs sample uses `on: [push]`.
- Whether `actions/checkout@v6` and `actions/setup-python@v5` are still the newest major tags, and their patch versions.
- The exact branch protection screens, and the exact text GitHub shows when a required check blocks a merge.
- That the required check is identified by the job name (content team's inference).
- How a printed secret appears in the logs. The brief did not verify the masking display. If you test it, use a throwaway value.
- (Superseded 2026-11: `act` was opened later; see Sample 8 and the list above.)
- YAML rules beyond the four points in section 5. The brief has no YAML reference.
- The last part of the workflow-syntax page was not read. It may hold details this lesson does not mention.
