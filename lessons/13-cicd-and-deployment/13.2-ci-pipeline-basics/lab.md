Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.2 Lab — build a pipeline that runs the tests and blocks a failing change

**Time:** about 75 minutes.

**What you build:** a tiny Python project with tests, a GitHub Actions workflow that runs them on every push to `main` and every pull request, and a branch protection rule that blocks a merge when the check is red. You also see how an unset secret behaves and how `continue-on-error` defeats the gate.

**Learning prototype.** The workflow is the lesson's Sample 1 with one difference: the lab drops `pytest-cov`, because pytest comes from `requirements.txt` and no coverage is measured. It pins actions by major tag, not by commit SHA.

All data is synthetic. No model is called.

---

## Cost

- No model cost. The tests call nothing.
- Public repository: standard GitHub-hosted runners are free.
- Private repository: you get an included amount per month, then a standard 2-core Linux runner costs $0.006 per minute. This lab makes about 10 to 15 runs. Each run is expected to be short, but the content team did not measure it. Check the GitHub billing page for the included amount on your plan. Use a public repository, or a private one you do not mind.

## Approval gates

Three steps leave your machine. Each is marked **GATE**. Before each one, stop and decide: do you want this? Only continue if the answer is an explicit yes.

- GATE 1 (step 5): push the repository and the workflow file to GitHub.
- GATE 2 (step 8): turn on branch protection.
- GATE 3 (step 10): create a repository secret.

Steps 1 to 4 are fully local. If you do not want to push anything, do steps 1 to 4 and stop. That is the local-only route, and it proves the pass/fail mechanism. It does not prove the trigger or the merge block, because those live on GitHub.

---

## Setup

You need:

- Python 3.12 (the version the workflow uses) and `pip`.
- `git`.
- A GitHub account, for steps 5 onward.
- Optional: the GitHub command line, `gh`, logged in. Everything can be done in the browser instead.

Environment variables: **none are needed for this lab.** The tests need no key. In step 10 you create a secret with a throwaway value. **Never put a real API key into this lab, in a file or as a secret.**

---

## Step 1 — Create the project

```bash
mkdir ci-lab && cd ci-lab
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
```

Create `requirements.txt`:

```text
pytest
```

Create `.gitignore`:

```text
.venv/
__pycache__/
.pytest_cache/
```

Create `pricing.py`:

```python
def apply_discount(total: float, percent: float) -> float:
    if total < 0:
        raise ValueError("total must not be negative")
    if not 0 <= percent <= 100:
        raise ValueError("percent must be between 0 and 100")
    return round(total * (1 - percent / 100), 2)
```

Create `test_pricing.py`:

```python
import pytest

from pricing import apply_discount


def test_discount_applies():
    assert apply_discount(40.0, 25) == 30.0


def test_zero_percent_keeps_total():
    assert apply_discount(40.0, 0) == 40.0


def test_bad_percent_rejected():
    with pytest.raises(ValueError):
        apply_discount(40.0, 150)
```

Install and run:

```bash
pip install -r requirements.txt
pytest
```

**You should see:** `3 passed`.

**Why:** this is the exact command the pipeline will run later. If it does not pass here, it will not pass there.

---

## Step 2 — Read the exit code

```bash
pytest
echo $?
```

**You should see:** `3 passed`, then `0`.

**Why:** `echo $?` prints the exit code of the command just before it. Zero means success. This number is the whole mechanism of a pipeline: the runner reads it and marks the step passed or failed (lesson 3.7).

## Step 3 — Make it fail on purpose, then make it find nothing

1. In `test_pricing.py`, change `30.0` to `31.0`. Run `pytest` and then `echo $?`.

   **You should see:** `1 failed, 2 passed` and the exit code `1`.

   **Why:** pytest exit code 1 means some tests failed.

2. Change `31.0` back to `30.0`. Then:

   ```bash
   mkdir empty_dir
   pytest empty_dir
   echo $?
   ```

   **You should see:** a "no tests ran" message and the exit code `5`.

   **Why:** 5 means no tests were collected. It is non-zero, so in a pipeline this step would fail. That is correct: a pipeline that ran zero tests should not be green (lesson mistake 4).

