Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.2 Solutions

Learning prototype throughout. Compare your decisions, not your wording.

---

## Part 1 — Exercise

### `triage.py`

```python
LABELS = ("billing", "bug", "other")


def classify_ticket(ticket, client):
    if not isinstance(ticket, str) or not ticket.strip():
        raise ValueError("ticket must be a non-empty string")
    prompt = (
        "Classify this support ticket with exactly one word from: "
        + ", ".join(LABELS)
        + ".\n\nTicket:\n"
        + ticket
    )
    reply = client.complete(prompt)
    label = reply.strip().lower()
    if label not in LABELS:
        raise ValueError(
            f"Model returned {reply!r}, which is not one of {list(LABELS)}."
        )
    return label
```

Decisions:

- The client is a parameter, not created inside the function. That is what lets the tests run with no key, no network and no cost, and is what makes the pipeline free and repeatable.
- The input check comes before the client call, so a bad ticket never costs a model call.
- The error includes the raw reply (`{reply!r}`) so a person can see what the model said.

### `test_triage.py`

```python
import pytest

from triage import classify_ticket


class FakeClient:
    def __init__(self, reply):
        self.reply = reply
        self.prompts = []

    def complete(self, prompt):
        self.prompts.append(prompt)
        return self.reply


@pytest.mark.parametrize("label", ["billing", "bug", "other"])
def test_each_label_is_returned(label):
    assert classify_ticket("some ticket", FakeClient(label)) == label


def test_reply_is_cleaned_up():
    assert classify_ticket("app crashes", FakeClient(" BUG\n")) == "bug"


def test_unknown_reply_raises_and_shows_it():
    with pytest.raises(ValueError) as err:
        classify_ticket("hello", FakeClient("refund"))
    assert "refund" in str(err.value)


@pytest.mark.parametrize("bad", ["", "   ", None, 42])
def test_bad_ticket_raises_and_client_not_called(bad):
    client = FakeClient("bug")
    with pytest.raises(ValueError):
        classify_ticket(bad, client)
    assert client.prompts == []


def test_ticket_text_is_in_the_prompt():
    client = FakeClient("bug")
    classify_ticket("my invoice is wrong", client)
    assert "my invoice is wrong" in client.prompts[0]


def test_client_called_once():
    client = FakeClient("other")
    classify_ticket("hello", client)
    assert len(client.prompts) == 1
```

That is 6 test functions that run as 11 cases, which meets "at least 6 tests". Decisions: `parametrize` covers the label and bad-input cases without repetition; the fake client records prompts so the tests can check what was sent and how often.

### `requirements.txt` and `.gitignore`

```text
pytest
```

```text
.venv/
__pycache__/
.pytest_cache/
```

### `.github/workflows/ci.yml`

```yaml
name: Ticket CI

on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  tests:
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

Decisions and reasoning:

- **Triggers.** `push` to `main` plus `pull_request` tests the proposed change and the result after the merge. `workflow_dispatch` adds the manual button, which appears only when the file is on the default branch.
- **Job ID `tests`.** This becomes the required check name in branch protection. Choose it once; renaming it later leaves branch protection waiting for a check that never reports (mistake 6).
- **`timeout-minutes: 10`.** The default is 360. Any value up to 15 meets the requirement.
- **`permissions: contents: read`.** If you specify any permission, every unspecified one becomes `none`. The job only needs to read the code to check it out and test it.
- **`concurrency`.** The group `${{ github.workflow }}-${{ github.ref }}` is different for each branch or pull request, so a newer push cancels the older run of the same branch and not runs of other branches. `cancel-in-progress: true` also stops a run already going. Without a per-branch group, one pull request could cancel another's run.
- **The gate is the exit code.** The `pytest` step has no `if`, no `continue-on-error`, no `|| true`. A failing test gives exit code 1, and no tests found gives 5. Both fail the step and the job.
- **No secrets.** The tests use a fake client, so no key is needed, and fork pull requests get a working pipeline. (A fork is a copy of someone else's repository under your own account, from which you can open pull requests to the original. Workflows triggered from a fork get no secrets.)
- **Not done, deliberately.** Actions are pinned by major tag, not by commit SHA. A SHA is the safest, and a real project should use it. Left out of the exercise to keep to the lesson's prototype.

### Expected results

- `pytest`: all pass, `echo $?` gives `0`. `python check_workflow.py`: all `PASS`.
- On GitHub: green on `main`; a red check and a blocked merge on the failing branch once `tests` is required; green again after the fix.
- Two quick pushes to a pull request: the first run should stop or be marked cancelled. Note what you actually see (how a superseded run is displayed was not verified by the content team).

### Exercise Part B — `gate_model.py` (added 2026-11, deepening)

```python
PASSING = {"success", "skipped", "neutral"}


