Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.4 Worked reference answers

There is more than one correct design. Compare decisions, not wording.

---

# Part A — The exercise: `workflow_audit.py`

## The code

Learning prototype. It checks the shape of a workflow file. It does not prove a pipeline is safe.

```python
"""Audit a GitHub workflow file against the 13.4 guardrails. Learning prototype."""
import json
import shlex
import sys
from pathlib import PurePosixPath

import yaml

ACTION_PREFIX = "anthropics/claude-code-action@"
COMMENT_TOOL = "mcp__github_inline_comment__create_inline_comment"
SKILL = "/code-review:code-review"
WARN_CODES = {"AUTO_MODE"}
MAX_PROPOSALS = 3
MAX_CODE_CHARS = 5000


# ---------- reading ----------

def _load(path):
    with open(path, encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def _triggers(doc):
    # YAML 1.1 parsers can load the key "on" as the boolean True.
    on = doc.get("on", doc.get(True))
    if isinstance(on, str):
        return [on]
    if isinstance(on, list):
        return [str(item) for item in on]
    if isinstance(on, dict):
        return [str(key) for key in on]
    return []


def _flags(args_text):
    """Split claude_args like a shell would. Return {flag: value or None}."""
    words = shlex.split(args_text or "")
    flags = {}
    for i, word in enumerate(words):
        if word.startswith("--"):
            nxt = words[i + 1] if i + 1 < len(words) else None
            flags[word] = None if nxt is None or nxt.startswith("--") else nxt
    return flags


def _tool_list(value):
    if not value:
        return []
    return [part.strip() for part in value.split(",") if part.strip()]


def _write_scopes(perms):
    if perms == "write-all":
        return ["all"]
    if isinstance(perms, dict):
        return [scope for scope, level in perms.items()
                if level == "write" and scope != "id-token"]
    return []


# ---------- rules ----------

def _finding(code, where):
    return {"code": code, "where": where,
            "severity": "warn" if code in WARN_CODES else "error"}


def _audit_step(step, where, findings):
    condition = str(step.get("if", ""))
    if "structured_output" in condition and "||" not in condition:
        findings.append(_finding("NO_FALLBACK", where))

    uses = str(step.get("uses", ""))
    if not uses.startswith(ACTION_PREFIX):
        return
    inputs = step.get("with") or {}

    if uses.endswith("@beta") or "direct_prompt" in inputs or "mode" in inputs:
        findings.append(_finding("OLD_SYNTAX", where))
    key = inputs.get("anthropic_api_key")
    if key is not None and "secrets." not in str(key):
        findings.append(_finding("HARDCODED_KEY", where))
    if str(inputs.get("show_full_output", "false")).lower() == "true":
        findings.append(_finding("SHOW_FULL_OUTPUT", where))

    flags = _flags(str(inputs.get("claude_args", "")))
    if "--max-turns" not in flags:
        findings.append(_finding("NO_MAX_TURNS", where))
    if "--max-budget-usd" not in flags:
        findings.append(_finding("NO_BUDGET", where))
    if "--permission-mode" not in flags:
        findings.append(_finding("AUTO_MODE", where))

    allowed = _tool_list(flags.get("--allowedTools"))
    if any(t in ("Write", "Bash") or t.startswith("Bash(git:") for t in allowed):
        findings.append(_finding("BROAD_TOOL", where))

    prompt = str(inputs.get("prompt", ""))
    if SKILL in prompt and "--comment" not in prompt:
        findings.append(_finding("NO_COMMENT_FLAG", where))
    if "--comment" in prompt and COMMENT_TOOL not in allowed:
        findings.append(_finding("NO_COMMENT_TOOL", where))


def audit_workflow(path):
    doc = _load(path)
    findings = []

    if any(t in ("pull_request_target", "workflow_run") for t in _triggers(doc)):
        findings.append(_finding("RISKY_TRIGGER", "workflow"))

    concurrency = doc.get("concurrency")
    if not (isinstance(concurrency, dict) and concurrency.get("cancel-in-progress") is True):
        findings.append(_finding("NO_CONCURRENCY", "workflow"))

    workflow_perms = doc.get("permissions")
    for job_id, job in (doc.get("jobs") or {}).items():
        perms = job.get("permissions", workflow_perms)
        if perms is None:
            findings.append(_finding("NO_PERMISSIONS", job_id))
        elif _write_scopes(perms):
            findings.append(_finding("WRITE_PERMISSION", job_id))
        if "timeout-minutes" not in job:
            findings.append(_finding("NO_TIMEOUT", job_id))
        for step in job.get("steps") or []:
            _audit_step(step, job_id, findings)
    return findings


# ---------- agent output ----------

def _clean_proposal(item):
    if not isinstance(item, dict):
        return None
    out = {}
    for field in ("path", "reason", "code"):
        value = item.get(field)
        if not isinstance(value, str) or not value.strip():
            return None
        out[field] = value
    path = out["path"]
    parts = PurePosixPath(path).parts
    if "\\" in path or path.startswith("/") or ".." in parts:
        return None
    if not parts or parts[0] != "tests" or not path.endswith(".py"):
        return None
    if len(out["code"]) > MAX_CODE_CHARS:
        return None
    return out


def read_proposals(raw):
    if raw is None or not raw.strip():
        return []                      # a skipped run is normal, not an error
    data = json.loads(raw)             # JSONDecodeError is a ValueError
    if not isinstance(data, dict):
        raise ValueError("structured_output must be a JSON object")
    if data.get("has_proposals") is not True:
        return []
    items = data.get("tests")
    if not isinstance(items, list):
        return []
    kept = []
    for item in items:
        clean = _clean_proposal(item)
        if clean is not None:
            kept.append(clean)
        if len(kept) == MAX_PROPOSALS:
            break
    return kept


# ---------- command line ----------

def main(argv):
    if len(argv) != 2:
        print("usage: python workflow_audit.py FILE.yml", file=sys.stderr)
        return 2
    findings = audit_workflow(argv[1])
    for f in findings:
        print(f["severity"], f["code"], f["where"])
    return 1 if any(f["severity"] == "error" for f in findings) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
```

