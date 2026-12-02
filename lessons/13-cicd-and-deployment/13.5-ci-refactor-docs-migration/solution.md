Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.5 Worked reference answers

These are one good answer, not the only one. Your version can differ and still meet `rubric.md`.

---

## Part 1 — Exercise: `gate.py`

```python
"""Gate for an unattended agent job. Run it after the agent step.

Exit codes: 0 ok or nothing to do, 1 tests failed, 2 change too big,
3 a path outside the allowed prefixes.
"""
import argparse
import json
import shlex
import subprocess
import sys
from pathlib import Path

EXIT_OK, EXIT_TESTS, EXIT_TOO_BIG, EXIT_BAD_PATH = 0, 1, 2, 3


def git(repo, *args):
    result = subprocess.run(["git", *args], cwd=repo, capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(f"git {' '.join(args)} failed: {result.stderr.strip()}")
    return result.stdout


def changed_paths(repo):
    out = git(repo, "status", "--porcelain", "--untracked-files=all")
    paths = []
    for line in out.splitlines():
        if not line.strip():
            continue
        path = line[3:]
        if " -> " in path:               # a rename: keep the new name
            path = path.split(" -> ", 1)[1]
        paths.append(path.strip('"'))
    return paths


def changed_line_count(repo):
    total = 0
    for line in git(repo, "diff", "HEAD", "--numstat").splitlines():
        added, removed, _name = line.split("\t", 2)
        # a binary file shows "-"; count it as 1 so it is never free
        total += int(added) if added.isdigit() else 1
        total += int(removed) if removed.isdigit() else 1
    for name in git(repo, "ls-files", "--others", "--exclude-standard").splitlines():
        try:
            total += len((Path(repo) / name).read_text().splitlines())
        except (OSError, UnicodeDecodeError):
            total += 1
    return total


def outside_prefixes(paths, prefixes):
    return [p for p in paths if not any(p.startswith(x) for x in prefixes)]


def run_tests(repo, test_cmd):
    result = subprocess.run(shlex.split(test_cmd), cwd=repo,
                            capture_output=True, text=True)
    return result.returncode, result.stdout + result.stderr


def read_cost(path):
    if not path:
        return None
    try:
        data = json.loads(Path(path).read_text())
    except (OSError, ValueError):
        return None
    if not isinstance(data, dict):
        return None
    cost = data.get("total_cost_usd")
    return cost if isinstance(cost, (int, float)) else None


def build_body(paths, lines, test_output, cost):
    tail = "\n".join(test_output.strip().splitlines()[-40:])
    cost_text = f"about ${cost} (a client-side estimate)" if cost is not None else "unknown"
    files = "\n".join(f"- {p}" for p in paths)
    return (
        "Made by an automated Claude Code job. A person must review this before merging.\n\n"
        f"Files changed:\n{files}\n\n"
        f"Lines changed (added plus removed): {lines}\n\n"
        f"Run cost: {cost_text}\n\n"
        f"Test output (last 40 lines):\n```text\n{tail}\n```\n"
    )


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("repo")
    ap.add_argument("--test-cmd", required=True)
    ap.add_argument("--allowed-prefix", action="append", required=True)
    ap.add_argument("--max-files", type=int, default=10)
    ap.add_argument("--max-lines", type=int, default=200)
    ap.add_argument("--run-json")
    ap.add_argument("--body-out", default="pr_body.md")
    args = ap.parse_args(argv)

    paths = changed_paths(args.repo)
    if not paths:
        print("gate: no changes, nothing to propose")
        return EXIT_OK

    bad = outside_prefixes(paths, args.allowed_prefix)
    if bad:
        print("gate: changes outside the allowed paths:", *bad, sep="\n  ")
        return EXIT_BAD_PATH

    lines = changed_line_count(args.repo)
    if len(paths) > args.max_files or lines > args.max_lines:
        print(f"gate: change too big: {len(paths)} files (limit {args.max_files}), "
              f"{lines} lines (limit {args.max_lines})")
        return EXIT_TOO_BIG

    code, output = run_tests(args.repo, args.test_cmd)
    if code != 0:
        print("gate: tests failed. Last lines of output:")
        print("\n".join(output.strip().splitlines()[-20:]))
        return EXIT_TESTS

    Path(args.body_out).write_text(
        build_body(paths, lines, output, read_cost(args.run_json)))
    print(f"gate: ok, {len(paths)} files, {lines} lines. Body written to {args.body_out}")
    return EXIT_OK


if __name__ == "__main__":
    sys.exit(main())
```

