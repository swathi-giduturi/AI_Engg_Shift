# 13.5 Cheat sheet: Claude Code in CI for refactoring, docs and migration jobs

**What it is:** a scheduled or on-demand CI job where the agent edits code, the workflow proves it with the project's own tests, and a person approves the pull request. Maturity: **Emerging** (flags and defaults likely to change; check docs first).

## Prerequisites

- 13.4 (Claude Code action in automation mode, API key as repository secret, least-privilege `permissions:`, `--max-turns`, `--max-budget-usd`, `timeout-minutes`, `concurrency`).
- 13.2 (CI basics: triggers, jobs, steps, secrets; a failing step fails the build), which rests on 13.1 (branches, pull requests).

## Key terms

| Term | Meaning |
|---|---|
| Refactoring | Change how code is written, not what it does |
| Documentation job | Keep docstrings/README in step with the code |
| Migration | Move from an old way (e.g. old library call) to a new one |
| Automation mode | `prompt` input set; Claude runs at once, no `@claude`; output goes to run log |
| Interactive mode | No `prompt`; waits for `@claude` |
| `schedule` | Cron trigger, 5 fields, UTC by default |
| `workflow_dispatch` | On-demand trigger ("Run workflow" button or `gh workflow run`) |
| `claude_args` | Action input that passes CLI args to Claude Code |
| `allowed_bots` | Action input; a bot actor is rejected unless listed |
| Proof step | Test step run by the workflow, not the agent |
| Branch protection | Repo setting that blocks direct changes and can require review |

## How it works

1. Trigger fires (cron or dispatch; scheduled runs use latest default-branch commit).
2. `concurrency` allows one run per group; `permissions` sets `GITHUB_TOKEN` access (unlisted = `none`).
3. `actions/checkout@v6` copies the repo to the runner.
4. Claude action runs in automation mode with only the tools you granted, stops at task end or `--max-turns`.
5. Workflow runs the project's own tests (plain `run:` step). Fail = job fails, no PR.
6. `peter-evans/create-pull-request@v8` opens a PR from the changes (no changes = nothing to propose).
7. A person reviews the diff and test result, then merges or closes. Never auto-merge.

```text
Least trusted  Claude step  - reads/edits files in workspace only
More trusted   Test step    - plain pipeline code, decides pass/fail
Most trusted   A person     - the only one who can merge
```

## Syntax and commands

Local dry run (learning prototype, not run by the content team):

```bash
claude -p "Update the docstrings in src/calc.py ... Change docstrings only." \
  --permission-mode acceptEdits \
  --allowedTools "Read,Edit" \
  --max-turns 10 \
  --max-budget-usd 1.00 \
  --output-format json > run.json
```

Workflow skeleton (learning prototype, not run by the content team):

```yaml
on:
  schedule:
    - cron: "30 3 * * 1"
  workflow_dispatch:
concurrency:
  group: docs-refresh
permissions: {contents: write, pull-requests: write, id-token: write}
```

Claude step and PR step:

```yaml
- uses: anthropics/claude-code-action@v1
  with:
    anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
    prompt: |
      ...
    claude_args: |
      --max-turns 10
      --max-budget-usd 1.00
      --permission-mode acceptEdits
      --allowedTools "Read,Edit"
      --disallowedTools "Bash(git push:*)"
- uses: peter-evans/create-pull-request@v8
  with:
    branch: claude/docs-refresh
```

Start on demand rather than waiting for the schedule:

```bash
gh workflow run docs-refresh.yml
```

Other: `timeout-minutes: 15`; secret `ANTHROPIC_API_KEY` (or `CLAUDE_CODE_OAUTH_TOKEN` via `claude_code_oauth_token`); repo setting Settings > Actions > General > Workflow permissions must allow Actions to create PRs; `/install-github-app`; app at https://github.com/apps/claude.

## Decision rules

- Use an agent job when the change is small, mechanical, reversible and the code has tests; not when there are no tests, the change is large or hard to undo, nobody reviews PRs, or the repo holds untrusted text and injection is unconsidered.
- On-demand only (`workflow_dispatch`, no `schedule`) gives predictable cost; the trade-off is that someone has to remember to run it.
- Use `acceptEdits` (or `default`) for a strict allowlist; not `auto` ("a review, not a boundary").
- Use a plain script when the change follows an exact rule; use the agent when judgement is needed.
- Use `claude -p` in your own script when you want full flag control (`--bare`, `--permission-prompts none`) and can build branch/commit/PR steps yourself.
- Use a PAT or GitHub App token in create-pull-request's `token` input when you need other workflows to run on the PR; otherwise keep tests inside the job.
- A path-check gate run from the tree the agent edited cannot protect itself; run it from a copy made before the agent step (second checkout of the base ref, or copy to `runner.temp`). A person is the last gate.

