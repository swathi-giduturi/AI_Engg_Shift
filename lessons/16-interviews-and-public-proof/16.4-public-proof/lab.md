Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 16.4 Guided lab — take a small synthetic project to the edge of "public", and stop

**What you build:** a tiny made-up project, a README and licence for it, a secret scan that you break on purpose, a fresh-history repository, and a reviewer test. You also draft a 10-minute talk outline. You never make anything public in this lab.

**Time:** about 60 to 90 minutes for Steps 0 to 13. Steps 14 to 20 (added 2026-11, deepening) add about 60 to 90 minutes.

**Code quality:** learning prototype.

**Cost:** nothing. This lab makes no model call, including Steps 14 to 20. The "real client" in Step 16 is a stand-in class. A free GitHub account is only needed for the optional Step 11, which creates a private repository. Step 15 is optional and needs uv and, for the dependency part, a network connection to fetch one package.

**Rule for the whole lab:** every value that looks like a key is invented. Never type a real API key, token or password into any file in this lab.

---

## Step 0 — Setup

**Do this**

1. Check git.

   ```bash
   git --version
   python3 --version
   ```

2. Install gitleaks. On macOS:

   ```bash
   brew install gitleaks
   gitleaks version
   ```

   Or use Docker: `docker pull ghcr.io/gitleaks/gitleaks:latest`. The Docker route needs different command forms that this lab does not cover, so prefer the `brew` route. (Install options are from the gitleaks page; if neither works, follow the install section of that page.)

3. Optional, for Step 9: install `pre-commit` from https://pre-commit.com/#install. The content team did not open that page, so follow it as written.

4. Optional, for Step 11: install the GitHub CLI `gh` and sign in. The content team did not open the install page. You can skip Step 11 and use the browser instead.

5. Make a folder for the lab, away from any real project.

   ```bash
   mkdir -p ~/lab-16-4 && cd ~/lab-16-4
   ```

**Environment variables:** none are needed. You do not need `ANTHROPIC_API_KEY` here. Your README will say that a reviewer may need one for a real run.

**You should see:** a git version, a Python 3 version, and a gitleaks version number.

**Why:** gitleaks runs on your machine, before anything leaves it. That is the safeguard you control.

---

## Step 1 — Write the audience analysis first

**Do this.** Create `audience.txt` in `~/lab-16-4` (this file stays in the lab root and is never part of the project). Write four lines:

1. Who will read this (role).
2. How much they already know about the project (close or far).
3. Two tasks they must be able to do (for example "run the tests", "tell what the project found").
4. One thing you know that they do not.

**You should see:** a file with four short lines.

**Why:** the lesson says to start from the reader. Line 4 is the curse of knowledge written down. It tells you what the README must supply.

---

## Step 2 — Create a small synthetic project

**Do this.** Make the project folder and three files.

```bash
mkdir demo-greeter && cd demo-greeter
```

`greeter.py`:

```python
def greet(name):
    return "Hello, " + name
```

`test_greeter.py`:

```python
from greeter import greet

assert greet("Ada") == "Hello, Ada"
print("1 passed")
```

`.env.example` (names only, no values):

```
ANTHROPIC_API_KEY=
```

`.gitignore`:

```
.env
__pycache__/
```

Run the test.

```bash
python3 test_greeter.py
```

**You should see:** `1 passed`.

**Why:** the project is real enough to run and has no real data. `.env.example` lists the variable name with no value, and `.gitignore` keeps a real `.env` out of git.

---

## Step 3 — Write the README and a licence note

**Do this.** Create `README.md` using the lesson's skeleton, filled in with real values for this project. It must have these headings: what it does, get started, help, maintainer, licence. Under "Get started" write numbered steps, name the environment variable, and paste the real output `1 passed` as the expected output. Use only relative links (they start with `./`).

For the licence, do one of these. For this first pass choose the second. The licence choice itself comes back in Step 14 (lesson 3.10):

- Add a real licence file from a source you trust, or
- Write in the README: `No licence is offered. All rights reserved.`

Then check there are no placeholders left.

```bash
grep -n "<" README.md
```

**You should see:** no output from `grep`. Any line it prints is a placeholder or tag you must fix.