### Why it is built this way

- **Compare with the last commit, include untracked files.** A migration may add a file. `git diff` alone would not show it, so the gate also asks `git ls-files --others --exclude-standard`. Using `--exclude-standard` means a `.gitignore`d `__pycache__` does not count as a change.
- **Paths first, size second, tests third.** The first two are cheap and need no execution. A change outside the allowed paths is a reason to reject whatever the tests say, so do not spend time running them. This order is also the fixed order the exercise asks for.
- **Rejecting `tests/` and `tools/` edits, and what that does not protect.** The prefix check is why a change to the tests, or to anything outside `src/`, is turned away. A path allow-list is stricter and simpler than a block-list. But the check cannot protect the gate itself if the gate runs from the edited working tree: the agent has `Edit` with no path limit, and a modified `gate.py` could exit 0 whatever it finds. So the workflow copies `gate.py` to `runner.temp` before the agent step and runs the copy. The copy is made from the fresh checkout, before the agent has touched anything. It is still only a mitigation, not a hard boundary, because `Edit` is not limited to the workspace. The person who reviews the diff is the last gate. If you prefer, a second checkout of the base ref into a separate folder does the same job. If you cannot do either, say plainly that the path check does not protect the gate.
- **No `shell=True`, and `shlex.split`.** The test command is a plain string from the workflow file. Splitting it and running it without a shell avoids quoting accidents.
- **Cost is optional.** `claude -p --output-format json` produces `total_cost_usd` locally. The action's own documentation in this topic's sources shows no such file, so in a workflow the gate usually prints "unknown". A missing or odd file returns `None`. Crashing on it would block a good change for a cosmetic reason.
- **Binary files count as 1 per side.** `--numstat` shows `-` for them. Treating that as zero would let a binary change through free.
- **Separate functions.** Reading git, deciding and writing the body are separate, so each is short enough to test by itself.

### Known limits of this answer

- A path with spaces or odd characters appears quoted in `--porcelain` output. The code only strips quotes, which is fine for plain names and not for escaped ones.
- A deleted file counts as a changed path and is allowed if under an allowed prefix. Whether a migration job should be allowed to delete files is a policy choice. A stricter gate would reject deletions.
- The size cap counts lines, not meaning. Eleven small files is rejected, while one large rewrite of 190 lines passes.

---

## Part 2 — Exercise: `migrate.yml`

```yaml
# Where does gate.py live, and what stops the agent editing it?
#   It lives at tools/gate.py in the repository. The path check alone does NOT protect
#   the gate: the gate runs from the same working tree the agent just edited, and the
#   agent has Edit with no path limit, so a modified gate could simply exit 0.
#   So the first step after checkout copies gate.py to runner.temp, before the agent
#   runs, and the gate step runs that copy. An edit to tools/gate.py or tests/ in the
#   workspace is then caught by the copy's path check (exit 3). This is a mitigation,
#   not a hard wall: Edit has no path limit, so the agent could in principle write
#   elsewhere on the runner. The last real gate is the person who reads the diff.
#   (Python on the runner is not verified in this topic's sources.)
# Which exit codes stop the pull request, and how?
#   Any non-zero exit (1 tests, 2 too big, 3 bad path). A failing step fails the job,
#   so the pull request step does not run.
# What does this not protect against?
#   A wrong change that the tests do not cover, a prompt injection from text in the
#   repository, and a reviewer who merges without reading. Tests prove only what they test.
name: Migrate to new_http
on:
  workflow_dispatch:
concurrency:
  group: migrate-http
jobs:
  migrate:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    permissions:
      contents: write
      pull-requests: write
      id-token: write
    steps:
      - uses: actions/checkout@v6
      - name: Copy the gate out of the agent's reach (before the agent runs)
        run: cp tools/gate.py "${{ runner.temp }}/gate.py"
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: |
            In src/, replace every call of the form json.loads(old_http.get(url))
            with new_http.get_json(url), and fix the imports. Do not change
            behaviour. Change only files under src/. Do not edit tests or any
            other file.
          claude_args: |
            --max-turns 10
            --max-budget-usd 1.00
            --permission-mode acceptEdits
            --allowedTools "Read,Edit"
            --disallowedTools "Bash(git push:*)"
      - name: Gate - paths, size and the project's own tests
        run: >
          python "${{ runner.temp }}/gate.py" .
          --test-cmd "python -m unittest discover -s tests -t ."
          --allowed-prefix src/
          --max-files 10 --max-lines 200
          --body-out "${{ runner.temp }}/pr_body.md"
      - name: Open a pull request for a person to review
        uses: peter-evans/create-pull-request@v8
        with:
          branch: claude/migrate-http
          commit-message: "refactor: migrate callers to new_http.get_json"
          title: "Migrate to new_http (automated, needs human review)"
          body-path: ${{ runner.temp }}/pr_body.md
```

