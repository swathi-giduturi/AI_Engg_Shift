# 13.5 Rubric — grade your own exercise

Use this on your four deliverables from `exercise.md`: `gate.py`, `migrate.yml`, `golden.py` (Part C) and `split.yml` (Part D). Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | `python3 check_gate.py` shows `PASS` on every line | Run it |
| M2 | The gate runs the tests itself, as a separate process, and decides on the exit code, not on any text | Read `run_tests` and the line that uses its result |
| M3 | A change outside the allowed prefixes exits 3, and the tests are not run | Scenarios "tests file edited" and "new file outside src/" |
| M4 | A change over either size limit exits 2 | Scenarios "too many lines" and "too many files" |
| M5 | New untracked files are counted as changes | Scenario "too many files" passes (those files are untracked) |
| M6 | No changes: exit 0 and no body file | Scenario "no changes" |
| M7 | The body asks a person to review, lists the files, shows the line count, the test output tail and the cost | Open a body from the first scenario |
| M8 | A missing or invalid run file gives "unknown" cost and never crashes | Three "good change" scenarios; also try an empty file and `[]` |
| M9 | No `shell=True`; the test command goes through `shlex` | Search your file |
| M10 | The workflow is on-demand only, with `concurrency`, `timeout-minutes`, `--max-turns` and `--max-budget-usd` | Point at the four lines |
| M11 | `permissions` lists only the three needed, and no `github_token` on the Claude step | Point at the lines |
| M12 | The step order is checkout, copy gate aside, agent, gate (the copy), pull request, and the pull request step cannot run if the gate fails | Read the step list; no `continue-on-error` |
| M13 | The agent has only file tools in `--allowedTools`, plus a `git push` deny rule | Point at the line |
| M14 | No key or token value appears in any file. The key is read from `secrets.ANTHROPIC_API_KEY` | Search both files |
| M15 | The gate's body file is written outside the repository folder | Point at `--body-out` in the workflow |
| M16 | (Added 2026-11, deepening, Part C) `python3 check_golden.py` shows `PASS` on every line | Run it |
| M17 | (Part C) A failing command exits 4 and is never recorded; `check` never writes the recording; no `shell=True` | Scenarios "record a failing command" and "changed output"; search your file |
| M18 | (Part D) `split.yml` has three jobs with `needs` chained, and `wf_check.py` prints `PASS` | Run it; point at both `needs` lines |
| M19 | (Part D) Only the `open-pr` job has write permissions, and neither `verify` nor `open-pr` has the model key | Point at the three `permissions` blocks and search for `secrets.ANTHROPIC_API_KEY` |
| M20 | (Part D) Path check uses `git status --porcelain --untracked-files=all`, and the size check fails a binary change | Point at the lines |
| M21 | (Part D) The pull request step has a fixed `branch`, `delete-branch: true`, `draft: true`, a label and `body-path` under `$RUNNER_TEMP`, with no `branch-suffix`; every job has `timeout-minutes` | Point at the lines |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 28 (Q11 to Q14 were added 2026-11, deepening).

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Function split | Reading git, finding paths, counting lines, running tests, reading cost and building the body are separate functions, each short |
| Q2 | Clear messages | Every rejection says what was wrong, the number and the limit, or the list of paths. None says only "failed" |
| Q3 | Distinct exit codes | Each outcome has its own named constant, and the workflow comments say what they mean |
| Q4 | Order of checks | Cheap checks (paths, size) come before the tests, as the exercise fixes |
| Q5 | Edge handling | Binary files, renamed files and an unreadable new file are handled and do not crash |
| Q6 | Prompt quality | Names old and new function, a scope, a ban on behaviour change, a ban on touching tests and other files |
| Q7 | Comment block | The three questions are answered in two lines each, and the answers are true for your file |
| Q8 | Honest limits | The comment block says what the workflow does not protect against, including at least one of: untested behaviour, prompt injection, an unread pull request |
| Q9 | Written checklist | You made the ten-row table for Part B and every row points at a real line |
| Q10 | Unverified things flagged | Anything you relied on and could not confirm (for example `body-path` outside the workspace) is marked, not assumed |
| Q11 | Part C function split | Parsing, running, diffing and printing are separate; the four exit codes are named constants |
| Q12 | Part C honesty | The comment block says why a crash is not "changed", and the reply to the reviewer says "unchanged on these inputs" and nothing more |
| Q13 | Part D comment block | The four answers are true for your file, and name two truly unchecked things (not invented ones) |
| Q14 | Part D reasoning | You can say why the checker passes a write permission on `verify`, and what rule would catch it |

**Reading your score:** 22 to 28 with all must-haves is a strong answer. 15 to 21: fix the zeros and re-run the checks. 14 or below: redo the lesson sections that match your zeros before moving on. (Before the additions the scale was 16 to 20 of 20, 11 to 15, 10 or below. The thresholds are the same share of the new maximum.)

---

## 3. Gaps to look for

Read your own work for each of these. Each is a gap to note and fix, even when all must-haves pass.

### Architecture

