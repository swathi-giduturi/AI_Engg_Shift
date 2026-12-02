# 13.5 Quiz — self-check

Questions 1 to 10 are the original set, from easy to hard. Questions 11 to 16 were added 2026-11 (deepening) for the new material, also from easier to harder. Answer each on paper before you look at the answers at the end. Do not look at the lesson.

---

**1.** Name the three kinds of job this lesson covers, and say in one sentence what they have in common that makes an agent in a pipeline useful for them.

**2.** What are the two triggers this lesson uses, and which one gives an on-demand run?

**3.** A workflow has a `prompt:` input on the Claude action. Which mode is that, and who or what starts the run?

**4.** In automation mode with a plain-text prompt and no `--allowedTools`, what can Claude do?

**5.** By default, does Claude open a pull request after it changes files? What does it do instead?

**6.** What is wrong with this cron line, and what is wrong with the time you may expect?

```yaml
schedule:
  - cron: "@daily"
```

**7.** The job has an agent step, a test step and a pull request step. Put them in the right order, and explain in two sentences why the test step must be a separate `run:` step and not something the agent does.

**8.** After a scheduled run, there is a green log and no pull request, but there is a new branch with a link in the log. What happened, and what are two ways to deal with it?

**9.** Your 13.2 test pipeline runs on `pull_request`. The job opens a pull request, and the pull request shows no checks. Why, and name one way to get checks to run?

**10.** A docs job passes its tests and opens a pull request. A reviewer says "the tests passing tells me almost nothing here". Is the reviewer right? Explain, and say what the design relies on to cover the gap. Then give two reasons not to use an agent job for a given task.

**11.** (Added 2026-11, deepening.) A job has no `timeout-minutes`. How long may it run before GitHub cancels it, and what do you do about it?

**12.** (Added.) You migrate code off `claude-sonnet-4-5-20250929`. Name two strings, besides the new model ID, that your search must cover, and say why Dependabot will probably not do the job for you.

**13.** (Added.) A refactor job records a program's output before the change and runs `git diff --exit-code -- golden/outputs.txt` after it. What does exit code 1 mean, what does exit code 0 prove, and what does it not prove?

**14.** (Added.) A scheduled job runs twice and the second run finds no diff against the base branch. With `peter-evans/create-pull-request`, a fixed `branch` and `delete-branch: true`, what happens, and which output tells you? Then: what happens if someone adds `branch-suffix: timestamp`?

**15.** (Added.) A team gives its agent a shell and adds `--disallowedTools "Bash(git push *)"` as the lock against pushing. Give one command that the rule does not stop, and say what the lesson recommends instead of relying on the rule.

**16.** (Added.) Describe the three-job layout (agent, verify, open-pr): the permissions and secrets each holds, how a change moves between them, and why the agent job cannot push (name the real reason, and say why the read-only workflow token is not it). Then name one thing about it that nobody has confirmed.

---

## Answers

**1.** Refactoring (changing how code is written, not what it does), documentation (keeping written explanations in step with the code) and migration (moving from an old way to a new way). All three should leave the behaviour of the program unchanged, so the existing tests can check the result.

**2.** `schedule` (cron) and `workflow_dispatch`. `workflow_dispatch` is the on-demand trigger, from the "Run workflow" button or `gh workflow run`. The button appears only if the file is on the default branch.

**3.** Automation mode. A `prompt` makes Claude run straight away without a mention. The trigger is whatever event the workflow has, such as `schedule` or `workflow_dispatch`. Without a `prompt` it is interactive mode and waits for `@claude`.

**4.** It cannot do much. It has no shell access and no GitHub API access until you grant tools with `--allowedTools` in `claude_args` or a `permissions.allow` rule in `settings`. The run ends without changing anything. This is mistake 3.

**5.** No. By default it commits to a branch and provides a link. A person must click the link and create the pull request. That is why an unattended job needs a separate step, such as `peter-evans/create-pull-request@v8`.

**6.** Shorthands such as `@daily` are not supported. Use five fields, for example `"30 3 * * *"`. Times are in UTC unless `timezone` is set, and runs may be delayed under load, for example at the top of the hour. Also, the file must be on the default branch, and in a public repository the schedule is disabled after 60 days without activity.

