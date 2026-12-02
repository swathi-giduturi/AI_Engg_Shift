# Code check: 3.4 Settings and permissions

- **Date:** 2026-11-27
- **Python:** 3.12.13 (virtual environment in the scratchpad coderun folder), pytest 9.2.0
- **Sources checked:** `solution.md`, `exercise.md`, `debug.md`, `lesson.md`. `lab.md` has no Python code blocks. `lesson.md` has none either.
- **Work folder (copies only, nothing in the lesson folder was edited):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_03-claude-code_3.4-settings-and-permissions/`

## Results

| # | Source file and section | File written | Class | Result | What was run and seen |
|---|---|---|---|---|---|
| 1 | `solution.md`, A.4 Reference `settings_report.py` | `reports/settings_report.py` | OFFLINE | PASS | Ran with reference settings from A.1 and A.3. Exit 0. Output matches the expected block in A.4 (defaultMode line, 8 deny, 1 ask, 4 allow lines). |
| 2 | `exercise.md`, Project setup, `report.py` | `reports/report.py` | OFFLINE | PASS | Printed `42`, exit 0. |
| 3 | `exercise.md`, Project setup, `test_report.py` | `reports/test_report.py` | OFFLINE | PASS | `pytest -q`: 1 passed. |
| 4 | `exercise.md`, Check kit part 1, `rule_model.py` | `reports/rule_model.py` and `debug/rule_model.py` | OFFLINE | PASS | No `__main__` block, so checked by compile and import only. Both copies compile and import. Its behaviour is exercised through the check kit (row 5) and the repro script (row 6). |
| 5 | `exercise.md`, Check kit part 2, `check_exercise.py` | `reports/check_exercise.py` | OFFLINE | PASS | Exit 0, 57 lines starting with PASS, 0 FAIL. Run against the reference files from `solution.md` (A.1 settings, A.3 local settings and `.gitignore`, A.4 script), with `python3` on PATH resolving to the venv. See note 1. |
| 6 | `debug.md`, Reproduce the symptoms offline, `repro.py` | `debug/repro.py` (with `debug/rule_model.py`) | OFFLINE | PASS | Original settings: all 12 rows match the table in `debug.md` exactly. Fixed settings (`solution.md` B.2): the output matches the B.2 expectation (deny for 1, 2, 3b, 3c, 4, 6; allow for 2b, 2c, 3, 5; mode for 1b, 2d). Settings files are valid JSON. |

**Counts for Python samples:** ran 6, passed 6, failed 0, syntax-only 0, skipped 0. Total samples: 6 Python blocks, all OFFLINE.

**Symptoms in `debug.md` confirmed by the original file:** Symptom 1 (`Write` rule does not stop `Edit`) shows as row 1 = `mode`. Symptom 2 (`git *` allows push) shows as row 2 = `allow`. Symptom 3 (`pip *` deny covers `pip list`) shows as row 3 = `deny`.

## LIVE samples

- No Python block in these files needs the Claude API, Claude Code, or any paid service. So there are 0 LIVE samples and 0 syntax-only checks.
- **LIVE samples were not executed.** The optional live route in `debug.md`, and Part 4 of `exercise.md` (`claude --permission-mode dontAsk`, `claude`, and the `/status`, `/permissions` and `Shift+Tab` checks), were not run. They are Claude Code sessions and need a model call.

## Failures

None.

## Notes

1. **Check kit, first run.** The first run gave `FAIL A9 .gitignore keeps the local settings file out of the repository`. Cause: my setup had not created `.gitignore`, which `solution.md` A.3 specifies. I created it with the two lines from A.3 and reran. All 57 checks then passed. This was a setup gap in my copy, not a bug in the sample.
2. **Environment items the kit does not cover.** Part A check A5 tests the path string `~/cc-lab/outside-vault/dummy-token.txt`, not a real file. I did not create that file, because it lies outside the allowed work folder. `reports/.gitignore` was created by me in the work folder only.
3. **The check kit runs on the reference files, not on a learner's files.** Results show the kit and the reference solution agree. They do not test anyone's own answer.
4. **Model simplification.** `rule_model.py` is documented as a simplified teaching model. Its PASS results show it agrees with the lesson's stated expectations, not that Claude Code behaves the same way.

## Deepening run (2026-11-27)

- **Scope:** Python code blocks in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md` that sit under a heading containing "added 2026-11, deepening". `lesson.md` and `cheatsheet.md` have no Python blocks. No block is named as a failure in this file (the Failures section above says None).
- **Python:** 3.12.13 virtual environment in the scratchpad coderun folder. Nothing installed. No test files, so pytest was not needed.
- **Work copies (nothing in the lesson folder was edited):** block copies in `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/3.4/src/`, run folders in `.../deepen/3.4/run/`.
- **Time limit:** each run was wrapped in a 60 second alarm (macOS has no `timeout` command). All runs exited 0 well inside the limit.
- **Ports:** none of the five blocks binds a port.

