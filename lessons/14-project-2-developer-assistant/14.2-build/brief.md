Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# 14.2 Build

**Project:** Autonomous Developer Assistant. **JD IDs:** R1, R2, R4, R5. **Prerequisites:** 14.1, 4.4, 13.5.

**Outcome:** an assistant that reviews changes, proposes tests and documentation, runs in the pipeline, and is guarded by hooks and approvals (`curriculum/TOPICS.md`, row 14.2).

Sources: L13.4, R13.4, L13.5, R13.5, L4.4, R4.4, L10.6, R10.6. Paths are in the project `README.md`, section 6.

## 1. Cost warnings: read first

This milestone calls a paid model and uses GitHub Actions minutes. It needs a GitHub account and an Anthropic Console API key for the pipeline parts.

- Suggested limit for this milestone: USD 4 in total. This is the brief author's number. No lesson file gives a price.
- Use a separate low-limit API key and a spend alert (R13.4, section 7).
- The lessons' budget values (`1.00`, `0.50`) are placeholders, not recommended values (L13.4, section 5, Sample 1).
- The budget cap is an estimate and can be passed. Set it below what you can afford.
- Every run costs money, even a run that proposes no change (L13.5, section 7).

Free or local routes:

- Hooks: test with sample JSON piped into the script. No model call (L4.4, section 5, Part 2).
- Approval gate: call your gate function directly with the three fake approvers. No model call (L10.6, section 5, Part 2).
- Review and docs jobs: try them on your own machine first with `claude -p` (L13.4 Sample 3, L13.5 section 5.1). This costs tokens but not Actions minutes.
- If you have no GitHub repository to spare: write the workflow files and check them against section 7, but do not push. Mark the pipeline items "not run" in your evidence file. Do them later.

## 2. Approval before anything leaves your machine

Pushing a workflow file, starting a run, posting comments and opening pull requests all leave your computer. Use a private throwaway repository. Stop and decide before the first push. Write "approved on <date>, repository <name>" in your evidence file. This follows `curriculum/TOPICS.md` and L13.5, section 5.3.

If you use `/install-github-app`, know that it pushes a branch and stores a secret for you, and that it adds workflow files you did not write (L13.5, section 5.3). Prefer the manual route.

## 3. What you build

Keep the project in your own folder. A suggested shape, as a hint only:

```text
dev-assistant/
  src/                 synthetic code under review (3 to 5 small modules)
  tests/               tests for it, all passing
  .github/workflows/   review, test proposals, docs refresh
  .claude/             settings.json, hooks/
  assistant/           approval gate, apply-tests command, fake approvers
  CLAUDE.md            short house rules
  docs/                your 14.1 files, limits table, evidence
```

## 4. Deliverables and requirements

### D1. The synthetic target repository

- 3 to 5 small Python modules with tests. All tests pass before you start.
- All data is made up. No real names, no real keys.
- One test command that you can run locally and in the pipeline.

### D2. Review job (13.4)

- Runs on `pull_request` with `opened`, `synchronize`, `ready_for_review`, `reopened`.
- Posts the top findings as inline comments, with a file and a line each (L13.4, section 6, "Layered limits").
- Workflow `permissions:` as narrow as the lesson's review example, and no wider (L13.4, section 3.5).
- Tools granted by allowlist. The inline-comment tool is named in `--allowedTools` (L13.4, section 3.4).
- An explicit permission mode. Do not leave the action in auto mode and call it a boundary (L13.4, section 3.5).
- A deny rule that blocks pushes (L13.4, section 6, "Tightening tools").
- Model pinned with `--model`, with the ID verified (L13.4, section 6, "Pin the model").
- Every limit: `timeout-minutes`, `--max-turns`, `--max-budget-usd`, a `concurrency` group with `cancel-in-progress` (L13.4, section 3.8, section 6).
- The API key comes from a GitHub Secret. Nothing in the file.
- Not a required check on its own (L13.4, section 6, "The agent is an advisor").
- Same-repository pull requests only. `allow_fork_prs` stays at its default.

### D3. Test-proposal job (13.4)