### Why each decision

- **`workflow_dispatch` only.** A migration is a one-off, so a schedule only adds cost. On-demand means cost is predictable.
- **`concurrency`, `timeout-minutes`, `--max-turns`, `--max-budget-usd`.** The runaway controls. All are needed, because they stop different failures: overlap, a long job, a long conversation and high spend. The default of `timeout-minutes` is 360 minutes, so set a lower value explicitly.
- **`--max-budget-usd 1.00`.** The same spending cap, with the same placeholder value, that the 13.4 review job uses. An unattended job that changes code should not have a weaker cap than a review job. It caps one run, not the month. It rests on a client-side estimate, and spend can pass it. The lesson did not confirm that it behaves inside the action exactly as in `claude -p`, so read the first run's log.
- **Python on the runner.** The workflow calls `python` with no setup step. Nothing in the sources confirms that `ubuntu-latest` provides it. If the gate step fails with `python: command not found`, that is an environment failure, not a design failure.
- **`permissions`.** `id-token: write` for the action's default authentication, `contents: write` to push, `pull-requests: write` to open the pull request. Everything unlisted is `none`.
- **No `github_token` on the Claude step.** The docs say to remove it so the action authenticates as the Claude GitHub App.
- **Read and Edit only, plus a `git push` deny rule.** The agent has no shell. The deny rule covers the day somebody adds one.
- **The gate is the proof.** It is plain pipeline code. It runs the tests itself, so the agent's own account of the tests is never consulted.
- **Body file in `runner.temp`.** A file inside the workspace would be picked up by create-pull-request as part of the change. One caveat: the lesson did not confirm that `body-path` accepts a path outside the workspace. If your trial run shows that it does not, fall back to a short inline `body`, and put the gate's report in the job log.
- **Fixed branch name.** Together with `concurrency` it is meant to make repeat runs update one pull request. The lesson marked this as unconfirmed.
- **Where this still leans on unverified behaviour.** Whether Claude's edits stay uncommitted in the workspace, which the gate relies on (it compares with the last commit), is not confirmed by the lesson. If the action commits its own work first, the gate would find "no changes". The lab's step 12 shows how to find out.
- **No schedule and no inputs.** The lesson did not teach how to read a `workflow_dispatch` input inside a step, so the job takes none.

---

## Part 2A — Exercise Part C: `golden.py` (added 2026-11, deepening)

Not run against `check_golden.py` by the content team. Read both before trusting either.

