# Resources: 13.5 Claude Code in a CI pipeline: refactoring, documentation and migration jobs

Researched 2026-11-25. Outcome: build one scheduled or on-demand job that makes a change, proves it with tests and opens a pull request for a person to approve. Prerequisite: 13.4 (its lesson.md was read on 2026-11-26 and names were aligned: it uses `--max-turns 15 --max-budget-usd 1.00` in `claude_args`, `timeout-minutes: 10`, a `concurrency` group with `cancel-in-progress: true`, least-privilege `permissions:`, and `--permission-mode dontAsk` with a "Could not verify inside the action" caveat; its budget values are labelled placeholders).

Notes-for-team item that names 13.5: "13.1, 13.2, 13.4, 13.5 and 16.4 involve pushing or publishing. The learner approves before anything is pushed, posted or published." The lesson must have the learner approve before the first push or PR (use a throwaway or personal repo).

## 1. Key facts

1. The Claude Code GitHub Action is `anthropics/claude-code-action`; it runs Claude Code inside repository workflows. Use `@v1`. https://code.claude.com/docs/en/github-actions
2. Two modes. Interactive mode: no `prompt` input, Claude waits for the trigger phrase (`@claude` by default). Automation mode: a `prompt` input is given, Claude runs without a mention; by default results appear in the workflow run log, not a comment. https://code.claude.com/docs/en/github-actions
3. Scheduled and on-demand jobs use automation mode (`prompt` set) on any GitHub event, including `schedule` (cron). https://code.claude.com/docs/en/github-actions
4. For a plain-text prompt, Claude has no shell or GitHub API access until you grant tools with `--allowedTools` in `claude_args` or a `permissions.allow` rule in the `settings` input. https://code.claude.com/docs/en/github-actions
5. Action inputs: `prompt` (text or skill invocation), `claude_args` (CLI args), `anthropic_api_key`, `claude_code_oauth_token` (from `claude setup-token`), `github_token`, `plugin_marketplaces`, `plugins`, `settings` (JSON string or file path), `trigger_phrase` (default `@claude`), `use_bedrock`, `use_vertex`, `use_foundry`. https://code.claude.com/docs/en/github-actions
6. `claude_args` accepts any CLI argument. Common: `--max-turns` (limit turns), `--model`, `--mcp-config`, `--allowedTools` (comma-separated; alias `--allowed-tools`), `--debug`. https://code.claude.com/docs/en/github-actions
7. Secrets: store `ANTHROPIC_API_KEY` (Console API key) or `CLAUDE_CODE_OAUTH_TOKEN` as repository secrets; never commit keys. Pass them via `anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}`. For a secret shared across repos, docs recommend an API key, since an OAuth token is tied to the subscription of the person who ran `claude setup-token`. https://code.claude.com/docs/en/github-actions
8. Quick setup is `/install-github-app` from Claude Code (github.com repos only; needs repo admin and the `gh` CLI). Manual setup: install the Claude GitHub App, add the secret, copy `examples/claude.yml` into `.github/workflows/`. https://code.claude.com/docs/en/github-actions
9a. `id-token: write` is "required for the Claude Code GitHub Action's default GitHub App authentication". https://code.claude.com/docs/en/github-actions
9b. The page lists the Claude GitHub App permissions the action relies on: Contents (read and write, "so Claude can modify repository files"), Issues (read and write) and Pull requests (read and write, "so Claude can create PRs and push changes"). Its @claude example workflow sets `contents: write`, `pull-requests: write`, `issues: write`, `id-token: write`, `actions: read`. https://code.claude.com/docs/en/github-actions
9c. The need for workflow-level `contents: write` and `pull-requests: write` when `peter-evans/create-pull-request` uses `GITHUB_TOKEN` comes from the create-pull-request README (see fact 14), not from the Claude page. https://github.com/peter-evans/create-pull-request
10. Scheduled-run actor check: the action rejects a bot actor unless it is listed in `allowed_bots`. This applies to scheduled runs, which GitHub attributes to a repository user, usually the one who last changed the workflow's `cron`. Events no user authors (such as `schedule`) skip the write-access check. https://code.claude.com/docs/en/github-actions
11. By default Claude does not create pull requests: it commits to a branch and provides a link; "The user must click the link and create the PR themselves". Its push can't update any other branch. https://github.com/anthropics/claude-code-action/blob/main/docs/security.md
12. So an unattended job needs a separate PR-opening step. `peter-evans/create-pull-request@v8` is one option; repo must allow it under Settings > Actions > General > Workflow permissions. https://github.com/peter-evans/create-pull-request
13. create-pull-request inputs (defaults): `token` (GITHUB_TOKEN), `branch` (`create-pull-request/patch`), `base` (branch checked out), `commit-message` (`[create-pull-request] automated change`), `title` (`Changes by create-pull-request action`), `body` (`body-path` takes precedence). https://github.com/peter-evans/create-pull-request
14. PRs created with the default `GITHUB_TOKEN` do not trigger `on: push` or `on: pull_request` workflows; use a PAT or GitHub App token to get them. For repos created after Feb 2, 2023 using `GITHUB_TOKEN`, set `contents: write` and `pull-requests: write`. https://github.com/peter-evans/create-pull-request
15. Related action troubleshooting: GitHub doesn't trigger workflows on commits made with the default `GITHUB_TOKEN`. If you pass `github_token: ${{ secrets.GITHUB_TOKEN }}` to the Claude action, remove it so it authenticates as the Claude GitHub App. https://code.claude.com/docs/en/github-actions
16. `schedule` event: POSIX cron, five fields (minute, hour, day of month, month, day of week); `@daily`-style shorthands are not supported; runs in UTC unless `timezone` (IANA) is set; runs only on the latest commit of the default branch and only if the file exists there; shortest interval 5 minutes; runs may be delayed at high load (e.g. top of the hour). https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
17. Scheduled workflows in public repos are automatically disabled after 60 days without repository activity (the Claude docs say the same). https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
18. `workflow_dispatch` gives an on-demand run. The "Run workflow" button appears only if the file exists on the default branch. Inputs support types such as `choice`, `boolean`, `environment`; max 25 top-level inputs. Trigger from CLI: `gh workflow run run-tests.yml -f logLevel=warning -f tags=false`. https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
19. Headless CLI: `claude -p "<prompt>"` runs non-interactively; exit code 0 on success, non-zero on failure; failures inside the run (e.g. missing auth) print as the result on stdout. SIGTERM exits with 143. https://code.claude.com/docs/en/headless
20. `--output-format` values: `text` (default), `json` (result, session ID, metadata), `stream-json` (newline-delimited events). JSON output includes `total_cost_usd` (a client-side estimate). https://code.claude.com/docs/en/headless
21. `--json-schema` with `--output-format json` puts schema-conforming data in `structured_output`; if the run ends without valid output the field is absent, so check it exists. https://code.claude.com/docs/en/headless
22. `--bare` skips auto-discovery of hooks, skills, plugins, MCP servers, auto memory and CLAUDE.md; docs call it the recommended mode for scripted calls and say it will become the default for `-p` later. Bare mode needs `ANTHROPIC_API_KEY` (never reads OAuth/keychain). https://code.claude.com/docs/en/headless
23. Permission modes for `-p` via `--permission-mode`: `auto` (classifier reviews actions), `dontAsk` (denies every call that would prompt; for locked-down CI), `acceptEdits` (file writes and common filesystem commands like `mkdir`, `touch`, `mv`, `cp` auto-approved; other shell commands still need an allow rule). https://code.claude.com/docs/en/headless
24. `--permission-prompts none` (v2.1.259+) denies anything that would prompt, for unattended runs such as scheduled jobs. `--allowedTools` uses permission rule syntax, e.g. `Bash(git diff *)`; the space before `*` matters (`Bash(git diff*)` would also match `git diff-index`). https://code.claude.com/docs/en/headless
25. Cost and runaway controls named in the docs: `--max-turns` in `claude_args`, workflow-level timeouts, GitHub concurrency controls, concise CLAUDE.md; `--max-budget-usd` is a CLI cap (named on the headless page). Each run uses GitHub Actions minutes plus API tokens. https://code.claude.com/docs/en/github-actions and https://code.claude.com/docs/en/headless
26. `concurrency` ensures only one job/workflow in the same group runs at a time; `cancel-in-progress: true` cancels the running one. `permissions` sets `GITHUB_TOKEN` access (`read`, `write`, `none`; unspecified ones are `none`). https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions
27. Security: prompt-injection warning ("Beware of potential hidden markdown when tagging Claude on untrusted content"); "Auto mode is a review, not a boundary" (for a strict allowlist use `--permission-mode acceptEdits` or `default`); `--disallowedTools "Bash(git push:*)"` can stop pushes; enable branch protection on the default branch; commits by Claude are unsigned by default (`use_commit_signing: true` is an option). https://github.com/anthropics/claude-code-action/blob/main/docs/security.md
28. CLAUDE.md in the repo root sets style, rules and patterns that Claude follows when creating PRs; Claude reads it on every run, so keep it concise. https://code.claude.com/docs/en/github-actions
29. Upgrade from beta: `@beta` to `@v1`, remove `mode`, `direct_prompt` becomes `prompt`, CLI options like `max_turns`/`model` move into `claude_args`, `custom_instructions` becomes `--append-system-prompt`. https://code.claude.com/docs/en/github-actions

