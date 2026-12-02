# Code check: 13.1 Git and pull requests

**Date:** 2026-11-27
**Python:** 3.12.13 (venv: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
**Git:** 2.51.0
**Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_13-cicd-and-deployment_13.1-git-and-pull-requests/`

**LIVE samples were not executed.** This folder has no LIVE Python samples. Nothing here needed the Claude API, a cloud account, Docker or Claude Code, so no LIVE check was run and no `py_compile` was needed for LIVE code.

Files scanned: `solution.md`, `debug.md`, `lab.md`, `exercise.md`, `lesson.md`. Only `solution.md` and `debug.md` contain code fences that matter here. `lab.md`, `exercise.md` and `lesson.md` contain only shell or text fences, no Python.

## Results

| Source file and section | Mode | Result |
|---|---|---|
| solution.md, Part 1, resolved `prices.py` (lines 38-42) plus `check_prices.py` (lines 46-56) | OFFLINE | PASS: prints `OK`, exit 0 |
| solution.md, Part 1, `prices.py` after first commit (lines 13-16) | OFFLINE (fragment) | SYNTAX OK only. Illustrates one commit state and is not runnable alone. |
| solution.md, Part 1, "On add-discount" `prices.py` (lines 21-23) | OFFLINE (fragment) | SYNTAX OK only |
| solution.md, Part 1, "On add-tax" `prices.py` (lines 29-31) | OFFLINE (fragment) | SYNTAX OK only |
| solution.md, Part 2, Case 2 fix, `calc.py` (lines 218-221) | OFFLINE | PASS: `average([1,2])` returns `1.5` |
| debug.md, setup script `setup_debug.sh` (lines 14-61, shell) | OFFLINE | PASS: runs and builds `case1`, `case2`, `case3` |
| debug.md, Case 1 broken state | OFFLINE | Symptoms confirmed: `git show --stat HEAD` lists only `notes.txt`; `git status` shows ` M calc.py` |
| debug.md, Case 2 broken state | OFFLINE | Symptoms confirmed: `import calc` fails, `git status` is clean, merge commit present. See failure note below. |
| debug.md, Case 3 broken state | OFFLINE | Symptoms confirmed: `git status` clean, one commit, `notes.txt` has no TODO line |
| solution.md, Part 2, fixed versions of Case 1, 2 and 3 (shell commands) | OFFLINE | PASS: each repo ends with a clean `git status`, with the intended commit or file content |

Counts: OFFLINE 8 checks run (2 Python samples passed, 3 fragments syntax-checked, debug script and 3 debug symptoms plus 3 fixes verified via git). LIVE 0. Skipped 0. Failures 0 against the Python code.

Note on the debug fixes: the fixes were applied only in the scratch copies under the work folder. No file in the lesson folder was edited.

## Failures

None in the Python samples.

One text mismatch, not a code failure. The debug.md Case 2 says `python -c "import calc"` fails with a `SyntaxError`. The real error is `IndentationError: expected an indented block after function definition on line 1`. `IndentationError` is a subclass of `SyntaxError`, so the statement is still true, but the lesson could name the exact error type.

## Not run

- The git command blocks in solution.md Part 1 (the commit and merge sequence, the "Bad change A/B/C" sections) and the matching shell in the exercise were not run in full. They are shell, not Python, and the push step (`git push` to a local bare remote) is outside the run rules for this check. Only the Python code and the debug task were run.
- The Python fragments were checked for syntax only, not run, because they are not standalone scripts.

## Deepening run (2026-11-27)

**Scope:** Python code blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`, plus any Python block named as a failure in this file. No block is named as a failure in this file (the Failures section above says "None in the Python samples"), so nothing was added on that basis.

**Python:** 3.12.13 (venv in the scratchpad `coderun` folder). **Git:** 2.51.0.
**Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.1/solution-part1b-bisect-script/`

**Counts**
- Code fences under deepening headings: 41. Python: 1 (`solution.md`, "The bisect script", fence at line 185). Shell or text: 40.
- Python blocks run: 1 of 1. Executions: 8 (six commit checks, one `git bisect run`, one import check on c1 and c4).
- PASS: 1. FAIL: 0. Not run: 40 shell or text blocks (outside the Python-only scope). `py_compile` needed: 0. Docker, cloud, paid API, port and package installs: none used.

**Results**

| Source | Check | Expected (lesson text) | Actual | Result |
|---|---|---|---|---|
| solution.md line 185, `bisect_check.py`, run on c1 to c6 | exit codes | `0 125 0 1 1 1` | `0 125 0 1 1 1` | PASS |
| same, import of `discount` on c1 | printed value | `90.0` | `90.0` | PASS |
| same, import of `discount` on c4 | printed value | `-900` (the text says `-900.0`) | `-900` | PASS (value matches; the text's `.0` is cosmetic, since `price * pct` is integer arithmetic here) |
| `git bisect start HEAD HEAD~5 --` then `git bisect run` with the script | first bad commit | `c4: simplify apply` | `07471f1 c4: simplify apply` | PASS |

The fixture was built by running the `setup_drill.sh` block from `exercise.md` Part 2 once. That block is shell, not Python, so it is not counted as a checked block. It is plain local git with a local bare remote, and it made no network calls.

**Failures**

| File | Block | Error | Likely cause |
|---|---|---|---|
| None | None | None | None |

**Not run**
- 40 shell or text blocks under deepening headings, including the `setup_debug_extra.sh` script for Cases 4 and 5 in `debug.md`, the Part 5 and Part 6 command blocks in `lesson.md`, the `lab.md` Steps 19 to 32 shell blocks, and the `solution.md` Case 4 and Case 5 shell blocks. Not run because the scope was Python only.
- `solution.md` line 380 is a Python block, but it sits under "Part 2: Debug task answers", which has no deepening tag, so it is out of scope and was not run.
