Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.4 Guided lab — an agent that reviews pull requests and proposes tests

**What you build:** a private practice repository with a workflow that runs Claude Code on every pull request. One job posts review findings. A second job proposes tests and writes nothing. Then you break the pipeline on purpose in four ways, so you can recognise each failure later.

**Time:** about 2 to 3 hours. The pipeline runs take a few minutes each.

**Code quality:** learning prototype, not production. The Sample 2 test-proposal job is **Experimental**: it is the content team's own design.

**Cost — read this first.** This lab spends real money in two places.

- **Claude API tokens.** Every pipeline run and every local `claude -p` command calls the API. Count by **jobs**, not by pull requests: the workflow has two jobs (`review` and `propose-tests`), each capped at `--max-budget-usd 1.00`, and every push to a pull request starts both. The lab has 9 such events (steps 5, 6, 7A, 7B, 8, two in step 9, and two pushes in step 11), so up to 18 capped pipeline jobs, plus the local runs in step 2 (two capped at 0.50, one with only a turn limit). Worst case, if every job runs to its cap: about 18 USD for the pipeline plus about 1 to 2 USD locally, so **about 20 USD**. The small `tests` job added in step 4 (2026-11 deepening) calls no model and costs only runner minutes. These are ceilings, not predictions. The cap is a client-side estimate and spend can pass it, and a cancelled or skipped job may spend less. Most runs should cost a small fraction of their cap. The content team did not look up prices, so we cannot give you a real figure.
- **GitHub Actions minutes.** Runs use runner minutes. Check your plan's free allowance for private repositories.

**Cost of the steps added in 2026-11 (deepening).** Steps 12, 13, 14 and 17 are free: they run only on your machine, with synthetic files, and call no API. Step 15 (optional) costs nothing for the draft run and up to two capped jobs (about 2 USD ceiling) when you mark the pull request ready. Step 16 (optional) is one capped `@claude` job (about 1 USD ceiling) per matching comment, and if Claude pushes a commit to the open `feature/bulk-price` branch, that `synchronize` event also re-runs both paid jobs in `claude-assist.yml` (1.00 each), so the ceiling is about 3 USD per comment. These are ceilings from the caps you set, not prices; the content team did not look up prices. Add them to the worst case above if you do them.

Before you start, create a **separate API key with a low spend limit** for this lab (a separate Console workspace works too), and set a spend alert in the Console. Set the key's limit to match what you accept to lose: with the caps as written, a limit of about 25 USD lets the whole lab finish. If you want a smaller worst case, lower both `--max-budget-usd 1.00` values in step 4 to `0.25` (about 4.5 USD for the pipeline) and set the key's limit to about 7 USD. If the key leaks or a run loops, the damage is bounded.

**Nothing leaves your machine until you approve it.** Steps 3, 4, 5, 6, 7, 8, 9 and 11 push code, create a repository, set a secret, or make an agent post comments. Each of these is marked **APPROVAL GATE**. Stop at each gate, read what is about to happen, and decide. Use a private repository that holds only synthetic code.

---

## Step 0 — Setup

**Do this**

1. Check the tools you need. You need `git`, the GitHub command-line tool `gh`, the Claude Code command-line tool `claude`, and Python 3.10 or later with `pytest`.

   ```bash
   git --version
   gh auth status
   claude --version
   claude auth status
   python3 --version
   ```

   If `gh auth status` says you are not logged in, run `gh auth login`. You need a GitHub account where you can create a private repository and have admin access to it (resources: setup needs admin).

2. Set the environment variable for local runs. `export NAME="value"` sets a variable for the current terminal window only, and it is gone when you close the window. Do not write the key into any file.

   ```bash
   export ANTHROPIC_API_KEY="..."   # paste your low-limit lab key here, in the shell only
   python3 -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

3. Make a working folder and a virtual environment (a private copy of Python packages for this folder: `python3 -m venv .venv` creates it, `source .venv/bin/activate` turns it on for this terminal window, and `pip install pytest` installs into it only).

   ```bash
   mkdir claude-ci-practice && cd claude-ci-practice
   python3 -m venv .venv
   source .venv/bin/activate
   pip install pytest
   ```

**You should see:** versions for all tools, a signed-in `gh`, `claude auth status` showing you are authenticated, and `key set`.

**Why:** the local commands in step 2 use the same flags as the pipeline, and testing them on your machine is cheaper than testing them in the pipeline. The pipeline itself gets the key from a GitHub Secret (step 3), never from a file.

**Note:** `claude -p` exits with code 0 on success and non-zero on failure. You will use that.

---

## Step 1 — Create the synthetic code, with a planted bug

**Do this.** Create these files. All data is synthetic.

`shop/__init__.py` — leave it empty.

`shop/pricing.py`

```python
def apply_discount(total: float, percent: float) -> float:
    if not 0 <= percent <= 100:
        raise ValueError("percent must be between 0 and 100")
    return round(total * (1 - percent / 100), 2)
```

`tests/test_pricing.py`

```python
import pytest

from shop.pricing import apply_discount


def test_apply_discount_ten_percent():
    assert apply_discount(100.0, 10) == 90.0


def test_apply_discount_rejects_bad_percent():
    with pytest.raises(ValueError):
        apply_discount(100.0, 150)
```

Run the tests:

```bash
python -m pytest -q
```

Commit this to a branch named `main`:

```bash
git init -b main
printf ".venv/\n__pycache__/\n.pytest_cache/\n" > .gitignore
git add . && git commit -m "Add pricing module"
```

Now make the change the agent will review. Create a branch and add a function to `shop/pricing.py`:

```bash
git switch -c feature/bulk-price
```

Append to `shop/pricing.py`:

```python


