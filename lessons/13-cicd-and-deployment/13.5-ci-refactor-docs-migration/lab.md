Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.5 Guided lab — a docs-refresh job, from a local dry run to an approved pull request

**What you build:** the lesson's docs-refresh job. You first run its agent part on your own machine, prove the result with the project's own tests, and inspect the change. Then you review the workflow file line by line. Only if you choose to, and only after an explicit approval step, do you run it in a throwaway GitHub repository.

**Time:** about 60 to 90 minutes for steps 0 to 9 (all local). Steps 10 to 14 add about 30 minutes and are optional. Steps 15 to 20 (added 2026-11, deepening) are free, offline and add about 60 minutes. Step 21 is optional and needs the step 10 approval.

**Code quality:** learning prototype, not production.

**Cost, read this first.**
- Steps 4 and 8 call the model through `claude -p`. Each is one short run on a three-function file, capped at 10 turns. Expect a small cost per run. The content team did not check current prices, so we give no figure. Step 5 shows you the run's own `total_cost_usd` estimate. Watch the usage page of your account too.
- Steps 11 to 13 (optional) also call the model, and use GitHub Actions minutes.
- Steps 0 to 3, 6, 7 and 9 are free.
- Steps 15 to 20 are free: no model call, no key, no network call (step 18 needs a `pip install` from the package index, and is optional). They use only `git`, `python3`, `awk` and `grep`. Step 21 is optional, calls the model and uses Actions minutes.

**Does this lab meet the outcome?** The outcome is a job that makes a change, proves it with tests and opens a pull request for a person to approve. Steps 0 to 9 prove the change and the test proof, and let you read the workflow that would open the pull request. They never open one. The outcome is fully met only when step 12 produces a pull request (or you can explain why it did not). See "If you stop at step 9" at step 10.

**Approval rule.** Nothing is pushed, posted or published until you say yes at step 10. Steps 0 to 9 never leave your machine except for the model call.

---

## Step 0 — Setup

**Do this**

1. Check you have the tools from earlier topics.

   ```bash
   git --version
   python3 --version
   claude --version
   ```

2. Set `ANTHROPIC_API_KEY` in your shell, the way you learned in 1.6. Do not write the key into any file.

   ```bash
   python3 -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

3. Make a working folder outside the `lessons/` tree, in your own exercises or scratch area, so that the synthetic repository and the `run.json` files do not sit among the lesson files. The path below is an example; use any folder you keep for practice code.

   ```bash
   mkdir -p ~/scratch/13.5-lab && cd ~/scratch/13.5-lab
   mkdir -p work && cd work
   ```

**You should see:** versions for all three tools, and `key set`.

**Why:** `claude -p` reads the key from the environment. Nothing in this lab needs a key in a file. Your local test of the key here is the check the docs advise before you debug a workflow. ([headless](https://code.claude.com/docs/en/headless))

---

## Step 1 — Build a small sample repository

**Do this.** The data is synthetic. Create the repository, with a deliberate flaw: two docstrings in `src/calc.py` are out of date.

```bash
mkdir sample && cd sample
git init -q
python3 -m venv .venv
source .venv/bin/activate
pip install pytest
mkdir src tests
touch src/__init__.py
printf '.venv/\n__pycache__/\n.pytest_cache/\n' > .gitignore

cat > src/calc.py <<'EOF'
def add(a, b):
    """Subtract b from a."""
    return a + b


def divide(a, b):
    """Divide a by b. Return a whole number."""
    if b == 0:
        raise ValueError("b must not be zero")
    return a / b


def percent(part, whole):
    """Return part as a percentage of whole."""
    return part / whole * 100
EOF

cat > tests/test_calc.py <<'EOF'
import pytest
from src.calc import add, divide, percent


def test_add():
    assert add(2, 3) == 5


def test_divide():
    assert divide(7, 2) == 3.5


def test_divide_by_zero():
    with pytest.raises(ValueError):
        divide(1, 0)


def test_percent():
    assert percent(1, 4) == 25.0
EOF

git add -A
git -c user.name=lab -c user.email=lab@example.invalid commit -q -m "sample repo"
git status --short
```

**You should see:** the last command prints nothing (a clean tree).

**Why:** the `add` docstring says "Subtract" and `divide` says "whole number". Both are wrong. A docs job should fix them. The `.gitignore` keeps test-run files out of the change, so they cannot end up in a pull request later.

---

## Step 2 — Run the proof step on its own, before any agent

**Do this**

```bash
python -m pytest -q
echo "test exit code: $?"
```

**You should see:** `4 passed` and `test exit code: 0`.

**Why:** you need a known-good baseline. If the tests fail before the agent starts, a later failure tells you nothing.

---

## Step 3 — Make a branch

**Do this**

```bash
git switch -c docs-refresh-dryrun
```

**You should see:** `Switched to a new branch 'docs-refresh-dryrun'`.

**Why:** the agent will edit files. A branch (13.1) makes the change easy to inspect and easy to throw away.

---

## Step 4 — Dry run: the agent part (this step costs a little)

**Do this.** Write `run.json` outside the repository, so it cannot show up as a change.

```bash
claude -p "Update the docstrings in src/calc.py so they match what each
function does now. Change docstrings only. Do not change code or tests." \
  --permission-mode acceptEdits \
  --allowedTools "Read,Edit" \
  --max-turns 10 \
  --output-format json > ../run.json
