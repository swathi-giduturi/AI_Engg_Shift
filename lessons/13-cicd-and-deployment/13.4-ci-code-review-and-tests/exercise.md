Not run by the content team - `check_offline.py` and its fixtures were not executed against the reference solution; if a check fails, compare against the rule table and the current docs.

# 13.4 Solo exercise — a guardrail auditor and a safe reader for agent output

**Goal.** Write a small Python tool, from a blank file, that does two jobs for an agent pipeline:

1. **Audit a workflow file.** Read a GitHub workflow YAML file and report every place where it breaks the lesson's guardrails: permissions, tools, limits, secrets and the checks that make a review actually post.
2. **Read agent output safely.** Take the raw `structured_output` string that the action hands to a later step, and return a short, validated list of proposed tests, or an empty list. The agent's output is untrusted text.

**Why this exercise.** The lab had you run a pipeline. Here you write the code that guards one. A reviewer who audits the pipeline file before it runs, and a step that never trusts the model's output, are the human-in-the-loop and least-privilege guardrails from JD line R5.

**Time:** about 2 hours for Parts 1 to 3, plus about 1 hour for the Parts 4 and 5 added in 2026-11 (deepening).

**Cost:** none. No API calls, no GitHub, no key, no network. All data is synthetic.

**Code quality target:** learning prototype, but written as if a teammate must read it.

---

## Setup

Use the virtual environment from the lab (or make a new one). Install one dependency:

```bash
pip install pyyaml
```

Create a new folder `audit/` with an empty file `workflow_audit.py`. Save the check kit below as `check_offline.py` in the same folder. Do not read `solution.md` until you have graded yourself with `rubric.md`.

---

## What to build

All code goes in `workflow_audit.py`. Use only the standard library and `pyyaml`.

### Part 1 — `audit_workflow(path)`

`audit_workflow(path)` reads the YAML file at `path` and returns a list of findings. Each finding is a dictionary with the keys `"code"`, `"where"` (a job id, or `"workflow"`) and `"severity"` (`"error"` or `"warn"`).

Report these codes. Every rule comes from `lesson.md`.

| Code | Report it when | Severity |
|---|---|---|
| `RISKY_TRIGGER` | the workflow is triggered by `pull_request_target` or `workflow_run` | error |
| `NO_CONCURRENCY` | there is no top-level `concurrency` mapping with `cancel-in-progress` set to true | error |
| `NO_PERMISSIONS` | a job has no `permissions` block and the workflow has none either | error |
| `WRITE_PERMISSION` | the effective permissions give `write` to anything except `id-token` | error |
| `NO_TIMEOUT` | a job has no `timeout-minutes` | error |
| `NO_FALLBACK` | a step's `if:` reads `structured_output` without an `\|\|` fallback | error |
| `OLD_SYNTAX` | an action step uses `@beta`, or its inputs include `direct_prompt` or `mode` | error |
| `HARDCODED_KEY` | an action step's `anthropic_api_key` input is not a `secrets.` reference | error |
| `SHOW_FULL_OUTPUT` | an action step turns `show_full_output` on | error |
| `NO_MAX_TURNS` | an action step's `claude_args` has no `--max-turns` | error |
| `NO_BUDGET` | an action step's `claude_args` has no `--max-budget-usd` | error |
| `BROAD_TOOL` | the `--allowedTools` list holds bare `Write`, bare `Bash`, or a rule starting `Bash(git:` | error |
| `NO_COMMENT_FLAG` | the prompt calls `/code-review:code-review` without `--comment` | error |
| `NO_COMMENT_TOOL` | the prompt has `--comment`, but `--allowedTools` does not name `mcp__github_inline_comment__create_inline_comment` | error |
| `AUTO_MODE` | an action step has no `--permission-mode` | warn |

"An action step" means a step whose `uses:` starts with `anthropics/claude-code-action@`. A job's effective permissions are its own `permissions` block if it has one, otherwise the workflow's block.

### Part 2 — `read_proposals(raw)`

