# Code check: 1.9 Prompt basics

## Deepening run (2026-11-27)

**Scope.** Python blocks under headings that contain "deepening" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`. A block counts when its nearest heading chain contains "deepening". No block in `code-check.md` was named as a failure, because this file did not exist before the run.

**Counts**

| Measure | Count |
|---|---|
| Python blocks found under deepening headings | 10 |
| Run with the venv Python (60 s limit each) | 4 |
| Ran and passed (exit 0, output matches the text) | 4 |
| Ran and failed | 0 |
| Syntax-checked only with `py_compile` (not run, needs API, a model download or undefined names) | 6 |
| Blocks named as failures in this file | 0 |

Passed-run detail: `exercise_01` printed 22 checks, all `PASS`. `lesson_04` printed `(0.6432, 0.9568)`, which matches the text's "about (0.64, 0.96)" when rounded.

**Results by block**

| Block (source) | Heading | Result | Note |
|---|---|---|---|
| lesson_01 (lesson.md, 3.14 section) | Tool descriptions and Structured Outputs preview | py_compile only | Calls the live API (`messages.parse`). Not run. |
| lesson_02 (lesson.md, Part 4) | Part 4 — pin thinking and effort | PASS (ran) | Defines `ask_pinned` only. It has no output, so exit 0 is the check. Needs `MODEL` and `client` from earlier code. |
| lesson_03 (lesson.md, Part 5) | Part 5 — injection row | py_compile only | Needs `ask`, `CLEAR_PROMPT`, `CLEAR_SYSTEM` and the live API. Not run. |
| lesson_04 (lesson.md, Part 6) | Part 6 — intervals | PASS (ran) | Output `(0.6432, 0.9568000000000001)`, matches "about (0.64, 0.96)". |
| lesson_05 (lesson.md, Part 7) | Part 7 — consistency score | py_compile only | Needs `sentence_transformers`, which is not installed, and a model download. Not run. |
| exercise_01 (exercise.md, Check 5) | Check 5 — Part B, offline | PASS (ran) | 22 of 22 checks PASS. See support files below. |
| solution_01 (solution.md, A5) | A5 `triage_extras.py` | PASS (ran) | Imports cleanly with `bug_triage.py` present. No output by design. |
| solution_02 (solution.md, A5) | A5 hostile report comparison | py_compile only | Calls the live API through `bt.ask`. Not run. |
| solution_03 (solution.md, Fault 4) | Fault 4 fixed calls | py_compile only | Fragment. Uses `test_version`, `client` and `MODEL` from elsewhere, and the live API. Not run. |
| solution_04 (solution.md, Fault 4) | Fault 4 fixed calls | py_compile only | Fragment, as solution_03. Not run. |

**Support files for `exercise_01` and `solution_01`.** These are copies, not counted in the totals. The Check 5 block imports three modules that are not deepening blocks, so they were copied from the same lesson folder:
- `bug_triage.py` from the `solution.md` "A2. The full file" block.
- `fake_llm.py` from the `exercise.md` "Check kit, part 1" block.
- `triage_extras.py` from the `solution.md` A5 block (`solution_01`).

**Failures**

| Block | Where | Error | Likely cause |
|---|---|---|---|
| None | None | None | None |

**Not covered**
- The `lab.md` heading "## Part B — deeper checks (added 2026-11, deepening)" at line 553 holds no code. Its Steps 14 to 22 follow as separate `##` headings without the tag. Those steps contain about 15 Python blocks, some of which call the API (Steps 15 and 16 have optional live calls). They were left out because the scope is blocks under tagged headings. Say so if you want them run.
- `debug.md` and `cheatsheet.md` have "deepening" only in text, not in a heading that owns a Python block. The `cheatsheet.md` "Added 2026-11 (deepening)" section has no code.
- Nothing bound a port, so port 8000 was not involved. Nothing was installed, and no paid or live API was called.

**Where the scratch files are.** Blocks: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.9/blocks/`. Run folders: `.../deepen/1.9/runs/`. Raw results: `.../deepen/1.9/results.json`.
