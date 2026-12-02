# Resources for 13.4: Claude Code in a CI pipeline: code review and test generation

Researched 2026-11-25. Outcome: a pipeline where an agent reviews each change and posts findings, and proposes tests, with tight permissions and a spending limit. Prerequisites: 13.2, 3.5, 3.4. JD IDs: R4, R5.
Note (TOPICS.md, "Notes for the content team"): 13.4 involves pushing or publishing. The learner approves before anything is pushed, posted or published. Any model call costs a small amount of money.

Source keys used below:
- GHA = https://code.claude.com/docs/en/github-actions
- SEC = https://github.com/anthropics/claude-code-action/blob/main/docs/security.md
- USE = https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md
- CLI = https://code.claude.com/docs/en/cli-reference
- HL = https://code.claude.com/docs/en/headless
- CR = https://code.claude.com/docs/en/code-review

## 1. Key facts

1. The GitHub Action is `anthropics/claude-code-action`; it runs Claude Code inside repository workflows. Use it as `anthropics/claude-code-action@v1`. (GHA)
2. Two ways to set up. Quick: run `/install-github-app` from Claude Code. Manual: install the Claude GitHub App, add a secret, copy a workflow file into `.github/workflows/`. Both need admin access to the repo. `/install-github-app` works only with github.com repos. (GHA)
3. Auth secrets: `ANTHROPIC_API_KEY` (Claude Console API key, passed as the `anthropic_api_key` input) or `CLAUDE_CODE_OAUTH_TOKEN` (subscription token from `claude setup-token`, passed as `claude_code_oauth_token`). For a secret shared across repos, the docs say use an API key, because an OAuth token is tied to the subscription of the person who ran `claude setup-token`. (GHA)
4. Never commit keys; store them as GitHub Secrets, e.g. `anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}`. (GHA)
5. Two modes, detected from config. Interactive: no `prompt` input, Claude waits for the trigger phrase `@claude`. Automation: a `prompt` input is set, Claude runs without a mention, and by default results go to the workflow run log, not a comment. (GHA)
6. Review pattern from the docs: the `code-review` plugin (`plugin_marketplaces: "https://github.com/anthropics/claude-plugins-official.git"`, `plugins: "code-review@claude-plugins-official"`) with prompt `/code-review:code-review --comment <repo>/pull/<n>`. Without `--comment`, Claude posts nothing and findings stay in the run log. With it, findings are inline comments, or one summary comment if there are none. (GHA)
7. `claude_args: '--allowedTools "mcp__github_inline_comment__create_inline_comment"'` must stay in the workflow: the action starts the MCP server that posts inline comments only when `--allowedTools` in `claude_args` names it. (GHA)
8. The review skips draft and closed PRs, PRs it judges not to need review (automated or trivial), and PRs that already have a Claude comment. (GHA)
9. Review workflow triggers: `pull_request` with `types: [opened, synchronize, ready_for_review, reopened]`. On public repos GitHub withholds secrets from fork PR runs, so the review runs only on same-repo branches. (GHA)
10. Least-privilege workflow permissions in the docs' review example: `contents: read`, `pull-requests: read`, `issues: read`, `id-token: write`. `id-token: write` is required for the default GitHub App authentication. `actions: read` lets Claude read CI results on PRs. (GHA)
11. For a plain-text `prompt`, Claude has no shell or GitHub API access until you grant tools via `--allowedTools` in `claude_args`, or a `permissions.allow` rule in the `settings` input. A skill gets the tools in its `allowed-tools` frontmatter. (GHA)
12. Cost controls named in the docs: `--max-turns` in `claude_args`; workflow-level timeouts; GitHub concurrency controls; a concise `CLAUDE.md` (read every run); specific requests. Each run uses GitHub Actions minutes plus API tokens. (GHA)
13. CLI spend cap: `--max-budget-usd` "Stop the run once estimated spend on API calls reaches this amount (print mode only)". It uses a client-side cost estimate that can differ from the bill; spend can pass the cap, so leave headroom; subagent spend counts; once reached, spawning another subagent fails with `Budget limit reached`. Example `claude -p --max-budget-usd 5.00 "query"`. Cap enforcement needs Claude Code v2.1.217 or later. (CLI)
14. `--max-turns`: "Limit the number of agentic turns (print mode only). No limit by default." Example `claude -p --max-turns 3 "query"`. (CLI)
15. Permission modes accepted by `--permission-mode`: `default` (alias `manual`), `acceptEdits`, `plan`, `auto`, `dontAsk`, `bypassPermissions`. In the docs: `dontAsk` denies every call that would otherwise prompt, "useful for locked-down CI runs"; `acceptEdits` writes files without prompting and auto-approves common filesystem commands; `auto` has a classifier review actions. The mode names are listed in CLI; the descriptions are on HL, section "Auto-approve tools" (re-opened 2026-12-01: "Claude Code denies every call that would otherwise prompt, which is useful for locked-down CI runs"). The CLI page only lists `dontAsk` as an accepted value and does not contain the phrase "locked-down". (CLI for names, HL for descriptions) Whether `dontAsk` works inside the action is not confirmed: SEC does not mention `dontAsk`; its sourced strict-allowlist advice is `--permission-mode acceptEdits` or `default` (SEC). Treat `dontAsk` in `claude_args` as unverified until tested in the lab. (Update 2026-11-27: see section 15.6, PM documents `dontAsk` for CI; USE still shows only `acceptEdits` and `default`.)
16. The action defaults to auto mode. SEC says "Auto mode is a review, not a boundary"; for a strict allowlist use `--permission-mode acceptEdits` or `default`. When `allowed_non_write_users` or `allowed_bots` is set, or `ANTHROPIC_BASE_URL` is set, "sessions keep the earlier defaults" rather than auto mode; add `--permission-mode auto` to opt in. (USE) (Updated 2026-12-01: the full list of cases where auto mode does not apply, including `path_to_claude_code_executable` and some `settings` cases, is in section 15.7.)
17. `--allowedTools` / `--disallowedTools`: allow rules run without prompting; a bare name in `--disallowedTools` (`"Edit"`) removes the tool from context; a scoped rule (`Bash(rm *)`) denies only matching calls. Syntax: `Bash(git diff *)` matches `git diff` with or without args; the space before `*` matters (`Bash(git diff*)` also matches `git diff-index`). (CLI, HL)
18. `--permission-prompts none` (v2.1.259+): in print mode, anything that would prompt is denied instead of waiting; for unattended runs. Earlier versions reject it with an unknown-option error. (HL)
19. Headless: `claude -p "prompt"` runs non-interactively; exit code 0 on success, non-zero on failure. `--output-format` takes `text` (default), `json`, `stream-json`. With `json`, the payload includes `result`, `session_id`, and `total_cost_usd` (client-side estimate). (HL)
20. Structured output: `--output-format json --json-schema '<schema>'` puts validated output in the `structured_output` field. If the run ends without valid structured output the field is absent, so check it exists. An invalid schema gives `Error: --json-schema is not a valid JSON Schema`. In the action, the `structured_output` output is a JSON string; it is empty when the action skips the run. (HL, USE)
21. `--bare` is "recommended mode for scripted and SDK calls" and skips hooks, skills, plugins, MCP servers, auto memory and CLAUDE.md; it does not read OAuth or keychain, so `ANTHROPIC_API_KEY` must be set. HL says to add `--bare` in CI. Note: this skips CLAUDE.md, so pass context with `--append-system-prompt` etc. (HL)
22a. Who can trigger runs: the action runs two checks on the triggering actor "and the run fails when either check rejects it". Write access: on issue and PR events the user needs write access (`allowed_non_write_users` plus your own `github_token` allows specific users). Human actor: a bot actor is rejected unless listed in `allowed_bots`. So no write access or an unlisted bot makes the run FAIL, not skip. (GHA)
22b. Fork PRs are skipped by default (`allow_fork_prs` default `false`; any value other than `true` turns forks off). SEC says the action "logs a warning, checks nothing out and doesn't start Claude, and the step succeeds without Claude's outputs, so a required check that only runs the action passes without a review." USE says `structured_output` "is empty when the action skips the run". This success-on-skip wording is for the fork-PR skip only; the pages do not state the job result for other skips. (SEC, USE)
22c. The review skill itself skips draft and closed PRs, automated or trivial PRs, and PRs that already have a Claude comment (see fact 8), so the job can finish green with no review posted. Job result on those skips: not stated on the pages; observe it in the lab. (GHA)
23. Prompt injection: PR text and hidden content (HTML comments, invisible chars, alt text) can carry instructions; the action sanitises much but "bypasses may emerge". Review raw content from outside contributors. (SEC)
24. With `pull_request_target` / `workflow_run` the base repo's secrets are available: do not check out an untrusted ref into the workspace root before the action runs. Check the PR head into a subdirectory and pass `--add-dir pr-head`. On PRs, `.claude/`, `.mcp.json`, `CLAUDE.md` come from the base branch. (SEC)
25. Broad rules weaken protections: `Write` can reach outside the workspace and `Bash(git:*)` can run programs (e.g. `git rebase --exec`). Block pushes with `--disallowedTools "Bash(git push:*)"`. `restrict_untrusted_prs` defaults to `true` and denies package managers, test runners, interpreters and shells for authors without write access. (SEC, USE)
26. By default Claude cannot create PRs; it gives a link to the PR creation page and a human must click it. It can commit to branches (`issue-N`, `pr-N`, or the PR's branch) via wrapper scripts. Commits are unsigned unless `use_commit_signing` or `ssh_signing_key` is set. (SEC)
27. `show_full_output` is off by default; it can expose secrets and logs are public on public repos. (SEC)
28. Other useful inputs: `use_sticky_comment` (one comment for PR comments, `pull_request` workflows only, default `false`); `track_progress` (default `false`); `settings` (JSON string or file path); `claude_args`; `branch_prefix` default `claude/`. (USE)
29. `--model` example in the docs: `claude_args: "--max-turns 5 --model claude-sonnet-5 --mcp-config /path/to/config.json"`. Without `--model` the action uses the Claude Code default model. (GHA)
30. Managed alternative: Code Review (Team and Enterprise only, GitHub only) runs on Anthropic infrastructure, posts inline comments plus a check run named "Claude Code Review", is read-only, does not build or run code, and has review levels Quick, Standard (default), Deep. It focuses on correctness, not "missing test coverage". Your own CI with the Action is listed as the option open to anyone with an API key. (CR)

## 2. Setup facts

- Accounts: a GitHub repo you admin; an Anthropic Console API key (billed per token; the docs say OAuth-token runs use the subscription instead). Source: GHA.
- GitHub App: install https://github.com/apps/claude. Source: GHA. Installing it accepts the app's full permission set (Actions R/W, Checks R/W, Contents R/W, Issues R/W, Pull requests R/W, Workflows R/W, and more); the docs say a custom GitHub App with Contents, Issues and Pull requests is an option for stricter orgs. Source: GHA.
- Secret name: `ANTHROPIC_API_KEY` as a repository Actions secret. Source: GHA.
- Quick setup: `gh auth login`, then in the repo run `claude`, then `/install-github-app`. Source: GHA. It creates `claude.yml` and optionally `claude-code-review.yml`. Source: GHA.
- Action tag: `anthropics/claude-code-action@v1`; checkout: `actions/checkout@v6`. Source: GHA.
- Local Claude Code CLI (for testing the same flags before the pipeline): flags in CLI; `claude auth status` shows auth. Source: CLI.
- Models seen in docs: `claude-sonnet-5` (`--model` example), `claude-opus-5-5` (daily-report example). Source: GHA. The USE page still shows `claude-4-0-sonnet-20250805` in an example, so docs are inconsistent; pin the model explicitly via `--model` and verify it. Source: USE.
- Cost: GitHub Actions minutes (runners) plus API tokens. Source: GHA.
- Learner must approve before anything is pushed or posted (TOPICS.md note).

## 3. Reference code

### A. Automatic PR review that posts inline comments
Source: GHA (section "Run a skill")
```yaml
name: Code Review
on:
  pull_request:
    types: [opened, synchronize, ready_for_review, reopened]
jobs:
  review:
    runs-on: ubuntu-latest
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
          claude_args: '--allowedTools "mcp__github_inline_comment__create_inline_comment"'
```
Unchanged.

### B. Headless review with a structured result
Source: HL (section "Customize the system prompt" for the first command; "Get structured output" for the schema flags)
```bash
gh pr diff "$1" | claude -p \
  --append-system-prompt "You are a security engineer. Review for vulnerabilities." \
  --output-format json
```
Unchanged. (Learner adds `--max-budget-usd` and `--max-turns` from CLI facts; that is lesson design, not in this snippet.)

### C. Structured output used by a later step
Source: USE (section "Structured output")
```yaml
- name: Detect flaky tests
  id: analyze
  uses: anthropics/claude-code-action@v1
  with:
    anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
    prompt: |
      Check the CI logs and determine if this is a flaky test.
      Return: is_flaky (boolean), confidence (0-1), summary (string)
    claude_args: |
      --json-schema '{"type":"object","properties":{"is_flaky":{"type":"boolean"},"confidence":{"type":"number"},"summary":{"type":"string"}},"required":["is_flaky"]}'

- name: Retry if flaky
  if: fromJSON(steps.analyze.outputs.structured_output || '{}').is_flaky == true
  run: gh workflow run CI
```
Unchanged.

## 4. Versions (as of 2026-11-25)

- Action: `anthropics/claude-code-action@v1` (GHA, USE). `@beta` is the old tag; migration: `@beta` to `@v1`, `direct_prompt` to `prompt`, `mode` removed. (GHA)
- `actions/checkout@v6` (GHA, SEC).
- Claude Code CLI: docs show no single "current version" number. Version-gated items seen: `--permission-prompts` needs v2.1.259+; `--max-budget-usd` cap enforcement needs v2.1.217+; review comments posted by the quick-setup workflow need v2.1.229+ (GHA). Latest released number: not stated on the pages read.
- Model IDs in docs: `claude-sonnet-5`, `claude-opus-5-5` (GHA); USE shows `claude-4-0-sonnet-20250805` (older). (Cross-check against the model overview page before teaching: not opened.)

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Claude Code GitHub Actions | https://code.claude.com/docs/en/github-actions | Setup, modes, review workflow, cost, troubleshooting, inputs | 13.2 (basic Actions) | 30 min | Essential |
| claude-code-action security guide | https://github.com/anthropics/claude-code-action/blob/main/docs/security.md | Access control, fork PRs, tool limits, prompt injection | 3.4 | 20 min | Essential |
| Run Claude Code programmatically | https://code.claude.com/docs/en/headless | `-p`, output formats, `--json-schema`, permission flags, `--bare` | 3.5 | 25 min | Essential |
| CLI reference (flags) | https://code.claude.com/docs/en/cli-reference | `--max-budget-usd`, `--max-turns`, `--allowedTools`, `--permission-mode` | 3.5 | 15 min (search) | Essential |
| claude-code-action usage / inputs | https://github.com/anthropics/claude-code-action/blob/main/docs/usage.md | Full input list, outputs, sticky comment, structured output | 13.2 | 15 min | Optional |
| Code Review (managed) | https://code.claude.com/docs/en/code-review | Team/Enterprise managed alternative, review levels, comparison table | none | 10 min | Optional |

## 6. Maturity

Emerging. The action has a stable `@v1` tag and the CLI flags are documented, but defaults are documented per version and may change (HL says `--bare` "will become the default for `-p` in a future release"), model IDs in examples are inconsistent, and the docs warn that prompt-injection bypasses "may emerge". Reviews are AI output and may miss bugs (CR says so). Test generation in CI has no official workflow in the pages read (see section 8).

## 7. Team advice, not from the docs

- Treat the agent as an advisor: post findings as comments, never auto-merge or make it a required check on its own.
- Layer limits: workflow `timeout-minutes`, `--max-turns`, `--max-budget-usd`, a `concurrency` group with `cancel-in-progress: true`, and a spend alert in the Console. Because the cap is an estimate and can be passed, set it well below the real budget.
- Use a separate, low-limit API key (or Console workspace) for CI so a leak or runaway job is bounded.
- For test generation, have the agent write tests to a new branch or as a patch/suggestion for human review, run the existing test suite on them, and never let it edit source files or existing tests in the same run. Check that a proposed test fails for a real bug (mutate the code) so it is not a test that always passes.
- Prove the limits work: run an exercise where the prompt asks for a blocked action (e.g. `git push`) and show it is denied, and one where `--max-turns 1` stops the run.
- Keep CI feedback short: limit the findings to the top N and ask for file and line for each, to cut noise and cost.
- Start with same-repo PRs only; keep `allow_fork_prs` at its default.

## 8. Could not verify

- No official docs page or example workflow for AI test generation in CI was found in the pages read; the test-proposal part of the lesson relies on the generic prompt plus `--allowedTools` mechanics. The examples directory (https://github.com/anthropics/claude-code-action/tree/main/examples) was not opened.
- The exact `claude-code-review.yml` file that quick setup writes was not opened.
- Current Claude Code CLI version number and the models overview page (valid model IDs) were not opened.
- The agent SDK cost-tracking page (details on `--max-budget-usd` estimates) and the result-message subtype for budget stops (e.g. an error subtype name) were not opened, so the exact JSON a budget stop produces is unconfirmed.
- Pricing figures were not looked up.
- Whether the action accepts a run when the workflow file on a PR branch differs from the default branch's copy is not stated on the pages opened (GHA, USE, SEC). If a run fails with a workflow validation or authentication error, read the log, record it, and merge the changed workflow to main before re-testing.
- The CLI reference page was long and only partly read (up to the `--tmux` flag); no flag used above is missing from that part.
- UPDATE 2026-11-27: the examples directory listing was opened (file names only, see section 9.6); file contents other than `pr-review-comprehensive.yml` (summarised by the fetch tool, not shown verbatim) were not read. See section 15 for everything still unverified after the deepening.

---

# DEEPENING ADDITIONS (added 2026-11, deepening)

Researched 2026-11-27. These sections close the work list in curriculum/DEPTH_AUDIT.md section "13.4". Additional source keys:
- CP = https://code.claude.com/docs/en/github-actions-cloud-providers.md
- BR = https://code.claude.com/docs/en/amazon-bedrock.md
- SET = https://github.com/anthropics/claude-code-action/blob/main/docs/setup.md
- PM = https://code.claude.com/docs/en/permission-modes
- FAQ = https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md
- CRC = https://code.claude.com/docs/en/code-review-customize.md
- CRP = https://code.claude.com/docs/en/code-review-pull-requests.md
- CRX = https://code.claude.com/docs/en/code-review-costs.md
- PLG = https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review
- ISS = https://github.com/anthropics/claude-code/issues/25662
- (GHA, USE, SEC, CR, CLI, HL as in the key list at the top)

Scope warning for the lesson: two different review products appear below. (a) The Action in your own CI (`anthropics/claude-code-action`, plugin `code-review`), where you control prompt, tools, model and limits. (b) Managed Code Review (Team and Enterprise, Anthropic infrastructure), which reads `REVIEW.md` and has the dashboard. `REVIEW.md` is documented for (b) only; the Action pages opened do not mention it (CRC, GHA, USE).

## 9. Key facts: measuring review quality (added 2026-11, deepening)

9.1. Findings carry three severities in managed Code Review: 🔴 Important ("A bug that should be fixed before merging"), 🟡 Nit ("A minor issue, worth fixing but not blocking"), 🟣 Pre-existing ("A bug that exists in the codebase but wasn't introduced by this PR"). A finding may have a collapsed "Why this was flagged" section. (CRP)
9.2. Managed Code Review has a verification stage: "A verification step checks the candidate findings against the code and filters out false positives." Stages: Find, Verify, Rank, Post. (CR)
9.3. The Action's `code-review` plugin filters false positives by confidence: it scores each issue 0-100 (0 "Not confident, false positive", 25 "Somewhat confident, might be real", 50 "Moderately confident, real but minor", 75 "Highly confident, real and important", 100 "Absolutely certain, definitely real") and drops issues below threshold 80. README: "Issues ≥80 are usually correct." The threshold is changed by editing `commands/code-review.md` ("Filter out any issues with a score less than 80"). Plugin version shown: 1.0.0. (PLG)
9.4. What the plugin does not report: pre-existing issues, code that looks like a bug but isn't, pedantic nitpicks, issues linters will catch, general quality issues unless in CLAUDE.md, issues with lint-ignore comments. (PLG)
9.5. The plugin workflow: skips closed, draft, trivial/automated, already-reviewed PRs; gathers CLAUDE.md files; summarises the change; launches 4 parallel agents (2 for CLAUDE.md compliance, 1 bug scan, 1 git blame/history); one scorer per issue. (PLG)
9.6. Official measurement features exist only for managed Code Review. Dashboard https://claude.ai/analytics/code-review shows: PRs reviewed, Code Review cost, "Code Review feedback" ("Count of review comments that were auto-resolved because a developer addressed the issue"), findings by severity per day, and a per-repository breakdown. Cost figures can differ from the invoice. (CRX)
9.7. How a human dismisses a managed-review finding: resolve the thread (replying alone does not dismiss it); to fix, push a change and the next review resolves its earlier thread when it judges the issue fixed. If the same kind of finding keeps coming back, add a rule to `REVIEW.md`. (CRP)
9.8. Reading a managed review's result from a script: the last line of the check run's `output.text` is an HTML comment, `<!-- bughunter-severity: {"nit":1,"normal":2,"pre_existing":0} -->`; `normal` is the count of Important findings. A missing line means "no verdict", not zero findings; failed, timed-out, cancelled or superseded runs have none. The check run concludes neutral (or skipped) and never failure. (CRP)
9.9. Official docs give no precision, recall or acceptance-rate procedure for the Action. Docs say reviews "may miss bugs, security vulnerabilities, or other issues" and a review with no findings does not mean the code is error-free. (CR) The method to measure the Action's quality is in section 7b (team advice).

## 10. Key facts: customising review guidance, severity tiers, top-N (added 2026-11, deepening)

10.1. Where guidance goes for the Action: the Action reads the repo's `CLAUDE.md` ("Define project standards in CLAUDE.md ... review criteria"), and you control the `prompt` text and `--append-system-prompt` via `claude_args` (`custom_instructions` from the old beta became `--append-system-prompt`). (GHA)
10.2. Managed Code Review reads `CLAUDE.md` (root plus parent directories of each changed file) and `REVIEW.md` at the repo root. On a protected branch, it also reads `REVIEW.md` files in most subdirectories, adding checks for changes under that path on top of the root file. A subdirectory `REVIEW.md` is not applied in or below a subdirectory named (whole name, any letter case, any depth; `Tests` matches, `integration-tests` does not): tests (`test`, `tests`, `__tests__`, `testdata`, `fixtures`, `__fixtures__`, `golden`, `corpus`, `snapshots`, `__snapshots__`), examples (`example`, `examples`, `sample`, `samples`, `demo`, `demos`), `generated`, or third-party code (`vendor`, `third_party`, `third-party`, `thirdparty`, `node_modules`, `bower_components`, `external`, `extern`, `deps`, `godeps`, `pods`, `carthage`, `site-packages`, `contrib`). For the paths a PR changes, subdirectory files must stay within 150,000 bytes in total, apart from the root file; the check run reports files that did not fit. The local `/code-review` command reads `CLAUDE.md` but not `REVIEW.md`. (CRC, re-opened 2026-12-01)
10.3. `REVIEW.md` is freeform Markdown that "changes what a review finds and reports. It doesn't change the format of the review." It is read from the PR's base branch or the default branch, never from the PR's own changes; merge the change first. (CRC)
10.4. Documented `REVIEW.md` levers: redefine what Important means; cap nits ("Report at most five Nits per review."); list paths and categories to skip (generated code, lockfiles, vendored code, anything CI enforces); "in `scripts/`, only report if near-certain and severe"; add always-check rules; require evidence ("behavior claims need a `file:line` citation"). (CRC)
10.5. Branch protection matters: severity-lowering, exclusions and nit caps from the root file are honoured when the file is read from a protected default branch. Table of cases is on the CRC page. Include limits: at most 8 `@file` includes, 150,000 bytes combined, 64 Markdown links (over 64 and the whole root `REVIEW.md` is skipped); a skill file has its own 30,000-byte limit; `@` includes work only for files at the repo root or `.claude/skills/<folder>/SKILL.md`. (CRC)
10.6. Example `REVIEW.md` from the docs is in section 12, sample E. (CRC)
10.7. Example Action prompt from the repo (pr-review-comprehensive.yml, summarised by the fetch tool, not copied verbatim): five focus areas (code quality, security, performance, testing, documentation); inline comments for specific issues, top-level comments for general remarks; `track_progress: true`; allowed tools `mcp__github_inline_comment__create_inline_comment`, `Bash(gh pr comment:*)`, `Bash(gh pr diff:*)`, `Bash(gh pr view:*)`. The prompt does not cap the number of findings or set a severity threshold. (https://raw.githubusercontent.com/anthropics/claude-code-action/main/examples/pr-review-comprehensive.yml)
10.8. A top-N cap or severity tiers for the Action therefore must be written into your own prompt; no Action input does it. (Conclusion from USE/GHA input lists, which contain no such input; see section 7b.)
10.9. Action inputs that shape output: `use_sticky_comment` (default `false`, pull_request workflows only), `include_fix_links` (default `true`; adds "Fix this" links in PR review feedback), `track_progress` (default `false`). (USE)

## 11. Key facts: large PRs, diff limits, chunking, cost per PR (added 2026-11, deepening)

11.1. The Action docs opened do not mention large PRs or diff-size limits. (USE, GHA)
11.2. A bug report in the maintainers' repo (claude-code issue #25662, closed as a duplicate of #18095, locked) claimed: with the `code-review` plugin via `claude-code-action@v1`, a PR whose diff was about 25K+ tokens (the example: about 2,000 lines, 23 files, "~120KB unified diff (~41K tokens)"; the reporter estimated the plugin "works fine for smaller PRs (estimated <25K tokens / <75KB diff)", labelled as an estimate, not a measured limit; re-opened 2026-12-02) posted zero review comments and the action exited with code 0. Caveat (re-opened 2026-12-01): the reported workflow used `plugins: 'code-review@claude-code-plugins'` and `prompt: '/code-review:code-review owner/repo/pull/N'` with `claude_args: '--max-turns 25'` and `show_full_output: true`, and no `--comment` anywhere, so no comments would be posted in any case; zero comments is not itself evidence of failure. The actual reported fault is that no subagent ever returned a result (the main agent never reached the posting step), shown in the log. Reported chain: `gh pr diff` output over the Bash tool limit saved to a file; subagents' `Read` failed with "File content (41722 tokens) exceeds maximum allowed tokens (25000)"; subagents ran out of turns; no result was posted. `--max-turns` applied only to the main agent. No maintainer fix or workaround appears in the thread. This is one user's report on an older plugin version; current behaviour was not re-tested. (ISS)
11.3. GitHub API limits relevant to fetching a diff: "List pull request files: Responses include a maximum of 3000 files"; "List commits on a pull request: Lists a maximum of 250 commits". The page states no size limit for the diff media type `application/vnd.github.diff`. (https://docs.github.com/en/rest/pulls/pulls)
11.4. Cost levers named in the Action docs: `--max-turns`, workflow timeouts, concurrency controls, concise `CLAUDE.md`, specific requests. Cost depends on "length of prompts and responses, task complexity, and codebase size". Plus Actions minutes. (GHA)
11.5. `--max-budget-usd` (print mode) is the hard per-run dollar cap; see fact 13. Whether the Action forwards it through `claude_args` is not confirmed on the pages opened, but `claude_args` "accepts any Claude Code CLI argument". (GHA, CLI)
11.6. Managed Code Review has no flat price: cost "scales with the review level, the size of the change, the complexity of the surrounding code, and how many candidate issues need verification"; "After every push" multiplies cost by the number of pushes; it has a monthly spend limit at claude.ai/admin-settings/usage and skips reviews when a limit or balance runs out. Pilot method: set a limit, run on a few repos, read average cost per review, multiply by PR count. (CRX)
11.7. A per-PR dollar figure for the Action: no official number found. Measure it from `total_cost_usd` in the JSON result (fact 19) or the Console. (HL)

## 12. Key facts and reference code: Bedrock or Vertex with OIDC (added 2026-11, deepening)

12.1. Inputs: Amazon Bedrock `use_bedrock: "true"`; Google Cloud's Agent Platform (Vertex) `use_vertex: "true"`; Microsoft Foundry `use_foundry: "true"`. "With all three providers, you authenticate through OIDC identity federation instead of a Claude API key, so you store no static cloud credentials in your repository." (GHA, CP)
12.2. Workflow needs `id-token: write`; GitHub issues the OIDC token that the cloud exchanges for credentials. Auth failures are "usually an OIDC misconfiguration": check `id-token: write`, that the trust condition's repository matches exactly, and that secret names match. (CP)
12.3. Bedrock cloud side: add a GitHub OIDC identity provider with URL `https://token.actions.githubusercontent.com` and audience `sts.amazonaws.com`; create an IAM role trusted by it as a web identity; attach the invocation policy; limit the trust policy to your repo with a subject condition such as `repo:your-org/your-repo:*`. Role ARN goes in secret `AWS_ROLE_TO_ASSUME`. (CP)
12.4. Bedrock IAM actions: `bedrock:InvokeModel`, `bedrock:InvokeModelWithResponseStream`, `bedrock:ListInferenceProfiles`, `bedrock:GetInferenceProfile`, plus `aws-marketplace:ViewSubscriptions` and `aws-marketplace:Subscribe` (conditioned `aws:CalledViaLast` = `bedrock.amazonaws.com`). Resources in the docs' policy: `arn:aws:bedrock:*:*:inference-profile/*`, `.../application-inference-profile/*`, `.../foundation-model/*`; "you can limit the Resource to specific inference profile ARNs". (BR)
12.5. Bedrock model IDs carry a cross-region inference profile prefix (`us.`, `eu.`, `apac.`, `global.`, `us-gov.`); access must be granted in every region of the profile's region group. Example in the CP workflow: `claude_args: '--model us.anthropic.claude-sonnet-4-6'`. "on-demand throughput isn't supported" means: specify the model as an inference profile ID. (CP, BR)
12.6. Vertex cloud side: enable IAM Credentials API, Security Token Service API and `aiplatform.googleapis.com`; create a Workload Identity Pool with a GitHub OIDC provider (issuer `https://token.actions.githubusercontent.com`) plus an attribute condition limiting it to your repo; create a dedicated service account with only `roles/aiplatform.user` (Vertex AI User) and allow the pool to impersonate it. Secrets: `GCP_WORKLOAD_IDENTITY_PROVIDER` (provider full resource name), `GCP_SERVICE_ACCOUNT` (email). Env in the step: `ANTHROPIC_VERTEX_PROJECT_ID` (from the auth step's `project_id` output) and `CLOUD_ML_REGION` (example `us-east5`). (CP)
12.7. Choice of GitHub identity with a cloud provider: official Claude GitHub App, custom GitHub App, or GitHub's `GITHUB_TOKEN` (no app, but GitHub does not trigger your CI workflows on commits made with it). (CP)
12.8. Warning in CP: on public repos, the credential steps run before the Action checks the commenter's write access, so unauthorised comments can still cause App-token generation and cloud sign-in, "which leaves audit-log entries and consumes Actions minutes"; add a step checking write access before the credential steps. This applies to the `@claude` example. (CP)
12.9. Version warning: the older docs file in the Action repo (docs/cloud-providers.md) still shows `anthropic.claude-4-0-sonnet-20250805-v1:0` and `claude-4-0-sonnet@20250805` and `actions/create-github-app-token@v2`/`aws-actions/configure-aws-credentials@v4`; the official docs page (CP) shows newer IDs. Prefer CP and verify IDs in the cloud console. (https://github.com/anthropics/claude-code-action/blob/main/docs/cloud-providers.md, CP)
12.10. Claude Code's own Bedrock env vars (for local testing): `CLAUDE_CODE_USE_BEDROCK=1`, `AWS_REGION`, `ANTHROPIC_MODEL`, `ANTHROPIC_DEFAULT_SONNET_MODEL`, etc. BR says pin model versions; without pinning, aliases resolve to Claude Code's built-in default for Bedrock, which can be Opus and is billed at the Opus rate. (BR)
12.11. Managed Code Review is not available through these routes: you still need a Claude org on Team/Enterprise; it is not available with Zero Data Retention, HIPAA configuration or CMEK. (CR)

## 13. Key facts: interactive @claude mode (added 2026-11, deepening)

13.1. Interactive mode: no `prompt` input. Claude waits for the trigger phrase (`trigger_phrase`, default `@claude`) in an issue or PR comment, a PR review, or the body or title of a new issue. Progress appears as a comment that Claude updates ("Claude is configured to update a single comment"). (GHA, USE, FAQ)
13.2. Docs example workflow triggers: `issue_comment` and `pull_request_review_comment` with `types: [created]`, job `if: contains(github.event.comment.body, '@claude')`, permissions `contents: write`, `pull-requests: write`, `issues: write`, `id-token: write`, `actions: read`. (GHA, sample in section 3 of the docs page)
13.3. Other triggers: `assignee_trigger` (issue assignment) and `label_trigger` (label applied) inputs exist, default `-`. (USE)
13.4. The user must have write access, else the run fails (fact 22a). Comment must contain `@claude` as a complete word, not `/claude` or `@claude-bot`. (GHA)
13.5. Permission mode in interactive mode: if auto mode is not supported "the action logs a warning and switches to `acceptEdits`"; `--permission-mode acceptEdits` for mentions "allow file edits in the workspace, and deny what no rule covers". (USE)
13.6. The Action will not create a PR by default; it pushes commits to a branch and gives a link to a pre-filled PR page. On open PRs it pushes to the PR branch; on closed/merged PRs it creates a new branch; on issues it always creates a new branch with a timestamp. It never pushes to other branches, never force-pushes, and the no-rebase rule is enforced in its system prompt even if you allow `Bash(git rebase:*)`. The GitHub App has no workflow-file write access. (FAQ)
13.7. Commits pushed with the default `GITHUB_TOKEN` do not trigger other workflows. If you pass `github_token: ${{ secrets.GITHUB_TOKEN }}`, remove it so the Action authenticates as the Claude GitHub App, or pass a custom app token. (GHA) The `github-actions` user cannot trigger further workflows by tagging `@claude`; use a PAT or your own app token. (FAQ)
13.8. Clash with managed Code Review: if both exist, an `@claude review` comment starts the Action too; set the Action's `trigger_phrase` to a different phrase. (CRP)
13.9. Managed Code Review comment commands (for contrast): `@claude review`, `@claude review always`, `@claude review once`, `@claude review stop`, `@claude review off`/`pause`. Must be a top-level PR comment, whole command on one line at the start, from someone with write access. (CRP)
13.10. Interactive mode is a good place for "propose tests" on demand: for example a comment like `@claude add tests for the new parse_amount function` (the docs' example requests are of this kind: "@claude fix the TypeError in the user dashboard component"). Whether it works is for the lab to show. (GHA)

## 14. Key facts: tests in CI, test PRs, mutation and coverage tools (added 2026-11, deepening)

14.1. No official docs page or Action example for AI test generation was found (examples dir listing: `agent-approval-check.yml`, `ci-failure-auto-fix.yml`, `claude-wif.yml`, `claude.yml`, `issue-deduplication.yml`, `issue-triage.yml`, `manual-code-analysis.yml`, `pr-review-comprehensive.yml`, `pr-review-filtered-authors.yml`, `pr-review-filtered-paths.yml`, `test-failure-analysis.yml`; the listing may be incomplete). The closest by name are `ci-failure-auto-fix.yml` and `test-failure-analysis.yml`, contents not read. (https://github.com/anthropics/claude-code-action/tree/main/examples) Test generation therefore stays Experimental and team-designed.
14.2. Mechanisms the docs do provide for "proposing" tests: (a) post as a PR/inline comment using the tools in 10.7; (b) let Claude push a branch and give a PR link (13.6); (c) `prompt` plus `--allowedTools` to grant exactly what is needed (fact 11). Commit-capable runs need `contents: write` in the workflow (the read-only review example uses `contents: read`). (GHA, FAQ)
14.3. Opening a PR: "Claude doesn't create PRs by default"; this keeps branch protection and gives "final control over PR creation". Letting the Action open PRs would need you to grant a tool such as `Bash(gh pr create:*)`; that exact use is not shown in the pages opened, so mark it as an experiment. (FAQ)
14.4. Running generated tests: for a plain-text `prompt`, Claude has no shell until you grant it (fact 11). For fork/untrusted authors, `restrict_untrusted_prs` (default `true`) denies package managers, test runners, interpreters and shells. A shell tool that runs tests executes repo code in a job that holds secrets, so keep that out of `pull_request_target` flows. (GHA, SEC, USE)
14.5. Safe split: run the agent job read-only with comment-only tools; run generated tests in a separate normal CI job (the existing test suite pipeline from 13.2) on the pushed branch. Not stated in docs; see 7b.
14.6. Untrusted-input risk for generated-test flows: PR text and hidden content can carry instructions; "bypasses may emerge". (SEC)
14.7. mutmut (Python): "a mutation testing system for Python". Install `pip install mutmut`; run `mutmut run` (runs pytest on tests in the `tests` or `test` folder; resumable); `mutmut browse` (interactive TUI, `r` reruns a mutant, `f` retests a function, `m` a module); `mutmut apply <mutant>`; `mutmut export-cicd-stats`; `mutmut badge --output mutation-score.json`. Needs fork support (WSL on Windows). Python-version support not stated on the page. (https://mutmut.readthedocs.io/en/latest/)
14.8. Stryker: "Mutation testing introduces changes to your code, then runs your unit tests against the changed code." A test failure kills the mutant; a pass means it survived. Variants: StrykerJS (JavaScript/TypeScript), Stryker.NET (C#), Stryker4s (Scala). "The higher the percentage of mutants killed, the more effective your tests are." (https://stryker-mutator.io/docs/)
14.9. PIT (Java): "Out of the box PIT can be launched from the command line, ant or maven." The quickstart index page lists an "Incremental analysis" section; its contents and the Maven command were not read. (https://pitest.org/quickstart/)
14.10. Coverage-guided check on changed lines: `diff-cover` "compares an XML coverage report with the output of `git diff`"; diff coverage is "the percentage of new or modified lines that are covered by tests". Install `pip install diff-cover`; generate `pytest --cov --cov-report=xml`; run `diff-cover coverage.xml` (compares to `origin/main` by default); `--compare-branch=origin/release`; `--fail-under=80` returns non-zero below 80 percent. Supports Cobertura, Clover, JaCoCo XML and LCov. (https://github.com/Bachmann1234/diff_cover)
14.11. Surviving mutants and uncovered changed lines are the two signals to hand back to the agent ("write a test that kills this mutant"); that loop is a design from the team, not from a source (see 7b).

## 15. Key facts: custom GitHub App, permission mode, skipped-run results (added 2026-11, deepening)

15.1. Why a custom GitHub App: "You need more restrictive permissions than the official app"; "Organization policies prevent installing third-party apps"; "You're using AWS Bedrock or Google Vertex AI". The official app asks for a large set (Actions R/W, Checks R/W, Contents R/W, Issues R/W, Pull requests R/W, Workflows R/W, Repository creation R/W, and more) and GitHub does not let you accept a subset. (SET, GHA)
15.2. Custom app minimum permissions: Contents Read & Write, Issues Read & Write, Pull requests Read & Write; account permissions none. Webhooks disabled (CP). Setup: manifest tool `docs/create-app.html` or `github-app-manifest.json`, or manual creation; generate a private key (`.pem`); install on the repo; add secrets `APP_ID` and `APP_PRIVATE_KEY`. (SET, CP)
15.3. Workflow use: step `actions/create-github-app-token` (`@v1` in SET, `@v2` in CP; use `@v2`) with `app-id: ${{ secrets.APP_ID }}` and `private-key: ${{ secrets.APP_PRIVATE_KEY }}`, then pass `github_token: ${{ steps.app-token.outputs.token }}` to the Action. "Your app's token will have the exact permissions you configured, nothing more." (SET, CP)
15.4. A custom app covers only the Action; managed Code Review and web auto-fix still need the official app. (GHA)
15.5. A review-only job does not need write permissions: the docs' review example uses a read-only workflow and an inline-comment MCP tool. Whether the inline-comment tool works with a custom app that has only the three documented permissions has not been shown on any page opened; the example's comment posting is shown only with the default setup. (GHA)
15.13. (Added 2026-12-02.) Two page quotes on the three permissions. GHA, section "Manual setup", step 1 "Install the Claude GitHub App": "The Claude Code GitHub Action relies on three of the app's permissions:" Contents (read and write), Issues (read and write), Pull requests (read and write). CP, section "Set up the integration", step "1. Choose a GitHub identity": "Custom GitHub App: create your own app when you want only the three permissions the Claude Code GitHub Action uses rather than the official app's full set". Both quotes were re-opened 2026-12-02. Neither page says whether three permissions are enough for the inline-comment tool. (GHA, CP)
15.6. `dontAsk` inside the Action (PARTLY VERIFIED). Mode text: "`dontAsk` ... auto-denies every tool call that would otherwise prompt"; "Use this mode for CI pipelines or restricted environments where you pre-define what Claude may do"; it still runs "actions that need no approval in Manual mode, such as file reads inside your working directories and read-only Bash commands" (so a read-only command such as `git status` may run under `dontAsk`; it is a bad probe for denial, use a command that changes something, e.g. `touch`), and most calls that your `permissions.allow` rules or a PreToolUse hook approve (re-opened 2026-12-01); it denies your `ask` rules and `AskUserQuestion`; allow rules cannot approve recognised `rm`/`rmdir` critical-path removals or reads from a network path. (PM) USE says "Set another mode in `claude_args`", giving only `--permission-mode acceptEdits` and `--permission-mode default` as examples; it does not mention `dontAsk`. GHA says `claude_args` "accepts any Claude Code CLI argument". So passing `--permission-mode dontAsk` is allowed in principle but was never shown working in the Action. Test it in the lab.
15.7. Auto mode in the Action (default): "Narrow allow rules like `Bash(npm test)` skip the review, and broad ones like `Bash(*)` or package-manager run commands are ignored in this mode." It does not apply (earlier defaults stay) when `allowed_non_write_users`, `allowed_bots`, `ANTHROPIC_BASE_URL` or `path_to_claude_code_executable` is set; `--dangerously-skip-permissions` "still takes priority over any mode". Opt out "if your workflow relies on `--allowedTools` as a strict list". (USE)
15.8. In auto mode in non-interactive `-p` runs without `--permission-prompt-tool`: "When repeated blocks reach a threshold, the action doesn't run and Claude keeps working. Claude Code doesn't stop the run." Thresholds: 3 blocks in a row or 20 total, not configurable. (PM) So a blocked tool call does not fail the job.
15.9. Job result for skips (PARTLY VERIFIED). Verified: fork PRs skipped by default and the step succeeds (SEC, USE); `structured_output` empty on skip (USE). The claude-code issue #25662 reports a run that exited 0 with no subagent results (its workflow had no `--comment`, so the empty PR alone proves nothing; the evidence is the subagent Read error and missing result in the log). For draft and trivial PR skips by the review skill, no official page states the job result; both the plugin README and GHA say these PRs are skipped by the skill itself (so the job runs and finishes). Treat a green job as "ran", never as "reviewed". Skills can also be avoided before the runner starts with a job `if: github.event.pull_request.draft == false` (team advice, 7b).
15.10. With managed Code Review the equivalent answers are explicit: the check run is named "Claude Code Review", never concludes as failure, concludes neutral or skipped (after pushes that change no files); titles seen: "Code review queued...", "Code review in progress...", "Code review found no issues", "Code review skipped — no new changes", "Code review not repeated — earlier findings still open". Automatic reviews skip drafts and forks (use `@claude review`). (CRP, CR)

15.11. (Added 2026-12-01.) OIDC workload identity federation straight to the Claude API, with no stored key: "To avoid storing a long-lived secret entirely, authenticate through workload identity federation, where the Claude Code GitHub Action exchanges the workflow's GitHub OpenID Connect (OIDC) token for Claude API access through a Claude Console service account." Inputs: `anthropic_federation_rule_id` (federation rule ID, `fdrl_...`); `anthropic_organization_id` (your Anthropic organization ID); `anthropic_service_account_id` (`svac_...`, optional because the federation rule created in the Console already targets a service account); `anthropic_workspace_id` (`wrkspc_...`, optional when the rule targets a single workspace). The workflow needs `id-token: write`, "which the Claude Code GitHub Action needs for the federation exchange even when you pass your own `github_token`". Console-side configuration is in the Action's setup guide (SET), not read for this fact. The `anthropic_api_key` input is not required when using workload identity federation. This is a third route besides a stored API key and a cloud provider (fact 12.1). (GHA, section "Set up for an organization" and the Action parameters table)
15.12. (Added 2026-12-01.) Auto-mode exceptions, re-read from USE: auto mode does not apply (earlier defaults stay) when `allowed_non_write_users` or `allowed_bots` is set, when `ANTHROPIC_BASE_URL` is set, when `path_to_claude_code_executable` is set ("because a Claude Code version that predates auto mode exits on the flag"), or when the `settings` input sets `env.ANTHROPIC_BASE_URL`, sets a `permissions.defaultMode` other than `auto`, or is a file path. `--dangerously-skip-permissions` takes priority over any mode. Add `--permission-mode auto` to opt in. (USE)

## 16. Setup facts added (added 2026-11, deepening)

- Bedrock route: AWS account with Bedrock model access, IAM OIDC provider and role, secret `AWS_ROLE_TO_ASSUME`, steps `aws-actions/configure-aws-credentials@v4` (`role-to-assume`, `aws-region`), input `use_bedrock: "true"`, model such as `us.anthropic.claude-sonnet-4-6`. Source: CP. Costs: Bedrock token prices and Actions minutes; no prices looked up.
- Vertex route: GCP project with `aiplatform.googleapis.com`, workload identity pool and a `roles/aiplatform.user` service account, secrets `GCP_WORKLOAD_IDENTITY_PROVIDER` and `GCP_SERVICE_ACCOUNT`, step `google-github-actions/auth@v2`, input `use_vertex: "true"`, env `ANTHROPIC_VERTEX_PROJECT_ID` and `CLOUD_ML_REGION`. Source: CP.
- Custom GitHub App: GitHub App with Contents, Issues, Pull requests (R/W), `.pem` key, secrets `APP_ID`, `APP_PRIVATE_KEY`, action `actions/create-github-app-token@v2`. Source: SET, CP.
- Learner without a cloud account can do the Bedrock/Vertex part as paper design or dry read only; creating cloud IAM resources costs nothing by itself but needs account admin rights (CP). The learner must approve before anything is pushed or created (TOPICS.md note).
- Mutation and coverage tools: `pip install mutmut`, `pip install diff-cover`, `pytest --cov --cov-report=xml` (needs pytest-cov, which the diff-cover page names as an example coverage tool). Sources: mutmut docs, diff_cover README. Free and local.
- Managed Code Review setup is not needed for the lab (Team/Enterprise only, CR).

## 17. Reference code added (added 2026-11, deepening)

### D. Amazon Bedrock with OIDC (workflow for @claude)
Source: CP (tab "Amazon Bedrock", step 4)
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
  issues:
    types: [opened]

jobs:
  claude-pr:
    if: |
      (github.event_name == 'issue_comment' && contains(github.event.comment.body, '@claude')) ||
      (github.event_name == 'pull_request_review_comment' && contains(github.event.comment.body, '@claude')) ||
      (github.event_name == 'issues' && (contains(github.event.issue.body, '@claude') || contains(github.event.issue.title, '@claude')))
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v6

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
Unchanged. (Lesson note: the docs' own warning in fact 12.8 applies to this file.)

### E. REVIEW.md that recalibrates severity, caps nits, skips paths (managed Code Review only)
Source: CRC (section "Example REVIEW.md")
```markdown
# Review instructions

## What Important means here

Reserve Important for findings that would break behavior, leak data,
or block a rollback: incorrect logic, unscoped database queries, PII
in logs or error messages, and migrations that aren't backward
compatible. Style, naming, and refactoring suggestions are Nit at
most.

## Cap the nits

Report at most five Nits per review.

## Do not report

- Anything CI already enforces: lint, formatting, type errors
- Generated files under `src/gen/` and any `*.lock` file
- Test-only code that intentionally violates production rules

## Always check

- New API routes have an integration test
- Log lines don't include email addresses, user IDs, or request bodies
- Database queries are scoped to the caller's tenant
```
Unchanged.

### F. Read a managed review's severity counts (gate in your own CI)
Source: CRP (section "Read the result from a script")
```bash
gh api repos/OWNER/REPO/commits/<commit-sha>/check-runs --jq '.check_runs[] | {id, name}'

gh api repos/OWNER/REPO/check-runs/CHECK_RUN_ID --jq '
  (.output.text | split("\n") | last
    | scan("^<!-- bughunter-severity: (.*) -->$")[0] | fromjson)?
  // error("no severity line")'
```
Unchanged (two commands from the page, shown together).

### G. Changed-line coverage check
Source: https://github.com/Bachmann1234/diff_cover
```bash
pytest --cov --cov-report=xml
diff-cover coverage.xml --fail-under=80
```
Changed: joined two separate commands from the README into one block; unchanged otherwise.

## 18. Versions added (as of 2026-11-27)

- Action `anthropics/claude-code-action@v1`, `actions/checkout@v6` (GHA, re-read 2026-11-27). `actions/create-github-app-token@v2`, `aws-actions/configure-aws-credentials@v4`, `google-github-actions/auth@v2`, `azure/login@v2` (CP).
- Plugin `code-review` version 1.0.0 (PLG).
- Model IDs in the re-read docs: `claude-sonnet-5`, `claude-opus-5-5` (GHA); Bedrock `us.anthropic.claude-sonnet-4-6` (CP, BR); BR says the `opus` alias on Bedrock resolves to Opus 5.5 and `sonnet` to Sonnet 4.5 unless pinned. These differ from the old `claude-4-0-sonnet-20250805` in the Action repo's docs; do not use the latter.
- Claude Code version gates seen in BR: v2.1.280 (Opus default change on Bedrock), v2.1.314 (managed pin prompt). No single current CLI version stated.
- mutmut, Stryker, diff-cover: version numbers not stated on the pages opened.

## 19. Resources added (added 2026-11, deepening)

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Claude Code GitHub Actions with cloud providers | https://code.claude.com/docs/en/github-actions-cloud-providers.md | Bedrock, Vertex, Foundry via OIDC, custom app, secrets, workflow YAML | 13.2, 13.6 helps | 20 min | Essential for the cloud-route bullet |
| Customize Code Review (REVIEW.md) | https://code.claude.com/docs/en/code-review-customize.md | Severity recalibration, nit caps, skips, includes, branch rules | none | 15 min | Optional (managed product), Essential for guidance patterns |
| Read and request reviews on a PR | https://code.claude.com/docs/en/code-review-pull-requests.md | Severities, check run, script gate, comment commands | none | 15 min | Optional |
| Code Review costs and usage | https://code.claude.com/docs/en/code-review-costs.md | Cost drivers, pilot method, dashboard metrics | none | 10 min | Optional |
| code-review plugin README | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review | 4 agents, confidence 0-100, threshold 80, customising | none | 10 min | Essential |
| claude-code-action setup (custom app) | https://github.com/anthropics/claude-code-action/blob/main/docs/setup.md | Custom GitHub App, WIF, manual setup | 13.2 | 15 min | Optional |
| claude-code-action FAQ | https://github.com/anthropics/claude-code-action/blob/main/docs/faq.md | Branch/PR behaviour, no rebase, token triggering | 13.2 | 10 min | Optional |
| Permission modes | https://code.claude.com/docs/en/permission-modes | `dontAsk`, auto mode, thresholds in -p runs | 3.4 | 15 min | Essential |
| mutmut docs | https://mutmut.readthedocs.io/en/latest/ | Python mutation testing commands | 1.1 | 15 min | Optional |
| diff_cover README | https://github.com/Bachmann1234/diff_cover | Coverage on changed lines, `--fail-under` | pytest | 10 min | Optional |

## 20. Maturity of the added topics

- Running the Action through Bedrock/Vertex with OIDC: Established as a documented path, but doc examples are inconsistent across pages (model IDs, action versions). 
- Customising with CLAUDE.md and prompt: Established. `REVIEW.md` is for the managed product only.
- Review-quality measurement for self-hosted review: Emerging, no official method.
- AI test generation and test PRs in CI: Experimental; no official example. Mutation testing and diff coverage as tools are Established; their use as feedback to an agent is Experimental.
- Large-PR handling: Emerging; one maintainer-repo bug report and no official guidance.
- Custom GitHub App: Established (documented, with manifest).

## 7b. Team advice, not from the docs (added 2026-11, deepening)

- Measure review quality with a labelled set. Build 10 to 20 past PRs with known bugs (and some clean ones), run the reviewer on each, and count: true findings (matches a known bug), false positives (finding the team rejects), misses. Precision = true findings / all findings; recall = bugs found / known bugs. Treat small sample numbers as rough. Re-run after each prompt change and compare reviewers (for example your prompt vs the plugin) on the same set.
- In production, a cheap proxy for acceptance is "finding thread resolved after a pushed fix" versus "resolved with no change"; log both. The managed dashboard's "auto-resolved" count is the same idea but exists only for the managed product.
- For top-N and tiers in the Action, put it in the prompt: "Report at most N findings; label each Important or Nit; file and line required; skip anything CI enforces; Nits max 3". Then test that the cap is honoured. Also keep the CLAUDE.md short.
- Large PRs: add a pre-step that measures the diff (`gh pr diff | wc -c` or files changed) and, above a threshold, posts a "too large for automated review, please split" comment instead of calling the model. Make the job fail or comment loudly when a non-trivial diff produces zero findings and no summary, so a silent empty review is visible (issue #25662 reports subagents failing with no result in the log on a large diff). Alternatively review per directory in a matrix job, each with its own `--max-budget-usd`.
- Budget per PR: set `--max-budget-usd` and `--max-turns` in `claude_args` (if the lab shows the Action forwards them), plus `timeout-minutes` and a `concurrency` group; record `total_cost_usd` per run and compute the average per PR.
- Bedrock/Vertex: use a dedicated AWS account or GCP project and role for CI, narrow the IAM resource to one inference profile ARN, and scope the trust subject to the repo and, if possible, a branch or environment instead of `repo:org/repo:*`. Remember the cost and quota are then on your cloud bill.
- Add a draft guard at the job level (`if: github.event.pull_request.draft == false`) so skipped drafts do not use a runner. Do not make the review job a required check; the PR may be skipped or may finish green with no review.
- Test generation design: agent job read-only, produces a patch or pushes to a `claude/` branch after the learner approves; ordinary CI then runs the new tests; run `mutmut` or Stryker and `diff-cover --fail-under` on the changed lines; feed survivors back to the agent in a second run. Keep humans as the merge gate. Reject tests that only assert what the code currently does.
- Use a custom GitHub App when security policy forbids the official app; keep its private key as a secret and rotate it. Interactive `@claude` should be limited to trusted users by leaving `allowed_non_write_users` unset.
- Prove `dontAsk` yourself: run the Action with `--permission-mode dontAsk` and a prompt that asks for a denied action; read the log for the denial and check the job result. Do the same for a draft PR to learn the real job result for skips, and record it.

## 21. Could not verify (added 2026-11-27)

Per audit bullet:
- Whether `--permission-mode dontAsk` in `claude_args` works inside the Action: docs allow arbitrary CLI args and describe dontAsk for CI, but no page shows the combination. Not run.
- Job result after a `dontAsk` denial (added 2026-12-01): PM and HL do not say whether a `dontAsk` denial stops or fails a run. The "blocked call does not stop the run" rule (fact 15.8) is sourced only for auto mode in `-p` runs (repeated-block thresholds). Observe the job result (green or red) in the lab; do not assume it.
- Whether the action's own commit tools are available to a plain-text prompt when `Edit`, `Write` and `Bash` are removed with `--disallowedTools` (added 2026-12-01): SEC says commits go through wrapper scripts; no page says whether removing the built-in tools removes these. Lab step 8 is the check.
- Job result (success/skipped/failure) for draft, closed, trivial, already-reviewed skips: no official page states it. Only the fork-PR skip is documented as "the step succeeds".
- Whether the Action forwards `--max-budget-usd` and honours it in an Action run: not shown on any Action page; CLI docs (fact 13) cover the CLI only.
- Large-PR behaviour: no official guidance found; the only source is a closed, locked bug report (ISS) about an older plugin version. GitHub's PR REST docs state no diff-size limit. The `claudeissues.com` mirror could not be opened (DNS error); the GitHub issue page was used.
- Per-PR cost for the Action: no official number; the managed product has only a method (CRX), no figures.
- Official method for measuring Action review quality: none found. The managed dashboard is documented (CRX).
- Whether a custom GitHub App with only the three documented permissions can post inline review comments in the review example: not stated.
- Whether `REVIEW.md` is read by the Action: not mentioned on the Action pages; documented only for managed Code Review.
- PIT: Maven goal, incremental analysis and mutation-coverage definitions not read (quickstart index only). Stryker: mutation score formal definition not stated on the page opened. mutmut: supported Python versions not stated.
- Coverage-guided test generation as an agent technique: no source opened; diff-cover only shows how to measure changed-line coverage.
- Vertex page (code.claude.com/docs/en/google-vertex-ai.md) and Foundry pages were not opened; Vertex facts come from CP only. Cloud pricing not looked up.
- Examples other than `pr-review-comprehensive.yml` (and that one only as a tool summary) were not read; `ci-failure-auto-fix.yml`, `test-failure-analysis.yml` contents unknown.
- Content of the last 21,905 characters of the permission-modes page was not read.

Audit bullet status:
- Measuring review quality: PARTLY VERIFIED (severity, confidence threshold, managed dashboard, script gate verified; no official precision/recall method for the Action).
- Customising review guidance (rules, severity tiers, top-N): VERIFIED for managed REVIEW.md and for plugin threshold; PARTLY for the Action (prompt-level only).
- Large PRs (diff limits, chunking, cost per PR): PARTLY VERIFIED (cost drivers and one bug report; no official limits or chunking guidance).
- Bedrock or Vertex with OIDC: VERIFIED.
- Interactive @claude mode: VERIFIED.
- Test proposals / test PR / running generated tests in CI: PARTLY VERIFIED (mechanisms and constraints verified; no official test-generation workflow).
- Mutation-testing tools and coverage-guided generation: PARTLY VERIFIED (tools mutmut, Stryker, diff-cover opened; PIT only index; agent-coupling is team design).
- Custom GitHub App: VERIFIED.
- Shallow: test generation Experimental: kept as Experimental (still no official source).
- Shallow: dontAsk inside the Action: PARTLY VERIFIED.
- Shallow: job result for draft and trivial skips: NOT VERIFIED (only fork skip and one bug report).