def merge_decision(required, reported):
    blockers = []
    for name in sorted(set(required)):
        if name not in reported:
            blockers.append(f"{name}: pending (no check reported)")
        elif reported[name] not in PASSING:
            blockers.append(f"{name}: {reported[name]}")
    return (not blockers, blockers)
```

Decisions:

- The loop runs over the **required** names, not over `reported`. A required check that never reported has no entry to loop over, so iterating `reported` would miss the Pending case, which is the whole lesson of the path-filter trap.
- "Not reported" and "failed" are separate branches with separate messages, because they have different causes and different fixes.
- `sorted(set(...))` gives each name once and a stable order, so tests can compare whole lists.
- Anything outside `PASSING` blocks. That is the safe default. It is a modelling choice: the docs list only success, skipped and neutral as passing and failed as blocking.
- `not blockers` gives `True` for an empty `required` list, which models a branch with no required checks.

### `test_gate_model.py`

```python
import pytest

from gate_model import merge_decision

PENDING = "tests: pending (no check reported)"


def test_success_allows():
    assert merge_decision(["tests"], {"tests": "success"}) == (True, [])


@pytest.mark.parametrize("status", ["skipped", "neutral"])
def test_skipped_and_neutral_allow(status):
    assert merge_decision(["tests"], {"tests": status}) == (True, [])


def test_failure_blocks():
    assert merge_decision(["tests"], {"tests": "failure"}) == (False, ["tests: failure"])


def test_unreported_required_check_is_pending_and_blocks():
    assert merge_decision(["tests"], {}) == (False, [PENDING])


def test_no_required_checks_allows_anything():
    assert merge_decision([], {"tests": "failure"}) == (True, [])


def test_unrequired_failure_is_ignored():
    assert merge_decision(["tests"], {"tests": "success", "lint": "failure"}) == (True, [])


def test_blockers_are_sorted_and_mixed():
    result = merge_decision(["tests", "lint"], {"lint": "failure"})
    assert result == (False, ["lint: failure", PENDING])


def test_duplicate_required_names_listed_once():
    assert merge_decision(["tests", "tests"], {"tests": "failure"}) == (False, ["tests: failure"])
```

That is 8 test functions (9 cases). The last one is the "case of your own". The tests compare whole results, so a loose implementation fails them.

### `.github/workflows/pr-gate.yml`

```yaml
name: PR Gate

on:
  pull_request:
  merge_group:

permissions:
  contents: read

jobs:
  meta:
    runs-on: ubuntu-latest
    outputs:
      title_len: ${{ steps.info.outputs.title_len }}
    steps:
      - id: info
        env:
          PR_TITLE: ${{ github.event.pull_request.title }}
        run: echo "title_len=${#PR_TITLE}" >> "$GITHUB_OUTPUT"
  tests:
    needs: meta
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
          cache: 'pip'
      - run: pip install -r requirements.txt
      - env:
          TITLE_LEN: ${{ needs.meta.outputs.title_len }}
        run: echo "Title length: $TITLE_LEN" >> "$GITHUB_STEP_SUMMARY"
      - run: pytest