30. Fixed-branch behaviour (documented; still have the learner observe it): create-pull-request README says "If a pull request already exists it will be updated if necessary." and, if the existing PR needs no changes, the action takes no further action. https://github.com/peter-evans/create-pull-request
31. Tool names in `--allowedTools`: "Listing `Read` and `Edit` lets Claude read and edit files without asking for permission, apart from reads from network paths." Calls to tools you didn't list run if they need no approval; in a Manual mode `claude -p` run, a call that needs approval is denied unless something approves it. https://code.claude.com/docs/en/headless
32. Branch naming by the action: "Claude commits code changes to a new branch, or to the pull request's branch, through wrapper scripts in the action." "With `prompt`, a run on an issue commits to `issue-N`. A run on a pull request commits to the pull request's branch, or to `pr-N` if that branch isn't known to be in this repository. `issue-N` and `pr-N` start from the base branch. To use another branch, set `CLAUDE_BRANCH` in the step's `env`." (Not stated for a `schedule` run with no issue or PR; the lesson should say so.) Deny rules for `git add`, `git rm`, `git commit`, `git push` must go in `claude_args` to cover the wrapper scripts; a deny rule in a settings file doesn't. https://github.com/anthropics/claude-code-action/blob/main/docs/security.md

## 1A. Deepening key facts (added 2026-11, deepening)

Researched 2026-11-27 against the DEPTH_AUDIT.md work list for 13.5. Each subsection below closes one audit bullet. Where a fact came through a summarising fetch tool rather than a page read line by line, that is stated.

### 1A.1 Does the action commit or push on a schedule run? (added 2026-11, deepening)

