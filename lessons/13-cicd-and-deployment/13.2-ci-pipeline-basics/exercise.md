Not run by the content team — if a step fails, check the current official docs listed in resources.md. This includes `check_workflow.py` below: it was not run, and its patterns (for example the `pytest` run-step match and the comment stripping) have not been tested on a real learner workflow. If it reports a false failure, check your file by hand against the requirements.

# 13.2 Exercise — a gated pipeline for a ticket classifier

Do this alone, from blank files. No solution is in this file. The lab used a pricing function and a workflow named `Tests`; this exercise uses a different project and asks for more than the lab gave you.

**Time:** about 60 to 90 minutes.

**Cost:** none for the local part. The GitHub part (optional, section "Prove it on GitHub") costs a few cents at most on a private repository and nothing on a public one. No model is called.

All data is synthetic.

---

## Goal

Build a small Python function that classifies support tickets using a model client that is passed in, test it with a fake client, and write a pipeline that runs those tests on every change and blocks a failing one.

## The code to write

Work in a new empty folder `ticket-ci`, with a virtual environment.

Files you write:

| File | What it holds |
|---|---|
| `triage.py` | The function `classify_ticket` |
| `test_triage.py` | Your tests, including a fake client you write yourself |
| `requirements.txt` | `pytest` |
| `.gitignore` | `.venv/`, `__pycache__/`, `.pytest_cache/` |
| `.github/workflows/ci.yml` | The workflow |

### `classify_ticket(ticket, client)`

- `client` is any object with a method `complete(prompt: str) -> str`. In production it would call a model. **In this exercise nothing calls a model.**
- Allowed labels: `billing`, `bug`, `other`.
- If `ticket` is not a string, or is empty or only spaces, raise `ValueError` before the client is called. The message must say what is wrong.
- Build a prompt that contains the ticket text and the three labels. Call `client.complete(prompt)` exactly once.
- Strip spaces and lower-case the reply. If the result is one of the labels, return it.
- Otherwise raise `ValueError`. The message must include the bad reply so that a person can see what the model said.

### Tests

Write at least 6 tests, using a fake client class that you write (it returns a fixed string and records the prompts it received). Cover:

1. Each of the three labels is returned.
2. A reply with extra spaces and capitals (` BUG\n`) is cleaned up.
3. An unknown reply raises `ValueError` and the message contains it.
4. An empty ticket raises `ValueError` and the client is **not called**.
5. The ticket text appears in the prompt sent to the client.
6. The client is called exactly once for a good ticket.

### The workflow `.github/workflows/ci.yml`

Requirements:

1. The workflow name is `Ticket CI`.
2. Triggers: a push to `main`, any pull request, and a manual run.
3. One job with the ID `tests` on an Ubuntu runner.
4. The job stops itself after at most 15 minutes.
5. Steps: fetch the code, set up Python 3.12 with pip caching, install from `requirements.txt`, run `pytest`.
6. The token the workflow gets must be limited to reading the repository contents, and nothing more.
7. When a new commit is pushed to the same branch or pull request, an older run of this workflow for it must be cancelled. Use a concurrency group that is different for each branch or pull request.
8. The test step must fail the job when a test fails or when no tests are found. You may not add any logic to do this: rely on the exit code.

## Constraints

- No secret of any kind in the file, and the workflow does not read `secrets` at all. Your tests must pass with no API key set.
- Do not use `continue-on-error`, any `if:` condition, `pull_request_target`, or `|| true` anywhere.
- Do not put a real key in any file. Do not call a real model.
- Use spaces, not tabs, in the YAML.
- Hints are in `lesson.md` sections 3, 5 and 6. The full file is not.

## How to check it works

### 1. Local tests

```bash
pytest
echo $?
```

You should see all tests passing and `0`. Then break one assertion on purpose, and check that you see `1`. Fix it.

### 2. Workflow check kit

Save this as `check_workflow.py` in the project root and run `python check_workflow.py`. It reads your workflow as plain text. It does not prove the workflow works on GitHub. It catches the mistakes that can be caught offline.