## The reasoning, decision by decision

- **Parse first, then check the structure.** Searching raw text would flag a word inside a comment or inside the JSON schema. Parsing the YAML and splitting `claude_args` into words means each rule looks at the field it is about.
- **`shlex.split` for `claude_args`.** The input is one string in command-line form. Splitting it the way a shell does gives you flags and values. A plain `"--max-turns" in text` would also match inside other text.
- **The `on` key.** Some YAML parsers load the word `on` as the boolean `True`. `_triggers` looks for both. Missing this means `RISKY_TRIGGER` never fires and nothing tells you why.
- **Effective permissions.** A job's own block replaces the workflow block, so `job.get("permissions", workflow_perms)` gets the right one. `id-token` is exempt from the write rule because the action's default authentication requires `id-token: write`.
- **Warnings and errors.** `AUTO_MODE` is a warning. Sample 1 in the lesson leaves auto mode on and is marked as a known weakness. Auto mode is "a review, not a boundary", so you want to see it, but it should not fail every review job. The exit code only follows errors.
- **`NO_FALLBACK` is checked on every step**, before the action check, because the unsafe `if:` is on the step after the action.
- **The comment rules are two rules, not one.** A missing `--comment` and a missing tool name look the same from outside (no comments) but have different fixes (common mistakes 1 and 2).
- **`read_proposals` drops, it does not raise, for a bad item.** One malformed item from the agent must not stop the good ones, and a raise would turn a model slip into a failed pipeline. Invalid JSON and non-object JSON do raise, because then nothing can be trusted.
- **The empty string returns `[]`.** A skipped fork run has an empty output (the docs say `structured_output` is empty when the action skips the run). Treating that as an error is mistake 5 in code form. (A user without write access or an unlisted bot makes the run fail, so it never reaches this step with an empty output.)
- **Why the path rule.** `path` is written by a model that read untrusted pull request text. Without the check, a path such as `../x.py` or `/etc/x.py` could escape the tests folder if a later step wrote the file. The rule is a value check, not a shape check: the schema only says "a string".
- **Taking the first 3 valid items.** The cap bounds what a human must read. Counting only kept items means a bad first item does not eat a slot.
- **Never echo values.** Findings carry a code and a job id only. A message that quoted the key would leak it into logs.

