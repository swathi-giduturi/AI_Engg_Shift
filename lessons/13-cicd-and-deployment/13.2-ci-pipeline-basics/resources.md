# Resource brief: 13.2 CI pipeline basics (triggers, jobs, steps, pipeline secrets, failing a build)

Outcome: build a pipeline that runs the tests on every change and blocks a failing one. Prerequisites: 13.1 (repository work; 13.1 folder not yet built, so only its TOPICS.md row was used). JD: R4. Brief built 2026-11-25. Tool chosen: GitHub Actions (the Lab 13 row says "a repository, a pipeline that runs tests and an agent review"; the choice of GitHub is mine, see section 7).

Reading note: pages were read through WebFetch, which returns a processed summary, not raw text. The workflow-syntax page is 237,191 characters; I read characters 0 to 200,000 in two reads. The last 37,191 were not read.

NOTE FOR TOPICS.md: the "Anything that leaves the workspace" note names 13.2. Pushing the workflow to GitHub, creating the repo secret and turning on branch protection all leave the workspace. The learner must approve before each is done. The lesson must say so and offer a local-only route (section 7).

## 1. Key facts

1. A workflow is "a configurable automated process that will run one or more jobs", defined in a YAML file checked into the repository. https://docs.github.com/en/actions/get-started/understand-github-actions
2. Workflow files live in the `.github/workflows` directory. A repository can hold several. https://docs.github.com/en/actions/get-started/understand-github-actions
3. Event: a specific activity in a repository that triggers a workflow run (open a pull request, push a commit). Workflows can also run on a schedule, through the REST API, or manually. https://docs.github.com/en/actions/get-started/understand-github-actions
4. Job: "a set of steps in a workflow that is executed on the same runner". By default jobs run in parallel unless you configure dependencies. https://docs.github.com/en/actions/get-started/understand-github-actions
5. Step: a unit inside a job that runs a shell script or an action. Steps run in order and share a runner. https://docs.github.com/en/actions/get-started/understand-github-actions
6. Action: a pre-defined reusable set of jobs or code. Runner: "a server that runs your workflows when they're triggered"; each runner runs one job at a time; GitHub provides Ubuntu, Windows and macOS runners. https://docs.github.com/en/actions/get-started/understand-github-actions
7. `name` sets the workflow display name. If omitted, GitHub shows the file path. `on` defines the events that trigger the workflow. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
8. `on.push.branches` limits push runs to matching branches (glob patterns). `on.pull_request` can be filtered with `branches` or `branches-ignore`, but not both. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
9. `pull_request` default activity types, when `types` is not given: `opened`, `synchronize` (new commits pushed to the PR branch), `reopened`. https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
10. For `pull_request`, `GITHUB_SHA` is the last merge commit on the merge branch and `GITHUB_REF` is `refs/pull/PULL_REQUEST_NUMBER/merge`. Workflows do not run for a PR with a merge conflict until it is resolved. https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
11. `push` runs on pushes of commits or tags, including non-default branches. Filters: `branches`, `branches-ignore`, `tags`, `tags-ignore`, `paths`, `paths-ignore`. https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
12. `workflow_dispatch` gives a manual "Run workflow" button, which appears only if the workflow file exists on the default branch. `schedule` uses cron syntax, runs in UTC by default (the page says "By default, scheduled workflows run in UTC"; an IANA time zone can be set with the `timezone` key next to `cron`), runs on the default branch, shortest interval 5 minutes. https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
13. `jobs.<job_id>.runs-on` picks the machine, for example `runs-on: ubuntu-latest`. The docs note `-latest` images "might not be the most recent version of the operating system". https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
14. `steps.uses` selects an action (`{owner}/{repo}@{ref}`). Pin a version; the docs say a commit SHA is "the safest for stability and security". `steps.run` runs command-line programs through the OS shell. Each `run` starts a new process, so env var changes do not carry between steps. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
15. Failing a build: "The runner will report the status of the step as fail/succeed based on this exit code." Default shell on Linux is `bash -e {0}`; with `shell: bash` it is `bash --noprofile --norc -eo pipefail {0}`. "By default, fail-fast behavior is enforced using `set -e`." So a non-zero exit from a command fails the step and the job. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
16. pytest exit codes (the thing CI reads): 0 all passed; 1 some tests failed; 2 interrupted by the user; 3 internal error or plugin raised while importing; 4 command-line usage error (including a conftest.py that fails to import); 5 no tests were collected; 6 maximum number of warnings exceeded. Available as the `pytest.ExitCode` enum. https://docs.pytest.org/en/stable/reference/exit-codes.html
17. `jobs.<job_id>.needs` lists jobs that must succeed first. If a dependency fails or is skipped, dependent jobs are skipped unless their `if` lets them continue (`always()`). https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
18. `jobs.<job_id>.continue-on-error`: "Set to `true` to allow a workflow run to pass when this job fails." Step-level `continue-on-error` "Prevents a job from failing when a step fails." Both defeat a blocking test, so do not use them on the test step. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
19. `jobs.<job_id>.timeout-minutes` default is 360 (the job is cancelled after that). `strategy.fail-fast` defaults to `true`: all in-progress and queued matrix jobs are cancelled if one fails. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
20. `permissions` adjusts the default `GITHUB_TOKEN` permissions at workflow or job level. If you specify any permission, all unspecified ones are set to `none`. `concurrency` keeps one run per group; a pending run in the same group is cancelled and replaced by default, and `cancel-in-progress: true` also cancels running jobs. The `permissions` scope list includes `contents`, with syntax "contents: read|write|none"; the page says `contents: read` "permits an action to list the commits" (it has no standalone `contents: read` YAML block; its only full example uses `permissions: read-all`). https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
21. Create a repository secret: Settings, then Security > Secrets and variables > Actions, Secrets tab, New repository secret. CLI: `gh secret set SECRET_NAME` (prompts for value) and `gh secret list`. https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions
22. Use a secret as `${{ secrets.SECRET_NAME }}`, passed with `with:` or `env:`. An unset secret evaluates to an empty string. Secrets cannot be referenced directly in `if:`; set a job-level env var and test that. https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions
23. Secrets are not passed to the runner for workflows triggered from a forked repository (exception: `GITHUB_TOKEN`, read-only for fork PRs) and not to Dependabot-triggered workflows. https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions and https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
24. Secret hygiene: do not pass secrets on the command line (visible via `ps`), prefer env vars or STDIN; do not print secrets; `::add-mask::VALUE` redacts non-secret sensitive values from logs; prefer OIDC over long-lived cloud credentials. https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions
25. `pull_request_target` runs in the context of the base repo default branch. Running untrusted PR code under it risks cache poisoning, unintended write privileges, or exposed secrets. Avoid it if you must build or run PR code. https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
26. To block a merge, enable "Require status checks to pass before merging" in branch protection. Required checks must be successful, skipped or neutral; failed required checks block the merge even for people with push access. (The page does not say that a failing workflow alone only turns the check red; that is an inference, see section 7.) https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
27. Required checks must be successful, skipped or neutral (the page's list); that a skipped check does not block a merge is a direct reading of that list, not a sentence on the page. Job names should be unique across workflows, or results can be ambiguous and block PRs. https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
28. "Require branches to be up to date before merging" (strict) forces the branch to be current with base. By default admins can bypass; "Do not allow bypassing the above settings" removes that. Only one branch protection rule applies per branch; rulesets lift that limit. https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
29. Concurrency and contexts. "There can be at most one running job or workflow in a concurrency group at any time." The docs' example group is `group: ${{ github.workflow }}-${{ github.ref }}` with `cancel-in-progress: true`; `github.workflow` is used so you "only cancel in-progress runs of the same workflow". `github.workflow` is "The name of the workflow. If the workflow file doesn't specify a `name`, the value of this property is the full path". `github.ref` is "The fully-formed ref of the branch or tag that triggered the workflow run" (`refs/heads/` for branches, `refs/tags/` for tags, `refs/pull/<pr_number>/merge` for unmerged pull request events). `github.event_name` is "The name of the event that triggered the workflow run" (for example `push` or `pull_request`; the `pull_request` value was given in the fetch tool's gloss, not quoted from the page's text). https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency and https://docs.github.com/en/actions/reference/workflows-and-actions/contexts

### 1b. Required checks that stay Pending, and the path-filter trap (added 2026-11, deepening)

Read 2026-11-27 through WebFetch (summaries, not raw text). Audit bullet: "path- or branch-filtered workflows leave required checks Pending and block merges".

30. If a workflow is skipped by path filtering, branch filtering or a commit message, its associated checks stay in a "Pending" state and block merging. A pull request whose changes do not trigger a required workflow shows "Waiting for status to be reported." https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks
31. GitHub's advice on that page: avoid requiring workflows that can be skipped; do not use path or branch filtering to skip a workflow that is required to pass before merging. For a commit-message skip, push a new commit without the skip instruction. https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks (the search result summary and the fetch summary agree; I did not see the raw page)
32. A JOB skipped by a conditional (`if:`) reports "Success" and does not block the merge, even when required. A workflow skipped by a filter reports nothing, so its check is Pending. These are two different cases. https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks
33. When a job's `needs` dependency fails, the dependent job "is skipped and may not block merging" (the page's own words; the page was opened directly and both quotes below were confirmed on 2026-12-01). "Use `always()` with `needs` for required checks that depend on other jobs." If a check and a commit status share a name, both must pass when that name is required. https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks
34. Status-check reference: "pending" applies to check runs queued behind a group-based concurrency limit; "expected" means the check is waiting for a status to be reported (search-result gloss of https://docs.github.com/en/pull-requests/reference/status-checks; I did not open that page itself).
35. Fix pattern the lesson can teach (my design, built from facts 17, 30-33; see section 7): leave the workflow with no `paths` filter so it always runs, and put any path logic inside a job as an `if:` or a step, so the required job reports Success when skipped.

### 1c. Outputs, env files, expressions and contexts (added 2026-11, deepening)

36. Step output: `echo "{name}={value}" >> "$GITHUB_OUTPUT"`. The step needs an `id` so later steps can read `steps.<id>.outputs.<name>`. Multiline values use the same delimiter syntax as multiline env vars. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands
37. Env var for later steps: `echo "{environment_variable_name}={value}" >> "$GITHUB_ENV"`. The step that writes it cannot see the new value; all later steps in the job can. `GITHUB_*` and `RUNNER_*` defaults cannot be overwritten, and `GITHUB_ENV` cannot set `NODE_OPTIONS`. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands
38. Multiline env syntax: `{name}<<{delimiter}` newline `{value}` newline `{delimiter}`. The delimiter must not appear alone on a line inside the value; for arbitrary content write to a file instead. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands
39. `GITHUB_PATH` (`echo "$HOME/.local/bin" >> "$GITHUB_PATH"`) adds a directory for subsequent steps, not the running action. `GITHUB_STEP_SUMMARY` appends GitHub-flavoured Markdown to the job summary; limit 1MiB per step and at most 20 step summaries displayed per job. The page documents only the `GITHUB_OUTPUT` file for outputs and does not mention the old `set-output` command. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands
40. Job outputs: define `jobs.<job_id>.outputs` (values like `${{ steps.step1.outputs.test }}`); a dependent job with `needs: job1` reads `needs.job1.outputs.output1`. The page states no size limit and says nothing about secrets in outputs. https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/pass-job-outputs
41. Contexts (one line each): `github` run and event details; `env` env vars set at workflow, job or step level; `vars` configuration variables (repository, organization or environment level); `job` the running job; `jobs` outputs of jobs in a reusable workflow (reusable workflows only); `steps` results and outputs of steps with an `id`; `runner` the runner; `secrets` secrets available to the run; `strategy` matrix strategy info; `matrix` matrix properties for the job; `needs` outputs of jobs this job depends on; `inputs` inputs of a reusable or manually triggered workflow. https://docs.github.com/en/actions/reference/workflows-and-actions/contexts (read to character 100,000 of 113,682)
42. `steps.<step_id>.outcome` is "The result of a completed step before continue-on-error is applied"; `steps.<step_id>.conclusion` is the result "after continue-on-error is applied". https://docs.github.com/en/actions/reference/workflows-and-actions/contexts
43. Expression functions. `success()` "Returns `true` when all previous steps have succeeded." `always()` "Causes the step to always execute, and returns `true`, even when canceled" (the page warns against it for critical setup such as getting sources). `cancelled()` true if the workflow was cancelled. `failure()` true when any previous step of a job fails (for dependent jobs also when an ancestor job fails). "A default status check of `success()` is applied unless you include one of these functions." https://docs.github.com/en/actions/reference/workflows-and-actions/expressions
44. `contains` and `startsWith` are case-insensitive; `format` uses `{N}` placeholders (double braces to escape); `hashFiles(path)` returns one hash for matching files, empty string if none match, and reads only inside `GITHUB_WORKSPACE`. https://docs.github.com/en/actions/reference/workflows-and-actions/expressions
45. Untrusted input in `run:`. The guide's preferred fix is to put the expression in an intermediate environment variable (its example uses an `env:` entry named `TITLE` for the PR title) and read `"$TITLE"` in the script, so the value does not take part in script generation. https://docs.github.com/en/actions/reference/security/secure-use

42b. (added 2026-12-01; contexts page, characters 90,000 onward, past the earlier 100,000 cut-off) `needs.<job_id>.result`: "The result of a job that the current job depends on. Possible values are `success`, `failure`, `cancelled`, or `skipped`." Also on that page: `steps.<step_id>.outcome` and `.conclusion` each take "Possible values are `success`, `failure`, `cancelled`, or `skipped`"; "When a `continue-on-error` step fails, the `outcome` is `failure`, but the final `conclusion` is `success`." `github.base_ref` is "The `base_ref` or target branch of the pull request in a workflow run." and is set only for `pull_request` and `pull_request_target` events (the fetch tool paraphrased the second part; the review quotes it as 'only available when the event ... is either pull_request or pull_request_target'). https://docs.github.com/en/actions/reference/workflows-and-actions/contexts

### 1d. Environments (added 2026-11, deepening)

46. Environments are secured with deployment protection rules. A job that references an environment must follow its protection rules before running. https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
47. Required reviewers: up to 6 people or teams; only one needs to approve; optional "Prevent self-review". Wait timer: a delay in minutes (page states no maximum). Deployment branches and tags can be limited, with name patterns added separately for branches and tags. https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
48. Environment secrets are only available to jobs that use the environment, and only after configured rules (for example required reviewers) pass. Environment variables are read through the `vars` context. https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
49. Plans: GitHub Free can configure environments only for public repositories; if a repo goes from public to private, protection rules and environment secrets are ignored. GitHub Pro and Team can configure them for private repos ("Organizations with GitHub Team and users with GitHub Pro can configure environments for private repositories"). Caveat on the same page (re-opened 2026-12-01): "Some features for environments have no or limited availability for private repositories." Check each feature's own availability note before paying for a plan. https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
50. (corrected 2026-12-01, re-opened page, characters 100,000-200,000) `jobs.<job_id>.environment`: "Use `jobs.<job_id>.environment` to define the environment that the job references." Two forms, both shown on the page: `environment: staging_environment` (a name), and an object with `name` and `url`:
    ```yaml
    environment:
      name: production_environment
      url: https://github.com
    ```
    The workflow-syntax page text read says nothing about a missing environment name; that case is covered by fact 50d (manage-environments page). https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
50d. (added 2026-12-01, page re-opened) Missing environment: "Running a workflow that references an environment that does not exist will create an environment with the referenced name." Also: "Anyone that can edit workflows in the repository can create environments via a workflow file, but only repository admins can configure the environment." (the page text, read through the fetch tool, gave the second sentence in two quoted parts). Consequence for the lesson (my reading, not a page sentence): a typo in the `environment:` name makes a new environment with no protection rules and no secrets of its own, so no reviewer is required. The new environment must be deleted by hand. https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments
50b. Composite action example (review fix): fact 55 gives only the key names. The lesson's `action.yml` is assembled from them (`name`, `description`, `runs: using: "composite"`, `steps` with `run` and `shell: bash`). The caller form is now recorded as fact 50c. Not run.

50c. (added 2026-12-01) Local action form: the workflow-syntax page, `jobs.<job_id>.steps[*].uses`, example "Using an action in the same repository as the workflow", shows `uses: ./.github/actions/hello-world-action`. "You must check out your repository before using the action." The path resolves against the runner workspace (`github.workspace`). The same form appears in the `on.workflow_call.secrets` example as `uses: ./.github/actions/my-action`. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax (read characters 0-200,000 via fetch summaries)

### 1e. Reusable workflows, composite actions, caching (added 2026-11, deepening)

51. A reusable workflow must sit in `.github/workflows` (subdirectories not supported) and its `on` must include `workflow_call`. Inputs and secrets are declared under `on.workflow_call`; input types are boolean, number or string. https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows
52. Caller `uses:` forms: `{owner}/{repo}/.github/workflows/{filename}@{ref}` or `./.github/workflows/{filename}` (same repo; contexts and expressions not allowed in that keyword). The caller passes inputs with `with` and secrets with `secrets`. https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows
53. `secrets: inherit` in the caller passes secrets implicitly (same organization or enterprise). Secrets are passed only to the directly called workflow. A missing secret resolves to an empty string with no error unless `required: true`. https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows
54. Reusable-workflow outputs: step output, then job output, then `on.workflow_call.outputs`; the caller reads `needs.<job>.outputs.<name>`. Nesting: a maximum of ten levels, no loops. https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows
55. Composite action (`action.yml`): `runs: using: "composite"` with `steps`; the page's example gives every `run` step a `shell: bash`; inputs and outputs are declared like other actions; `github.action_path` locates files shipped with the action. The page excerpt did not state `shell` is mandatory, only that the example includes it. https://docs.github.com/en/actions/tutorials/create-actions/create-a-composite-action
56. `actions/cache@v4` takes `path`, `key` and `restore-keys`; output `cache-hit` is "A boolean value to indicate an exact match was found for the key." Typical key: `${{ runner.os }}-build-${{ env.cache-name }}-${{ hashFiles('**/package-lock.json') }}`. https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching
57. Cache scope: runs can restore caches from the current branch or the default branch, not from child or sibling branches or other tags. Entries not accessed for over 7 days are removed; default limit 10 GB per repository (adjustable by admins). https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching

### 1f. Merge queue and merge_group (added 2026-11, deepening)

58. A merge queue "helps increase velocity by automating pull request merges into a busy branch." You "must use the `merge_group` event" to trigger Actions workflows for queued PRs; without it "status checks will not be triggered when you add a pull request to a merge queue" and "The merge will fail as the required status check will not be reported." https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue
59. Snippet from the page: `on:` with `pull_request:` and `merge_group:`. Merge methods for queued PRs: merge, rebase or squash. The queue dispatches a `merge_group` event of type `checks_requested` when it creates a temporary branch. https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue
60. `merge_group` has one activity type, `checks_requested`; `branches` / `branches-ignore` filters limit which merge groups trigger it. The page recommends listing the type: "specifying the activity type will keep your workflow specific if more activity types are added in the future." Its example (re-opened 2026-12-01):
    ```yaml
    on:
      pull_request:
        branches: [main]
      merge_group:
        types: [checks_requested]
        branches: [main]
    ```
    https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows

### 1g. GITHUB_TOKEN events, supply chain, runners, rulesets (added 2026-11, deepening)

61. (corrected 2026-12-01, page re-opened) "events triggered by the `GITHUB_TOKEN` will not create a new workflow run, with the following exceptions:" `workflow_dispatch` and `repository_dispatch` "always create workflow runs". Second exception, for `pull_request`: when a pull request is created or updated through `GITHUB_TOKEN`, events with the `opened`, `synchronize` or `reopened` types create runs "in an approval-required state". The pull request shows a banner in the merge box, and "a user with write access to the repository can start the runs by selecting Approve workflows to run." "Other `pull_request` activity types (such as `labeled`, `edited`, or `closed`) do not create workflow runs." Stated purpose: prevent recursive runs while still allowing CI on automation-created pull requests. To get runs that need no approval, the page says to use a GitHub App installation access token or a personal access token instead of `GITHUB_TOKEN`. https://docs.github.com/en/actions/concepts/security/github_token (the events page repeats the pull_request exception: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
62. Pin actions to a commit SHA ("Pin references to actions to a commit SHA in your workflow files"); verify the SHA comes from the action's repository and not a fork. https://docs.github.com/en/actions/reference/security/secure-use
63. Dependabot version updates open pull requests to update actions when a new version is released. Config: `.github/dependabot.yml` with `package-ecosystem: "github-actions"`, `directory: "/"` (needed to find `.github/workflows`) and `schedule.interval` (example `"weekly"`). The page says nothing on how Dependabot treats SHA-pinned actions. https://docs.github.com/en/code-security/dependabot/working-with-dependabot/keeping-your-actions-up-to-date-with-dependabot
64. Repository Actions settings: "Allow OWNER, and select non-OWNER, actions and reusable workflows"; "Allow or block specified actions and reusable workflows" takes comma-separated patterns, `!` blocks (examples `octocat/*, octokit/*` and `*, !space-org/action@*`), at most 1000; option "Require actions to be pinned to a full-length commit SHA". https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
65. Same page: default GITHUB_TOKEN setting is either read and write for all permissions (permissive) or read for `contents` and `packages` only (restricted). Fork PR workflow approval options: first-time contributors new to GitHub, all first-time contributors (the default), or all external contributors. https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository
66. Self-hosted runners "should almost never be used for public repositories" because any user can open a PR; unlike GitHub-hosted runners they "can be persistently compromised by untrusted code in a workflow." Select them with labels or groups in `runs-on`. https://docs.github.com/en/actions/reference/security/secure-use and https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners
66b. (added 2026-12-01) Label form. The self-hosted-runners page above has only the sentence "To use self-hosted runners in a workflow, you can use labels or groups to specify the runner for a job" and no YAML. The workflow-syntax page shows `runs-on: [self-hosted, linux]` (under "Example: Using labels for runner selection") and `runs-on: [self-hosted, linux, x64, gpu]` in the `runs-on` overview. A search-result summary of the choose-the-runner pages (not opened by me) says default labels come from OS and architecture, custom labels such as `gpu` are admin-assigned, and a runner must carry all listed labels. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
67. Least privilege: make sure the GITHUB_TOKEN has the minimum permissions; the guide recommends read-only default for contents, raising per job. https://docs.github.com/en/actions/reference/security/secure-use
68. Rulesets: "A ruleset is a named list of rules that applies to a repository or to multiple repositories in an organization." "Multiple rulesets can apply to the same branch at the same time, while only one branch protection rule applies"; the most restrictive version of a conflicting rule applies; enforcement can be changed without deleting the ruleset; anyone with read access can view active rulesets; a bypass list can hold roles, teams or GitHub Apps. The page lists enforcement statuses Active and Disabled only (no "Evaluate"). Availability: repository and organization rulesets on GitHub Team and Enterprise; organization-level multi-repo rulesets on Enterprise. https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets
69. OIDC: the token is "an automatically generated JSON web token (JWT) that is unique for each workflow job"; the cloud provider issues "a short-lived access token that is only valid for a single job." Example sub: `repo:octo-org/octo-repo:environment:prod`, called "the previous format"; repositories created after July 15, 2026 use an immutable default format that "includes owner and repository IDs." https://docs.github.com/en/actions/concepts/security/openid-connect
70. OIDC to AWS needs `permissions: id-token: write` (requesting the JWT) and `contents: read` (for actions/checkout); the action is `aws-actions/configure-aws-credentials` with `role-to-assume`, `role-session-name`, `aws-region`; the role's trust policy conditions on `token.actions.githubusercontent.com:aud` = `sts.amazonaws.com` and `...:sub` = `repo:octo-org/octo-repo:ref:refs/heads/octo-branch`. https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws
71. Local runner `act`: "Run your GitHub Actions locally!"; reads `.github/workflows/` and "uses the Docker API to either pull or build the necessary images." `act -l pull_request` lists workflows for an event; `act pull_request` runs it; `act -j 'test'` runs jobs named `test`; `act -s MY_SECRET` takes the value from the env or prompts; `act --secret-file my.secrets` uses .env format. Limitations are on a separate "Unsupported functionality" page I did not read. https://github.com/nektos/act and https://nektosact.com/usage/index.html
72. Other CI systems. GitLab: pipelines are configured in `.gitlab-ci.yml`; "Stages run in sequence, while the jobs in a stage run in parallel"; "If any job in a stage fails, the next stage is not (usually) executed and the pipeline ends early." https://docs.gitlab.com/ci/pipelines/ . CircleCI: page could not be opened (see section 8).

## 2. Setup facts

- Account: a GitHub account and a repository (13.1). Pushing is needed to see a run. https://docs.github.com/en/actions/get-started/understand-github-actions
- Cost: standard GitHub-hosted runners in public repos are free. Private repos get included compute per month: Free $12 (about 2,000 standard Linux minutes, the page says amounts are money not minutes; the minute figure is the page's/fetch tool's own calculation at $0.006/min), Pro $18, Team $18, Enterprise Cloud $300. Standard Linux 2-core is $0.006/min and macOS (3-core or 4-core) is $0.062/min (rates re-opened 2026-11-26 at https://docs.github.com/en/billing/reference/actions-runner-pricing; page wording: "GitHub rounds the minutes and partial minutes each job uses up to the nearest whole minute"). The page states no multiplier. "About 10x" is the content team's own calculation from those two rates (0.062 / 0.006 is about 10.3). Included-compute amounts: https://docs.github.com/en/billing/concepts/product-billing/github-actions
- Workflow path: `.github/workflows/<name>.yml`. https://docs.github.com/en/actions/get-started/understand-github-actions
- CLI (optional): `gh secret set SECRET_NAME`, `gh secret list`. https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions
- Action versions shown in the Python guide: `actions/checkout@v6`, `actions/setup-python@v5`, `actions/upload-artifact@v4`. https://docs.github.com/en/actions/tutorials/build-and-test-code/python
- Test commands in the docs: `python -m pip install --upgrade pip`, `pip install -r requirements.txt`, `pip install pytest pytest-cov`, `pytest`. https://docs.github.com/en/actions/tutorials/build-and-test-code/python
- Model API key: the test suite should not need one. If a test needs a secret, store it as a repo secret named by the learner (for example `ANTHROPIC_API_KEY`; the name is my choice, not from the docs).

## 3. Reference code

### A. Python test workflow (pip cache and pytest), assembled from two official snippets
Sources: https://docs.github.com/en/actions/tutorials/build-and-test-code/python (the "Testing with pytest" and "pip dependency caching" step lists). The `on:` and `jobs:` wrapper follows the full-workflow samples on the same page.

```yaml
name: Python package

on: [push]

jobs:
  build:
    runs-on: ubuntu-latest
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
Changes: merged the caching sample (`python-version: '3.12'`, `cache: 'pip'`) with the pytest sample's install step; replaced the `pytest tests.py --doctest-modules ...` options with plain `pytest`; replaced `python-version: '3.x'` with `'3.12'`; the docs' caching sample ends with `pip test`, which the fetch tool flagged as a likely typo, not used here; `pip install pytest pytest-cov` kept from the docs; the single `build` job name is from the full-workflow samples.

### B. Full workflow with matrix and artifact upload (official, abridged by me to the test and upload steps)
Source: https://docs.github.com/en/actions/tutorials/build-and-test-code/python

```yaml
name: Python package

on: [push]

jobs:
  build:

    runs-on: ubuntu-latest
    strategy:
      matrix:
        python-version: ["3.9", "3.10", "3.11", "3.12", "3.13"]

    steps:
      - uses: actions/checkout@v6
      - name: Setup Python # Set Python version
        uses: actions/setup-python@v5
        with:
          python-version: ${{ matrix.python-version }}
      # Install pip and pytest
      - name: Install dependencies
        run: |
          python -m pip install --upgrade pip
          pip install pytest
      - name: Test with pytest
        run: pytest tests.py --doctest-modules --junitxml=junit/test-results-${{ matrix.python-version }}.xml
      - name: Upload pytest test results
        uses: actions/upload-artifact@v4
        with:
          name: pytest-results-${{ matrix.python-version }}
          path: junit/test-results-${{ matrix.python-version }}.xml
        # Use always() to always run this step to publish test results when there are test failures
        if: ${{ always() }}
```
Changes: Unchanged from the fetch tool's output (the tool presented it as a full workflow; I did not see the raw page).

### C. Secret as env var (syntax only, not a full sample)
The page states `GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}` as a `steps.env` example. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
```yaml
env:
  GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```
Changes: Unchanged (single line; surrounding `env:` key added to show placement).

### D. Always-running required check with the path logic inside a job (added 2026-11, deepening)
My own assembly from verified facts (30-33, 36, 40, 43); not an official sample, and not run. Sources for the parts: `merge_group` snippet https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue ; job outputs https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/pass-job-outputs ; `always()` https://docs.github.com/en/actions/reference/workflows-and-actions/expressions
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
        run: |
          git diff --quiet origin/${{ github.base_ref }}... -- src tests || echo "code=true" >> "$GITHUB_OUTPUT"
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
Changes (review fix): added the same `actions/setup-python@v5` step (3.12) as reference A, so the job does not rely on the runner's system Python. Not an official sample. The `git diff` step and the `fetch-depth: 0` option are mine and unverified; on `merge_group` events `github.base_ref` is empty, so a learner would need to handle that. Required-check name to protect: use a final always-running job that `needs: [changes, test]` with `if: always()` and checks results; that job is also my design, not shown above.

### E. Job outputs between jobs (official)
Source: https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/pass-job-outputs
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
Changes: merged the page's two snippets into one block (the page showed job2 as a separate block with "Assume job1 is defined as above").

### F. OIDC permissions and AWS role step (official, abridged)
Source: https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws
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
Changes: joined the permissions, action and `with` fragments the fetch tool returned separately; placed under `steps:` for context. The commit SHA is as shown on the page; I did not check which release it is.

### G. Dependabot for actions (official)
Source: https://docs.github.com/en/code-security/dependabot/working-with-dependabot/keeping-your-actions-up-to-date-with-dependabot  (file `.github/dependabot.yml`)
```yaml
  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "weekly"
```
Changes: removed the page's comment line; a full file also needs the top-level `version: 2` and `updates:` keys, which I did not see on the page (the fetch tool returned only this entry).

## 4. Versions (read 2026-11-25)

- `actions/checkout@v6`, `actions/setup-python@v5`, `actions/upload-artifact@v4` (major tags only, patch versions not shown). https://docs.github.com/en/actions/tutorials/build-and-test-code/python
- Python versions in the matrix sample: "3.9" to "3.13" and "pypy3.10". Same URL.
- Runner label: `ubuntu-latest`. https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
- (added 2026-11, deepening; read 2026-11-27) `actions/cache@v4` (https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching); `aws-actions/configure-aws-credentials` shown pinned to SHA `e3dd6a429d7300a6a4c196c26e071d42e0343502`, no release tag on the page (https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws). Merge queue event: `merge_group` type `checks_requested`. Note: the OIDC page says repositories created after July 15, 2026 use a new immutable default sub-claim format.
- pytest docs: stable. https://docs.pytest.org/en/stable/reference/exit-codes.html (no version number read).

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Understanding GitHub Actions | https://docs.github.com/en/actions/get-started/understand-github-actions | Workflow, event, job, step, action, runner | 13.1 | 15 min | Essential |
| Building and testing Python | https://docs.github.com/en/actions/tutorials/build-and-test-code/python | setup-python, pip cache, pytest, matrix, artifacts | 1.1 | 25 min | Essential |
| Using secrets in GitHub Actions | https://docs.github.com/en/actions/how-tos/security-for-github-actions/security-guides/using-secrets-in-github-actions | Create and use secrets, masking, forks, best practices | 1.6 | 20 min | Essential |
| About protected branches (required status checks) | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches | How a failing check blocks a merge | 13.1 | 20 min | Essential |
| Events that trigger workflows | https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows | push, pull_request, workflow_dispatch, schedule, fork limits | none | 30 min | Optional |
| Workflow syntax reference | https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax | Every key: needs, if, timeout-minutes, permissions, concurrency | none | 40 min (long) | Optional |
| pytest exit codes | https://docs.pytest.org/en/stable/reference/exit-codes.html | What the runner reads to fail a build | 1.1 | 5 min | Optional |

### 5b. Added resources (added 2026-11, deepening; all opened 2026-11-27)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Troubleshooting required status checks | https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks | Pending checks from skipped workflows, skipped jobs, always() with needs | 13.2 core | 10 min | Essential |
| Workflow commands | https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands | GITHUB_OUTPUT, GITHUB_ENV, GITHUB_PATH, GITHUB_STEP_SUMMARY | 13.2 core | 15 min | Essential |
| Passing job outputs | https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/pass-job-outputs | outputs and needs | 13.2 core | 5 min | Essential |
| Managing environments | https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments | Reviewers, secrets, branch limits | 13.2 core | 15 min | Optional |
| Reuse workflows | https://docs.github.com/en/actions/how-tos/reuse-automations/reuse-workflows | workflow_call, inputs, secrets: inherit | 13.2 core | 20 min | Optional |
| Secure use reference | https://docs.github.com/en/actions/reference/security/secure-use | SHA pinning, script injection, self-hosted runners, Dependabot | 13.2 core | 25 min | Essential |
| Managing a merge queue | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue | merge_group trigger | 13.2 core | 10 min | Optional |
| act usage | https://nektosact.com/usage/index.html | Running workflows locally | Docker | 10 min | Optional |
| Contexts reference | https://docs.github.com/en/actions/reference/workflows-and-actions/contexts | github, env, steps, needs, matrix contexts; outcome vs conclusion | 13.2 core | 25 min (long) | Optional |
| Expressions reference | https://docs.github.com/en/actions/reference/workflows-and-actions/expressions | success(), always(), failure(), cancelled(), hashFiles, contains | 13.2 core | 15 min | Essential |
| Create a composite action | https://docs.github.com/en/actions/tutorials/create-actions/create-a-composite-action | action.yml with runs: using composite, inputs, outputs | 13.2 core | 15 min | Optional |
| Dependency caching reference | https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching | actions/cache, keys, scope, eviction | 13.2 core | 15 min | Optional |
| Control workflow concurrency | https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency | concurrency groups, cancel-in-progress | 13.2 core | 10 min | Optional |
| GITHUB_TOKEN concept | https://docs.github.com/en/actions/concepts/security/github_token | Token permissions, events that create no run, approval-required PR runs | 13.2 core | 10 min | Essential |
| Keeping actions up to date with Dependabot | https://docs.github.com/en/code-security/dependabot/working-with-dependabot/keeping-your-actions-up-to-date-with-dependabot | dependabot.yml for github-actions | 13.2 core | 10 min | Optional |
| Managing Actions settings for a repository | https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository | Allowed actions, SHA-pin requirement, default token permissions, fork approval | 13.2 core | 15 min | Optional |
| Self-hosted runners | https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners | Using labels or groups in runs-on; runner risks | 13.2 core | 10 min | Optional |
| About rulesets | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets | Rulesets vs branch protection, bypass list, enforcement, plans | Protected branches | 15 min | Optional |
| OpenID Connect concept | https://docs.github.com/en/actions/concepts/security/openid-connect | JWT per job, short-lived cloud tokens, sub claim | 13.2 core | 15 min | Optional |
| OIDC in AWS | https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws | id-token: write, configure-aws-credentials, trust policy (needs an AWS account: read-only) | OIDC concept | 20 min | Optional |
| GitLab CI/CD pipelines | https://docs.gitlab.com/ci/pipelines/ | .gitlab-ci.yml, stages and jobs, early stop on failure | 13.2 core | 10 min | Optional |

## 6. Maturity

Established. CI with a trigger, jobs, steps, secrets and a required status check is a long-standing practice, and GitHub Actions is a stable, documented product. The action major versions (`@v6`, `@v5`) move over time, so check them before teaching. Running a model-based review in CI (Lab 13) is a different matter and is Emerging, but it is not part of this topic.

## 7. Team advice, not from the docs

- Tool choice: TOPICS.md does not name a CI tool. GitHub Actions is my pick because the Lab 13 row says "repository" and the learner is likely to use GitHub. Confirm with the Team Lead.
- Approval gate: because pushing, creating secrets and enabling branch protection leave the workspace, have the learner approve each. Local-only route: run the same commands the workflow runs (`pip install -r requirements.txt`, `pytest`) and check `echo $?` is 0 or 1; optionally `act` can run workflows locally (opened 2026-11-27, see fact 71; its list of unsupported features was not read).
- Make the learner prove the block: push a branch with one deliberately failing test, show the red check and the disabled merge button, then fix it.
- Tests in CI must not call a paid model. Use mocks (the earlier topics' mock API) so the pipeline is free and deterministic.
- Teach `pytest` exit code 5 (no tests collected) as a trap: a pipeline can look wrong if the test folder is mis-pathed. Whether the step fails on 5 is documented by pytest as a distinct code; the step fails because it is non-zero.
- Explain that the required-check name is the job name, so rename jobs carefully after enabling protection (my inference from the docs' statement about job names).
- Secret debugging: demonstrate that a printed secret shows as `***` in logs, but only if the learner uses a throwaway value. I did not verify the `***` display in this run.
- Inference, not from the docs: a failing workflow whose check is not marked required only shows a red check and does not block the merge. The protected-branches page's "Disabled" row ("no merge restrictions") is the nearest support; the page does not state the sentence.
- Pin third-party actions by SHA in anything beyond a prototype; the docs say SHA is safest. Mark the lesson workflow as learning prototype.

### Added 2026-11, deepening
- Path-filter trap: the existing brief said nothing wrong, but the lesson must now warn that `on.<event>.paths` on a workflow that is also a required check leaves the PR Pending (fact 30). The fix in fact 35 and sample D is my design, not a documented recipe; sample D is untested and `github.base_ref` is empty on `merge_group`. Have the learner reproduce the Pending state on a throwaway repo before trusting the fix.
- A single final "gate" job that `needs` all others and runs with `if: always()` is a common pattern I know of; the docs I opened support only the parts (fact 33 `always()` with `needs`). Name that job as the one required check.
- Reproduce, do not recite: ask the learner to add `paths: ['src/**']`, change only a README, and observe the Pending check.
- Merge queue: it needs a `merge_group` trigger; a learner on a free private repo may not have it (the page I read did not state plan availability), so treat as read-only.
- Environments on a Free-plan private repo are ignored (fact 49), so the environment exercise needs a public repo; use no real secrets.
- Script injection and `pull_request_target` (fact 25) belong together in one "untrusted input" segment.
- Other CI systems: keep to a one-paragraph comparison (GitLab `.gitlab-ci.yml` stages and jobs). Concepts map one to one: trigger, job, step, secret, failing exit code.
- Local-only route stays: `act` needs Docker and may differ from hosted runners; I did not read its limitations.

## 8. Could not verify

- The workflow-syntax page: the `permissions` scope list was read (first 100,000 characters); characters 100,000 to 200,000 were read earlier, and the tail from 200,000 contains no permissions or concurrency section.
- That a run superseded by `cancel-in-progress` shows as "cancelled" in the Actions tab: the concurrency page says which runs are cancelled but not how they are displayed. Treat this as unverified; the learner should observe it themselves and not rely on a source. (The contexts page was later read from character 90,000 onward too; see fact 42b.)
- Exact text of the error shown in GitHub's merge box for a failed required check (the protected-branches page does not give it).
- The exact screens of the branch protection / ruleset UI (not opened).
- Exact patch versions of the actions, and whether `v6`/`v5` are the newest tags.
- The 13.1 lesson (not built yet), so repository naming is not matched.
- The `***` log masking display: not opened. (`act` was opened in the 2026-11 deepening; see below for what remains unread.)
- (updated 2026-12-01) The `environment:` YAML key is now verified (fact 50); what happens for a misspelled or missing environment name is now verified (fact 50d, manage-environments page: the environment is created). `needs.<job_id>.result` is now verified (fact 42b). The "rounded up" cost claim now uses the page's wording. The workflow-syntax tail (characters 200,000 onward) was still not read.
- (added 2026-11, deepening) Not verified: `permissions` effect of `id-token: write` on the OIDC concept page (that page lacks it; the AWS page shows it); which GitHub plans include merge queue; how Dependabot treats SHA-pinned actions; CircleCI concepts (URL returned 404); `act` unsupported-feature list and `brew install act` command; the full text of the status-checks reference page; an "allowed actions" policy is not covered by the secure-use page, but is on the repository Actions settings page (fact 64); the `GITHUB_TOKEN`-event fact (61) was corrected 2026-12-01 after re-opening the page and now includes the pull_request approval exception; sample D is untested; all fetches were summaries, not raw text.
- (added 2026-12-01) Ruleset rule names: the "Available rules for rulesets" page was not opened, so the name of the rule that requires status checks is unverified. The lesson's worked ruleset description (empty bypass list, enforcement Active; Disabled lets a merge through) is built from fact 68 only. Rulesets need GitHub Team or Enterprise (fact 68), so there is no lab step.
- The Python guide page was read through a summary; the fetch tool said the pip caching sample ends in `pip test`, which I did not see in raw form.