- Read-only. It cannot edit, write or run commands (L13.4, section 5, Sample 2).
- Returns structured output that your next step reads with a fallback for an empty value (L13.4, mistake 5).
- At most 3 proposals per run.
- Proposals are printed to the run log. Nothing is applied by the pipeline.
- Write down whether `dontAsk` worked inside the action. If it did not, use `default` and record that (L13.4, section 5, Sample 2).

### D4. Docs-refresh job (13.5)

- Triggers: `schedule` and `workflow_dispatch`. Use a cron time that is not the top of the hour (L13.5, section 3.3).
- The agent has narrow file tools. It changes docstrings only.
- The project's own tests run as a separate step, outside the agent. That step is the proof (L13.5, section 3.6).
- A pull request is opened only if the tests pass. A person merges. Nothing auto-merges.
- A fixed branch name, plus a `concurrency` group (L13.5, section 5.2).
- Same limits as D2. A job nobody watches needs all of them (L13.5, mistake 11).
- A write-up of what you saw about which branch a scheduled run commits to (L13.5, section 5.2, "One thing this lesson could not confirm").

### D5. Hooks (4.4)

- Command hooks in `.claude/settings.json`, scripts in `.claude/hooks/`.
- A hook that blocks risky Bash commands, using exit 2. The message says what to do instead (L4.4, section 5, Part 1).
- A hook that logs every tool call, with no matcher. It logs the tool name only. The log file is outside the repository or gitignored (L4.4, section 5, Part 3).
- A hook that runs a check after an edit, on `Edit|Write`.
- Your block hook must catch more than one spelling of a dangerous command. The lesson's version catches only one (L4.4, section 5, "Known weakness").
- A Claude Code hook script must be executable (L4.4, section 5, Part 1).
- Automated tests that pipe sample JSON into each script and assert the exit code. A blocked command gives 2. A harmless one gives 0.
- Prove it fires in a real `claude` session. Use `/hooks` and the log file (L4.4, section 5, Part 4).
- Write down whether it fires inside the pipeline action. The lessons do not say.

### D6. Approval gate (10.6)

- A `can_use_tool` callback with all four parts: trigger, display, decision, fallback (L10.6, section 3.1).
- Read-only tools are allowed without asking. Writes and outside effects ask. Things that must never happen are denied by a hook or deny rule, not by the gate (L10.6, section 6, "Layers, not one gate").
- The human sees the exact command or payload (L10.6, mistake 9).
- A timeout around the wait. Timeout means deny. Never allow (L10.6, section 3.6).
- Different deny messages for refused and for no reply. Each says what to do instead (L10.6, mistakes 5 and 6).
- A cap on how many times the agent can ask again after a refusal. The lesson only asks the agent not to retry. Your cap is code (L10.6, section 5, "What this prototype does not do").
- Approve exactly what was shown. Do not change the input after approval (L10.6, mistake 10).
- Returns `PermissionResultAllow(updated_input=input_data)` on allow (L10.6, mistake 7).
- Tests that use fake approvers for yes, no and never replies. The never-replies test must show the call is denied. If it shows "approved", your gate fails open.
- A `PreToolUse` hook for the never rules, because calls approved by a mode or allow rule skip the gate (L10.6, section 3.7).
- A local command, for example `assist apply-tests`, that takes one saved proposal and writes it to a new branch, through an SDK agent with the gate on `Write`. It is the one place in the project where the assistant writes after a human says yes.
- In the pipeline there is no human present. Use `dontAsk` with a short allow list there, so anything that would ask is denied (L10.6, section 3.9). The pull request is the approval.
- Remember the Python workaround: streaming input plus a dummy hook (L10.6, section 5, Part 2).

### D7. CLAUDE.md

- A short file with house rules. It is read on every run, so keep it short (L13.4, section 3.8).
- It asks. Hooks enforce. Do not rely on it for any must-hold rule.
- On pull requests it comes from the base branch (L13.4, section 4).

### D8. Limits table

A file `docs/limits.md`. For every limit: where it is set, the value, and what it cannot protect against. Include the budget caps, turn caps, timeouts, concurrency, the key's own limit and spend alert.

### D9. Evidence file

