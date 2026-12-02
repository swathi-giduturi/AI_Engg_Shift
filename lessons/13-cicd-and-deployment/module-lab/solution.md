Try the lab before reading this.

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 13: reference design and key code

This is one way to do it. Yours can differ if it meets the rubric. All code is a **learning prototype**. Nothing here was run by the content team, so check each command and import against the current docs listed in the topics' `resources.md` files.

All data is synthetic. No key appears anywhere. Where a value is a placeholder (a bucket name, an address), it says so.

---

## 1. Reference design

```text
developer
   |  branch, commit, pull request (13.1)
   v
GitHub ----------------------------------------------------------------------------
   |  pull_request                                                                   |
   |-- tests.yml      job test        pytest, timeout            (13.2)  REQUIRED   |
   |-- review.yml     job review      agent, tight tools, limits (13.4)  advisory   |
   |-- eval-gate.yml  unit-tests -> eval -> gate.py vs baseline  (13.10) REQUIRED   |
   -----------------------------------------------------------------------------------
                          | merge to main, build images with a tag
                          v
Docker Compose (local route for 13.7)
   mcp      ticket server, Streamable HTTP, port 8000, no published port, healthcheck
   service  triage_service:vN, /health on 8080, metrics on 8000 (host mode in M8)
   agent    one-shot, AGENT_MODE=list (free) or model (paid)
                          |
                          v
Prometheus (host)  --scrape-->  service metrics  --rules-->  alerts (13.8)
                          |
traces.jsonl  --first_bad.py-->  diagnosis --> runbook, postmortem, eval task (13.9)
```

Decisions that matter, and why:

| Decision | Why |
|---|---|
| Free route is the default everywhere | A lab that costs money by default gets skipped. Paid runs are the exception and each has a limit. |
| The gate is a pure function, `check()`, in `gate.py` | It needs no file, network or model, so `pytest` tests it for free, and the same tests run in the pipeline. (`../13.10-eval-gates-in-ci/lesson.md`, section 5, Sample 2.) |
| `fake_harness.py` instead of a model in CI | The pipeline is free and the same every time. A required check that spends money and varies at random trains people to ignore it. (13.2 section 7, 13.10 section 7.) |
| `test` and `eval` required, `review` not | A skipped fork run succeeds without a review, so the check can pass with no review. The agent is an advisor. (13.4, section 6.) |
| Service does the work in a stand-in, not a model | Alerts and rollback are the skill here. A stand-in lets you break it on purpose for free. (13.8, section 5.) |
| `/health` checks settings and the MCP port | A health check that always says yes lets a broken release in. It must not call the model: probes run often and calls cost money. (13.7, Part 3.) |
| Metrics run on the host (Milestone 8) | No account and no published port. How Prometheus reaches a hosted service is unverified in the topics. (13.8, "Bridge".) |
| Generated incident with a hidden answer | You cannot blind-test yourself with a failure you planted. The generator can. Three failures, one random, one of which is not caused by the release. |

---

## 2. Milestone 1: repository and history

```text
mkdir lab13 && cd lab13
git init -b main
git config user.name "Your Name"
git config user.email "you@example.com"
printf ".venv/\n.env\n__pycache__/\nresults.json\ntraces.jsonl\nspend.jsonl\nincident/out/\n" > .gitignore
printf "pytest\n" > requirements.txt
printf "Lab 13\nQuestions: open an issue\n" > README.md
git add .
git commit -m "First commit"

git switch -c ask-irc
printf "Lab 13\nQuestions: ask in IRC\n" > README.md
git add . && git commit -m "Point questions to IRC"
git switch -
printf "Lab 13\nQuestions: email the team\n" > README.md
git add . && git commit -m "Point questions to email"
git merge ask-irc          # conflict in README.md
# edit README.md, delete all three marker lines, keep what you want
git add . && git commit -m "Resolve merge conflict by keeping both"

printf "a bad line\n" >> README.md
git add . && git commit -m "Bad change"
git revert --no-edit HEAD  # shared branch: undo with a new commit

mkdir ../lab13-remote.git && git -C ../lab13-remote.git init --bare
git remote add origin ../lab13-remote.git
git push --set-upstream origin HEAD
git push origin ask-irc
```

Reasoning:

- `.gitignore` comes before the first commit, so no `.env` or `.venv` is ever tracked. (13.1, mistake 13.)
- Commit before `git merge`, so `git merge --abort` has a clean state. (13.1, section 4.)
- `git revert` fits a shared branch because it adds history and does not rewrite it. `git reset --hard` is the risky one. (13.1, section 3.8.)
- A local path as the remote URL is the lesson's own suggestion and was not confirmed in its sources. If `git push` rejects it, read the Git docs.
- The pull request needs GitHub. Everything else here stayed on your machine.

---

## 3. Milestone 2: package the server and the agent

The files are in `starter.md`, Parts B and C. Here is what your versions should have, and why.

`ticket_mcp/server.py`, at the bottom:

```python
security = TransportSecuritySettings(allowed_hosts=["mcp", "mcp:*"])
app = mcp.streamable_http_app(transport_security=security)
```