echo "claude exit code: $?"
```

**You should see:** `claude exit code: 0` after some seconds. The terminal shows nothing else, because the output went to the file.

**Why:** this is the lesson's section 5.1 command with `run.json` moved up one folder. `-p` runs with no person at the keyboard. `acceptEdits` approves file writes. The tool list gives it only `Read` and `Edit`. `--max-turns 10` limits the run. ([headless](https://code.claude.com/docs/en/headless))

**If it fails.** A failure inside the run, such as missing authentication, is printed as the result on stdout, so read `../run.json` before you trust the exit code. If the exit code is non-zero with a message about permissions or tools, the tool names may have changed: check the docs.

---

## Step 5 — Read the run's own report

**Do this**

```bash
python3 -c "import json; d=json.load(open('../run.json')); print('cost:', d.get('total_cost_usd')); print(str(d.get('result'))[:400])"
```

**You should see:** a cost number (small), then the start of Claude's final message, which probably says it updated the docstrings.

**Why:** `total_cost_usd` is a client-side estimate of the cost, so treat it as approximate. Claude's final message is a claim, not proof. Remember this at step 7. ([headless](https://code.claude.com/docs/en/headless))

---

## Step 6 — Inspect the change yourself

**Do this**

```bash
git status --short
git diff
```

**You should see:** only `src/calc.py` modified, and a diff where only the docstring lines changed. `add` should now say it adds, and `divide` should no longer say "whole number". Lines such as `return a + b` should appear only as unchanged context, not as `+` or `-` lines.

**Why:** the prompt was narrow, so the diff is small enough to read in a minute. That is the first safety layer. If the diff touches code or tests, the agent ignored the prompt. Note that nothing is committed: the edits sit in your working tree. This is the situation lesson section 5.2 assumes for the workflow. (The workflow may behave differently; step 12 checks.)

---

## Step 7 — The proof, run by you and not by the agent

**Do this**

```bash
python -m pytest -q
echo "test exit code: $?"
```

**You should see:** `4 passed` and `test exit code: 0`.

**Why:** the agent had no shell tool, so it could not run the tests. This step does not depend on anything the model said. Now notice the limit: these tests passed before the change too, and they would pass even if the new docstrings were wrong. They check behaviour, not the truth of a docstring. A person must read the diff. This is the limit named in lesson section 7.

---

## Step 8 — Show the proof step can fail (this step costs a little, or none)

Part A: prove the gate catches a bad change, with no model call.

**Do this**

```bash
cp src/calc.py ../calc.good
python3 - <<'EOF'
from pathlib import Path
p = Path("src/calc.py")
p.write_text(p.read_text().replace("return a + b", "return a - b"))
EOF
python -m pytest -q
echo "test exit code: $?"
cp ../calc.good src/calc.py
python -m pytest -q
echo "test exit code: $?"
```

**You should see:** first a failure in `test_add` and a non-zero test exit code (1 is typical for pytest), then, after restoring, `4 passed` and `0`.

**Why:** in a workflow, a non-zero exit from this step fails the job and the pull request step never runs. You have just seen the signal that does it.

Part B: prove that an unapproved edit means no change (mistake 3).

**Do this**

```bash
git checkout -- src/calc.py
git status --short
claude -p "Update the docstrings in src/calc.py so they match what each
function does now. Change docstrings only. Do not change code or tests." \
  --max-turns 10 \
  --output-format json > ../run2.json