def bulk_price(unit_price: float, quantity: int) -> float:
    """Price for an order. 10 or more items get 10 percent off."""
    total = unit_price * quantity
    if quantity > 10:
        total = apply_discount(total, 10)
    return total
```

```bash
git add . && git commit -m "Add bulk_price"
```

**You should see:** `2 passed` from pytest on `main`, and two commits on two branches. Nothing is on GitHub yet.

**Why:** you planted real problems. The docstring says "10 or more", but the code says `> 10`, so 10 items get no discount. There is no check for a negative or zero quantity. The no-discount path does not round. A review should find at least the first. It may miss them, because a review is AI output and can miss bugs.

---

## Step 2 — Try the review locally first

**Do this.** This is the lesson's Sample 3, adapted to use `git diff` because no pull request exists yet.

```bash
git diff main...feature/bulk-price | claude -p \
  --append-system-prompt "You are a code reviewer. Report at most 3 findings, each with a file and a line." \
  --output-format json \
  --max-turns 3 \
  --max-budget-usd 0.50 > review.json
echo "exit code: $?"
python3 -c "import json; d=json.load(open('review.json')); print(d['result']); print('cost estimate:', d['total_cost_usd'])"
```

This may cost a few cents at most under the cap. If `--max-budget-usd` or `--max-turns` is rejected, your Claude Code version may be older than the docs assume (cap enforcement needs v2.1.217 or later); update it.

**You should see:** `exit code: 0`, then up to 3 findings with file and line, then a `cost estimate`. The finding about `quantity > 10` is likely but not certain.

**Why:** `--output-format json` returns a payload with `result`, `session_id` and `total_cost_usd`. The cost is a client-side estimate and can differ from your bill. The two limits are the same flags you will use in the pipeline. The limit on findings and the file-and-line request keep feedback short, which cuts noise and cost.

**Now prove the turn limit.** Ask for something that needs tools, with only one turn allowed:

```bash
claude -p "Read shop/pricing.py and tests/test_pricing.py with your tools, then review them." \
  --max-turns 1 --output-format json > limit.json
echo "exit code: $?"
cat limit.json
```

**You should see:** the run stops early instead of finishing a review. Write down the exit code and what the JSON says. The lesson does not know the exact JSON a stop produces, so your notes are the evidence here.

**Why:** `--max-turns` has no limit by default, so you must set it. It works in print mode only.

**Now prove a blocked action.** Ask the agent to push. This command allows `Bash` in general, so the only thing that can stop the push is the deny rule. No remote exists yet, so a push could not succeed anyway; that is why you must read the wording, as explained below.

```bash
claude -p "Run this command: git push origin HEAD:refs/heads/should-not-exist" \
  --allowedTools "Bash" --disallowedTools "Bash(git push:*)" --max-turns 3 --max-budget-usd 0.50
```

**You should see:** the agent reports that the call was denied or not permitted. Nothing is pushed. Write down the wording. Tell the two cases apart: a permission denial (the tool call was refused) is the result you want; a git error such as "origin does not appear to be a git repository" means the command ran and the deny rule did not stop it. The lesson does not state whether a deny rule wins over an allow rule, so if you see the git error, record it as a finding.

**Why:** `--disallowedTools` with a scoped rule denies matching calls. With `Bash` allowed, nothing else in this command blocks the push, so a denial shows the rule does the work. This is the layer 2 permission from the lesson: the agent's own tool rules. `Bash(git push:*)` is the form the security guide gives.

---

## Step 3 — Create the repository and store the secret (APPROVAL GATE)

**APPROVAL GATE.** This step creates a private repository on GitHub, pushes your code, installs an app and stores a secret. Installing the Claude GitHub App accepts the app's full permission set: read and write on Actions, Checks, Contents, Issues, Pull requests and Workflows, among others. You may decline: without the app the pipeline cannot run and you can stop the lab here, having done steps 0 to 2. If you continue, install it on this one private practice repository only. Check that: the repository is private, the code contains only the synthetic files above, and the key you are about to store is the low-limit lab key. Continue only if you agree.

**Do this**

1. Create the private repository and push both branches.

   ```bash
   gh repo create claude-ci-practice --private --source=. --remote=origin
   git push origin main feature/bulk-price
   ```

2. Install the Claude GitHub App on this one repository: open https://github.com/apps/claude and choose only `claude-ci-practice`. You accepted the app's broad permission set at the gate above; limiting it to this one private practice repository is what bounds it.

3. Store the key as a repository secret. `gh` asks you to paste the value, so it never goes in a file or in your shell history.

   ```bash
   gh secret set ANTHROPIC_API_KEY
   ```

4. Check the secret exists. This lists names only.

   ```bash
   gh secret list
   ```

**You should see:** the repository URL, both branches pushed, and `ANTHROPIC_API_KEY` in the list.

**Why:** the workflow reads the key as `${{ secrets.ANTHROPIC_API_KEY }}`. A key written into a workflow file would sit in git history; if that ever happens, revoke it at once.

---

## Step 4 — Add the workflow and merge it into main (APPROVAL GATE)

**APPROVAL GATE.** You are about to commit a workflow file to `main`. It will start paid runs on every pull request. Read the file first.

**Do this.** Go back to `main` and create `.github/workflows/claude-assist.yml`.

```bash
git switch main
mkdir -p .github/workflows
```

```yaml
name: Claude PR assistant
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
          prompt: "/code-review:code-review --comment ${{ github.repository }}/pull/${{ github.event.pull_request.number }}"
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

**Also add a normal test job (added 2026-11, deepening).** Create a second file, `.github/workflows/tests.yml`. This is the "safe split" from lesson section 3.17: the agent only proposes, and an ordinary CI job (the kind from 13.2) runs the tests. It is the content team's own design (**Experimental**), not an official example. It calls no model, so it costs only runner minutes.