`read_proposals(raw)` takes the string (or `None`) from `steps.<id>.outputs.structured_output` and returns a list of proposals. Each proposal is a dictionary with exactly the keys `path`, `reason` and `code`.

- `None`, an empty string, or only whitespace gives an empty list. (This is a skipped run. It must not be an error.)
- Text that is not valid JSON raises `ValueError`. JSON that is not an object also raises `ValueError`.
- If `has_proposals` is not true, or `tests` is not a list, return an empty list.
- Return at most 3 proposals, taking the first valid ones in order.
- Drop (do not raise for) any item that is not a dictionary, has a missing or empty `path`, `reason` or `code`, or has a non-string value for any of them.
- Drop any item whose `path` is not safe: it must be a relative path that starts with `tests/`, ends with `.py`, has no `..` part and no backslash.
- Drop any item whose `code` is longer than 5000 characters.
- Drop extra keys from the items you keep.

### Part 3 — a command-line entry point

`python workflow_audit.py FILE.yml` prints one line per finding in the form `severity code where`, and exits with code 1 if any finding has severity `error`, otherwise 0. Warnings alone do not fail.

### Part 4 — `audit_extra(path)`: rules for the deepened lesson (added 2026-11, deepening)

Add `audit_extra(path)` to `workflow_audit.py`. It reads the same kind of file and returns findings in the same form (`code`, `where`, `severity`). It is a separate function on purpose: do not change what `audit_workflow` returns, because `check_offline.py` pins its results. Do not add these codes to the command line.

| Code | Report it when | Severity | Lesson |
|---|---|---|---|
| `OIDC_NO_ID_TOKEN` | an action step has `use_bedrock`, `use_vertex` or `use_foundry` set to true (the string `"true"` or a YAML true), and the job's effective permissions do not give `id-token: write` | error | 3.16, mistake 18 |
| `OLD_MODEL_ID` | an action step's `--model` value contains `20250805` (the old ID from the older cloud-providers file) | error | 3.16, mistake 19 |
| `NO_MODEL_PIN` | an action step has no `--model` flag | warn | 6 and 3.16 |
| `GITHUB_TOKEN_PASSED` | an action step's `github_token` input contains `secrets.GITHUB_TOKEN` | warn | 3.13 |
| `NO_DRAFT_GUARD` | the workflow is triggered by `pull_request`, and a job runs an action step whose prompt calls `/code-review:code-review`, and the job's own `if:` does not mention `draft` | warn | Sample 4, 3.14 |

"Effective permissions" is defined as in Part 1. A workflow-level `permissions: write-all` includes `id-token: write`. Use the helper functions you already wrote for Part 1; do not copy the YAML parsing again.

### Part 5 — `review_quality.py`: measure a reviewer (added 2026-11, deepening)

Create a second module, `review_quality.py`, with two pure functions. They read nothing from disk and call nothing. They follow lesson section 3.10 (team advice) and section 3.11.

**`score_review(known_bugs, findings, tolerance=2)`**

- `known_bugs` is a list of dictionaries with `file` and `line`. `findings` is a list of dictionaries with `file` and `line` (and maybe more keys).
- Go through `findings` in order. A finding matches the first not yet matched known bug in the same file whose line is within `tolerance` lines of the finding's line. A bug can be matched once. A finding that matches nothing is a false positive, including a second finding on a bug that is already matched.
- Return a dictionary with the keys `true`, `false_positives`, `misses`, `precision` and `recall`.
- `precision` is true findings divided by all findings, or `None` when there are no findings. `recall` is true findings divided by known bugs, or `None` when there are no known bugs.
- Do not change the lists or dictionaries you are given.

**`check_cap(findings, max_total=5, max_nits=3)`**