```python
"""Offline checks of .github/workflows/ci.yml. Plain text only; stdlib only."""
import re
import sys
from pathlib import Path

PATH = Path(".github/workflows/ci.yml")

if not PATH.exists():
    print("FAIL  .github/workflows/ci.yml does not exist")
    sys.exit(1)

raw = PATH.read_text()
# Remove comments so that a comment cannot satisfy or break a check.
text = "\n".join(line.split(" #")[0] for line in raw.splitlines())
text = "\n".join(l for l in text.splitlines() if not l.strip().startswith("#"))

results = []


def check(label, ok):
    results.append(ok)
    print(("PASS  " if ok else "FAIL  ") + label)


def has(pattern):
    return re.search(pattern, text, re.MULTILINE) is not None


check("no tab characters", "\t" not in raw)
check("name is 'Ticket CI'", has(r"^name:\s*['\"]?Ticket CI['\"]?\s*$"))
check("trigger: push to main", has(r"^\s+push:") and has(r"\bmain\b"))
check("trigger: pull_request", has(r"^\s+pull_request:?"))
check("trigger: workflow_dispatch", has(r"^\s+workflow_dispatch:?"))
check("job id is 'tests'", has(r"^  tests:\s*$"))
check("runs on ubuntu", has(r"runs-on:\s*ubuntu"))

m = re.search(r"timeout-minutes:\s*(\d+)", text)
check("timeout-minutes is set and <= 15", bool(m) and int(m.group(1)) <= 15)

check("uses actions/checkout", has(r"uses:\s*actions/checkout@"))
check("uses actions/setup-python", has(r"uses:\s*actions/setup-python@"))
check("python 3.12", has(r"python-version:\s*['\"]?3\.12['\"]?"))
check("pip cache", has(r"cache:\s*['\"]?pip['\"]?"))
check("installs requirements.txt", has(r"pip install -r requirements\.txt"))
check("runs pytest", has(r"^\s+(run:\s*)?\s*pytest\b") or has(r"run:\s*pytest\b"))
check("permissions: contents: read", has(r"permissions:") and has(r"contents:\s*read"))
check("concurrency group is set", has(r"concurrency:") and has(r"group:"))
check("concurrency group uses github.ref or a PR number", has(r"group:.*\$\{\{.*github\.(ref|head_ref|event\.pull_request\.number)"))
check("cancel-in-progress: true", has(r"cancel-in-progress:\s*true"))

check("no continue-on-error", not has(r"continue-on-error"))
check("no if: conditions", not has(r"^\s*(-\s*)?if:"))
check("no pull_request_target", not has(r"pull_request_target"))
check("no '|| true' or 'exit 0'", not has(r"\|\|\s*true") and not has(r"exit 0"))
check("no secrets used", not has(r"secrets\."))
check("no key-looking strings", not has(r"sk-ant-") and not has(r"(?i)api[_-]?key\s*[:=]\s*\S+"))

print()
print(f"{sum(results)} of {len(results)} checks passed")
sys.exit(0 if all(results) else 1)
```

You should see `PASS` on every line, and `0` from `echo $?`.

### 3. Prove it on GitHub (optional, needs your approval)

Pushing to GitHub, and turning on branch protection, leave your machine. **Approve each one before you do it.** If you say no, skip this part and say so in your notes; sections 1 and 2 still stand.

1. Push the project to a new GitHub repository. Check that the run `Ticket CI` goes green.
2. Turn on branch protection for `main`, requiring the check `tests`.
3. On a new branch, change one test so that it fails. Open a pull request. The check must turn red and the merge must be blocked.
4. On the same branch, push a fix. The check must turn green and the merge be allowed.
5. Push two commits quickly, one after the other, to a pull request. Look at the Actions tab and see what happened to the first run. It should stop or be marked cancelled, but how a superseded run is displayed was not verified by the content team, so write down what you actually see.
6. From the Actions tab, start the workflow by hand with its manual button. (The button appears only when the file is on the default branch.)