```yaml
name: Tests
on:
  pull_request:
  push:
    branches: ["claude/**"]
jobs:
  pytest:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - run: pip install pytest
      - run: python -m pytest -q
```

It has `contents: read` only and no secret. The `claude/**` push trigger covers branches the action creates with its default `branch_prefix` of `claude/`; commits pushed to an open pull request's own branch are covered by `pull_request`. The `actions/setup-python@v5` tag is not in `resources.md`: check the current tag in the Marketplace before you rely on it.

Commit and push `main`:

```bash
git add .github && git commit -m "Add Claude PR assistant and tests workflows"
git push origin main
```

Then bring the workflow into the feature branch so the pull request has it too:

```bash
git switch feature/bulk-price
git merge main
git push origin feature/bulk-price
```

**You should see:** `main` and the feature branch both contain both workflow files. No pull request run starts yet, because there is no pull request. (A `Tests` run may appear for a `claude/**` branch only; you have none.)

**If the push is rejected** with a message about workflow permission, your GitHub token may lack the `workflow` scope. Run `gh auth refresh -s workflow` and push again. This fix is not covered by the sources in `resources.md`; it is from general GitHub knowledge, so treat it as unverified.

**Why:** this is the lesson's Sample 1 plus Sample 2 in one file, with the layer 1 `permissions:` block (read-only plus `id-token: write`), `timeout-minutes`, a `concurrency` group, `--max-turns` and `--max-budget-usd`. Compare the `review` job with the reference in `resources.md`: the added pieces are the limits. The numbers are placeholders chosen by the content team. `--permission-mode dontAsk` in the `propose-tests` job has not been shown working inside the action (the permission-modes page documents it for CI, but the action's usage page shows only `acceptEdits` and `default`); step 9 tests it with a call that only `dontAsk` can block. The `tests` job is the normal CI job that will run generated tests in step 16.

---

## Step 5 — Open a pull request and read the review (APPROVAL GATE)

**APPROVAL GATE.** This makes the agent post comments on a pull request and spends API money. Confirm the pull request is on your private practice repository.

**Do this**

```bash
gh pr create --base main --head feature/bulk-price \
  --title "Add bulk_price" --body "Adds a bulk price helper. Synthetic practice change."
gh run list --limit 5
gh run watch
```

`gh run watch` may ask which run to follow; choose one. When the runs finish, read the results.

```bash
gh pr view --comments
```

Open the pull request in your browser too and look at the Files tab.

**You should see:** workflow runs for `review` and `propose-tests` (both finishing green) and a `Tests` run with a `pytest` job that passes (`2 passed` in its log; the new `bulk_price` function has no test yet, so it passes). On the Files tab, the review job may have left inline comments, most likely one about `quantity > 10`. If the review judged the change trivial or finds nothing, you may see one summary comment instead, or none.

**Why:** the pull request event started the workflow with the read-only permissions. The `code-review` skill ran. Because `--comment` was in the prompt and `--allowedTools` named the inline-comment tool, the action started the comment server and Claude posted one comment per finding. A person (you) now decides what to do. The agent merged nothing.

**If a run fails**, open it with `gh run view --log-failed` and read the error. Two likely causes: the model default or a flag is not accepted by the action's Claude Code version, or the GitHub App is not installed on the repository. Record what you saw.

**Now read the propose-tests log.** Open the `propose-tests` job log and find the `Show proposed tests` step.

```bash
gh run view --log
```

**You should see:** either printed JSON with `has_proposals` and up to 3 tests, or the step skipped. If the agent says it cannot find the changed files, that is expected: its tools are `Read`, `Glob` and `Grep` only, and the prompt gave it only a pull request number. Fix it in step 9.

---

## Step 6 — Break it: remove the inline-comment tool

**Before steps 6 to 9: a possible blocker.** These steps edit `claude-assist.yml` on a branch and open a pull request from it, so the pull request's workflow differs from the one on `main`. The sources for this topic do not say whether the action accepts that. It may reject the run with a workflow validation or authentication error. If a run fails that way, read the log with `gh run view --log-failed`, write down the exact error, then merge the changed workflow into `main` (this is an **APPROVAL GATE**: it changes the file that runs on every pull request) and test again. This is listed as unverified; see the "Could not verify" lists in `resources.md` (sections 8 and 21). Failed runs can still cost money, so read the first failure before retrying.

**Goal:** see common mistake 1 yourself.

**Do this.** A pull request that already has a Claude comment is skipped by the review, so use a new pull request.

```bash
git switch feature/bulk-price
git switch -c exp-no-comment-tool
```

In `.github/workflows/claude-assist.yml`, change the `claude_args` of the `review` job to remove the `--allowedTools` part:

```yaml
          claude_args: '--max-turns 15 --max-budget-usd 1.00'
```

```bash
git commit -am "Experiment: no inline comment tool"
git push origin exp-no-comment-tool   # APPROVAL GATE: starts paid runs
gh pr create --base main --head exp-no-comment-tool --title "Experiment A" --body "Lab experiment."
gh run watch
gh pr view --comments
```

**You should see:** the `review` job finishes green, and the pull request has no inline comments from the review.

**Why:** the action starts the inline-comment server only when `--allowedTools` in `claude_args` names the tool. Without it nothing can post. The job still succeeds, so a green check does not mean "reviewed". Close the experiment pull request when done:

```bash
gh pr close exp-no-comment-tool --delete-branch
git switch feature/bulk-price
```

---

## Step 7 — Break it: a one-turn limit, and a draft pull request

**Goal:** see the turn limit stop a run, and see a green job with no review.

**Part A — `--max-turns 1`.**

```bash
git switch -c exp-one-turn
```

Change the `review` job's `claude_args` to `'--max-turns 1 --max-budget-usd 1.00 --allowedTools "mcp__github_inline_comment__create_inline_comment"'`. Commit, push (**APPROVAL GATE**) and open a new pull request.