- Each finding is a dictionary with `file`, `line` and `severity`.
- Return a sorted list of unique problem codes, empty when there is none: `TOO_MANY` (more than `max_total` findings), `TOO_MANY_NITS` (more than `max_nits` findings with severity `"Nit"`), `NO_LOCATION` (a finding whose `file` is not a string, or is empty or only whitespace, or whose `line` is not an integer of 1 or more; a boolean is not an integer here), `BAD_SEVERITY` (a severity that is not `"Important"` or `"Nit"`).

---

## Constraints

- No network access and no API calls. The tool only reads files and strings.
- Never write a real key into a file. The fixtures use made-up values only.
- Do not use regular expressions on the whole YAML text to find problems. Parse the YAML first and check the parsed structure.
- Parse `claude_args` as command-line words (the standard library has a tool for splitting a string the way a shell does). Do not search it with `in` for a flag name, because that matches inside other text such as the JSON schema.
- Keep the audit rules, the YAML reading and the printing in separate functions.
- A message or finding must never contain the value of a key or a secret.

## Hints

- Print what `yaml.safe_load` returns for a tiny file with `on:` in it before you write the trigger rule. Look at the key you get. Your rule must work for `on` written as a string, a list or a mapping.
- `claude_args` can be a single-quoted string or a `|` block. Both give you one string.
- A flag's value is the next word, unless the next word is another flag.
- `--allowedTools` holds a comma-separated list. In the fixtures no rule contains a comma inside its brackets.

---

## How to check it works

Save this as `check_offline.py` and run `python check_offline.py`. Every line must start with `PASS`.