## Where this prototype is limited

- It checks file shape. It cannot know whether the action's Claude Code version accepts `dontAsk`, or whether a turn limit stops the review skill cleanly. Those are lab observations.
- A rule written with a comma inside brackets would be split wrongly by `_tool_list`.
- It does not check workflow-level `permissions` in combination with a job that has its own broader block, beyond the write rule.
- It cannot see the Console spend alert, or the key's separate low limit. Those are outside the repository.

---

# Part A2 — Parts 4 and 5 of the exercise (added 2026-11, deepening)

## `audit_extra` (add to `workflow_audit.py`)

First change the constants near the top so the new warnings are warnings. Existing results do not change, because `audit_workflow` never emits these codes:

```python
WARN_CODES = {"AUTO_MODE", "NO_MODEL_PIN", "GITHUB_TOKEN_PASSED", "NO_DRAFT_GUARD"}
CLOUD_INPUTS = ("use_bedrock", "use_vertex", "use_foundry")
OLD_MODEL_MARKER = "20250805"
```

Then add this function. It reuses `_load`, `_triggers`, `_flags` and `_finding` from Part A.

```python
def _has_id_token_write(perms):
    if perms == "write-all":
        return True
    return isinstance(perms, dict) and perms.get("id-token") == "write"


def audit_extra(path):
    doc = _load(path)
    findings = []
    on_pull_request = "pull_request" in _triggers(doc)
    workflow_perms = doc.get("permissions")

    for job_id, job in (doc.get("jobs") or {}).items():
        perms = job.get("permissions", workflow_perms)
        guarded = "draft" in str(job.get("if", ""))
        for step in job.get("steps") or []:
            if not str(step.get("uses", "")).startswith(ACTION_PREFIX):
                continue
            inputs = step.get("with") or {}
            flags = _flags(str(inputs.get("claude_args", "")))

            uses_cloud = any(str(inputs.get(name, "")).lower() == "true" for name in CLOUD_INPUTS)
            if uses_cloud and not _has_id_token_write(perms):
                findings.append(_finding("OIDC_NO_ID_TOKEN", job_id))

            model = flags.get("--model")
            if model is None:
                findings.append(_finding("NO_MODEL_PIN", job_id))
            elif OLD_MODEL_MARKER in model:
                findings.append(_finding("OLD_MODEL_ID", job_id))

            if "secrets.GITHUB_TOKEN" in str(inputs.get("github_token", "")):
                findings.append(_finding("GITHUB_TOKEN_PASSED", job_id))

            if on_pull_request and SKILL in str(inputs.get("prompt", "")) and not guarded:
                findings.append(_finding("NO_DRAFT_GUARD", job_id))
    return findings
```

Reasoning:

- **A separate function.** `check_offline.py` pins the exact set of codes for its fixtures. Sample 1 has no model pin and no draft guard, so putting these rules into `audit_workflow` would break checks 1b and 1c. New rules that change old results are a design smell: add a new entry point.
- **`uses_cloud` compares text.** YAML gives the string `"true"` for a quoted value and the boolean `True` for a bare one. `str(...).lower() == "true"` accepts both. This is the same trap as the `on` key.
- **`write-all` is accepted.** It includes `id-token: write`, so flagging it would be a false positive. (It breaks least privilege in a different way; Part 1's `WRITE_PERMISSION` already reports that.)
- **`OLD_MODEL_ID` looks for the date.** The old ID in the older cloud-providers file carries `20250805`. This is a marker, not a list of valid IDs: the sources do not give a full list of valid model IDs, so the tool cannot say a model is right, only that it matches a known-old pattern.
- **`NO_MODEL_PIN` is a warning.** The lesson says to pin the model and verify the ID; not pinning is risky (on Bedrock an alias can resolve to Opus) but not always wrong.
- **`GITHUB_TOKEN_PASSED` is a warning.** The docs say remove it so the action authenticates as the Claude GitHub App, or pass a custom app token. It is a design choice with a trade-off, not always an error.
- **`NO_DRAFT_GUARD` reads the job's own `if`.** The guard is team advice (Sample 4). The check looks for the word `draft`, which is crude: it would accept `if: false # draft`. Say so in a comment.

## `review_quality.py`

```python
"""Measure a code reviewer (team advice, lesson section 3.10). Pure functions."""

SEVERITIES = ("Important", "Nit")


def score_review(known_bugs, findings, tolerance=2):
    unmatched = [dict(bug) for bug in known_bugs]   # copies: never touch the caller's data
    true_findings = 0
    for finding in findings:
        hit = None
        for bug in unmatched:
            if bug["file"] == finding["file"] and abs(bug["line"] - finding["line"]) <= tolerance:
                hit = bug
                break
        if hit is not None:
            unmatched.remove(hit)
            true_findings += 1
    return {
        "true": true_findings,
        "false_positives": len(findings) - true_findings,
        "misses": len(known_bugs) - true_findings,
        "precision": true_findings / len(findings) if findings else None,
        "recall": true_findings / len(known_bugs) if known_bugs else None,
    }


def _bad_location(finding):
    file_name = finding.get("file")
    line = finding.get("line")
    if not isinstance(file_name, str) or not file_name.strip():
        return True
    return isinstance(line, bool) or not isinstance(line, int) or line < 1


def check_cap(findings, max_total=5, max_nits=3):
    problems = set()
    if len(findings) > max_total:
        problems.add("TOO_MANY")
    if sum(1 for f in findings if f.get("severity") == "Nit") > max_nits:
        problems.add("TOO_MANY_NITS")
    for finding in findings:
        if _bad_location(finding):
            problems.add("NO_LOCATION")
        if finding.get("severity") not in SEVERITIES:
            problems.add("BAD_SEVERITY")
    return sorted(problems)
```

Reasoning:

- **Each bug matches once.** Without that, two findings on one bug would both count as true and precision would look better than the noise a human actually reads. A duplicate is a false positive.
- **Tolerance is a parameter, default 2.** Models cite a line near the real one. The number changes the scores (lab step 12 shows it), so it is an argument, written down, and held fixed when you compare two prompts.
- **`None`, not 0 or an error, for an undefined ratio.** No findings makes precision undefined; no known bugs makes recall undefined. A clean-only set must not crash or report a fake 0.0 or 1.0. Callers must check for `None`.
- **Copies, not mutation.** `unmatched` is a list of copies, so removing items does not change the caller's list. Check 5h guards this.
- **`bool` is excluded explicitly.** In Python `True` is an `int`, so `isinstance(True, int)` is true and `line: true` from a model would pass as line 1. The same applies to a string `"5"`: the output is untrusted text, so check the type, not only the shape.
- **`check_cap` returns codes, not a boolean.** A caller can say why it failed, and tests can pin the exact reason. A set then `sorted` gives one entry per problem and a stable order.
- **It checks after the fact.** `Report at most N` in a prompt is a request. This function is the test that the request was honoured (lesson section 3.11).
- **Where this stops.** It scores matches by file and line only. It cannot tell a true finding on the right line from a wrong explanation. Ten to twenty real pull requests, labelled by a person, are the evidence; three synthetic ones are a drill.

---

# Part B — The debug task: `buggy-review.yml`

## Fault 1: `--comment` is missing from the review prompt

- **Where:** the `review` job's `prompt`: `"/code-review:code-review ${{ github.repository }}/pull/${{ github.event.pull_request.number }}"`.
- **Matches:** common mistake 2 (and mistake 3 in spirit: findings stay in the run log).
- **Why it explains symptom 1:** without `--comment` Claude posts nothing. The findings stay in the run log. The `--allowedTools` line is present, so the comment server is available, but nothing asks it to post. The job is green because it ran as designed.
- **Fix:** add `--comment` before the repository path:

  ```yaml
  prompt: "/code-review:code-review --comment ${{ github.repository }}/pull/${{ github.event.pull_request.number }}"
  ```

- **Proof:** `workflow_audit.py` reported `NO_COMMENT_FLAG` before and does not report it after. In a real run you would see inline comments on the pull request.
- **Do not confuse it with** removing the `--allowedTools` line (mistake 1). That has the same symptom but a different cause. Here the tool is named and the flag is missing.

## Fault 2: `structured_output` is read with no fallback

- **Where:** the last step of `propose-tests`: `if: fromJSON(steps.tests.outputs.structured_output).has_proposals == true`.
- **Matches:** common mistake 5 (and mistake 4, for the fork case).
- **Why it explains symptom 2:** a fork pull request is skipped by default (`allow_fork_prs: false`). For that skip the security guide says the action does not start Claude and the step succeeds without Claude's outputs, and the usage page says `structured_output` is empty when the action skips the run. `fromJSON` of an empty string cannot parse, so the `if:` itself fails and the job goes red. (This reasoning is for fork skips only. The docs do not state the job result for other skips, such as drafts.)
- **Fix:** add the fallback, exactly as in the lesson:

  ```yaml
  if: fromJSON(steps.tests.outputs.structured_output || '{}').has_proposals == true
  ```

- **Proof:** the audit no longer reports `NO_FALLBACK`. With an empty output the expression now reads `{}`, so `has_proposals` is not true and the step is simply skipped.
- **Wrong fixes to reject:** enabling `allow_fork_prs` so that the output is never empty (that widens who can spend your money and reach your secret), or removing the `if:`.

## Fault 3: broad tools in the `propose-tests` allowlist

- **Where:** the `propose-tests` job's `claude_args`: `--allowedTools "Read,Glob,Grep,Write,Bash(git:*)"`, with no `--disallowedTools`.
- **Matches:** common mistake 7 (granting broad tools).
- **Why it explains symptom 3:** `Write` is allowed, so the agent can create a file, and the security guide says `Write` can reach outside the workspace. `Bash(git:*)` is allowed, so it can run git commands, and the guide says `Bash(git:*)` can run programs (for example through `git rebase --exec`). With nothing in a deny list, nothing stops either. A job that was meant to propose and write nothing can now change the runner. Text from the pull request could steer these calls (prompt injection).
- **Fix:** narrow the allowlist to the three read tools and deny the others by bare name, which removes them from Claude's context:

  ```yaml
  --max-turns 8 --max-budget-usd 1.00 --permission-mode default --allowedTools "Read,Glob,Grep" --disallowedTools "Edit,Write,Bash" --json-schema '...unchanged...'
  ```

- **Proof:** the audit no longer reports `BROAD_TOOL`. In a real run (optional, costs money) you would add the push request from lab step 8 and see it denied.
- **Wrong fixes to reject:** keeping `Write` and adding a prompt line "do not write files" (a prompt is not a boundary), or replacing `Bash(git:*)` with bare `Bash`.
- **The limits are not a fault here.** The file already carries `concurrency`, `timeout-minutes`, `--max-turns` and `--max-budget-usd`. The numbers you were asked to state: at most about 1.00 in estimated dollars per job (it can pass that, because the cap is a client-side estimate), and at most 10 minutes per job. These are placeholders from the lesson, not recommended values. Missing limits are common mistake 10, which you saw in the lab; if you want to practise it, delete those lines and watch your audit report `NO_CONCURRENCY`, `NO_TIMEOUT`, `NO_MAX_TURNS` and `NO_BUDGET`.

## Fault 4 (added 2026-11, deepening): `id-token: write` is missing from `buggy-bedrock.yml`

- **Where:** the workflow-level `permissions:` block, which lists `contents`, `pull-requests` and `issues` but not `id-token`.
- **Matches:** common mistake 18 (cloud sign-in fails with OIDC).
- **Why it explains symptom 4:** the cloud route authenticates with OIDC: GitHub issues a short-lived token that the cloud exchanges for credentials. The workflow needs `id-token: write` for GitHub to issue it. The docs say auth failures are "usually an OIDC misconfiguration" and list `id-token: write` first among the checks. The symptom rules out the other listed causes: the secret names match, and the trust condition names this repository. The checkout and GitHub App token steps do not need `id-token`, so they pass, and the AWS step is the first one that does.
- **Fix:** add one line:

  ```yaml
  permissions:
    contents: write
    pull-requests: write
    issues: write
    id-token: write
  ```

- **Proof:** `audit_extra` reports `OIDC_NO_ID_TOKEN` before and nothing after. In a real run (needs a cloud account, so it is a paper check here) the AWS credentials step would get past sign-in.
- **Wrong fixes to reject:** widening the trust policy to `repo:*`, or storing a long-lived AWS key as a secret. Both defeat the point of OIDC (no stored static credentials). Re-creating the secrets, which the teammate already did twice, treats a symptom that was never the cause.
- **What the tool cannot tell you:** it checks the file. It cannot see the identity provider, the role's trust condition (for example whether the subject is `repo:your-org/your-repo:*`), the IAM policy or access to the model in every region of the inference profile's group. Also notice what the file still does wrong, which is not a planted fault: on a public repository the credential steps run before the action checks the commenter's write access, so the docs advise adding a write-access check before them; and `contents: write` is broad for a job that only needs what the task needs.

## The permission mode: `dontAsk` is unconfirmed in the action

The fixed file uses `--permission-mode default` for `propose-tests`, because the security guide names `default` (or `acceptEdits`) for a strict allowlist. The lab's Sample 2 uses `dontAsk`, which the headless page describes as "useful for locked-down CI runs". Whether `dontAsk` works inside the action is **not confirmed**. What the sources say: the permission-modes page documents `dontAsk` for CI ("auto-denies every tool call that would otherwise prompt"; "use this mode for CI pipelines or restricted environments"); `claude_args` accepts any CLI argument; the action's usage page shows only `acceptEdits` and `default`; and no page shows `dontAsk` working inside the action. The security guide names `default` (or `acceptEdits`) for a strict allowlist. Treat `dontAsk` as unverified until lab step 9 shows it accepted and behaving. Note that `dontAsk` still runs read-only actions such as file reads and read-only Bash commands, so test it with a call that changes something. Whichever mode you pick, the tool allowlist and deny list do the real work.

## The remaining warning

After the three fixes the audit still prints one warning: `AUTO_MODE` for the `review` job. The review uses a skill and leaves the action in its default auto mode, which the lesson calls a known weakness of Sample 1. Auto mode is "a review, not a boundary". Setting a mode on the review job would need a check that it still works with the review skill inside the action, and the sources do not confirm that. So the warning stays, and the layer that does the real work is the read-only `permissions:` block and the narrow tool list.

## The fixed file (only the changed parts)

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
          prompt: "/code-review:code-review --comment ${{ github.repository }}/pull/${{ github.event.pull_request.number }}"
          claude_args: '--max-turns 15 --max-budget-usd 1.00 --allowedTools "mcp__github_inline_comment__create_inline_comment"'

  propose-tests:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    # permissions and the checkout step are unchanged
    steps:
      - name: Propose tests
        id: tests
        uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: |
            # unchanged
          claude_args: |
            --max-turns 8 --max-budget-usd 1.00 --permission-mode default --allowedTools "Read,Glob,Grep" --disallowedTools "Edit,Write,Bash" --json-schema '...unchanged...'

      - name: Show proposed tests
        if: fromJSON(steps.tests.outputs.structured_output || '{}').has_proposals == true
        env:
          PROPOSALS: ${{ steps.tests.outputs.structured_output }}
        run: echo "$PROPOSALS"
```

Write the whole file out in full when you save it. The `# unchanged` and `...unchanged...` markers above only shorten this page and are not valid content for the real file.

## Take-away

All three faults are easy to miss. A review that posts nothing, an `if:` that fails only when the output is empty (fork pull requests), and a tool list wider than the job needs all look fine until someone looks closely. This is why the agent is an advisor and the pipeline carries its own limits.