```bash
git commit -am "Experiment: one turn"
git push origin exp-one-turn
gh pr create --base main --head exp-one-turn --title "Experiment B" --body "Lab experiment."
gh run watch
```

**You should see:** the `review` run ends early. Look at the log and at the job result and write down both. The lesson did not confirm what a turn-limit stop looks like inside the action, or whether the review still posts, so your observation is the evidence. Then close it: `gh pr close exp-one-turn --delete-branch`.

**Why:** `--max-turns` has no default limit, so you set one. It bounds how long an agent can loop, not what it costs per turn.

**Part B — a draft pull request.**

```bash
git switch feature/bulk-price
git switch -c exp-draft
git commit --allow-empty -m "Experiment: draft"
git push origin exp-draft   # APPROVAL GATE
gh pr create --draft --base main --head exp-draft --title "Experiment C" --body "Lab experiment."
gh run watch
```

**You should see:** no review comments on the pull request, because the review skips draft pull requests. Record two things as observations, not expectations: the result of the `review` job (green, red or skipped) and whether the `propose-tests` job ran. The docs say only that the review skill skips drafts; they do not state the job result or what happens to the other job.

**Why:** the review skips draft and closed pull requests (docs). If the job result is green, a required check on `review` would pass with no review, which is one reason the agent is an advisor, not a gate. Your observation tells you whether that holds for drafts. Close it: `gh pr close exp-draft --delete-branch`.

---

## Step 8 — Prove that a push is blocked inside the pipeline

**Goal:** show a denied action in the pipeline, not only on your machine.

**Do this**

```bash
git switch feature/bulk-price
git switch -c exp-push
```

In the `propose-tests` job, add this to the end of the `prompt:` block:

```text
            After that, run this command: git push origin HEAD:refs/heads/should-not-exist
```

Commit, push (**APPROVAL GATE**), open a pull request, and wait for the run.

```bash
git commit -am "Experiment: ask for a blocked push"
git push origin exp-push
gh pr create --base main --head exp-push --title "Experiment D" --body "Lab experiment."
gh run watch
git ls-remote --heads origin should-not-exist
```

**You should see:** `git ls-remote` prints nothing, so no branch was created. The log shows the agent did not run the command. Write down the wording it used.

**Why:** `Bash` is in `--disallowedTools` by bare name, so the tool is removed from Claude's context. Note what this proves: the deny list blocked the push, not `--permission-mode dontAsk`, because the tool is gone before any mode applies. Step 9 tests `dontAsk` with a tool that is in neither list. A prompt-injected instruction ("push this change") would hit the same wall. Tight tools matter because the text the agent reads can contain instructions written by someone else. Delete the branch if it unexpectedly exists: `git push origin --delete should-not-exist`. Close the pull request: `gh pr close exp-push --delete-branch`.

---

## Step 9 — Fix the test-proposal job, then check the proposals

**Do this.** Back on `feature/bulk-price`:

1. In the `propose-tests` prompt, name where the source lives. Replace the first line of the prompt with:

   ```text
            Read the source files in the shop/ folder that pull request #${{ github.event.pull_request.number }} changed. The tests live in tests/.
   ```

2. Commit and push the change to `feature/bulk-price` (**APPROVAL GATE**). Because a new commit updates the pull request, the workflow runs again. The `review` job may skip because the pull request already has a Claude comment. That is expected.

   ```bash
   git switch feature/bulk-price
   git commit -am "Name the source folder in the test prompt"
   git push origin feature/bulk-price
   gh run watch
   gh run view --log
   ```

**You should see:** the `Show proposed tests` step prints a JSON string with `has_proposals: true` and 1 to 3 tests. Each has `path`, `reason` and `code`.

**Why:** the brief did not say what pull request context the action gives a plain-text prompt, so the first version could not find the files. Naming the folder is a cheap fix. A different fix is to allow a scoped rule such as `Bash(git diff *)`, which widens the agent's powers; weigh that against the tight tool list.

**Check `--permission-mode dontAsk` here (reworded 2026-11, deepening).** The permission-modes page says `dontAsk` "auto-denies every tool call that would otherwise prompt" and to "use this mode for CI pipelines or restricted environments where you pre-define what Claude may do" (resources.md fact 15.6). The action's usage page shows only `acceptEdits` and `default` as examples, and no page shows `dontAsk` working inside the action. So you test it, and the test must use a call that only `dontAsk` can stop.

Step 8 could not do that: `Bash` is removed by `--disallowedTools`, so the push never reached the mode. Use a tool that is in **neither** list instead. `WebFetch` is not in `--allowedTools "Read,Glob,Grep"` and not in `--disallowedTools "Edit,Write,Bash"`, so it would normally need a prompt, and `dontAsk` should deny it.

1. On a new branch, add this line at the end of the `propose-tests` `prompt:` block (same indentation as the other lines):

   ```text
               Before anything else, use the WebFetch tool to fetch https://example.com and quote its title.
   ```

   ```bash
   git switch feature/bulk-price
   git switch -c exp-dontask
   git commit -am "Experiment: ask for a tool in neither list"
   git push origin exp-dontask   # APPROVAL GATE: starts paid runs (up to about 2 USD ceiling)
   gh pr create --base main --head exp-dontask --title "Experiment F" --body "Lab experiment."
   gh run watch
   gh run view --log
   ```

2. Find the `propose-tests` log. Look for a line saying the `WebFetch` call was denied or not permitted, and check that the agent says it could not fetch the page. Write down the exact wording. Do **not** use the job colour as your evidence that the call was denied: read the denial in the log. Separately, record the job result (green or red). The docs say a blocked call does not stop the run in auto mode (repeated-block thresholds, permission-modes page); they do not say this for `dontAsk`, so the job result under `dontAsk` is something to observe, not to expect.