git status --short
python3 -c "import json; d=json.load(open('../run2.json')); print(str(d.get('result'))[:400])"
```

**You should see:** both `git status --short` commands print nothing. The result text probably says it needed permission to edit, or could not do it. If the file did change, your Claude Code version applied a different default: write down which, and which flags you would set to be sure.

**Why:** Manual mode means a call that needs approval is denied when nobody can approve it. With no permission mode set, `-p` starts in Manual mode (from version 2.1.302). `Read` still works there, because reads need no approval. The `Edit` is what was denied. So the agent was asked to edit and was not allowed to. (In GitHub Actions the rule is stricter and separate: the action starts with no tools until you grant them.) Start narrow, and add tools only when a failed run shows one is missing. ([github-actions](https://code.claude.com/docs/en/github-actions), [headless](https://code.claude.com/docs/en/headless))

Now put the good result back, so the later steps have something to compare. Re-run step 4 (one more small cost), or restore your earlier copy:

```bash
cp ../calc.good src/calc.py
git diff --stat
```

**You should see:** `src/calc.py` with a few changed lines.

---

## Step 9 — Write and review the workflow file (still local)

**Do this.** Create the file, but do not commit it and do not push it.

```bash
mkdir -p .github/workflows
cat > .github/workflows/docs-refresh.yml <<'EOF'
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
EOF
```

Two notes on this file before you read it.

- `--max-budget-usd 1.00` is the spending limit you met in 13.4. It is a cap on one run, not on the month. The 1.00 is a placeholder, not a recommended value. It uses a client-side cost estimate and spend can pass it, so leave headroom. The content team has not confirmed that it behaves inside the action exactly as in `claude -p` (the same caveat as `--max-turns`). Step 12 shows what you actually get.
- The test step calls `pip install` and `python` on `ubuntu-latest` with no Python setup step. Nothing in this topic's sources confirms that the runner has a `python` command or lets `pip install` work. Treat that as not verified. If you want a pinned Python, check the current GitHub Actions docs for a setup step before adding one.

Now answer these in writing, with the file open. Do not run anything.

1. Which line makes this automation mode, and what would happen without it?
2. Which three lines limit a single run (time, turns, estimated spend)? Which one stops two runs overlapping?
3. Which lines give the workflow its power to push and open a pull request? What is left out, and what does that mean for any permission not listed?
4. What happens to the pull request step if the test step fails?
5. At what time (UTC) does the schedule fire, and why is the minute not 0?
6. Which step would you remove first if you wanted the job to be unsafe? Why must it not be removed?

**You should see:** you can answer all six without the lesson. Answers:
1. `prompt:`. Without it the action is in interactive mode and waits for `@claude`.
2. `--max-turns 10`, `--max-budget-usd 1.00` and `timeout-minutes: 15` limit one run (turns, estimated spend, time). `concurrency: group: docs-refresh` stops overlap.
3. `permissions: contents: write, pull-requests: write, id-token: write`. Any permission not listed is `none`.
4. It never runs. A failing step fails the job and later steps are skipped.
5. 03:30 UTC on Mondays. Runs may be delayed at the top of the hour, so the minute avoids 0.
6. The test step. It is the proof that does not depend on the agent.

**Why:** the workflow is the same four parts you ran by hand, with guards added. If you cannot explain a line, you cannot defend it in review.

---

## Step 10 — STOP. Decide whether to go further.

Everything above stayed on your machine. Everything below leaves it:

- pushing the workflow file to the default branch of a GitHub repository,
- starting a run, which may push a branch and open a pull request,
- storing an API key as a repository secret.

**Ask yourself, and write down the answer:**

- Is this a throwaway or personal repository that holds nothing I mind being changed?
- Do I accept that the runs cost a little, in API tokens and Actions minutes?
- Do I have admin access, and the `gh` CLI?

If any answer is no, **stop here**. Steps 0 to 9 already prove the design, and you can do the exercise without GitHub.

**If you stop at step 9, what you have and have not proved.**
- Proved: the agent command makes a small, narrow change; the project's own tests pass after it; a failing test gives a non-zero exit that would fail the job; you can explain each line of the workflow.
- Not proved: that the workflow runs on GitHub, that the secret and permissions work, and that a pull request is actually opened with your branch name and title. Treat the outcome as partly met, and say so in your notes. If your tutor is guiding you, they need your explicit yes before step 11.

If all answers are yes, say so in writing ("I approve pushing to <repo name>") and continue.

---

## Step 11 — (Optional, needs approval) Install and push

**Do this**

1. In the throwaway repository, install the Claude GitHub App (https://github.com/apps/claude) from the page. This is the preferred, manual route. Then do item 2 yourself. Note that the app is granted more permissions than this job uses (see the GitHub App permissions section of the official GitHub Actions page).

   The quick route, `/install-github-app` inside Claude Code, does more than install. It saves a repository secret, pushes a branch with workflow files (`claude.yml` and optionally a review workflow, which add an `@claude` responder this lab does not need) and opens a pull request page. That is a push and a secret write, so it is covered by your step 10 approval. If you use it, deselect the extra workflow files, and skip item 2 because the secret is already stored.
2. Add a repository secret named `ANTHROPIC_API_KEY`. Use the GitHub settings page or `gh secret set ANTHROPIC_API_KEY`, which asks you for the value. Do not put the value on the command line or in a file.
3. Under Settings > Actions > General > Workflow permissions, allow Actions to create pull requests.
4. Copy `src/`, `tests/`, `.gitignore` and `.github/workflows/docs-refresh.yml` into the repository, with the docstrings still stale. Use the original `src/calc.py` from step 1, not your edited one, so the job has something to change. Commit to the default branch and push.

**You should see:** the workflow listed under the Actions tab. The "Run workflow" button appears only because the file is now on the default branch.

**Why:** both the button and the schedule need the file on the default branch. If you do not see them, that is mistake 6.

---

## Step 12 — (Optional) Run it on demand and answer the open question

**Do this**

```bash
gh workflow run docs-refresh.yml
gh run watch
```

When it finishes, open the run log and look at the repository's branches and pull requests.

**You should see one of two things:**

- **A.** The run is green and there is a pull request from `claude/docs-refresh`, with the title "Docs refresh (automated, needs human review)". The tests passed in the log. This is the design working: Claude's edits stayed in the workspace, and create-pull-request found them.
- **B.** The run is green but there is no pull request, or Claude pushed its own branch with a link in the log. Then the action committed its own work before the pull request step. By default Claude commits to a branch and does not open a pull request. Open the pull request from Claude's branch yourself, and write down what you learned.

**Why:** the lesson could not confirm which of A or B happens in automation mode with only file tools. You have now measured it. Record which one you saw, for your notes.

**If it fails.** Look at which step failed before you blame the agent. If the failing step is "Prove it with the project's own tests" and the log says `python: command not found`, or `pip install` is refused, the cause is the runner's Python setup, not the agent or the design. That setup is not verified in this topic's sources. Fix the environment (check the current GitHub Actions docs) and run again. If the Claude step fails, read its log for an authentication, permission or flag error (for example `--max-budget-usd` not accepted in `claude_args`), and write down what you saw.

Also check: does the pull request show any checks? Probably none. A pull request made with the default `GITHUB_TOKEN` does not trigger `on: push` or `on: pull_request` workflows. This is why the tests run inside the job.

---

## Step 13 — (Optional) Run it twice, and review as a person

**Do this**

1. Without merging anything, run `gh workflow run docs-refresh.yml` again.
2. Look at the pull request list.
3. Open the pull request. Read the diff. Is every new docstring true? Merge or close it, as a reviewer would.

**You should see:** the lesson's expectation is one pull request, updated, because of the fixed branch name and the `concurrency` group. If you see two, that is mistake 12, and the claim was wrong for your setup. Write down what happened. If the second run found nothing to change, no new pull request is a normal result.

**Why:** the lesson marked this behaviour as unconfirmed. Your observation is the evidence. Branch protection with a required reviewer is the setting that makes "a person is the last gate" real. Turn it on for the default branch in this repository if you plan to keep it.

---

## Step 14 — Clean up

**Do this.** Close or delete any pull request and the `claude/docs-refresh` branch. Delete the workflow file from the default branch, or disable the workflow, so the Monday schedule does not keep spending money. Delete the `ANTHROPIC_API_KEY` secret, and rotate the key in the Console if you want to be sure.

**You should see:** no workflow listed as active, and no open pull requests from the job.

**Why:** a forgotten schedule is a cost nobody watches (mistake 11).

---

## Step 15 — Diff cap in shell, and what it misses (added 2026-11, deepening)

These steps stand alone. You can do them any time after step 0, with or without steps 1 to 14. All are local and free.

**Do this**

```bash
cd ~/scratch/13.5-lab/work
mkdir capdemo && cd capdemo
git init -q
printf 'one\ntwo\nthree\n' > a.txt
head -c 16 /dev/zero > b.bin
git add -A
git -c user.name=lab -c user.email=lab@example.invalid commit -q -m base
printf 'one\nTWO\nthree\nfour\n' > a.txt
head -c 32 /dev/zero > b.bin
git diff --numstat
```

**You should see** two lines, with tab characters between the columns:

```text
2	1	a.txt
-	-	b.bin
```

**Why:** `--numstat` gives added then deleted lines per file. `a.txt` gained two lines (`TWO`, `four`) and lost one (`two`). For a binary file it prints `-` twice. ([git-diff](https://git-scm.com/docs/git-diff))

**Do this.** Now the cap from lesson section 5.4, in a small script so that `exit` does not close your terminal.

```bash
cat > cap.sh <<'EOF'
LINES=$(git diff --numstat | awk '{a+=$1; d+=$2} END {print a+d+0}')
echo "changed lines: $LINES"
[ "$LINES" -le "$1" ] || { echo "diff too big"; exit 1; }
echo "within cap"
EOF
bash cap.sh 2; echo "exit code: $?"
bash cap.sh 5; echo "exit code: $?"
```

**You should see:**

```text
changed lines: 3
diff too big
exit code: 1
changed lines: 3
within cap
exit code: 0
```

**Why:** `awk` reads the `-` of the binary file as 0, so the 16 extra bytes of `b.bin` cost nothing. The count is 2 plus 1. A cap on lines alone lets a binary change through. Two checks close that. Run each and read the result.

```bash
git diff --numstat | grep -q '^-' && echo "binary change found"
git diff --name-only
echo hi > new.txt
git diff --numstat
git status --porcelain --untracked-files=all
```

**You should see:**

```text
binary change found
a.txt
b.bin
```

then the same two `--numstat` lines as before (the new file is not listed), then

```text
 M a.txt
 M b.bin