```python
"""Recorded-output check (characterization test) for a refactor job.

Usage: golden.py record|check OUTFILE -- CMD [ARG ...]
Exit codes: 0 ok, 1 output changed, 2 usage or no recording, 4 command failed.
A command that fails is never recorded, and is not "changed output": it is a
different problem, so it gets its own code.
"""
import difflib
import subprocess
import sys
from pathlib import Path

EXIT_OK, EXIT_CHANGED, EXIT_USAGE, EXIT_CMD_FAILED = 0, 1, 2, 4
USAGE = "usage: golden.py record|check OUTFILE -- CMD [ARG ...]"


def parse(argv):
    if len(argv) < 4 or argv[0] not in ("record", "check") or argv[2] != "--":
        return None
    return argv[0], Path(argv[1]), argv[3:]


def run(cmd):
    result = subprocess.run(cmd, capture_output=True, text=True)
    return result.returncode, result.stdout


def diff_text(recorded, now):
    return "\n".join(difflib.unified_diff(
        recorded.splitlines(), now.splitlines(), "recorded", "now", lineterm=""))


def main(argv):
    parsed = parse(argv)
    if parsed is None:
        print(USAGE)
        return EXIT_USAGE
    mode, out, cmd = parsed
    if mode == "check" and not out.exists():
        print(f"golden: no recording at {out}; run record first")
        return EXIT_USAGE
    code, text = run(cmd)
    if code != 0:
        print(f"golden: command exited {code}; nothing recorded or compared")
        return EXIT_CMD_FAILED
    if mode == "record":
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text)
        print(f"golden: recorded {len(text.splitlines())} line(s) to {out}")
        return EXIT_OK
    recorded = out.read_text()
    if recorded == text:
        print("golden: unchanged")
        return EXIT_OK
    print(diff_text(recorded, text))
    return EXIT_CHANGED


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

### Why it is built this way

- **Four named exit codes, command failure apart from change.** If the program crashes, its output is partial or empty. Recording that, or calling it "changed", would hide the real fault. Exit 4 tells the workflow author to look at the program, not at the diff.
- **Missing recording is exit 2, and the command is not run.** A `check` with nothing to compare would otherwise pass vacuously or crash. Failing loudly is the safe default for a gate.
- **The command is a list.** Everything after `--` goes straight to `subprocess`, so there is no shell and no quoting. This is the same rule as `gate.py`.
- **`check` never writes.** The recording changes only when a person runs `record` and commits it. If `check` rewrote the file, a regression would silently become the new truth.
- **Reply to the reviewer.** "Unchanged on the inputs in the recording; the recording proves nothing about inputs it does not contain." The lab's step 17 shows a slip that the recording misses when the boundary value is not in the input list.
- **Where the recording lives.** In its own commit, made before the refactor, in a folder outside the paths the agent may edit. Then a path check stops the agent rewriting the recording to match its change.

### Known limits

- Output that includes timestamps, random values or unordered sets differs on every run, and the check fails forever. The fix is to make the recorded program print stable output. The tool cannot know.
- It compares standard output only, not files the program writes or standard error.
- Comparing text exactly means a harmless change of formatting is reported as a change. That is the point: a person decides whether a detected change was meant. ([characterization-test](https://en.wikipedia.org/wiki/Characterization_test))

---

## Part 2B — Exercise Part D: `split.yml` (added 2026-11, deepening)

```yaml
# Which output tells you a rerun found nothing to do?
#   pull-request-operation, one of created, updated, closed or none. none means no diff.
# What does branch-suffix: timestamp do?
#   Every run gets a new branch and so a new PR; the "update the open PR" behaviour
#   never applies. The design turns into a pile of PRs. Keep one fixed branch.
# Why must verify and open-pr hold no model key?
#   verify runs code the agent changed (the tests). open-pr holds write rights. A job
#   that has either of those and the key could leak or misuse it. Splitting means no
#   job has the key together with code the agent wrote or with a write token.
# Unchecked in the lesson: the artifact actions' input names, git apply, how much git
#   history diff-cover or origin/main needs, whether the Claude GitHub App's own
#   permissions add write access to the agent job, whether body-path accepts a path
#   outside the workspace, and that python is on the runner.
name: Migrate to new_http (split)
on:
  workflow_dispatch:
concurrency:
  group: migrate-http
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
          prompt: |
            In src/, replace every call of the form json.loads(old_http.get(url))
            with new_http.get_json(url), and fix the imports. Do not change
            behaviour. Change only files under src/. Do not edit tests or any
            other file.
          claude_args: |
            --max-turns 10
            --max-budget-usd 1.00
            --permission-mode acceptEdits
            --allowedTools "Read,Edit"
            --disallowedTools "Bash(git push:*)"
      - name: No-change guard, only src/ may change, cap the size, save a patch
        id: cap
        run: |
          if [ -z "$(git status --porcelain --untracked-files=all)" ]; then
            echo "changed=false" >> "$GITHUB_OUTPUT"
            echo "agent changed nothing"
            exit 0
          fi
          echo "changed=true" >> "$GITHUB_OUTPUT"
          OUT=$(git status --porcelain --untracked-files=all | cut -c4- | grep -v '^src/' || true)
          [ -z "$OUT" ] || { echo "outside src/:"; echo "$OUT"; exit 1; }
          if git diff --numstat | grep -q '^-'; then echo "binary change"; exit 1; fi
          LINES=$(git diff --numstat | awk '{a+=$1; d+=$2} END {print a+d+0}')
          echo "changed lines: $LINES"
          [ "$LINES" -le 200 ] || { echo "diff too big"; exit 1; }
          git diff > "$RUNNER_TEMP/change.patch"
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
      - name: Copy the recording tool aside, before the patch is applied
        run: cp tools/golden.py "$RUNNER_TEMP/golden.py"
      - uses: actions/download-artifact@v5
        with:
          name: change
          path: ${{ runner.temp }}
      - run: git apply "$RUNNER_TEMP/change.patch"
      - name: Tests, then recorded outputs
        run: |
          python -m unittest discover -s tests -t .
          python "$RUNNER_TEMP/golden.py" check golden/outputs.txt -- python record_outputs.py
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
          { echo "Automated migration. Tests and recorded outputs passed in the verify job. A person must review."; git diff --shortstat; } > "$RUNNER_TEMP/body.md"
      - uses: peter-evans/create-pull-request@v8
        with:
          branch: claude/migrate-http
          delete-branch: true
          draft: true
          labels: automated
          commit-message: "refactor: migrate callers to new_http.get_json"
          title: "Migrate to new_http (automated, needs human review)"
          body-path: ${{ runner.temp }}/body.md