**Why:** the README is the product for a reviewer. Without a licence, others cannot copy or build on the code, so say which case you are in. Placeholders such as `<your install command>` are a sign the README was never tested.

---

## Step 4 — Start a history and commit by file name

**Do this.**

```bash
git init
git add README.md greeter.py test_greeter.py .env.example .gitignore
git status
git commit -m "First version"
```

**You should see:** `git status` lists exactly those five files as staged. After the commit, `git log --oneline` shows one commit.

**Why:** you added files by name, not with `git add .`. GitHub's prevention list says to avoid `git add .` and `git commit -a` because they sweep in files you did not mean to share.

---

## Step 5 — Scan, and read the exit code

**Do this.**

```bash
gitleaks git -v
echo "gitleaks exit code: $?"
```

**You should see:** a scan summary and `gitleaks exit code: 0`.

**Why:** `0` means no leaks. `1` would mean leaks or an error, so with anything other than `0` you read the output and do not guess. `126` means an unknown flag. Use `gitleaks git`, not `gitleaks detect`, which was deprecated in v8.19.0.

---

## Step 6 — Plant a fake secret and see that deleting it is not enough

**Do this.** Add a file with an invented key. The value is made up and grants access to nothing.

```bash
echo 'ANTHROPIC_API_KEY = "sk-ant-FAKE-0000-this-is-not-a-real-key"' > settings.py
git add settings.py
git commit -m "Add settings"
gitleaks git -v
echo "gitleaks exit code: $?"
```

**You should see:** two possible outcomes. Write down which one you got.

- gitleaks reports a finding and the exit code is `1`. (Likely, but the content team could not confirm that this made-up value matches a rule.)
- gitleaks reports nothing and the exit code is `0`. That is also a lesson: scanners match known patterns and an invented value may not match one. Continue anyway.

Now remove the file and commit the removal.

```bash
git rm settings.py
git commit -m "Remove settings"
git log -p --all | grep "FAKE-0000"
gitleaks git -v
echo "gitleaks exit code: $?"
```

**You should see:** the `grep` still prints the fake key from the old commit. If gitleaks flagged it before, it flags it again now.

**Why:** the file is gone from the latest commit but the earlier commit still holds it. Publishing the repository would publish that commit. For a real key, you would rotate it first, because rotation is the only step that works on copies you cannot reach.

---

## Step 7 — Start clean with a fresh repository

**Do this.** Copy the current files, without the old history, into a new folder and begin a new history.

```bash
cd ..
mkdir demo-greeter-fresh
cp demo-greeter/README.md demo-greeter/greeter.py demo-greeter/test_greeter.py demo-greeter/.env.example demo-greeter/.gitignore demo-greeter-fresh/
cd demo-greeter-fresh
git init
git add README.md greeter.py test_greeter.py .env.example .gitignore
git commit -m "First public-ready version"
gitleaks git -v
echo "gitleaks exit code: $?"
git log -p --all | grep "FAKE-0000"
```

**You should see:** exit code `0`, and the final `grep` prints nothing.

**Why:** a new `git init` leaves the old commits behind. This is the content team's advised pattern. The trade-off is that you lose your commit story.

---

## Step 8 — Save a report, outside the project

**Do this.**

```bash
gitleaks git --report-path ../gitleaks-report.json
ls ..
git status
```

**You should see:** `gitleaks-report.json` listed in the parent folder, and `git status` saying the working tree is clean.

**Why:** a report can quote the secrets it found. Keeping it outside the project means it can never be committed by accident.

---

## Step 9 — Optional: a pre-commit hook

Skip this step if you did not install `pre-commit`.

**Do this.** In `demo-greeter-fresh`, create `.pre-commit-config.yaml`:

```yaml
repos:
  - repo: https://github.com/gitleaks/gitleaks
    rev: v8.24.2
    hooks:
      - id: gitleaks
```

Then:

```bash
pre-commit install
echo 'TOKEN = "sk-ant-FAKE-1111-not-real"' > extra.py
git add extra.py
git commit -m "Try to commit a fake secret"
```

**You should see:** if gitleaks matches the value, the commit is stopped and the hook reports a finding. If it does not match, the commit goes through, which shows the limit of pattern scanners. Either way, undo it. Run `git log --oneline` first to see which case you are in.