?? cap.sh
?? new.txt
```

**Why:** `git diff` ignores untracked files, so a brand-new `new.txt` is invisible to the cap and to a `--name-only` path check. `git status --porcelain --untracked-files=all` lists it, which is why the exercise's gate uses it. Also notice that `cap.sh` itself shows up as `??`: a helper file left in a workspace is a candidate for the pull request (mistake 17).

---

## Step 16 — A codemod stand-in: swap retiring model IDs, preview first (added 2026-11, deepening)

The lesson says to prefer a codemod for any change a pattern describes (section 3.9). The real tools (jscodeshift, ast-grep, LibCST) are optional installs whose install commands are not in this topic's sources. So this step uses a small Python stand-in that behaves the same way: preview by default, write only on request, report what it cannot fix. It is a learning prototype and matches text, not syntax trees.

**Do this**

```bash
cd ~/scratch/13.5-lab/work
mkdir modeldemo && cd modeldemo

cat > app.py <<'EOF'
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-sonnet-4-5-20250929"
FALLBACK = "claude-sonnet-4-5"


def ask(q):
    return client.messages.create(
        model=MODEL,
        max_tokens=200,
        temperature=0.2,
        messages=[{"role": "user", "content": q}],
    )
EOF

cat > codemod_model_id.py <<'EOF'
"""Stand-in codemod (learning prototype): swap retiring Claude model IDs."""
import argparse
import difflib
import re
from pathlib import Path

