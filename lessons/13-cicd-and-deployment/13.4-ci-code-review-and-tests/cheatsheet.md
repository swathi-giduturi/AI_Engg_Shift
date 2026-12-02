# 13.4 Cheat sheet: Claude Code in a CI pipeline (code review and test generation)

**What it is:** a GitHub workflow that starts Claude Code on every pull request to post review findings and propose tests, under tight permissions and spend limits.

**Maturity:** **Emerging** (action and review). The test-proposal half is **Experimental**: no official workflow exists in the sources; it is the content team's own design. All samples are "Not run by the content team" - verify in the lab. Nothing is pushed or posted until you approve. Use a private practice repo.

## Key terms

| Term | Meaning |
|---|---|
| `anthropics/claude-code-action@v1` | The GitHub Action that runs Claude Code in a workflow. |
| Runner | The machine GitHub starts to run the job. |
| Interactive mode | No `prompt` input; Claude waits for `@claude` in a comment. |
| Automation mode | `prompt` set; runs without a mention; results go to the run log by default. |
| `code-review` plugin | Installable package that adds the review skill. |
| Inline comment | Comment attached to one line of the change. |
| `claude_args` | Action input where CLI flags go. |
| Layer 1 permissions | `permissions:` block: what the workflow may do on GitHub. |
| Layer 2 permissions | Permission mode and tool rules: what Claude may do on the runner. |
| Auto mode | Action default; a classifier reviews actions. "A review, not a boundary". |
| `structured_output` | Action output: a JSON string, empty when the run is skipped. |
| Prompt injection | Text from others (even hidden) that tries to instruct the agent. |
| Mutating | Changing code on purpose to check a test fails. |

## How it works

1. PR opened/updated: `pull_request` with `types: [opened, synchronize, ready_for_review, reopened]` starts the workflow.
2. GitHub starts a runner and applies the job `permissions:` (layer 1).
3. `actions/checkout@v6` fetches the code.
4. Action starts; reads the key from `anthropic_api_key`.
5. Actor check: no write access or unlisted bot = run **fails**. Fork PR = **skipped**, step succeeds, no Claude outputs.
6. `prompt` set = automation mode; the skill decides whether the PR needs review (skips draft, closed, trivial, already-commented).
7. Agent loop runs; every tool call passes the layer 2 check; `--max-turns` counts turns.
8. Findings posted via the inline-comment MCP server (started because `--allowedTools` names the tool; `--comment` only controls whether findings are posted).
9. Job ends; a person reads comments and decides. The agent merges nothing.

On PRs, `.claude/`, `.mcp.json` and `CLAUDE.md` come from the base branch.

## Syntax and commands

Review step (Sample 1):
```yaml
permissions:
  contents: read
  pull-requests: read
  issues: read
  id-token: write
...
plugin_marketplaces: "https://github.com/anthropics/claude-plugins-official.git"
plugins: "code-review@claude-plugins-official"
prompt: "/code-review:code-review --comment ${{ github.repository }}/pull/${{ github.event.pull_request.number }}"
claude_args: '--max-turns 15 --max-budget-usd 1.00 --allowedTools "mcp__github_inline_comment__create_inline_comment"'
```
Limits added by the team (placeholders, not recommended values):
```yaml
concurrency:
  group: review-${{ github.event.pull_request.number }}
  cancel-in-progress: true
timeout-minutes: 10
```
Test-proposal job flags (Sample 2, Experimental):
```yaml
claude_args: |
  --max-turns 8 --max-budget-usd 1.00 --permission-mode dontAsk --allowedTools "Read,Glob,Grep" --disallowedTools "Edit,Write,Bash" --json-schema '{...}'
```
Next step reads the output safely:
```yaml
if: fromJSON(steps.tests.outputs.structured_output || '{}').has_proposals == true
```
Try locally first (Sample 3):
```bash
gh pr diff "$1" | claude -p \
  --append-system-prompt "You are a security engineer. Review for vulnerabilities." \
  --output-format json --max-turns 3 --max-budget-usd 0.50
```
Other: block pushes `--disallowedTools "Bash(git push:*)"`; quick setup `/install-github-app`; secrets `ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN` (from `claude setup-token`); pin model with `--model`; rule spacing `Bash(git diff *)`.

## Decision rules