3. Clean up: `rmdir empty_dir`, and run `pytest` once more to confirm `0`.

## Step 4 — Write the workflow

```bash
mkdir -p .github/workflows
```

Create `.github/workflows/tests.yml`. The folder name and the `.yml` file location matter: GitHub only looks in `.github/workflows`.

```yaml
name: Tests

on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v6
      - name: Set up Python
        uses: actions/setup-python@v5
        with:
          python-version: '3.12'
          cache: 'pip'
      - name: Install dependencies
        run: |
          python -m pip install --upgrade pip
          pip install -r requirements.txt
      - name: Test with pytest
        run: pytest
```

**You should see:** nothing runs yet. This is only a file.

**Why, part by part:**

- `on:` says which events start a run. `push` limited to `main` plus `pull_request` means a proposed change is tested in its pull request, and `main` is tested again after the merge.
- `test:` is the job ID. It will become the name of the status check you require in step 8.
- (The content team's explanation, not a quoted fact: the runner is a fresh server, so the job needs) `checkout` (fetch the code) and an install step before `pytest`.
- Unlike lesson Sample 1, the test step is only `pytest`. It does not run `pip install pytest pytest-cov`, because `requirements.txt` already installs pytest and the lab measures no coverage.
- The `pytest` step has no `if` and no failure handling. The runner reads the exit code.
- `timeout-minutes: 10` stops a hung job from running for the default 360 minutes.

The action versions `@v6` and `@v5` come from the official guide at the time the lesson was written. If a step fails on an action version, check the current tags in the official docs.

Local-only route: if you are not pushing, stop here. You have proved steps 1 to 3 and written the file.

---

## Step 5 — GATE 1: push to GitHub

**Stop and approve.** This sends your project, including the workflow file, to GitHub. Only go on if you say yes.

Create an empty repository on GitHub named `ci-lab`. Do not add a README there. Then, in your folder:

```bash
git init -b main
git add .
git commit -m "Add pricing function, tests and CI workflow"
git remote add origin https://github.com/<your-username>/ci-lab.git
git push -u origin main
```

(With `gh` you can instead run `gh repo create ci-lab --public --source=. --push`.)

**You should see:** on GitHub, in the repository's **Actions** tab, a run named `Tests` for your commit. It goes from yellow (running) to green (passed) after about a minute.

**Why:** the push to `main` matched `on.push.branches`. If no run appears, check that the file is at `.github/workflows/tests.yml` exactly, and that you pushed to `main` (lesson mistake 3).

## Step 6 — Read the run

Open the run, then the job `test`.

**You should see:** the steps in order: set up the job, checkout, `Set up Python`, `Install dependencies`, `Test with pytest`, and some post-steps. Open `Test with pytest`: it shows `3 passed`.

**Why:** each step is one unit on the same runner. The names you gave with `name:` appear here. Steps run in order and a failure stops the job.

## Step 7 — Prove that a red check alone does not block

On your machine:

```bash
git switch -c break-it
```

In `test_pricing.py`, change `30.0` to `31.0`. Then:

```bash
git commit -am "Break a test on purpose"
git push -u origin break-it
```

On GitHub, open a pull request from `break-it` into `main`.

**You should see:** after about a minute, the check `Tests / test` turns red with a failed `Test with pytest` step. **The merge button is probably still usable.** (The exact wording on the page was not verified by the content team.)

**Why:** a failing run only turns a check red. Without a branch protection rule that requires the check, a red check is information, not a block (lesson 3.9, mistake 1). Do not merge this pull request.

## Step 8 — GATE 2: make the check required

**Stop and approve.** This changes settings on your GitHub repository. Only go on if you say yes.

In the repository on GitHub: **Settings**, then **Branches** (your screen may call it **Rules**), and add a branch protection rule for `main`. Turn on **Require status checks to pass before merging**. Choose the check named `test` as required.

Rulesets are not a lab step. The about-rulesets page says repository and organization rulesets need GitHub Team or Enterprise, so a Free-plan learner cannot create one. Read the worked ruleset description in lesson section 6 instead (read-only).

The exact screens were not verified by the content team and may differ from this description. Look for those words. If you cannot find the screen, search the repository Settings for "branch protection" or "rulesets", or open the branch protection page in the official docs listed in resources.md.

Go back to the open pull request and refresh it.

**You should see:** the merge is blocked, with a message saying a required check failed. The exact wording was not verified.

**Why:** now the repository itself says this check must be green. A failed required check blocks the merge, even for people with push access (lesson 3.9).

Now fix it. Change `31.0` back to `30.0`, then:

```bash
git commit -am "Fix the test"
git push
```

**You should see:** a new run starts on the same pull request (the `synchronize` activity), it turns green, and the merge is allowed. Merge the pull request.

**Why:** a new commit on the pull request's branch triggers `pull_request` again. The required check is now successful.

### Step 8b — Read-only: the same gate as a branch ruleset (added 2026-11, deepening)

**Read-only. You cannot do this on the Free plan, and that is why this lab has no ruleset step.** The about-rulesets page says repository and organization rulesets are available on GitHub Team and Enterprise. If you are on Free, read this section and go on. If you are on Team or Enterprise, you may try it on the throwaway repository (it changes repository settings, so it needs your explicit yes, like GATE 2).

A ruleset is a named list of rules. This is the same gate as step 8, described as one:

1. Create a branch ruleset (Settings, Rules, Rulesets; the exact screen was not verified).
2. Target the `main` branch.
3. Add a rule that requires status checks to pass before merging, and choose the check named `test`. **The exact name of this rule was not verified** by the content team, because the "Available rules for rulesets" page was not opened for this lab. Find it in that page or on the screen.
4. Leave the **bypass list empty**. The page says a bypass list can hold roles, teams or GitHub Apps. With nobody on it, nobody can skip the rule.
5. Set **Enforcement** to **Active**. The page lists the statuses Active and Disabled.

**You should see (if you try it):** the pull request from step 8 behaves as it did with branch protection: a red `test` blocks the merge.

**Failure mode to try:** set Enforcement to **Disabled**, and re-open a pull request with a failing test. The merge goes through, because the ruleset is saved but not enforced. The ruleset still shows in the list, which is why this is easy to miss. Set it back to Active.

**Why:** a ruleset can be switched off without deleting it, and a disabled one blocks nothing. Unlike branch protection, several rulesets can apply to one branch at once, and where rules conflict the most restrictive applies (about-rulesets page). If both a protection rule and a ruleset require `test`, a red check is blocked by either.

## Step 9 — Watch `continue-on-error` defeat the gate

On a new branch, so that you do not hurt `main`:

```bash
git switch main && git pull
git switch -c no-gate
```

In `tests.yml`, add one line under the `Test with pytest` step name:

```yaml
      - name: Test with pytest
        continue-on-error: true
        run: pytest
```

Also change `30.0` to `31.0` in `test_pricing.py`. Commit, push and open a pull request.

**You should see:** the log of `Test with pytest` shows `1 failed`, but the check is **green**, and the merge is allowed.

**Why:** step-level `continue-on-error` prevents a job from failing when a step fails. It is the opposite of a gate (lesson mistake 2). Close the pull request without merging and delete the branch.

## Step 10 — GATE 3: an unset secret is an empty string

First, on `main` in a new branch `secret-demo`, add this step to the end of the job in `tests.yml`:

```yaml
      - name: Check the secret is present (prints no value)
        env:
          DEMO_KEY: ${{ secrets.DEMO_KEY }}
        run: python -c "import os; print('DEMO_KEY is', 'set' if os.environ.get('DEMO_KEY') else 'empty')"
```

Make sure `test_pricing.py` has `30.0` again. Push the branch (pushing a branch to the repository you approved in GATE 1 needs no new gate; the gate in this step is the secret below) and open a pull request.

**You should see:** the step passes and prints `DEMO_KEY is empty`.

**Why:** the secret does not exist yet, and an unset secret becomes an empty string. No error is raised (lesson 3.8). This is why a misspelled secret name shows up as a confusing authentication error later, not as "secret missing" (mistake 8).

**Stop and approve.** Now create the secret. This stores a value on GitHub. **Use the throwaway value `not-a-real-key-123`. Do not use a real key.**

```bash
gh secret set DEMO_KEY      # it prompts for the value; type the throwaway value
gh secret list              # DEMO_KEY should be listed
```

Or in the browser: Settings, Security, Secrets and variables, Actions, Secrets tab, New repository secret.

Re-run the workflow (push a new commit, or use the re-run button on the run).

**You should see:** `DEMO_KEY is set`. The value itself is not printed.

**Why:** now the name matches a stored secret, and `${{ secrets.DEMO_KEY }}` is replaced by its value for this step only. We printed only `set` or `empty`. Never print the value itself.

Close this pull request without merging. The demo step is not for `main`.

## Part B — Required checks that stay Pending, data between steps, untrusted input (added 2026-11, deepening)

**Time:** about 45 minutes more. B1 to B3 are fully offline (Python and bash only, no GitHub, no cost, no key). B4 and B5 use the repository from Step 5. They use the push permission you gave in GATE 1. B4 also needs the branch protection rule from GATE 2. If you removed it, say yes again before B4. **Throwaway repository only.** Nothing in Part B needs a secret, except the optional step B6, which uses one throwaway environment secret on a public repository.

B1 to B3 are small models written from lesson sections 3.10, 3.12 and 4. They show the mechanism. They are not GitHub itself. Real behaviour is checked in B4 and B5.

### Step B1 — Model a required check: Pending versus Success (offline)

Create `required_check_sim.py`:

```python
"""A model of how a REQUIRED check is reported (lesson section 4). Not GitHub."""


def report(filter_matches, job_if_true=True, job_passes=True):
    if not filter_matches:
        return "pending"   # workflow never started: no check is reported
    if not job_if_true:
        return "success"   # job skipped by if: reports Success
    return "success" if job_passes else "failure"


def merge_allowed(state):
    return state == "success"   # pending and failure both block


cases = [
    ("normal, tests pass", True, True, True),
    ("normal, tests fail", True, True, False),
    ("paths filter did not match", False, True, True),
    ("job if: false", True, False, True),
]
for name, f, i, p in cases:
    s = report(f, i, p)
    print(f"{name:<30} -> {s:<8} merge allowed: {merge_allowed(s)}")
```

```bash
python required_check_sim.py
```

**You should see:**

```text
normal, tests pass             -> success  merge allowed: True
normal, tests fail             -> failure  merge allowed: False
paths filter did not match     -> pending  merge allowed: False
job if: false                  -> success  merge allowed: True
```

**Why:** the last two lines are the trap. A workflow skipped by a filter reports nothing, so the required check is Pending and blocks. A job skipped by `if:` reports Success and lets a change through. Both are "skipped" to a human and opposite to the merge button ([troubleshooting required checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)). The function is the content team's model of those two documented rules. It does not model a job skipped because its `needs` dependency failed: for that case the page says only that the dependent job "is skipped and may not block merging", so the model leaves it out. The page's remedy is "Use `always()` with `needs` for required checks that depend on other jobs."

### Step B2 — Files that carry data between steps (offline)

Each `run` step is a new process, so GitHub reads special files between steps (lesson 3.10). Model it in bash:

```bash
export GITHUB_OUTPUT="$(mktemp)"
echo "code=true" >> "$GITHUB_OUTPUT"
cat "$GITHUB_OUTPUT"
```

**You should see:** `code=true`.

Now the `GITHUB_ENV` rule: the step that writes the value cannot see it, a later step can. The `source` line plays the part of the runner between steps.

```bash
export ENVFILE="$(mktemp)"
bash -c 'echo "MODE=test" >> "$ENVFILE"; echo "same step: [${MODE-}]"'
set -a; . "$ENVFILE"; set +a
bash -c 'echo "next step: [$MODE]"'
```

**You should see:**

```text
same step: []
next step: [test]
```

**Why:** the writing process already started, so its environment is fixed. The runner applies the file before the next step starts (lesson 3.10, mistake 17). Run `unset MODE` in your shell afterwards.

Now the multiline rule. Add a value whose second line is the delimiter, then parse the file with a small reader that follows the documented rule (the delimiter alone on a line ends the value). Create `parse_output.py`:

```python
import sys


def parse(path):
    out, lines, i = {}, open(path).read().splitlines(), 0
    while i < len(lines):
        line = lines[i]
        if "<<" in line and "=" not in line.split("<<")[0]:
            name, delim = line.split("<<", 1)
            i += 1
            val = []
            while i < len(lines) and lines[i] != delim:
                val.append(lines[i])
                i += 1
            out[name] = "\n".join(val)
        elif "=" in line:
            name, val = line.split("=", 1)
            out[name] = val
        i += 1
    return out


print(parse(sys.argv[1]))
```

```bash
export GITHUB_OUTPUT="$(mktemp)"
echo "code=true" >> "$GITHUB_OUTPUT"
{ echo "report<<EOF"; printf 'line one\nEOF\nline three\n'; echo "EOF"; } >> "$GITHUB_OUTPUT"
python parse_output.py "$GITHUB_OUTPUT"
```

**You should see:** `{'code': 'true', 'report': 'line one'}`. `line three` is lost.

Repeat with a delimiter that does not occur in the value:

```bash
export GITHUB_OUTPUT="$(mktemp)"
{ echo "report<<END_OF_REPORT"; printf 'line one\nEOF\nline three\n'; echo "END_OF_REPORT"; } >> "$GITHUB_OUTPUT"
python parse_output.py "$GITHUB_OUTPUT"
```

**You should see:** `{'report': 'line one\nEOF\nline three'}`.

**Why:** the docs say a delimiter alone on a line inside the value cuts it short, and that arbitrary content is better written to a file. Choosing an unusual delimiter, as here, is the content team's advice. It is not a documented guarantee, and the docs' advice to use a file stays the safe one. This reader is a model of the rule, not the runner's own code.

### Step B3 — Why untrusted text must not go inside `run:` (offline)

Lesson 3.12: an expression inside a script is replaced by its value before the script runs, so the value becomes part of the script. Model the replacement with Python text substitution. Create `injection_demo.py`:

```python
import os
import subprocess

title = 'hi"; echo INJECTED; echo "'   # a hostile pull request title (synthetic)

template = 'echo "PR title: ${{ title }}"'
unsafe_script = template.replace("${{ title }}", title)
print("script that bash receives:", unsafe_script)
r = subprocess.run(["bash", "-c", unsafe_script], capture_output=True, text=True)
print("unsafe output:\n" + r.stdout)

safe_script = 'echo "PR title: $TITLE"'
env = {**os.environ, "TITLE": title}
r = subprocess.run(["bash", "-c", safe_script], capture_output=True, text=True, env=env)
print("safe output:\n" + r.stdout)
```

```bash
python injection_demo.py
```

**You should see:**

```text
script that bash receives: echo "PR title: hi"; echo INJECTED; echo ""
unsafe output:
PR title: hi
INJECTED


safe output:
PR title: hi"; echo INJECTED; echo "
```

(The unsafe block ends with an empty line from `echo ""`, and `print` adds another.)

**Why:** in the unsafe form the title closes the quote and adds its own command. In the safe form the title is data in an environment variable, and `"$TITLE"` is expanded by bash without being parsed as commands. This is the guide's preferred fix: an intermediate environment variable ([secure use](https://docs.github.com/en/actions/reference/security/secure-use)). GitHub substitutes the expression the same way, which is the guide's stated reason; this demo is a model of it.

### Step B4 — Reproduce the Pending trap on GitHub (needs your approval)

**Stop and approve.** This pushes a branch to the repository from Step 5 and opens a pull request. Do **not** merge it.

```bash
git switch main && git pull
git switch -c paths-trap
```

In `.github/workflows/tests.yml` change the `pull_request` trigger to:

```yaml
  pull_request:
    paths: ['**.py']
```

Also add a line to a new file `NOTES.md`. Commit, push `paths-trap` and open a pull request into `main`. The pull request changes only a `.yml` file and a `.md` file, so no `.py` file matches.

**You should see:** no `Tests` run starts. With `test` required (GATE 2), the pull request shows the required check as not reported, with the text "Waiting for status to be reported." and the merge is blocked. (Both come from the troubleshooting page; the exact screen was not verified by the content team.)

**Why:** the workflow's `on` filter did not match, so the workflow never started and nothing reported. That is the Pending case from B1. Close the pull request without merging and delete the branch. To avoid the trap, put no `paths` or `branches` filter on a workflow whose job is required. Put the path logic in a job with `if:` (lesson Sample 4, with its known `merge_group` hole), and make a final always-running `gate` job the single required check. The gate job needs `needs: [changes, test]`, `if: always()`, and a step that exits 1 unless `needs.changes.result` is `success` and `needs.test.result` is `success` or `skipped`. (The contexts page: `needs.<job_id>.result` is "The result of a job that the current job depends on. Possible values are `success`, `failure`, `cancelled`, or `skipped`.") Its full text is in `solution.md`, section "Always-reporting gate job" (the content team's assembly, not run). Read it after you have seen the Pending state, and try it on this throwaway repository only if you want to: change only a Markdown file and see the gate report while `test` is skipped.