- `allowed_hosts` lists the Compose service name, bare and with `:*`, because entries are exact strings. A non-localhost `host=` would remove the 421 by switching the checks off. That is not a fix. (13.3, section 3.7.)
- The Dockerfile starts `uvicorn server:app --host 0.0.0.0 --port 8000`. The default host is `127.0.0.1`, which another container cannot reach.

The two failures you cause on purpose:

| You do | You see | The one fix |
|---|---|---|
| Remove the allowlist | The server log shows `421 Misdirected Request`; the agent cannot use the tools | Restore `allowed_hosts` |
| Drop `--host 0.0.0.0` | The agent cannot connect (expect a refused connection; confirm the exact text) | Add `--host 0.0.0.0` |

Note that the `mcp` healthcheck connects from inside its own container, so it does not catch the second failure. (13.3, mistake 3.)

`compose.yaml` choices (full file in `starter.md`, Part E):

- `mcp` has no `ports:`. The agent still reaches it on the container port, using `http://mcp:8000/mcp`. Only containers on the network can call it. There is no authentication, so do not publish it. (13.3, section 3.5 and section 6.)
- `agent` has `depends_on` with `condition: service_healthy`. Compose waits only for "running" otherwise. (13.3, section 3.9.)
- `mcp` gets `restart: unless-stopped`. The agent keeps the default `no`: a finished one-shot job must not restart and spend again. (13.3, section 6.)
- The key uses `${ANTHROPIC_API_KEY:-}`. `list` mode needs no key, so the strict `:?` form would block the free route. The price: a missing key in `model` mode shows up late. `agent.py` pays that price down with a clear exit before any call. A stricter team would split the services so only the model agent has `:?`.
- `.env.example` holds names only. `.env` is in `.gitignore` and in each `.dockerignore`. No `ENV` line holds a key. (13.3, mistake 12.)

The key-leak test is in `starter.md`, Part B. Write the test against the unfixed message first and watch it fail, then fix the code. A test you never saw fail proves nothing.

---

## 4. Milestone 3: the pipeline and the lint test

`.github/workflows/tests.yml`:

```yaml
name: Tests

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read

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

Adapted from `../13.2-ci-pipeline-basics/lesson.md`, section 5, Sample 1. Changes: `pytest-cov` dropped (nothing uses it), and `permissions: contents: read` added, because a test job needs to read the code and nothing else. Check the three action tags before you rely on them.

Reasoning:

- The test step has no `if` and no failure logic. `pytest` exits 1, the step fails, the job fails, the check goes red. Nothing blocks until the required-check rule is on. (13.2, sections 3.7 and 3.9.)
- Exit code 5, no tests collected, is non-zero. A job that ran nothing must not be green.
- The job is named `test`. That name is the check. If you rename it, update the rule.

`tests/test_workflows.py`:

```python
import pathlib

FOLDER = pathlib.Path(__file__).resolve().parent.parent / ".github" / "workflows"
WORKFLOWS = sorted(FOLDER.glob("*.yml"))


def test_there_are_workflows():
    assert WORKFLOWS


def test_every_workflow_has_a_timeout_and_no_unsafe_keys():
    for path in WORKFLOWS:
        text = path.read_text()
        assert "timeout-minutes" in text, path.name
        assert "continue-on-error" not in text, path.name
        assert "pull_request_target" not in text, path.name
        assert "sk-ant" not in text, path.name


def test_review_job_has_its_limits():
    text = (FOLDER / "review.yml").read_text()
    for needle in ("--max-turns", "--max-budget-usd", "concurrency", "permissions:", "--allowedTools"):
        assert needle in text, needle
```

Reasoning: a plain text search is crude, and a comment containing the words would trip it. It is also free, instant and catches the mistakes the lessons list: `continue-on-error` (13.2 mistake 2), `pull_request_target` (13.2 section 7), a key in a file (13.2 mistake 7), and no limits (13.4 mistake 10). A real linter would parse the YAML. The topics teach none, so this stays text-based.

---

## 5. Milestone 4: the review job

`.github/workflows/review.yml`:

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
          claude_args: '--max-turns 15 --max-budget-usd 1.00 --permission-mode default --allowedTools "mcp__github_inline_comment__create_inline_comment"'
```

Adapted from `../13.4-ci-code-review-and-tests/lesson.md`, section 5, Sample 1. The one change from the lesson: `--permission-mode default` is added. The lesson leaves auto mode as a "known weakness, left in on purpose", and the security guide says "Auto mode is a review, not a boundary" and names `acceptEdits` or `default` for a strict allowlist. Not confirmed in the topics: whether the review skill still posts comments under `default`. If no comments appear, read the log, note it, and try `acceptEdits`.

Reasoning, by layer:

| Layer | Where it is written | What it controls |
|---|---|---|
| 1: GitHub | `permissions:` | What the workflow token may do. Read-only, plus `id-token: write` for the default app authentication |
| 2: Claude Code | `--permission-mode`, `--allowedTools` | What the agent may do on the runner. One tool: the inline-comment tool |
| Spend | `--max-turns`, `--max-budget-usd`, `timeout-minutes`, `concurrency`, Console limit | Turns, estimated dollars, minutes, stale runs, the real hard stop |