### Counts

- Python blocks in scope: **5** (lab.md 2, exercise.md 1, debug.md 1, solution.md 1).
- Ran: **5**. Passed: **5**. Failed: **0**. Syntax-only (py_compile, not run): **0**.
- Not run: **0** Python blocks. Live steps in the same headings (`claude` sessions, `/status`, `/permissions`, `Shift+Tab`, the optional live routes) are not Python and were not run. They need model calls.

### Results

| # | Source file and heading | Block | Class | Result | What was run and seen |
|---|---|---|---|---|---|
| 1 | `lab.md`, Step 15 "A stand-in for the new rules, offline" (line 443) | `layers_model.py` | OFFLINE | PASS | py_compile OK. No `__main__` block, so checked by import through block 2. |
| 2 | `lab.md`, Step 15, second Python block (line 642) | `layers_demo.py` | OFFLINE | PASS | Exit 0, 82 lines. Output identical to the expected `text` block after the code (lab.md line 769). Needs `rule_model.py`, copied from the `exercise.md` Check kit part 1 block as the lab instructs (that block is not in the deepening scope, used only as a dependency). |
| 3 | `exercise.md`, Part 5 "How to check it works" (line 650) | `check_part5.py` | OFFLINE | PASS | Run from a project folder holding the Part 5 reference files: `.claude/settings.json` (solution.md C.1), `managed-draft.json` (solution.md C.3), and `policy_check.py` (block 5). Output: 53 PASS lines, 0 FAIL lines, `53 passed, 0 failed`, exit 0. |
| 4 | `debug.md`, Part 2 "Reproduce part of it offline (free)" (line 238) | `repro2.py` | OFFLINE | PASS | Run twice. With the file as given (debug.md settings): output identical to the expected `text` block in debug.md (line 262). With the fixed file (solution.md B.6): output identical to the "now prints" block in solution.md (line 382). |
| 5 | `solution.md`, Part C.4 "Reference `policy_check.py`" (line 481) | `policy_check.py` | OFFLINE | PASS | py_compile OK. Imported by block 3, which ran all 53 checks. Direct call `audit_settings({"permissions": {"allow": ["Bash(*)"]}}, "project")` returned `['broad-allow']`. |

### Failures

| # | Source file and heading | Block | Error | Likely cause |
|---|---|---|---|---|
| — | None | — | — | — |

### Notes

1. The earlier sections of this file (the 02:30 run) say `lab.md` has no Python blocks. That was true then. `lab.md` has since gained Steps 15 to 23, and Step 15 is covered by this run. The earlier sections were not changed.
2. The reference files for block 3 come from `solution.md` C.1 and C.3, which are reference answers. The check shows the kit and the reference agree. It does not test a learner's own files.
3. The `layers_model.py` and `policy_check.py` checks test teaching models, not Claude Code. Their PASS results show agreement with the lesson's stated rules only.
