# 13.5 Claude Code in a CI pipeline: refactoring, documentation and migration jobs

**Outcome:** you can build one scheduled or on-demand job that makes a change, proves it with tests and opens a pull request for a person to approve.

**Maturity:** **Emerging.** Scheduled CI jobs and review by pull request are established practice. Running an agent that changes code with nobody watching is newer. The action is on a stable `v1` tag with frequent patch releases, and its own docs warn about prompt injection and about defaults that will change. Treat every flag and default in this lesson as likely to change, and check it before you rely on it. (Maturity as stated in this topic's `resources.md`.)

**Cost note:** this topic calls a model, so each run has a small cost. A run in GitHub also uses GitHub Actions minutes. ([github-actions](https://code.claude.com/docs/en/github-actions))

**Approval rule for this topic:** this topic pushes files and opens pull requests. Use a throwaway or personal repository. Nothing is pushed, posted or published until you have said yes to it. Section 5.3 marks the exact point where you stop and decide.

---

## 1. Why this matters

**In the job description**

- **R4** — "Integrate Claude Code into CI/CD pipelines for code review, test generation, refactoring, documentation, and migration tasks." Topic 13.4 covered the first two: review and test generation. This lesson covers the last three: refactoring, documentation and migration.

**In real systems**

In 13.4 the agent read a change that a person made, and commented on it. Here the direction is reversed. The agent makes the change, and a person reads it.

That reversal matters. A review comment that is wrong costs a reader a minute. A code change that is wrong can break the product. So this lesson is mostly about the safety frame around the agent: a narrow task, narrow tools, a test step the agent does not control, and a pull request that only a person can merge.

Project 2 (topic 14.2) uses the job you design here.

---

## 2. Prerequisites

You need one earlier topic, and through it the topics it depends on.

- **13.4 Claude Code in a CI pipeline: code review and test generation.** You must be able to add the Claude Code GitHub Action to a workflow in automation mode, store the API key as a repository secret, write a least-privilege `permissions:` block, and set the run limits 13.4 teaches: `--max-turns`, `--max-budget-usd`, `timeout-minutes` and a `concurrency` group. 13.4 also set a permission mode and `--allowedTools` for the agent.

13.4 itself rests on these, which this lesson also uses:

- **13.2 CI pipeline basics.** Triggers, jobs, steps, pipeline secrets, and the fact that a failing step fails the build. (13.2 depends on 13.1, so branches and pull requests are assumed.)
- **3.5 Scripted runs.** Running Claude Code with `claude -p` and no person at the keyboard.
- **3.4 Settings, permission modes and permission rules.** Permission modes and allow rules.

The lab's local dry run also uses **1.6 Environment variables and secrets**: setting a key as an environment variable in your shell and never saving it to a file.

If any of these feel shaky, revise them first. This lesson recaps each one in a sentence, but does not re-teach it.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 The three kinds of job

These three plain-English definitions are the content team's wording. The docs in this topic's brief do not define the terms.

- **Refactoring** means changing how code is written without changing what it does. Renaming a function everywhere it is used is an example.
- **Documentation** jobs keep the written explanations in step with the code. Refreshing docstrings or a README is an example. (A **docstring** is the short description written at the top of a Python function.)
- **Migration** means moving code from an old way of doing something to a new way. Replacing calls to an old version of a library with calls to the new version is an example.

All three share one property that makes them good candidates for an agent in a pipeline. They are supposed to leave the behaviour of the program unchanged. So the existing tests can check the result.

*Content team's advice, not from the docs:* start with jobs that are small, mechanical and easy to undo. A rename. A docstring or README refresh. A library migration across a few files.

### 3.2 The action and its two modes (recap of 13.4)

The **Claude Code GitHub Action** is `anthropics/claude-code-action`. It runs Claude Code inside a repository's workflows. You use it as `anthropics/claude-code-action@v1`. ([github-actions](https://code.claude.com/docs/en/github-actions))

It has two modes. ([github-actions](https://code.claude.com/docs/en/github-actions))

- **Interactive mode.** You give no `prompt` input. Claude waits for someone to write the trigger phrase, which is `@claude` by default.
- **Automation mode.** You give a `prompt` input. Claude runs straight away without a mention. By default the results go to the workflow run log, not to a comment.

Scheduled and on-demand jobs use automation mode. Nobody is there to type `@claude`. ([github-actions](https://code.claude.com/docs/en/github-actions))

### 3.3 Two ways to start the job

A **trigger** is the event that starts a workflow (13.2). This lesson uses two. Once a trigger fires, a **runner** does the work. The runner is the machine GitHub provides to run the job. You name it with `runs-on` in the workflow. (Content team's wording.)

**`schedule`** starts the workflow at set times. You write the times in **cron** syntax: five fields that mean minute, hour, day of month, month and day of week. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

Facts about `schedule` you need to know: ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

- Shorthands such as `@daily` are not supported.
- Times are in UTC unless you set `timezone` to an IANA timezone name.
- It runs only on the latest commit of the default branch, and only if the workflow file exists there.
- The shortest interval is 5 minutes.
- Runs may be delayed when GitHub is busy, for example at the top of the hour.
- In a public repository, scheduled workflows are disabled automatically after 60 days with no repository activity.

**`workflow_dispatch`** starts the workflow when a person asks for it. This is the **on-demand** trigger. GitHub shows a "Run workflow" button, but only if the workflow file exists on the default branch. You can also start it from the command line with the `gh` tool, for example `gh workflow run run-tests.yml -f logLevel=warning -f tags=false`. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

A `workflow_dispatch` trigger can declare **inputs**: values the person fills in when they start the run. Inputs have types such as `choice`, `boolean` and `environment`. There is a maximum of 25 top-level inputs. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

### 3.4 The agent starts with no tools

In automation mode with a plain-text prompt, Claude has no shell access and no GitHub API access until you grant tools. You grant them with `--allowedTools` in the `claude_args` input, or with a `permissions.allow` rule in the `settings` input. ([github-actions](https://code.claude.com/docs/en/github-actions))

This is a good default. You add only what the job needs.

`claude_args` is the action input that passes command-line arguments to Claude Code. It accepts any CLI argument. Common ones are `--max-turns`, `--model`, `--mcp-config`, `--allowedTools` and `--debug`. ([github-actions](https://code.claude.com/docs/en/github-actions))

### 3.5 Claude does not open the pull request for you

By default Claude does not create pull requests. It commits to a branch and provides a link. The security doc says: "The user must click the link and create the PR themselves". Its push cannot update any other branch. ([security](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))

That default suits a person who is chatting with Claude in an issue. It does not suit a job that runs at 03:30 with nobody there. So an unattended job needs a separate step that opens the pull request. One option is another action, `peter-evans/create-pull-request@v8`. It takes the changes that earlier steps made in the workflow and opens a pull request from them. ([create-pr](https://github.com/peter-evans/create-pull-request))

### 3.6 The proof is a step the agent does not control

*Content team's advice, not from the docs.* This is the central design idea of the lesson.

The job has four parts, in this order:

1. Check out the code.
2. The agent edits files, with narrow tools, a turn limit and a time limit.
3. The workflow runs the project's own test command, as a separate step outside the agent.
4. Only if the tests pass, the workflow opens a pull request.

The test step is the proof. Do not accept the agent's own statement that the tests pass. The agent wrote the change, so it is not an independent witness. The test step is ordinary pipeline code from 13.2, and it does not depend on what the model says.

### 3.7 A person is the last gate

*Content team's advice, not from the docs:* never merge the pull request automatically. Require a human reviewer.

The security doc supports the same direction: it says branch protection on your default branch is still worth having. ([security](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md)) **Branch protection** is a repository setting that stops direct changes to a branch and can require a review first. (That definition is the content team's wording. The security doc does not define the term.)

### 3.8 What each kind of job needs under the hood (added 2026-11, deepening)

Section 3.1 only defined the three kinds of job. Here is the machinery each one uses. The split into three kinds is the content team's framing. The tools named below are what the sources support.

- **Documentation job.** The agent edits files with the `Read`, `Edit` and `Write` tools. A separate step then publishes the edits as a pull request. `peter-evans/create-pull-request` picks up changed tracked files, new untracked files, and commits made in the workflow that were not pushed. It respects `.gitignore`. ([create-pr](https://github.com/peter-evans/create-pull-request)) The action's own docs show a docs job that commits, but on a `pull_request` trigger with `paths` filters. It tells Claude to "Commit any documentation updates to this PR branch." That commits to an existing pull request branch. It is not a scheduled job and it opens no new pull request. ([solutions](https://github.com/anthropics/claude-code-action/blob/main/docs/solutions.md))
- **Refactoring job.** A deterministic **codemod** does the bulk of the change (section 3.9). The agent is optional.
- **Migration job.** For a known version bump, use a codemod or a dependency bot (section 3.11). Use the agent for the code changes the bump forces.

### 3.9 Codemods and AST tools: do mechanical changes without a model (added 2026-11, deepening)

A **codemod** is a small program that rewrites source code by a rule. An **AST** (abstract syntax tree) is the structure a tool builds when it reads code, so it can match code by shape and not by raw text. (Both definitions are the content team's wording.) A codemod changes only what its pattern matches, so its diff is predictable. It also uses no API tokens. That is the reason to prefer it for any change a pattern can describe. The sources do not measure how predictable an agent's edit is by comparison. That comparison is the content team's judgement. ([jscodeshift](https://github.com/facebook/jscodeshift), [ast-grep](https://ast-grep.github.io/guide/rewrite-code.html))

Three tools, by language. Pick one.

| Tool | Language | How you run it | Key facts |
|---|---|---|---|
| jscodeshift | JavaScript, TypeScript | `jscodeshift -t transform.js path` | "A toolkit for running codemods over multiple JavaScript or TypeScript files". It wraps recast to keep code style. `-t` names the transform file (default `./transform.js`). `-d` or `--dry` runs without writing. `-p` or `--print` prints the output. `--parser` is `babel` (default), `babylon`, `flow`, `ts` or `tsx`. `--extensions` defaults to `js`. A transform exports `function (fileInfo, api, options)` and returns the new source, or nothing to leave the file alone. |
| ast-grep | many languages | `ast-grep run --pattern 'foo' --rewrite 'bar' --lang python` | With no extra flag it prints a diff. `--interactive` asks before each change. `--update-all` or `-U` applies every change. A YAML rule runs with `ast-grep scan -r <rule-file> <target>` and may carry a `fix:` template. Meta variables such as `$X` and `$Y` are replaced by what they matched. |
| LibCST codemods | Python | `python3 -m libcst.tool codemod <module.ClassName> <path>` | "An abstraction on top of LibCST for performing large-scale changes to an entire codebase". Example from its tutorial: `python3 -m libcst.tool codemod convert_format_to_fstring.ConvertFormatStringCommand .`. `-x` loads any module as a codemod. Use `--help` for other flags; the tutorial page does not document them. |

Sources: [jscodeshift](https://github.com/facebook/jscodeshift), [ast-grep](https://ast-grep.github.io/guide/rewrite-code.html), [libcst](https://libcst.readthedocs.io/en/latest/codemods_tutorial.html). Install commands were not on the pages the brief read, so none are given here. Check each page.

**How the codemod joins the job.** Run it as a plain `run:` step before, or instead of, the agent step. Its edits sit in the workspace, so the test step and the pull request step see them in the same way. For a job that runs the codemod and then asks the agent to fix the residue, put the codemod first. The agent then starts from a smaller problem. *(Content team's design advice.)*

**Failure mode to expect.** A pattern that is too loose rewrites code it should not. That is why `--dry` (jscodeshift) and the default diff print (ast-grep) exist. Run them in the lab and read the diff before the job writes anything.

### 3.10 Proving that behaviour is preserved (added 2026-11, deepening)

Section 3.6 says the test step is the proof. A test run alone is a weak proof, because tests prove only what they test. Three separate gates make the proof stronger. The sources give each tool. Combining them into three gates is the content team's design.

1. **The project's own test command passes.** This is the gate from section 3.6.
2. **The changed lines are executed by tests.** `diff-cover` reports "the percentage of new or modified lines that are covered by tests". Run `pytest --cov --cov-report=xml`, then `diff-cover coverage.xml`. It compares against `origin/main` by default. Use `--compare-branch=origin/release` for another base. `diff-cover coverage.xml --fail-under=80` returns non-zero below 80 percent. `--html-report report.html` writes a report. ([diff-cover](https://github.com/Bachmann1234/diff_cover)) The 80 is the docs' example number, not a recommendation. The brief did not say how much git history the runner needs for `origin/main` to exist. Check that in the lab.
3. **Recorded outputs are unchanged.** A **characterization test** (also called a golden master test) "describes the actual behavior of an existing piece of software". You run the existing code on chosen inputs, record the outputs, and assert later versions give the same outputs. The term is credited to Michael Feathers. These tests "provide a safety net for... refactoring code that does not have adequate unit tests". They are change detectors: a person decides whether a detected change was meant. ([characterization-test](https://en.wikipedia.org/wiki/Characterization_test), a community source) To compare in a pipeline, use `git diff --exit-code`. It "exits with 1 if there were differences and 0 means no differences". `--quiet` implies `--exit-code`. ([git-diff](https://git-scm.com/docs/git-diff)) So: commit the recorded output file first, regenerate it after the change, and fail on any difference.

**What this proof cannot show.** The recorded outputs are only as good as the inputs you chose. They prove "unchanged on these inputs", not "correct". *(Content team's reasoning.)* For a refactor, do the recording in its own commit before the change. *(Content team's advice.)*

### 3.11 Library and model-version migrations; Dependabot and Renovate (added 2026-11, deepening)

**Dependency bots.** For a known version bump, a bot may be better than an agent.

- **Dependabot version updates.** The config file is `.github/dependabot.yml`. "The file must start with `version: 2`". `updates` is mandatory, with one entry per package manager. Each entry needs `package-ecosystem`, `directory` (or `directories`) and `schedule.interval`. `package-ecosystem: "github-actions"` covers the workflow files in `.github/workflows`. "If it finds outdated dependencies, it will raise pull requests against the default branch." `open-pull-requests-limit: 0` disables a package manager. ([dependabot](https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuring-dependabot-version-updates))
- **Renovate.** Described as "Automated dependency updates. Multi-platform and multi-language." It opens pull requests that update dependencies and lock files, and can schedule them. It is open source under AGPL-3.0-only. ([renovate](https://docs.renovatebot.com/)) The page the brief read did not name its config file or its first "onboarding" pull request, so this lesson does not describe them.
- **Do not let two bots write to the same branch.** *(Content team's advice.)* Give each its own branch and its own pull request.

**What a bot cannot do.** The brief found no page saying Dependabot or Renovate can change a Claude model ID string in your application code. So a model-ID bump is a code search-and-replace job. Use a codemod or the agent job.

**A worked case: model retirement.** Anthropic gives models a lifecycle. The states are Active, Legacy, Deprecated ("still functional but no longer recommended"; a replacement and a retirement date are given) and Retired ("Requests to retired models fail"). A retired model returns "404 `not_found_error`" on the Claude API. Anthropic gives "at least 60 days' notice before model retirement for publicly released models". ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))

As shown on that page on 2026-11-27, and the Sonnet row re-read on 2026-12-01 (recheck before you rely on it):

| Model ID | Status | Retirement | Recommended replacement |
|---|---|---|---|
| `claude-sonnet-4-5-20250929` | Retired (deprecated 2026-09-30, retired November 30, 2026) | November 30, 2026 | `claude-sonnet-5-5` |
| `claude-opus-4-5-20251101` | Deprecated 2026-11-23 | January 22, 2027 | `claude-opus-5-5` |
| `claude-sonnet-5-5`, `claude-opus-5-5` | Active | none listed | none |

The page also says the Sonnet 4.5 retirement includes `claude-sonnet-4-5`, "the same model's ID without a date". So a search must cover the dated and the undated string. The Opus 4.5 retirement likewise "includes `claude-opus-4-5`, the same model's ID without a date", so search for `claude-opus-4-5` as well as `claude-opus-4-5-20251101`. The page re-read on 2026-12-01 says the retired Sonnet 4.5 model is still available as a deprecated model on Amazon Bedrock (`bedrock-runtime`). That is a different platform, so the 404 above does not describe it. ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))

Three more points from the same page:

- **Finding usage.** Open the Claude Console Usage page, click Export, and read the CSV "broken down by API key and model". That finds which key still calls the old model. The page also links to "Migration guides". The brief did not open them. ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))
- **Parameters can ride along.** `temperature`, `top_p` and `top_k` are "Removed in API version `2026-10-21`" and return a 400 error. Earlier API versions return it when you set a non-default value on Claude 4.7 and later models. So a model-ID migration job must also search for these three parameters. ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))
- **Test first.** The page advises "thorough testing of your applications with the new models well before the retirement date". A new model can behave differently even when the swapped ID compiles, so run your evals as well as unit tests. *(The evals point is content team advice.)*

### 3.12 Idempotency, no-change runs and branch cleanup (added 2026-11, deepening)

A job is **idempotent** when running it twice leaves the same result as running it once. (Content team's wording.) A scheduled job needs this, because it runs again and again. `create-pull-request` gives you most of it. ([create-pr](https://github.com/peter-evans/create-pull-request))

| Situation | What happens | Setting that matters |
|---|---|---|
| Rerun, an open PR exists on the fixed branch | The PR is updated if necessary. If it needs no change, the action does nothing. | a fixed `branch` (default `create-pull-request/patch`) |
| Rerun, no diff with the base branch | No PR is created. The README says: "no pull request will be created and the action exits silently". | none |
| New changes on the base branch make an open PR unnecessary | The PR is automatically closed. With `delete-branch: true` the branch is deleted if it has no active PR, on the next run with no diff. | `delete-branch: true` |
| You set `branch-suffix` | Every run gets a new branch and a new PR. This is the opposite of the fixed-branch design. Values are `random`, `timestamp`, `short-commit-hash`. | `branch-suffix` |

Other facts: the output `pull-request-operation` is one of `created`, `updated`, `closed` or `none`. The outputs `pull-request-number` and `pull-request-url` also exist. `add-paths` limits what is committed. Unmatched changes are stashed and put back afterwards. ([create-pr](https://github.com/peter-evans/create-pull-request))

Two overlap guards from the workflow syntax doc: `concurrency` allows one run per group, and `cancel-in-progress: true` cancels the running one. `jobs.<job_id>.timeout-minutes` defaults to **360**, so set a lower value yourself. ([workflow-syntax](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions))

A dormancy trap: in a public repository a schedule is disabled after 60 days with no repository activity. A job that opens no PR on a quiet repository can go dormant without anyone noticing. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

*Content team's checklist for the lab:* a second run with no new upstream change gives `pull-request-operation: none`. A changed result updates the same PR. A merged PR leaves no branch behind. Two overlapping runs do not race. Keep a manual-only (`workflow_dispatch`) version until two dry runs have produced reviewable PRs.

*Caveat for the split design (section 5.4, 5.5):* the table describes what `create-pull-request` does when it runs. In the three-job split, a run where the agent changed nothing skips the `open-pr` job, so that step never runs. Then `pull-request-operation: none` is never printed and `delete-branch` cleanup does not happen on that run. Unverified until run.

### 3.13 The agent's shell, and what a Bash rule does not stop (added 2026-11, deepening)

Section 3.4 said the agent starts with no tools. The safe default for this lesson is to give it no shell, and to run the tests in a later job. Here is why, and what to do if you do grant a shell.

**Tool lists.** `--allowedTools` lists tools that "execute without prompting". To restrict which tools exist, use `--tools`. `--disallowedTools` with a bare name such as `"Edit"` removes the tool from Claude's context. A scoped rule such as `Bash(rm *)` leaves the tool and denies only matching calls. ([cli-reference](https://code.claude.com/docs/en/cli-reference))

**Rule syntax.** In a Bash rule `*` matches any text, spaces included. `Bash(npm run *)` allows `npm run build`. `Bash(ls *)` does not match `lsof`, because "The space before a trailing `*` is part of the rule". Put the `*` after the subcommand: `Bash(git log *)` allows only `git log`, and `Bash(git *)` allows every git command. ([permissions](https://code.claude.com/docs/en/permissions))

**Compound commands.** "The recognized command separators are `&&`, `||`, `;`, `|`, `|&`, `&`, and newlines. Every subcommand must be allowed for a compound command to run without a prompt". So `Bash(safe-cmd *)` does not allow `safe-cmd && other-cmd`. ([permissions](https://code.claude.com/docs/en/permissions))

**Wrappers.** `timeout`, `time`, `nice`, `nohup`, `stdbuf`, `command`, `builtin` and `noglob` are stripped before matching. Runners such as `npx`, `docker exec` and `devbox run` are not stripped. So `Bash(devbox run *)` matches `devbox run rm -rf .`. Write one rule per inner command. ([permissions](https://code.claude.com/docs/en/permissions))

**A rule is not a wall.** The docs say a deny or ask rule "isn't a security boundary around the program". `Bash(git push *)` stops `git push origin main`. It does not stop `git -C . push origin main` or `git -c push.default=current push origin main`. `Bash(rm *)` does not stop `/bin/rm` or `bash -c 'rm -rf build/'`. For enforcement that does not depend on command text, the page points to sandboxing and a PreToolUse hook. ([permissions](https://code.claude.com/docs/en/permissions))

**The consequence for tests.** Tests run code the agent just wrote. If the agent job is allowed `Bash(pytest *)`, that code runs with the agent job's token and secrets. The docs say nothing specific about this case. *(The consequence is the content team's reasoning.)* Also, the docs' own example `Bash(git:*)` allows every git subcommand, including a push attempt. ([solutions](https://github.com/anthropics/claude-code-action/blob/main/docs/solutions.md), [permissions](https://code.claude.com/docs/en/permissions))

So the choice is:

- **Safer default:** the agent has `Read,Edit` only. A later job runs the tests.
- **If the agent must iterate on failing tests:** give it only `Bash(<your test command> *)`, pass it no cloud secrets, and remember the Bash rule is not a sandbox.

**Unattended runs.** With `-p` and nobody to answer prompts, use `--permission-mode dontAsk`, or `--permission-prompts none` (version 2.1.259 or later). Anything that would prompt is denied. ([headless](https://code.claude.com/docs/en/headless)) Whether `dontAsk` is honoured inside the action stays unconfirmed (the 13.4 caveat).

---

## 4. Architecture and execution flow

### Diagram

```mermaid
flowchart TD
    A[Trigger: schedule cron OR workflow_dispatch] --> B[Runner starts the job]
    B --> C[Step 1: actions/checkout - code is copied to the runner]
    C --> D[Step 2: claude-code-action in automation mode]
    D --> E[Claude reads and edits files in the workspace<br/>tools limited by --allowedTools, turns by --max-turns]
    E --> F[Step 3: the project's own tests, run by the workflow]
    F -->|tests fail| G[Job fails. No pull request. Read the run log.]
    F -->|tests pass| H[Step 4: create-pull-request]
    H -->|no files changed| I[Nothing to propose]
    H -->|files changed| J[Pull request on a fixed branch]
    J --> K[A person reviews and decides: merge or close]
```

### The three trust levels

```text
Least trusted   Claude step        can only read and edit files in the workspace
More trusted    Test step          plain pipeline code; decides pass or fail
Most trusted    A person           the only one who can merge
```

Each level checks the one before it. This picture is the content team's summary of the design in section 3.6.

### Step by step

1. **The trigger fires.** Either the cron time arrives, or a person presses "Run workflow" or runs `gh workflow run`. A scheduled run uses the latest commit on the default branch. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))
2. **Concurrency is checked.** `concurrency` makes sure only one job or workflow in the same group runs at a time. ([workflow-syntax](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions))
3. **The job gets its permissions.** The `permissions` block sets what the workflow's built-in token, `GITHUB_TOKEN`, may do. Each permission is `read`, `write` or `none`. Any permission you do not list is `none`. ([workflow-syntax](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions))
4. **The code is checked out.** `actions/checkout@v6` copies the repository onto the runner. ([create-pr](https://github.com/peter-evans/create-pull-request))
5. **The Claude action checks who started the run.** GitHub attributes a scheduled run to a repository user, usually the person who last changed the workflow's `cron` line. The action rejects a bot actor unless it is listed in `allowed_bots`. Events that no user authors, such as `schedule`, skip the write-access check. ([github-actions](https://code.claude.com/docs/en/github-actions))
6. **Claude runs in automation mode.** It reads the `prompt`. It may use only the tools you granted. ([github-actions](https://code.claude.com/docs/en/github-actions))
7. **Claude edits files.** It stops when the task is done or when `--max-turns` is reached. ([github-actions](https://code.claude.com/docs/en/github-actions))
8. **The workflow runs the tests.** This is a normal `run:` step. As you learned in 13.2, a failing step fails the job, and the later steps do not run.
9. **The pull request step runs.** `peter-evans/create-pull-request@v8` opens a pull request from the changes made earlier in the workflow. ([create-pr](https://github.com/peter-evans/create-pull-request))
10. **A person reviews.** They read the diff and the test result, then merge or close.

One consequence of step 9 needs attention. A pull request created with the default `GITHUB_TOKEN` does **not** trigger `on: push` or `on: pull_request` workflows. ([create-pr](https://github.com/peter-evans/create-pull-request)) So the test pipeline you built in 13.2 will not run on this pull request by itself. That is a second reason to run the tests inside the job, in step 8.

### Does the action commit or push on a schedule run? (added 2026-11, deepening)

This question decides whether step 9 has anything to publish. Here is what the sources show, and where they stop.

**What the docs say.**
- By default "Claude doesn't create PRs. Instead, it pushes commits to a branch and provides a link to a pre-filled PR submission page." It "does not merge branches, rebase, force push, or perform other destructive git operations", and it is set to "Never push to branches other than where it was invoked (either its own branch or the PR branch)". The FAQ does not mention `schedule` or `workflow_dispatch`. ([faq](https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md))
- The only scheduled example in the action's docs ("Scheduled Repository Maintenance", `cron: "0 0 * * 0"` plus `workflow_dispatch`) asks Claude to create an issue and comment on PRs. It has `--allowedTools "Read,Bash(npm:*),Bash(gh issue:*),Bash(git:*)"` and no `gh pr create`. ([solutions](https://github.com/anthropics/claude-code-action/blob/main/docs/solutions.md), read through a summarising tool)
- No docs page says what branch a `schedule` or `workflow_dispatch` run commits to.

**What the source code seems to show** (read through a summarising tool, not line by line, so treat it as a lead). In `src/github/operations/branch.ts`, `setupBranch` tests only whether the event is a pull request. Any other event takes the "issue" path and runs `git checkout -b <newBranch>` locally. That file contains no push. In `src/modes/agent/index.ts`, agent mode picks `context.inputs.baseBranch || defaultBranch` and creates no tracking comment. It runs a human-actor check first "to prevent bot-triggered loops". The two files seemed to disagree about whether a branch is made, and that was not resolved. ([branch.ts](https://raw.githubusercontent.com/anthropics/claude-code-action/main/src/github/operations/branch.ts), [agent/index.ts](https://raw.githubusercontent.com/anthropics/claude-code-action/main/src/modes/agent/index.ts))

**Verdict: partly verified.** The action very probably does not publish a branch or PR by itself on a schedule run. That is supported by the documented defaults, by no scheduled example pushing anything, and by the code reading. **Not confirmed:** whether a `git push` that a prompt asks for would succeed on a schedule run. Nobody ran a workflow.

**What to do about it.** Design so that nothing depends on the action pushing. Give the agent no `git` tools. Let `create-pull-request` publish the edits, because it also picks up edits that are not committed or pushed. For a commit it makes itself, the repository must be checked out on a branch with a remote. ([create-pr](https://github.com/peter-evans/create-pull-request)) Then check the branch list in the lab, as section 5.2 asks.

**Inputs and outputs that control branches** (names and defaults from the action's `action.yml`). ([action.yml](https://raw.githubusercontent.com/anthropics/claude-code-action/main/action.yml))

- Inputs: `branch_prefix` (default `claude/`), `base_branch` (no default; falls back to the repository default branch), `branch_name_template` (default empty; variables such as `{{prefix}}`, `{{entityType}}`, `{{description}}`), `use_commit_signing` (default `"false"`), `ssh_signing_key` (takes precedence over `use_commit_signing`), `bot_id` (default `"41898282"`), `bot_name` (default `"claude[bot]"`), `display_report` (default `"false"`, shows the report in the Step Summary), `show_full_output` (default `"false"`, "may expose secrets in logs").
- Outputs: `conclusion` (`success` or `failure`), `execution_file`, `branch_name`, `github_token`, `structured_output` (only when `--json-schema` is in `claude_args`) and `session_id`. The action's usage doc reads the structured output as `fromJSON(steps.<id>.outputs.structured_output || '{}')`. The `|| '{}'` is needed because the output is empty when the action skips the run. ([usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))
- The usage doc says "The action runs Claude in auto mode by default." That is why the examples set `--permission-mode acceptEdits` themselves. User `claude_args` come last, so a `--permission-mode` there wins (from the code reading above, not line-verified). The `allowed_tools` input, `mode` and `direct_prompt` are deprecated. ([usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))

### A least-privilege job split (added 2026-11, deepening)

`permissions` can be set per job. The job-level key lets you "configure a different set of permissions for the `GITHUB_TOKEN` for each job". Permissions are adjusted "first at the workflow level and then at the job level". Jobs run in order with `needs`: a job "must complete successfully before this job will run". Data moves between jobs as artifacts (`actions/upload-artifact@v4`, `actions/download-artifact@v5`, "share data between jobs") or job outputs (at most 1 MB per job, 50 MB per workflow run). ([workflow-syntax](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions), [artifacts](https://docs.github.com/en/actions/using-workflows/storing-workflow-data-as-artifacts))

From those pieces the content team derives a three-job layout. Nothing in the sources calls it the recommended layout.

```mermaid
flowchart LR
    A[Job 1: agent<br/>contents: read<br/>model key, Read+Edit only] -->|patch artifact| B[Job 2: verify<br/>needs: agent<br/>tests, diff-cover, output check<br/>no model key]
    B -->|needs: verify| C[Job 3: open-pr<br/>contents: write, pull-requests: write<br/>no model key]
    C --> D[A person reviews]
```

- The agent job cannot push because the agent has no shell and no git tool: it is given `--allowedTools "Read,Edit"` and nothing else. **The read-only workflow token is not the reason.** The action authenticates as the Claude GitHub App (`id-token: write`), and the docs list that App with Contents read and write ("so Claude can modify repository files") and Pull requests read and write ("so Claude can create PRs and push changes"). The action's `action.yml` also lists a `github_token` output. So the App's token probably has write access whatever `contents: read` says on the workflow token. **That was not confirmed by a run.** Keep `contents: read` as least privilege, but rely on the missing tools. ([github-actions](https://code.claude.com/docs/en/github-actions), [action.yml](https://raw.githubusercontent.com/anthropics/claude-code-action/main/action.yml))
- The job that can push never runs a command the agent chose. It only applies a patch that already passed the tests.
- The verify job has no API key, so code under test cannot read it.

---

## 5. Small working example

The example is a weekly documentation job. It asks Claude to bring the docstrings in one file up to date. It then runs the tests and opens a pull request.

The file name `src/calc.py` and the test command are placeholders. Use your own repository's names in the lab.

### 5.1 Local dry run first (learning prototype)

Run the agent part on your own machine before you put it in a pipeline. Nothing leaves your computer except the model call. This route also works if you have no GitHub repository to spare. *(Offering a local dry run is the content team's advice.)*

```bash
# Run inside a sample repository, on a new branch (13.1).
claude -p "Update the docstrings in src/calc.py so they match what each
function does now. Change docstrings only. Do not change code or tests." \
  --permission-mode acceptEdits \
  --allowedTools "Read,Edit" \
  --max-turns 10 \
  --max-budget-usd 1.00 \
  --output-format json > run.json
echo "claude exit code: $?"

# The proof: your project's own test command, run by you, not by the agent.
python -m pytest
echo "test exit code: $?"
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the headless docs' form `claude -p "..." --allowedTools "Read"`. The prompt, the choice of flags and the test command are ours. Source: [headless](https://code.claude.com/docs/en/headless)

**What each important part does**

- `claude -p "<prompt>"` runs Claude Code non-interactively. The exit code is 0 on success and non-zero on failure. ([headless](https://code.claude.com/docs/en/headless))
- The prompt names one file and says what must not change. A narrow prompt gives a small diff that a person can review.
- `--permission-mode acceptEdits` approves file writes, and common filesystem commands such as `mkdir`, `touch`, `mv` and `cp`, without asking. Other shell commands still need an allow rule. ([headless](https://code.claude.com/docs/en/headless))
- `--allowedTools "Read,Edit"` grants tools by name. The list is comma-separated. ([github-actions](https://code.claude.com/docs/en/github-actions)) The headless page says listing `Read` and `Edit` lets Claude read and edit files without asking for permission, apart from reads from network paths. ([headless](https://code.claude.com/docs/en/headless)) Other jobs may need more tools. Test that in the lab. Start narrow and add only what a failed run shows is missing.
- `--max-turns 10` limits the number of turns. ([github-actions](https://code.claude.com/docs/en/github-actions))
- `--max-budget-usd 1.00` is a spending cap on this one run. It is the same flag and the same placeholder value that 13.4 uses. The headless page names it as a CLI cap. ([headless](https://code.claude.com/docs/en/headless)) The CLI reference says it stops the run "once estimated spend on API calls reaches this amount (print mode only)". The check uses a "client-side cost estimate, which can differ from your bill". Subagent spend counts. "Spend can pass the cap, so leave headroom". After the cap, spawning another subagent fails with `Budget limit reached`. Cap enforcement needs Claude Code v2.1.217 or later. `--max-turns` has "No limit by default". ([cli-reference](https://code.claude.com/docs/en/cli-reference)) How the cap behaves inside the action was not run by anyone (see section 10).
- `--output-format json` returns the result, the session ID and metadata as JSON. It includes `total_cost_usd`, which is a client-side estimate of the cost. Open `run.json` and read it. ([headless](https://code.claude.com/docs/en/headless))
- `echo "claude exit code: $?"` prints the exit code. Be careful: a failure inside the run, such as missing authentication, is printed as the result on stdout. So read `run.json` as well as the exit code. ([headless](https://code.claude.com/docs/en/headless))
- `python -m pytest` is the proof step. You run it. The agent has no shell tool here, so it could not run the tests even if it wanted to.

After this, look at the change with the Git commands from 13.1 before you trust it.

### 5.2 The workflow (learning prototype)

Save this as `.github/workflows/docs-refresh.yml`.

```yaml
name: Docs refresh
on:
  schedule:
    - cron: "30 3 * * 1"
  workflow_dispatch:
concurrency:
  group: docs-refresh
jobs:
  refresh:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    permissions:
      contents: write
      pull-requests: write
      id-token: write
    steps:
      - uses: actions/checkout@v6
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: |
            Update the docstrings in src/calc.py so they match what each
            function does now. Change docstrings only. Do not change code or tests.
          claude_args: |
            --max-turns 10
            --max-budget-usd 1.00
            --permission-mode acceptEdits
            --allowedTools "Read,Edit"
            --disallowedTools "Bash(git push:*)"
      - name: Prove it with the project's own tests
        run: |
          pip install pytest
          python -m pytest
      - name: Open a pull request for a person to review
        uses: peter-evans/create-pull-request@v8
        with:
          branch: claude/docs-refresh
          commit-message: "docs: refresh docstrings in src/calc.py"
          title: "Docs refresh (automated, needs human review)"
          body: "Made by a scheduled Claude Code job. Tests passed in the job run. Review before merging."
```

Not run by the content team — you will run and verify it in the lab.

Combined from two reference samples: the docs' scheduled automation-mode workflow ([github-actions](https://code.claude.com/docs/en/github-actions), section "Run on a schedule") and the basic usage of create-pull-request ([create-pr](https://github.com/peter-evans/create-pull-request)). What we changed: we added `workflow_dispatch`, `concurrency`, `timeout-minutes`, the checkout step, the test step and the pull request step. We raised `contents` to `write` and added `pull-requests: write`. We removed `--model` and replaced the docs' tool list with our own.

**What each important part does**

- `cron: "30 3 * * 1"` — minute 30, hour 3, any day of month, any month, day of week 1. Times are UTC unless you set `timezone`. We avoid minute 0 because runs may be delayed at the top of the hour. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))
- `workflow_dispatch:` — adds the on-demand trigger, so you can test without waiting for the schedule. The "Run workflow" button appears only once the file is on the default branch. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))
- `concurrency: group: docs-refresh` — only one run in this group at a time. Adding `cancel-in-progress: true` would cancel the run that is already going. ([workflow-syntax](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions))
- `timeout-minutes: 15` — a hard time limit on the job. The docs name workflow-level timeouts as a cost control. ([github-actions](https://code.claude.com/docs/en/github-actions)) The key name and the value 15 are the content team's choice. The default is 360 minutes ("The maximum number of minutes to let a job run before GitHub automatically cancels it. Default: 360"), so always set a lower value. ([workflow-syntax](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions))
- `permissions` — `id-token: write` is required for the action's default app authentication. ([github-actions](https://code.claude.com/docs/en/github-actions)) `contents: write` and `pull-requests: write` are what create-pull-request needs when it uses `GITHUB_TOKEN`. ([create-pr](https://github.com/peter-evans/create-pull-request)) Everything not listed is `none`. ([workflow-syntax](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions))
- `anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}` — reads the key from a repository secret. Never commit a key. ([github-actions](https://code.claude.com/docs/en/github-actions))
- No `github_token` input on the Claude step. The docs say that if you pass `github_token: ${{ secrets.GITHUB_TOKEN }}` to the Claude action you should remove it, so that it authenticates as the Claude GitHub App. ([github-actions](https://code.claude.com/docs/en/github-actions))
- `prompt:` — its presence switches the action to automation mode. ([github-actions](https://code.claude.com/docs/en/github-actions))
- `--max-turns 10` — limits turns, and so limits cost. ([github-actions](https://code.claude.com/docs/en/github-actions))
- `--max-budget-usd 1.00` — a cap on the estimated spend of one run, copied from 13.4 so that this job that changes code is not weaker than the review job. `1.00` is a placeholder, not a recommended value. `claude_args` accepts any CLI argument, and the CLI reference confirms the flag, but the GitHub Actions page does not list it. Whether the cap takes effect inside the action was not run by anyone. Check it in the lab. ([headless](https://code.claude.com/docs/en/headless), [cli-reference](https://code.claude.com/docs/en/cli-reference))
- `--permission-mode acceptEdits` — the security doc says "Auto mode is a review, not a boundary", and that for a strict allowlist you should use `--permission-mode acceptEdits` or `default`. ([security](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))
- `--allowedTools "Read,Edit"` — the agent can read and edit files. It has no shell and no GitHub tools, because we granted none. ([github-actions](https://code.claude.com/docs/en/github-actions))
- `--disallowedTools "Bash(git push:*)"` — a second lock. The security doc gives this rule as a way to stop pushes. ([security](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md)) The agent has no shell here anyway. The rule protects you on the day someone adds a shell tool.
- The test step — the `pip install pytest` line is there because a fresh runner is not guaranteed to have pytest (content team's judgement). The brief does not confirm that `ubuntu-latest` has a `python` command or lets `pip install` work with no setup step (see section 10). Replace both lines with your project's real install and test commands from 13.2. If the step fails, the job fails and the pull request step does not run. **Before you blame the agent, read the log: the failure may be the runner's Python setup, not the change.**
- `branch: claude/docs-refresh` — one fixed branch name. The default would be `create-pull-request/patch`. *Content team's advice:* a fixed branch plus `concurrency` makes repeated runs update one pull request instead of piling up new ones. The create-pull-request README documents the update part: "If a pull request already exists it will be updated if necessary." ([create-pr](https://github.com/peter-evans/create-pull-request)) Still watch it happen in the lab.
- `commit-message`, `title`, `body` — replace the defaults, which are `[create-pull-request] automated change` and `Changes by create-pull-request action`. A `body-path` input takes precedence over `body`. ([create-pr](https://github.com/peter-evans/create-pull-request))

**One thing this lesson could not confirm.** The design assumes that Claude's edits stay in the runner's workspace as uncommitted changes, where the test step and the pull request step can see them. That follows from giving the agent only file tools. But the security doc also says that by default Claude "commits to a branch and provides a link". ([security](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md)) The same doc says "Claude commits code changes to a new branch, or to the pull request's branch, through wrapper scripts in the action". With `prompt`, a run on an issue commits to `issue-N`, and a run on a pull request commits to that branch or to `pr-N`. It sets another branch with `CLAUDE_BRANCH` in the step's `env`. ([security](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md)) It does not say which branch a `schedule` run, with no issue or pull request, commits to, or whether it commits at all when only file tools are granted. The section "Does the action commit or push on a schedule run?" in part 4 gathers the rest of what is known: partly verified, probably no push, not confirmed by a run. Check it in the lab: after a run, look at the run log and the repository's branch list. If Claude pushed its own branch, the pull request step will find nothing to do, and you open the pull request from Claude's branch instead.

**What this prototype does not do**

- It does not cap the size of the diff.
- It does not put the cost or the test output in the pull request body.
- It does not mark the pull request as a draft or add a label.
- It does not make other workflows run on the pull request (see section 4, the `GITHUB_TOKEN` note).

Sections 5.4 to 5.6 and section 6 cover each of these.

### 5.3 Setup, and the point where you stop and approve

Setup facts: ([github-actions](https://code.claude.com/docs/en/github-actions), [create-pr](https://github.com/peter-evans/create-pull-request))

1. A GitHub repository where you have admin access. Use a throwaway or personal one.
2. The Claude GitHub App installed on it: https://github.com/apps/claude. The manual route is to install the app, add the secret (item 3) and add only the `docs-refresh.yml` file from 5.2. The quick route is `/install-github-app` from inside Claude Code. It works for github.com repositories only, and needs repository admin rights and the `gh` CLI. Be aware of what the quick route does. It stores a repository secret and pushes a branch with workflow files for you, and it adds its own workflow files (an `@claude` responder, and optionally a review workflow) that you can deselect. That push is covered by the approval step below, so do not run it before you have approved. Also, the app is granted more permissions than this job uses. The docs list Contents, Issues and Pull requests read/write as the ones the action relies on. (Quick-route behaviour as described in the Quick setup section of the [GitHub Actions page](https://code.claude.com/docs/en/github-actions); check the current page before you run it.)
3. A repository secret named `ANTHROPIC_API_KEY` holding a Claude Console API key. The alternative is `CLAUDE_CODE_OAUTH_TOKEN` from `claude setup-token`, passed to the `claude_code_oauth_token` input.
4. The repository setting under Settings > Actions > General > Workflow permissions must allow Actions to create pull requests.

**Stop here.** Up to this point everything can be done locally. The next actions leave your machine:

- pushing the workflow file to the default branch,
- starting a run, which may push a branch and open a pull request.

Do not do either until you have decided, explicitly, that this repository is one where that is acceptable. In a guided session, your tutor must have your approval before anything is pushed.

Then start it on demand rather than waiting for Monday:

```bash
gh workflow run docs-refresh.yml
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. Adapted from the docs' `gh workflow run run-tests.yml -f logLevel=warning -f tags=false`. We changed the file name and removed the `-f` inputs, because our workflow declares none. Source: [events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)

### 5.4 The split workflow, part 1: the agent job (added 2026-11, deepening)

This is the 5.2 job re-cut into three jobs (section 4, "A least-privilege job split"). The agent job has a read-only workflow token, no shell, a cap on the size of its diff, and a guard for the run that changes nothing. Learning prototype. Save it as `.github/workflows/docs-refresh-split.yml`.

```yaml
name: Docs refresh (split)
on:
  schedule:
    - cron: "30 3 * * 1"
  workflow_dispatch:
concurrency:
  group: docs-refresh
  cancel-in-progress: true
permissions:
  contents: read
jobs:
  agent:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    permissions:
      contents: read
      id-token: write
    outputs:
      changed: ${{ steps.cap.outputs.changed }}
    steps:
      - uses: actions/checkout@v6
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: "Update the docstrings in src/calc.py. Change docstrings only."
          claude_args: |
            --max-turns 10
            --max-budget-usd 1.00
            --permission-mode acceptEdits
            --allowedTools "Read,Edit"
      - name: No-change guard, cap the diff, save a patch
        id: cap
        run: |
          if [ -z "$(git status --porcelain --untracked-files=all)" ]; then
            echo "changed=false" >> "$GITHUB_OUTPUT"
            echo "agent changed nothing"
            exit 0
          fi
          LINES=$(git diff --numstat | awk '{a+=$1; d+=$2} END {print a+d+0}')
          echo "changed lines: $LINES"
          [ "$LINES" -le 300 ] || { echo "diff too big"; exit 1; }
          git diff > "$RUNNER_TEMP/change.patch"
          echo "changed=true" >> "$GITHUB_OUTPUT"
      - uses: actions/upload-artifact@v4
        if: steps.cap.outputs.changed == 'true'
        with:
          name: change
          path: ${{ runner.temp }}/change.patch
```

Not run by the content team — you will run and verify it in the lab.

Based on the docs' scheduled workflow and the per-job `permissions`, `needs` and artifact pieces in section 4. The `300` is a placeholder. The `awk` line is the content team's. The input names `name` and `path` of the artifact actions, `$RUNNER_TEMP`, the job `outputs:` key, `$GITHUB_OUTPUT` and the step `if:` expression were not in the brief, so check them on the action pages.

- `permissions: contents: read` at the top, and again in the job, limits the workflow's own `GITHUB_TOKEN`. It does **not** by itself stop a push. What stops the agent pushing is that it has no shell and no git tool (`--allowedTools "Read,Edit"`). `id-token: write` stays because the action's default app authentication needs it. That App is documented with Contents and Pull requests read/write, so its token probably can write. That was not confirmed. ([github-actions](https://code.claude.com/docs/en/github-actions))
- **The no-change guard.** `git status --porcelain --untracked-files=all` prints nothing when the workspace is clean. The step then writes `changed=false` to a step output, the job exposes it as `outputs.changed`, and the upload step is skipped. Without this guard an empty `git diff` writes an empty patch file. A later `git apply` of an empty patch may fail with an error. That is the content team's recollection of git's behaviour. It is **not in this topic's sources and not verified**. The git-apply page was not read, so the option `--allow-empty` is not used here. The guard avoids the question. The next section puts `if: needs.agent.outputs.changed == 'true'` on the verify and open-pr jobs.
- **`git diff` ignores untracked files.** A new file is neither counted by the `--numstat` cap nor carried in `change.patch`. It is silently dropped from the handover, so a cap built only on `git diff` can be bypassed by adding files. For the path and size check, use `git status --porcelain --untracked-files=all` (lab step 15 shows it). A job that must add files needs a different handover, for example uploading the changed files themselves as the artifact. That alternative was not verified, and the sources do not show one. This workflow suits edits to existing files only. ([git-diff](https://git-scm.com/docs/git-diff))
- `cancel-in-progress: true` cancels the running run when a new one starts in the same group. ([workflow-syntax](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions))
- `git diff --numstat` prints added and deleted lines per file. For a binary file it prints `-` twice. In `awk`, `-` counts as 0, so a binary change adds nothing to the total. Treat a binary change as a reason to stop. ([git-diff](https://git-scm.com/docs/git-diff)) `+0` makes `awk` print `0` when there is no diff.
- The cap lives inside the workflow file, not in a script in the repository. The agent edits the repository tree and could change a script kept there. (Content team's reasoning, from the "gate cannot protect itself" advice in this topic's notes.) If you keep the cap in a script, copy it before the agent step and run the copy.
- The patch is saved to the runner's temporary folder, not the workspace, so it is never committed by accident.

### 5.5 The split workflow, part 2: verify and open the pull request (added 2026-11, deepening)

Add these two jobs under `jobs:` in the same file. The verify job has no model key. The open-pr job is the only one with write permissions. Learning prototype.

```yaml
  verify:
    needs: agent
    if: needs.agent.outputs.changed == 'true'
    runs-on: ubuntu-latest
    timeout-minutes: 15
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v6
      - uses: actions/download-artifact@v5
        with:
          name: change
          path: ${{ runner.temp }}
      - run: git apply "$RUNNER_TEMP/change.patch"
      - name: Tests, then changed-line coverage
        run: |
          pip install pytest pytest-cov diff-cover
          python -m pytest --cov --cov-report=xml
          diff-cover coverage.xml --compare-branch=origin/main --fail-under=80
  open-pr:
    needs: [agent, verify]
    if: needs.agent.outputs.changed == 'true'
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: write
      pull-requests: write
    steps:
      - uses: actions/checkout@v6
      - uses: actions/download-artifact@v5
        with:
          name: change
          path: ${{ runner.temp }}
      - run: |
          git apply "$RUNNER_TEMP/change.patch"
          { echo "Automated. Tests and diff-cover passed."; git diff --shortstat; } > "$RUNNER_TEMP/body.md"
      - uses: peter-evans/create-pull-request@v8
        with:
          branch: claude/docs-refresh
          delete-branch: true
          draft: true
          labels: automated
          title: "Docs refresh (automated, needs human review)"
          body-path: ${{ runner.temp }}/body.md
```

Not run by the content team — you will run and verify it in the lab.

Combined from the create-pull-request README inputs and the per-job pieces in section 4. `git apply` (and what it does with an empty patch), the `path` input of `download-artifact`, `pip install diff-cover`, and how much git history the runner needs so that `origin/main` exists were not in the brief. Check each in the lab.

- `needs: agent` and `needs: verify` make each job wait until the one before it finished successfully. A failed test or a low coverage score stops the chain, so no pull request is made. `open-pr` lists `[agent, verify]` because it reads `needs.agent.outputs.changed`, and (content team's understanding, not in the brief) a job can read the outputs only of the jobs it names in `needs`. `jobs.<job_id>.if` stops a job unless the condition is met. ([workflow-syntax](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions))
- **A run with no change.** The agent job writes `changed=false`, both later jobs are skipped by their `if`, and the run ends green with no pull request. This is the job-level version of the "no diff" row in section 3.12. **Cost of the guard:** `create-pull-request` never runs on that run, so its no-diff behaviours do not happen either. The branch cleanup of `delete-branch: true` (and a `closed` or `none` result) needs the PR step to run. On a no-change run in this split design, a leftover `claude/docs-refresh` branch stays until a later run that has a change. This is derived from the README's description, not observed. Treat the whole no-change path as **unverified until you run it** (lab step 19 asks you to).
- `diff-cover ... --fail-under=80` exits non-zero below 80 percent changed-line coverage. The 80 is a placeholder. ([diff-cover](https://github.com/Bachmann1234/diff_cover))
- A docstring-only change has few executable changed lines, so this gate says little for it. The gate matters for refactor and migration jobs. *(Content team's reasoning.)*
- `delete-branch: true` removes the branch when there is nothing left to propose. `draft: true` opens the PR as a draft on creation only; `always-true` would also make updates drafts. `labels` and `body-path` set the label and body. ([create-pr](https://github.com/peter-evans/create-pull-request))
- `create-pull-request` commits untracked files too. That is why the patch and the body file sit in `$RUNNER_TEMP`, outside the workspace. ([create-pr](https://github.com/peter-evans/create-pull-request))
- The body holds the changed-file summary from `git diff --shortstat`. For the cost, the CLI's JSON output has `total_cost_usd`, and the action has `display_report: "true"` and an `execution_file` output. What is inside the execution file was not opened. Until you have checked, write the budget cap in the body and not a measured cost. ([headless](https://code.claude.com/docs/en/headless), [action.yml](https://raw.githubusercontent.com/anthropics/claude-code-action/main/action.yml))

### 5.6 Codemod first, and the model-ID migration search (added 2026-11, deepening)

A local sketch, run in a sample repository on a new branch. The case: `claude-sonnet-4-5-20250929` retired on November 30, 2026 (per the deprecations page as read on 2026-11-27; recheck the status, since a retired model returns 404). See section 3.11. Learning prototype.

```bash
# 1. Preview. With no apply flag, ast-grep prints a diff and writes nothing.
ast-grep run --pattern '"claude-sonnet-4-5-20250929"' \
  --rewrite '"claude-sonnet-5-5"' --lang python

# 2. Read the diff. Apply only if every change is wanted.
ast-grep run --pattern '"claude-sonnet-4-5-20250929"' \
  --rewrite '"claude-sonnet-5-5"' --lang python -U

# 3. The undated ID is retired too, and removed parameters can ride along.
grep -rnE "claude-sonnet-4-5|temperature|top_p|top_k" src/

# 4. Behaviour check: regenerate the recorded outputs, fail on any difference.
python record_outputs.py > golden/outputs.txt   # your own script (placeholder)
git diff --exit-code -- golden/outputs.txt
echo "outputs unchanged? exit code: $?"
```

Not run by the content team — you will run and verify it in the lab.

The `run`, `--pattern`, `--rewrite`, `--lang` and `-U` forms are from the ast-grep rewrite guide. The model IDs come from the deprecations page. The `grep` line, the quoting of the string patterns (whether ast-grep matches a string literal this way) and `record_outputs.py` are ours and unchecked. ([ast-grep](https://ast-grep.github.io/guide/rewrite-code.html), [deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations), [git-diff](https://git-scm.com/docs/git-diff))

- Step 1 is the safe look. Step 2 writes. Step 3 finds what a literal swap misses. Step 4 is gate 3 from section 3.10.
- After a swap, the agent is only needed for what the swap forces, for example removing a `temperature` argument that now returns a 400.
- Then run your project's evals, not only unit tests. *(Content team's advice.)*

---

## 6. Real-world use

A production job keeps the same four parts. The differences are in the guards around them.

**Keeping the change small** *(content team's advice)*

- Pick small, mechanical, reversible jobs first.
- Cap the size of the diff, and fail the job above a limit. A person cannot review a change that touches 200 files.

**Making the pull request easy to judge** *(content team's advice)*

- Put the test output and the cost (`total_cost_usd`) in the pull request body.
- Open the pull request as a draft or with a label, so reviewers can tell it was made by a job.
- Require a human reviewer through branch protection. Never auto-merge.

**Controlling cost**

The docs name these controls: `--max-turns` in `claude_args`, workflow-level timeouts, GitHub concurrency controls, and a concise `CLAUDE.md`. The headless page also names `--max-budget-usd` as a CLI spending cap. The 5.2 workflow uses it, with the same placeholder `1.00` as 13.4, as a cap on one run. Use all the layers together, as in 13.4. Each run uses GitHub Actions minutes plus API tokens. ([github-actions](https://code.claude.com/docs/en/github-actions), [headless](https://code.claude.com/docs/en/headless))

**Giving the agent the house rules**

A `CLAUDE.md` in the repository root sets the style, rules and patterns Claude follows. Claude reads it on every run, so keep it short. ([github-actions](https://code.claude.com/docs/en/github-actions))

**Security**

- **Prompt injection.** The security doc warns: "Beware of potential hidden markdown when tagging Claude on untrusted content". ([security](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md)) A scheduled job reads whatever is in the repository. If outside contributors can put text there, treat that text as untrusted.
- **Auto mode is not a wall.** "Auto mode is a review, not a boundary". For a strict allowlist use `--permission-mode acceptEdits` or `default`. ([security](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))
- **Branch protection** on the default branch. ([security](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))
- **Commit signing.** Commits made by Claude are unsigned by default. `use_commit_signing: true` is an option. ([security](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))
- **Secrets.** For a secret shared across repositories, the docs recommend an API key. An OAuth token is tied to the subscription of the person who ran `claude setup-token`. ([github-actions](https://code.claude.com/docs/en/github-actions))

**Getting CI to run on the pull request**

A pull request created with the default `GITHUB_TOKEN` does not trigger `on: push` or `on: pull_request` workflows. To get them, give create-pull-request a personal access token (PAT) or a GitHub App token through its `token` input. ([create-pr](https://github.com/peter-evans/create-pull-request))

**Unattended command-line runs**

Teams that call `claude -p` directly, instead of through the action, have these options. ([headless](https://code.claude.com/docs/en/headless))

- `--bare` skips auto-discovery of hooks, skills, plugins, MCP servers, auto memory and `CLAUDE.md`. The docs call it the recommended mode for scripted calls, and say it will become the default for `-p` later. Bare mode needs `ANTHROPIC_API_KEY`. It never reads OAuth or the keychain. Note that it skips `CLAUDE.md`, so the house rules above do not apply in that mode.
- `--permission-mode dontAsk` denies every call that would prompt. It is meant for locked-down CI.
- `--permission-prompts none` (version 2.1.259 or later) denies anything that would prompt. It is meant for unattended runs such as scheduled jobs.
- `--json-schema` with `--output-format json` puts data that matches your schema in `structured_output`. If the run ends without valid output, the field is absent. So check that it exists.

### Mechanisms for keeping the change small and reviewable (added 2026-11, deepening)

Earlier this section gave advice only. Here are the mechanisms.

**Diff size.** `git diff --numstat` gives added and deleted lines per file. `--shortstat` gives only the total line. `--name-only` lists changed paths. ([git-diff](https://git-scm.com/docs/git-diff)) Section 5.4 sums `--numstat` and fails above a limit. A path check can use `--name-only` to fail if any file outside the allowed folders changed. Run any gate from a copy the agent could not edit, or put it inline in the workflow. (Content team's advice.)

**One run's cost.** `--max-turns` limits turns (print mode only, no limit by default). `--max-budget-usd` stops the run at an estimated spend. It is a client-side estimate, spend can pass it, and it needs v2.1.217 or later. ([cli-reference](https://code.claude.com/docs/en/cli-reference)) Add the job's `timeout-minutes` and the `concurrency` group. Each layer catches a different failure: too many turns, too much spend, a hung step, overlapping runs.

**What goes in the PR body** *(content team's list)*: the changed-file summary (`--shortstat`), the test result, the diff-cover score, the cost or at least the budget cap, and the run URL. Mark the PR as automated and add a label. `body`, `body-path`, `labels`, `reviewers` and `draft` are `create-pull-request` inputs. ([create-pr](https://github.com/peter-evans/create-pull-request))

### Batching a large migration (added 2026-11, deepening)

One PR that touches a whole codebase cannot be reviewed. Split by directory or module. A matrix runs one job per combination: `jobs.<job_id>.strategy.matrix`. `strategy.fail-fast` controls whether one failure cancels the others. `strategy.max-parallel` caps how many jobs run at once. `matrix.include` adds combinations and `matrix.exclude` removes them. ([matrix](https://docs.github.com/en/actions/using-jobs/using-a-matrix-for-your-jobs))

```yaml
jobs:
  migrate:
    strategy:
      fail-fast: false
      max-parallel: 2
      matrix:
        slice: [src/api, src/db, src/cli]
```

Not run by the content team — you will run and verify it in the lab.

Learning prototype. The `matrix` block shape is from the GitHub docs. The key names `fail-fast` and `max-parallel` are named on that page, but their example lines were not in the brief, so the values and slice names are ours. Check them in the lab. ([matrix](https://docs.github.com/en/actions/using-jobs/using-a-matrix-for-your-jobs))

**Worked example: how a slice reaches the job, and how progress is recorded (added 2026-11, deepening).** The block above only declares slices. This one uses them. Each matrix entry has a `path` (what the prompt names) and a `slug` (a branch-safe name, so there is no `/` to sanitise). Each slice gets its own `concurrency` group and its own `branch`. A marker file `migration-progress/<slug>.done` records a finished slice. Learning prototype.

```yaml
  migrate:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    permissions: {contents: write, pull-requests: write, id-token: write}
    concurrency:
      group: migrate-${{ matrix.slug }}
    strategy:
      fail-fast: false
      max-parallel: 2
      matrix:
        include:
          - {path: src/api, slug: api}
          - {path: src/db, slug: db}
    steps:
      - uses: actions/checkout@v6
      - id: done
        run: test -f "migration-progress/${{ matrix.slug }}.done" && echo "skip=true" >> "$GITHUB_OUTPUT" || true
      - if: steps.done.outputs.skip != 'true'
        uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: "In ${{ matrix.path }} only, replace old_http.get calls with new_http.get_json. Change no other path."
          claude_args: |
            --max-turns 10
            --max-budget-usd 1.00
            --permission-mode acceptEdits
            --allowedTools "Read,Edit"
      - id: guard
        if: steps.done.outputs.skip != 'true'
        run: |
          if git status --porcelain --untracked-files=all | grep -qE '^.. ${{ matrix.path }}/'; then
            mkdir -p migration-progress && touch "migration-progress/${{ matrix.slug }}.done"
            echo "changed=true" >> "$GITHUB_OUTPUT"
          fi
      - if: steps.guard.outputs.changed == 'true'
        run: python -m pytest
      - id: cpr
        if: steps.guard.outputs.changed == 'true'
        uses: peter-evans/create-pull-request@v8
        with:
          branch: claude/migrate-${{ matrix.slug }}
          title: "Migrate ${{ matrix.path }} (automated, needs human review)"
      - run: echo "slice=${{ matrix.slug }} operation=${{ steps.cpr.outputs.pull-request-operation || 'skipped' }}"
```

Not run by the content team — you will run and verify it in the lab.

What each part does, and what is verified:

- **Why this example is a single job.** It holds the model key beside `contents: write` and `pull-requests: write`, which section 4 says to avoid. It is one job for brevity. It repeats the one-job trade-off from section 7. A production version would apply the three-job split from section 5.4 and 5.5 to each slice. `--max-budget-usd 1.00` is a placeholder value, added so this example obeys common mistake 11. The test step also has no install line. Installing your test dependencies before `python -m pytest` is a placeholder you must fill in, as in section 5.2.
- `matrix.include` adds combinations, so each entry carries two values. This is named on the matrix page. ([matrix](https://docs.github.com/en/actions/using-jobs/using-a-matrix-for-your-jobs)) **Not verified in the brief:** the `${{ matrix.slug }}` expression itself, and whether the job-level `concurrency` key may read the `matrix` context. The matrix page as returned showed only a `matrix` block (`version: [10, 12, 14]`), not how to read a value. Check GitHub's contexts reference before you rely on either. If `concurrency` cannot read `matrix`, the fixed-branch design still stops duplicate PRs per slice, but two runs of the same slice could race.
- The slice name reaches the prompt and the `branch` by plain text substitution. The values are ours and fixed in the file. Never fill a prompt or a `run:` line from text an outsider can write. The slug has no `/`, so the branch is `claude/migrate-api`. If you build a slug from a path in a script, `tr '/' '-'` does the swap. That command is the content team's, not from the sources.
- **Progress, way 1: a marker file in the pull request.** The slice's PR adds `migration-progress/api.done`. Merging the PR records the slice as done. The next run's first step finds the file and skips the slice. This is the content team's design. `create-pull-request` commits untracked files, so the marker joins the PR. ([create-pr](https://github.com/peter-evans/create-pull-request)) One file per slice means two slice PRs never edit the same line. Its weakness: a slice is "done" only after a person merges, so an unmerged slice is re-run and updates its open PR. The marker is created in the `guard` step, and only when `git status --porcelain --untracked-files=all` lists a path under the slice (the same no-change idea as section 5.4). If the agent changed nothing, for example because it hit `--max-turns` or the budget cap, there is no marker, no test step and no PR. If the tests then fail, the job fails, the PR step never runs, and the marker is thrown away with the runner. So a marker only reaches the repository inside a PR that has a real change under the slice and whose tests passed. Passing tests still prove only what they test. A reviewer should reject a PR whose only change is the marker file. The guard is the content team's design, not from the sources. `$GITHUB_OUTPUT`, the `if:` step condition and the `grep` pattern are not in the brief.
- **Progress, way 2: read the output per slice.** The last step prints `pull-request-operation` (`created`, `updated`, `closed` or `none`). A step that was skipped has an empty output, so the example prints `skipped`. This shows the state of one run in its log. It does not remember anything for the next run. ([create-pr](https://github.com/peter-evans/create-pull-request))
- Not covered: a tracking issue that a job updates, and collecting results from all matrix jobs into one summary. The sources opened here do not show a verified way to do either, so this lesson does not teach them.

Then, as the content team advises: keep `max-parallel` small, open one PR per slice (give each slice its own `branch` value), and keep a record of the slices done (the marker files above). Do not let two slices touch the same files. The 256-job limit of a matrix was asked for, but the page the brief read did not state it, so it is not given here. Job outputs are capped at 1 MB per job and 50 MB per workflow run. Artifacts carry larger data, and `retention-days` "cannot exceed the retention limit set by the repository, organization, or enterprise". ([workflow-syntax](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions), [artifacts](https://docs.github.com/en/actions/using-workflows/storing-workflow-data-as-artifacts))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Tests prove only what they test.** A passing test step shows that the tested behaviour did not change. It says nothing about code that has no tests. The human review covers part of that gap. A docstring job is the clearest case: tests do not check that a docstring is true, so a person must read it. *(Content team's reasoning.)*
- **Schedules are approximate.** Runs may be delayed, and in a public repository the schedule is disabled after 60 days without activity. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))
- **Every run costs money**, whether or not it produces a change. ([github-actions](https://code.claude.com/docs/en/github-actions))
- **The pull request does not trigger other workflows** when it is made with the default `GITHUB_TOKEN`. ([create-pr](https://github.com/peter-evans/create-pull-request))
- **This area changes fast.** For example, when the action left beta, `@beta` became `@v1`, `mode` was removed, `direct_prompt` became `prompt`, options such as `max_turns` and `model` moved into `claude_args`, and `custom_instructions` became `--append-system-prompt`. ([github-actions](https://code.claude.com/docs/en/github-actions)) Expect more changes like this. Old blog posts will show the old names.

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| Interactive mode: a person writes `@claude` in an issue or pull request | A person starts each change and sees the result at once. Claude commits to a branch and gives a link, and the person opens the pull request. ([github-actions](https://code.claude.com/docs/en/github-actions), [security](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md)) | Not unattended. Nothing happens unless someone asks. |
| `claude -p` in your own script or another CI system | No dependency on the GitHub Action. Full control of flags such as `--bare` and `--permission-prompts none`. ([headless](https://code.claude.com/docs/en/headless)) | You build the branch, commit and pull request steps yourself. |
| On-demand only (`workflow_dispatch`, no `schedule`) | A run happens only when a person asks, so cost is predictable. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)) | Someone has to remember to run it. |
| A plain script with no model | Repeatable and free of model cost, for changes that follow an exact rule. | Cannot handle changes that need judgement. *(Content team's judgement, not from the docs.)* |

**When not to use an agent job** *(content team's advice)*

- When the code has no tests. The job would have no proof step.
- When the change is large or cannot be undone easily.
- When nobody will review the pull requests. Unreviewed pull requests pile up and cost money for nothing.
- When the repository contains text from people you do not trust and you have not thought about prompt injection. ([security](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))

### Added trade-offs (added 2026-11, deepening)

| Choice | Option A | Option B | How to decide |
|---|---|---|---|
| Who makes the edit | Codemod: predictable diff, no tokens ([jscodeshift](https://github.com/facebook/jscodeshift), [ast-grep](https://ast-grep.github.io/guide/rewrite-code.html)) | Agent: can handle changes a pattern cannot express | Use a codemod for any change a pattern describes. Use the agent for the residue. (Content team's judgement; no source measures it.) |
| Who bumps a dependency | Dependabot or Renovate ([dependabot](https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuring-dependabot-version-updates), [renovate](https://docs.renovatebot.com/)) | Agent or codemod | Bots for known version bumps. A model-ID string in code is not something the brief found them able to change. |
| Does the agent have a shell | No shell, tests in a later job (safer default) | Only `Bash(<test command> *)` so it can iterate | Tests run code the agent wrote. A Bash rule is not a sandbox. ([permissions](https://code.claude.com/docs/en/permissions)) |
| One job or three | One job: simple (section 5.2) | Three jobs: the pushing job never runs agent-chosen commands | Use three when the repository matters. The cost is more YAML and artifact handling. |
| One PR or many | One PR per run | One PR per slice (matrix) | Many slices means many PRs; each stays reviewable. |

More limits to know:

- **Bash rules leak.** `Bash(git push *)` does not stop `git -C . push origin main`. Sandboxing or a PreToolUse hook enforces independent of text. ([permissions](https://code.claude.com/docs/en/permissions))
- **Three proofs are still not proof of correctness.** The test command, diff-cover and recorded outputs show "no detected change on what is checked". ([characterization-test](https://en.wikipedia.org/wiki/Characterization_test))
- **Not proven by anyone.** That the action pushes nothing on a schedule run; that `--max-budget-usd` stops a run inside the action; that `dontAsk` works inside the action; the contents of `execution_file`. Treat these as to-check items.
- **Coverage on docstring edits.** Changed-line coverage is a weak gate when the change has no executable lines.

---

## 8. Common mistakes

**1. Expecting Claude to open the pull request**

- *How to spot it:* the run succeeds, but there is no pull request. There may be a branch and a link in the log.
- *How to fix it:* by default Claude commits to a branch and provides a link; it does not create pull requests. Add a separate pull request step. ([security](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md), [create-pr](https://github.com/peter-evans/create-pull-request))

**2. Trusting the agent's word that tests pass**

- *How to spot it:* the workflow has no `run:` step that runs the tests. The only evidence is a sentence in Claude's output.
- *How to fix it:* run the project's own test command as a separate step, between the agent step and the pull request step. *(Content team's advice.)*

**3. Granting no tools, or too many**

- *How to spot it:* with none, the run ends without changing anything, because a plain-text prompt starts with no shell or GitHub API access. With too many, the allow list has broad entries nobody can justify.
- *How to fix it:* grant the smallest set with `--allowedTools`, and add one tool at a time when a failed run shows it is needed. ([github-actions](https://code.claude.com/docs/en/github-actions))

**4. A careless `*` in a permission rule**

- *How to spot it:* a rule such as `Bash(git diff*)`. It also matches `git diff-index`.
- *How to fix it:* put a space before the `*`: `Bash(git diff *)`. ([headless](https://code.claude.com/docs/en/headless))

**5. Missing workflow permissions**

- *How to spot it:* the action fails to authenticate, or the push or the pull request is refused.
- *How to fix it:* set `id-token: write`, `contents: write` and `pull-requests: write`. Also allow Actions to create pull requests under Settings > Actions > General > Workflow permissions. ([github-actions](https://code.claude.com/docs/en/github-actions), [create-pr](https://github.com/peter-evans/create-pull-request))

**6. The schedule never fires, or there is no "Run workflow" button**

- *How to spot it:* the workflow file is on a feature branch only. Or the cron line uses `@daily`. Or the repository is public and has been quiet for 60 days.
- *How to fix it:* merge the file to the default branch, write five cron fields, and re-enable the workflow if GitHub disabled it. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

**7. The job runs at the wrong time**

- *How to spot it:* the run starts several hours away from the time you meant, or some minutes late.
- *How to fix it:* cron times are UTC unless you set `timezone`. Runs may also be delayed under load, so avoid the top of the hour. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

**8. A scheduled run is rejected because of who "ran" it**

- *How to spot it:* on-demand runs work, but scheduled runs are rejected by the action. The person who last edited the `cron` line is a bot account.
- *How to fix it:* GitHub attributes a scheduled run to a repository user, usually whoever last changed the `cron`. The action rejects a bot actor unless it is in `allowed_bots`. Have a human user make the cron change, or list the bot. ([github-actions](https://code.claude.com/docs/en/github-actions))

**9. Expecting the 13.2 pipeline to run on the new pull request**

- *How to spot it:* the pull request shows no checks at all.
- *How to fix it:* pull requests made with the default `GITHUB_TOKEN` do not trigger `on: push` or `on: pull_request` workflows. Keep the test step inside the job, or use a PAT or GitHub App token. ([create-pr](https://github.com/peter-evans/create-pull-request))

**10. Passing `github_token` to the Claude action**

- *How to spot it:* the Claude step has `github_token: ${{ secrets.GITHUB_TOKEN }}`, and workflows are not triggered by its commits.
- *How to fix it:* remove that input so the action authenticates as the Claude GitHub App. ([github-actions](https://code.claude.com/docs/en/github-actions))

**11. No limits on a job nobody watches**

- *How to spot it:* no `--max-turns`, no `--max-budget-usd`, no timeout, no `concurrency`. Runs overlap, or one run goes on for a long time.
- *How to fix it:* set all four. These are the cost controls the docs name. ([github-actions](https://code.claude.com/docs/en/github-actions), [workflow-syntax](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions))

**12. A pile of duplicate pull requests**

- *How to spot it:* a new pull request appears after every scheduled run.
- *How to fix it:* use one fixed `branch` name and a `concurrency` group. The create-pull-request README documents that an existing pull request "will be updated if necessary". ([create-pr](https://github.com/peter-evans/create-pull-request)) Using `concurrency` for this is the content team's advice. Still observe the behaviour in the lab.

**13. Copying an old example**

- *How to spot it:* the workflow uses `@beta`, `mode`, `direct_prompt`, `max_turns` as an input, or `custom_instructions`.
- *How to fix it:* use `@v1`, remove `mode`, rename `direct_prompt` to `prompt`, move CLI options into `claude_args`, and use `--append-system-prompt`. ([github-actions](https://code.claude.com/docs/en/github-actions))

**14. Pushing before deciding**

- *How to spot it:* the workflow file is already on a shared or work repository, and nobody chose that.
- *How to fix it:* practise on a throwaway repository, and make the approval in section 5.3 an explicit step. *(Rule for this topic.)*

**15. Leaving the job timeout at its default (added 2026-11, deepening)**

- *How to spot it:* no `timeout-minutes`. A hung step runs for up to 360 minutes.
- *How to fix it:* set `timeout-minutes` on every job. The default is 360. ([workflow-syntax](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions))

**16. Using `branch-suffix` and getting a new PR every week (added 2026-11, deepening)**

- *How to spot it:* a pile of PRs, each on a branch with a random, timestamp or hash suffix.
- *How to fix it:* remove `branch-suffix`, use one fixed `branch`, and add `delete-branch: true`. ([create-pr](https://github.com/peter-evans/create-pull-request))

**17. Leaving helper files in the workspace (added 2026-11, deepening)**

- *How to spot it:* the PR contains `change.patch`, `body.md` or `coverage.xml`.
- *How to fix it:* `create-pull-request` commits untracked files and respects `.gitignore`. Write helper files to `$RUNNER_TEMP`, delete them, or list them in `.gitignore`. Use `add-paths` to limit what is committed. ([create-pr](https://github.com/peter-evans/create-pull-request))

**18. A gate the agent can edit (added 2026-11, deepening)**

- *How to spot it:* the diff cap or path check is a script in the repository, run from the tree the agent changed.
- *How to fix it:* put the check inline in the workflow, or run a copy made before the agent step. (Content team's advice.)

**19. Trusting a Bash allow rule as a wall (added 2026-11, deepening)**

- *How to spot it:* a rule like `Bash(git push *)` or `Bash(rm *)` is the only guard. Or `Bash(git:*)` is granted "just for commits".
- *How to fix it:* those rules do not match `git -C . push`, `/bin/rm` or `bash -c '...'`. Give the agent no shell, or use sandboxing or a PreToolUse hook. Write one rule per inner command, because runners such as `npx` are not stripped. ([permissions](https://code.claude.com/docs/en/permissions))

**20. Swapping a model ID and nothing else (added 2026-11, deepening)**

- *How to spot it:* the PR changes only the model string. Calls then fail with a 400 for `temperature`, `top_p` or `top_k`, or a retired model returns 404 `not_found_error`.
- *How to fix it:* search for the dated and undated IDs and for the three parameters, run your evals, and test well before the retirement date. ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))

**21. Believing Dependabot will bump your model ID (added 2026-11, deepening)**

- *How to spot it:* a retiring model ID is hard-coded and no bot PR appeared.
- *How to fix it:* the brief found no page saying either bot changes a model ID string in application code. Use a codemod or the agent job. ([dependabot](https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuring-dependabot-version-updates), [renovate](https://docs.renovatebot.com/))

**22. A scheduled job that quietly goes dormant (added 2026-11, deepening)**

- *How to spot it:* in a public repository, no runs for weeks, and no PRs because nothing changed.
- *How to fix it:* scheduled workflows are disabled after 60 days without repository activity. Check the Actions tab and re-enable. ([events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Walk through one run of the docs-refresh job, from the cron time arriving to a person clicking merge. For each step, say who or what does the work, and what stops the run if something goes wrong.
2. The agent could be given a shell tool and told to run the tests itself. Why does this lesson run the tests in a separate step instead? And what does a passing test step still fail to prove for a documentation job?
3. By default, who opens the pull request when Claude makes a change, and why does that default not work for a scheduled job? Then explain why your 13.2 test pipeline may not run on the pull request this job opens, and name one way to deal with that.

Added prompts (added 2026-11, deepening). Answer these too.

4. A teammate asks you to refactor 40 files from an old function name to a new one. Would you use the agent, a codemod, or both? Name the tool you would choose for your language, and say what you would read before anything is written.
5. Describe the three-job layout (agent, verify, open-pr). For each job, say which permissions and secrets it holds, and why the agent job cannot push (give the real reason, and say why the read-only workflow token is not it). Then say what is still not confirmed about it, and what happens on a run where the agent changes nothing.
6. Your scheduled job runs a second time and nothing upstream changed. What should happen, and which setting or output shows it? Then explain what the three proofs (tests, changed-line coverage, recorded outputs) show, and what they still do not show.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Claude Code GitHub Actions — https://code.claude.com/docs/en/github-actions
- Run Claude Code programmatically (headless) — https://code.claude.com/docs/en/headless
- claude-code-action security doc — https://github.com/anthropics/claude-code-action/blob/main/docs/security.md
- GitHub events that trigger workflows — https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
- peter-evans/create-pull-request — https://github.com/peter-evans/create-pull-request
- Workflow syntax (concurrency, permissions) — https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions

Versions recorded in the brief on 2026-11-25: `anthropics/claude-code-action@v1` (latest numbered release listed v1.0.290), `actions/checkout@v6`, `peter-evans/create-pull-request@v8`. Added 2026-11-27: `actions/upload-artifact@v4` and `actions/download-artifact@v5` (as shown on GitHub's artifact page), API version `2026-10-21`, and the model status table as read that day.

**Sources added in the deepening (2026-11)**

- claude-code-action FAQ — https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md
- claude-code-action solutions — https://github.com/anthropics/claude-code-action/blob/main/docs/solutions.md
- claude-code-action usage — https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md
- claude-code-action `action.yml` — https://raw.githubusercontent.com/anthropics/claude-code-action/main/action.yml
- claude-code-action `branch.ts` — https://raw.githubusercontent.com/anthropics/claude-code-action/main/src/github/operations/branch.ts
- claude-code-action `agent/index.ts` — https://raw.githubusercontent.com/anthropics/claude-code-action/main/src/modes/agent/index.ts
- Configure permissions — https://code.claude.com/docs/en/permissions
- Claude Code CLI reference — https://code.claude.com/docs/en/cli-reference
- Model deprecations — https://platform.claude.com/docs/en/about-claude/model-deprecations
- jscodeshift — https://github.com/facebook/jscodeshift
- ast-grep rewrite guide — https://ast-grep.github.io/guide/rewrite-code.html
- LibCST codemods tutorial — https://libcst.readthedocs.io/en/latest/codemods_tutorial.html
- Using a matrix for your jobs — https://docs.github.com/en/actions/using-jobs/using-a-matrix-for-your-jobs
- Storing workflow data as artifacts — https://docs.github.com/en/actions/using-workflows/storing-workflow-data-as-artifacts
- Dependabot version updates — https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuring-dependabot-version-updates
- Renovate — https://docs.renovatebot.com/
- diff-cover — https://github.com/Bachmann1234/diff_cover
- git diff — https://git-scm.com/docs/git-diff
- Characterization test (community source) — https://en.wikipedia.org/wiki/Characterization_test

**Not verified in the brief — check in the lab before relying on it**

- The example code was adapted from the docs and has not been run.
- Whether a `schedule` run pushes a branch (partly verified, see part 4): the docs are silent, no scheduled example pushes, and the source code read through a summarising tool suggests it makes a local branch only. The two source files seemed to disagree, and no workflow was run. Whether a prompt-driven `git push` would succeed on a schedule run is not confirmed.
- (Resolved: `timeout-minutes` defaults to 360, from the workflow-syntax page.)
- Whether `ubuntu-latest` has a `python` command, or allows `pip install`, with no setup step. No source on this was opened. If the test step fails, check the runner's Python setup first.
- How `--max-budget-usd` behaves inside the action's `claude_args`. Its meaning is in the CLI reference (print mode only, client-side estimate, v2.1.217 or later), but nobody ran it in the action.
- Whether `dontAsk` is honoured inside the action.
- What is inside the `execution_file` output.
- Draft, label, diff cap and PR body are now covered (sections 5.4 to 5.5 and 6). The `create-pull-request` inputs are documented. The diff cap and body contents are content team design.
- The input names `name` and `path` of the artifact actions, `git apply`, `$RUNNER_TEMP`, `pip install diff-cover`, and how much git history `diff-cover` needs, were not in the brief.
- Install commands and current versions of jscodeshift, ast-grep, LibCST and diff-cover were not on the pages read. The ast-grep quoting of string literal patterns is unchecked.
- The 256-job matrix limit was not on the page returned.
- Renovate's config file name and onboarding pull request; whether Dependabot or Renovate can update a model ID in code; Anthropic's migration guide pages (linked, not opened).
- That an LLM refactor is less predictable than a codemod: no opened source measures this. It is the content team's judgement.
- How to use a `workflow_dispatch` input's value inside a step. The brief shows how to declare inputs, not how to read them.
- Current model IDs. The docs' examples use `claude-sonnet-5` and `claude-opus-5-5` in `--model`. The example here sets no `--model`, so the Claude Code default model is used.
- The prerequisite recap and names were aligned with the 13.4 lesson on 2026-11-26. Its budget values are placeholders.
