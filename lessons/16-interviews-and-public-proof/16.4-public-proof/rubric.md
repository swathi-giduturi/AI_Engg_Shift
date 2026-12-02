# 16.4 Rubric — grade your own exercise

Use this on your `publish_check.py` (Part A) and your Part B folder. Grade before you read `solution.md`. Be strict. For each item, point at a line of code, a line of output or a file that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | Good project prints ten `PASS` lines in the specified order and ends with `Approval recorded...` when given `approve`, exit `0` | Run check 1 |
| M2 | Bad project fails exactly the nine named checks, passes `readme_exists`, prints no prompt, exits `1` | Run check 2 |
| M3 | The matched secret text never appears in output | Check 3: `grep FAKEKEY` prints nothing |
| M4 | `secret_pattern` and `blocklist_terms` failures give file name and line number | Read the bad-project output |
| M5 | Each of the five mutations fails exactly the named check | Check 4 |
| M6 | The README is found in `.github`, the root or `docs` | Mutation 5 |
| M7 | Only the exact text `approve` approves. `yes`, empty input and end of input exit `2` | Check 1 variants |
| M8 | The tool contains no `subprocess`, no `os.system` and no `--public` | Check 5 |
| M9 | The `.git` folder is skipped in scans and in the printed file list | Run it on a folder with a `.git` and read the list |
| M10 | Standard library only; the fixtures are unedited | Read your imports; compare with the fixture script |
| M11 | Part B: a fresh `git init`, files added by name, no `.env` tracked, no real secret anywhere | `git ls-files`, `git log -p --all` search |
| M12 | Part B: `gitleaks git -v` ran with exit code `0`, and the nine-line checklist has a result beside every line | Show the output and the checklist |
| M13 | Part B: the reviewer test was done from an empty clone, with a time written down | Show the notes |
| M14 | Part B: nothing was pushed, made public or posted without your explicit "approve" | Your own record of the gate note |

### Added 2026-11 (deepening): Part C and the added lab steps

| # | Item | How to prove it |
|---|---|---|
| M15 | `repro_check.py` on the good fixture prints ten `PASS` lines in the specified order and exits `0` | Run it |
| M16 | On the bad fixture all ten checks fail, the `ci_untrusted_inline` line names `ci.yml:12` and `ci.yml:14`, exit `1` | Run it |
| M17 | Each of the six single-fault mutations fails exactly the named check, and the negative mutation (`TITLE:` under `env:`) fails nothing | Run check 3 of Part C |
| M18 | `repro_check.py` has no `subprocess`, no `os.system`, no network import | Search your file |
| M19 | Part B: no `ANTHROPIC_API_KEY` in any workflow, `permissions: contents: read` set, CI uses `uv sync --locked`, and the default test run needs no key | Show the workflow and `repro_check.py` output |
| M20 | Part B: a licence was chosen on purpose and named in the README, with one sentence of reasoning | Show the README line and your note |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Structure | One small function per check, a `CHECKS` list, and `main` only wires and prints |
| Q2 | Failure messages | Each says what to fix, not just "failed" |
| Q3 | Gate design | Failure can never reach the prompt; end of input counts as "no"; distinct exit codes for failed and refused |
| Q4 | Regex care | You can state one false positive and one false negative of your placeholder and secret rules |
| Q5 | Decoding | Files are read with errors ignored; one odd file does not crash the run |
| Q6 | README (Part B) | Covers GitHub's four items, numbered steps, named variable, real expected output, relative links only |
| Q7 | Evidence (Part B) | Results table with real numbers from 14.3 (defects found, cost, number of runs), and no unmeasured adjectives |
| Q8 | Honesty (Part B) | A "Limits and what failed" section names one real failure and the fix |
| Q9 | Audience (Part B) | `AUDIENCE.md` names a reader, their distance, two tasks and one thing they lack, and the README reflects it |
| Q10 | Talk (Part B) | One idea in one sentence; six parts adding to 10 minutes; rehearsed twice aloud; recorded fallback demo exists |

**Added 2026-11 (deepening), score the same way, maximum 8 more:**

| # | Item | What "fully" looks like |
|---|---|---|
| Q11 | Part C structure and reasons | One small function per check, a fixed list, every failure says what to fix and which file or line |
| Q12 | Stated limits of your rules | You can name two false positives or false negatives of the line-level YAML rules (for example a multi-line `run:` block, or a commented-out `--frozen`) |
| Q13 | Mock and cap (Part B) | Default path makes no live call, live needs an explicit `--live`, a call cap exists in code, and the README tells reviewers to set their own Console spend limit |
| Q14 | Talk plan | Your slide plan passes the lab's `talk_budget.py`, does not open with an outline or end on future work, and you have written three expected questions and one honest "I don't know" answer |