## Common mistakes

- Expecting Claude to open the PR -> add a separate PR step (default: commits to a branch and gives a link).
- Trusting the agent's "tests pass" -> run tests as a separate `run:` step.
- No tools, or too many -> grant the smallest set with `--allowedTools`, add one at a time.
- `Bash(git diff*)` -> use `Bash(git diff *)` (space before `*`).
- Missing permissions -> `id-token: write`, `contents: write`, `pull-requests: write`, plus the repo setting.
- Schedule never fires -> file on default branch, five cron fields (no `@daily`), re-enable if disabled.
- Wrong run time -> cron is UTC unless `timezone`; avoid the top of the hour.
- Scheduled run rejected -> the action rejects a bot actor unless listed in `allowed_bots`; have a human change the `cron` or list the bot. GitHub attributes a scheduled run to a repository user, usually whoever last changed `cron`; if that user is a bot account, the action rejects the run.
- No checks on the PR -> default `GITHUB_TOKEN` PRs do not trigger other workflows; test in-job or use PAT/App token.
- `github_token` passed to Claude action -> remove it.
- No limits -> set `--max-turns`, `--max-budget-usd`, `timeout-minutes`, `concurrency`.
- Duplicate PRs -> one fixed `branch` plus `concurrency`.
- Old examples (`@beta`, `mode`, `direct_prompt`, `max_turns`, `custom_instructions`) -> `@v1`, `prompt`, `claude_args`, `--append-system-prompt`.
- Pushing before deciding -> use a throwaway repo and approve explicitly (section 5.3).

## Numbers and limits

- `schedule`: shortest interval 5 minutes; disabled after 60 days of no activity in public repos (events doc).
- `workflow_dispatch`: max 25 top-level inputs (events doc).
- `--max-turns 10`, `--max-budget-usd 1.00`, `timeout-minutes: 15`: placeholders from the lesson, not recommendations. `--max-budget-usd` is a client-side estimate and its behaviour inside the action is unverified.
- `timeout-minutes` default is 360; set a lower value explicitly (workflow-syntax doc).
- Versions recorded 2026-11-25: `claude-code-action@v1` (v1.0.290), `actions/checkout@v6`, `create-pull-request@v8`. `--permission-prompts none` needs v2.1.259+.
- `--max-budget-usd`: print mode only, client-side estimate, can overshoot, needs Claude Code v2.1.217+ (CLI reference). `--max-turns`: no limit by default.
- Job outputs: 1 MB per job, 50 MB per workflow run. Artifacts: `upload-artifact@v4`, `download-artifact@v5`.
- Unverified: Python on `ubuntu-latest`; `--max-budget-usd` and `dontAsk` inside the action; matrix 256-job limit; whether a prompt-driven push works on a `schedule` run.

## Added in the 2026-11 deepening

**Does the action push on a schedule run?** Partly verified: docs silent; FAQ says Claude pushes to a branch and gives a link, never creates PRs, never pushes elsewhere; the only scheduled example creates issues; source (via summary) makes a local branch for non-PR events and has no push. Design so nothing depends on it: no git tools for the agent, `create-pull-request` publishes (it picks up uncommitted, untracked and unpushed work; respects `.gitignore`).

**Action inputs/outputs for branches:** `branch_prefix` (`claude/`), `base_branch`, `branch_name_template`, `use_commit_signing` (`"false"`), `ssh_signing_key`, `display_report`, `show_full_output` (may expose secrets). Outputs: `conclusion`, `execution_file`, `branch_name`, `structured_output` (read with `|| '{}'`), `session_id`. Action runs in auto mode by default; set `--permission-mode` yourself.

**Codemods (no tokens, predictable diff):**

| Tool | Command |
|---|---|
| jscodeshift | `jscodeshift -t transform.js path` (`--dry`, `-p`, `--parser ts`) |
| ast-grep | `ast-grep run --pattern P --rewrite R --lang python` (prints diff; `--interactive`; `-U` applies); rules: `ast-grep scan -r rule.yml target` |
| LibCST | `python3 -m libcst.tool codemod module.Class path` |

**Three proofs:** (1) project tests; (2) `diff-cover coverage.xml --fail-under=80` (vs `origin/main`, or `--compare-branch`); (3) recorded outputs, `git diff --exit-code` (exit 1 on a difference). Characterization tests show "unchanged on these inputs", not correct.