### Step B5 — A throwaway workflow for outputs, env files, summary and `outcome` (needs your approval)

**Stop and approve.** Same permissions as B4. On a new branch named `demo`, create `.github/workflows/demo.yml`:

```yaml
name: Demo
on:
  push:
    branches: [demo]
jobs:
  job1:
    runs-on: ubuntu-latest
    outputs:
      output1: ${{ steps.step1.outputs.test }}
    steps:
      - id: step1
        run: echo "test=hello" >> "$GITHUB_OUTPUT"
      - name: Write env
        run: |
          echo "MODE=test" >> "$GITHUB_ENV"
          echo "same step: [${MODE-}]"
      - name: Read env
        run: echo "next step: [$MODE]"
      - id: flaky
        continue-on-error: true
        run: exit 1
      - name: Show outcome and conclusion
        env:
          OUTCOME: ${{ steps.flaky.outcome }}
          CONCLUSION: ${{ steps.flaky.conclusion }}
        run: echo "outcome=$OUTCOME conclusion=$CONCLUSION"
      - name: Summary
        run: echo "### Demo ran" >> "$GITHUB_STEP_SUMMARY"
  job2:
    needs: job1
    runs-on: ubuntu-latest
    steps:
      - env:
          OUTPUT1: ${{ needs.job1.outputs.output1 }}
        run: echo "got $OUTPUT1"
```

