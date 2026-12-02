# Code check — 3.1 Claude Code basics

- **Date:** 2026-11-27
- **Python:** 3.12.13 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv`, pytest 9.2.0)
- **Work folder (all files written here, nothing else touched):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_03-claude-code_3.1-claude-code-basics/`
- **LIVE samples were not executed.** This folder has no LIVE samples: no Python block calls the Claude API, another paid API, a cloud account, Docker or Claude Code. Every runnable sample is OFFLINE and was run. No package was installed and no API key was used.

## Files read

`lab.md`, `exercise.md`, `debug.md`, `solution.md` read in full. `lesson.md` was checked by listing its code fences: it contains mermaid, text, bash, markdown and json blocks and no Python block, so its prose was not read line by line. Fragments such as one-line illustrations were not counted as samples.

## Sample table

| # | Source file and section | Sample file | Kind | Result | Evidence |
|---|---|---|---|---|---|
| 1 | lab.md, Step 0 item 5 | `lab/app.py` | OFFLINE | PASS | `python -m pytest` in `lab/`: 1 passed |
| 2 | lab.md, Step 0 item 6 | `lab/test_app.py` | OFFLINE | PASS | Same run as row 1 |
| 3 | solution.md, A.1 + A.7 (combined) | `textkit/textkit.py` | OFFLINE | PASS | Before state: word_count only. After state: word_count + truncate. Imports clean |
| 4 | solution.md, A.2 | `textkit/test_textkit.py` | OFFLINE | PASS | 3 passed (before and after state) |
| 5 | solution.md, A.3 | `textkit/test_truncate.py` | OFFLINE | PASS | Before: collection ImportError naming `truncate`, as the text says. After: 7 passed |
| 6 | exercise.md, Check 3 | `textkit/test_acceptance.py` | OFFLINE | PASS | 10 passed, against the reference `textkit.py` |
| 7 | solution.md, A.11 | `textkit/test_report.py` | OFFLINE | PASS | Before (no `report.py`): collection error, as the text says. After: 4 passed |
| 8 | solution.md, A.11 | `textkit/report.py` | OFFLINE | PASS | With row 7: 4 passed. Full `textkit/` run: 28 passed |
| 9 | exercise.md, Check 5 | `textkit/test_acceptance_report.py` | OFFLINE | PASS | 4 passed |
| 10 | debug.md, broken kit | `notes-kit/notes.py` | OFFLINE | PASS | Symptoms confirmed: `pytest` 2 passed; `search_notes('release')` gives `[1, 3]`; `search_notes('Release')` gives `[]` |
| 11 | debug.md, broken kit | `notes-kit/test_notes.py` | OFFLINE | PASS | 2 passed; both tests pass although the bug is present, as debug.md says |
| 12 | solution.md, B.6 (derived) | `notes-fixed/notes.py` + `test_notes.py` | OFFLINE | PASS | Derived, not a shipped file: the B.6 one-line change plus the B.6 test. New test against broken code: 1 failed, 2 passed. After the fix: 3 passed; `search_notes('Release')` gives `[1, 3]` |

Summary: 12 samples found, 12 run, 12 PASS, 0 FAIL, 0 SYNTAX OK (no LIVE samples), 0 SKIPPED.

Row 3 is one file combined from two blocks in solution.md (A.1 and A.7). Rows 5 and 7 are marked PASS because each fails at collection in its "before" state exactly as the text promises, and passes in its "after" state.

## Failures

None.

## Notes

- The "Interrupted: 1 error during collection" line shown by a plain `python -m pytest` in `textkit/` before `truncate` exists matches exercise.md R6 and solution.md A.4. The word_count tests did not run in that state, as the text says.
- Row 12 relies on the B.6 fragments (solution.md lines 368 and 374) being applied to a copy of the kit. It was not run as a shipped file.
- Not checked: the `python3 -c "import os; ..."` one-liners and the `grep` and `diff` commands in the lab and exercise text. They are shell commands, not Python samples.