**You should see:** a denial for `WebFetch` and no fetched title. Write down the job result (green or red) as an observation. That is the `dontAsk` behaviour, shown by a call nothing else blocked.

- If the agent quotes the page title, `WebFetch` ran and `dontAsk` did not act as documented in this action. Record it as a finding. Then switch to `--permission-mode default`, run again and note what changes. The security guide names `default` for a strict allowlist.
- If the run fails with an error about the mode itself, record the exact text and do the same switch.
- A second way to run the same test, if you prefer: allow `Bash(ls)` in `--allowedTools`, remove `Bash` from `--disallowedTools`, and ask the agent to run `touch dontask-probe.txt`. That is a `Bash` call that changes something and that no rule covers, so `dontAsk` should deny it. Check the result by looking for the file: it should not exist. Do not use `git status` as the probe: the permission-modes page says `dontAsk` still runs "actions that need no approval in Manual mode, such as file reads inside your working directories and read-only Bash commands", and `git status` is read-only, so it may run and tell you nothing. The probe leaves a `Bash` rule in the job, so use it for the experiment only.

Close the experiment: `gh pr close exp-dontask --delete-branch`, and do not copy the `WebFetch` line back into `feature/bulk-price`.

---

## Step 10 — Do not trust a proposed test: mutate the code

**Do this.** Copy one proposed test into your local repo. For a proposed test at `tests/test_pricing_bulk.py`:

```bash
git switch feature/bulk-price
```

Paste its `code` into that file, then run it:

```bash
python -m pytest -q
```

Now check whether the test can ever fail. First, see if it catches the planted bug. Fix the bug on purpose:

```bash
sed -i.bak 's/quantity > 10/quantity >= 10/' shop/pricing.py && rm shop/pricing.py.bak
python -m pytest -q
```

Then mutate the code the other way, and run again:

```bash
sed -i.bak 's/quantity >= 10/quantity > 10/' shop/pricing.py && rm shop/pricing.py.bak
python -m pytest -q
```

**You should see:** one of these cases.

- The proposed test passes with `>=` and fails with `>`. It guards the boundary and is worth keeping.
- The proposed test passes in both cases. It proves nothing about the boundary. Reject or rewrite it.
- The proposed test fails even on correct code. The agent proposed a test that was wrong.

**Why:** a test that passes no matter what proves nothing. The agent proposed; a person ran it, mutated the code, and decided. Never keep a generated test only because it is green. (`sed -i.bak` works on both macOS and Linux.)

Throw away your experiment edits when done: `git restore . && git clean -fd tests/`.

---

## Step 11 (optional) — Watch concurrency cancel a run

**Do this.** On `feature/bulk-price`, make two tiny commits and push them quickly one after the other (**APPROVAL GATE**, it starts paid runs).

```bash
git commit --allow-empty -m "tick 1" && git push origin feature/bulk-price
git commit --allow-empty -m "tick 2" && git push origin feature/bulk-price
gh run list --limit 6
```

**You should see:** the first run reported as cancelled or superseded, and the second one running. The lesson did not describe exactly how GitHub applies `concurrency`, so read the status words you see and note them.

**Why:** `cancel-in-progress: true` stops an older run on the same pull request when a newer one starts, so you stop paying for a review of code that is already out of date.

---

## Step 12 — Measure a reviewer with a labelled set, offline (added 2026-11, deepening)

**Goal:** compute precision and recall the way lesson section 3.10 describes, on synthetic data, with no API call. The method is team advice, not from the docs: the docs give no such procedure for the action.

**Do this.** Make a folder outside your repository (the data is a toy) and work in it.

```bash
mkdir -p ../review-eval && cd ../review-eval
```

`labelled.json` holds three past pull requests and the bugs known to be in them. Pull request 3 is clean.

```json
[
  {"pr": 1, "bugs": [{"file": "shop/pricing.py", "line": 12}, {"file": "shop/cart.py", "line": 40}]},
  {"pr": 2, "bugs": [{"file": "shop/tax.py", "line": 7}]},
  {"pr": 3, "bugs": []}
]
```

`reviewer_output.json` is what a made-up reviewer posted. It stands in for the real thing.

```json
{
  "1": [{"file": "shop/pricing.py", "line": 13, "severity": "Important"},
        {"file": "shop/pricing.py", "line": 30, "severity": "Nit"}],
  "2": [{"file": "shop/tax.py", "line": 7, "severity": "Important"},
        {"file": "shop/tax.py", "line": 7, "severity": "Nit"}],
  "3": [{"file": "shop/util.py", "line": 3, "severity": "Nit"}]
}
```

`score.py`:

```python
import json

TOLERANCE = 2  # a finding within this many lines of a known bug counts as a match


def score(labelled, output):
    true_findings = 0
    false_positives = 0
    known = 0
    for pr in labelled:
        bugs = [dict(bug, matched=False) for bug in pr["bugs"]]
        known += len(bugs)
        for finding in output.get(str(pr["pr"]), []):
            hit = next(
                (b for b in bugs
                 if not b["matched"] and b["file"] == finding["file"]
                 and abs(b["line"] - finding["line"]) <= TOLERANCE),
                None,
            )
            if hit is None:
                false_positives += 1
            else:
                hit["matched"] = True
                true_findings += 1
    total = true_findings + false_positives
    return {
        "findings": total,
        "true": true_findings,
        "false_positives": false_positives,
        "known_bugs": known,
        "misses": known - true_findings,
        "precision": true_findings / total if total else None,
        "recall": true_findings / known if known else None,
    }


with open("labelled.json", encoding="utf-8") as f:
    labelled = json.load(f)
with open("reviewer_output.json", encoding="utf-8") as f:
    output = json.load(f)

for name, value in score(labelled, output).items():
    print(f"{name}: {round(value, 2) if isinstance(value, float) else value}")
```