```python
"""Offline checks for the 13.4 exercise. No network, no API."""
import json
import os
import subprocess
import sys
import tempfile

from workflow_audit import audit_workflow, read_proposals

GOOD_TESTS_JOB = """\
name: Propose tests
on:
  pull_request:
    types: [opened, synchronize, ready_for_review, reopened]
concurrency:
  group: tests-${{ github.event.pull_request.number }}
  cancel-in-progress: true
jobs:
  propose-tests:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read
      pull-requests: read
      id-token: write
    steps:
      - uses: actions/checkout@v6
        with:
          fetch-depth: 1
      - name: Propose
        id: tests
        uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: |
            Propose at most 3 new tests for the changed files.
          claude_args: |
            --max-turns 8 --max-budget-usd 1.00 --permission-mode dontAsk --allowedTools "Read,Glob,Grep" --disallowedTools "Edit,Write,Bash" --json-schema '{"type":"object","properties":{"has_proposals":{"type":"boolean"}},"required":["has_proposals"]}'
      - name: Show
        if: fromJSON(steps.tests.outputs.structured_output || '{}').has_proposals == true
        run: echo done
"""

SAMPLE_1 = """\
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
"""

BAD_A = """\
name: Everything wrong
on: [pull_request_target]
jobs:
  assist:
    runs-on: ubuntu-latest
    steps:
      - uses: anthropics/claude-code-action@beta
        with:
          anthropic_api_key: not-a-real-key-123
          show_full_output: true
          prompt: "Fix everything"
          claude_args: '--allowedTools "Write,Bash"'
"""

BAD_B = """\
name: Review that cannot post
on:
  pull_request:
    types: [opened]
concurrency:
  group: x
  cancel-in-progress: true
jobs:
  review:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read
      pull-requests: write
      id-token: write
    steps:
      - id: r
        uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: "/code-review:code-review owner/repo/pull/1"
          claude_args: '--max-turns 5 --max-budget-usd 1.00 --permission-mode default --allowedTools "mcp__github_inline_comment__create_inline_comment,Bash(git:*)"'
      - name: Use result
        if: fromJSON(steps.r.outputs.structured_output).has_proposals == true
        run: echo hi
"""

BAD_C = """\
name: Comment flag but no tool
on:
  pull_request:
    types: [opened]
concurrency:
  group: y
  cancel-in-progress: true
jobs:
  review:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    permissions:
      contents: read
    steps:
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: "/code-review:code-review --comment owner/repo/pull/1"
          claude_args: '--max-turns 5 --max-budget-usd 1.00 --permission-mode default'
"""

results = []


def check(name, condition, detail=""):
    results.append(condition)
    print(("PASS " if condition else "FAIL ") + name + ("" if condition else f"  -> {detail}"))


def codes_for(text):
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "wf.yml")
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
        return {f["code"] for f in audit_workflow(path)}, audit_workflow(path)


# ---- Part 1: the audit
got, findings = codes_for(GOOD_TESTS_JOB)
check("1a clean workflow gives no findings", got == set(), got)

got, findings = codes_for(SAMPLE_1)
check("1b Sample 1 gives exactly AUTO_MODE", got == {"AUTO_MODE"}, got)
check("1c AUTO_MODE is a warning", all(f["severity"] == "warn" for f in findings), findings)

want = {"RISKY_TRIGGER", "NO_PERMISSIONS", "NO_TIMEOUT", "NO_CONCURRENCY", "OLD_SYNTAX",
        "HARDCODED_KEY", "SHOW_FULL_OUTPUT", "NO_MAX_TURNS", "NO_BUDGET", "BROAD_TOOL", "AUTO_MODE"}
got, findings = codes_for(BAD_A)
check("1d BAD_A finds every planted problem", got == want, f"missing {want - got}, extra {got - want}")
check("1e findings carry a job id or 'workflow'", all(f["where"] in ("workflow", "assist") for f in findings), findings)

got, _ = codes_for(BAD_B)
check("1f BAD_B", got == {"NO_COMMENT_FLAG", "WRITE_PERMISSION", "BROAD_TOOL", "NO_FALLBACK"}, got)

got, _ = codes_for(BAD_C)
check("1g BAD_C finds the missing comment tool only", got == {"NO_COMMENT_TOOL"}, got)

secret_free = all("not-a-real-key-123" not in json.dumps(f) for f in codes_for(BAD_A)[1])
check("1h findings never echo the key value", secret_free)

# ---- Part 2: read_proposals
def item(path="tests/test_a.py", reason="r", code="def test_a():\n    assert True\n"):
    return {"path": path, "reason": reason, "code": code}


def raw(tests, flag=True):
    return json.dumps({"has_proposals": flag, "tests": tests})


check("2a None gives []", read_proposals(None) == [])
check("2b empty and blank strings give []", read_proposals("") == [] and read_proposals("  \n") == [])
check("2c has_proposals false gives []", read_proposals(raw([item()], flag=False)) == [])
check("2d one good item is kept", read_proposals(raw([item()])) == [item()])
check("2e at most 3 returned", len(read_proposals(raw([item(f"tests/test_{i}.py") for i in range(5)]))) == 3)

try:
    read_proposals("not json")
    check("2f invalid JSON raises ValueError", False, "no exception")
except ValueError:
    check("2f invalid JSON raises ValueError", True)

try:
    read_proposals("[]")
    check("2g non-object JSON raises ValueError", False, "no exception")
except ValueError:
    check("2g non-object JSON raises ValueError", True)

bad_paths = ["../evil.py", "/etc/x.py", "src/shop/pricing.py", "tests/../src/x.py",
             "tests\\x.py", "tests/test_a.txt", "tests"]
kept = read_proposals(raw([item(p) for p in bad_paths]))
check("2h unsafe paths are dropped", kept == [], kept)

broken = [{"path": "tests/a.py", "reason": "r"}, "text", 5, item(code=""), item(reason=3)]
check("2i malformed items are dropped, not raised", read_proposals(raw(broken)) == [])

check("2j oversized code is dropped", read_proposals(raw([item(code="x" * 5001)])) == [])
check("2k a bad item does not use up a slot",
      len(read_proposals(raw([item("../x.py")] * 3 + [item("tests/ok.py")]))) == 1)

extra = dict(item(), secret="x")
check("2l extra keys are removed", read_proposals(raw([extra])) == [item()])
check("2m tests not a list gives []", read_proposals(json.dumps({"has_proposals": True, "tests": "x"})) == [])

# ---- Part 3: the command line
with tempfile.TemporaryDirectory() as folder:
    for name, text, expected in [("good.yml", GOOD_TESTS_JOB, 0), ("sample1.yml", SAMPLE_1, 0), ("bad.yml", BAD_A, 1)]:
        path = os.path.join(folder, name)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
        done = subprocess.run([sys.executable, "workflow_audit.py", path], capture_output=True, text=True)
        check(f"3 {name} exits {expected}", done.returncode == expected, done.returncode)
    done = subprocess.run([sys.executable, "workflow_audit.py", path], capture_output=True, text=True)
    check("3 output lines look like 'severity code where'",
          all(len(line.split()) == 3 for line in done.stdout.strip().splitlines()) and done.stdout.strip() != "",
          done.stdout)

print(f"\n{sum(results)} of {len(results)} checks passed")
sys.exit(0 if all(results) else 1)
```