# The dated ID and the undated ID, and nothing that merely starts the same way.
PATTERN = re.compile(r"(?<![\w-])claude-sonnet-4-5(?:-20250929)?(?![\w-])")
NEW = "claude-sonnet-5-5"
REVIEW = re.compile(r"\b(temperature|top_p|top_k)\b")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--write", action="store_true")
    args = ap.parse_args()
    changed = 0
    for name in args.files:
        path = Path(name)
        old = path.read_text()
        new = PATTERN.sub(NEW, old)
        for n, line in enumerate(new.splitlines(), 1):
            if REVIEW.search(line):
                print(f"REVIEW {name}:{n}: {line.strip()}")
        if new == old:
            continue
        changed += 1
        print("\n".join(difflib.unified_diff(
            old.splitlines(), new.splitlines(),
            f"a/{name}", f"b/{name}", lineterm="")))
        if args.write:
            path.write_text(new)
    print(f"{'write' if args.write else 'dry run'}: {changed} file(s) changed")


main()
EOF

python3 codemod_model_id.py app.py
```

**You should see:**

```text
REVIEW app.py:12: temperature=0.2,
--- a/app.py
+++ b/app.py
@@ -1,8 +1,8 @@
 import anthropic
 
 client = anthropic.Anthropic()
-MODEL = "claude-sonnet-4-5-20250929"
-FALLBACK = "claude-sonnet-4-5"
+MODEL = "claude-sonnet-5-5"
+FALLBACK = "claude-sonnet-5-5"
 
 
 def ask(q):
dry run: 1 file(s) changed
```

**Why:** the model IDs and replacement come from the deprecations page: `claude-sonnet-4-5-20250929` retired on November 30, 2026 (per the page read 2026-11-27; recheck the status, and expect a 404 from a retired model). The recommended replacement is `claude-sonnet-5-5`, and the page says the retirement includes the undated `claude-sonnet-4-5`. ([deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations)) Without `--write` nothing is changed: this is the "read the diff before the job writes anything" rule. The `REVIEW` line is the residue: `temperature` is "Removed in API version `2026-10-21`" and returns a 400 error, so the swap alone is not a finished migration. The codemod does not touch it. That line is for the agent or a person.

**Do this.** Apply it, then run it again.

```bash
python3 codemod_model_id.py app.py --write
python3 codemod_model_id.py app.py --write
grep -n "claude-sonnet-4-5" app.py || echo "no old IDs left"
```

**You should see:** the first run prints the same `REVIEW` line and diff, then `write: 1 file(s) changed`. The second run prints only the `REVIEW` line and `write: 0 file(s) changed`. The `grep` prints `no old IDs left`.

**Why:** the second run changed nothing. That is idempotency (lesson section 3.12): a job that runs again on finished work does no harm and proposes nothing. A job built on a codemod gets this for free. An agent edit does not promise it.

**Try it.** Add a line `OTHER = "claude-sonnet-4-5-20251001"` to `app.py` (a made-up ID for this demo, not a real one) and run the dry run again. It should not be rewritten, because the pattern refuses anything that continues past the two exact IDs. Now think about what a looser pattern, such as plain `claude-sonnet-4-5`, would have done to it. That is the "pattern too loose" failure of section 3.9.

**Optional, if you have installed ast-grep** (install commands are not in this topic's sources; check its page). Run the lesson's section 5.6 preview: `ast-grep run --pattern '"claude-sonnet-4-5-20250929"' --rewrite '"claude-sonnet-5-5"' --lang python`. Whether ast-grep matches a string literal pattern written this way is unchecked in the lesson. Write down what it printed.

---

## Step 17 — Prove "unchanged" with a recorded output and `git diff --exit-code` (added 2026-11, deepening)

This is gate 3 of lesson section 3.10: a characterization (golden master) test.

**Do this**

```bash
cd ~/scratch/13.5-lab/work
mkdir golden-demo && cd golden-demo
git init -q
printf '__pycache__/\n' > .gitignore
mkdir golden

cat > pricing.py <<'EOF'
def price(qty):
    if qty >= 10:
        return round(qty * 9.5, 2)
    return round(qty * 10.0, 2)
EOF

cat > record_outputs.py <<'EOF'
from pricing import price