```

Decisions:

- **No filters on the triggers.** The workflow always starts, so the required check always reports. `merge_group` sits next to `pull_request` so a merge queue gets a reported check too (lesson 3.15). Without it, queued merges fail for want of a check.
- **The title goes through `env:`.** (The path `github.event.pull_request.title` is the content team's choice and was not confirmed on a documentation page. If you used a different path that you found in the event payload docs, that is fine: `check_gate.py` accepts any `github.event.` field.) `PR_TITLE` is read as `"$PR_TITLE"` (here as `${#PR_TITLE}`, its length). The expression never enters the script text (lesson 3.12). The job-output value is a number made by our own script, but it still goes through `TITLE_LEN`, so there is no `${{ ... }}` inside any `run:`.
- **The data path.** Step `info` has an `id` and writes `title_len=...` to `$GITHUB_OUTPUT`. The job lists it under `outputs:`. `tests` has `needs: meta` and reads `needs.meta.outputs.title_len`. Remove any one of `id`, `outputs` or `needs` and the value arrives empty, with no error.
- **`$GITHUB_STEP_SUMMARY`** takes Markdown appended with `>>` (limit 1 MiB per step).
- **The `merge_group` sentence.** On a `merge_group` event there is no pull request title in the payload this lesson relies on, so `PR_TITLE` is probably empty and `title_len` is `0`. The lesson says the same kind of thing about `github.base_ref` in Sample 4. Treat "probably empty" as unverified: the content team did not run it.
- **The gate is still the exit code.** `pytest` is a plain step with no `if:` or `continue-on-error`. Because `tests` has `needs: meta`, a failed `meta` job skips `tests` (lesson section 6). The GitHub troubleshooting-required-status-checks page documents what happens next: the dependent job "is skipped and may not block merging", and the page recommends "Use always() with needs for required checks that depend on other jobs". So the remedies are: `if: ${{ always() }}` on `tests` alongside `needs: meta` (the documented remedy), making both `meta` and `tests` required, a final gate job (see "Always-reporting gate job" below), or dropping `needs` if you do not need the data. Exercise B2 forbids any `if:` in `pr-gate.yml` and `check_gate.py` fails on one, so for this exercise the `always()` remedy belongs in your notes, not in the file. This is the "Danger" noted under lesson Sample 4. The rubric accepts naming either of the first two remedies in your notes.

---

## Part 2 — Debug task

### Fault 1 — `continue-on-error: true` on the test step (symptom 1, mistake 2)

The log shows `1 failed`, but the run is green. Step-level `continue-on-error` "prevents a job from failing when a step fails". The pytest exit code is 1, but the runner is told to ignore it.

**Fix:** delete the line `continue-on-error: true`.

**Why this is the right fix:** the only gate is the exit code. Anything that makes the step pass despite a non-zero code removes the gate. Searching the workflow for `continue-on-error` is the fast way to spot it.

### Fault 2 — `if: github.event_name == 'push'` on the job (symptom 2, mistake 5)

On a pull request the event name is `pull_request`, so the condition is false and the job is skipped. A required job skipped by an `if:` conditional reports Success (troubleshooting required checks page), so the merge is allowed. The tests only run after the merge lands on `main`, which is too late. (Do not mix this up with a job skipped because its `needs` dependency failed: the page says that one "is skipped and may not block merging", and its remedy is `always()` with `needs`.)

**Fix:** delete the `if:` line on the job.

**Why this is the right fix:** do not put conditions on the gate job. The `on:` block already limits which events run it. Reading the job's status as "skipped" rather than "failed" is the clue.

### Fault 3 — a key-looking value written in the workflow (symptom 3, mistake 7)

`ANTHROPIC_API_KEY: sk-ant-FAKE-0000-not-a-real-key` is plain text in a file everyone with repository access can read, and it is in the history.

**Fix:** the tests need no key, so delete the whole `env:` block. If a step did need one, use `ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}` and store the value as a repository secret.

**Beyond editing the file:** treat any real value that was ever in the file or history as leaked, and replace it with a new one. Removing it from the latest commit does not remove it from older commits. (The value in this task is fake, so nothing real is exposed, but the habit is the point.)

### Fault 4 — a `paths` filter on `pull_request` in a required workflow (symptom 4, mistake 14) (added 2026-11, deepening)

```yaml
  pull_request:
    paths:
      - 'src/**'
      - 'tests/**'
```

A README-only pull request matches no path, so the workflow never starts. No check is reported, so the required check `test` stays Pending ("Waiting for status to be reported.") and the merge is blocked for good. That is different from fault 2: there a job was skipped by `if:` and reported Success. Here the whole workflow was skipped by a filter and reported nothing. The clue is that no run exists at all in the Actions tab ([troubleshooting required checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)).

**Fix:** delete the `paths:` block under `pull_request`, so the workflow always starts.

**Why this is the right fix:** GitHub's advice is not to use path or branch filtering on a workflow that is required before merging. If you really want to skip tests for docs-only changes, keep the workflow unfiltered and put the path logic inside a job, as lesson Sample 4 does (the skipped job reports Success). That sample has a known hole on `merge_group` and needs proving on a throwaway repository. The complete design, with the always-running gate job, is in "Always-reporting gate job" below. The offline check here forbids any `if:`, so for this task the plain removal is the answer.

Order of work: faults 2 and 4 hide each other. With the `if:` still present, even a `src/` pull request is skipped, so fix both before you judge the trigger.

### The fixed file

```yaml
name: CI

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
        run: |
          pip install pytest pytest-cov
          pytest
```

`python debug_check.py` then gives six `PASS` lines (script below).

### Offline proof script `debug_check.py` (moved here from `debug.md` so its patterns do not name the faults)

Save as `debug_check.py` in the repository root and run it after your own fixes. Not run by the content team. Its labels and patterns give the answers away, which is why it lives in this file.

```python
"""Offline checks for the debug task. Plain text; stdlib only."""
import re
import sys
from pathlib import Path

text = Path(".github/workflows/bad-ci.yml").read_text()
text = "\n".join(l for l in text.splitlines() if not l.strip().startswith("#"))

checks = [
    ("symptom 1: a failing test turns the check red",
     "continue-on-error" not in text),
    ("symptom 2: the job runs on pull_request",
     re.search(r"^\s*(-\s*)?if:", text, re.MULTILINE) is None),
    ("symptom 3: the file holds no secret-looking value",
     "sk-ant-" not in text and re.search(r"(?i)api[_-]?key\s*:\s*[^$\s]", text) is None),
    ("symptom 4: no paths or branches filter on pull_request",
     re.search(r"^\s+(paths|paths-ignore|branches-ignore):", text, re.MULTILINE) is None),
    ("still triggers on push to main and on pull_request",
     "push:" in text and "main" in text and "pull_request:" in text),
    ("still runs pytest", re.search(r"^\s+pytest\s*$", text, re.MULTILINE) is not None),
]

ok = True
for label, passed in checks:
    print(("PASS  " if passed else "FAIL  ") + label)
    ok = ok and passed
print()
print(f"{sum(p for _, p in checks)} of {len(checks)} checks passed")
sys.exit(0 if ok else 1)
```

With the code as given in `debug.md` you should see four `FAIL` lines and two `PASS` lines. After the fix, six `PASS` lines. The symptom 4 check looks only for `paths`, `paths-ignore` and `branches-ignore`, because the push trigger legitimately keeps `branches: [main]`. (The content team did not run this script. Its one added line, the summary, is the only change from the earlier version.)

### Always-reporting gate job (added 2026-11, deepening)

This is the complete design behind fault 4's "put the path logic inside a job". It is the content team's assembly from the documented parts (no `paths` filter, `needs`, `always()`, job outputs). It was not run. `needs.<job_id>.result` is documented on the contexts page (resources.md fact 42b): "The result of a job that the current job depends on. Possible values are `success`, `failure`, `cancelled`, or `skipped`."

```yaml
on:
  pull_request:
  merge_group:
jobs:
  changes:
    runs-on: ubuntu-latest
    outputs:
      code: ${{ steps.diff.outputs.code }}
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 0
      - id: diff
        env:
          BASE_REF: ${{ github.base_ref }}
        run: |
          git diff --quiet "origin/$BASE_REF"... -- src tests || echo "code=true" >> "$GITHUB_OUTPUT"
  test:
    needs: changes
    if: needs.changes.outputs.code == 'true'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
      - run: pip install -r requirements.txt && pytest
  gate:
    needs: [changes, test]
    if: ${{ always() }}
    runs-on: ubuntu-latest
    steps:
      - name: Fail unless changes succeeded and test succeeded or was skipped
        env:
          CHANGES_RESULT: ${{ needs.changes.result }}
          TEST_RESULT: ${{ needs.test.result }}
        run: |
          if [ "$CHANGES_RESULT" != "success" ]; then
            echo "changes ended as: $CHANGES_RESULT"; exit 1
          fi
          case "$TEST_RESULT" in
            success|skipped) ;;
            *) echo "test ended as: $TEST_RESULT"; exit 1 ;;
          esac
```

Reasoning:

- Only `gate` is marked required. It has no filter and its own `if: always()`, so it always starts and always reports. A docs-only change gives `changes` success, `test` skipped, `gate` success: merge allowed. A code change that breaks a test gives `test` failure, `gate` exit 1: merge blocked.
- If `changes` itself fails, `test` is skipped ("is skipped and may not block merging"), but `gate` still runs because of `always()` and sees `changes` as failure, so it blocks. That closes the hole the page warns about.
- `changes` must be exactly `success`, the same rule as the lesson's Sample 4 gate. "skipped" is accepted only for `test`, because skipping it is the design for docs-only changes. This is why the gate looks at `changes` as well: a skipped `test` caused by a failed `changes` must not pass.
- The `result` values go through `env:`, like every other expression, so nothing from a context is pasted into the script text.
- Known holes carried over from lesson Sample 4: `github.base_ref` is empty on `merge_group` events, so the `git diff` step needs separate handling there, and the `git diff` step itself is unverified. Prove the design on a throwaway repository with a deliberately failing `changes` job and a deliberately failing test before you trust it.

### What to take from it

The four faults have one thing in common: the file looked right and the run was not green for the right reason, or was never run. Read pipelines for what makes a step pass, not only for what it runs. After the fix, the known failing test makes the check red, and with the check required the merge is blocked. That is the outcome of the topic.