**Three-job split:** `agent` (contents: read, `Read,Edit` only, no-change guard, diff cap, upload patch) then `verify` (`needs: agent`, `if: needs.agent.outputs.changed == 'true'`, no model key, tests, diff-cover) then `open-pr` (`needs: [agent, verify]`, same `if`, only job with `contents: write`, `pull-requests: write`). Per-job `permissions` override the workflow level. This layout is the content team's, not a documented recommendation. **The agent cannot push because it has no shell or git tool, not because the workflow token is read-only:** the Claude GitHub App (via `id-token: write`) is documented with Contents and Pull requests read/write, so its token probably can write (not confirmed). A no-change run skips `open-pr`, so `delete-branch` cleanup does not happen on it (unverified until run).

**Diff cap:** `git diff --numstat | awk '{a+=$1; d+=$2} END {print a+d+0}'`; binary files print `-`; `git diff` ignores untracked files (new files are not capped or carried in the patch), so check paths and size with `git status --porcelain --untracked-files=all`; keep the check inline or in a copy made before the agent step.

**PR step knobs:** `branch` (fixed; default `create-pull-request/patch`), `delete-branch: true`, `draft: true` or `always-true`, `labels`, `body-path`, `add-paths`, `branch-suffix` (new PR every run: avoid). Output `pull-request-operation`: `created`, `updated`, `closed`, `none`. No diff: no PR. Untracked files are committed, so keep helper files in `$RUNNER_TEMP`.

**Idempotency checklist:** rerun with no change gives `none`; changed result updates the same PR; merged PR leaves no branch; overlapping runs do not race (`concurrency`).

**Bash rules in `--allowedTools`:** `*` matches spaces; `Bash(git diff *)` not `git diff*`; every part of `a && b` must be allowed; `timeout`, `time`, `nice`, `nohup` are stripped, `npx`, `docker exec`, `devbox run` are not; `Bash(git push *)` does not stop `git -C . push`. A rule is not a sandbox. Safer: agent has no shell, tests run in a later job. `--permission-prompts none` (v2.1.259+) or `dontAsk` for unattended runs.

**Batching:** `strategy.matrix` per slice, `fail-fast`, `max-parallel`, `include`, `exclude`; one PR per slice. Worked example (lesson section 6): `matrix.include` entries with `path` and `slug`, per-slice `branch: claude/migrate-<slug>` and `concurrency` group, progress as a `migration-progress/<slug>.done` marker file added by the slice PR, and `pull-request-operation` printed per slice. `matrix.<key>` expressions and `matrix` in job `concurrency` were not verified in the brief.

**Model migration (state on 2026-11-27, recheck):** lifecycle Active, Legacy, Deprecated, Retired; retired model gives 404 `not_found_error`; 60 days' notice minimum. `claude-sonnet-4-5-20250929` (and undated `claude-sonnet-4-5`) retired Nov 30, 2026 per the page read 2026-11-27 (recheck the status) -> `claude-sonnet-5-5`. `claude-opus-4-5-20251101` retires Jan 22, 2027 -> `claude-opus-5-5`. `temperature`, `top_p`, `top_k` removed in API version `2026-10-21` (400 error): search for them too. Find usage via Console Usage page, Export CSV by API key and model. Dependabot (`.github/dependabot.yml`, `version: 2`, `package-ecosystem`, `directory`, `schedule.interval`; `github-actions` ecosystem covers workflows) and Renovate open PRs for dependency bumps; no source says either changes a model ID in code.

**More mistakes:** default 360-minute timeout left; `branch-suffix`; helper files committed; gate in an editable script; Bash rule as a wall; model-ID swap only; scheduled job dormant after 60 days (public repo).

## Interview one-liners

- **Parts of a nightly migration job?** Checkout, agent edits with narrow tools and limits, project tests as a separate step, PR only if they pass, human merges.
- **Why tests outside the agent?** The agent wrote the change so it is not an independent witness; a failing `run:` step fails the job whatever the model says.
- **Green log, no PR?** Default is branch plus link, no PR; check for a missing PR step, repo setting, permissions, or nothing left to commit.
- **Special risks?** Wrong-but-passing change, runaway cost, over-powerful agent, prompt injection, secrets; use review, limits, narrow tools, untrusted-text caution, repository secrets.
- **When refuse?** No tests, large or irreversible change, no reviewers, untrusted repo text, or an exact-rule change a script can do.

## Links

- https://code.claude.com/docs/en/github-actions (setup, modes, schedule, inputs, cost)
- https://github.com/peter-evans/create-pull-request (opening the PR, token caveat)
- https://github.com/anthropics/claude-code-action/blob/main/docs/security.md (no auto PRs, injection, signing)
- https://code.claude.com/docs/en/permissions (Bash rule syntax and limits)
- https://code.claude.com/docs/en/cli-reference (`--max-budget-usd`, `--max-turns`)
- https://platform.claude.com/docs/en/about-claude/model-deprecations (model lifecycle and dates)
- https://github.com/Bachmann1234/diff_cover (changed-line coverage)