for q in [1, 5, 10, 20]:
    print(q, price(q))
EOF

python3 record_outputs.py > golden/outputs.txt
cat golden/outputs.txt
git add -A
git -c user.name=lab -c user.email=lab@example.invalid commit -q -m "record outputs before refactor"
```

**You should see:**

```text
1 10.0
5 50.0
10 95.0
20 190.0
```

**Why:** you recorded what the code does now, in its own commit, before any change. The recording is a change detector, not a correctness proof. ([characterization-test](https://en.wikipedia.org/wiki/Characterization_test))

**Do this.** A correct refactor: same behaviour, new shape.

```bash
cat > pricing.py <<'EOF'
def price(qty):
    rate = 9.5 if qty >= 10 else 10.0
    return round(qty * rate, 2)
EOF
python3 record_outputs.py > golden/outputs.txt
git diff --exit-code -- golden/outputs.txt
echo "outputs unchanged? exit code: $?"
```

**You should see:** no diff, then `outputs unchanged? exit code: 0`.

**Do this.** A refactor with a slip: `>` where `>=` was.

```bash
cat > pricing.py <<'EOF'
def price(qty):
    rate = 9.5 if qty > 10 else 10.0
    return round(qty * rate, 2)
EOF
python3 record_outputs.py > golden/outputs.txt
git diff --exit-code -- golden/outputs.txt
echo "outputs unchanged? exit code: $?"
```

**You should see:** a diff, then `outputs unchanged? exit code: 1`. The diff body is:

```text
 1 10.0
 5 50.0
-10 95.0
+10 100.0
 20 190.0
```

(Above it you will see `diff --git`, `index` and `---`/`+++` header lines. The hashes on the `index` line differ on your machine.)

**Why:** `git diff --exit-code` exits 1 when there are differences and 0 when there are none. ([git-diff](https://git-scm.com/docs/git-diff)) In a workflow that exit 1 fails the step, and the pull request step never runs. The slip was caught only because 10, the boundary, is in the input list.

**Do this.** See the limit. Go back to the committed code, record again with a narrower input list that leaves out `10`, and commit that recording. Then put the slip back and compare.

```bash
git checkout -- pricing.py golden/outputs.txt
sed -i.bak 's/\[1, 5, 10, 20\]/[1, 5, 20]/' record_outputs.py
python3 record_outputs.py > golden/outputs.txt
git add record_outputs.py golden/outputs.txt
git -c user.name=lab -c user.email=lab@example.invalid commit -q -m "narrow the input list"

cat > pricing.py <<'EOF'
def price(qty):
    rate = 9.5 if qty > 10 else 10.0
    return round(qty * rate, 2)
EOF
python3 record_outputs.py > golden/outputs.txt
git diff --exit-code -- golden/outputs.txt
echo "outputs unchanged? exit code: $?"
```

**You should see:** no diff and `outputs unchanged? exit code: 0`, even though `pricing.py` has the `>` slip again.

**Why:** "unchanged on these inputs" is all the recording can prove. With the boundary input gone, the bug passes. Choose inputs that include the edges. This is the lesson's "what this proof cannot show".

---

## Step 18 — (Optional) Changed-line coverage with diff-cover (added 2026-11, deepening)

This step needs `pip install` from the package index. The install command and the git history that `diff-cover` needs were not in this topic's sources (lesson section 3.10), so check its page first: https://github.com/Bachmann1234/diff_cover. Skip it if you prefer. It is free.

**Do this.** In a fresh repository, so nothing from the earlier steps is disturbed. Use a virtual environment of your own for the install.

```bash
cd ~/scratch/13.5-lab/work
mkdir cov-demo && cd cov-demo
git init -q -b main
python3 -m venv .venv
source .venv/bin/activate
pip install pytest pytest-cov diff-cover
printf '.venv/\n__pycache__/\n.pytest_cache/\n.coverage\ncoverage.xml\n' > .gitignore

cat > mathx.py <<'EOF'
def double(x):
    return x * 2
EOF
cat > test_mathx.py <<'EOF'
from mathx import double


def test_double():
    assert double(2) == 4
EOF
git add -A
git -c user.name=lab -c user.email=lab@example.invalid commit -q -m base

git switch -c change
cat >> mathx.py <<'EOF'


def clamp(x, low, high):
    if x < low:
        return low
    if x > high:
        return high
    return x