A file `docs/evidence.md`. For each deliverable, record what you ran, what you saw, and the date. Include failures. Include the open questions from README section 12 with your findings.

## 5. Fallback starters

Use these only if your own earlier work is missing or broken. They are from the lessons. They were not run by the content team. Read the lesson section named under each one.

### Starter A: review workflow (from L13.4, section 5, Sample 1)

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

This starter leaves the action in auto mode. The lesson calls that its known weakness. Your version must fix it. It also has no `--model`, no push deny rule and a placeholder budget.

### Starter B: test-proposal job (from L13.4, section 5, Sample 2)

Put it under `jobs:` next to `review:`. Copy the `permissions:` and the checkout step from Starter A.

```yaml
  propose-tests:
    runs-on: ubuntu-latest
    timeout-minutes: 10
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

The lesson says `dontAsk` inside the action is unconfirmed. If the flag is rejected, use `--permission-mode default`. It also says the lesson cannot tell what pull request context the action gives a plain-text prompt. If the agent cannot find the changed files, fix that first.

### Starter C: docs job (from L13.5, section 5.2)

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

Change `src/calc.py` and the test lines to your own files and commands. The lesson cannot confirm that the runner has Python set up. If the test step fails, read the log first. The failure may be the runner, not the change. Also allow Actions to create pull requests in the repository settings (L13.5, section 5.3).

### Starter D: hook script and settings (from L4.4, section 5, Parts 1 and 3)

Script `.claude/hooks/block-rm-rf.sh`. Run `chmod +x` on it. It needs `jq`.

```bash
#!/bin/bash
INPUT=$(cat)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command')

if echo "$COMMAND" | grep -q "rm -rf"; then
  echo "Blocked: rm -rf is not allowed. Delete named files one at a time instead." >&2
  exit 2
fi

exit 0
```

This catches only the exact text `rm -rf`. A command written as `rm -r -f` passes. Your build must fix that. If `jq` is not available, the lesson says a short Python script that reads JSON from stdin is acceptable (R4.4, section 7).

Settings `.claude/settings.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "hooks": [
          { "type": "command", "command": "jq -r .tool_name >> ~/.claude/tools.log" }
        ]
      },
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "\"$CLAUDE_PROJECT_DIR\"/.claude/hooks/block-rm-rf.sh" }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "f=$(jq -r '.tool_input.file_path') && npx prettier --write --ignore-unknown \"$f\""
          }
        ]
      }
    ]
  }
}
```

The last group is a formatter. It needs Node. Replace it with a check that fits your project, such as running your tests on the edited file. The lesson has no reference code for a reporting check, so that part is yours to design.

Hand test, from L4.4, section 5, Part 2:

```bash
echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf build"}}' | ./.claude/hooks/block-rm-rf.sh
echo $?
```

### Starter E: approval gate (from L10.6, section 5, Parts 1 and 2)

Setup: Python 3.10 or later, a virtual environment, `pip install claude-agent-sdk`, and `ANTHROPIC_API_KEY` exported in your shell. The SDK does not load `.env` files.

```python
import asyncio

from claude_agent_sdk import ClaudeAgentOptions, ResultMessage, query
from claude_agent_sdk.types import (
    HookMatcher,
    PermissionResultAllow,
    PermissionResultDeny,
    ToolPermissionContext,
)

READ_ONLY = {"Read", "Glob", "Grep"}
APPROVAL_TIMEOUT_SECONDS = 60


async def can_use_tool(
    tool_name: str, input_data: dict, context: ToolPermissionContext
) -> PermissionResultAllow | PermissionResultDeny:
    if tool_name in READ_ONLY:
        return PermissionResultAllow(updated_input=input_data)

    shown = input_data.get("command") if tool_name == "Bash" else input_data
    try:
        approved = await asyncio.wait_for(
            APPROVER(tool_name, shown), timeout=APPROVAL_TIMEOUT_SECONDS
        )
    except asyncio.TimeoutError:
        print(f"DECISION no_reply {tool_name}")
        return PermissionResultDeny(
            message="No reply from the approver in time. The action was NOT run. "
            "Do not retry it. Stop and report what is still pending."
        )
    if approved:
        print(f"DECISION approved {tool_name}")
        return PermissionResultAllow(updated_input=input_data)
    print(f"DECISION refused {tool_name}")
    return PermissionResultDeny(
        message="The approver refused this action. Do not retry it or try to "
        "reach the same result another way. Say what you could not do."
    )