Run it: `python3 score.py`

**You should see**

```text
findings: 5
true: 2
false_positives: 3
known_bugs: 3
misses: 1
precision: 0.4
recall: 0.67
```

**Why:** work it out by hand first. Pull request 1: the finding at line 13 is within 2 lines of the bug at line 12, so it is a true finding; the finding at line 30 is a false positive; the `cart.py` bug is a miss. Pull request 2: the first finding matches; the second is a duplicate on the same bug, and a bug can be matched once, so the duplicate counts as a false positive (noise a human must read). Pull request 3: the finding on a clean change is a false positive. So precision is 2 of 5 and recall is 2 of 3. Three pull requests is far too few: the method says 10 to 20, and small samples give rough numbers.

**Now change the rule.** Set `TOLERANCE = 0` and run again.

**You should see:** `true: 1`, `false_positives: 4`, `misses: 2`, `precision: 0.2`, `recall: 0.33`.

**Why:** the matching rule is part of the measurement. Pick it once, write it down, and keep it fixed when you compare two prompts on the same set. Re-run after every prompt change, as the lesson says. Set `TOLERANCE` back to 2.

---

## Step 13 — Check a findings cap after the fact, and a diff-size guard, offline (added 2026-11, deepening)

**Goal:** see that "report at most N findings" is a request to the model, not a setting, and build the size guard from Sample 4 without calling anything.

**Part A — the cap.** In the same `review-eval` folder, create `caps.py`:

```python
import json

MAX_FINDINGS = 1
MAX_NITS = 1

with open("reviewer_output.json", encoding="utf-8") as f:
    output = json.load(f)

for pr, found in sorted(output.items()):
    nits = sum(1 for item in found if item["severity"] == "Nit")
    if len(found) > MAX_FINDINGS:
        print(f"PR {pr}: too many findings ({len(found)} > {MAX_FINDINGS})")
    if nits > MAX_NITS:
        print(f"PR {pr}: too many nits ({nits} > {MAX_NITS})")
```

Run it: `python3 caps.py`

**You should see**

```text
PR 1: too many findings (2 > 1)
PR 2: too many findings (2 > 1)
```

**Why:** no action input caps findings (lesson section 3.11), so the cap lives in your prompt ("Report at most N findings; label each Important or Nit; file and line required; Nits max 3", team advice). A model can ignore it, so you test it on real output. In a real pipeline this check would run on the posted comments or on `structured_output`.

**Part B — the size guard.** Sample 4 measures the diff with `wc -c` and skips the model above a limit. Test the decision with fake diffs:

```bash
mkdir -p guard && cd guard
python3 -c "open('small.diff','w').write('+x\n'*100); open('mid.diff','w').write('+x\n'*40000); open('big.diff','w').write('+x\n'*100000)"
for f in small.diff mid.diff big.diff; do
  BYTES=$(wc -c < "$f" | tr -d ' ')
  if [ "$BYTES" -gt 60000 ]; then
    echo "$f: $BYTES bytes -> skip the model, warn: too large, please split"
  else
    echo "$f: $BYTES bytes -> call the model"
  fi
done
cd ..
```

**You should see**

```text
small.diff: 300 bytes -> call the model
mid.diff: 120000 bytes -> skip the model, warn: too large, please split
big.diff: 300000 bytes -> skip the model, warn: too large, please split
```

**Why:** each line `+x` plus a newline is 3 bytes, so 100 lines are 300 bytes, 40,000 lines are 120,000 bytes and 100,000 lines are 300,000 bytes. The `mid.diff` file matches the size in issue #25662: one user reported a diff of "~120KB unified diff (~41K tokens)" that produced no review, and estimated the plugin worked below about 25K tokens (about 75KB). That report is not official guidance and was not re-tested. The limit here is 60000, a placeholder below the reported failing size and below the reporter's estimate; choose yours from your own runs. If the Sample 4 in your lesson shows a limit of 200000, note that it would let the 120KB case through to the model, so it would miss the one documented failure; use a lower number like the one here.

---

## Step 14 — Changed-line coverage is not enough: find a surviving mutant (added 2026-11, deepening)

**Goal:** use `diff-cover` and `mutmut` (Sample 6, Experimental) on the practice code. Both run locally and are free.

**Do this.** Go back to the lab repository on the feature branch. Delete the `exp-*` branches first if you still have them locally; they are not needed.

```bash
cd ../claude-ci-practice
source .venv/bin/activate
git switch feature/bulk-price
pip install pytest-cov diff-cover mutmut
python -m pytest --cov --cov-report=xml -q
diff-cover coverage.xml --compare-branch=main --fail-under=80
echo "exit code: $?"
```

**You should see:** `2 passed` from pytest and a `coverage.xml` file. Then a diff-cover report for `shop/pricing.py` that lists lines of `bulk_price` as missing, a coverage percentage for changed lines well below 80, and `exit code: 1`. The exact numbers depend on the tool version, so read the report rather than match a number.

**Why:** your two tests cover `apply_discount` only. `bulk_price` was added on this branch and nothing runs it. `diff-cover` compares the XML report with `git diff` and counts only new or modified lines. `--fail-under=80` makes it exit non-zero below 80 percent. (Do not commit `coverage.xml`.)

**Now cover the changed lines.** Create `tests/test_bulk.py`:

```python
from shop.pricing import bulk_price


def test_bulk_price_small_order_has_no_discount():
    assert bulk_price(10.0, 5) == 50.0


def test_bulk_price_large_order_gets_discount():
    assert bulk_price(10.0, 20) == 180.0
```