EOF
python -m pytest -q --cov --cov-report=xml
diff-cover coverage.xml --compare-branch=main --fail-under=80
echo "diff-cover exit code: $?"
```

**You should see:** the tests pass (the new function has no test), then a diff-cover report that lists `mathx.py`, with the uncovered `clamp` lines as missing and a coverage percentage below 100, then `diff-cover exit code:` with a non-zero number. The exact report layout and the numbers depend on the tool's version, so they are not shown here.

**Why:** the new lines run in no test. The project's own tests still pass (gate 1), but changed-line coverage (gate 2) fails because the 80 threshold is not met. `--compare-branch` names the base to compare with. The docs show `origin/release`, and here a local branch plays that part: whether a local branch name is accepted is not shown in the sources, so write down what you saw. If you see an error about the branch, that is the history question from the lesson. ([diff-cover](https://github.com/Bachmann1234/diff_cover))

Then `deactivate`. The `.gitignore` lists `coverage.xml` and `.coverage`, so these files cannot slip into a change (compare mistake 17).

---

## Step 19 — Check the three-job layout with a text scanner (added 2026-11, deepening)

Lesson section 4 splits the job so that the job that can push never holds the model key. Here you write the workflow and a small checker. It is a text scan, not a YAML parser (the standard library has none), so it checks only the shape of this file.

**Do this.** In the `sample` repository (the step 9 file is still there, uncommitted).

```bash
cd ~/scratch/13.5-lab/work/sample
cat > .github/workflows/docs-refresh-split.yml <<'EOF'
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
      - name: No-change guard, cap the diff, then save it as a patch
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
      - if: steps.cap.outputs.changed == 'true'
        uses: actions/upload-artifact@v4
        with:
          name: change
          path: ${{ runner.temp }}/change.patch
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
EOF
```

Do not commit or push this file. The lesson marks several lines in it as unchecked (artifact input names, `git apply`, `diff-cover` history). You are only reading it here.

**The no-change guard.** When the agent changes nothing, `git diff > change.patch` writes an empty file, and current git is believed to fail `git apply` on an empty patch with "No valid patches in input" unless `--allow-empty` is given (not in this topic's sources, so unverified until run). That would turn a quiet run red. So the `cap` step sets a job output `changed=true/false` from `git status --porcelain --untracked-files=all`, and `verify` and `open-pr` carry `if: needs.agent.outputs.changed == 'true'`. Passing `$GITHUB_OUTPUT` and job `outputs:` follow GitHub's workflow syntax; their exact behaviour here was not run. Consequence, stated plainly: on a no-change run `open-pr` is skipped, so `create-pull-request` never runs and `delete-branch: true` cannot clean up a leftover branch. Cleanup of a stale branch in this design needs a run that reaches the PR step, or a person. The reverse (a skipped `verify` makes `open-pr` skip too) is why `open-pr` repeats the same `if`.

Now the checker.

```bash
cat > wf_check.py <<'EOF'
"""Workflow shape checker (learning prototype). A text scan, not a YAML parser."""
import re
import sys


def scan(path):
    jobs, name, in_jobs, in_perm = {}, None, False, False
    for line in open(path).read().splitlines():
        if line.startswith("jobs:"):
            in_jobs = True
            continue
        if not in_jobs:
            continue
        m = re.match(r"^  ([\w-]+):\s*$", line)
        if m:
            name = m.group(1)
            jobs[name] = {"perms": [], "key": False}
            in_perm = False
            continue
        if name is None:
            continue
        if "secrets.ANTHROPIC_API_KEY" in line:
            jobs[name]["key"] = True
        if re.match(r"^    permissions:\s*$", line):
            in_perm = True
            continue
        if in_perm:
            p = re.match(r"^      ([\w-]+): (\w+)\s*$", line)
            if p:
                jobs[name]["perms"].append((p.group(1), p.group(2)))
                continue
            in_perm = False
    return jobs


def writes(job):
    return [k for k, v in job["perms"] if v == "write" and k != "id-token"]


def main(path):
    jobs = scan(path)
    bad = 0
    for name, j in jobs.items():
        perms = ", ".join(f"{k}: {v}" for k, v in j["perms"]) or "(none listed)"
        print(f"{name:<8} permissions: {perms} | model key: {'yes' if j['key'] else 'no'}")
    for name, j in jobs.items():
        if writes(j) and j["key"]:
            print(f"FAIL  {name} holds write permission ({', '.join(writes(j))}) and the model key")
            bad += 1
    if not any(writes(j) for j in jobs.values()):
        print("FAIL  no job can open a pull request")
        bad += 1
    if not bad:
        print("PASS  no job holds both a write permission and the model key")
    return 1 if bad else 0


sys.exit(main(sys.argv[1]))
EOF