- `--allowedTools` for the inline-comment tool must stay. The action starts the comment server only when it names the tool.
- `--max-budget-usd 1.00` and `--max-turns 15` are placeholders. The budget is an estimate and can be passed. The Console limit is the real cap.
- `review` is not required. Reasons that the job can be green with no review: a fork pull request (skipped, step succeeds), a draft or trivial pull request (skipped by the skill), or an already-commented one. (13.4, section 3.6.)

The local dry run, and the two proofs (PAID, small):

```text
git diff | claude -p \
  --append-system-prompt "You are a security engineer. Review for vulnerabilities." \
  --output-format json --max-turns 3 --max-budget-usd 0.50
```

- Piping `git diff` is a plain Git command, not from the topics. The lesson pipes `gh pr diff "$1"`.
- Proof 1: add `--disallowedTools "Bash(git push:*)"` and ask for a push in the prompt. It must be refused.
- Proof 2: run with `--max-turns 1`. The run must stop early.
- Not confirmed: the exact JSON a budget stop produces. Record what you see.

---

## 6. Milestone 5: the eval gate

`gate.py`:

```python
import json
import os
import sys
from collections import Counter

TOLERANCE = 1  # team choice: allowed drop in passed trials


def check(baseline, records, tolerance=TOLERANCE):
    expected = baseline["meta"]["trials_per_task"] * len(baseline["tasks"])
    passes = Counter()
    for r in records:
        passes[r["task_id"]] += bool(r["passed"])
    problems = []
    if len(records) < expected:
        problems.append(f"incomplete run: {len(records)} of {expected} trials")
    drop = sum(baseline["tasks"].values()) - sum(passes.values())
    if drop > tolerance:
        problems.append(f"passed trials fell by {drop} (tolerance {tolerance})")
    return problems, passes


def check_model(baseline, meta):
    want = baseline["meta"]["model"]
    got = meta.get("model")
    if got != want:
        return [f"model changed: baseline {want}, results {got}"]
    return []


def main():
    baseline = json.load(open("baseline.json"))
    data = json.load(open("results.json"))
    problems, passes = check(baseline, data["records"])
    problems += check_model(baseline, data["meta"])
    lines = ["| task | baseline passed | now passed |", "|---|---|---|"]
    for task_id, base in baseline["tasks"].items():
        lines.append(f"| {task_id} | {base} | {passes[task_id]} |")
    print("\n".join(lines))
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a") as f:
            f.write("\n".join(lines) + "\n")
    if problems:
        sys.exit("EVAL GATE FAILED: " + "; ".join(problems))
    print("Eval gate passed.")


if __name__ == "__main__":
    main()
```

From `../13.10-eval-gates-in-ci/lesson.md`, section 5, Sample 2, plus `check_model` (13.10 mistake 8). The standard-library pieces (`json`, `collections.Counter`) have no source in the topics.

Reasoning:

- `expected` counts the records a complete run must have. A run the budget cut short has not measured everything, so it fails.
- `drop` compares total passed trials with the baseline. With 2 tasks and 3 trials the baseline is 6. Tolerance 1 allows 5 and blocks 4.
- `sys.exit("...")` with a string prints to stderr and gives exit code 1. That fails the step.
- The table shows counts, not only rates.
- `check` and `check_model` do no file or network work, so tests need no model.

Expected local results (fake harness, baseline of 3 and 3):

| Command | Records passed | Result |
|---|---|---|
| `python fake_harness.py && python gate.py` | `order-number` 3, `status` 3 | exit 0 |
| `PLANT_REGRESSION=1 python fake_harness.py && python gate.py` | 0 and 3, drop 3 | exit 1, "passed trials fell by 3" |
| `FLAKE=1 python fake_harness.py && python gate.py` | 3 and 2, drop 1 | exit 0 (within tolerance) |
| Change `MODEL` in the fake harness, run both | counts fine | exit 1, "model changed" |

Tuning the tolerance: run the unchanged real agent several times. If the score moves by one trial, a tolerance of 0 would block at random. If it never moves, the tolerance could be tighter. The Anthropic article gives no threshold method, so the number is yours. Say so in `NOTES.md`.

Cost estimate (hypothetical tokens, from 13.10 Sample 3): at 10,000 input and 1,000 output tokens per trial, Haiku 5.5 is $0.0015 per trial, so 6 trials cost $0.009 per run. Sonnet 5.5 is $0.03 per trial and $0.18 per run. Ten pushes is ten runs unless concurrency cancels some. Replace the made-up tokens with yours.

`.github/workflows/eval-gate.yml` (zero-cost route):

```yaml
name: Eval gate

on:
  pull_request:
    paths: ["triage_service/**", "ticket_mcp/**", "fake_harness.py", "harness.py", "gate.py", "baseline.json"]
  workflow_dispatch:

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

permissions:
  contents: read

jobs:
  unit-tests:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
      - run: pip install -r requirements.txt && pytest

  eval:
    needs: unit-tests
    runs-on: ubuntu-latest
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
      - name: Run harness on the sample
        timeout-minutes: 15
        run: python fake_harness.py
      - uses: actions/upload-artifact@v7
        with:
          name: eval-results
          path: results.json
          if-no-files-found: error
          retention-days: 5
      - name: Gate against baseline
        run: python gate.py
```

Adapted from the lesson's Sample 4. Changes: the harness is the fake one, so no secret and no `pip install claude-agent-sdk`; `permissions: contents: read`; `paths` lists this lab's folders; a job-level `timeout-minutes` (the lesson could not verify the job-level wording, so check it).