- If the hook stopped the commit (the log shows no "Try to commit" line):

  ```bash
  git restore --staged extra.py
  rm extra.py
  ```

- If the commit went through (the log shows it as the newest line), this lab repository has only practice content, so you may drop that one commit:

  ```bash
  git reset --hard HEAD~1
  ```

Then run `git status`.

**You should see:** a clean tree, and `extra.py` gone.

**Why:** the hook runs the check on every commit, so the mistake is caught before it is in history. Skipping it once uses `SKIP=gitleaks git commit -m "..."`. Treat a skip like a bypass and have a reason you could say aloud. The `rev` is the one the page showed on 2026-11-25. Run `pre-commit autoupdate` to move to the latest.

---

## Step 10 — Run the pre-publish checklist by hand

**Do this.** In `demo-greeter-fresh`, copy this table into a file `../checklist.txt` (outside the project) and write a result next to each line.

1. gitleaks exit code is `0`.
2. No `.env` tracked, and `.env` is in `.gitignore`. Check with `git ls-files` and `cat .gitignore`.
3. Manual search for hostnames, employer or client names, real ticket numbers, personal data.
4. All test data is invented.
5. Any key that ever touched the old repository has been rotated (for this lab: no real key ever did).
6. `.env.example` holds names only.
7. A licence file exists, or the README says no licence is offered.
8. Pipeline logs are safe to show (this lab has none).
9. No employer confidential material, no personal details.

**You should see:** `git ls-files` listing only the five or six files you chose, with no `.env`.

**Why:** scanners find patterns, not meaning. Lines 3, 4 and 9 are the ones a scanner cannot do for you.

---

## Step 11 — Reviewer test, locally (and optionally on a private repository)

**Do this, local route (required).**

```bash
cd ..
git clone demo-greeter-fresh reviewer-test
cd reviewer-test
```

Now open `README.md` only. Do not use your memory. Follow each step literally and time yourself. Write down every place you hesitated.

**You should see:** the expected output from your README, `1 passed`, in well under 10 minutes. Every hesitation is a place where the README is missing something you know. That is the curse of knowledge. Fix the README in `demo-greeter-fresh`, commit it, and test again.

**Do this, optional private route.** Only if you have `gh` and a free GitHub account. This creates a PRIVATE repository containing only invented content. Run it inside `demo-greeter-fresh`.

```bash
gh repo create my-demo-greeter --private --source=. --remote=upstream --push
```

(The `--push` flag is documented but this exact combination was not run by the content team.) Look at the repository in your browser and check that it shows as Private.

**You should see:** the repository in your GitHub account marked Private, with your files and README on the front page.

**Why:** private first gives you a place to run the reviewer test before anyone can see the work. The command has no `--public` on purpose.

---

## Step 12 — Stop at the gate

**Do this.** Do not change visibility, even for this practice repository. Instead, read the steps the docs give: Settings, "Danger Zone", "Change visibility", choose public, confirm the repository, acknowledge the listed effects, click "Make this repository public". Then write down the six effects of going public and, beside each, what it would mean for your real Project 2.

**You should see:** a list of six items: code visible to everyone, anyone can fork, Actions history and logs visible, stars and watchers erased, changes published as activity, push rulesets disabled.

**Why:** in the real flow, you would look at the checklist results and the file list, then say "approve" in plain words, and only then change visibility yourself. Nothing, and no agent, does this for you.

---

## Step 13 — Draft the 10-minute talk outline

**Do this.** Create `talk.md` outside the project. Write the one idea of your talk in a single sentence at the top. Then fill in this table for the lab project (or sketch it for Project 2).

| Minutes | Part | What I will say or show |
|---|---|---|
| 1 | Problem | |
| 2 | Design | |
| 3 | Demo | |
| 2 | Results and one failure | |
| 1 | Decisions and trade-offs | |
| 1 | Next steps | |

Say it aloud once with a timer.

**You should see:** a sentence you can say in one breath, and a timer reading close to 10 minutes. If you ran over, cut things that do not serve the one idea.

**Why:** a talk that tours every feature is a common mistake. A recorded fallback demo is the cure for live demos failing. The talk shape is the content team's suggestion, not from a source.