python3 wf_check.py .github/workflows/docs-refresh-split.yml; echo "exit code: $?"
python3 wf_check.py .github/workflows/docs-refresh.yml; echo "exit code: $?"
```

**You should see:**

```text
agent    permissions: contents: read, id-token: write | model key: yes
verify   permissions: contents: read | model key: no
open-pr  permissions: contents: write, pull-requests: write | model key: no
PASS  no job holds both a write permission and the model key
exit code: 0
refresh  permissions: contents: write, pull-requests: write, id-token: write | model key: yes
FAIL  refresh holds write permission (contents, pull-requests) and the model key
exit code: 1
```

**Why:** the single job of step 9 holds the model key and the write permissions together, so code the agent chose to run would run beside both. In the split file no job holds both: the agent job holds the key but has no shell or git tool (`Read,Edit` only), the job that pushes has no key and applies a patch that already passed the tests. Do not read the `contents: read` line as what stops the agent pushing: the Claude GitHub App, which the action uses through `id-token: write`, probably has Contents and Pull requests read/write (resources.md fact 9b), so the workflow token being read-only does not remove that. That was not confirmed. The layout is derived from the per-job `permissions` and `needs` rules in the workflow syntax doc. Nothing in the sources calls it the recommended layout. ([workflow-syntax](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions))

**Limits of the checker. Find them.** Change `contents: read` in the `verify` job to `contents: write` and add nothing else: the checker still prints `PASS`. Why is that a gap in the checker and not in the idea? Then remove the job-level `permissions:` block of `open-pr`: what does the checker print, and what token rights does the job really have? (Answer in step 20.)

---

## Step 20 — Write down what each failure looks like (added 2026-11, deepening)

No commands. Answer in writing, then compare.

1. In step 19, after you changed `verify` to `contents: write`, the checker printed `PASS`. Why? What rule would you add so that it fails?
2. With `open-pr` having no `permissions:` block, the checker lists `(none listed)`. What does the job actually get?
3. A rerun of the pull request step finds the same diff as the open pull request. What happens? A rerun finds no diff at all. What happens? Name the output that tells you which. (In the step 19 split layout, where does a no-change run stop, and does `delete-branch` get its chance?)
4. What does `branch-suffix: timestamp` do to your answer to 3?
5. Which of the three proofs (tests, changed-line coverage, recorded outputs) catches each: a deleted function that a test calls; a new function with no test; a `>` that should be `>=` at a boundary that is in the recording; the same slip with the boundary missing from the recording?

**Answers.**

1. The checker only flags a job that holds the model key together with a write permission. `verify` has no key, so it passes, even though a write token in a job that runs the tests is more power than needed. Add a rule that only the job named in `open-pr` may hold any write permission.
2. It gets the workflow-level `permissions:` block, which is `contents: read` in this file. Then `create-pull-request` could not push or open a pull request. A scanner that reads only job-level blocks cannot see that. (The workflow-syntax doc says permissions are set first at workflow level and then adjusted at job level.)
3. Same diff as an open PR: the PR is updated if necessary, and if it needs no change the action does nothing. No diff at all: no PR is created and the action exits silently. The output `pull-request-operation` is one of `created`, `updated`, `closed` or `none`. ([create-pr](https://github.com/peter-evans/create-pull-request)) In the step 19 split layout, a no-change run stops at the guard (`changed=false`): `verify` and `open-pr` are skipped, so `create-pull-request` never runs and `delete-branch` gets no chance. Unverified until run.
4. Every run gets a new branch and so a new PR. The "update" in answer 3 never happens: that is mistake 16.
5. The test command catches the deleted function (the failing test). Changed-line coverage catches the untested new function. The recording catches the boundary slip when 10 is in it. Nothing in the three catches the slip when the boundary is not in the recording, and only a person reading the diff can.

---

## Step 21 — (Optional, needs the step 10 approval) Read `pull-request-operation` on a rerun (added 2026-11, deepening)

Do this only if you did steps 11 to 13. In the throwaway repository, edit the pull request step of `docs-refresh.yml` to carry an `id`, add `delete-branch: true` and `draft: true`, and add a step after it that prints the output.

```yaml
      - name: Open a pull request for a person to review
        id: cpr
        uses: peter-evans/create-pull-request@v8
        with:
          branch: claude/docs-refresh
          delete-branch: true
          draft: true
          commit-message: "docs: refresh docstrings in src/calc.py"
          title: "Docs refresh (automated, needs human review)"
          body: "Made by a scheduled Claude Code job. Tests passed in the job run. Review before merging."
      - name: What did the PR step do?
        run: echo "operation=${{ steps.cpr.outputs.pull-request-operation }}"
```

Push the change (you approved this repository at step 10), then run the workflow three times with a wait in between: once; again with the first pull request still open and nothing merged; again after you merge the first pull request.

**You should see, if the lesson's expectations hold:** the first run prints `operation=created` and a draft pull request. The second prints `updated` or `none`, and there is still one pull request. After the merge the stale docstrings are fixed on the default branch, so the model has little or nothing to change, the job finds no diff, the output is `none`, and `delete-branch: true` removes the leftover branch (the lesson says this happens on the next run with no diff). Write down what you actually saw. These behaviours are documented but were not run by the content team, and the second run depends on whether the model's wording differs between runs.

**Why:** this is the idempotency checklist of lesson section 3.12, observed. Clean up as in step 14.

---

## What you should now be able to say

- Which four parts the job has, and which one is the proof.
- Why the agent got only `Read` and `Edit`.
- What the tests cannot prove for a documentation job.
- Why the pull request step is separate, and why a person merges.
- (Added 2026-11, deepening.) Why a diff cap on `--numstat` misses binary and untracked files, and what covers them.
- Why a codemod previews by default, why it is idempotent, and which lines of a model-ID migration it cannot fix (removed parameters).
- What `git diff --exit-code` on a recorded output proves, and why the choice of inputs limits it.
- Why no job should hold both the model key and a write permission, and what a rerun does when there is no diff.