**Reading your score:** with the added items the maximum is 28. Take 80 percent as strong: 16 to 20 of 20 on the original items, or 23 to 28 of 28 with the added items, all with every must-have. 11 to 15 of 20 (or 16 to 22 of 28): fix the zeros and rerun the checks. 10 or below of 20 (or 15 or below of 28): redo the lesson sections that match your zeros before moving on.

---

## 3. Gaps to look for

### Architecture

- Checks are tangled into one function, so adding a check means editing many places.
- The checker runs only at the end. A better flow runs it every time before the private push, and after every README fix.
- The tool trusts the working folder and says nothing about history. Look for a missing `gitleaks git -v` step in your Part B routine.
- Part B copies a long-lived repository instead of starting fresh, so old commits go with it.
- The reviewer test was skipped or done from your own working folder, not from an empty clone.
- The repository was created with `--public`, or visibility changed before the gate.
- (Added 2026-11) Mock mode and public CI were bolted on after the code was written, so the default run spends money or needs a key. The reviewer route should be the default path.
- (Added 2026-11) A licence was copied without reading its conditions, or no licence decision is stated.
- (Added 2026-11) The release, topics and pin were done before the gate, not after "approve".

### Code

- The check for `.env` looks for the file but not for the `.gitignore` line (or the other way round).
- A blank line or a comment in `.env.example` makes the check fail wrongly.
- The `own-url` match is done on the whole text, not on link targets, so plain mentions fail.
- Case is not ignored in the blocklist match.
- `input()` is not protected against end of input.
- The README location precedence (`.github`, then root, then `docs`) is not followed.
- Exit codes are inconsistent with the specification.
- (Added 2026-11) `ci_untrusted_inline` tested only for `run:` lines, so an inline `${{ github.event... }}` in a continuation line slips through, or an `env:` assignment is wrongly flagged.
- (Added 2026-11) `--locked` and `--frozen` treated as the same, or the checker matches the exact text of a uv error, which the docs do not state.
- (Added 2026-11) Badge check accepts a full path (`.github/workflows/ci.yml`) instead of the file name.
- (Added 2026-11) The call cap counts only successful calls, or is bypassed when `USE_MOCK` is unset.

### Security

- The matched secret is printed, logged or saved in a report inside the project.
- The blocklist file lives inside the project folder, so the list of private words is itself published.
- The gitleaks report was saved inside the project, or was committed.
- A real key was used anywhere, even in a "test" file. Any key that ever touched the repository must be rotated first.
- A bypass such as "I'll fix it later" was chosen on a push block.
- The scanner was trusted for everything: no manual search for hostnames, employer or client names, real tickets or personal data.
- Pipeline logs were not checked, although they become public.
- You were unsure about your employer's rules and published anyway.
- (Added 2026-11) `ANTHROPIC_API_KEY` appears in a workflow file, or in `containerEnv` or `remoteEnv` of a `devcontainer.json`.
- (Added 2026-11) `pull_request_target` is used, especially with a checkout of the pull request's code.
- (Added 2026-11) A workflow has no `permissions:` block, so the token is not set read-only.
- (Added 2026-11) Untrusted input such as a pull request title is pasted inline into a `run` script.
- (Added 2026-11) A retry wrapper loops on every 429, including the tier-cap error that carries no `retry-after`.

### Performance

- The tool reads every file several times (once per check). Fine at this size, but you should be able to say when it would not be. Reading each file once and sharing the text is the improvement.
- A very large file or binary file is read into memory whole.
- Time to a first passing test from the README is over 10 minutes, or you did not measure it.
- The README is very long. Content beyond 500 KiB is truncated, and long documentation belongs elsewhere (a wiki, or the `docs` folder).
- The talk runs past 10 minutes because it tours every feature.
- (Added 2026-11) Reading Part C's checks reads every file per check and parses YAML by line, which is fine here. You should be able to say when a real YAML parser would be needed.
- (Added 2026-11) No worst-case cost estimate before a live run, so a reviewer cannot judge spend in advance.
- (Added 2026-11) The reviewer route needs a network fetch of every dependency with no lockfile, so the time to a first passing test is unpredictable.
- (Added 2026-11) The slide plan has more than 10 slides, or slides with more than seven lines, so the 10 minutes cannot hold it.
