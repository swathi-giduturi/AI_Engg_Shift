# Code check: 15.5 Technical leadership and mentoring

- Date: 2026-11-27
- Python version: 3.12.13 (`/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
- Files read: `lab.md`, `solution.md`, `exercise.md`, `debug.md`, `lesson.md`
- Method: searched every Markdown file in the folder for Python code fences (` ```python `, ` ```py `). None were found, so no sample was written, run or syntax-checked.

## Sample table

| Source file and section | OFFLINE / LIVE | Result |
|---|---|---|
| (none) | - | No Python code blocks in this folder |

The fenced blocks in this folder are plain text (`text`) and one Mermaid diagram (`lesson.md`, section 4). None of them is a runnable script or module. The lesson, lab, exercise, debug and solution tasks are documents and one conversation, and the lesson states that no install, API key or model call is needed.

## Counts

- Ran (OFFLINE): 0
- Passed: 0
- Failed: 0
- Syntax OK (LIVE, py_compile only): 0
- Skipped: 0

## Failures

None.

## Notes

- LIVE samples were not executed. There are no LIVE samples in this folder, so none were run or checked for syntax.
- No packages were installed, and no API calls, Docker, cloud CLI or network calls were made.
- The only file created is this `code-check.md`. No other file in the folder was edited.

## Deepening run (2026-11-27)

- Scope: Python fences under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md`, `cheatsheet.md`, plus blocks named as failures in this file (none are named; the Failures section above says "None").
- Python: 3.12.13, `coderun/.venv/bin/python` (the sandbox venv).
- Copies and runs: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/15.5/run_20261127_220707/`
- Method: each block copied unchanged into its own folder and run with `python -I` from that folder. The macOS shell has no `timeout` command, so the 60 second limit was enforced with a subprocess timeout. No packages installed, no network, no API, no Docker, no cloud CLI.
- The stated edits in the lab (step 3 of lab 7, lab 8 and lab 9) were also run as separate variant copies in `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/15.5/run_20261127_220707/variants/`. These are extra checks against the expected outputs, counted separately below.

## Counts

- Python blocks found under deepening headings: 3 (all in `lab.md`)
- Ran (OFFLINE, block as written): 3
- Passed: 3
- Failed: 0
- Variant runs (lab edits described in the text, OFFLINE): 3, passed 3
- Syntax OK (LIVE, py_compile only): 0
- Skipped: 0
- Not run: 0

## Sample table

| Source file and section | OFFLINE / LIVE | Result |
|---|---|---|
| `lab.md` section 7, `review_lint.py` | OFFLINE | PASS: 4 findings lines matched; variant after fix printed `0 findings` |
| `lab.md` section 8, `trials.py` | OFFLINE | PASS: four lines matched; variant with `task-c` edited matched (0.58 / 1.00 / 0.25 / empty list) |
| `lab.md` section 9, `settings_check.py` | OFFLINE | PASS: two FINDING lines matched; variant with deny rule and `command` hook printed `no findings` |

## Excluded from running

- `solution.md` "Part D — reference tools (added 2026-11, deepening, learning prototype)" has two Python blocks (lines 265 and 329). The heading does not contain the exact text "(added 2026-11, deepening)" (it reads "..., deepening, learning prototype)"), so they were not run under the literal rule. If they should count, they can be run in a follow-up.
- Non-Python fences under deepening headings (json, text) were not run: 13 blocks, in `lesson.md` (5), `lab.md` (5), `exercise.md` (2) and `debug.md` (1).

## Failures

| File | Where | Error | Likely cause |
|---|---|---|---|
| (none) | - | - | - |

## Notes

- The "Sample table" and "Counts" sections above the new section describe the earlier run from before the deepening blocks were added. This section is the current result.
- Only this file was edited in the lessons folder. All copies and run output are in the scratchpad.