A1. The Claude docs pages do not say what branch a `schedule` or `workflow_dispatch` run commits to, and name no push on such a run. The only scheduled example in the action's `docs/solutions.md` ("Scheduled Repository Maintenance", `cron: "0 0 * * 0"` plus `workflow_dispatch`) asks Claude to create an issue and comment on PRs; its `claude_args` is `--allowedTools "Read,Bash(npm:*),Bash(gh issue:*),Bash(git:*)"`. It contains no `gh pr create`. https://github.com/anthropics/claude-code-action/blob/main/docs/solutions.md (read through a summarising fetch tool)
A2. The one example in that file that commits is "Documentation Sync on API Changes": trigger `pull_request` (types `opened`, `synchronize`, with `paths` filters), prompt "Commit any documentation updates to this PR branch.", `--allowedTools "Read,Write,Edit,Bash(git:*)"`. It commits to an existing PR branch, not a new branch and not on a schedule. https://github.com/anthropics/claude-code-action/blob/main/docs/solutions.md
A3. FAQ: "Claude doesn't create PRs by default. Instead, it pushes commits to a branch and provides a link to a pre-filled PR submission page." Also: "Claude only creates and pushes commits. It does not merge branches, rebase, force push, or perform other destructive git operations", and it is configured to "Never push to branches other than where it was invoked (either its own branch or the PR branch)". The FAQ does not mention `schedule` or `workflow_dispatch`. https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md
A4. Source reading (summarising fetch tool, not line-verified). `src/github/operations/branch.ts`: `setupBranch` tests only `context.isPR`, so any non-PR event takes the "issue" path (`entityType = isPR ? "pr" : "issue"`); on the default path it runs `git checkout -b <newBranch>` locally and that file contains no push. `src/modes/agent/index.ts`: agent mode picks `context.inputs.baseBranch || defaultBranch`, creates no tracking comment, adds `--permission-mode auto` when `defaultsToAutoMode()` is true, and user `claude_args` come last so another `--permission-mode` there wins. It runs `checkHumanActor` first "to prevent bot-triggered loops". https://raw.githubusercontent.com/anthropics/claude-code-action/main/src/github/operations/branch.ts and https://raw.githubusercontent.com/anthropics/claude-code-action/main/src/modes/agent/index.ts
A5. Result for the lesson: it is PARTLY VERIFIED that the action does not itself publish a branch or PR on a schedule run. What is confirmed from sources is (a) the documented defaults in A3, (b) no scheduled example pushes anything, (c) the code reading in A4. What is not confirmed is whether a prompt-driven `git push` from a `schedule` run would succeed. So a design that does not depend on the action pushing is the safe one; `peter-evans/create-pull-request` documents that it picks up working-tree changes and unpushed commits (A6).
A6. create-pull-request: the action checks for changes in the Actions workspace, including "untracked (new) files" and "tracked (modified) files", and also "commits made during the workflow that have not been pushed". `.gitignore` is respected. For self-made commits the repository "must be checked out on a branch with a remote". https://github.com/peter-evans/create-pull-request (summarised by fetch tool)
A7. Action inputs that control branches and commits (names and defaults from `action.yml`): `branch_prefix` (default `claude/`), `base_branch` (no default; defaults to the repo default branch), `branch_name_template` (default empty; variables such as `{{prefix}}`, `{{entityType}}`, `{{description}}`), `use_commit_signing` (default `"false"`; when false standard git commands are used), `ssh_signing_key` (takes precedence over `use_commit_signing`), `bot_id` (default `"41898282"`), `bot_name` (default `"claude[bot]"`). https://raw.githubusercontent.com/anthropics/claude-code-action/main/action.yml
A8. Action outputs: `conclusion` (`success` or `failure`), `execution_file`, `branch_name` ("Branch created by Claude Code for this execution", paraphrased), `github_token`, `structured_output` (JSON string, only when `--json-schema` is in `claude_args`), `session_id`. A later step can read `fromJSON(steps.<id>.outputs.structured_output || '{}')`; the `|| '{}'` is needed because the output is empty when the action skips the run. https://raw.githubusercontent.com/anthropics/claude-code-action/main/action.yml and https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md
A9. `display_report` (default `"false"`) shows the Claude Code report in the GitHub Step Summary. `show_full_output` (default `"false"`) shows full JSON output "which may expose secrets in logs". https://raw.githubusercontent.com/anthropics/claude-code-action/main/action.yml
A10. usage.md: "The action runs Claude in auto mode by default." The `allowed_tools` input is deprecated; use `claude_args: "--allowedTools Edit,Read,Write"`. `mode` and `direct_prompt` are deprecated. https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md

### 1B. Three kinds of job, and the extra mechanism for each (added 2026-11, deepening)

B1. Verified building blocks per job kind. Documentation job: agent edits files (`Read`, `Edit`, `Write`) and the PR step publishes them (A6). Refactor job: a deterministic codemod does the bulk (B3 to B6), the agent is optional. Migration job: either a codemod or a dependency bot (B10, B11) for known version bumps; the agent is for code changes the bump forces. The split of these three kinds is the lesson's framing; the individual tools below are what the sources support.
B2. Documented example of a docs-sync job that commits: A2.

### 1B.1 Refactor and migration technique: codemods and AST tools (added 2026-11, deepening)