Push the `demo` branch (`git push -u origin demo`) and open the run in the Actions tab.

**You should see:** the whole run is green, even though the `flaky` step exits 1. In the logs:

- `Write env`: `same step: []`
- `Read env`: `next step: [test]`
- `Show outcome and conclusion`: `outcome=failure conclusion=success` (the contexts page: "When a `continue-on-error` step fails, the `outcome` is `failure`, but the final `conclusion` is `success`."; confirm what you see)
- job2: `got hello`
- the run's summary page shows the heading "Demo ran".

**Why:** the first two lines are B2 on a real runner. `outcome` is the result before `continue-on-error` is applied and `conclusion` after it, so a failed step can have a passing conclusion (lesson 3.11, and the reason `continue-on-error` defeats a gate). `job2` reads `needs.job1.outputs.output1`, the only route for data between jobs. This run is green by design, which is why it must never be your gate. Delete the `demo` branch and the file when you are done.

### Step B6 — Optional: a job that uses an environment (public throwaway repository only; needs your approval)

**Stop and approve.** This creates an environment and an environment secret on GitHub, and pushes a branch. **Do it only on a public throwaway repository.** Reason: on GitHub Free, environments can be configured only for public repositories, and if a repository goes from public to private, its protection rules and environment secrets are ignored (lesson 3.13). On a Free-plan private repository you would see the job run without waiting, which would teach the wrong thing. No cost on a public repository. Use the throwaway value `not-a-real-key-456`. **Never a real key.**