## Part B — a merge-decision model and a safe, always-reporting workflow (added 2026-11, deepening)

Do the sections above first (they are Part A). Part B uses the same `ticket-ci` folder. It is offline: no push, no secret, no cost, no model. All data is synthetic.

### B1. Write `gate_model.py` and its tests, from blank files

Write `merge_decision(required, reported)`. It models the rules in lesson sections 3.9 and 4.

- `required` is a list of check names. `reported` is a dict of check name to status string.
- A required check passes when its status is `success`, `skipped` or `neutral`.
- A required check with a status that is any other string (for example `failure`) blocks.
- A required check that is **not in `reported`** was never reported. It is Pending and blocks. Its blocker text must be `<name>: pending (no check reported)`.
- Checks in `reported` that are not required are ignored.
- An empty `required` list means nothing blocks.
- Return a tuple `(allowed, blockers)`. `allowed` is `True` or `False`. `blockers` is a list of strings, one per blocking check, sorted by check name, each `<name>: <status>` (or the pending text above). List each name once.
- Modelling choice, not a documented GitHub rule: any status outside the three passing ones blocks.

Write a test file `test_gate_model.py` with at least 7 tests. Cover every row of this table, plus one more case of your own:

| required | reported | expected result |
|---|---|---|
| `["tests"]` | `{"tests": "success"}` | `(True, [])` |
| `["tests"]` | `{"tests": "skipped"}` and then `{"tests": "neutral"}` | `(True, [])` for each |
| `["tests"]` | `{"tests": "failure"}` | `(False, ["tests: failure"])` |
| `["tests"]` | `{}` | `(False, ["tests: pending (no check reported)"])` |
| `[]` | `{"tests": "failure"}` | `(True, [])` |
| `["tests"]` | `{"tests": "success", "lint": "failure"}` | `(True, [])` |
| `["tests", "lint"]` | `{"lint": "failure"}` | `(False, ["lint: failure", "tests: pending (no check reported)"])` |

### B2. Write `.github/workflows/pr-gate.yml`

Requirements:

1. The workflow name is `PR Gate`.
2. Triggers: `pull_request` and `merge_group`, and nothing else. Neither trigger may have a `paths`, `paths-ignore`, `branches` or `branches-ignore` filter.
3. `permissions` limited to `contents: read`.
4. Job `meta` on an Ubuntu runner. One step with an `id`. It reads the pull request title through an `env:` entry named `PR_TITLE` (the value is an expression on the `github.event` context that holds the pull request title: look up the exact field path in GitHub's documentation for the `pull_request` event payload, since this lesson has not confirmed it) and appends `title_len=<length of the title>` to `$GITHUB_OUTPUT`. The job exposes that value under `outputs:` as `title_len`.
5. Job `tests` with `needs: meta` and a `timeout-minutes` of 15 or less. Steps: checkout, set up Python 3.12, install from `requirements.txt`, then a step that reads `needs.meta.outputs.title_len` through an `env:` entry named `TITLE_LEN` and appends the line `Title length: <value>` to `$GITHUB_STEP_SUMMARY`, then a `pytest` step.
6. No `${{ github.event` expression may appear on any line except as the value of an `env:` entry.
7. Do not use `set-output`, `continue-on-error`, `if:`, `pull_request_target` or `secrets.`.

Think about why requirement 2 matters (lesson section 4) and what `title_len` would be on a `merge_group` event. You do not need to handle it. Write one sentence on it in your notes.

### B3. Check it

Save as `check_gate.py` in the project root and run `python check_gate.py`. Plain text checks only. They do not prove the workflow runs on GitHub.

```python
"""Offline checks of .github/workflows/pr-gate.yml. Plain text only; stdlib only."""
import re
import sys
from pathlib import Path

PATH = Path(".github/workflows/pr-gate.yml")
if not PATH.exists():
    print("FAIL  .github/workflows/pr-gate.yml does not exist")
    sys.exit(1)

raw = PATH.read_text()
text = "\n".join(l for l in raw.splitlines() if not l.strip().startswith("#"))
results = []


def check(label, ok):
    results.append(ok)
    print(("PASS  " if ok else "FAIL  ") + label)


def has(pattern):
    return re.search(pattern, text, re.MULTILINE) is not None


check("no tab characters", "\t" not in raw)
check("name is 'PR Gate'", has(r"^name:\s*['\"]?PR Gate['\"]?\s*$"))
check("trigger: pull_request", has(r"^\s+pull_request:?"))
check("trigger: merge_group", has(r"^\s+merge_group:?"))
check("no paths or branches filter", not has(r"^\s+(paths|paths-ignore|branches|branches-ignore):"))
check("permissions: contents: read", has(r"^permissions:") and has(r"contents:\s*read"))
check("job 'meta'", has(r"^  meta:\s*$"))
check("job 'tests'", has(r"^  tests:\s*$"))
check("tests needs meta", has(r"needs:\s*\[?\s*meta\s*\]?\s*$"))
check("meta job has outputs: title_len", has(r"outputs:") and has(r"title_len:\s*\$\{\{\s*steps\.\w+\.outputs\.title_len"))
check("a step has an id", has(r"^\s+-?\s*id:\s*\w+"))
check("writes to GITHUB_OUTPUT", has(r"title_len=.*GITHUB_OUTPUT") or has(r"GITHUB_OUTPUT"))
check("PR_TITLE env entry reads a github.event field", has(r"^\s+PR_TITLE:\s*\$\{\{\s*github\.event\.[\w.]+\s*\}\}"))
check("TITLE_LEN env entry", has(r"^\s+TITLE_LEN:\s*\$\{\{\s*needs\.meta\.outputs\.title_len\s*\}\}"))
check("writes to GITHUB_STEP_SUMMARY", has(r"GITHUB_STEP_SUMMARY"))
bad_event = [l for l in text.splitlines()
             if "github.event" in l and not re.match(r"^\s+[A-Z_]+:\s*\$\{\{\s*github\.event", l)]
check("github.event only inside env: entries", not bad_event)
timeouts = [int(x) for x in re.findall(r"timeout-minutes:\s*(\d+)", text)]
check("timeout-minutes set and <= 15", bool(timeouts) and max(timeouts) <= 15)
check("python 3.12", has(r"python-version:\s*['\"]?3\.12['\"]?"))
check("runs pytest", has(r"run:\s*pytest\s*$") or has(r"^\s+pytest\s*$"))
check("no set-output", not has(r"set-output"))
check("no continue-on-error, if:, pull_request_target, secrets.",
      not has(r"continue-on-error") and not has(r"^\s*(-\s*)?if:")
      and not has(r"pull_request_target") and not has(r"secrets\."))

print()
print(f"{sum(results)} of {len(results)} checks passed")
sys.exit(0 if all(results) else 1)
```

You should see `PASS` on every line. Run `pytest` too: Part A and B tests must all pass with exit code `0`.

### B4. Optional GitHub proof (needs your approval)

Push, then open a pull request with a long title. Open the run and check: the summary shows `Title length:` with the right number, and `tests` ran after `meta`. If it shows 0 for a pull request that has a title, your context path is probably wrong. Check the path against the event payload documentation. Then, on a throwaway branch only, add `paths: ['**.py']` under `pull_request`, change only a Markdown file, and note what the required check shows. Do not merge it.

## What you hand in (to yourself)

- The folder with the five files and `check_workflow.py`.
- Part B (added 2026-11, deepening): `gate_model.py`, `test_gate_model.py`, `pr-gate.yml`, `check_gate.py`, and the output of `pytest` and `python check_gate.py`, plus your one sentence about `merge_group`.
- The output of `pytest`, `echo $?`, and `python check_workflow.py`.
- If you did section 3: a note of what you saw at each of its steps, including what the merge box said.
- Three sentences: what the exit code has to do with the blocked merge, what you would change before using this for real, and one thing that surprised you.

Grade yourself with `rubric.md`, then compare with `solution.md`.