---

## Step 14 — Choose and commit a licence (added 2026-11, deepening)

All of Steps 14 to 20 are done in `~/lab-16-4/demo-greeter-fresh`, still private and local. Nothing is published.

**Do this.**

1. Open the three pages (https://choosealicense.com/licenses/mit/, https://choosealicense.com/licenses/apache-2.0/, https://choosealicense.com/licenses/gpl-3.0/). In `../licence-notes.txt` (outside the project) write, for each licence: kind (permissive or copyleft), conditions, and whether a patent grant is listed.
2. Apply the decision rule from lesson 3.10 to the lab project. The default for a portfolio is MIT. Write one sentence saying why, and one sentence saying when you would pick Apache-2.0 instead.
3. Add the MIT text to a root file `LICENSE.txt`. Copy it by hand from the MIT page and put the current year and a name you are happy to show publicly (for this lab, `Example Author` is fine). Do not invent licence wording.
4. Replace the "No licence is offered" line in `README.md` with `Licence: MIT. See [LICENSE.txt](./LICENSE.txt).`
5. Commit by name and recheck.

```bash
git add LICENSE.txt README.md
git commit -m "Add MIT licence"
ls
grep -n "<" README.md
gitleaks git -v
echo "gitleaks exit code: $?"
```

**You should see:** `LICENSE.txt` in the listing, no output from `grep`, and `gitleaks exit code: 0`.

Your notes should say: MIT is permissive, condition "licence and copyright notice", no patent grant listed. Apache-2.0 is permissive, conditions "licence and copyright notice" and "state changes", with an express patent grant from contributors and a rule that patent licences end for a user who sues over the Work. GPL-3.0 is strong copyleft, conditions "disclose source", "licence and copyright notice", "same licence", "state changes", and includes a patent grant.

**Why:** a public repository with no licence gives reviewers no permission to reuse it (Step 3). Choosing on purpose, and naming the choice in the README, is the point. This is not legal advice. Your employer's rules come first.

---

## Step 15 — Optional: lockfile and Python version file (added 2026-11, deepening)

Skip this step if you do not have uv. The install command was not read for this lesson, so follow the uv documentation to install it.

**Do this.** Create `pyproject.toml`. The content is minimal and is ours, not copied from a page.

```toml
[project]
name = "demo-greeter"
version = "0.1.0"
requires-python = ">=3.12"
dependencies = []
```

Then run these.

```bash
uv python pin 3.12
cat .python-version
uv lock
uv sync --locked
echo "uv exit code: $?"
git status
```

**You should see:** `.python-version` containing `3.12`, a new `uv.lock`, exit code `0` from `uv sync --locked`, and `git status` listing `.python-version`, `pyproject.toml` and `uv.lock` as untracked. There should be no `.venv` in the list, because uv excludes it from git automatically. If a `.venv` does appear, add `.venv/` to `.gitignore`, and note that this differed from the docs.

Commit by name.

```bash
git add pyproject.toml uv.lock .python-version
git commit -m "Pin Python and lock dependencies"
```

Now make the lockfile stale on purpose. Change the `dependencies` line in `pyproject.toml` to `dependencies = ["pytest"]`, and do not run `uv lock`. Then run:

```bash
uv sync --locked
echo "uv exit code: $?"
git status --short
```

**You should see:** an error, and a non-zero exit code. The lockfile is not changed: `git status --short` shows ` M pyproject.toml` and does not show `uv.lock`. Do not rely on the error text. The docs page did not state it.

Now fix it the right way and check.

```bash
uv lock
uv sync --locked
echo "uv exit code: $?"
git status --short
```

**You should see:** exit code `0`, and `uv.lock` now shown as modified. This step needs a network connection to resolve `pytest`. Commit with `git add pyproject.toml uv.lock` and `git commit -m "Add pytest"`.

**Why:** `--locked` turns a stale lockfile into an error instead of a silent change. That is why CI and the reviewer test use it. The lockfile went stale because the project metadata changed (a new dependency), not because a package released a new version. `--frozen` would have skipped the check.

---

## Step 16 — A mock client, a call cap and a cost estimate (added 2026-11, deepening)

This is the lesson's Part 5 design (our own practice, not from an official source), made runnable without pytest. No model call is made. `FakeReal` is a stand-in.

**Do this.** Create `client.py`.

```python
import os

MAX_LIVE_CALLS = 5


class MockClient:
    """Fixed answer. No key, no spend."""
    def review(self, diff):
        return "MOCK: 1 finding"


class CappedClient:
    """Wraps a real client and refuses call number max_calls + 1."""
    def __init__(self, real, max_calls=MAX_LIVE_CALLS):
        self.real, self.max_calls, self.calls = real, max_calls, 0

    def review(self, diff):
        if self.calls >= self.max_calls:
            raise RuntimeError(f"call cap {self.max_calls} reached")
        self.calls += 1
        return self.real.review(diff)


def get_client(live, real=None):
    if not live or os.environ.get("USE_MOCK") == "1":
        return MockClient()
    if real is None:
        raise ValueError("live mode needs a real client")
    return CappedClient(real)


def worst_case_cost(max_calls, max_tokens_per_call, usd_per_million_tokens):
    return max_calls * max_tokens_per_call * usd_per_million_tokens / 1_000_000
```

Create `check_client.py`.

```python
import os
from client import MockClient, CappedClient, get_client, worst_case_cost

os.environ.pop("USE_MOCK", None)
assert get_client(live=False).review("x").startswith("MOCK")
print("default is mock: ok")

c = CappedClient(MockClient(), max_calls=2)
c.review("x")
c.review("x")
try:
    c.review("x")
    print("cap did not stop the third call: BUG")
except RuntimeError as e:
    print("third call refused:", e)


class FakeReal:
    def review(self, diff):
        return "REAL-STAND-IN"


os.environ["USE_MOCK"] = "1"
assert isinstance(get_client(live=True, real=FakeReal()), MockClient)
print("USE_MOCK=1 forces mock: ok")

del os.environ["USE_MOCK"]
live = get_client(live=True, real=FakeReal())
assert isinstance(live, CappedClient)
print("live without USE_MOCK is capped:", live.max_calls)

print("worst case USD:", worst_case_cost(5, 1000, 10.0))
```

Run it: `python3 check_client.py`

**You should see:**

```
default is mock: ok
third call refused: call cap 2 reached
USE_MOCK=1 forces mock: ok
live without USE_MOCK is capped: 5
worst case USD: 0.05
```

The price `10.0` is an invented number for practice. Look up the current price of the model you use before you trust an estimate.

Commit by name: `git add client.py check_client.py` and `git commit -m "Mock client and call cap"`.

**Why:** the default path spends nothing, so a reviewer who types nothing special is safe. `USE_MOCK=1` is what CI sets. The cap is a hard limit in code. It is a different control from a Console spend limit, and you keep both. Nothing in the Anthropic docs read protects a third party's key, so the controls are yours and the reviewer's.

---

## Step 17 — Read three workflows as a stranger's pull request would meet them (added 2026-11, deepening)

**Do this.** Do not run anything. Read workflow B and write down every fault before you read the answer below it. Workflow A is the lesson's public CI.

Workflow A:

```yaml
name: ci
on:
  push:
  pull_request:
permissions:
  contents: read
jobs:
  test:
    runs-on: ubuntu-latest
    env:
      USE_MOCK: "1"
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      # your uv install step goes here
      - run: uv sync --locked
      - run: uv run pytest -m "not live"
```

Workflow B:

```yaml
name: ci
on:
  pull_request_target:
jobs:
  test:
    runs-on: ubuntu-latest
    env:
      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
    steps:
      - uses: actions/checkout@v6
        with:
          ref: ${{ github.event.pull_request.head.sha }}
      - run: uv sync --frozen
      - run: echo "Title is ${{ github.event.pull_request.title }}"
      - run: uv run pytest
```

**You should see (your list should match):** B has six faults.

1. `pull_request_target` is used. It runs in the base repository's context and may have write access and secrets. Use `pull_request`.
2. It checks out the pull request's code (`ref: ...head.sha`) under that trigger. The security page says these workflows "must not explicitly check out untrusted code, including from pull request forks".
3. `ANTHROPIC_API_KEY` is in a public workflow. Forks would not receive it under `pull_request`, but under `pull_request_target` it is exposed to code you did not write, and logs are public.
4. There is no `permissions:` block. Set `permissions: contents: read` at the top.
5. `uv sync --frozen` does not check that the lockfile is current. Use `--locked`.
6. The pull request title is pasted inline into a `run` script. Assign it to an `env:` variable and read the variable. Also, `uv run pytest` has no `-m "not live"` and no `USE_MOCK`, so it could make live calls.

Workflow A has none of these. Note the facts it relies on: for a `pull_request` from a fork, the `GITHUB_TOKEN` is read-only and other secrets are not passed to the runner, so only mock-mode tests can run there.

**Why:** the three facts that matter are that forks do not receive secrets, that `pull_request_target` is the trap, and that mock mode and public CI go together. The approval step for fork runs is configurable. The page read did not say which contributors need approval, so do not claim a rule about that.

---

## Step 18 — Hygiene files, a badge and CODEOWNERS (added 2026-11, deepening)

**Do this.**

1. Create `CONTRIBUTING.md` with two or three lines: how to report an issue, how to run the mock tests (`USE_MOCK=1 python3 check_client.py`), and that this is a demo project.
2. Create `SECURITY.md` with one line, for example: `Open an issue. This is a demo project and no support is promised.`
3. Add a badge line to `README.md`. Replace OWNER and REPOSITORY with invented names, since the lab repository stays private.

   ```markdown
   ![ci](https://github.com/OWNER/REPOSITORY/actions/workflows/ci.yml/badge.svg)
   ```

   Check: the part after `workflows/` is only the file name `ci.yml`, not `.github/workflows/ci.yml`.
4. Commit by name: `git add CONTRIBUTING.md SECURITY.md README.md` and `git commit -m "Hygiene files and badge"`. The badge will not show real status, because the repository is private and has no runs. Badges for private repositories cannot be accessed externally.
5. Paper exercise. These are the CODEOWNERS lines from the docs. Later lines win.

   ```text
   *       @global-owner1 @global-owner2
   *.js    @js-owner
   /apps/  @octocat
   /apps/github @doctocat
   ```

   Who is requested for review on a change to: `README.md`; `util.js` in the root; `apps/main.js`; `apps/github/run.js`?

**You should see:** `git log --oneline` with the new commit. For the paper exercise: `README.md` goes to `@global-owner1` and `@global-owner2`; `util.js` to `@js-owner`; `apps/main.js` to `@octocat`, because the `/apps/` line comes after `*.js` and the later match wins; `apps/github/run.js` to `@doctocat`, because the last line comes later still.

**Why:** these files tell a reviewer where to ask, what to expect and how to report a problem. A single-author portfolio repository does not need CODEOWNERS, but you should be able to read one. A tag (`gh release create v0.1.0 ...`) and topics and a pin wait until after you say "approve", so you do not do them here.

---

## Step 19 — Check your talk plan with a small script (added 2026-11, deepening)

The rules checked here come from the two talk pages and our own advice. The two pages disagree on pace (about one slide per minute against roughly two minutes per slide), so the script accepts 5 to 10 slides for 10 minutes. It cannot judge whether the talk is good.

**Do this.** In `~/lab-16-4/talk/`, create `talk_budget.py`.

```python
import sys


def check(lines):
    slides = []
    for line in lines:
        line = line.strip()
        if not line:
            continue
        minutes, title, count = line.split("|")
        slides.append((float(minutes), title.strip(), int(count)))
    if not slides:
        return ["no slides"]
    problems = []
    total = sum(m for m, _, _ in slides)
    if total != 10:
        problems.append(f"total is {total:g} minutes, not 10")
    if not 5 <= len(slides) <= 10:
        problems.append(f"{len(slides)} slides; sources suggest 5 to 10 for 10 minutes")
    first = slides[0][1].lower()
    if "outline" in first or "agenda" in first:
        problems.append("first slide is an outline")
    last = slides[-1][1].lower()
    if "future work" in last or "roadmap" in last:
        problems.append("last slide is future work")
    for number, (_, _, count) in enumerate(slides, 1):
        if count > 7:
            problems.append(f"slide {number} has {count} lines; at most 7 suggested")
    return problems


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as fh:
        found = check(fh)
    if found:
        for p in found:
            print("PROBLEM", p)
        sys.exit(1)
    with open(sys.argv[1], encoding="utf-8") as fh:
        n = len([x for x in fh if x.strip()])
    print(f"OK: {n} slides, 10 minutes")
```

Each line of a plan file is `minutes|title|number of lines on the slide`. Create `bad.txt`:

```
1|Agenda|3
1|The problem|4
2|Design diagram|5
3|Demo (recorded fallback ready)|2
1|Results and one failure|9
1|Decisions|4
1|Future work and roadmap|6
```

Create `good.txt`:

```
1|The problem|3
2|Design: one diagram|5
3|Demo (recorded fallback ready)|2
2|Results and one failure|6
1|Decisions and trade-offs|4
1|Summary|5
```

Run `python3 talk_budget.py bad.txt; echo "exit: $?"` and `python3 talk_budget.py good.txt; echo "exit: $?"`.

**You should see:**

```
PROBLEM first slide is an outline
PROBLEM last slide is future work
PROBLEM slide 5 has 9 lines; at most 7 suggested
exit: 1
OK: 6 slides, 10 minutes
exit: 0
```

Now write your own plan for the lab project (or Project 2) in `mine.txt` and make it pass. Then add three lines to `talk.md`: the three questions you expect (cost, failure, "why not X"), a two-sentence answer for each, and one honest "I don't know" answer. Rehearse aloud once with a timer, and record the run.

**Why:** the sources say never open with an outline slide, never end on future work, keep slides to six or seven lines, and number them. Our own 1-minute "Next steps" part stays, but as one sentence before the summary slide, which stays up during questions.

---

## Step 20 — Tell your own spend limit from the tier cap (added 2026-11, deepening)

No API call is made. The response bodies are stand-ins built from the names in the rate-limits page (status, error type, message start, `error.details.error_code`). The exact body layout is our assumption.

**Do this.** Create `spend_errors.py`.

```python
def classify(status, body):
    err = body.get("error", {})
    message = err.get("message", "")
    if (status == 400 and err.get("type") == "invalid_request_error"
            and message.startswith("You have reached your specified")):
        return "limit you set (HTTP 400): change it at Spend limits in the Console"
    if (status == 429 and err.get("type") == "rate_limit_error"
            and err.get("details", {}).get("error_code") == "enforced_spend_limit_reached"):
        return "tier cap: no retry-after; retries will fail until 00:00 UTC on the 1st"
    if status == 429:
        return "a different 429, not a spend cap"
    return "something else"


cases = [
    (400, {"error": {"type": "invalid_request_error",
                     "message": "You have reached your specified API usage limits. (stand-in text)"}}),
    (400, {"error": {"type": "invalid_request_error",
                     "message": "You have reached your specified workspace API usage limits. (stand-in text)"}}),
    (429, {"error": {"type": "rate_limit_error",
                     "details": {"error_code": "enforced_spend_limit_reached"}}}),
    (429, {"error": {"type": "rate_limit_error"}}),
]
for status, body in cases:
    print(status, "->", classify(status, body))
```

Run `python3 spend_errors.py`.

**You should see:**

```
400 -> limit you set (HTTP 400): change it at Spend limits in the Console
400 -> limit you set (HTTP 400): change it at Spend limits in the Console
429 -> tier cap: no retry-after; retries will fail until 00:00 UTC on the 1st
429 -> a different 429, not a spend cap
```

Optional, real account: open Console, Spend limits (`platform.claude.com/settings/spend-limits`), and look at the "Monthly spend limit" row. Setting it costs nothing. Do not type a key anywhere. Setting limits through the API is an early-access preview, so use the Console.

**Why:** the two limits fail differently. The SDK's automatic retries cannot help at the tier cap because no `retry-after` header is sent. A retry wrapper that loops on every 429 will spin until the first of next month. Put the Console limit in your README as the first thing a reviewer does before a live run.

---

## Clean-up

The lab folder `~/lab-16-4` is only practice. Delete it when done. If you made the optional private repository, you can delete it in its settings in the browser.