1. In the repository on GitHub: Settings, then Environments, New environment, name it `prod`.
2. In `prod`, turn on **Required reviewers** and add yourself. Leave "Prevent self-review" off for this lab, otherwise you cannot approve your own run. (Both settings are described in lesson 3.13. The exact screens were not verified by the content team.)
3. In `prod`, add an environment secret named `PROD_DEMO_KEY` with the throwaway value.
4. On a new branch `env-demo`, create `.github/workflows/env-demo.yml`:

```yaml
name: Env demo
on:
  push:
    branches: [env-demo]
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: prod
    steps:
      - name: Check the environment secret is present (prints no value)
        env:
          PROD_DEMO_KEY: ${{ secrets.PROD_DEMO_KEY }}
        run: python3 -c "import os; print('PROD_DEMO_KEY is', 'set' if os.environ.get('PROD_DEMO_KEY') else 'empty')"
```

The key `environment: prod` is the short form, a name. The workflow-syntax page (`jobs.<job_id>.environment`) shows two forms: a name, or an object with `name` and `url`:

```yaml
    environment:
      name: production_environment
      url: https://github.com
```

The content team has not run this workflow. Check that section if the run does not wait.

5. Push the branch (`git push -u origin env-demo`) and open the run in the Actions tab.

**You should see:** the job `deploy` does not start at once. It waits for a review, and you get a way to approve it in the run page. (The exact wording and screen were not verified.) After you approve, the step prints `PROD_DEMO_KEY is set`.

