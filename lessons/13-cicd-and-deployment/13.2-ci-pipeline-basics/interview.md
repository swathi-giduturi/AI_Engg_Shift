# 13.2 Interview questions — CI pipeline basics

Five questions an interviewer may ask for an agent engineering role (plus three senior-level ones, questions 6 to 8, added 2026-11, deepening). They map to JD line R4 (CI/CD and deployment).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my ticket-ci pipeline I ..." is stronger than a general statement.

---

## Question 1 — A test fails in a pull request. Explain how that stops the merge

**A strong answer contains**

- `pytest` returns exit code 1. The runner reads the exit code and fails the step. With the default `bash -e`, the job fails. The job's status check turns red.
- A red check alone does not block. The base branch needs the rule "Require status checks to pass before merging", with this check chosen as required.
- Failed required checks block the merge, even for people with push access, unless the rule allows admins to bypass it.
- A mention that nobody writes "fail the build" logic. The exit code is the mechanism.
- A concrete example from your own repository: the red check and the blocked merge you saw.

**A common weak answer**

"The CI fails so you can't merge." This skips the exit code and, worse, skips the branch protection rule. It suggests that a failing pipeline blocks on its own, which is the most common wrong belief.

---

## Question 2 — Which events trigger your pipeline, and why those?

**A strong answer contains**

- `pull_request` tests the proposed change before it lands. By default it runs when the pull request is opened, reopened or gets new commits.
- `push` to `main` tests the result after the merge.
- `workflow_dispatch` is a manual run, useful for re-running by hand, but it cannot be the gate.
- `schedule` runs on the default branch at set times, so it finds problems late.
- For a pull request, the code tested is the merge of the pull request and the base. A pull request with a merge conflict is not tested until it is resolved.
- Awareness of `pull_request_target` as a trigger to avoid when the workflow runs the pull request's code.

**A common weak answer**

"On every push." That misses the pull request, where the block happens, and it ignores that a push to a side branch is not the same as the merged result.

---

## Question 3 — How do you handle an API key in a pipeline?

**A strong answer contains**