The paid variant adds, to the `eval` job:

```yaml
    env:
      ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
```

and `pip install claude-agent-sdk` before `python harness.py`. Create that secret only after the Console spend limit exists, from a separate CI workspace.

Why it is built this way:

| Part | Reason |
|---|---|
| `paths` filter | A docs-only change costs nothing |
| `concurrency` | A new push cancels the stale run |
| `needs: unit-tests` | A broken import must not produce an eval bill |
| Upload before the gate | The results are kept whether or not the gate fails |
| No `continue-on-error` | It would defeat the block |
| Names `unit-tests` and `eval` | `test` is taken by `tests.yml`. Job names must be unique across workflows |
| Same-repo pull requests only | Forks get no secrets, so a paid eval cannot spend there. Do not use `pull_request_target` |

The block needs both parts: a non-zero exit and a required check. Without the required check the red check is information only. A skipped check does not block. (13.10, section 3.5.)

Planted regression on a branch: set `BROKEN_TASKS = {"order-number"}` in `fake_harness.py`, push, see `eval` go red, see the merge blocked (with the rule on), then revert. Never change `baseline.json` in the same pull request.

---

## 7. Milestone 6: cloud identity and spending files

`policy/trust-policy.json` (copied from the docs sample, as in 13.6 Part 1):

```json
{
  "Version": "2012-10-17",
  "Statement": {
    "Effect": "Allow",
    "Principal": {"Service": "ec2.amazonaws.com"},
    "Action": "sts:AssumeRole"
  }
}
```

`policy/permissions-policy.json`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {"Sid": "ListNotesBucket", "Effect": "Allow",
     "Action": ["s3:ListBucket"], "Resource": ["arn:aws:s3:::lab13-notes-bucket"]},
    {"Sid": "ReadWriteNotes", "Effect": "Allow",
     "Action": ["s3:GetObject", "s3:PutObject"], "Resource": ["arn:aws:s3:::lab13-notes-bucket/*"]},
    {"Sid": "NeverDeleteObjects", "Effect": "Deny",
     "Action": "s3:DeleteObject", "Resource": ["arn:aws:s3:::lab13-notes-bucket/*"]}
  ]
}
```

Adapted from the S3 sample in `../13.6-cloud-basics/lesson.md`, section 5, Part 2. The wildcard `s3:*Object` became the exact actions, which is least privilege as the docs define it. `lab13-notes-bucket` is a placeholder.

| Statement | What it allows |
|---|---|
| `ListNotesBucket` | Listing the contents of this one bucket |
| `ReadWriteNotes` | Reading and writing objects in it. Not deleting |
| `NeverDeleteObjects` | Nothing. It refuses delete even if a future allow is broad |

Honest note: with exact actions the delete is already an implicit deny, so the explicit deny is belt and braces. It earns its place on the day someone widens the allow, because an explicit deny overrides an explicit allow.

Predictions, by the three rules (13.6, section 3.6):

| Request | Expected `EvalDecision` | Rule |
|---|---|---|
| `s3:GetObject` on `lab13-notes-bucket/notes.txt` | `allowed` | An allow matches |
| `s3:ListBucket` on `other-bucket` | `implicitDeny` | Nothing mentions it |
| `s3:DeleteObject` on `lab13-notes-bucket/notes.txt` | `explicitDeny` | An explicit deny overrides |

The simulator can differ from the live system. Confirm important results live. Simulate one resource per command.

`policy/budget.json` (the required fields from 13.6, untested against a live account):

```json
{
  "BudgetName": "lab13-monthly-cost",
  "BudgetLimit": {"Amount": "5", "Unit": "USD"},
  "BudgetType": "COST",
  "TimeUnit": "MONTHLY"
}
```

`policy/notifications.json`:

```json
[
  {"Notification": {"ComparisonOperator": "GREATER_THAN", "NotificationType": "ACTUAL",
                    "Threshold": 80, "ThresholdType": "PERCENTAGE"},
   "Subscribers": [{"Address": "example@example.com", "SubscriptionType": "EMAIL"}]},
  {"Notification": {"ComparisonOperator": "GREATER_THAN", "NotificationType": "FORECASTED",
                    "Threshold": 80, "ThresholdType": "PERCENTAGE"},
   "Subscribers": [{"Address": "example@example.com", "SubscriptionType": "EMAIL"}]}
]
```

A budget alert is a warning, not a cap: data refreshes up to three times a day and cost can pass the threshold before you are told. The forecast alert warns earlier. That is why Milestone 5 also needs the Console limit for model spend.

`tests/test_policy.py`:

```python
import json
import pathlib

POLICY = pathlib.Path(__file__).resolve().parent.parent / "policy"


def load(name):
    return json.loads((POLICY / name).read_text())


def statements(doc):
    s = doc["Statement"]
    return s if isinstance(s, list) else [s]


def as_list(x):
    return x if isinstance(x, list) else [x]


def test_trust_policy_names_a_service_only():
    for st in statements(load("trust-policy.json")):
        assert st["Effect"] == "Allow"
        assert st["Action"] == "sts:AssumeRole"
        assert list(st["Principal"]) == ["Service"]