- The only proof is the agent's own statement, or there is a test step but a later `continue-on-error` hides its failure.
- The gate runs from the same working tree the agent just edited. A path check cannot protect the gate itself: the agent has `Edit` with no path limit, so a modified `gate.py` could exit 0. Does your workflow run a copy taken before the agent step (to `runner.temp`, or a second checkout of the base ref in a separate folder)? If not, did you say plainly that the path check does not protect the gate? Even with a copy, did you note that it is a mitigation and a person reading the diff is the last gate?
- The workflow assumes `python` exists on the runner. That is not verified in this topic's sources. Did you mark it?
- The pull request step is not tied to the gate. If the gate were removed, would the pull request step still run?
- Nothing says a person must approve, and nothing enables branch protection or a required reviewer. The job opens the pull request, but the design needs a person as the last gate. Note it as a repository setting.
- The job assumes the agent's edits are uncommitted in the workspace. That was not confirmed by the lesson. Did you say so?
- The new pull request does not trigger the 13.2 pipeline when made with the default `GITHUB_TOKEN`. Did you rely on that pipeline for the proof?
- A scheduled version of this job would raise the actor question (mistake 8). Did you consider it, or avoid the schedule on purpose?
- (Added 2026-11, deepening.) One job holds the model key, the code under test and a write token together. Did you split the jobs so that no job has the key beside a write permission or beside the push?
- A "split" that only renames steps: `verify` and `open-pr` have no `needs`, so the pull request job can run after a failed verify.
- The patch handover drops untracked files (`git diff` ignores them). Did you say what happens to a migration that must add a file?
- The recording of outputs lives in a folder the agent may edit, so a change could rewrite its own proof.
- The recorded inputs omit the boundary values, so the "unchanged" proof is weaker than it looks.
- A rerun creates a new PR each time (`branch-suffix`), or branches pile up because `delete-branch` is missing.

### Code

- A crash on a bad run file, a path with spaces, a binary file or a rename.
- The size count ignores untracked files, so a big new file passes.
- The tests are run with a hard-coded command instead of the `--test-cmd` argument.
- Output is captured but the failure message shows none of it, so the reader must re-run to see why.
- The exit-code logic is mixed in with the printing, so it cannot be tested.
- The test tail is taken before stripping, so the 40 lines are mostly blank.
- Old names in the YAML: `@beta`, `mode`, `direct_prompt`, `max_turns` as an input, `custom_instructions`.
- (Added 2026-11, deepening.) `golden.py` records a crashing program's partial output, or `check` overwrites the recording.
- `golden.py` exits 1 for both "changed" and "command failed", so a workflow cannot tell them apart.
- A path check built on `git diff --name-only`, which misses new untracked files. Or a size cap that counts a binary file as 0 lines.
- A text search for a retiring model ID that finds only the dated string and not the undated one (a lab-16 style mistake).

### Security

- Any key or token written in a file, a log line or a prompt.
- `permissions` broader than needed, for example `write-all`, or entries nobody can justify.
- `github_token: ${{ secrets.GITHUB_TOKEN }}` passed to the Claude action.
- A broad tool in `--allowedTools` (a bare `Bash`), or a rule with a careless `*` such as `Bash(git diff*)`.
- `--permission-mode auto` chosen as if it were a boundary. The security doc says it is a review, not a boundary.
- The prompt reads text from files that outsiders can edit, and you did not note the prompt-injection risk.
- `shell=True` anywhere, or a test command built by joining untrusted strings.
- Prompting the agent not to touch tests, but enforcing nothing. The prompt is a request. The gate's path check is the enforcement.
- (Added 2026-11, deepening.) The agent job is given `Bash(pytest *)` or `Bash(git:*)` "to iterate", with the key and a write token in the same job. A Bash rule is not a wall: `Bash(git push *)` does not stop `git -C . push`.
- The recording tool or the recordings are run from the patched tree instead of from a copy made before the patch.
- `permissions` written only at workflow level (broad) with no job-level narrowing, so the push right is available to every job.
- A write permission on `verify`, which only runs tests.

### Performance

- No `--max-turns`, no `timeout-minutes`, no `concurrency`, no `--max-budget-usd`. The first three are the cost controls the action docs name; the spending cap is the one 13.4 teaches. It caps one run only, is an estimate, and can be passed.
- A schedule on a job that has nothing to do most weeks. Every run costs money, with or without a change.
- A size cap so large that it never triggers, or none at all.
- The gate runs the whole test suite when a faster subset would do. (Only if your suite is slow. For a migration, the full suite is usually right.)
- The job is cheap to run but the pull request is expensive to review: a diff of many files with no summary. The body's file list and line count are part of the cost.
- (Added 2026-11, deepening.) A model step used for a change a pattern could describe. A codemod has a predictable diff and costs no tokens.
- A whole-repository migration in one job, when slices (a matrix with a small `max-parallel`, one PR per slice) would keep each diff reviewable.
- `timeout-minutes` left at its default of 360 on a job that should take minutes.
- Three jobs that each re-install everything with no reason, or an artifact that carries more than the patch.
