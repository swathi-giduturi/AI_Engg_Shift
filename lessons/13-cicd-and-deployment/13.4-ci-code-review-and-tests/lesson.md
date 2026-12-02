# 13.4 Claude Code in a CI pipeline: code review and test generation

**Outcome:** you can build a pipeline where an agent reviews each change and posts findings, and proposes tests, with tight permissions and a spending limit.

**Maturity:** **Emerging**. The GitHub Action has a stable `@v1` tag and the command-line flags are documented. But defaults are documented per version and may change (the headless page says `--bare` "will become the default for `-p` in a future release"), model IDs in the docs' examples are inconsistent, and the docs warn that prompt-injection bypasses "may emerge". Reviews are AI output and may miss bugs. The test-proposal half of this lesson is **Experimental**: the sources for this topic (`resources.md`) show no official workflow for test generation in CI, so that part is the content team's own design built from documented parts. (Maturity as stated in this topic's `resources.md`; [GitHub Actions](https://code.claude.com/docs/en/github-actions), [security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md), [Code Review](https://code.claude.com/docs/en/code-review))

**Cost note:** every run uses GitHub Actions minutes plus API tokens, so every run costs a small amount of money. ([GitHub Actions](https://code.claude.com/docs/en/github-actions)) The sources for this topic (`resources.md`) give no price.

**Approval note:** this topic pushes a workflow file to GitHub and makes an agent post comments on a pull request. Nothing is pushed, posted or published until you approve it. Use a private practice repository.

---

## 1. Why this matters

**In the job description**

- **R4** — "Integrate Claude Code into CI/CD pipelines for code review, test generation, refactoring, documentation, and migration tasks." This lesson covers the first two tasks: code review and test generation. Topic 13.5 covers the other three.
- **R5** — "Implement guardrails: permission models, sandboxing, human-in-the-loop approvals, audit logging, and least-privilege tool access." In a pipeline nobody watches the agent. So the permission model, the tool list and the spending limit are the only guardrails. You set all three in this lesson.

**In real systems**

In topic 13.2 you built a pipeline that runs tests on every change. In topic 3.5 you ran Claude Code from a script. This lesson joins the two. The pipeline starts Claude Code on every pull request. Claude Code reads the change and posts its findings where the team already works: on the pull request.

Two later pieces of work build on this lesson. Topic 13.5 lets the agent make changes and open a pull request. Project 2 (module 14) is an assistant that "reviews changes, proposes tests and documentation, runs in the pipeline". Keep your workflow files from this topic.

---

## 2. Prerequisites

You need three earlier topics.

- **13.2 CI pipeline basics.** You must know what a trigger, a job and a step are, how to store a pipeline secret, and how a failing step fails the build. This lesson adds one new step to that kind of pipeline. (Topic 13.2 depends on 13.1, so pull requests and branches are also assumed.)
- **3.5 Scripted runs.** You must know print mode (`claude -p`), `--output-format json`, `--json-schema`, the `structured_output` field, `--max-turns` and `--max-budget-usd`. The pipeline uses the same flags.
- **3.4 Settings, permission modes and permission rules.** You must know what a permission mode is and how to write a rule such as `Bash(git diff *)`.

Two ideas from later modules appear briefly. Each is defined here in one sentence, and that is all you need:

- A **skill** is a packaged set of instructions that Claude Code can run by name (module 4).
- An **MCP server** is a small helper program that gives Claude Code extra tools (module 5).

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 The action

A **GitHub Action** is a reusable step that you call from a workflow file with the word `uses:`. The action for this lesson is `anthropics/claude-code-action`. It runs Claude Code inside your repository's workflows. You call it as `anthropics/claude-code-action@v1`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

So the picture is simple. GitHub starts a machine (a **runner**). The runner checks out your code. Then the action starts Claude Code on that machine.

### 3.2 Two modes

The action has two modes. It picks one from your configuration. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

| Mode | How you get it | What happens |
|---|---|---|
| Interactive | You give no `prompt` input. | Claude waits until someone writes the trigger phrase `@claude` in a comment. |
| Automation | You set a `prompt` input. | Claude runs without a mention. By default, results go to the workflow run log, not to a comment. |

This lesson uses automation mode. Note the last cell: in automation mode, posting a comment is something you must switch on.

### 3.3 The review skill

The docs' review pattern uses a **plugin**: an installable package that adds skills to Claude Code. The plugin is named `code-review`. You load it with two inputs and then call its skill in the prompt. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

- `plugin_marketplaces: "https://github.com/anthropics/claude-plugins-official.git"`
- `plugins: "code-review@claude-plugins-official"`
- `prompt: "/code-review:code-review --comment <repo>/pull/<n>"`

The `--comment` part decides where findings go. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

- Without `--comment`, Claude posts nothing. Findings stay in the run log.
- With `--comment`, findings become **inline comments**: comments attached to a specific line of the change. If there are no findings, Claude posts one summary comment.

The review skips some pull requests on purpose: draft and closed ones, ones it judges not to need review (automated or trivial), and ones that already have a Claude comment. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

### 3.4 How an inline comment gets posted

Posting an inline comment is done by a tool, `mcp__github_inline_comment__create_inline_comment`, provided by an MCP server the action starts. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

There is a catch. The action starts that server only when `--allowedTools` inside the `claude_args` input names the tool. So this line must stay in the workflow: ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

`claude_args: '--allowedTools "mcp__github_inline_comment__create_inline_comment"'`

`claude_args` is the input where you pass command-line flags to Claude Code. Every flag you learned in topic 3.5 goes here.

### 3.5 Two layers of permission

There are two separate permission systems in this pipeline. Do not mix them up.

**Layer 1: what the workflow may do on GitHub.** The `permissions:` block in the workflow file sets this. **Least privilege** means giving only the access the job needs. The docs' review example uses: ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

| Permission | Why |
|---|---|
| `contents: read` | Read the code. |
| `pull-requests: read` | Read the pull request. |
| `issues: read` | Read issues. |
| `id-token: write` | Required for the action's default GitHub App authentication. |

One optional extra: `actions: read` lets Claude read CI results on pull requests. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

**Layer 2: what Claude Code may do on the runner.** This is the permission mode and the rules from topic 3.4.

- For a plain-text `prompt`, Claude has no shell access and no GitHub API access until you grant tools. You grant them with `--allowedTools` in `claude_args`, or with a `permissions.allow` rule in the `settings` input. A skill is different: it gets the tools listed in its own `allowed-tools` frontmatter. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- The action defaults to **auto mode**, where a classifier reviews each action. The security guide says: "Auto mode is a review, not a boundary". For a strict allowlist it says to use `--permission-mode acceptEdits` or `default`. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))
- The CLI also has `dontAsk`, which denies every call that would otherwise prompt. The headless page calls it "useful for locked-down CI runs". ([headless](https://code.claude.com/docs/en/headless), section "Auto-approve tools"; the CLI reference only lists `dontAsk` as an accepted `--permission-mode` value)
- `--disallowedTools` is the deny list. A bare name such as `"Edit"` removes the tool from Claude's context. A scoped rule such as `Bash(rm *)` denies only matching calls. ([CLI reference](https://code.claude.com/docs/en/cli-reference))

### 3.6 Who can start a run

A run costs money and has access to a secret. So the action checks who triggered it. ([GitHub Actions](https://code.claude.com/docs/en/github-actions), [security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md), [usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))

- On issue and pull request events, the person must have write access to the repository. If the check rejects the actor, the run **fails**.
- Bot accounts are rejected unless you list them in `allowed_bots`. An unlisted bot also makes the run **fail**.
- A **fork** is someone else's copy of your repository. Pull requests from forks are **skipped** by default (`allow_fork_prs: false`). On a fork skip, the action logs a warning, checks nothing out, does not start Claude, and the step succeeds without Claude's outputs. The `structured_output` output is then empty.
- On public repositories, GitHub withholds secrets from fork pull request runs. So the review runs only on branches of your own repository.

One trap: a skipped fork run **succeeds** without a review. If you made the review a required check that only runs the action, that check can pass without any review having happened. The review skill also skips draft, closed, trivial and already-commented pull requests (section 3.3), so the job can be green with no review there too. What the job result is for those skips is not stated on the pages listed in `resources.md`: observe it in the lab. Section 3.14 has the table of what is and is not verified.

### 3.7 Prompt injection

**Prompt injection** is text, written by someone else, that tries to give the agent instructions. In a pipeline the agent reads pull request text. That text, and content hidden in it (HTML comments, invisible characters, image alt text), can carry instructions. The action sanitises much of this, but the security guide says "bypasses may emerge". Review raw content from outside contributors yourself. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))

This is why layers 1 and 2 matter. If an injected instruction says "push this change", a tight tool list means the call is denied.

### 3.8 The limits on spend

The docs name these cost controls for the action: `--max-turns` in `claude_args`, workflow-level timeouts, GitHub concurrency controls, a concise `CLAUDE.md` (it is read on every run), and specific requests. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

The CLI adds a spend cap, `--max-budget-usd`. You met it in 3.5. Four facts to remember: ([CLI reference](https://code.claude.com/docs/en/cli-reference))

- It works in print mode only.
- It uses a client-side cost estimate that can differ from the bill.
- Spend can pass the cap, so leave headroom. Subagent spend counts toward it.
- Cap enforcement needs Claude Code v2.1.217 or later.

`--max-turns` also works in print mode only, and has no limit by default. ([CLI reference](https://code.claude.com/docs/en/cli-reference))

Does the action pass `--max-budget-usd` on to Claude Code? The action's `claude_args` input "accepts any Claude Code CLI argument" ([GitHub Actions](https://code.claude.com/docs/en/github-actions)), but no action page shows `--max-budget-usd` working inside the action. Treat it as unconfirmed until the lab shows it. ([GitHub Actions](https://code.claude.com/docs/en/github-actions), [CLI reference](https://code.claude.com/docs/en/cli-reference))

### 3.9 Two review products: do not mix them up (added 2026-11, deepening)

Several pages in this lesson describe two different things. Keep them apart. ([Code Review](https://code.claude.com/docs/en/code-review), [customize](https://code.claude.com/docs/en/code-review-customize.md))

- **(a) The action in your own CI.** You write the workflow. You control the prompt, the tools, the model and the limits. This is what Samples 1 and 2 use.
- **(b) Managed Code Review.** It runs on Anthropic infrastructure (Team and Enterprise plans). It reads a `REVIEW.md` file and has a dashboard.

`REVIEW.md` is documented for (b) only. The action pages in this topic's sources do not mention it. So do not expect `REVIEW.md` to change what the action posts. ([customize](https://code.claude.com/docs/en/code-review-customize.md))

### 3.10 Measuring review quality (added 2026-11, deepening)

A review you cannot measure is a review you cannot improve. Four things are documented. Then comes a method the official docs do not give.

**Severity.** Managed Code Review tags each finding: Important ("A bug that should be fixed before merging"), Nit ("A minor issue, worth fixing but not blocking") or Pre-existing ("A bug that exists in the codebase but wasn't introduced by this PR"). A finding may have a collapsed "Why this was flagged" section. ([PR reviews](https://code.claude.com/docs/en/code-review-pull-requests.md))

**Filtering false positives.** A **false positive** is a finding that is not a real problem.

- Managed Code Review has a verification step: it "checks the candidate findings against the code and filters out false positives". Its stages are Find, Verify, Rank, Post. ([Code Review](https://code.claude.com/docs/en/code-review))
- The `code-review` plugin used in our action filters by a confidence score. It scores each issue from 0 to 100 and drops issues below 80. The scale: 0 "Not confident, false positive", 25 "Somewhat confident, might be real", 50 "Moderately confident, real but minor", 75 "Highly confident, real and important", 100 "Absolutely certain, definitely real". The README says "Issues >=80 are usually correct." You change the threshold by editing `commands/code-review.md` ("Filter out any issues with a score less than 80"). The version shown is 1.0.0. ([plugin README](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review))
- The plugin does not report: pre-existing issues, code that looks like a bug but is not, pedantic nitpicks, issues linters catch, general quality issues unless they are in `CLAUDE.md`, and issues with lint-ignore comments. ([plugin README](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review))
- What it does: it skips closed, draft, trivial or automated, and already-reviewed pull requests; gathers `CLAUDE.md` files; summarises the change; launches 4 parallel agents (2 for `CLAUDE.md` compliance, 1 bug scan, 1 git blame and history); then one scorer per issue. ([plugin README](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review))

**Official measuring tools exist for managed Code Review only.** The dashboard at https://claude.ai/analytics/code-review shows pull requests reviewed, cost, "Code Review feedback" (the count of review comments auto-resolved because a developer addressed the issue), findings by severity per day, and a per-repository breakdown. Cost figures can differ from the invoice. ([costs](https://code.claude.com/docs/en/code-review-costs.md))

**How a human dismisses a managed finding.** Resolve the thread. Replying alone does not dismiss it. To fix it, push a change; the next review resolves its earlier thread when it judges the issue fixed. If the same kind of finding keeps coming back, add a rule to `REVIEW.md`. ([PR reviews](https://code.claude.com/docs/en/code-review-pull-requests.md))

**A script can read a managed review's result.** The last line of the check run's `output.text` is an HTML comment such as `<!-- bughunter-severity: {"nit":1,"normal":2,"pre_existing":0} -->`. Here `normal` is the count of Important findings. A missing line means "no verdict", not zero findings. Failed, timed-out, cancelled or superseded runs have none. The check run concludes neutral (or skipped) and never failure. So a gate must read the count itself. ([PR reviews](https://code.claude.com/docs/en/code-review-pull-requests.md))

**For the action there is no official method.** The docs give no precision, recall or acceptance-rate procedure for it. They say reviews "may miss bugs, security vulnerabilities, or other issues" and that a review with no findings does not mean the code is error-free. ([Code Review](https://code.claude.com/docs/en/code-review))

**A method you can use (team advice, not from the docs).**

1. Collect 10 to 20 past pull requests. Include ones with known bugs and some clean ones.
2. Run the reviewer on each.
3. Count three things. True findings: a finding that matches a known bug. False positives: findings the team rejects. Misses: known bugs not found.
4. **Precision** = true findings / all findings. **Recall** = bugs found / known bugs. Small samples give rough numbers.
5. Re-run after every prompt change. Compare reviewers (your prompt against the plugin) on the same set.
6. In production, a cheap proxy for acceptance is "thread resolved after a pushed fix" versus "resolved with no change". Log both.

### 3.11 Customising review guidance: rules, severity tiers, top-N (added 2026-11, deepening)

**Where guidance goes for the action.** The action reads your repository's `CLAUDE.md` ("Define project standards in CLAUDE.md ... review criteria"). You also control the `prompt` text and `--append-system-prompt` in `claude_args`. The old beta input `custom_instructions` became `--append-system-prompt`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

**Where guidance goes for managed Code Review.** It reads `CLAUDE.md` (the root one plus the parent directories of each changed file) and `REVIEW.md` at the repo root. On a protected branch it also reads `REVIEW.md` files in most subdirectories, which add checks for changes under that path on top of the root file. A subdirectory `REVIEW.md` is not applied in or below folders named (whole name, any letter case, any depth) tests (`test`, `tests`, `__tests__`, `testdata`, `fixtures`, `__fixtures__`, `golden`, `corpus`, `snapshots`, `__snapshots__`), examples (`example`, `examples`, `sample`, `samples`, `demo`, `demos`), `generated`, or third-party code (`vendor`, `third_party`, `third-party`, `thirdparty`, `node_modules`, `bower_components`, `external`, `extern`, `deps`, `godeps`, `pods`, `carthage`, `site-packages`, `contrib`). For the paths a pull request changes, the subdirectory files must stay within 150,000 bytes in total, apart from the root file; the check run reports files that did not fit. The local `/code-review` command reads `CLAUDE.md` but not `REVIEW.md`. ([customize](https://code.claude.com/docs/en/code-review-customize.md))

**What `REVIEW.md` is.** Freeform Markdown that "changes what a review finds and reports. It doesn't change the format of the review." It is read from the pull request's base branch or the default branch, never from the pull request's own changes. So merge the change first. ([customize](https://code.claude.com/docs/en/code-review-customize.md))

**The levers the docs list.** Redefine what Important means. Cap nits ("Report at most five Nits per review."). List paths and categories to skip (generated code, lockfiles, vendored code, anything CI enforces). Be strict in some paths ("in `scripts/`, only report if near-certain and severe"). Add always-check rules. Require evidence ("behavior claims need a `file:line` citation"). ([customize](https://code.claude.com/docs/en/code-review-customize.md))

**Limits on `REVIEW.md`.** At most 8 `@file` includes, 150,000 bytes combined, and 64 Markdown links. Over 64 links and the whole root `REVIEW.md` is skipped. A skill file has its own 30,000-byte limit. `@` includes work only for files at the repo root or in `.claude/skills/<folder>/SKILL.md`. Rules that lower severity, add exclusions or cap nits are honoured when the file is read from a protected default branch; the docs page has a table of the cases. ([customize](https://code.claude.com/docs/en/code-review-customize.md))

**What the docs' example action prompt does.** The repo's `pr-review-comprehensive.yml` example (read through a summarising fetch tool, not verbatim) names five focus areas: code quality, security, performance, testing, documentation. It asks for inline comments on specific issues and top-level comments for general remarks. It sets `track_progress: true` and allows `mcp__github_inline_comment__create_inline_comment`, `Bash(gh pr comment:*)`, `Bash(gh pr diff:*)` and `Bash(gh pr view:*)`. It does not cap the number of findings or set a severity threshold. ([example](https://raw.githubusercontent.com/anthropics/claude-code-action/main/examples/pr-review-comprehensive.yml))

**So top-N and severity tiers for the action live in your own prompt.** No action input does it. The inputs that shape output are `use_sticky_comment` (default `false`), `include_fix_links` (default `true`; adds "Fix this" links) and `track_progress` (default `false`). ([usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md)) Team advice for the prompt text: "Report at most N findings; label each Important or Nit; file and line required; skip anything CI enforces; Nits max 3." Then test that the cap is honoured. Keep `CLAUDE.md` short.

### 3.12 Large pull requests (added 2026-11, deepening)

What is verified is small. Be honest about it.

- The action pages in the sources say nothing about large pull requests or diff-size limits. ([GitHub Actions](https://code.claude.com/docs/en/github-actions), [usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))
- **One user report, not official guidance.** A bug report in the maintainers' repo (issue #25662, closed as a duplicate of #18095, locked) claimed this. With the `code-review` plugin through `claude-code-action@v1`, a pull request of about 2,000 lines, 23 files and a "~120KB unified diff (~41K tokens)" produced zero review comments and the action exited with code 0. **Caveat:** the reported workflow used `plugins: 'code-review@claude-code-plugins'` and `prompt: '/code-review:code-review owner/repo/pull/N'` with no `--comment`, so no comments would have been posted in any case (section 3.3). Zero comments is therefore not evidence of failure by itself. The actual reported fault is in the log: no subagent ever returned a result, so the main agent never reached a posting step. The reported chain: the `gh pr diff` output was over the Bash tool limit and was saved to a file; the subagents' `Read` failed with "File content (41722 tokens) exceeds maximum allowed tokens (25000)"; the subagents ran out of turns; no result came back. `--max-turns` applied only to the main agent. No fix or workaround appears in the thread. It was one user, an older plugin version, and was not re-tested. ([issue](https://github.com/anthropics/claude-code/issues/25662))
- GitHub's REST limits for fetching a pull request: "List pull request files: Responses include a maximum of 3000 files" and "List commits on a pull request: Lists a maximum of 250 commits". That page states no size limit for the diff media type. ([GitHub REST docs](https://docs.github.com/en/rest/pulls/pulls))
- **Cost.** The action docs name the levers: `--max-turns`, workflow timeouts, concurrency, a concise `CLAUDE.md`, specific requests. Cost depends on "length of prompts and responses, task complexity, and codebase size", plus Actions minutes. ([GitHub Actions](https://code.claude.com/docs/en/github-actions)) There is no official dollar figure per pull request for the action. Measure it from `total_cost_usd` in the JSON result (an estimate) or from the Console. ([headless](https://code.claude.com/docs/en/headless))
- Managed Code Review has no flat price either. Cost "scales with the review level, the size of the change, the complexity of the surrounding code, and how many candidate issues need verification". "After every push" multiplies cost by the number of pushes. It has a monthly spend limit at claude.ai/admin-settings/usage and skips reviews when a limit or balance runs out. The pilot method: set a limit, run on a few repos, read the average cost per review, multiply by your pull request count. ([costs](https://code.claude.com/docs/en/code-review-costs.md))

**Team advice, not from the docs.** Measure the diff before calling the model. Above a threshold, skip the model and warn "too large, please split". Make a silent empty review visible: if a non-trivial diff yields no findings and no summary, fail or warn loudly. Or review per directory in a matrix job, each with its own `--max-budget-usd`. Sample 4 shows the first idea. The matrix idea is taught next.

**Chunking with a matrix job (team design, not run, not from the docs; added 2026-11, deepening).** A **matrix** (`strategy.matrix`) makes GitHub start one copy of a job per value in a list. Here the list is directories, so each copy reviews one slice of the code with its own budget.

```yaml
  review:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    strategy:
      fail-fast: false
      matrix:
        dir: [src/api, src/web, src/jobs]   # your own directories
    permissions: { contents: read, pull-requests: read, issues: read, id-token: write }
    steps:
      - uses: actions/checkout@v6
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: "Review pull request #${{ github.event.pull_request.number }}, but only files under ${{ matrix.dir }}. Ignore all other paths. Read the diff with gh pr diff. Post each finding as an inline comment on the changed line."
          claude_args: '--max-turns 10 --max-budget-usd 0.50 --allowedTools "mcp__github_inline_comment__create_inline_comment,Bash(gh pr diff:*)"'
```

Why the prompt and tools look like this (fixed after review): in automation mode results go to the run log by default, and Claude posts only when the prompt directs it to and it has a tool that can post ([GitHub Actions](https://code.claude.com/docs/en/github-actions)). So the prompt must say "post", and the sketch needs the inline-comment tool. The agent also needs a way to read the diff: the checkout is shallow by default, so the sketch grants a scoped read tool, `Bash(gh pr diff:*)`, as the repository's `pr-review-comprehensive.yml` example does (summarised in resources.md 10.7). Whether `gh` finds a token in this job (for example through a `GH_TOKEN` environment variable on the step) was not verified. Without both the "post" instruction and a way to read the diff, the sketch would post nothing, which is the silent empty review this section is meant to prevent.

Not run by the content team — you will run and verify it in the lab.

The mechanism: each matrix copy gets a small prompt scoped to one path, so each model call sees a smaller diff (the problem in issue #25662). Each copy has its own `--max-turns` and `--max-budget-usd`. (`--max-budget-usd` inside the action is itself unconfirmed, section 3.8.) Failure modes to expect:

- **Cross-directory bugs are missed.** A bug where `src/api` changes a function that `src/web` calls is seen by no single job.
- **N times the cost.** Every job pays for its own prompt and repository reading. Total spend is the sum, so cap the sum, not just each job.
- **Duplicate findings.** Two jobs may report the same issue, for example a change in a shared file.
- **The "already has a Claude comment" skip.** The plugin skips pull requests that already have a Claude comment (section 3.3). If you use the plugin in the matrix, a job that posts first may make the other jobs skip. This interaction was not shown in any source, so treat it as a risk to test. The sketch above uses a plain prompt, not the plugin, for that reason.
- **Uncovered paths.** Files outside every listed directory are never reviewed. Add a catch-all or a check.

There is no official guidance on chunking. Measure the diff first (Sample 4) and only chunk above your threshold.

### 3.13 Interactive `@claude` mode in detail (added 2026-11, deepening)

Section 3.2 gave the one-line version. Here is the mechanism. ([GitHub Actions](https://code.claude.com/docs/en/github-actions), [usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md), [FAQ](https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md))

- **Trigger.** No `prompt` input. Claude waits for the trigger phrase (`trigger_phrase`, default `@claude`) in an issue or pull request comment, a pull request review, or the body or title of a new issue. The phrase must be a complete word: not `/claude`, not `@claude-bot`. The user needs write access, else the run fails.
- **Other triggers.** `assignee_trigger` (an issue is assigned) and `label_trigger` (a label is applied) exist, with default `-`. ([usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))
- **Docs example workflow.** Triggers `issue_comment` and `pull_request_review_comment` with `types: [created]`; the job has `if: contains(github.event.comment.body, '@claude')`; permissions `contents: write`, `pull-requests: write`, `issues: write`, `id-token: write`, `actions: read`. Write permissions are needed because this mode can commit.
- **Progress.** One comment that Claude keeps updating.
- **Permission mode.** If auto mode is not supported, "the action logs a warning and switches to `acceptEdits`". Setting `--permission-mode acceptEdits` for mentions will "allow file edits in the workspace, and deny what no rule covers". ([usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))
- **Branches and pull requests.** The action will not create a pull request by default. It pushes commits to a branch and gives a link to a pre-filled pull request page. On an open pull request it pushes to that branch. On a closed or merged one it creates a new branch. On an issue it always creates a new branch with a timestamp. It never pushes to other branches and never force-pushes. The no-rebase rule is enforced in its system prompt even if you allow `Bash(git rebase:*)`. The GitHub App has no workflow-file write access. ([FAQ](https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md))
- **Commits do not trigger other workflows** when made with the default `GITHUB_TOKEN`. If you pass `github_token: ${{ secrets.GITHUB_TOKEN }}`, remove it so the action authenticates as the Claude GitHub App, or pass a custom app token. The `github-actions` user cannot trigger further workflows by tagging `@claude`; use a personal access token or your own app token. ([GitHub Actions](https://code.claude.com/docs/en/github-actions), [FAQ](https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md))
- **Clash with managed Code Review.** If both exist, an `@claude review` comment starts the action too. Set the action's `trigger_phrase` to a different phrase. ([PR reviews](https://code.claude.com/docs/en/code-review-pull-requests.md)) For contrast, managed Code Review's own commands are `@claude review`, `@claude review always`, `@claude review once`, `@claude review stop` and `@claude review off`/`pause`. They must be a top-level pull request comment, the whole command on one line at the start, from someone with write access.
- **Use for tests.** Interactive mode suits "propose tests" on demand, for example `@claude add tests for the new parse_amount function`. The docs' own example requests are of this kind ("@claude fix the TypeError in the user dashboard component"). Whether this specific request works is for the lab to show. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- **Team advice.** Keep it for trusted users: leave `allowed_non_write_users` unset.

### 3.14 `dontAsk`, auto mode and skipped runs in the action (added 2026-11, deepening)

**`dontAsk` text from the docs.** It "auto-denies every tool call that would otherwise prompt". "Use this mode for CI pipelines or restricted environments where you pre-define what Claude may do". It still runs "actions that need no approval in Manual mode, such as file reads inside your working directories and read-only Bash commands", and most calls approved by your `permissions.allow` rules or a PreToolUse hook. So a read-only command such as `git status` may run under `dontAsk`. It is a bad probe for testing denial. Probe with a command that changes something and that no rule covers, for example `touch dontask-probe.txt`, then check that the file does not exist. It denies your `ask` rules and `AskUserQuestion`. Allow rules cannot approve recognised `rm` or `rmdir` critical-path removals, or reads from a network path. ([permission modes](https://code.claude.com/docs/en/permission-modes))

**Does it work inside the action? Partly verified.** The usage page says "Set another mode in `claude_args`" and shows only `--permission-mode acceptEdits` and `--permission-mode default`. It does not mention `dontAsk`. The GitHub Actions page says `claude_args` "accepts any Claude Code CLI argument". So passing `--permission-mode dontAsk` is allowed in principle, but no page shows it working in the action. Test it in the lab: ask for a denied action and read the log and the job result. Choose a tool that is in neither `--allowedTools` nor `--disallowedTools` (for example `WebFetch`). If a tool is already removed by `--disallowedTools`, `dontAsk` is not what blocked it, so that test proves nothing about `dontAsk`. The permission-modes page documents `dontAsk` for CI with a `claude -p ... --permission-mode dontAsk --allowedTools` style command. ([usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md), [GitHub Actions](https://code.claude.com/docs/en/github-actions), [permission modes](https://code.claude.com/docs/en/permission-modes))

**Auto mode inside the action (the default).** "Narrow allow rules like `Bash(npm test)` skip the review, and broad ones like `Bash(*)` or package-manager run commands are ignored in this mode." It does not apply, and the earlier defaults stay, when `allowed_non_write_users`, `allowed_bots`, `ANTHROPIC_BASE_URL` or `path_to_claude_code_executable` is set. Three more cases involve the `settings` input: it sets `env.ANTHROPIC_BASE_URL`, it sets a `permissions.defaultMode` other than `auto`, or it is a file path. Add `--permission-mode auto` to opt in. `--dangerously-skip-permissions` "still takes priority over any mode". Opt out if your workflow relies on `--allowedTools` as a strict list. ([usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))

**A blocked call does not stop the run in auto mode.** In auto mode in non-interactive `-p` runs without `--permission-prompt-tool`, "When repeated blocks reach a threshold, the action doesn't run and Claude keeps working. Claude Code doesn't stop the run." (here "action" means the blocked tool call, not the GitHub Action) The thresholds are 3 blocks in a row or 20 in total, and are not configurable. So in auto mode a denied call shows up in the log and the run keeps going. The docs do not say this for `dontAsk`: the job result after a `dontAsk` denial is not verified, so observe it in the lab. ([permission modes](https://code.claude.com/docs/en/permission-modes))

**Job result when a run is skipped.**

| Skip | Job result | Verified? |
|---|---|---|
| Fork pull request (default) | The step succeeds without Claude's outputs. `structured_output` is empty. | Yes. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md), [usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md)) |
| Draft, closed, trivial or already-reviewed pull request | Not stated on any official page. The skill skips these itself, so the job runs and finishes. | **Not verified.** Observe it in the lab. |
| The large-pull-request report above | One report of exit code 0 with no subagent result in the log (that workflow had no `--comment`, so the empty pull request alone proves nothing). | One user report only. |

The safe rule: a green job means "ran", never "reviewed". You can avoid the runner for drafts with a job-level `if: github.event.pull_request.draft == false` (team advice).

For contrast, managed Code Review is explicit. Its check run is named "Claude Code Review", never concludes as failure, and concludes neutral or skipped (for example after pushes that change no files). Titles seen: "Code review queued...", "Code review in progress...", "Code review found no issues", "Code review skipped — no new changes", "Code review not repeated — earlier findings still open". Automatic reviews skip drafts and forks (use `@claude review`). ([PR reviews](https://code.claude.com/docs/en/code-review-pull-requests.md), [Code Review](https://code.claude.com/docs/en/code-review))

### 3.15 A custom GitHub App (added 2026-11, deepening)

The official Claude GitHub App asks for a large permission set (Actions, Checks, Contents, Issues, Pull requests, Workflows and more, all read and write), and GitHub does not let you accept a subset. ([setup](https://github.com/anthropics/claude-code-action/blob/main/docs/setup.md), [GitHub Actions](https://code.claude.com/docs/en/github-actions))

The docs give three reasons for your own app: "You need more restrictive permissions than the official app"; "Organization policies prevent installing third-party apps"; "You're using AWS Bedrock or Google Vertex AI". ([setup](https://github.com/anthropics/claude-code-action/blob/main/docs/setup.md))

- **Minimum permissions:** Contents (read and write), Issues (read and write), Pull requests (read and write). Account permissions: none. Webhooks disabled. ([setup](https://github.com/anthropics/claude-code-action/blob/main/docs/setup.md), [cloud providers](https://code.claude.com/docs/en/github-actions-cloud-providers.md))
- **Create it:** with the manifest tool (`docs/create-app.html` or `github-app-manifest.json`) or by hand. Generate a private key (a `.pem` file). Install the app on the repo. Add secrets `APP_ID` and `APP_PRIVATE_KEY`.
- **Use it:** a step with `actions/create-github-app-token` (the docs show `@v1` in one place and `@v2` in another; use `@v2`) with `app-id` and `private-key`, then pass `github_token: ${{ steps.app-token.outputs.token }}` to the action. "Your app's token will have the exact permissions you configured, nothing more."
- **Limits.** A custom app covers only the action. Managed Code Review and web auto-fix still need the official app. ([GitHub Actions](https://code.claude.com/docs/en/github-actions)) The sources do suggest the three permissions are enough for the action. The GitHub Actions page says the action "relies on three of the app's permissions" (Contents, Issues, Pull requests, read and write). The cloud providers page says the custom app gets "only the three permissions the Claude Code GitHub Action uses". ([GitHub Actions](https://code.claude.com/docs/en/github-actions), [cloud providers](https://code.claude.com/docs/en/github-actions-cloud-providers.md)) Keep a softer caveat: no page shows the inline-comment tool of Sample 1 working with a custom app, so test it in the lab.
- **Team advice:** keep the private key as a secret and rotate it.

### 3.16 Bedrock or Vertex with OIDC (added 2026-11, deepening)

**OIDC** (OpenID Connect) here means: GitHub issues a short-lived token that proves "this job runs in repo X". The cloud checks it and hands back temporary credentials. No long-lived secret is stored. Exchanging such a token for access is called **identity federation**.

A cloud provider is not the only way to avoid a stored key. The GitHub Actions page also documents OIDC workload identity federation straight to the Claude API: the action "exchanges the workflow's GitHub OpenID Connect (OIDC) token for Claude API access through a Claude Console service account". Inputs: `anthropic_federation_rule_id` (the rule ID, `fdrl_...`), `anthropic_organization_id`, `anthropic_service_account_id` (`svac_...`, optional because the rule already targets a service account) and `anthropic_workspace_id` (`wrkspc_...`, optional when the rule targets one workspace). The workflow needs `id-token: write`, and `anthropic_api_key` is not required. The Console-side setup is in the action's setup guide, which was not read. So there are three routes: a stored API key, this federation, or a cloud provider. ([GitHub Actions](https://code.claude.com/docs/en/github-actions), section "Set up for an organization")

The rest of this section covers the cloud-provider route. You can run the action against your own cloud account instead of a Claude API key. Inputs: `use_bedrock: "true"` (Amazon Bedrock), `use_vertex: "true"` (Google Cloud's Agent Platform, called Vertex), `use_foundry: "true"` (Microsoft Foundry). "With all three providers, you authenticate through OIDC identity federation instead of a Claude API key, so you store no static cloud credentials in your repository." ([GitHub Actions](https://code.claude.com/docs/en/github-actions), [cloud providers](https://code.claude.com/docs/en/github-actions-cloud-providers.md))

- The workflow needs `id-token: write`. Auth failures are "usually an OIDC misconfiguration": check `id-token: write`, that the trust condition's repository matches exactly, and that secret names match. ([cloud providers](https://code.claude.com/docs/en/github-actions-cloud-providers.md))
- **Bedrock, cloud side.** Add a GitHub OIDC identity provider with URL `https://token.actions.githubusercontent.com` and audience `sts.amazonaws.com`. Create an IAM role trusted by it as a web identity. Attach the invocation policy. Limit the trust policy to your repo with a subject condition such as `repo:your-org/your-repo:*`. Put the role ARN in the secret `AWS_ROLE_TO_ASSUME`. ([cloud providers](https://code.claude.com/docs/en/github-actions-cloud-providers.md))
- **Bedrock IAM actions:** `bedrock:InvokeModel`, `bedrock:InvokeModelWithResponseStream`, `bedrock:ListInferenceProfiles`, `bedrock:GetInferenceProfile`, plus `aws-marketplace:ViewSubscriptions` and `aws-marketplace:Subscribe` (conditioned on `aws:CalledViaLast` = `bedrock.amazonaws.com`). The docs' policy resources are `arn:aws:bedrock:*:*:inference-profile/*`, `.../application-inference-profile/*` and `.../foundation-model/*`. "You can limit the Resource to specific inference profile ARNs." ([Bedrock](https://code.claude.com/docs/en/amazon-bedrock.md))
- **Bedrock model IDs** carry a cross-region inference profile prefix (`us.`, `eu.`, `apac.`, `global.`, `us-gov.`). Access must be granted in every region of the profile's region group. Example: `claude_args: '--model us.anthropic.claude-sonnet-4-6'`. Because "on-demand throughput isn't supported", you give the model as an inference profile ID. (In plain terms, an **inference profile** is the Bedrock object you name instead of a bare model ID. A cross-region one carries the prefix and spans a group of regions, which is why access is needed in each of them.) Pin the version: without pinning, aliases resolve to Claude Code's built-in Bedrock default, which can be Opus and is billed at the Opus rate. ([cloud providers](https://code.claude.com/docs/en/github-actions-cloud-providers.md), [Bedrock](https://code.claude.com/docs/en/amazon-bedrock.md))
- **Vertex, cloud side.** Enable the IAM Credentials API, the Security Token Service API and `aiplatform.googleapis.com`. Create a Workload Identity Pool (a Google Cloud container that holds the trust rules for outside identities, here GitHub's) with a GitHub OIDC provider (issuer `https://token.actions.githubusercontent.com`) and an attribute condition that limits it to your repo. Create a dedicated service account with only `roles/aiplatform.user` and allow the pool to impersonate it. Secrets: `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_SERVICE_ACCOUNT`. In the step, set `ANTHROPIC_VERTEX_PROJECT_ID` and `CLOUD_ML_REGION` (example `us-east5`). ([cloud providers](https://code.claude.com/docs/en/github-actions-cloud-providers.md))
- **GitHub identity** with a cloud provider: the official GitHub App, a custom GitHub App, or `GITHUB_TOKEN` (no app, but GitHub does not trigger your CI workflows on commits it makes). ([cloud providers](https://code.claude.com/docs/en/github-actions-cloud-providers.md))
- **Warning from the docs.** On public repos the credential steps run before the action checks the commenter's write access. Unauthorised comments can still cause app-token generation and cloud sign-in, "which leaves audit-log entries and consumes Actions minutes". Add a step that checks write access before the credential steps. This applies to the `@claude` example (Sample 5). ([cloud providers](https://code.claude.com/docs/en/github-actions-cloud-providers.md))
- **Version warning.** The older file `docs/cloud-providers.md` in the action repo still shows `anthropic.claude-4-0-sonnet-20250805-v1:0`, `actions/create-github-app-token@v2` and `aws-actions/configure-aws-credentials@v4`. The official page shows newer model IDs. Prefer the official page and verify IDs in the cloud console. ([old file](https://github.com/anthropics/claude-code-action/blob/main/docs/cloud-providers.md))
- Managed Code Review does not work through these routes: it needs a Claude org on Team or Enterprise, and is not available with Zero Data Retention, HIPAA configuration or CMEK. ([Code Review](https://code.claude.com/docs/en/code-review))
- **Team advice:** use a dedicated AWS account or GCP project and role for CI. Narrow the IAM resource to one inference profile ARN. Scope the trust subject to a branch or environment, not `repo:org/repo:*`. The cost and quota land on your cloud bill. Prices were not looked up.
- A learner with no cloud account can treat this part as a paper design. Creating IAM resources needs account admin rights.

### 3.17 Tests in CI: what the docs give, and tools to check a test (added 2026-11, deepening)

**No official workflow.** No official page or action example for AI test generation was found. The examples directory lists `agent-approval-check.yml`, `ci-failure-auto-fix.yml`, `claude-wif.yml`, `claude.yml`, `issue-deduplication.yml`, `issue-triage.yml`, `manual-code-analysis.yml`, `pr-review-comprehensive.yml`, `pr-review-filtered-authors.yml`, `pr-review-filtered-paths.yml`, `test-failure-analysis.yml` (the listing may be incomplete). The closest by name are `ci-failure-auto-fix.yml` and `test-failure-analysis.yml`; their contents were not read. So test generation stays **Experimental** and team-designed. ([examples](https://github.com/anthropics/claude-code-action/tree/main/examples))

**Mechanisms the docs do give for "proposing" tests.** ([GitHub Actions](https://code.claude.com/docs/en/github-actions), [FAQ](https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md))

- (a) Post the proposal as a pull request or inline comment, with the tools in section 3.11. Sample 2b shows a job that does this, with its unverified permissions and failure modes.
- (b) Let Claude push a branch and give a pull request link (section 3.13). A commit-capable run needs `contents: write`; the read-only review example uses `contents: read`.
- (c) Use `prompt` plus `--allowedTools` to grant exactly what is needed.
- **Opening the pull request.** "Claude doesn't create PRs by default". That keeps branch protection and gives "final control over PR creation". Letting the action open one would need a tool such as `Bash(gh pr create:*)`. That use is not shown on the pages read, so treat it as an experiment.

**Running generated tests is where the risk is.** For a plain-text `prompt`, Claude has no shell until you grant one. For untrusted authors, `restrict_untrusted_prs` (default `true`) denies package managers, test runners, interpreters and shells. A shell tool that runs tests executes repo code in a job that holds secrets, so keep that out of `pull_request_target` flows. PR text and hidden content can carry instructions; "bypasses may emerge". ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md), [usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))

**Safe split (team advice, not stated in the docs).** Run the agent job read-only with comment-only tools. Run the generated tests in a separate, normal CI job (the pipeline from 13.2) on the pushed branch.

**The normal CI job, as YAML (team design, not from the docs; added 2026-11, deepening).** It has no Claude step and no secrets. It runs the tests on any pull request or push, so it also runs on a branch Claude pushed.

```yaml
name: Tests
on:
  pull_request:
  push:
    branches: ["claude/**"]
permissions:
  contents: read
jobs:
  pytest:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5   # version tag: pin a current one; not in resources.md
        with:
          python-version: "3.12"        # placeholder
      - run: pip install pytest
      - run: python -m pytest -q
```

Not run by the content team — you will run and verify it in the lab.

- `branch_prefix` defaults to `claude/` (usage page), so `claude/**` matches branches the action creates. The pattern is our choice.
- A failing test fails this job. That is the deciding signal, not the agent's opinion. A green run only means the tests pass; use the mutation and diff-coverage tools below (and Sample 6) to ask whether they are worth keeping.
- **When does it start on Claude's commit?** Only if the commit was made by the official Claude GitHub App or a custom app token. Commits made with the default `GITHUB_TOKEN` do not trigger other workflows (section 3.13). If the job never appears after a Claude commit, check which token the action used. ([GitHub Actions](https://code.claude.com/docs/en/github-actions), [FAQ](https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md))
- It needs only `contents: read`, so it is safe to give to untrusted code paths in the way a normal test job is. Do not add secrets to it.

**Does a test catch bugs? Two kinds of tool.**

- **Mutation testing.** Stryker: "Mutation testing introduces changes to your code, then runs your unit tests against the changed code." A test failure kills the **mutant** (the changed copy of the code). A pass means the mutant survived. "The higher the percentage of mutants killed, the more effective your tests are." Variants: StrykerJS (JavaScript and TypeScript), Stryker.NET (C#), Stryker4s (Scala). ([Stryker](https://stryker-mutator.io/docs/))
- **mutmut** (Python): "a mutation testing system for Python". `pip install mutmut`; `mutmut run` (runs pytest on tests in the `tests` or `test` folder; resumable); `mutmut browse` (interactive TUI; `r` reruns a mutant, `f` retests a function, `m` a module); `mutmut apply <mutant>`; `mutmut export-cicd-stats`; `mutmut badge --output mutation-score.json`. It needs fork support (WSL on Windows). The supported Python versions are not stated on the page. ([mutmut](https://mutmut.readthedocs.io/en/latest/))
- **PIT** (Java): "Out of the box PIT can be launched from the command line, ant or maven." Its quickstart index lists an "Incremental analysis" section; its contents and the Maven command were not read. ([PIT](https://pitest.org/quickstart/))
- **Changed-line coverage.** `diff-cover` "compares an XML coverage report with the output of `git diff`". Diff coverage is "the percentage of new or modified lines that are covered by tests". `pip install diff-cover`; `pytest --cov --cov-report=xml`; `diff-cover coverage.xml` (compares to `origin/main` by default); `--compare-branch=origin/release`; `--fail-under=80` returns non-zero below 80 percent. It reads Cobertura, Clover, JaCoCo XML and LCov. ([diff_cover](https://github.com/Bachmann1234/diff_cover))

**Feeding results back to the agent is team design, not from a source.** Survivors and uncovered changed lines are the two signals: ask the agent for "a test that kills this mutant". No source was opened on coverage-guided test generation as an agent technique; `diff-cover` only shows how to measure. Reject tests that only assert what the code currently does (team advice).

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant D as Developer
    participant G as GitHub
    participant R as Runner (one job)
    participant C as Claude Code (inside the action)
    participant S as Inline-comment MCP server

    D->>G: open or update a pull request
    G->>R: pull_request event starts the workflow
    Note over R: job permissions applied (read-only plus id-token)
    R->>R: actions/checkout fetches the code
    R->>C: action starts Claude Code with prompt and claude_args
    Note over C: actor check, fork check, draft and trivial-PR check
    loop until done, or max-turns, or timeout
        C->>C: read the change, find problems
        Note over C: each tool call passes the permission check
    end
    C->>S: create_inline_comment (only because --allowedTools names it)
    S->>G: comment appears on the pull request
    C-->>R: run log, structured_output
    R-->>G: job result: pass or fail
```

### Step by step

1. **A developer opens or updates a pull request.** The workflow's trigger is `pull_request` with `types: [opened, synchronize, ready_for_review, reopened]`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
2. **GitHub starts a runner and applies the job's `permissions:` block.** This is layer 1. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
3. **`actions/checkout@v6` fetches the code.** ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
4. **The action starts.** It reads the API key from the secret you passed as `anthropic_api_key`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
5. **The action checks who triggered the run.** No write access, or a bot not in `allowed_bots`: the run fails. ([GitHub Actions](https://code.claude.com/docs/en/github-actions)) A fork pull request: the run is skipped, the step succeeds without Claude's outputs, and `structured_output` is empty. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md), [usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))
6. **The action picks the mode.** A `prompt` is set, so it is automation mode. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
7. **The plugin is loaded and the skill runs.** The skill decides whether this pull request needs review at all (section 3.3). ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
8. **The agent loop runs.** It is the same loop as in topic 3.5. Each tool call passes the layer 2 permission check. `--max-turns` counts the turns.
9. **Findings are posted.** Because `--comment` is in the prompt and `--allowedTools` names the inline-comment tool, the action has started the MCP server, and Claude calls it once per finding. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
10. **The job ends.** A person reads the comments and decides what to do. The agent merges nothing.

On pull requests, the files `.claude/`, `.mcp.json` and `CLAUDE.md` come from the base branch, not from the pull request. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md)) So a pull request cannot rewrite the agent's own instructions for its own review.

---

## 5. Small working example

Three samples. Sample 1 is the review job. Sample 2 is the test-proposal job. Sample 3 is a command to try the same idea on your own machine first.

### Sample 1 — review every pull request and post findings (learning prototype)

A new term in this sample: **concurrency** is a workflow rule that cancels or queues runs that share the same group name. Here, runs for the same pull request share a group.

```yaml
name: Code Review
on:
  pull_request:
    types: [opened, synchronize, ready_for_review, reopened]
concurrency:
  group: review-${{ github.event.pull_request.number }}
  cancel-in-progress: true
jobs:
  review:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read
      pull-requests: read
      issues: read
      id-token: write
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 1
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          plugin_marketplaces: "https://github.com/anthropics/claude-plugins-official.git"
          plugins: "code-review@claude-plugins-official"
          prompt: "/code-review:code-review --comment ${{ github.repository }}/pull/${{ github.event.pull_request.number }}"
          claude_args: '--max-turns 15 --max-budget-usd 1.00 --allowedTools "mcp__github_inline_comment__create_inline_comment"'
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' review workflow. What we added: the `concurrency` block, `timeout-minutes: 10`, and `--max-turns 15 --max-budget-usd 1.00` at the front of `claude_args`. The docs sample has none of them. The numbers are placeholders chosen by the content team, not recommended values. Source: [GitHub Actions](https://code.claude.com/docs/en/github-actions)

**What each important part does**

- `on: pull_request` with four `types` starts the job when a pull request is opened, updated, marked ready, or reopened. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- `concurrency` with `cancel-in-progress: true` and `timeout-minutes` are two of the cost controls the docs name: GitHub concurrency controls and workflow-level timeouts. ([GitHub Actions](https://code.claude.com/docs/en/github-actions)) The exact values and the group name are the content team's advice. The sources for this topic (`resources.md`) do not describe how GitHub applies them, so read their behaviour in the lab.
- `permissions:` is layer 1. Everything is read-only except `id-token: write`, which the default GitHub App authentication needs. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- `anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}` reads the key from a GitHub Secret. Never commit a key. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- `plugin_marketplaces` and `plugins` load the `code-review` plugin. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- `prompt` calls the skill. `--comment` switches posting on. The rest of the line builds `<repo>/pull/<n>` from values GitHub provides. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- `--allowedTools "mcp__github_inline_comment__create_inline_comment"` must stay. Without it the action does not start the server that posts inline comments. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- `--max-turns 15` stops a run that loops. `--max-budget-usd 1.00` stops a run whose estimated spend reaches one dollar. ([CLI reference](https://code.claude.com/docs/en/cli-reference))

**Known weakness, left in on purpose:** this job leaves the action in its default auto mode. Auto mode is "a review, not a boundary". ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md)) Sample 2 sets the mode explicitly.

### Sample 2 — propose tests, write nothing (learning prototype, Experimental)

This is a second job in the same workflow file. Put it under `jobs:`, at the same indent level as `review:`. It uses the same `permissions:` and checkout as Sample 1; they are left out here to keep the sample short.

```yaml
  propose-tests:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    # permissions: and the checkout step are the same as in Sample 1
    steps:
      - name: Propose tests
        id: tests
        uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: |
            Read the source files changed in pull request #${{ github.event.pull_request.number }}.
            Propose at most 3 new tests. Do not edit any file.
            Return: has_proposals (boolean), tests (list of path, reason, code)
          claude_args: |
            --max-turns 8 --max-budget-usd 1.00 --permission-mode dontAsk --allowedTools "Read,Glob,Grep" --disallowedTools "Edit,Write,Bash" --json-schema '{"type":"object","properties":{"has_proposals":{"type":"boolean"},"tests":{"type":"array","items":{"type":"object","properties":{"path":{"type":"string"},"reason":{"type":"string"},"code":{"type":"string"}},"required":["path","reason","code"]}}},"required":["has_proposals"]}'

      - name: Show proposed tests
        if: fromJSON(steps.tests.outputs.structured_output || '{}').has_proposals == true
        env:
          PROPOSALS: ${{ steps.tests.outputs.structured_output }}
        run: echo "$PROPOSALS"
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' "Structured output" example, which detects flaky tests. What we kept: the `id`, the `Return:` line in the prompt, `--json-schema` inside `claude_args: |`, and the `fromJSON(... || '{}')` test in the next step's `if:`. What we changed: the prompt, the schema, the added flags, and the second step, which prints the result instead of re-running CI. The docs have no test-generation workflow, so this design is the content team's. Source for the pattern: [usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md)

**What each important part does**

- `id: tests` gives the step a name, so a later step can read its outputs. ([usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))
- The `prompt` is plain text, not a skill. So Claude has no shell and no GitHub API access unless you grant tools. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- `--permission-mode dontAsk` denies every call that would otherwise prompt. ([headless](https://code.claude.com/docs/en/headless), section "Auto-approve tools"; [permission modes](https://code.claude.com/docs/en/permission-modes)) **Partly verified inside the action:** the permission-modes page documents `dontAsk` for CI, and `claude_args` accepts any CLI argument, but the usage page shows only `acceptEdits` and `default`, and no page shows `dontAsk` working in the action (section 3.14). If `dontAsk` is not accepted in `claude_args`, swap in `--permission-mode default`. Lab step 9 is the check.
- `--allowedTools "Read,Glob,Grep"` lets the three read-only tools run without prompting. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- `--disallowedTools "Edit,Write,Bash"` uses bare names, so those three tools are removed from Claude's context. ([CLI reference](https://code.claude.com/docs/en/cli-reference)) That removes the three built-in tools from context. Whether the action's own commit tools (the security guide says the action can commit through wrapper scripts) are still available to a plain-text prompt is unconfirmed; lab step 8 is the check (section 10, "Not verified"). This follows the team advice in section 6: the agent proposes tests and never edits source files or existing tests.
- `--json-schema '...'` asks for validated data. The validated output goes in the `structured_output` field. ([headless](https://code.claude.com/docs/en/headless)) The schema is one long line because it is one flag value.
- The action's `structured_output` output is a JSON **string**. It is empty when the action skips the run. ([usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))
- `fromJSON(steps.tests.outputs.structured_output || '{}')` turns that string into an object. The `|| '{}'` supplies an empty object when the output is empty, so a skipped run does not break the `if:`. ([usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))
- The last step prints the proposals to the run log. It posts nothing to the pull request. A person copies a proposed test into a branch, runs it, and decides. Passing the value through `env:` and printing it with `echo` is content-team glue; `resources.md` has no reference code for it.

**What this prototype does not do**

- It does not post the proposals anywhere. They go to the run log only. Posting is possible: the GitHub Actions page says Claude can post to the issue or pull request when the prompt directs it to and it has a tool that can post. To allow it, grant a posting tool in `--allowedTools`, such as the inline-comment tool or `Bash(gh pr comment:*)` (sections 3.11 and 3.17 (a)). ([GitHub Actions](https://code.claude.com/docs/en/github-actions), [example](https://raw.githubusercontent.com/anthropics/claude-code-action/main/examples/pr-review-comprehensive.yml)) Granting such a tool means removing `Bash` from `--disallowedTools` or using the inline-comment tool instead, so rethink the deny list first. Sample 2b below shows one such variant.
- It does not run the proposed tests. A proposed test may not even pass.
- It does not prove a test is useful. See the mutation check in section 6.
- It does not tell the agent which files changed beyond the pull request number. The sources for this topic do not say what pull request context the action gives a plain-text prompt. If the agent cannot find the changed files, that is the first thing to fix in the lab.

### Sample 2b (added 2026-11, deepening) — post the proposals as a pull request comment (learning prototype, Experimental, team design)

This variant replaces the `propose-tests` job's `claude_args` so the agent can post. It follows the tool list of the repo's `pr-review-comprehensive.yml` example, which allows `Bash(gh pr comment:*)`, `Bash(gh pr diff:*)` and `Bash(gh pr view:*)` ([example](https://raw.githubusercontent.com/anthropics/claude-code-action/main/examples/pr-review-comprehensive.yml), summarised by a fetch tool, resources.md 10.7). The prompt must tell Claude to post, and a tool that can post must be allowed ([GitHub Actions](https://code.claude.com/docs/en/github-actions)).

```yaml
  propose-tests:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read
      pull-requests: read     # try read first; switch to write only if the log shows the comment refused (UNVERIFIED)
      issues: read
      id-token: write
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 1
      - uses: anthropics/claude-code-action@v1
        env:
          GH_TOKEN: ${{ github.token }}   # UNVERIFIED that gh needs or uses this
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: |
            Read pull request #${{ github.event.pull_request.number }} with gh pr diff.
            Propose at most 3 new tests. Do not edit any file.
            Post ONE comment with gh pr comment. Quote code in a fenced block.
          claude_args: '--max-turns 8 --max-budget-usd 1.00 --permission-mode dontAsk --allowedTools "Read,Glob,Grep,Bash(gh pr diff:*),Bash(gh pr view:*),Bash(gh pr comment:*)" --disallowedTools "Edit,Write,Bash(git push:*)"'
```

Not run by the content team — you will run and verify it in the lab.

**What changed from Sample 2.** The bare `Bash` is no longer removed, because `Bash(gh pr comment:*)` needs it. So the deny list is now `Edit`, `Write` and a scoped push block. A scoped rule such as `Bash(git push:*)` denies only matching calls ([CLI reference](https://code.claude.com/docs/en/cli-reference)). There is no `--json-schema`: the result is the comment itself.

**Workflow permissions: what the sources state.**

- Stated: the docs' read-only review example uses `contents: read`, `pull-requests: read`, `issues: read`, `id-token: write`, and posts inline comments through the inline-comment tool ([GitHub Actions](https://code.claude.com/docs/en/github-actions)). Whether a read-only job can post those comments with a custom app was not confirmed (resources.md 15.5).
- **Not stated:** which `permissions:` value `gh pr comment` needs, and whether `gh` finds a token in this job. `pull-requests: read` in the YAML is the least-privilege starting point, and `GH_TOKEN` is the content team's guess, marked UNVERIFIED. The Sample 4 note that a comment "would need `pull-requests: write`" is the same guess. Run with `pull-requests: read` first and read the log. Change it to `write` only if the log shows the comment was refused.
- Stated: interactive mode's docs example uses `pull-requests: write` and `contents: write` because that mode can commit ([GitHub Actions](https://code.claude.com/docs/en/github-actions)). This job does not need `contents: write`.

**Failure modes.**

- **Injected text echoed into a comment.** The agent reads pull request text and diffs, and hidden content can carry instructions; "bypasses may emerge" ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md)). A posting tool turns an injected instruction into public output on your pull request. Treat the comment as untrusted text. Mitigations from the sources: keep the tool list narrow and keep same-repository pull requests only. Team advice: a person reads the comment before copying code from it.
- **A write token in a job that reads untrusted text.** Sample 2 had no way to write. Sample 2b has one. If an attacker's text steers the agent, the write token is what it can use. Keep `contents` at read, keep forks off (`allow_fork_prs` default), and never use `pull_request_target` here ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md)). The sources do not say how far `Bash(gh pr comment:*)` can be stretched; broad Bash rules do weaken protection (`Bash(git:*)` can run programs), so treat any `Bash(...)` rule as wider than it looks ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md)).
- **Comment spam.** The job runs on every `synchronize`. Nothing here caps comments, and the example workflow sets no cap on findings either (resources.md 10.7). `use_sticky_comment` keeps one comment but applies to pull request comments from `pull_request` workflows only, default `false` ([usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md)). Whether it covers a comment posted with `gh` is not stated. The `concurrency` group from Sample 1 cancels older runs.
- **Silent no-post.** If the tool is denied under `dontAsk`, the run may end without a comment. Read the log for the denial; the job result after a `dontAsk` denial is not verified (section 3.14).

### Sample 3 — try the review locally before the pipeline (learning prototype)

```bash
gh pr diff "$1" | claude -p \
  --append-system-prompt "You are a security engineer. Review for vulnerabilities." \
  --output-format json \
  --max-turns 3 \
  --max-budget-usd 0.50
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs. What we added: `--max-turns 3` and `--max-budget-usd 0.50`. The docs command has neither. Source: [headless](https://code.claude.com/docs/en/headless), [CLI reference](https://code.claude.com/docs/en/cli-reference)

**What each important part does**

- `gh pr diff "$1"` prints the diff of the pull request whose number is the script's first argument. The `|` pipes that diff into Claude Code.
- `claude -p` runs non-interactively. It exits with code 0 on success and non-zero on failure. ([headless](https://code.claude.com/docs/en/headless))
- `--append-system-prompt` adds the reviewer instructions. ([headless](https://code.claude.com/docs/en/headless))
- `--output-format json` gives a JSON payload with `result`, `session_id` and `total_cost_usd`. The cost is a client-side estimate. ([headless](https://code.claude.com/docs/en/headless))
- The two limits are the same flags as in the workflow. Testing them here is cheaper than testing them in the pipeline.

### Sample 4 — guard against drafts and huge diffs before calling the model (learning prototype, team design) (added 2026-11, deepening)

This is team advice, not a docs sample. It spends no model money on drafts and on diffs above a size you choose. It needs only `pull-requests: read`.

```yaml
jobs:
  review:
    if: github.event.pull_request.draft == false
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read
      pull-requests: read
      issues: read
      id-token: write
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 1
      - name: Measure the diff
        id: size
        env:
          GH_TOKEN: ${{ github.token }}
          PR: ${{ github.event.pull_request.number }}
        run: |
          set -euo pipefail
          gh pr diff "$PR" --repo "$GITHUB_REPOSITORY" > pr.diff
          BYTES=$(wc -c < pr.diff)
          if [ "$BYTES" -eq 0 ]; then
            echo "::error::Fetched an empty diff. Refusing to continue."
            exit 1
          fi
          echo "bytes=$BYTES" >> "$GITHUB_OUTPUT"
          if [ "$BYTES" -gt 60000 ]; then
            echo "::warning::Diff is $BYTES bytes. Too large for automated review, please split."
          fi
      - uses: anthropics/claude-code-action@v1
        if: fromJSON(steps.size.outputs.bytes) <= 60000
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          # plugin, prompt and claude_args exactly as in Sample 1
```

Not run by the content team — you will run and verify it in the lab.

- The job-level `if` keeps draft pull requests off the runner. This is team advice. ([GitHub Actions](https://code.claude.com/docs/en/github-actions) says the review skill skips drafts; the job-level guard is ours.)
- `gh pr diff` prints the diff. We write it to `pr.diff`, then `wc -c < pr.diff` counts its bytes. The 60000 is a placeholder; pick a number from your own runs. Why 60000 and not a round 200000: the failing diff in issue #25662 was reported as "~120KB unified diff (~41K tokens)", and the reporter estimated the plugin "works fine for smaller PRs (estimated <25K tokens / <75KB diff)". That estimate is the reporter's, not a measured limit. A 200000-byte limit would let the reported 120KB diff through, so the guard would miss the one documented failure. 60000 is below both figures, with headroom. It is still a team choice, so set your own from your runs. ([issue](https://github.com/anthropics/claude-code/issues/25662))
- **Fail closed (fixed after review).** In a bash pipeline such as `gh pr diff ... | wc -c`, the exit status is that of the last command (`wc`) unless `pipefail` is set. If `gh` failed (bad token, missing permission, refused diff), `wc` would print 0, the step would succeed, and `0 <= 60000` would let the model step run on the very cases the guard should catch. So the step starts with `set -euo pipefail`, writes the diff to a file so a `gh` error fails the step, and treats 0 bytes as an error. (The GitHub REST page lists a 406 response for "Get a pull request" without explaining it, so a refused diff is possible. [GitHub REST docs](https://docs.github.com/en/rest/pulls/pulls)) The bash behaviour is general shell knowledge, not from resources.md; confirm it in the lab by running the step with a bad `GH_TOKEN`.
- **Failure mode:** if the diff cannot be fetched, the guard must stop the job, not report 0 bytes.
- `::warning::` writes a visible warning on the run. It posts nothing to the pull request. A comment would need `pull-requests: write`.
- The model step runs only when the diff is small enough. Issue #25662 (section 3.12) is why this guard is worth having: a large diff can make the review subagents fail and produce no findings, even in the log.
- Not verified: how GitHub treats a skipped step in the job summary. Observe it in the lab.

### Sample 5 — Bedrock with OIDC for `@claude` (learning prototype, adapted from the docs) (added 2026-11, deepening)

Shortened from the docs' Bedrock workflow. The `on:` triggers and the long `if:` are cut to keep it short. The docs include a trigger for newly opened issues as well. Source: [cloud providers](https://code.claude.com/docs/en/github-actions-cloud-providers.md)

```yaml
name: Claude PR Action
permissions:
  contents: write
  pull-requests: write
  issues: write
  id-token: write
on:
  issue_comment:
    types: [created]
  pull_request_review_comment:
    types: [created]
jobs:
  claude-pr:
    if: contains(github.event.comment.body, '@claude')
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - name: Generate GitHub App token
        id: app-token
        uses: actions/create-github-app-token@v2
        with:
          app-id: ${{ secrets.APP_ID }}
          private-key: ${{ secrets.APP_PRIVATE_KEY }}
      - name: Configure AWS Credentials (OIDC)
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: ${{ secrets.AWS_ROLE_TO_ASSUME }}
          aws-region: us-west-2
      - uses: anthropics/claude-code-action@v1
        with:
          github_token: ${{ steps.app-token.outputs.token }}
          use_bedrock: "true"
          claude_args: '--model us.anthropic.claude-sonnet-4-6'
```

Not run by the content team — you will run and verify it in the lab.

- `permissions` includes `id-token: write`: GitHub issues the OIDC token the cloud exchanges for credentials.
- The App-token step builds a custom GitHub App token (section 3.15). `github_token` passes it to the action.
- `configure-aws-credentials` swaps the OIDC token for temporary AWS credentials. No AWS key is stored. `AWS_ROLE_TO_ASSUME` holds only the role ARN.
- `use_bedrock: "true"` and the `us.` prefixed model ID select Bedrock (section 3.16).
- The docs' warning applies: on a public repo, these credential steps run before the action checks the commenter's write access. Add a write-access check before them. This workflow is a paper design unless you own an AWS account. Do not run it without approval.

### Sample 6 — check a proposed test with changed-line coverage and mutation testing (learning prototype, Experimental) (added 2026-11, deepening)

Commands from the `diff-cover` and `mutmut` docs, joined in a sequence for a Python project. The sequence is team design. Sources: [diff_cover](https://github.com/Bachmann1234/diff_cover), [mutmut](https://mutmut.readthedocs.io/en/latest/)

```bash
pip install pytest pytest-cov diff-cover mutmut
pytest --cov --cov-report=xml
diff-cover coverage.xml --fail-under=80
mutmut run
mutmut browse
```

Not run by the content team — you will run and verify it in the lab.

- `pytest --cov --cov-report=xml` runs the tests and writes `coverage.xml`. (`pytest-cov` is the plugin the diff-cover page names as an example coverage tool.)
- `diff-cover coverage.xml --fail-under=80` compares that report with `git diff` against `origin/main` and exits non-zero if fewer than 80 percent of changed lines are covered. The 80 is the docs' example number.
- `mutmut run` changes your code in small ways and runs the tests on each change. `mutmut browse` lists survivors. A survivor is a gap in the tests. Hand it back to the agent: "write a test that kills this mutant" (team design).
- Both tools run locally and are free. `mutmut` needs fork support; on Windows use WSL.

---

## 6. Real-world use

A production pipeline keeps the same skeleton. The differences are in the setup and in the guardrails around it.

**Setup**

- Two ways to set up. Quick: run `/install-github-app` from Claude Code. Manual: install the Claude GitHub App, add a secret, and copy a workflow file into `.github/workflows/`. Both need admin access to the repository. `/install-github-app` works only with github.com repositories. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- Quick setup creates `claude.yml` and optionally `claude-code-review.yml`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- Installing the Claude GitHub App accepts its full permission set, which includes read and write on Actions, Checks, Contents, Issues, Pull requests and Workflows. For stricter organisations the docs name a custom GitHub App with Contents, Issues and Pull requests as an option. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

**Authentication**

- Two secrets are possible. `ANTHROPIC_API_KEY` is a Claude Console API key, passed as `anthropic_api_key`. `CLAUDE_CODE_OAUTH_TOKEN` is a subscription token from `claude setup-token`, passed as `claude_code_oauth_token`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- For a secret shared across repositories, the docs say to use an API key. An OAuth token is tied to the subscription of the person who ran `claude setup-token`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- Team advice: use a separate, low-limit API key or Console workspace for CI, so that a leak or a runaway job is bounded.

**Layered limits (team advice, built on documented controls)**

- Use all of them together: workflow `timeout-minutes`, `--max-turns`, `--max-budget-usd`, a `concurrency` group with `cancel-in-progress: true`, and a spend alert in the Console.
- The budget cap is an estimate and can be passed. Set it well below your real budget. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- Keep feedback short. Ask for the top N findings, each with a file and a line. This cuts noise and cost.

**Pin the model**

The docs' example is `claude_args: "--max-turns 5 --model claude-sonnet-5 --mcp-config /path/to/config.json"`. Without `--model` the action uses the Claude Code default model. ([GitHub Actions](https://code.claude.com/docs/en/github-actions)) The model IDs in the docs' examples are inconsistent between pages, so pin the model with `--model` and verify the ID before you rely on it. ([usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))

**Tightening tools**

- Broad rules weaken protection. `Write` can reach outside the workspace. `Bash(git:*)` can run programs, for example through `git rebase --exec`. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))
- Block pushes with `--disallowedTools "Bash(git push:*)"`. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))
- `restrict_untrusted_prs` defaults to `true`. It denies package managers, test runners, interpreters and shells for authors without write access. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md), [usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))
- By default Claude cannot create pull requests. It gives a link to the pull request creation page, and a person must click it. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))
- In your own scripts, `--permission-prompts none` (v2.1.259 or later) denies anything that would prompt in print mode, instead of waiting. Earlier versions reject the flag with an unknown-option error. ([headless](https://code.claude.com/docs/en/headless))

**Test generation (team advice, not from the docs)**

- Have the agent write tests to a new branch, or as a patch or suggestion, for a person to review.
- Run the existing test suite on them.
- Never let the agent edit source files or existing tests in the same run.
- Check that a proposed test fails for a real bug. Change the code on purpose (this is called **mutating** it) and confirm the test now fails. A test that passes no matter what proves nothing.

**The agent is an advisor (team advice)**

Post findings as comments. Never auto-merge on the agent's word. Do not make the review a required check on its own: a skipped fork run succeeds without Claude's outputs, so the check can pass without a review. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))

**Prove the limits work (team advice)**

Run one test where the prompt asks for a blocked action, such as `git push`, and show it is denied. Run another with `--max-turns 1` and show the run stops. You will do both in the lab.

**Logs and secrets**

`show_full_output` is off by default. Turning it on can expose secrets, and on public repositories the logs are public. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))

**Production checklist from the deepening (added 2026-11, deepening)**

- Draft guard and diff-size guard before the model step (Sample 4). Never a required check on its own.
- Guidance in `CLAUDE.md` and the prompt, with a top-N cap and Important/Nit labels you test (section 3.11).
- Budget per pull request: `--max-turns`, `timeout-minutes`, a `concurrency` group, and `--max-budget-usd` if the lab shows the action honours it. Record `total_cost_usd` per run and compute the average per pull request (section 3.12).
- Quality log: labelled set of past pull requests, plus "resolved after a fix" versus "resolved with no change" (section 3.10).
- Identity: official app, or a custom app with three permissions (section 3.15). On a cloud route, OIDC with a dedicated account and a narrow role (section 3.16).
- `@claude` interactive mode for on-demand work (for example, test requests) with a different `trigger_phrase` if managed Code Review is also on, and no `allowed_non_write_users` (section 3.13).
- Test flow: agent proposes read-only; a normal CI job runs the tests; `diff-cover` and `mutmut` judge them; a human merges (sections 3.17, Sample 6).
- Prove it: ask for a denied action and read the log (not the job colour), run a draft pull request and record the job result.

**Other inputs you will meet**

| Input | What it does |
|---|---|
| `use_sticky_comment` | Keeps one comment for pull request comments. `pull_request` workflows only. Default `false`. |
| `track_progress` | Default `false`. |
| `settings` | A JSON string or a file path with Claude Code settings. |
| `branch_prefix` | Default `claude/`. |

Source for the table: [usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md).

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A review can miss bugs.** It is AI output. ([Code Review](https://code.claude.com/docs/en/code-review))
- **The budget cap is not exact.** It is a client-side estimate, and spend can pass it. ([CLI reference](https://code.claude.com/docs/en/cli-reference))
- **Fork pull requests get no review by default**, and on public repositories they get no secrets either. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))
- **Prompt injection is reduced, not removed.** "Bypasses may emerge." ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))
- **Auto mode is not a boundary.** When `allowed_non_write_users` or `allowed_bots` is set, or `ANTHROPIC_BASE_URL` is set, or `path_to_claude_code_executable` is set (or the `settings` input sets `env.ANTHROPIC_BASE_URL`, sets a `permissions.defaultMode` other than `auto`, or is a file path; full list in section 3.14), sessions keep the earlier defaults rather than auto mode. Add `--permission-mode auto` to opt in. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md), [usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))
- **Commits are unsigned** unless `use_commit_signing` or `ssh_signing_key` is set. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))
- **Test generation has no official workflow** in the pages listed in `resources.md`. Sample 2 is our own design.
- **No official way to measure the action's review quality** (added 2026-11, deepening). The dashboard and the severity-count gate exist for managed Code Review only. Use the labelled-set method in section 3.10. ([costs](https://code.claude.com/docs/en/code-review-costs.md))
- **Large pull requests have no official guidance** (added 2026-11, deepening). One locked bug report describes review subagents failing with no result on a diff of about 41K tokens. Not re-tested. ([issue](https://github.com/anthropics/claude-code/issues/25662))
- **A green job is not a review** (added 2026-11, deepening). The job result for draft, closed, trivial and already-reviewed skips is not stated on any official page. Only the fork skip is documented as "the step succeeds".
- **`REVIEW.md` does not steer the action** (added 2026-11, deepening). It is documented for managed Code Review only. For the action use `CLAUDE.md`, the `prompt` and `--append-system-prompt`.
- **Top-N and severity tiers are not action inputs** (added 2026-11, deepening). Write them into your prompt and test them.
- **`--max-budget-usd` and `dontAsk` inside the action are unconfirmed** (added 2026-11, deepening). Both are documented for the CLI. Prove them in the lab.
- **Cloud routes move the bill.** With Bedrock or Vertex the cost and quota are on your cloud account, and managed Code Review is unavailable. Prices were not looked up. ([Code Review](https://code.claude.com/docs/en/code-review))
- **Model aliases on Bedrock can cost more.** Unpinned, an alias resolves to Claude Code's built-in default, which can be Opus, billed at the Opus rate. ([Bedrock](https://code.claude.com/docs/en/amazon-bedrock.md))
- **Mutation testing and diff coverage are slow or partial signals** (added 2026-11, deepening). Their use as feedback to an agent is Experimental. PIT details and Stryker's formal score definition were not read.

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| The action with the `code-review` plugin (this lesson) | Open to anyone with an API key. Runs in your own CI. You control tools and limits. ([Code Review](https://code.claude.com/docs/en/code-review)) | You own the setup, the limits and the security. |
| Managed Code Review | Runs on Anthropic infrastructure. Posts inline comments plus a check run named "Claude Code Review". Read-only; it does not build or run code. Review levels: Quick, Standard (default), Deep. ([Code Review](https://code.claude.com/docs/en/code-review)) | Team and Enterprise plans only, GitHub only. It focuses on correctness, not "missing test coverage". |
| A headless script (`claude -p`, Sample 3) in any CI system | Same flags, no dependency on the action. The docs say to add `--bare` in CI. ([headless](https://code.claude.com/docs/en/headless)) | `--bare` skips CLAUDE.md, plugins and MCP servers, and needs `ANTHROPIC_API_KEY`. You pass context with `--append-system-prompt` and write the posting step yourself. ([headless](https://code.claude.com/docs/en/headless)) |
| Interactive mode (`@claude` in a comment) | A person asks for a review when they want one. ([GitHub Actions](https://code.claude.com/docs/en/github-actions)) | Not every change gets reviewed. |
| The action through Bedrock or Vertex with OIDC (added 2026-11, deepening) | No Claude API key and no static cloud credentials in the repo. ([cloud providers](https://code.claude.com/docs/en/github-actions-cloud-providers.md)) | Cloud IAM setup, cloud bill, easy to misconfigure the trust condition. |
| OIDC workload identity federation to the Claude API (added 2026-12, deepening) | No stored API key and no cloud account. Inputs `anthropic_federation_rule_id`, `anthropic_organization_id`, optional `anthropic_service_account_id` and `anthropic_workspace_id`; needs `id-token: write`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions)) | Console-side setup was not read. Not shown working in the lab here. |
| A custom GitHub App (added 2026-11, deepening) | Only Contents, Issues and Pull requests permissions. ([setup](https://github.com/anthropics/claude-code-action/blob/main/docs/setup.md)) | You make and rotate the app and its key. Covers the action only. |

**When not to use it**

- **As the only gate before a merge.** A skipped fork run succeeds without a review. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))
- **On fork pull requests from strangers, with secrets and broad tools.** Team advice: start with same-repository pull requests only, and keep `allow_fork_prs` at its default.
- **With `allowed_non_write_users`** unless you fully understand it. The docs mark it RISKY. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))
- **With `pull_request_target` or `workflow_run` and a plain checkout of the pull request.** These are two workflow triggers. With them the base repository's secrets are available. Do not check out an untrusted ref into the workspace root before the action runs. Check the pull request head into a subdirectory and pass `--add-dir pr-head`. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))
- **With no limits.** `--max-turns` has no default. ([CLI reference](https://code.claude.com/docs/en/cli-reference))

---

## 8. Common mistakes

**1. Removing the `--allowedTools` line for the inline-comment tool**

- *How to spot it:* the job succeeds, but no inline comments appear on the pull request.
- *How to fix it:* keep `--allowedTools "mcp__github_inline_comment__create_inline_comment"` in `claude_args`. The action starts the comment server only when that flag names the tool. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

**2. Forgetting `--comment` in the prompt**

- *How to spot it:* findings are in the run log only.
- *How to fix it:* add `--comment` to the `/code-review:code-review` prompt. Without it Claude posts nothing. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

**3. Expecting a comment from a plain `prompt`**

- *How to spot it:* an automation-mode job runs and you see nothing on the pull request.
- *How to fix it:* in automation mode, results go to the run log by default. Read the log, or use the review skill with `--comment`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

**4. Treating a green check as "reviewed"**

- *How to spot it:* a fork pull request, a draft, a trivial or already-commented pull request may show no comments; the job result for draft, trivial and already-commented skips is not stated in the docs read (observe it in the lab), while a fork skip succeeds. (A bot not in `allowed_bots`, or a user without write access, makes the run fail instead.)
- *How to fix it:* a skipped fork run succeeds without Claude's outputs. Do not make the review a required check on its own. In later steps, test for an empty `structured_output`. The job result for draft and trivial skips is not stated in the docs read: observe it in the lab. ([GitHub Actions](https://code.claude.com/docs/en/github-actions), [security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md), [usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))

**5. Reading `structured_output` without a fallback**

- *How to spot it:* the step after the action fails in its `if:` on skipped runs.
- *How to fix it:* write `fromJSON(steps.<id>.outputs.structured_output || '{}')`. The output is a JSON string and is empty when the action skips the run. ([usage](https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md))

**6. A plain-text prompt with no tools granted**

- *How to spot it:* the agent says it cannot run a command or reach GitHub.
- *How to fix it:* grant the specific tools with `--allowedTools` in `claude_args`, or a `permissions.allow` rule in `settings`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

**7. Granting broad tools to make an error go away**

- *How to spot it:* `claude_args` contains `Write`, bare `Bash`, or `Bash(git:*)`.
- *How to fix it:* grant narrow, scoped rules. `Write` can reach outside the workspace, and `Bash(git:*)` can run programs. Add `--disallowedTools "Bash(git push:*)"`. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))

**8. Relying on auto mode as the security boundary**

- *How to spot it:* no `--permission-mode` anywhere, and the plan says "the classifier will stop bad actions".
- *How to fix it:* "Auto mode is a review, not a boundary." Set the mode explicitly and use an allowlist. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))

**9. A rule with the space missing before `*`**

- *How to spot it:* `Bash(git diff*)` also allows `git diff-index`.
- *How to fix it:* write `Bash(git diff *)`, with the space. ([headless](https://code.claude.com/docs/en/headless))

**10. No limits, or trusting the budget cap to the cent**

- *How to spot it:* no `--max-turns`, no `timeout-minutes`, or a budget set exactly at what you can afford.
- *How to fix it:* set every layer, and set the cap below your real budget. The cap is an estimate and can be passed. ([CLI reference](https://code.claude.com/docs/en/cli-reference), [GitHub Actions](https://code.claude.com/docs/en/github-actions))

**11. A key in the workflow file**

- *How to spot it:* a string starting with the key's prefix appears in a `.yml` file or in git history.
- *How to fix it:* store it as a GitHub Secret and reference it as `${{ secrets.ANTHROPIC_API_KEY }}`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions)) Team advice: revoke the exposed key at once.

**12. Turning on `show_full_output` to debug, and leaving it on**

- *How to spot it:* `show_full_output: true` in a committed workflow.
- *How to fix it:* turn it off. It can expose secrets, and logs are public on public repositories. ([security guide](https://github.com/anthropics/claude-code-action/blob/main/docs/security.md))

**13. Old action syntax**

- *How to spot it:* the workflow uses `@beta`, `direct_prompt` or `mode`.
- *How to fix it:* change `@beta` to `@v1` and `direct_prompt` to `prompt`, and remove `mode`. ([GitHub Actions](https://code.claude.com/docs/en/github-actions))

**14. Accepting a generated test because it passes**

- *How to spot it:* the proposed test is green, and nobody checked that it can ever go red.
- *How to fix it:* mutate the code and confirm the test fails. This is team advice, not a statement from the docs. Section 3.17 and Sample 6 show tools (`mutmut`, Stryker, `diff-cover`) that do this.

**15. Silent empty review on a big diff** (added 2026-11, deepening)

- *How to spot it:* a large pull request, a job that exits 0, and a log with no findings and no subagent result. Note that "no comments on the pull request" alone is not the sign: without `--comment` nothing is posted anyway. Issue #25662 reports subagent `Read` failures ("File content (41722 tokens) exceeds maximum allowed tokens (25000)") and turn exhaustion. A large diff can make the review subagents fail and produce no findings, even in the log.
- *How to fix it:* measure the diff first and warn above a threshold (Sample 4); split the pull request. Fail or warn when a non-trivial diff gives no findings and no summary. ([issue](https://github.com/anthropics/claude-code/issues/25662))

**16. Expecting `REVIEW.md` or a `REVIEW.md` change in the same pull request to steer the action** (added 2026-11, deepening)

- *How to spot it:* you added `REVIEW.md` rules and the action's output did not change.
- *How to fix it:* `REVIEW.md` is documented for managed Code Review only, and is read from the base or default branch, not from the pull request. For the action, use `CLAUDE.md`, the `prompt` or `--append-system-prompt`. ([customize](https://code.claude.com/docs/en/code-review-customize.md))

**17. Using job colour to judge a blocked tool call** (added 2026-11, deepening)

- *How to spot it:* you test a denied action, the job stays green, and you think the guardrail failed.
- *How to fix it:* in auto mode in `-p` runs, repeated blocks do not stop the run (3 in a row or 20 total, not configurable). The docs do not say this for `dontAsk`, so the job result after a `dontAsk` denial is something to observe, not assume. Read the log for the denial. Do not use job colour as the test. ([permission modes](https://code.claude.com/docs/en/permission-modes))

**18. Cloud sign-in fails with OIDC** (added 2026-11, deepening)

- *How to spot it:* the credentials step fails or the model call is denied.
- *How to fix it:* the docs say "usually an OIDC misconfiguration". Check `id-token: write`, that the trust condition's repository matches exactly (for example `repo:your-org/your-repo:*`), and that secret names match. On Bedrock also check the model ID prefix (`us.` and so on) and access in every region of the group. ([cloud providers](https://code.claude.com/docs/en/github-actions-cloud-providers.md), [Bedrock](https://code.claude.com/docs/en/amazon-bedrock.md))

**19. Old model IDs or action versions copied from the old cloud-providers file** (added 2026-11, deepening)

- *How to spot it:* `claude-4-0-sonnet-20250805` or `anthropic.claude-4-0-sonnet-20250805-v1:0` in your workflow.
- *How to fix it:* use the official docs page and verify the ID in the cloud console. Pin the model. ([old file](https://github.com/anthropics/claude-code-action/blob/main/docs/cloud-providers.md))

**20. `@claude` trigger collides with managed Code Review, or a commit does not start CI** (added 2026-11, deepening)

- *How to spot it:* `@claude review` starts two reviews; or tests do not run after Claude's commit.
- *How to fix it:* set a different `trigger_phrase` for the action. Commits made with the default `GITHUB_TOKEN` do not trigger other workflows; use the Claude GitHub App, a custom app token or a personal access token. ([PR reviews](https://code.claude.com/docs/en/code-review-pull-requests.md), [GitHub Actions](https://code.claude.com/docs/en/github-actions))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. This pipeline has two layers of permission. Name each layer, say where it is written in the workflow file, and say what it controls. Then explain why the review job can post an inline comment even though its workflow permission is `pull-requests: read` in the docs' example, and which one line makes the posting possible.
2. A teammate says: "The review job is green on this pull request, so the agent found no problems." Give three different reasons the job can be green without any review having happened. For each, say how you would tell.
3. You must keep the cost of this pipeline bounded. List every limit you would set, say where each one goes, and say what each one cannot protect you from. Then explain why Sample 2 denies `Edit`, `Write` and `Bash`, and how you would prove a proposed test is worth keeping.
4. (added 2026-11, deepening) You want to know whether your review setup is any good. Describe how you would measure precision and recall for the action, and say why the managed dashboard does not help you. Then say how you would put "at most 5 findings, label each Important or Nit" into the pipeline, and why `REVIEW.md` is not the place.
5. (added 2026-11, deepening) A pull request with 2,000 changed lines gives a green job and no comments. Give the likely causes, what is and is not verified about them, and what you would add to the workflow so this cannot stay silent. Also say what a green job on a draft pull request does and does not tell you.
6. (added 2026-11, deepening) Explain how a Bedrock or Vertex run avoids a stored credential, which workflow permission it needs, what a custom GitHub App changes, and how you would show that `--permission-mode dontAsk` really denies a call inside the action, given that no page shows it. Then explain how you would use `diff-cover` and `mutmut` to judge a generated test.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Claude Code GitHub Actions — https://code.claude.com/docs/en/github-actions
- claude-code-action security guide — https://github.com/anthropics/claude-code-action/blob/main/docs/security.md
- claude-code-action usage and inputs — https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md
- CLI reference — https://code.claude.com/docs/en/cli-reference (only part of this page was read, up to the `--tmux` flag)
- Run Claude Code programmatically (headless) — https://code.claude.com/docs/en/headless
- Code Review (managed) — https://code.claude.com/docs/en/code-review

Added 2026-11 (deepening):

- GitHub Actions with cloud providers — https://code.claude.com/docs/en/github-actions-cloud-providers.md
- Amazon Bedrock — https://code.claude.com/docs/en/amazon-bedrock.md
- Customize Code Review (REVIEW.md) — https://code.claude.com/docs/en/code-review-customize.md
- Read and request reviews on a PR — https://code.claude.com/docs/en/code-review-pull-requests.md
- Code Review costs and usage — https://code.claude.com/docs/en/code-review-costs.md
- code-review plugin README — https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review
- claude-code-action setup — https://github.com/anthropics/claude-code-action/blob/main/docs/setup.md
- claude-code-action FAQ — https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md
- claude-code-action older cloud-providers file — https://github.com/anthropics/claude-code-action/blob/main/docs/cloud-providers.md
- Permission modes — https://code.claude.com/docs/en/permission-modes
- Action examples directory — https://github.com/anthropics/claude-code-action/tree/main/examples
- Example prompt (pr-review-comprehensive.yml) — https://raw.githubusercontent.com/anthropics/claude-code-action/main/examples/pr-review-comprehensive.yml
- Bug report on large PRs — https://github.com/anthropics/claude-code/issues/25662
- GitHub REST docs, pulls — https://docs.github.com/en/rest/pulls/pulls
- mutmut — https://mutmut.readthedocs.io/en/latest/
- Stryker — https://stryker-mutator.io/docs/
- PIT quickstart — https://pitest.org/quickstart/
- diff_cover — https://github.com/Bachmann1234/diff_cover

**Not verified in the sources — check in the lab before relying on it**

- The example code was adapted from the docs and has not been run.
- No official workflow for AI test generation in CI was found. Sample 2 is the content team's design. The examples directory listing was opened (file names only, in section 3.17); the contents of `ci-failure-auto-fix.yml` and `test-failure-analysis.yml` were not read, and `pr-review-comprehensive.yml` was seen only through a summary.
- Added 2026-11 (deepening): the job result for draft, closed, trivial and already-reviewed skips; whether `--permission-mode dontAsk` and `--max-budget-usd` work inside the action; large-PR behaviour today; a per-PR cost for the action; an official quality-measuring method for the action; whether a custom app with only three permissions can post inline comments; whether the action reads `REVIEW.md`; PIT's Maven goal; Stryker's formal score definition; mutmut's supported Python versions; coverage-guided test generation as an agent technique; Vertex and Foundry pages (Vertex facts come from one page); the last part of the permission-modes page; cloud prices. Section 3.14 holds the skip table.
- Whether `--max-turns`, `--max-budget-usd` and `--permission-mode dontAsk` behave inside the action exactly as they do in `claude -p`. The docs show `--max-turns` in `claude_args`. The CLI reference states that `--max-budget-usd` is "print mode only" and needs v2.1.217 or later, and the sources do not say which Claude Code version the action runs. For the action, the security guide and usage page name `acceptEdits` or `default` for a strict allowlist; the permission-modes page documents `dontAsk` for CI, but no page shows it inside the action (section 3.14).
- Added 2026-12-01: the job result after a `dontAsk` denial. The permission-modes page says a blocked call does not stop the run in auto mode (repeated-block thresholds); it does not say whether a `dontAsk` denial stops or fails a run. Observe the job result (green or red) in lab step 9.
- Added 2026-12-01: whether the action's own commit tools are available to a plain-text prompt when `Edit`, `Write` and `Bash` are removed with `--disallowedTools` (the security guide says commits go through wrapper scripts). Lab step 8 is the check.
- Whether a `claude_args: |` block may hold several flags on one long line as in Sample 2. The docs' example has a single `--json-schema` flag there.
- What pull request context the action gives a plain-text prompt, and whether `Read`, `Glob` and `Grep` need an allow rule. The docs say only that there is "no shell or GitHub API access" until tools are granted.
- Whether the review skill still posts when `--max-budget-usd` or `--max-turns` stops the run early, and the exact JSON a budget stop produces.
- How GitHub applies `concurrency`, `cancel-in-progress` and `timeout-minutes`. The docs name them as cost controls but the sources do not describe them.
- The `env:` plus `echo` step in Sample 2. It is ordinary workflow glue with no reference code in the sources.
- The exact `claude-code-review.yml` file that quick setup writes.
- Valid model IDs. The docs show `claude-sonnet-5` and `claude-opus-5-5` on one page and an older ID on another. The models overview page was not opened.
- Prices. None were looked up, so the `1.00` and `0.50` budgets are placeholders.
- The current Claude Code version number.