B3. jscodeshift is "a toolkit for running codemods over multiple JavaScript or TypeScript files" and wraps recast to preserve code style. CLI: `jscodeshift -t transform.js path`; `-t` transform file (default `./transform.js`), `-d`/`--dry` runs without writing, `-p`/`--print` prints output, `--parser` (`babel` default, `babylon`, `flow`, `ts`, `tsx`), `--extensions` (default `js`). A transform exports `function (fileInfo, api, options)` and returns the new source, or nothing to leave the file alone. https://github.com/facebook/jscodeshift
B4. ast-grep rewrites by pattern. `ast-grep run --pattern 'foo' --rewrite 'bar' --lang python` prints a diff; `--interactive` asks before each change; `--update-all` or `-U` applies all changes. A YAML rule is run with `ast-grep scan -r <rule-file> <target>` and may carry a `fix:` template; meta variables such as `$X`, `$Y` are replaced by what they matched. https://ast-grep.github.io/guide/rewrite-code.html
B5. LibCST codemods (Python) are "an abstraction on top of LibCST for performing large-scale changes to an entire codebase". Run: `python3 -m libcst.tool codemod <module.ClassName> <path>`, for example `python3 -m libcst.tool codemod convert_format_to_fstring.ConvertFormatStringCommand .`. `-x` loads any module as a codemod. The page does not document `-j`, `--no-format`, `--unified-diff`; use `--help`. https://libcst.readthedocs.io/en/latest/codemods_tutorial.html
B6. Failure mode to teach (from the tool docs' own design): a codemod changes only what its pattern matches, so its diff is predictable; an LLM edit is not. The docs do not compare the two; that comparison is section 7.
B7. Batching with a matrix: `jobs.<job_id>.strategy.matrix` runs one job per combination; `strategy.fail-fast` controls whether one failure cancels others; `strategy.max-parallel` caps concurrent jobs; `matrix.include` adds or expands combinations; `matrix.exclude` removes them. https://docs.github.com/en/actions/using-jobs/using-a-matrix-for-your-jobs (the 256-job limit was asked for; that page did not state it, so it is unverified)
B8. Progress tracking and sharing between jobs: `actions/upload-artifact@v4` and `actions/download-artifact@v5` "share data between jobs in a workflow" (versions as shown on the page; the page states no default retention period, only that `retention-days` "cannot exceed the retention limit set by the repository, organization, or enterprise"). Job outputs: "Outputs can be a maximum of 1 MB per job. The total of all outputs in a workflow run can be a maximum of 50 MB." https://docs.github.com/en/actions/using-workflows/storing-workflow-data-as-artifacts and https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions
B9. `jobs.<job_id>.needs`: "identify any jobs that must complete successfully before this job will run." `jobs.<job_id>.if` stops a job unless a condition is met. `jobs.<job_id>.timeout-minutes`: "The maximum number of minutes to let a job run before GitHub automatically cancels it. Default: 360". This closes the earlier "could not verify" on the default. https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions

### 1B.2 Library and model-version migrations; Dependabot and Renovate (added 2026-11, deepening)

B10. Dependabot version updates: file `.github/dependabot.yml`; `version: 2` is mandatory and "The file must start with `version: 2`"; `updates` is mandatory with one entry per package manager; each entry has `package-ecosystem`, `directory` (or `directories`) and `schedule.interval`. `package-ecosystem: "github-actions"` covers workflow files in `.github/workflows`. "If it finds outdated dependencies, it will raise pull requests against the default branch." `open-pull-requests-limit: 0` disables a package manager. https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuring-dependabot-version-updates
B11. Renovate: "Automated dependency updates. Multi-platform and multi-language."; it opens pull requests that update dependencies and lock files and can schedule them; open source under AGPL-3.0-only. The page opened did not name the config file or the onboarding PR, so those are not stated here. https://docs.renovatebot.com/
B12. Anthropic model lifecycle terms: Active, Legacy, Deprecated ("still functional but no longer recommended"; a replacement and retirement date are given), Retired ("Requests to retired models fail"). On the Claude API a retired model returns "404 `not_found_error`". Anthropic gives "at least 60 days' notice before model retirement for publicly released models". https://platform.claude.com/docs/en/about-claude/model-deprecations
B13. Re-read 2026-12-01 (first read 2026-11-27): `claude-sonnet-4-5-20250929` is now **Retired** in the status table (deprecated September 30, 2026; retirement date November 30, 2026); recommended replacement `claude-sonnet-5-5`. The page's note: "This model was retired on Anthropic-operated platforms on November 30, 2026. It is available as a deprecated model on Amazon Bedrock (`bedrock-runtime`)." `claude-opus-4-5-20251101` Deprecated November 23, 2026, retirement January 22, 2027, replacement `claude-opus-5-5`; `claude-sonnet-5-5` and `claude-opus-5-5` Active. Sonnet section: "This retirement includes `claude-sonnet-4-5`, the same model's ID without a date." Opus section: "This retirement includes `claude-opus-4-5`, the same model's ID without a date." So both retirements cover the undated ID too. https://platform.claude.com/docs/en/about-claude/model-deprecations
B14. Finding where a model is used: the page says to open the Claude Console Usage page, click Export, and review the CSV "broken down by API key and model". Migration instructions live in "Migration guides" (https://platform.claude.com/docs/en/about-claude/models/migration-guide, linked from the page, not opened). The page advises "thorough testing of your applications with the new models well before the retirement date". https://platform.claude.com/docs/en/about-claude/model-deprecations
B15. Parameter removals can ride along with a model change: `temperature`, `top_p`, `top_k` are "Removed in API version `2026-10-21`" and return a 400 error; earlier API versions return it when set to a non-default value on Claude 4.7 and later models. So a model-ID migration job must also search for these parameters. https://platform.claude.com/docs/en/about-claude/model-deprecations
B16. Neither Dependabot nor Renovate page opened says it can bump a model ID string in application code. That is not stated; a model-ID bump is a code search-and-replace job (codemod or agent), see section 7.

### 1C. Proving behaviour is preserved (added 2026-11, deepening)

C1. A characterization test (also "Golden Master Testing") describes "the actual behavior of an existing piece of software"; you run the existing code with chosen inputs, record the outputs, and assert that future versions produce the same. The term is credited to Michael Feathers (*Working Effectively with Legacy Code*). They "provide a safety net for... refactoring code that does not have adequate unit tests" and act as change detectors: a person decides whether a detected change was intended. https://en.wikipedia.org/wiki/Characterization_test (community source)
C2. diff-cover: "Diff coverage is the percentage of new or modified lines that are covered by tests." `diff-cover coverage.xml` (input such as `pytest --cov --cov-report=xml`) compares against `origin/main` by default; another base: `--compare-branch=origin/release`; `diff-cover coverage.xml --fail-under=80` returns non-zero if the score is below 80%; `--html-report report.html`. https://github.com/Bachmann1234/diff_cover
C3. `git diff --exit-code` "exits with 1 if there were differences and 0 means no differences"; `--quiet` implies `--exit-code`. So a refactor that must change nothing observable can compare a recorded output file before and after and fail on any difference. https://git-scm.com/docs/git-diff
C4. The three proofs, as separate gates: the project's existing test command passes; changed-line coverage (C2) shows the new lines are executed; recorded outputs (C1) are unchanged. The sources give each tool; combining them is section 7.

### 1D. Diff-size cap and cost in the PR body (added 2026-11, deepening)

D1. Machine-readable diff size: `git diff --numstat` gives added and deleted lines per file ("For binary files, outputs two `-` instead of saying `0` `0`"); `--shortstat` gives only the total line; `--name-only` lists changed paths. https://git-scm.com/docs/git-diff
D2. A cap on one run: `--max-turns` ("Limit the number of agentic turns (print mode only). No limit by default."); `--max-budget-usd`: "Stop the run once estimated spend on API calls reaches this amount (print mode only)", checked against a "client-side cost estimate, which can differ from your bill"; subagent spend counts; "Spend can pass the cap, so leave headroom"; after the cap, spawning another subagent fails with `Budget limit reached`; cap enforcement behaviours need Claude Code v2.1.217 or later. https://code.claude.com/docs/en/cli-reference
D3. `claude_args` accepts any CLI argument (fact 6), so `--max-budget-usd` is passed the same way as `--max-turns`. The CLI reference confirms the flag; the GitHub Actions page does not list it. In action runs the cap's effect was not run by this researcher (see section 8). https://code.claude.com/docs/en/cli-reference and https://code.claude.com/docs/en/github-actions
D4. Cost number source: `claude -p --output-format json` returns `total_cost_usd` (fact 20). In the action, `display_report: "true"` puts the report in the Step Summary and `execution_file` is a path output; what is inside the execution file was not opened. https://code.claude.com/docs/en/headless and https://raw.githubusercontent.com/anthropics/claude-code-action/main/action.yml
D5. create-pull-request `body` and `body-path` inputs set the PR body (fact 13; `body-path` takes precedence), `labels`, `reviewers` and `draft` (`true` only on create, `always-true` on create and update, `false`) are inputs. https://github.com/peter-evans/create-pull-request

### 1E. Least-privilege job split and scoped tests (added 2026-11, deepening)

E1. `permissions` can be set per job: the job-level key lets you "configure a different set of permissions for the `GITHUB_TOKEN` for each job"; permissions are adjusted "first at the workflow level and then at the job level". https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions
E2. Jobs run in order with `needs`; data moves with artifacts (B8) or job outputs (B8). The agent job can therefore hold `contents: read` while a later job holds `contents: write` and `pull-requests: write`. Documented pieces: E1, B8, B9, fact 9c. The arrangement itself is section 7.
E3. Restrict the agent's tools: `--allowedTools` lists tools that "execute without prompting"; to restrict which tools are available use `--tools`; `--disallowedTools` bare names remove tools from Claude's context (`"Edit"`, `"*"`, `"mcp__*"`); a scoped rule such as `Bash(rm *)` leaves the tool and denies matching calls only. https://code.claude.com/docs/en/cli-reference
E4. Scoped test commands: in a Bash rule `*` matches any text including spaces; `Bash(npm run *)` allows `npm run build`; `Bash(ls *)` does not match `lsof` because "The space before a trailing `*` is part of the rule"; put the `*` after the subcommand (`Bash(git log *)` allows only `git log`; `Bash(git *)` allows every git command). https://code.claude.com/docs/en/permissions
E5. Compound commands: "The recognized command separators are `&&`, `||`, `;`, `|`, `|&`, `&`, and newlines. Every subcommand must be allowed for a compound command to run without a prompt". `Bash(safe-cmd *)` does not allow `safe-cmd && other-cmd`. https://code.claude.com/docs/en/permissions
E6. Wrappers stripped before matching: `timeout`, `time`, `nice`, `nohup`, `stdbuf`, `command`, `builtin`, `noglob`; runners such as `npx`, `docker exec`, `devbox run` are not stripped, so `Bash(devbox run *)` matches `devbox run rm -rf .`. Write one rule per inner command. https://code.claude.com/docs/en/permissions
E7. Limits of Bash rules: a deny or ask rule "isn't a security boundary around the program": `Bash(git push *)` stops `git push origin main` but not `git -C . push origin main` or `git -c push.default=current push origin main`; `Bash(rm *)` does not stop `/bin/rm` or `bash -c 'rm -rf build/'`. For enforcement independent of command text the page points to sandboxing and a PreToolUse hook. https://code.claude.com/docs/en/permissions
E8. Tests run code the agent wrote. If the agent is allowed `Bash(pytest *)` (or `npm test`) inside the agent job, that code runs with that job's token and secrets. The docs say nothing specific about this case; the consequence is section 7. Also `Bash(git:*)` as in the docs example allows every git subcommand, including a push attempt (A2, E4).
E9. With `-p` and nothing to answer prompts, use `--permission-mode dontAsk` or `--permission-prompts none` (v2.1.259+): anything that would prompt is denied (facts 23, 24). Whether `dontAsk` is honoured inside the action stays unconfirmed (13.4 caveat). https://code.claude.com/docs/en/headless

### 1F. Idempotency, no-change runs, branch cleanup (added 2026-11, deepening)

F1. With a fixed `branch` (default `create-pull-request/patch`), a rerun updates the existing PR instead of opening a second one ("If a pull request already exists it will be updated if necessary"; fact 30). https://github.com/peter-evans/create-pull-request
F2. No change: the README's "Action behaviour" section says, when there is no diff with the checked-out base branch: "no pull request will be created and the action exits silently." (Re-opened 2026-12-01; exact sentence confirmed.) Output `pull-request-operation` is one of `created`, `updated`, `closed` or `none`; also `pull-request-number` and `pull-request-url`. https://github.com/peter-evans/create-pull-request
F3. If new base-branch changes make an open PR unnecessary, "the pull request is automatically closed"; with `delete-branch: true` the branch is deleted ("if it doesn't have an active pull request associated with it"), on the next run when there is no diff. https://github.com/peter-evans/create-pull-request
F4. `branch-suffix` values: `random`, `timestamp`, `short-commit-hash`. A suffix makes every run a new branch and a new PR, which is the opposite of the fixed-branch design. `add-paths` limits what is committed; unmatched changes are stashed and restored afterward. https://github.com/peter-evans/create-pull-request
F5. Gate the PR step on whether anything changed: `git diff --exit-code` exits 1 on differences (C3). create-pull-request already skips on no diff, so a separate guard is mainly for skipping the tests and the cost note.
F6. Overlapping runs: `concurrency` allows one run per group; `cancel-in-progress: true` cancels the running one (fact 26). `jobs.<job_id>.timeout-minutes` default is 360 (B9), so set a lower value explicitly. https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions
F7. Scheduled workflows in public repos are disabled after 60 days of no repository activity (fact 17); a scheduled job that opens no PR on quiet repos can go dormant. https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows

## 2. Setup facts

- GitHub repo (use a throwaway or personal repo; learner approves before first push). Admin access needed for setup. https://code.claude.com/docs/en/github-actions
- Auth: Claude Console API key stored as secret `ANTHROPIC_API_KEY` (passed to `anthropic_api_key`), or `CLAUDE_CODE_OAUTH_TOKEN` from `claude setup-token` on a Pro/Max/Ultra/Team/Enterprise plan (passed to `claude_code_oauth_token`). https://code.claude.com/docs/en/github-actions
- Claude GitHub App install: https://github.com/apps/claude (Contents, Issues, Pull requests read/write are the ones the action relies on). https://code.claude.com/docs/en/github-actions
- Repo setting: Actions > General > Workflow permissions must allow Actions to create pull requests (for create-pull-request). https://github.com/peter-evans/create-pull-request
- `gh` CLI for quick setup and `gh workflow run`. https://code.claude.com/docs/en/github-actions
- Cost: GitHub Actions minutes (GitHub-hosted runners) plus API tokens; OAuth token runs use the subscription instead. https://code.claude.com/docs/en/github-actions
- Model IDs as written in the docs' examples: `claude-sonnet-5` and `claude-opus-5-5` in `--model`. Without `--model`, the Claude Code default model is used. Check https://code.claude.com/docs/en/model-config.md before teaching (not opened). https://code.claude.com/docs/en/github-actions
- Local CLI test: `claude -p "..." --allowedTools "Read"` etc.; local key validation advice: test the key locally with `claude` before debugging the workflow. https://code.claude.com/docs/en/headless

### 2A. Added setup facts (added 2026-11, deepening)

- Codemod tools are optional installs, chosen by language: `jscodeshift` (JS/TS; https://github.com/facebook/jscodeshift), `ast-grep` (many languages; https://ast-grep.github.io/guide/rewrite-code.html), `libcst` (Python; run as `python3 -m libcst.tool codemod ...`; https://libcst.readthedocs.io/en/latest/codemods_tutorial.html). Install commands were not on the pages as fetched, so they are not given here; check each page.
- `diff-cover` (Python tool) and a `coverage.xml` from `pytest --cov --cov-report=xml` for changed-line coverage. https://github.com/Bachmann1234/diff_cover
- `.github/dependabot.yml` with `version: 2` if the lab uses Dependabot. https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuring-dependabot-version-updates
- Models for the job as of 2026-11-27: `claude-sonnet-5-5`, `claude-opus-5-5`, `claude-haiku-5-5` are Active; `claude-haiku-4-5-20251001` Active, not sooner than October 15, 2026 (that date has passed; the page still says Active, so recheck before using). https://platform.claude.com/docs/en/about-claude/model-deprecations
- `--max-budget-usd` and `--max-turns` are print-mode only; budget cap enforcement needs Claude Code v2.1.217+. https://code.claude.com/docs/en/cli-reference
- Cost: no extra account beyond the above; a codemod run costs no API tokens, an agent step does.

## 3. Reference code

### A. Scheduled automation-mode workflow
Source: https://code.claude.com/docs/en/github-actions (section "Run on a schedule")
```yaml
name: Daily Report
on:
  schedule:
    - cron: "0 9 * * *"
jobs:
  report:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      issues: read
      id-token: write
    steps:
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: "Generate a summary of yesterday's commits and open issues"
          claude_args: |
            --model claude-opus-5-5
            --allowedTools "mcp__github__list_commits,mcp__github__list_issues"
```
Unchanged.

### B. On-demand trigger with inputs
Source: https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows
```yaml
on:
  workflow_dispatch:
    inputs:
      logLevel:
        description: 'Log level'
        required: true
        default: 'warning'
        type: choice
        options:
          - info
          - warning
          - debug
      tags:
        description: 'Run tagged tests'
        type: boolean
```
Unchanged.

### C. Open a pull request from workflow changes
Source: https://github.com/peter-evans/create-pull-request (README basic usage)
```yaml
- uses: actions/checkout@v6

# Make changes to pull request here

- name: Create Pull Request
  uses: peter-evans/create-pull-request@v8
```
Unchanged (as summarised by the fetch tool; the README may hold more text around it).

### D. jscodeshift transform and run command (added 2026-11, deepening)
Source: https://github.com/facebook/jscodeshift (README, as returned by the fetch tool)
```js
module.exports = function (fileInfo, api, options) {
  const j = api.jscodeshift;
  return j(fileInfo.source)
    .find(j.Identifier, { name: 'oldName' })
    .forEach((path) => { path.node.name = 'newName'; })
    .toSource();
};
```
Run: `jscodeshift -t transform.js path` (add `--dry` to preview).
Unchanged apart from layout; the fetch tool reproduced it as a summary, so check against the README before teaching. The fetch tool did not say whether this was the README's own example or an illustration.

### E. ast-grep rewrite commands and rule (added 2026-11, deepening)
Source: https://ast-grep.github.io/guide/rewrite-code.html
```bash
ast-grep run --pattern 'foo' --rewrite 'bar' --lang python
ast-grep run --pattern 'foo' --rewrite 'bar' --lang python --interactive
ast-grep run --pattern 'foo' --rewrite 'bar' --lang python -U
```
```yaml
id: swap
language: Python
rule:
  pattern: $X = $Y
fix: $Y = $X
```
Unchanged (run with `ast-grep scan -r <rule-file> <target>`).

### F. Matrix block for batching slices (added 2026-11, deepening)
Source: https://docs.github.com/en/actions/using-jobs/using-a-matrix-for-your-jobs
```yaml
jobs:
  example_matrix:
    strategy:
      matrix:
        version: [10, 12, 14]
```
Unchanged. (Only the matrix block was returned; `fail-fast` and `max-parallel` are named on the page but their example lines were not returned.)

## 4. Versions (2026-11-25)

- `anthropics/claude-code-action`: floating tag `@v1`; latest numbered release listed v1.0.290 (25 Nov). https://github.com/anthropics/claude-code-action/releases
- `actions/checkout@v6` (as used in Claude docs). https://code.claude.com/docs/en/github-actions
- `peter-evans/create-pull-request@v8`. https://github.com/peter-evans/create-pull-request
- Claude Code CLI minimums mentioned: `--permission-prompts` needs v2.1.259+; `-p` starts in Manual mode when nothing sets a permission mode from v2.1.302. https://code.claude.com/docs/en/headless

### 4A. Versions added 2026-11-27 (added 2026-11, deepening)

- `actions/upload-artifact@v4` and `actions/download-artifact@v5` as shown in GitHub's artifact page. https://docs.github.com/en/actions/using-workflows/storing-workflow-data-as-artifacts
- `action.yml` of `anthropics/claude-code-action` lists 41 inputs and 6 outputs (count as reported by the fetch tool). https://raw.githubusercontent.com/anthropics/claude-code-action/main/action.yml
- Claude Code CLI: `--max-budget-usd` cap enforcement v2.1.217+; `--permission-prompts` v2.1.259+; `manual` permission-mode alias v2.1.200+. https://code.claude.com/docs/en/cli-reference
- Anthropic API version `2026-10-21` removed `temperature`, `top_p`, `top_k`. https://platform.claude.com/docs/en/about-claude/model-deprecations
- Model status table re-read 2026-12-01 (Sonnet 4.5 now Retired; see B13). https://platform.claude.com/docs/en/about-claude/model-deprecations

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Claude Code GitHub Actions | https://code.claude.com/docs/en/github-actions | Setup, modes, schedule example, inputs, cost, troubleshooting | 13.4 | 30 min | Essential |
| Run Claude Code programmatically | https://code.claude.com/docs/en/headless | `-p`, `--bare`, output formats, permission modes | 3.5 | 30 min | Essential |
| claude-code-action security doc | https://github.com/anthropics/claude-code-action/blob/main/docs/security.md | Trust model, no auto PRs, prompt injection, signing | 13.4 | 15 min | Essential |
| GitHub events that trigger workflows | https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows | `schedule`, `workflow_dispatch` | basic YAML | 20 min | Essential |
| peter-evans/create-pull-request | https://github.com/peter-evans/create-pull-request | Opening a PR from workflow changes, token caveat | basic Actions | 15 min | Essential |
| Workflow syntax (concurrency, permissions) | https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions | `concurrency`, `permissions`, `needs`, `timeout-minutes` (default 360) | — | 15 min | Optional |
| (added 2026-11, deepening) Configure permissions | https://code.claude.com/docs/en/permissions | Bash rule wildcards, compound commands, wrappers, what a rule does not stop | 3.4 | 25 min | Essential |
| (added 2026-11, deepening) Claude Code CLI reference | https://code.claude.com/docs/en/cli-reference | `--max-budget-usd`, `--max-turns`, `--allowedTools`, `--disallowedTools`, `--permission-prompts` | 3.5 | 15 min (search the flags) | Essential |
| (added 2026-11, deepening) peter-evans/create-pull-request | https://github.com/peter-evans/create-pull-request | `delete-branch`, `draft`, `add-paths`, outputs, no-change behaviour | basic Actions | 15 min | Essential |
| (added 2026-11, deepening) Model deprecations | https://platform.claude.com/docs/en/about-claude/model-deprecations | Lifecycle states, retirement dates, replacements, 404 on retired model | 2.1 | 15 min | Essential for migration jobs |
| (added 2026-11, deepening) jscodeshift / ast-grep rewrite / LibCST codemods | https://github.com/facebook/jscodeshift ; https://ast-grep.github.io/guide/rewrite-code.html ; https://libcst.readthedocs.io/en/latest/codemods_tutorial.html | Deterministic mass edits | language of choice | 20 min each | Optional (pick one) |
| (added 2026-11, deepening) diff-cover | https://github.com/Bachmann1234/diff_cover | Coverage of changed lines, `--fail-under` | pytest | 10 min | Optional |
| (added 2026-11, deepening) Dependabot version updates | https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuring-dependabot-version-updates | `dependabot.yml` keys | basic YAML | 15 min | Optional |

## 6. Maturity

Emerging. Scheduled CI jobs and PR-based review are established practice; running an LLM agent to make unattended code changes is newer. The action is at a stable v1 tag with frequent patch releases, and the docs themselves warn of prompt-injection and `--bare` becoming default. Treat flags and defaults as likely to change.

## 7. Team advice, not from the docs

- Design the job as: checkout, branch, agent edits (narrow `--allowedTools`, `--max-turns`, `timeout-minutes`), run the project's own test command as a separate step outside the agent, and only open the PR if tests pass. The test step is the proof; do not accept the agent's own claim that tests pass.
- Choose small, mechanical, reversible jobs first (rename, docstring or README refresh, a dependency API migration on a few files). Cap diff size and fail the job above a limit.
- Open the PR as a draft or with a label, require a human reviewer via branch protection, and never auto-merge.
- Use one fixed branch name and `concurrency` so repeated scheduled runs update one PR instead of piling up.
- Include the cost (`total_cost_usd`) and test output in the PR body.
- Practice on a throwaway repo; learner approves before the first push (Notes for the content team).
- Include `--max-budget-usd 1.00` in `claude_args` next to `--max-turns`, matching 13.4; it is a cap on one run, a placeholder value.
- A path-check gate that runs from the same working tree the agent edited cannot protect itself: the agent can modify the gate to exit 0. Run the gate from a copy made before the agent step (a second checkout of the base ref, or copy it to `runner.temp`), or state plainly that the path check does not protect the gate.
- If the test step fails, check runner environment (Python, pip) before blaming the agent.
- Provide a local dry run: the same `claude -p` command with `--permission-mode acceptEdits` on a sample repo, for learners with no GitHub or key budget.

### 7A. Added team advice, not from the docs (added 2026-11, deepening)

- Job split (applies E1, E2, B8, B9 and A6): job 1 `agent` with `permissions: contents: read`, runs the agent with `--allowedTools "Read,Edit"` (no Bash), then uploads the changed files or a patch as an artifact. Job 2 `verify` (`needs: agent`) downloads the change, runs the project's tests, `diff-cover` and the output comparison with no API key. Job 3 `open-pr` (`needs: verify`) is the only job with `contents: write` and `pull-requests: write` and has no model key. The agent job then cannot push, and the job that can push never runs agent-chosen commands. Nothing in the sources says this is the recommended layout; it is derived from the documented per-job permissions.
- Agent runs tests or not? Safer default: no shell for the agent, tests run in the later job (E8). If the lesson lets the agent iterate on failing tests, give it only `Bash(<your test command> *)` and treat the job as holding whatever secrets it holds (do not pass cloud secrets to it). Remember the E7 limits: a Bash allow list is not a sandbox.
- Prefer a codemod over the agent for any change a pattern describes (B3 to B5). Use the agent for the residue the codemod cannot express. Reason: a codemod's diff is predictable and costs no tokens.
- Batch a large migration by directory or module with a matrix (B7), `max-parallel` small, one PR per slice, and a tracking issue or checklist file that lists slices done. Per-slice PRs keep every diff reviewable.
- Diff cap: after the agent step run `git diff --numstat | awk '{a+=$1; d+=$2} END {print a+d}'` and fail above a limit (for example 300 changed lines, a placeholder). Binary files print `-` so treat that as non-numeric. Put the cap in a script copied before the agent step (see the gate-protection advice in section 7).
- PR body: files changed (`--shortstat`), test result, diff-cover score, `total_cost_usd` or the budget cap, and the run URL. Mark the PR as automated and add a label.
- Characterisation first: before refactoring untested code, record current outputs for chosen inputs (C1) in a separate commit, then refactor, then assert equality. Weakness: the recorded outputs are only as good as the input set; they prove "unchanged on these inputs", not correctness.
- Model-ID migrations: search for the old ID string and for `temperature`, `top_p`, `top_k` (B15); run the project's evals, not only unit tests, because a new model can behave differently even when the ID swap compiles. The deprecation page recommends testing with the new model well before retirement (B14).
- Dependabot or Renovate for known version bumps; the agent job for the follow-up edits a bump forces. Do not let two bots write to the same branch.
- Idempotency checklist for the lesson: second run with no new upstream change yields `pull-request-operation: none` (F2); a changed result updates the same PR (F1); a merged PR leaves nothing behind (F3 with `delete-branch: true`); two overlapping runs do not race (F6).
- Keep a manual-only version (`workflow_dispatch`) until two scheduled-style dry runs produced reviewable PRs.

## 8. Could not verify

- Whether `ubuntu-latest` has a `python` command or allows `pip install` without a setup step, and whether `actions/setup-python` is the right fix: no source on this was opened. Treat runner Python setup as unverified; check in the lab.
- Exact behaviour of `--max-budget-usd` inside the action (13.4 states it is print-mode only, client-side estimate, needs v2.1.217+; not re-verified here).
- Current default model ID and exact current model names (model-config page not opened; IDs only as shown in the GitHub Actions doc examples).
- (Resolved 2026-11-27, see key fact B9: `jobs.<job_id>.timeout-minutes` default is 360.)
- (Resolved 2026-11-27, see key fact D2: `--max-budget-usd` semantics are in the CLI reference. Still not verified: how the cap behaves inside `claude-code-action` runs; nobody ran it.)
- Full contents of the create-pull-request README beyond the fetched summary; whether `gh pr create` is a documented alternative (not opened). (The fixed-branch update behaviour is now confirmed, see key fact 30.)
- Which branch name a `schedule`-triggered `prompt` run commits to (the security doc names only `issue-N` and `pr-N`; see key fact 32).
- (Moved to key facts after re-opening the pages: `Read,Edit` tool names in `--allowedTools`, fact 31.)
- Whether the action's `examples/` directory has a refactor or migration example (not opened).

### 8A. Added 2026-11-27 (added 2026-11, deepening)

- Whether the action pushes a branch on a `schedule` run: documentation silent; source code was read only through a summarising fetch tool (A4) and the two files seemed to differ (branch.ts creates a local branch for non-PR events; agent/index.ts says agent mode does not create a branch). Not resolved. No workflow was run.
- `https://github.com/peter-evans/create-pull-request/blob/main/docs/concepts-guidelines.md` and `https://github.com/anthropics/claude-code-action/blob/main/src/github/operations/branch.ts` returned HTTP 503; the raw.githubusercontent version of branch.ts was read instead.
- (Resolved 2026-12-01: the no-diff sentence "no pull request will be created and the action exits silently." is confirmed verbatim, see F2. The "automatically closed" wording in F3 is still only from the fetch summary.)
- GitHub matrix 256-job limit: not on the page returned.
- Install commands and current versions of jscodeshift, ast-grep, LibCST, diff-cover: not on the pages as fetched.
- Renovate config file name (`renovate.json`) and onboarding PR: not on the page opened; no other Renovate page opened.
- Whether Dependabot or Renovate can update a Claude model ID in application code: no opened page says so.
- Anthropic migration guide pages (`/about-claude/models/migration-guide`): linked, not opened.
- Contents of the `execution_file` output.
- That an LLM refactor is less predictable than a codemod: no opened source measures this (opinion, section 7A).