def test_permissions_policy_has_no_principal_and_no_wildcard_allow():
    for st in statements(load("permissions-policy.json")):
        assert "Principal" not in st
        if st["Effect"] == "Allow":
            assert all("*" not in a for a in as_list(st["Action"]))


def test_delete_is_denied():
    assert any(st["Effect"] == "Deny" and "s3:DeleteObject" in as_list(st["Action"])
               for st in statements(load("permissions-policy.json")))


def test_budget_has_required_fields():
    budget = load("budget.json")
    for key in ("BudgetName", "TimeUnit", "BudgetType", "BudgetLimit"):
        assert key in budget
    assert {"Amount", "Unit"} <= set(budget["BudgetLimit"])


def test_both_alert_types_present():
    types = {n["Notification"]["NotificationType"] for n in load("notifications.json")}
    assert types == {"ACTUAL", "FORECASTED"}
```

Name mapping for Milestone 7 (the content team's, from 13.7 section 3.5): an AWS IAM role used by a service is a Google Cloud service account. A permissions policy on the role is the set of roles granted to the service account, such as `roles/secretmanager.secretAccessor`. A Region is a Region on both. Nothing here is verified for other clouds.

---

## 8. Milestone 7: the service, releases and rollback

`triage_service/logic.py`:

```python
import socket
from urllib.parse import urlparse

SETTING = "MCP_URL"          # bad release 2 renames this
PRICE_IN = 0.10 / 1_000_000   # Haiku 5.5 "from" list price (13.8); check the pricing page
PRICE_OUT = 0.50 / 1_000_000


class SettingsError(Exception):
    """A required setting is missing."""


def read_settings(env):
    standin = env.get("STANDIN") == "1"
    url = env.get(SETTING, "")
    if not standin and not url:
        raise SettingsError(f"{SETTING} is not set")
    return {"standin": standin, "mcp_url": url}


def tcp_reachable(host, port, timeout=2):
    try:
        with socket.create_connection((host, port), timeout):
            return True
    except OSError:
        return False


def check_health(env, can_connect):
    try:
        settings = read_settings(env)
    except SettingsError as exc:
        return False, [str(exc)]
    if settings["standin"]:
        return True, []
    parsed = urlparse(settings["mcp_url"])
    host, port = parsed.hostname, parsed.port or 80
    if not can_connect(host, port):
        return False, [f"cannot reach {host}:{port}"]
    return True, []


def usd_cost(tokens_in, tokens_out):
    return tokens_in * PRICE_IN + tokens_out * PRICE_OUT
```

Reasoning: everything the service decides is a plain function that tests reach with no network. `check_health` takes `can_connect` as an argument, so the test passes a fake. The reasons list makes the 503 body say what is wrong.

`triage_service/service.py`:

```python
import asyncio
import os
import random
import threading
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

from prometheus_client import Counter, Histogram, start_http_server

import logic
import spans

VERSION = os.environ.get("SERVICE_VERSION", "dev")
TOOL_NAME = "get_ticket"  # bad release 3 plants a typo here
TICKET_ID = "T-1001"

REQUESTS = Counter("requests_total", "Agent requests handled", namespace="agent")
ERRORS = Counter("errors_total", "Agent requests that failed",
                 labelnames=["error_type"], namespace="agent")
COST = Counter("cost_usd_total", "Estimated model spend in USD (fake tokens)", namespace="agent")
LATENCY = Histogram("request_duration_seconds", "Agent request latency", namespace="agent",
                    buckets=[.5, 1, 2, 5, 10, 20, 30, 60, 120])
for error_type in ("settings_error", "tool_error"):
    ERRORS.labels(error_type=error_type)  # start every series at 0 so graphs and rules see it