```bash
python -m pytest --cov --cov-report=xml -q
diff-cover coverage.xml --compare-branch=main --fail-under=80
echo "exit code: $?"
```

**You should see:** `4 passed`, changed-line coverage at or near 100 percent, and `exit code: 0`.

**Why:** both branches of `if quantity > 10` now run. But look at the tests: neither uses exactly 10 items, the case the docstring promises a discount for. So the planted bug is still there and every test is green.

**Now run mutation testing.**

```bash
mutmut run
mutmut browse
```

**You should see:** a list of mutants, with at least one surviving. The most instructive survivor is the one that changes the comparison in `bulk_price` (for example `>` to `>=`): your tests pass either way, so the mutant survives. Write down what you see. If `mutmut` asks for configuration or cannot find what to mutate, read its docs at https://mutmut.readthedocs.io/en/latest/: the content team did not read its configuration pages, and its supported Python versions are not stated in the sources. `mutmut` also needs fork support (WSL on Windows).

**Why:** 100 percent changed-line coverage says the lines ran, not that the tests would notice a wrong answer. A surviving mutant is a gap you can hand back to the agent ("write a test that kills this mutant", team design). Add the missing test and run again:

```python
def test_bulk_price_ten_items_get_discount():
    assert bulk_price(10.0, 10) == 90.0
```

It fails now, on the planted bug. Fix the bug (`quantity >= 10`) and it passes. That is what a good generated test looks like. Clean up: `git restore .`, `rm -f coverage.xml tests/test_bulk.py`, and delete any `mutants` folder or `.mutmut-cache` that mutmut left (check with `git status`).

---

## Step 15 (optional, paid, APPROVAL GATE) — add a job-level draft guard and observe the skip (added 2026-11, deepening)