**Why:** a job that references an environment must follow the environment's protection rules before it runs, and environment secrets reach the job only after the rules pass (lesson 3.13).

**Try the failure modes.**

- Leave the run waiting and do nothing: the job just waits for the reviewer. A pipeline that "hangs" at a deploy job is often this, not a bug.
- Rename the environment in the YAML to `prd` and push again. You should see the job run without waiting and print `PROD_DEMO_KEY is empty`, with no error. This is sourced, not a guess: the Managing environments page (listed in resources.md) says "Running a workflow that references an environment that does not exist will create an environment with the referenced name." The new `prd` environment has no protection rules and no secrets, so there is no reviewer wait and the secret is empty. The same page says anyone who can edit workflows can create environments this way, but only admins can configure them. Check Settings, Environments afterwards: a stray `prd` environment should now be listed. (The exact run-page wording was not verified; confirm what you see.)
- If you did this on a private repository on the Free plan, the content team expects the rules to be ignored, per the plan fact above.

Clean up: delete the `env-demo` branch and the file, and delete both the `prod` environment and the auto-created `prd` environment in Settings, Environments.

---

## Step 11 — Clean up

- Delete the secret: `gh secret delete DEMO_KEY` or in the browser.
- If you did B6: delete the `prod` environment and its secret, the auto-created `prd` environment (if you tried the rename), and the `env-demo` branch.
- If you did Part B: delete the `paths-trap` and `demo` branches, and `unset GITHUB_OUTPUT ENVFILE MODE` in your shell.
- If you want your repository back to normal, remove the branch protection rule or delete the repository. Keep the repository if you will use it in the exercise.
- Delete extra branches.

---

## What you proved

- The pipeline reads one number, the exit code. 0 passes, anything else fails (steps 2, 3).
- A run starts only when an event matches `on` and the file is in the right folder (step 5).
- A red check does not block until you require it (steps 7, 8).
- `continue-on-error` makes a failing test green (step 9).
- An unset secret is an empty string, not an error (step 10).
- Part B (added 2026-11, deepening): a workflow skipped by a filter leaves a required check Pending, but a job skipped by `if:` reports Success (B1, B4). `$GITHUB_OUTPUT` and `$GITHUB_ENV` carry data, and the writer of `$GITHUB_ENV` cannot see it (B2, B5). Untrusted text belongs in `env:`, not in `run:` (B3). `outcome` and `conclusion` differ under `continue-on-error` (B5). A job with `environment:` waits for its reviewer before it runs, if you did B6.

Next: `exercise.md`.
