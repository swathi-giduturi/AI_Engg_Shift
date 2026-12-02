# Code check: Lesson 4 module lab

- Date: 2026-11-27
- Folder checked: `lessons/04-extending-claude-code/module-lab/`
- Python: 3.12.13 (venv interpreter, pytest 9.2.0)
- Files read: `lab.md`, `starter.md`, `solution.md` (no `exercise.md`, `debug.md` or `lesson.md` in this folder)
- Work folder used: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_04-extending-claude-code_module-lab/`

## Results

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | `starter.md`, "`src/notes.py`" block (line 60) | OFFLINE | PASS | Written to `src/notes.py`. Imported by the tests and by sample 2 without error. |
| 2 | `starter.md`, "`src/report.py`" block (line 79) | OFFLINE | PASS | Written to `src/report.py`. Ran `report(add_note([], 'Buy Milk'), 'milk')`, which printed `0 notes mention milk` (exit 0). The text states no expected output here, so this checks only that it runs. |
| 3 | `starter.md`, "`tests/test_notes.py`" block (line 90) | OFFLINE | PASS (matches text) | `python -m pytest -q` gave `2 failed, 1 passed`. The text says "two tests fail (case-insensitive search, extra spaces) and one passes". The real failures are the same two tests. |
| 4 | `solution.md` (all code blocks) | n/a | No runnable Python | `solution.md` has only bash, json, text and markdown fences. Its fixed `notes.py` is described in prose, not given as a Python block, so the fixed version was not run. |
| 5 | `lab.md` | n/a | No Python blocks | Prose and task lists only. |

Summary counts: OFFLINE samples 3 (PASS 3, FAIL 0). LIVE samples 0. SYNTAX OK 0. SKIPPED 0.

LIVE samples were not executed. The folder has no LIVE samples, so none were run and none were syntax-checked. No packages were installed, and no API key was set or used.

## Failures

No unexpected failures. Two tests fail when `tests/test_notes.py` runs, and the lab text says they should. They are the planted faults the lab asks the learner to fix.

Expected failures, as observed:

1. Command: `cd <work folder> && .venv/bin/python -m pytest -q`
   - `FAILED tests/test_notes.py::test_find_is_case_insensitive`: `assert [] == [{'text': 'Buy Milk'}]`
   - Likely cause: `find_notes` does `word in n["text"]` without lowercasing, so `"milk"` does not match `"Buy Milk"`. This is the planted case-sensitivity fault.
2. Same command.
   - `FAILED tests/test_notes.py::test_word_count_ignores_extra_spaces`: `assert 3 == 2`
   - Likely cause: `word_count` uses `text.split(" ")`, which yields an empty string for each extra space, so `"a  b"` gives 3 items. The planted fault is the explicit `" "` separator. A plain `split()` would fix it.

## Not checked

- `solution.md` has no runnable fixed `notes.py`, so the fixed version the text describes was not executed. If the content team wants that check, the fixed file needs to be added as a code block.
- The `report.py` sample has no stated expected output, so the run only confirms it executes.