- The best answer first: tests should not need a key. Use mocks, so the pipeline is free and the same every run, and fork pull requests work.
- If one is needed: store it as a repository secret, never in the workflow file, and pass it through `env:` as `${{ secrets.NAME }}`.
- Do not print it, and do not pass it on a command line, where other processes can see it.
- An unset or misspelled secret is an empty string, not an error. The failure appears later, in a confusing form.
- Secrets are not passed to fork pull requests (a fork is a copy of someone else's repository under your own account, from which you can open pull requests to the original) or to Dependabot runs.
- If a key was ever committed, treat it as leaked and replace it.
- For cloud access, the docs prefer OIDC over long-lived stored credentials.

**A common weak answer**

"I put it in an environment variable in the workflow." This often means writing the value in the file. It does not say where the value comes from, and it does not mention leaks or forks.

---

## Question 4 — A pipeline is green, but a bug still reached `main`. What could have gone wrong?

**A strong answer contains**

- A green check only means the tests that ran did not fail. The tests may be missing or weak.
- `continue-on-error` on the test step or job makes a failing test green.
- The job was skipped. Two cases, with different documented wording ([troubleshooting required checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)). A job skipped by an `if:` conditional reports Success, so a required check does not block. A job whose `needs` dependency failed "is skipped and may not block merging". The page's remedy: "Use `always()` with `needs` for required checks that depend on other jobs."
- The check was never required, so the merge went ahead anyway.
- Administrators can bypass the rules by default.
- The required check had a name that no longer matches, after a job rename.
- A way to find out: read the log, search for `continue-on-error` and `if:`, and check the branch protection settings.

**A common weak answer**

"The tests must have been wrong." This puts all the blame on the tests and ignores that the pipeline itself can be the gap. It gives no way to investigate.

---

## Question 5 — How do you keep a pipeline safe and cheap as it grows?

**A strong answer contains**

- `timeout-minutes` set well below the 360-minute default.
- `cache: 'pip'`, and `concurrency` with `cancel-in-progress` so old runs stop when a newer push arrives.
- `permissions` limited to what is needed, with the token's other permissions set to none.
- Actions pinned by commit SHA rather than tag in a real project.
- Linux runners where possible, because the billing page lists macOS at $0.062 per minute and standard Linux at $0.006 (about 10 times: the content team's ratio from those rates). Private repositories have an included allowance and then pay per minute.
- Tests that do not call a paid model.
- A caution about `needs` and matrices: a skipped dependency skips the job, and `fail-fast` cancels the other matrix jobs.

**A common weak answer**

"Use caching." One true point, with nothing on timeouts, permissions or pinning, and no mention that cost and security both need attention. Another weak answer is "add more jobs", which adds minutes and more places for a skip to hide.

---

## Senior-level questions (added 2026-11, deepening)

## Question 6 — A docs-only pull request is stuck "Waiting for status to be reported". Diagnose it and redesign the pipeline

**A strong answer contains**

- The cause: a `paths` or `branches` filter, or a commit-message skip, kept the workflow from starting. No check was reported, so the required check is Pending and blocks.
- The contrast: a job skipped by `if:` reports Success and does not block. Two kinds of "skipped", opposite results.
- GitHub's advice: avoid requiring workflows that can be skipped. The redesign: no filter on the required workflow, path logic inside a job as `if:` or a step.
- Awareness of the holes in that design: `needs` on a job that may fail or be skipped, and `github.base_ref` being empty on `merge_group` events. Mark every involved job as required, or use a final job with `needs` and `if: always()`, and say you would prove it on a throwaway repository first (the docs support the parts, not a full recipe).
- Add `merge_group` next to `pull_request` if a merge queue is on.
- You reproduce the failure first, then change it.

**A common weak answer**

"Re-run the job" or "turn off the required check". The first does nothing because there is no run. The second removes the protection instead of fixing the cause.

---

## Question 7 — How do you stop a pull request from a stranger from hurting your pipeline?

**A strong answer contains**

- Script injection: never put `${{ github.event... }}` text such as a title inside `run:`. Put it in `env:` and read `"$VAR"`.
- `pull_request_target` runs in the base repository's context. Running untrusted pull request code under it risks cache poisoning, unintended write privileges and exposed secrets. A test pipeline runs the pull request's code, so use plain `pull_request`.
- Fork pull requests get no secrets, only a read-only `GITHUB_TOKEN`. Make the tests work without secrets, so the pipeline needs no fix.
- Least privilege: `permissions` with `contents: read`, raised per job. Know that naming any permission sets the rest to `none`. Know the repository's default token setting (permissive or restricted) and the fork approval options.
- Supply chain: pin third-party actions to a commit SHA taken from the real repository, use Dependabot for actions so pins do not rot, and restrict allowed actions in settings.
- Self-hosted runners almost never belong on public repositories: they can be persistently compromised.
- A senior touch: say what you could not confirm, for example how Dependabot treats SHA-pinned actions.

**A common weak answer**

"Review the code before running it." That is a manual habit that skips the technical controls, and it forgets that the workflow file, the PR title and the cache are inputs too.

---

## Question 8 — A deploy job needs cloud access. How do you give it, and how do you limit who can use it?

**A strong answer contains**

- Prefer OIDC to a stored long-lived cloud key. The job gets a JWT unique to that job and trades it for a short-lived token valid for a single job. Needs `permissions: id-token: write`, plus `contents: read` for checkout.
- The cloud side matters as much: the trust policy must condition on the token's `aud` and `sub`. Without a `sub` condition it would not restrict which repository can assume the role (a reading, not quoted). Know that the `sub` format changed for repositories created after July 15, 2026 and check yours before writing the policy.
- An environment with required reviewers (up to 6, one must approve), optional prevent self-review, and limited deployment branches. Environment secrets reach a job only after the rules pass.
- Caveats: on GitHub Free, environments only work for public repositories. Rules and environment secrets are ignored if a repository goes private. Pro and Team can configure them for private repositories, but the same page says "Some features for environments have no or limited availability for private repositories", so a paid plan does not guarantee required reviewers or environment secrets on a private repository: check each feature's own availability note before paying. A job opts in with the `environment:` key, either a name (`environment: staging_environment`) or an object with `name` and `url` (the `jobs.<job_id>.environment` section of the workflow-syntax page); then it waits for the reviewer before it runs. For a misspelled or missing environment name, the managing-environments page says: "Running a workflow that references an environment that does not exist will create an environment with the referenced name." So a typo makes a new environment with no protection rules, and the job runs with no reviewer (the "no reviewer" consequence is the content team's reading of that sentence).
- Pass nothing secret through job outputs. The docs say nothing on that, so do not.
- Reusable workflow for the deploy steps if several repositories share them: secrets go only to the directly called workflow, and a missing one is an empty string.

**A common weak answer**

"Store the access key as a secret." It works, but it is a long-lived credential, it is visible to anyone who can edit a workflow, and it has no reviewer gate and no limit on which branch may use it.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own work.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