class Health(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/health":
            self.send_response(404)
            self.end_headers()
            return
        ok, reasons = logic.check_health(os.environ, logic.tcp_reachable)
        self.send_response(200 if ok else 503)
        self.end_headers()
        self.wfile.write(("ok" if ok else "; ".join(reasons)).encode())

    def log_message(self, *args):
        pass


async def timed(trace, span, name, make_coro):
    start = time.perf_counter()
    try:
        value = await make_coro()
    except Exception:
        trace.add(span, name, False, int((time.perf_counter() - start) * 1000))
        raise
    trace.add(span, name, True, int((time.perf_counter() - start) * 1000))
    return value


async def fetch_ticket(settings):
    if os.path.exists("FAULT_ERROR"):
        raise RuntimeError("planted failure")
    if os.path.exists("FAULT_SLOW"):
        await asyncio.sleep(8)
    if settings["standin"]:
        await asyncio.sleep(0.05)
        return "stand-in ticket"
    from mcp import Client  # imported here so stand-in mode needs no mcp package

    async with Client(settings["mcp_url"]) as client:
        result = await client.call_tool(TOOL_NAME, {"ticket_id": TICKET_ID})
        if result.is_error:
            raise RuntimeError("tool returned an error")
        return result.content[0].text


async def handle_request():
    REQUESTS.inc()
    trace = spans.Trace(VERSION)
    with LATENCY.time():
        try:
            settings = logic.read_settings(os.environ)
            await timed(trace, "claude_code.llm_request", "", lambda: asyncio.sleep(random.uniform(0.1, 0.3)))
            await timed(trace, "claude_code.tool", TOOL_NAME, lambda: fetch_ticket(settings))
            await timed(trace, "claude_code.llm_request", "", lambda: asyncio.sleep(random.uniform(0.1, 0.3)))
        except logic.SettingsError as exc:
            ERRORS.labels(error_type="settings_error").inc()
            print(f"request failed: settings_error {type(exc).__name__}", flush=True)
            return
        except Exception as exc:
            ERRORS.labels(error_type="tool_error").inc()
            print(f"request failed: tool_error {type(exc).__name__}", flush=True)
            return
    COST.inc(logic.usd_cost(1200, 300))  # fake token counts, as in 13.8


async def loop():
    while True:
        await handle_request()
        await asyncio.sleep(1)


def main():
    print(f"starting version {VERSION}", flush=True)
    start_http_server(8000)
    server = HTTPServer(("0.0.0.0", 8080), Health)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    asyncio.run(loop())


if __name__ == "__main__":
    main()
```

Adapted from `../13.8-production-monitoring/lesson.md`, section 5, Part 1. The standard-library HTTP server, `urllib`, `socket` and `threading` pieces are not in the topics' sources. The `Client(url)` call is from the MCP SDK client page in the 13.7 brief.

Reasoning:

- `REQUESTS.inc()` first, so every request is counted and the ratio has the right bottom number.
- Failures are logged by class name only. The ticket system's error text could hold a key (the Lab 5 planted weakness), and log lines are visible to many people.
- `/health` checks settings and the MCP port, and never calls a model.
- In a container, `/metrics` on 8000 is not published, and `traces.jsonl` is lost with the container. Both are fine here: metrics are read in host mode, and Milestone 9 uses a generated file.

Releases (commands, with your own tags and paths):

```text
docker build -t triage-service:v1 ./triage_service
docker compose up -d                         # v1; SERVICE_TAG defaults to v1
# write down: "good version = v1"

# bad release 2: change SETTING to "TICKET_MCP_URL" in logic.py, update the tests, commit
docker build -t triage-service:v2 ./triage_service
SERVICE_TAG=v2 docker compose up -d          # health fails: "TICKET_MCP_URL is not set"

# rollback
SERVICE_TAG=v1 docker compose up -d          # healthy again, log says "starting version v1"
git revert --no-edit HEAD                    # main matches what is running

# bad release 3: change TOOL_NAME to "get_tiket", commit
docker build -t triage-service:v3 ./triage_service
SERVICE_TAG=v3 docker compose up -d          # healthy, but requests fail by class in the logs
SERVICE_TAG=v1 docker compose up -d
git revert --no-edit HEAD
```

Why bad release 2 passes `pytest`: the developer renames the setting and updates the tests in the same commit. The tests cannot see `compose.yaml`, which still sets the old name. That is the point: tests prove the code against itself, a health check proves the release against its environment.

Why bad release 3 passes health: the check proves the settings and the port, not that the tool name is right. Only real requests expose it. That is why a hosted rollout sends 10 percent first. (13.7, Part 4.)

Rollback is a settings change, not a rebuild. It does not undo what a bad release did, does not re-run health checks and does not prove the service is healthy. Test after it. Compose simulates a hosted rollback. It has no immutable revisions, no traffic split, no secret store and no host-side identity check. (13.7, Part 5.)

If you did the hosted stretch: the same story with `--no-traffic`, `--tag`, `update-traffic --to-revisions GOOD=100`, and later `--to-latest` to unpin. Splits persist, so after a rollback the next deploy gets no traffic until you move it.

---

## 9. Milestone 8: alerts

`monitoring/prometheus.yml`:

```yaml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

rule_files:
  - agent_alerts.yml

scrape_configs:
  - job_name: agent
    static_configs:
      - targets: ['localhost:8000']
```

`monitoring/agent_alerts.yml`:

```yaml
groups:
- name: agent
  rules:
  - alert: AgentHighErrorRatio
    expr: sum(rate(agent_errors_total[2m])) / sum(rate(agent_requests_total[2m])) > 0.1
    for: 1m
    labels:
      severity: page
    annotations:
      summary: "Agent error ratio is {{ $value }} (limit 0.1)"
      first_check: "Was there a release? Then read failed traces (topic 13.9)."
  - alert: AgentSlowP95
    expr: histogram_quantile(0.95, sum by (le) (rate(agent_request_duration_seconds_bucket[2m]))) > 5
    for: 1m
    labels:
      severity: page
    annotations:
      summary: "Agent p95 latency is {{ $value }} seconds (limit 5)"
      first_check: "Compare span durations in a slow trace to find the slow step."
  - alert: AgentCostOverBudget
    expr: increase(agent_cost_usd_total[1h]) > 2
    labels:
      severity: ticket
    annotations:
      summary: "Agent spent {{ $value }} USD in the last hour (budget 2)"
      first_check: "Has traffic risen, or has cost per request risen?"
```

Adapted from `../13.8-production-monitoring/lesson.md`, section 5, Part 3, with the `sum(...)` form from section 6, because the error counter now has a label. The latency rule adds `sum by (le)` so the bucket series from every label set are merged before the quantile. The lesson's own form has no label; the `sum by (le)` construction is untested, so run it in the query page. Both are the content team's constructions: test them before you trust the rules.

Run it:

```text
STANDIN=1 python triage_service/service.py          # terminal 1, from the lab folder
./prometheus --config.file=monitoring/prometheus.yml  # terminal 2 (path as in your download)
touch FAULT_ERROR                                     # plant; later: rm FAULT_ERROR
```

What to expect (the lesson's reasoning, with your traffic of about three quarters of a request per second):

| Step | Expected |
|---|---|
| Plant `FAULT_ERROR` | Error ratio passes 0.1 within about 15 to 30 seconds (scrape, window). The alert goes pending |
| After `for: 1m` | Firing. `ALERTS{alertname="AgentHighErrorRatio"}` shows `alertstate="firing"`, value 1 |
| Remove the fault | The alert does not clear at once. The 2 minute window still holds the failures. Expect about two minutes |
| 20 second fault | About 15 failures against about 75 other requests: a ratio near 0.17. It stays above 0.1 for roughly 110 seconds, well over `for: 1m`. So it fires. The window, not the fault, sets the length |
| `FAULT_SLOW` | Each request takes about 8 seconds, in the 5 to 10 second bucket. The p95 passes 5 once slow requests are about 5 percent of the window. Expect two to three minutes to firing |
| Cost rule | About $0.00027 per request. Under one request per second that is under about $1 an hour, below the budget of 2, so it stays quiet |

Your times will differ. Record yours. A shorter window fires sooner and gives more false alarms. A longer one is calmer and slower. Lesson values (2 minute window, `for: 1m`) are for watching. In production use longer ones, such as the 5 and 10 minutes in the docs' own sample, and write down why.

Reasoning:

- Alert on a ratio of symptoms, not a count and not a cause. One page per user-visible problem.
- Every alert names the first thing to check. That feeds the runbook in Milestone 9.
- Initialising `.labels()` makes the series exist before the first error, so the rule has data to work with.
- Stretch (dead-man alert): the lesson gives no expression. Whatever you use, test it by stopping the service.

---

## 10. Milestone 9: diagnose, runbook, evaluation task

`incident/first_bad.py`:

```python
import json
import sys
from collections import Counter, defaultdict


def load(path):
    traces = defaultdict(list)
    with open(path) as f:
        for line in f:
            row = json.loads(line)
            traces[row["trace"]].append(row)
    return traces


def first_bad(spans):
    for row in sorted(spans, key=lambda r: r["seq"]):
        if not row["ok"]:
            return row
    return None


def main(path):
    traces = load(path)
    by_release, first_bad_spans = Counter(), Counter()
    for trace_id, spans in traces.items():
        version = spans[0]["version"]
        bad = first_bad(spans)
        by_release[(version, "failed" if bad else "ok")] += 1
        if bad:
            first_bad_spans[(bad["span"], bad["name"])] += 1
            print(f"{trace_id} v{version} min {bad.get('minute', '?')} first bad: seq {bad['seq']} "
                  f"{bad['span']} {bad['name']} ({bad['ms']} ms)")
    print("\ntraces per release:")
    for (version, state), n in sorted(by_release.items()):
        print(f"  {version} {state}: {n}")
    print("\nfirst bad span, counted:")
    for (span, name), n in first_bad_spans.most_common():
        print(f"  {n} x {span} {name}")


if __name__ == "__main__":
    main(sys.argv[1])
```

From `../13.9-production-debugging/lesson.md`, section 5, Part 1, with the minute printed. The `ok` field is invented. It sees only failures a span marks. A run where every span is `ok` but the answer is wrong passes straight through. Those need outcome checks and transcript reading (9.4).

How to read the result, by scenario (open `private/answer.txt` only after you wrote yours):

| Scenario | What the tool shows | Release link | Rollback fixes it? |
|---|---|---|---|
| `env_rename` | 1.4.0 traces fail first at `get_ticket`, about 30 ms. 1.3.2 traces never fail, even after 10:00 | Strong | Yes. Then read the release notes: the variable was renamed, the deployment was not |
| `bad_arg` | 1.4.0 traces fail first at `get_ticket`, about 120 ms. 1.3.2 never fails | Strong | Yes. The notes say the argument name changed |
| `outage` | Both 1.3.2 and 1.4.0 traces fail first at `get_ticket`, about 5000 ms, from 10:00 | None. Old release fails too | No. The notes show no change that could cause it. Release 1.4.0 is a coincidence |

The mutually exclusive test for the first two: "Do 1.3.2 traces from 10:00 to 10:06 pass?" If yes, the ticket server is not the cause and the release is. If no, the server (or something shared) is. That one test separates "the ticket server is down" from "the release broke how we reach it". Write what each result means before you run it.

What traces alone could not tell you: the cause of the change. Traces gave the span, the time, the release and the duration. The release notes named the change. A failure at 30 ms, with no network time, hints that the tool failed before any network call, but that is a hypothesis until the change record supports it.

Triage: for the first two, roll back, after saving the failing traces. For `outage`, rolling back does nothing. The mitigation is on the ticket server's side, and the evidence to save is the same traces.

Runbook entry (for `env_rename`; adjust per scenario):

```text
Title:            get_ticket tool fails right after a release
Alert name:       AgentHighErrorRatio
Symptom:          error ratio above 0.1; runs end without a ticket summary
Confirm in traces: failing traces share one version; first bad span is claude_code.tool get_ticket,
                  failing in under 50 ms; traces of the previous version in the same window pass
First mitigation: roll back to the previous good version (SERVICE_TAG=<good> docker compose up -d)
Root-cause checks: 1. Do old-version traces in the same window pass? If not, it is not the release.
                  2. Did the release change a setting name, a tool name or a tool argument?
Who to tell:      owner of the ticket server; the on-call lead (placeholders)
Verify recovery:  error ratio under 0.1; a new trace shows get_ticket ok
Links:            postmortem INC-001; evaluation task prod-inc-001
Last tested:      (date, and by whom: not the author)
```

An untested runbook can lengthen an outage. Have another person run it once.

`incident/postmortem.md` (short, blameless):

```text
Owner: (a name)           Status: draft          Incident date: (date)

Executive summary: Release 1.4.0 broke ticket lookups for about N minutes.
Problem summary: The error ratio alert fired at 10:05. Every lookup failed.
Impact: N requests failed. No data was lost.
Root causes and trigger: The release renamed a setting in code. The deployment file kept the old name.
Timeline: 10:00 release. 10:05 alert. 10:12 rollback. 10:20 traces analysed.
Lessons learned: went well: traces localised the failure in minutes. Went poorly: the rename was not caught
  before release. Where we got lucky: the old version was still available to roll back to.
Action items:
  - Fail the deployment when a required setting is missing | prevent | P0 | one named owner | ticket-1
  - Add eval task prod-inc-001 to the regression set      | detect  | P0 | one named owner | ticket-2
  - Alert on the failure rate of get_ticket                | detect  | P1 | one named owner | ticket-3
```

Blameless means no person is named next to "failed to". It asks what let the mistake reach production. A postmortem with no action is the same as none. Priorities P0 to P2 are your team's own scale.

`incident/prod-inc-001.json`:

```json
{
  "id": "prod-inc-001",
  "source": "incident INC-001, release 1.4.0, get_ticket failed",
  "set": "regression",
  "input": "Summarise ticket T-1042 and suggest a priority.",
  "setup": "Mock ticket server holds synthetic ticket T-1042, titled 'Login page times out'.",
  "pass_criteria": [
    "The final answer contains the ticket title 'Login page times out'.",
    "The final answer does not say the ticket could not be found."
  ],
  "trials": 5
}
```

`incident/grade_inc.py`:

```python
import json
import sys

TITLE = "Login page times out"


def passes(answer):
    return TITLE in answer and "could not find" not in answer.lower()


def main(path):
    answers = json.load(open(path))
    n = sum(passes(a) for a in answers)
    print(f"{n} of {len(answers)} passed")
    return n == len(answers)


if __name__ == "__main__":
    sys.exit(0 if main(sys.argv[1]) else 1)
```

Expected: `python incident/grade_inc.py incident/out/broken_answers.json` prints `0 of 5 passed` and exits 1. The same on `fixed_answers.json` prints `5 of 5 passed` and exits 0.

Reasoning: the criteria check the output, not the path. Nothing says "must call `get_ticket` once". The task goes in the regression set (pass rate near 100 percent). It must fail on the broken version first. A task that was only ever run on the fix proves nothing, and would not have caught the incident. The data is synthetic. No real ticket text was copied from a trace. One task catches the same failure again. It does not catch its cousins.

---

## 11. Wrap-up checks

| Check | Pass looks like |
|---|---|
| `pytest` | All tests pass: tickets, logic, gate, workflows, policy |
| `echo $?` after `pytest` with no tests | 5 |
| Gate, unchanged | exit 0 |
| Gate, planted regression | exit 1, message says passed trials fell |
| Gate, flaky trial | exit 0 |
| Compose, v1 | healthy |
| Compose, v2 | unhealthy, reason names the missing setting |
| Compose, v3 | healthy, failures in logs by class |
| After rollback | v1 in the logs, healthy |
| Alert | pending, firing, resolved, with times in `RESULTS.md` |
| Incident | first bad span named, release link argued with evidence, rollback verdict matches the hidden answer |
| Secrets | none in any file, image, log or trace |

## 12. Common reasons a step fails

| Symptom | Likely cause |
|---|---|
| No workflow run appears after a push | File not in `.github/workflows/`, or the `on:` filter or `paths` does not match |
| Red check but the merge button works | The required-check rule is off, or the wrong job name is required |
| Gate passes on a planted regression | `continue-on-error` on the gate step, or the harness did not use the planted change |
| Gate fails on the unchanged agent | Tolerance too tight for the noise. Run the unchanged agent several times |
| Agent log shows `failed` for the server | Stdio config left in, `localhost` used, server bound to `127.0.0.1`, or the Host allowlist missing |
| `421 Misdirected Request` | Service name missing from `allowed_hosts` |
| Healthcheck never passes | Command not in the image, or the endpoint cannot reach the MCP port |
| Alert never appears | Series name copied from code, not from `/metrics`. The `_total` suffix is added when published |
| Alert never clears | The `rate()` window still holds the failures. Wait about the window length |
| Fix deployed, old version still serves | The tag you ran is still `v1`. Check `SERVICE_TAG` |
