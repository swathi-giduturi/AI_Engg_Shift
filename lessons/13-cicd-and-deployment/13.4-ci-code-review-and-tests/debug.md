Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy-review.yml` and the outputs stated for it.

# 13.4 Debug task — the pull request assistant that "works"

A teammate wrote this workflow and says it is finished. It starts on every pull request and the jobs go green. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8.

A fourth fault, in a second file, was added in 2026-11 (deepening). See "The second file" below. Do it after the three.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none on the offline route below. You do not need a key, a repository or the real action. Do not push this file anywhere. If you later run a fixed version in your lab repository, that costs money and needs your approval first.

All data is synthetic.

---

## The code

Save this as `buggy-review.yml`.

```yaml
name: PR assistant
on:
  pull_request:
    types: [opened, synchronize, ready_for_review, reopened]
concurrency:
  group: claude-${{ github.event.pull_request.number }}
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
          prompt: "/code-review:code-review ${{ github.repository }}/pull/${{ github.event.pull_request.number }}"
          claude_args: '--max-turns 15 --max-budget-usd 1.00 --allowedTools "mcp__github_inline_comment__create_inline_comment"'

  propose-tests:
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
      - name: Propose tests
        id: tests
        uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: |
            Read the source files in the shop/ folder changed in pull request #${{ github.event.pull_request.number }}.
            Propose at most 3 new tests. Do not edit any file.
            Return: has_proposals (boolean), tests (list of path, reason, code)
          claude_args: |
            --max-turns 8 --max-budget-usd 1.00 --permission-mode default --allowedTools "Read,Glob,Grep,Write,Bash(git:*)" --json-schema '{"type":"object","properties":{"has_proposals":{"type":"boolean"},"tests":{"type":"array","items":{"type":"object","properties":{"path":{"type":"string"},"reason":{"type":"string"},"code":{"type":"string"}},"required":["path","reason","code"]}}},"required":["has_proposals"]}'

      - name: Show proposed tests
        if: fromJSON(steps.tests.outputs.structured_output).has_proposals == true
        env:
          PROPOSALS: ${{ steps.tests.outputs.structured_output }}
        run: echo "$PROPOSALS"
```

---

## The symptoms

These are written as reports from made-up teammates. They describe what was seen, not the cause.

**Symptom 1.** "The review job is green on every pull request, and the run log has a long, sensible list of problems in it. But I open the pull request and there is nothing on it. No inline comments, no summary comment. My team never sees the findings unless they dig through the Actions tab."

**Symptom 2.** "The workflow is green on our own branches. On pull requests that come from a fork, the `propose-tests` job turns red at the `Show proposed tests` step. The error is about evaluating the condition, and it names a function that could not read its input. The agent step before it looks as if it did nothing."

**Symptom 3.** "A security reviewer read the `propose-tests` run log on one pull request. The job is described as 'proposes tests, writes nothing', but the log shows the agent created a file on the runner and ran a `git` command. Nobody asked it to. The job's own tool list looks short at a glance."

---

## The second file: a Bedrock workflow for `@claude` (added 2026-11, deepening)

A teammate copied the lesson's Sample 5 into `buggy-bedrock.yml`, filled in the secrets and says "it is the same as the docs". The secrets `APP_ID`, `APP_PRIVATE_KEY` and `AWS_ROLE_TO_ASSUME` exist, hold the right values, and their names match exactly. The cloud side (identity provider, role, trust policy limited to this repository, invocation policy) was checked by someone else and is correct. Nothing here is real: do not run it, and do not put real values in it.

```yaml
name: Claude PR Action
permissions:
  contents: write
  pull-requests: write
  issues: write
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

**Symptom 4.** "When someone comments `@claude add tests for parse_amount`, the job starts, the checkout and the GitHub App token steps pass, and then the job fails at the step that signs in to AWS. The model is never called, and nothing is posted on the pull request. We re-created the secrets twice and checked the trust policy; it names this repository. The model ID is the one in the docs."

For this fault: name the cause and the lines, fix it with the smallest change, and say which numbered common mistake from `lesson.md` section 8 it matches. Do not weaken the trust policy or put a long-lived AWS key in the repository as a fix. If your `audit_extra` from `exercise.md` Part 4 is finished, run it on this file and say what it can and cannot tell you.

---

## Check it offline (free)

There is no free way to run the real action. Use these two checks instead.

1. **Read it against the lesson.** For each symptom, find the lines in the file that explain it, using `lesson.md` sections 3 and 8.
2. **Run your exercise tool on it** (optional). If your `workflow_audit.py` from `exercise.md` is finished, run:

   ```bash
   python workflow_audit.py buggy-review.yml
   ```

   Match each reported error code to a symptom. Also say what your tool cannot tell you: it checks the file, not what the action does at run time.

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any file.
2. Fix the three faults in `buggy-review.yml`. Change as little as you can. Do not remove the permission blocks and do not widen any tool list.
3. Prove each fix. Offline, that means: point at the changed lines, say what the action or GitHub will do differently, and (if your tool is finished) run it again.

**When all three are fixed, you should see:**

- The audit tool reports no `error` lines for the file. It may still report one warning about the permission mode of the review job. Explain in one sentence why that warning is left in and not fixed here.
- A pull request from a fork no longer turns the run red.
- The `propose-tests` job creates no file and runs no `git` command.
- The review posts its findings on the pull request.
- You can state, in numbers, the most one run may cost (estimated) and the longest it may run, for each job. Those limits are already in the file; they are not one of the three faults.

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

**A note on the permission mode.** This file uses `--permission-mode default` for `propose-tests`, because the security guide names `default` (or `acceptEdits`) for a strict allowlist. `dontAsk`, which the lab uses, is documented for CI on the permission-modes page ("auto-denies every tool call that would otherwise prompt"; "use this mode for CI pipelines or restricted environments"), but the action's usage page shows only `acceptEdits` and `default`, and no page shows `dontAsk` working inside the action. If you keep it, test it in the lab (step 9) with a tool that is in neither list. Do not change the mode as part of this task.

**Optional, costs money, needs approval:** copy the fixed file into your lab repository, open a pull request from a branch, and confirm that the outcomes above hold. Stop and ask yourself first whether you really want to spend the money.

Then compare your work with `solution.md`.