async def always_yes(tool_name, shown):
    print(f"Request: {tool_name} -> {shown}")
    return True

async def always_no(tool_name, shown):
    print(f"Request: {tool_name} -> {shown}")
    return False

async def never_replies(tool_name, shown):
    print(f"Request: {tool_name} -> {shown}")
    await asyncio.sleep(3600)
    return True

APPROVER = always_no  # swap to always_yes or never_replies
```

Copy `dummy_hook`, `prompt_stream`, `main` and the options wiring from L10.6, section 5, Part 2. They are the "required workaround" the docs describe. This starter has no retry cap and no record of who approved. Both are for you to add. The `PreToolUse` hook for never rules is in L10.6, section 5, Part 3.

## 6. Hints, not answers

- Prove each guardrail by trying to break it. A guardrail you have not tried to get past is a guess. Ask for a blocked action on purpose, such as `git push`, and show it is denied. Run one job with `--max-turns 1` and show it stops (L13.4, section 6, "Prove the limits work").
- Add one tool at a time when a failed run shows it is missing (L13.5, mistake 3).
- A space before `*` matters in a rule: `Bash(git diff *)` (L13.4, mistake 9).
- Hooks run in parallel. A log hook and a block hook on the same event both run (L4.4, section 4, step 3).
- Exit 1 does not block. Exit 2 does (L4.4, mistake 1).
- Build the gate with fake approvers first. Add the real prompt last.
- Build one job at a time. Get it green on a toy change before you add the next.
- When a job fails, check the runner's setup before blaming the agent (L13.5, section 5.2).
- The pull request that the docs job opens may not trigger your other workflows. Keep tests inside the job (L13.5, mistake 9).
- Check the diff yourself with Git before you trust a job's change (L13.5, section 5.1).
- When something is unclear, record the question in the evidence file and test it. The lessons list what they could not verify.

## 7. Checks that count as proof

Run these. Record what you saw in `docs/evidence.md`.

Without any model call:

1. Run your tests. They pass.
2. Pipe `rm -rf build` into your block hook. Exit code 2. Pipe `rm -r -f build`. Exit code 2. Pipe `ls`. Exit code 0.
3. Run your automated hook tests and gate tests. They pass.
4. The gate with `never_replies` and a short timeout denies, with the no-reply message.
5. The gate with `always_no` denies, with the refusal message, and the retry cap stops a second ask.
6. A call with a mode or allow rule that skips the gate is still stopped by your hook.
7. Search your repository and your logs for any key prefix. Nothing found.

With model calls (costs money):

8. A local `claude -p` review on a small diff returns findings. Note the cost field in the output (L13.4, section 5, Sample 3).
9. In the throwaway repository, open a pull request with a planted defect. Findings appear as inline comments.
10. Open a draft pull request. Record what the job result is and whether a comment appears.
11. Ask for `git push` in a prompt. It is denied.
12. Run once with `--max-turns 1`. The run stops.
13. Open a second update to the same pull request quickly. The first run is cancelled by `concurrency`. Record it.
14. Start the docs job with `gh workflow run`. Tests run before the pull request step. A pull request appears for a person. Record the branch name.
15. Make the tests fail on purpose. The pull request step does not run.
16. Run `assist apply-tests` with a fake yes approver. The file is written on a new branch. With a fake no approver, nothing is written.

## 8. How to check you are done

- [ ] All 16 checks are recorded in `docs/evidence.md`, with "not run" and a reason where you could not.
- [ ] Your design from 14.1 still matches what you built, or you wrote down each change and why.
- [ ] No job merges anything.
- [ ] Every limit is in `docs/limits.md`.
- [ ] No secret appears in the repository, workflows or logs.
- [ ] Open questions from README section 12 each have a recorded finding.
- [ ] You checked your work against `rubric.md`.
- [ ] Total spend is under your limit. Write down the number.