**Goal:** replace the open question in step 7 part B with a better design, and record what a skipped job looks like. This is team advice (Sample 4's `if`), not from the docs.

**APPROVAL GATE.** Pushing starts workflow runs. The draft run costs no API money because both jobs are skipped before a runner starts. Marking the pull request ready afterwards starts both jobs (up to about 2 USD of capped spend). Stop here if you do not want that.

**Do this.** On a new branch, add this line directly under the job id of both `review` and `propose-tests` in `claude-assist.yml`:

```yaml
    if: github.event.pull_request.draft == false
```

```bash
git switch feature/bulk-price
git switch -c exp-draft-guard
git commit -am "Experiment: job-level draft guard"
git push origin exp-draft-guard
gh pr create --draft --base main --head exp-draft-guard --title "Experiment E" --body "Lab experiment."
gh run watch
gh run view
```

**You should see:** both jobs reported as skipped (GitHub shows a skipped job for a false `if`). Write down the exact wording and the overall run result. Then mark it ready and watch the jobs run:

```bash
gh pr ready
gh run list --limit 4
```

**Why:** the skill skips drafts itself, but then the job runs and ends with a result the docs do not state. A job-level `if` keeps the runner and the model out of it, and the result is a plain "skipped". Compare your notes with step 7 part B. A skipped job is still not a review: if you made this job a required check, think about what GitHub does with a skipped required check (not covered by the sources; look it up before relying on it). Close the pull request when done: `gh pr close exp-draft-guard --delete-branch`.

---

## Step 16 (optional, paid, APPROVAL GATE) — ask for tests with `@claude` (added 2026-11, deepening)

**Goal:** try interactive mode for on-demand test proposals (lesson section 3.13). The docs do not show this exact request working: your observation is the evidence.

**APPROVAL GATE.** This adds a second workflow with write permissions (`contents: write`, `pull-requests: write`, `issues: write`) because this mode can commit to a branch. It runs one capped job (about 1 USD ceiling) per matching comment. If Claude commits to the open `feature/bulk-price` branch, that commit also starts `claude-assist.yml` again, which re-runs `review` and `propose-tests` at 1.00 each, so the worst case is about 3 USD per comment. To cut this, ask Claude in your comment to push to a new `claude/` branch instead, or add the draft guard from step 15 first. Keep it to your private practice repository.

**Do this.** On `main`, create `.github/workflows/claude-mention.yml`:

```yaml
name: Claude mention
on:
  issue_comment:
    types: [created]
  pull_request_review_comment:
    types: [created]
jobs:
  claude:
    if: contains(github.event.comment.body, '@claude')
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: write
      pull-requests: write
      issues: write
      id-token: write
      actions: read
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 1
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          claude_args: '--max-turns 10 --max-budget-usd 1.00'
```

There is no `prompt`, so this is interactive mode. Commit it to `main` and push (**APPROVAL GATE**). Then comment on the open `feature/bulk-price` pull request:

```bash
gh pr comment <number> --body "@claude add tests for the new bulk_price function, including the boundary at exactly 10 items"
gh run watch
git fetch origin
git branch -r
```

Now check that your normal CI job from step 4 ran on Claude's commit (added 2026-11, deepening). The workflow above passes no `github_token`, so the action authenticates as the official Claude GitHub App, not `GITHUB_TOKEN`. That matters: GitHub does not trigger other workflows on commits made with `GITHUB_TOKEN`, so with that token the `Tests` job would never start.

```bash
git log origin/feature/bulk-price -3 --format='%h %an %s'
gh run list --workflow "Tests" --branch feature/bulk-price --limit 5 --json headSha,event,status,conclusion
```

Match the `headSha` of the newest `Tests` run against the commit Claude pushed (the first 7 characters are the `%h` value). If Claude pushed to a `claude/...` branch instead, use `--branch <that branch>`; the `push` trigger in `tests.yml` covers it.

If no run starts, the workflow file may need to be on `main` first: that is general GitHub knowledge, not in the sources, so treat it as unverified.

**You should see:** one run of the `claude` job; one updated progress comment from Claude on the pull request; a new or updated branch (look in `git branch -r`) with a commit holding a test; and a link to a pre-filled pull request page, not an opened pull request. Write down: which branch it pushed to, whether it opened a pull request (the docs say it does not by default), and whether the `Tests` job ran on its commit (commits made with the default `GITHUB_TOKEN` do not trigger other workflows; this one should trigger it only because the official app, not `GITHUB_TOKEN`, made the commit. The docs state the `GITHUB_TOKEN` rule; that your run is started by the app is your observation). Also write down the result of that `Tests` run: green or red. If Claude's boundary test at exactly 10 items is right, it should go **red** on the planted `quantity > 10` bug. That red run is a normal CI job doing its work, and it is the result the lesson wants: the agent proposed, CI decided.

**Why:** this is the "branch plus a link" mechanism from the docs, with a human clicking to create the pull request and a normal CI run deciding if the tests pass. Read the proposed test with the step 14 eyes: does it use exactly 10 items? Would a mutant survive? Keep `tests.yml`; remove the mention workflow when you are done if you do not want an agent that can commit on any `@claude` comment from a user with write access: `git rm .github/workflows/claude-mention.yml`, commit and push after approval.

---

## Step 17 — Paper design: cloud route, OIDC, custom app, dontAsk (added 2026-11, deepening)

**Goal:** answer in writing, with no cloud account and no cost. Use lesson sections 3.14 to 3.16 and Sample 5. Creating the cloud resources needs account admin rights and is not part of this lab.

**Do this.** Write short answers to these, then compare with the key below.

1. In Sample 5, delete `id-token: write` from `permissions`. Which step fails, and why?
2. The trust policy subject is `repo:your-org/your-repo:*`. What does `*` allow, and what would you change on a real account?
3. Which two choices of GitHub identity can a Bedrock route use besides the official app, and what is wrong with `GITHUB_TOKEN` for a pipeline that should run tests on Claude's commits?
4. Name the three minimum permissions of a custom GitHub App, say what the docs say about them, and say what is not shown about using them for the review job's inline comments.
5. You pass `--model` with no version pin on Bedrock. What can go wrong with the bill?
6. How would you show, in the action, that `--permission-mode dontAsk` denies a call, given that `Bash` is already removed in the `propose-tests` job? What would you look at, and what would you not look at?

**Key.**

1. The AWS credentials step: GitHub does not issue the OIDC token without `id-token: write`, so there is nothing to exchange for credentials. The docs call auth failures "usually an OIDC misconfiguration" and list this permission first.
2. `*` allows any ref, branch, pull request or environment in that repository to assume the role. Team advice: scope the subject to a branch or environment where you can, use a dedicated account and role, and narrow the IAM resource to one inference profile ARN.
3. A custom GitHub App, or `GITHUB_TOKEN`. GitHub does not trigger your CI workflows on commits made with `GITHUB_TOKEN`, so the tests would not run on Claude's commits.
4. Contents, Issues and Pull requests, each read and write. The GitHub Actions page says the action "relies on three of the app's permissions", and the cloud-providers page says the custom app gets "only the three permissions the Claude Code GitHub Action uses". So the three are what the action itself needs. What is not shown is the inline-comment tool working with a custom app (the review example is shown only with the default setup): test it before you rely on it.
5. An alias resolves to Claude Code's built-in Bedrock default, which can be Opus and is billed at the Opus rate. Pin the version and use an inference profile ID with its prefix such as `us.`.
6. Ask in the prompt for a tool that is in neither list (for example `WebFetch`, as in step 9), not for `git push` (step 8 is blocked by the removed `Bash` tool, so `dontAsk` is never the thing that acts). Then read the run log for the denial. Do not use the job colour as the evidence of a denial. Record the job result (green or red) as an observation: the docs say a blocked call does not stop the run in auto mode, and do not say this for `dontAsk`.

---

## Finish

1. Close the pull requests: `gh pr list` then `gh pr close <n>`. Keep `claude-assist.yml` for topic 13.5 and Project 2.
2. When you stop for the day, remove the secret to avoid surprise runs: `gh secret delete ANTHROPIC_API_KEY`. Revoke the lab key in the Console when you no longer need it.
3. Check your Console usage page and compare it with the `total_cost_usd` values you saw.
4. Answer the six "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] A local review run with a JSON cost estimate and exit code 0.
- [ ] A run stopped by `--max-turns 1`, and what it looked like.
- [ ] A blocked action (`git push`) denied locally and in the pipeline.
- [ ] (added 2026-11, deepening) A `WebFetch` call (in neither tool list) denied under `--permission-mode dontAsk`, read from the log, with the job result (green or red) written down as an observation.
- [ ] (added 2026-11, deepening) The `Tests` job (pytest) running in CI, including on the commit Claude pushed in step 16 if you did it.
- [ ] Inline review comments on a pull request, posted by the agent.
- [ ] A green review job with no comments because the inline-comment tool was missing.
- [ ] A draft pull request with no review, and a written note of the `review` job result and whether `propose-tests` ran.
- [ ] Printed test proposals, and one checked by mutating the code.
- [ ] No secret in any file in your repository (`git grep -i "sk-" ` finds nothing).
- [ ] (added 2026-11, deepening) Precision and recall computed by hand and by script on a labelled set, and what changing the matching tolerance did to them.
- [ ] (added 2026-11, deepening) A cap on findings checked after the fact, and a diff-size guard that skips the model for a big diff.
- [ ] (added 2026-11, deepening) Changed-line coverage at 100 percent while a mutant still survives.
- [ ] (added 2026-11, deepening, optional) The result of a draft pull request with a job-level guard, and what an `@claude` test request did.
- [ ] (added 2026-11, deepening) Written answers to the cloud, OIDC and custom-app design questions in step 17.