- Use `--comment` + the inline-comment `--allowedTools` entry when you want findings on the PR; not when log-only is fine (without `--comment`, nothing is posted).
- Use `--permission-mode acceptEdits` or `default` for a strict allowlist (named by the security guide); not auto mode as your boundary.
- `dontAsk` is "useful for locked-down CI runs" on the headless page, but is **unconfirmed inside the action**; check lab step 9, else use `default`.
- Use an API key for secrets shared across repos; not an OAuth token (tied to one person's subscription).
- Use a bare name in `--disallowedTools` (`"Edit"`) to remove a tool; a scoped rule (`Bash(rm *)`) denies only matching calls.
- Use the action when you want your own limits and any API key; managed Code Review (Team/Enterprise, GitHub only, correctness focus, not missing test coverage) when you want Anthropic-hosted. Headless `claude -p` works in any CI but you write the posting step; `--bare` skips CLAUDE.md, plugins and MCP servers.
- Use the review as an advisor; not as the only merge gate or a required check on its own.
- Keep `allow_fork_prs` default; start with same-repo PRs. Avoid `allowed_non_write_users` (marked RISKY).
- With `pull_request_target` or `workflow_run`, check the PR head into a subdirectory and pass `--add-dir pr-head`; not a plain checkout of an untrusted ref.

## Common mistakes

- Removed the `--allowedTools` comment-tool line, no comments appear → keep it in `claude_args`.
- No `--comment` in the prompt, findings only in the log → add `--comment`.
- Automation-mode job runs, nothing on the PR (results go to the run log by default) → read the log, or use the review skill with `--comment`.
- Green check taken as "reviewed" (fork, draft, trivial, already-commented skips) → do not require it alone; test for empty `structured_output`; observe draft/trivial results in the lab.
- `structured_output` read with no fallback, `if:` fails on skipped runs → add `|| '{}'`.
- Plain-text prompt, no tools granted → grant narrow tools via `--allowedTools` or `permissions.allow` in `settings`.
- Broad tools (`Write`, bare `Bash`, `Bash(git:*)`) → narrow rules plus `--disallowedTools "Bash(git push:*)"`.
- Relying on auto mode → set the mode explicitly and use an allowlist.
- `Bash(git diff*)` (no space) also matches `git diff-index` → write `Bash(git diff *)`.
- No limits, or budget set at the exact amount → set every layer; cap below real budget.
- Key in the workflow file → GitHub Secret `${{ secrets.ANTHROPIC_API_KEY }}`; revoke the exposed key (team advice).
- `show_full_output` left on → turn it off; it can expose secrets and logs are public on public repos.
- Old syntax `@beta`, `direct_prompt`, `mode` → `@v1`, `prompt`, remove `mode`.
- Accepting a generated test because it passes → mutate the code and confirm it fails (team advice).

## Added in the 2026-11 deepening

- **Two products:** the action in your CI (you set prompt, tools, limits) vs managed Code Review (Team/Enterprise; reads `REVIEW.md`; dashboard). `REVIEW.md` is documented for managed only, read from the base/default branch. For the action use `CLAUDE.md`, `prompt`, `--append-system-prompt`.
- **Plugin filter:** `code-review` plugin scores 0-100, drops below 80 (edit `commands/code-review.md`); 4 parallel agents + one scorer per issue; skips pre-existing, linter-catchable, pedantic issues.
- **Severity (managed):** Important / Nit / Pre-existing. Script gate: last line of check run `output.text`, `<!-- bughunter-severity: {...} -->`; `normal` = Important count; missing line = no verdict; check never concludes failure.
- **Quality of the action:** no official precision/recall method. Team method: 10-20 labelled past PRs, precision = true/all findings, recall = found/known bugs; log "resolved after fix".
- **Top-N / tiers:** not action inputs; write into the prompt and test it. Inputs that shape output: `use_sticky_comment`, `include_fix_links` (default true), `track_progress`.
- **Large PRs:** no official limits. One locked report (claude-code #25662): ~120KB / ~41K-token diff (the reporter's estimate for smaller PRs that work: under ~25K tokens / ~75KB, an estimate not a measured limit), exit 0, no subagent result in the log (the report's workflow had no `--comment`, so no comments was expected anyway); subagent `Read` hit the 25,000-token limit. GitHub REST: max 3000 files, 250 commits per PR list. Guard: measure the diff first, warn above a threshold (Sample 4 placeholder 60000 bytes, below the reported 120KB failure; set your own); no official per-PR cost, use `total_cost_usd`.
- **Interactive `@claude`:** `trigger_phrase` default `@claude` (whole word); `assignee_trigger`, `label_trigger`; needs write access; example perms `contents/pull-requests/issues: write`, `id-token: write`, `actions: read`; no PR by default (branch + link); never force-pushes; default `GITHUB_TOKEN` commits do not trigger workflows; set a different `trigger_phrase` if managed review is on.
- **`dontAsk`:** documented for CI (permission modes); inside the action: allowed in principle via `claude_args`, never shown working. Test in lab.
- **Auto mode in action:** narrow allow rules skip review, broad (`Bash(*)`) ignored; not applied if `allowed_non_write_users`, `allowed_bots`, `ANTHROPIC_BASE_URL`, `path_to_claude_code_executable` set. Blocked calls do not fail the job (3 in a row or 20 total).
- **Skipped runs:** fork PR = step succeeds, `structured_output` empty (verified). Draft/closed/trivial/already-reviewed job result: NOT verified; green = ran, not reviewed. Add `if: github.event.pull_request.draft == false` (team advice).
- **Custom GitHub App:** Contents, Issues, Pull requests (R/W); secrets `APP_ID`, `APP_PRIVATE_KEY`; `actions/create-github-app-token@v2`; pass `github_token`. Action only; managed review still needs the official app.
- **Bedrock/Vertex via OIDC:** `use_bedrock: "true"` / `use_vertex: "true"` / `use_foundry: "true"`; needs `id-token: write`; AWS secret `AWS_ROLE_TO_ASSUME`, `aws-actions/configure-aws-credentials@v4`; trust subject `repo:org/repo:*`; model like `us.anthropic.claude-sonnet-4-6` (pin it; unpinned alias can be Opus). Vertex: `roles/aiplatform.user`, `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_SERVICE_ACCOUNT`, `ANTHROPIC_VERTEX_PROJECT_ID`, `CLOUD_ML_REGION`. Public repo: add a write-access check before credential steps. Do not copy IDs from the old `docs/cloud-providers.md`.
- **Test checking tools:** `pytest --cov --cov-report=xml` then `diff-cover coverage.xml --fail-under=80` (changed-line coverage); `mutmut run` / `mutmut browse` (Python); Stryker (JS/TS, C#, Scala); PIT (Java, details not read). Survivors/uncovered lines back to the agent is team design (Experimental). No official test-generation workflow; run tests in a separate normal CI job.
- **Not verified:** `--max-budget-usd` forwarded in the action; job result for draft skips; custom app posting inline comments with 3 permissions; whether the action reads `REVIEW.md`; cloud prices.

## Numbers and limits worth remembering

- `--max-budget-usd`: print mode only; client-side estimate; spend can pass it; subagent spend counts; enforcement needs Claude Code v2.1.217+ (CLI reference).
- `--max-turns`: print mode only; no limit by default (CLI reference).
- `--permission-prompts none`: v2.1.259+; earlier versions give an unknown-option error (headless).
- `restrict_untrusted_prs` default `true`; `allow_fork_prs` default `false`; `show_full_output` default off; `use_sticky_comment` default `false`; `branch_prefix` default `claude/`.
- 1.00 USD, 0.50 USD, 15 turns, 8 turns, 10 minutes: placeholders chosen by the content team (lesson). No prices were looked up.
- Test proposals: at most 3 per run (Sample 2 prompt).

## Interview one-liners

- **Open PR to inline comment?** `pull_request` starts the job; layer 1 permissions; checkout; action checks the actor; skill decides if review is needed; agent loop under `--max-turns`; MCP server starts because `--allowedTools` names it, and `--comment` makes the skill post findings; a person decides.
- **Keep spend bounded?** Layer them: `timeout-minutes`, `--max-turns`, `--max-budget-usd` (an estimate, set below budget), `concurrency` with `cancel-in-progress`, a separate low-limit key, a Console alert.
- **Injection risk?** Hidden PR text can carry instructions; limit with read-only `permissions:`, tight allowlist, push blocked, forks skipped, base-branch `CLAUDE.md`. Reduced, not removed.
- **Tests in CI?** Experimental own design: agent proposes only (`Read,Glob,Grep`), schema output; tests go to a new branch or patch/suggestion, never editing source or existing tests in the same run; run the existing suite; mutate the code to prove the test can fail.
- **Required check?** No, not alone: a skipped fork run succeeds without a review; the agent is an advisor.

## Links

- Claude Code GitHub Actions - https://code.claude.com/docs/en/github-actions (Essential)
- claude-code-action security guide - https://github.com/anthropics/claude-code-action/blob/main/docs/security.md (Essential)
- CLI reference - https://code.claude.com/docs/en/cli-reference (Essential)