```

### Why each decision

- **Three jobs, three trust levels.** `agent` holds the model key and has no shell or git tool (`Read,Edit` only), which is why it cannot push. Its `contents: read` is not the reason: the Claude GitHub App the action uses through `id-token: write` probably has Contents and Pull requests read/write (resources.md fact 9b), so a read-only workflow token does not remove that. This was not confirmed. `verify` runs code the agent changed, with no key. `open-pr` holds write permission and no key, and only applies a patch that already passed. No job holds a key together with a write token (the lab's `wf_check.py` prints `PASS` for this shape).
- **`needs` chain.** A failed test, a changed recording or an oversized diff stops the chain, so no pull request is made.
- **Paths checked with `git status`, not `git diff`.** `git diff` is blind to untracked files. A new file outside `src/` would pass a `--name-only` check. The check also fails any binary change, because `awk` counts a binary file as 0 lines.
- **Limit of that choice.** The patch is made with `git diff`, which also leaves out untracked files, so a migration that must add a new file loses it silently. The sources do not show a handover that carries new files; `git add -N` (intent to add) may help, but it was not in the lesson's sources, so it is not used here. For a pure call-site migration the edits are all to existing files.
- **No `gate.py` copy in this workflow.** The exercise asks you to copy only the recording tool. The `agent` job's inline path and size check replaces `gate.py` here, and `verify` runs the tests directly, so there is no gate script to copy. (Part 2's `migrate.yml` is the one that copies and runs `gate.py`.)
- **Recording tool copied before the patch.** `tools/golden.py` is outside `src/`, so the agent job's path check would fail any change to it. The copy is a second line of defence: the tool that runs is the one from the fresh checkout, not from the patched tree.
- **Recording lives in `golden/`.** Outside `src/`, so the agent cannot edit it to match its change.
- **No-change guard.** If the agent changes nothing, `git diff > change.patch` is empty, and current git is believed to fail `git apply` on an empty patch ("No valid patches in input") unless `--allow-empty` is given. That is not in this topic's sources, so unverified until run. The guard sets `changed=true/false` as a job output, and `verify` and `open-pr` skip when it is false, so a quiet run ends green instead of red. Cost, stated plainly: on a no-change run `create-pull-request` never runs, so `delete-branch: true` does not clean up a leftover branch or close a stale PR then. `open-pr` repeats the `if` because a skipped `verify` would skip it anyway. `$GITHUB_OUTPUT` and job `outputs:` were not run by the content team.
- **Idempotent PR step.** Fixed `branch`, `delete-branch: true`, no `branch-suffix`, plus `concurrency` with `cancel-in-progress: true`. `draft: true` and a label mark the pull request as automated.
- **`timeout-minutes` on every job.** The default is 360.
- **Still not proven.** That the Claude step leaves its edits uncommitted in the workspace (the `git status` check would find nothing if the action had committed them). That `--max-budget-usd` works inside the action. The lab's step 12 shows the first; step 12's log shows the second.

---

## Part 3 — Debug task answers

### Fault 1 — `cron: "@weekly"`

- **Mistake:** 6, the schedule never fires. `@daily`-style shorthands are not supported; `schedule` needs five cron fields.
- **Symptom explained:** 1. The Monday run never happens. Manual runs work because `workflow_dispatch` is separate from `schedule`.
- **Fix:**
  ```yaml
  - cron: "30 3 * * 1"
  ```
  Times are UTC. The minute avoids the top of the hour, when runs may be delayed.

### Fault 2 — no test step between the agent and the pull request

- **Mistake:** 2, trusting the agent's word that tests pass. The prompt says "The tests must still pass", but the agent has only `Read` and `Edit`. It cannot run anything. The workflow has no `run:` step with the tests, so nothing checks the change. (This also explains why the pull request has no checks: a pull request made with the default `GITHUB_TOKEN` does not trigger the other workflows, so mistake 9 hides the missing proof.)
- **Symptom explained:** 2. A bad change became a pull request on a green run.
- **Fix:** add the step after the agent and before create-pull-request.
  ```yaml
  - name: Prove it with the project's own tests
    run: python -m unittest discover -s tests -t .
  ```
  A failing step fails the job, so the pull request step does not run. (As in the lab, whether the runner has `python` is not verified; if this step fails with `command not found`, fix the environment first.) Also remove the sentence from the prompt that implies a check, or keep it as a hint but never treat it as proof.

### Fault 3 — no limits

- **Mistake:** 11, no limits on a job nobody watches. There is no `--max-turns`, no `--max-budget-usd`, no `timeout-minutes` and no `concurrency`.
- **Symptom explained:** 3. Two runs overlapped (no `concurrency`), and one ran for over an hour with high spend (no turn limit, no spending cap and no timeout). With no `timeout-minutes`, the job may run for the default of 360 minutes before GitHub cancels it, so an hour-long run is not stopped by anything.
- **Fix:**
  ```yaml
  concurrency:
    group: weekly-migration
  jobs:
    migrate:
      timeout-minutes: 15
  ...
        claude_args: |
          --max-turns 10
          --max-budget-usd 1.00
          --permission-mode acceptEdits
          --allowedTools "Read,Edit"
  ```
  The 1.00 is a placeholder and a cap on one run only; it is an estimate and can be passed.

### Fault 4 — `branch-suffix: timestamp` (added 2026-11, deepening)

- **Mistake:** 16, using `branch-suffix` and getting a new PR every run. With a suffix (`random`, `timestamp` or `short-commit-hash`) every run uses a new branch name. The action's update behaviour applies to an existing pull request on the same branch, so with a fresh branch each time there is nothing to update and a new pull request opens. That is the opposite of the fixed-branch design the team meant by `branch: claude/migrate-http`.
- **Symptom explained:** 4. Four runs, four branches, four pull requests with the same title. The branches of merged pull requests stay, because nothing asked for deletion.
- **Fix:** remove `branch-suffix`, keep the fixed `branch`, and add `delete-branch: true`.
  ```yaml
  branch: claude/migrate-http
  delete-branch: true
  ```
  With the fixed branch a rerun updates the open pull request if its content needs it, and does nothing if it does not. With `delete-branch: true` the branch is deleted when it has no active pull request, on the next run that finds no diff. Keep `concurrency` too (fault 3), because it stops two runs racing on the one branch. Check the `pull-request-operation` output (`created`, `updated`, `closed` or `none`) in the lab to see which case you got. These behaviours come from the create-pull-request README and were not run by the content team.

### The follow-up question

Fixing fault 2 alone would have **stopped the bad pull request**: the failing test step would have failed the job, so the pull request step would not have run, and the reviewer would never have seen it. It would not have fixed faults 1 and 3. And it would not have caught a wrong change that the tests do not cover, which is why a person still reviews every pull request.
