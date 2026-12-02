# Code check: 3.3 CLAUDE.md and memory

- **Date:** 2026-11-27
- **Python:** 3.12.13 (project venv in the scratchpad coderun folder), pytest 9.2.0
- **Files read:** lab.md, solution.md, exercise.md, debug.md, lesson.md (lesson folder not edited)
- **Work folder (all runs):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_03-claude-code_3.3-claude-md-and-memory/`

**LIVE samples were not executed.** This folder has no Python sample that needs the Claude API, Claude Code, a cloud account or Docker, so the LIVE syntax and import check had nothing to run. The bash scripts in these files (for example `run_test.sh`, `fake_claude.sh`, `team_setup.sh`, `before_after.sh`) were not run, because they are not Python.

## Results

| Source file and section | Sample file (work folder) | Category | Result |
|---|---|---|---|
| exercise.md, Starter files (`src/parcel/log.py`) | `parcel-test/before/src/parcel/log.py` | OFFLINE | PASS (imported by the test) |
| exercise.md, Starter files (`src/parcel/tracking.py`) | `parcel-test/before/src/parcel/tracking.py` | OFFLINE | PASS (imported by the test) |
| exercise.md, Starter files (`src/parcel/old_rates.py`) | `parcel-test/before/src/parcel/old_rates.py` | OFFLINE | PASS (import ran; `price_for(2)` printed 4.9) |
| exercise.md, Starter files (`tests/test_tracking.py`) | `parcel-test/before/tests/test_tracking.py` | OFFLINE | PASS (1 passed) |
| lab.md, step 4 (`src/shop/errors.py`) | `shop/src/shop/errors.py` | OFFLINE | PASS (imported by the test) |
| lab.md, step 5 (`src/shop/cart.py`) | `shop/src/shop/cart.py` | OFFLINE | PASS (imported by the test) |
| lab.md, step 6 (`src/shop/legacy/old_cart.py`) | `shop/src/shop/legacy/old_cart.py` | OFFLINE | PASS (import ran; `cart_total([250, 199])` printed 449; no test covers it) |
| lab.md, step 7 (`tests/test_cart.py`) | `shop/tests/test_cart.py` | OFFLINE | PASS (2 passed) |
| solution.md, A.4 (`grade.py`) | `grade.py` | OFFLINE | PASS (check kit: 12 of 12 PASS; no argument gives exit 2 and a usage line) |
| solution.md, C.2 (`rule_homes.py`) | `rule_homes.py` | OFFLINE | PASS (check kit 5a, 5b, 5c PASS; output matches the expected file; missing argument gives exit 2) |
| solution.md, C.3 (`survival_table.py`) | `survival_table.py` | OFFLINE | PASS (check kit 5d, 5e PASS; missing column gives exit 2 and no stdout) |
| debug.md | none | none | No Python blocks (bash, text and markdown only). Nothing to check. The debug task's broken and fixed versions are bash scripts and were not run. |
| lesson.md | none | none | No Python blocks (mermaid, markdown and bash only). Nothing to check. |

**Totals:** 11 Python samples. OFFLINE 11: PASS 11, FAIL 0, SKIPPED 0. LIVE 0 (not executed; no LIVE Python samples present). All 11 files also pass `py_compile`.

**Check kits run:** `check_grader.sh` (exercise.md, check 2) 12 of 12 PASS. `check_part2.sh` (exercise.md, check 5) checks 5a to 5e PASS. The six "playbook mentions" lines in `check_part2.sh` FAIL (see Failures).

## Deviations from the instructions

- `pip install -e` was not run (installs are not allowed). The lab and exercise code was run with `PYTHONPATH=src` and `python -m pytest`. The `pytest -q` command runs from the shop folder.
- The check kits were copied into the work folder with their `$HOME/parcel-work` path changed to the work folder. `python3` was a symlink to the venv Python in `work/bin`.
- The text's `~/parcel-test` and `~/parcel-work` folders were replaced by work folders `parcel-test/before`, `shop` and the work root, so nothing was written outside the work folder.
- The survival table and rule-homes checks use the fixture data written by `check_part2.sh`. The text gives no other sample input.

## Failures

No code sample failed.

One check-kit group reports FAIL, and it is not a code defect:

- **Command:** `bash check_part2.sh` (in the work folder)
- **Lines:** `5 playbook mentions` for `/clear`, `/compact`, `/rewind`, `Esc`, `## Compact Instructions` and `git`
- **Error:** `grep: playbook.md: No such file or directory`
- **Likely cause:** `playbook.md` is the learner's Part 2 deliverable (R6). It is not part of the code samples, so it is not in the work folder. Once the learner writes it, these six lines can pass or fail on its content.