**7.** Order: checkout, agent, tests, pull request. The test step is the proof, and the agent is not an independent witness, because it wrote the change. A separate step is plain pipeline code that fails the job if tests fail, whatever the model says. (In this lesson's agent the tools do not even include a shell.)

**8.** By default Claude commits to a branch and provides a link, and does not create the pull request. The create-pull-request step found nothing to do, or was not there. Either open the pull request from Claude's branch yourself using the link, or restructure so that the edits stay in the workspace and a separate step opens the pull request. (The lesson did not confirm which happens in automation mode with file tools only, so check your run log.)

**9.** Pull requests made with the default `GITHUB_TOKEN` do not trigger `on: push` or `on: pull_request` workflows. Either keep the test step inside the job, or give create-pull-request a personal access token or a GitHub App token through its `token` input.

**10.** The reviewer is right. Tests check behaviour, and a docstring's truth is not behaviour. A wrong docstring passes. The design relies on a person reading the diff, which is why a human reviewer is required and auto-merge is never used. Reasons not to use an agent job, any two: the code has no tests (no proof step); the change is large or hard to undo; nobody will review the pull requests; the repository holds text from untrusted people and prompt injection has not been considered.

**11.** The default is 360 minutes, so a hung step could run for six hours. Set `timeout-minutes` to a value suited to the job (the lesson uses 15 and 10) on every job. It is one of four layers: turns, spend, time and overlap, each catching a different failure. (Mistake 15.)

**12.** Any two of: the undated ID `claude-sonnet-4-5` (the deprecations page says the retirement includes it); the parameters `temperature`, `top_p` and `top_k`, which are "Removed in API version `2026-10-21`" and return a 400. The recommended replacement for the dated ID is `claude-sonnet-5-5`, with retirement on November 30, 2026. The lesson's sources found no page saying Dependabot or Renovate change a model ID string in application code, so use a codemod or the agent job, and then run your evals.

**13.** Exit 1 means the regenerated output differs from the recording, so a person must decide whether the change was meant, and the workflow step fails. Exit 0 proves the output is unchanged for the inputs in the recording. It does not prove the code is correct, and it says nothing about inputs not in the recording (the lab's `>` versus `>=` slip passes when the boundary is not in the list). It also does not replace the test command or changed-line coverage.

**14.** The second run finds no diff, so no pull request is created and the action exits silently (summarised from its README). Where the base branch already contains the change, an open PR is closed, and `delete-branch: true` removes the branch if it has no active PR, on a run with no diff. The `pull-request-operation` output is `created`, `updated`, `closed` or `none`: here `none` or `closed`. With `branch-suffix: timestamp` every run gets a new branch and a new PR, so the update behaviour never applies and PRs pile up (mistake 16).

**15.** The rule does not stop `git -C . push origin main`, or `git -c push.default=current push origin main`. (Similarly `Bash(rm *)` does not stop `/bin/rm` or `bash -c 'rm -rf build/'`.) The docs say such a rule is not a security boundary around the program. The lesson's recommendation: give the agent no shell at all (`Read,Edit` only) and run tests in a later job; for enforcement that does not depend on command text use sandboxing or a PreToolUse hook.
**16.** `agent`: `contents: read` (and `id-token: write` for the action's default authentication), holds the model key, tools `Read,Edit`. It saves the change as a patch and uploads it as an artifact. `verify` (`needs: agent`): `contents: read`, no model key, downloads the patch, applies it, runs the tests, changed-line coverage and the output comparison. `open-pr` (`needs: verify`): `contents: write` and `pull-requests: write`, no model key, applies the patch and opens the pull request. The agent job cannot push because the agent has no shell or git tool (`--allowedTools "Read,Edit"`), so it has nothing to push with. The read-only workflow token is NOT the reason: the Claude GitHub App, which the action uses through `id-token: write`, probably has Contents read/write and Pull requests read/write (resources.md fact 9b), and `contents: read` on the workflow token does not take that away. That App token was not confirmed. The job that can push never runs a command the agent chose. Also not confirmed: the artifact input names, `git apply` and the history that `diff-cover` needs were not in the sources. This layout is derived from the per-job `permissions` and `needs` rules, and no source calls it the recommended one.