A second, smaller check: run your tool on `buggy-review.yml` from `debug.md` once you have saved it. It should list several errors.

### Checks for Parts 4 and 5 (added 2026-11, deepening)

Save this as `check_extra.py` in the same folder and run `python check_extra.py`. It needs `workflow_audit.py` (with `audit_extra`) and `review_quality.py`. Every line must start with `PASS`.

```python
"""Offline checks for Parts 4 and 5 of the 13.4 exercise. No network, no API."""
import copy
import os
import sys
import tempfile

from workflow_audit import audit_extra
from review_quality import check_cap, score_review

BEDROCK_OK = """\
name: Claude PR Action
permissions:
  contents: write
  pull-requests: write
  issues: write
  id-token: write
on:
  issue_comment:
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
"""

NO_ID_TOKEN = BEDROCK_OK.replace("  id-token: write\n", "")
OLD_AND_GHTOKEN = (BEDROCK_OK
                   .replace("--model us.anthropic.claude-sonnet-4-6",
                            "--model anthropic.claude-4-0-sonnet-20250805-v1:0")
                   .replace("${{ steps.app-token.outputs.token }}", "${{ secrets.GITHUB_TOKEN }}"))
WRITE_ALL = BEDROCK_OK.replace("  contents: write\n  pull-requests: write\n  issues: write\n  id-token: write\n",
                               "")
WRITE_ALL = WRITE_ALL.replace("permissions:\n", "permissions: write-all\n")

REVIEW_PLAIN = """\
name: Code Review
on:
  pull_request:
    types: [opened, synchronize, ready_for_review, reopened]
jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: "/code-review:code-review --comment ${{ github.repository }}/pull/${{ github.event.pull_request.number }}"
          claude_args: '--max-turns 15 --allowedTools "mcp__github_inline_comment__create_inline_comment"'
"""
REVIEW_GUARDED = (REVIEW_PLAIN
                  .replace("  review:\n    runs-on", "  review:\n    if: github.event.pull_request.draft == false\n    runs-on")
                  .replace("--max-turns 15", "--model claude-sonnet-5 --max-turns 15"))

results = []


def check(name, condition, detail=""):
    results.append(condition)
    print(("PASS " if condition else "FAIL ") + name + ("" if condition else f"  -> {detail}"))


def extra_codes(text):
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "wf.yml")
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
        findings = audit_extra(path)
    return {f["code"] for f in findings}, findings


# ---- Part 4
got, _ = extra_codes(BEDROCK_OK)
check("4a a correct Bedrock workflow gives no findings", got == set(), got)
got, _ = extra_codes(NO_ID_TOKEN)
check("4b missing id-token write", got == {"OIDC_NO_ID_TOKEN"}, got)
got, findings = extra_codes(OLD_AND_GHTOKEN)
check("4c old model ID and GITHUB_TOKEN", got == {"OLD_MODEL_ID", "GITHUB_TOKEN_PASSED"}, got)
check("4d severities: old ID is an error, GITHUB_TOKEN is a warning",
      {f["code"]: f["severity"] for f in findings} == {"OLD_MODEL_ID": "error", "GITHUB_TOKEN_PASSED": "warn"},
      findings)
got, _ = extra_codes(WRITE_ALL)
check("4e write-all includes id-token write", "OIDC_NO_ID_TOKEN" not in got, got)
got, findings = extra_codes(REVIEW_PLAIN)
check("4f unguarded review: draft guard and model pin", got == {"NO_DRAFT_GUARD", "NO_MODEL_PIN"}, got)
check("4g both are warnings", all(f["severity"] == "warn" for f in findings), findings)
got, _ = extra_codes(REVIEW_GUARDED)
check("4h guarded and pinned review gives no findings", got == set(), got)
check("4i findings carry the job id", all(f["where"] in ("claude-pr", "review", "workflow")
                                          for f in extra_codes(OLD_AND_GHTOKEN)[1] + extra_codes(REVIEW_PLAIN)[1]))

# ---- Part 5: score_review
def bug(file="a.py", line=10):
    return {"file": file, "line": line}


r = score_review([bug()], [bug(line=11)])
check("5a a near finding is true", (r["true"], r["false_positives"], r["misses"]) == (1, 0, 0)
      and r["precision"] == 1.0 and r["recall"] == 1.0, r)
r = score_review([bug()], [bug(line=20)])
check("5b a far finding is a false positive and a miss",
      (r["true"], r["false_positives"], r["misses"], r["precision"], r["recall"]) == (0, 1, 1, 0.0, 0.0), r)
r = score_review([bug()], [bug(line=10), bug(line=11)])
check("5c a duplicate is a false positive",
      (r["true"], r["false_positives"], r["precision"], r["recall"]) == (1, 1, 0.5, 1.0), r)
r = score_review([bug(line=10)], [bug(file="b.py", line=10)])
check("5d the file must match", r["true"] == 0 and r["false_positives"] == 1, r)
r = score_review([bug()], [])
check("5e no findings: precision None, recall 0.0", r["precision"] is None and r["recall"] == 0.0 and r["misses"] == 1, r)
r = score_review([], [bug()])
check("5f no known bugs: recall None, precision 0.0", r["recall"] is None and r["precision"] == 0.0, r)
r = score_review([bug()], [bug(line=11)], tolerance=0)
check("5g tolerance 0 needs the same line", r["true"] == 0, r)
known, found = [bug(line=10), bug(line=40)], [bug(line=11), bug(line=90)]
before = copy.deepcopy((known, found))
score_review(known, found)
check("5h inputs are not changed", (known, found) == before)

# ---- Part 5: check_cap
def finding(severity="Important", file="a.py", line=3):
    return {"file": file, "line": line, "severity": severity}


check("5i a small good list passes", check_cap([finding(), finding("Nit")]) == [])
check("5j too many findings", check_cap([finding() for _ in range(6)]) == ["TOO_MANY"])
check("5k too many nits", check_cap([finding("Nit") for _ in range(4)]) == ["TOO_MANY_NITS"])
check("5l both caps, sorted", check_cap([finding("Nit") for _ in range(4)], max_total=3) == ["TOO_MANY", "TOO_MANY_NITS"])
check("5m missing line", check_cap([{"file": "a.py", "severity": "Nit"}]) == ["NO_LOCATION"])
check("5n line 0, True and '5' are not locations",
      all(check_cap([finding(line=v)]) == ["NO_LOCATION"] for v in (0, True, "5")))
check("5o empty file name", check_cap([finding(file=" ")]) == ["NO_LOCATION"])
check("5p bad severity", check_cap([finding("Major")]) == ["BAD_SEVERITY"])

print(f"\n{sum(results)} of {len(results)} checks passed")
sys.exit(0 if all(results) else 1)
```

---

## Done when

- `check_offline.py` prints only `PASS` lines.
- (added 2026-11, deepening) `check_extra.py` prints only `PASS` lines, and `check_offline.py` still does.
- You can explain, for each rule, which common mistake from `lesson.md` section 8 it guards against.
- You have graded yourself with `rubric.md` and written down your gaps.
