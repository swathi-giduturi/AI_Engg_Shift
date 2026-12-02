# Code check: 16.2 System design for agentic systems

- Date: 2026-11-27
- Python version: 3.12.13 (checker venv: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python)
- Folder checked: /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.2-agentic-system-design/

## Result

No runnable Python samples were found in this folder. The files were read and searched for fenced Python blocks (` ```python `, ` ```py `, and unlabelled blocks). None were found.

- Files read: lab.md, solution.md, exercise.md, debug.md, lesson.md
- Other markdown files searched for Python fences (cheatsheet.md, interview.md, quiz.md, review.md, rubric.md, resources.md): none found
- Fenced blocks present: only `mermaid` (architecture diagrams) and `text` (cheatsheet). These are diagrams and text, not scripts.
- Imports from anthropic, mcp, claude_agent_sdk or pydantic: none found in the folder.

| Source file and section | Mode | Result |
|---|---|---|
| (none) | - | No Python samples to run |

## Counts

- Samples found: 0
- Ran (OFFLINE): 0
- Passed: 0
- Failed: 0
- Syntax only (LIVE): 0
- Skipped: 0

## Failures

None.

## Notes

- LIVE samples were not executed. There were no LIVE samples in this folder either.
- Nothing was installed, and no API calls were made. No file in the lesson folder was edited, except this code-check.md.
- The lesson's lab, exercise and debug tasks are design exercises on paper. Their solution is a design text, not code, so there is no runnable output to compare.

## Deepening run (2026-11-27)

- Scope: every ```python block under a heading containing "(added 2026-11, deepening)" in lesson.md, lab.md and solution.md. debug.md, exercise.md and cheatsheet.md have no python blocks. No block is named as a failure in this file (the previous "Failures: None" stands).
- Note: the "Result" section above says no Python samples exist in this folder. That is wrong for the deepening material and is superseded by this run.
- Runner: each block copied to its own folder under `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/16.2/run/`, run with `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`, 60 second limit, offline. No install, no network, no port bound.
- Solution test files (`test_ops_kit.py`, `test_guards.py`) have no test functions. Their checks are module-level asserts. So `pytest` collects 0 tests (exit 5). They were run as plain scripts instead (exit 0, "all checks passed" / "all guards passed"). Their helper modules were copied into the same folder.

### Counts

- Samples found: 24
- Ran (OFFLINE): 21
- Passed: 21 (15 lab steps matched the expected output text exactly; 2 lesson samples and 4 solution files have no expected output in the text, and exited 0)
- Failed: 0
- Syntax only (LIVE): 3 (lesson 4.6 caching and 4.11 memory use the Anthropic API; 4.8 imports `claude_agent_sdk`). They were not run.
- Skipped: 0
- Not run for other reasons: 0

### Failures

| Block | Source | Mode | Result |
|---|---|---|---|
| (none) | - | - | - |

### Per-block results

| # | Source | Block | Mode | Result |
|---|---|---|---|---|
| 0 | lesson.md line 299 | `lesson_lesson_299` | OFFLINE | PASS: exit 0 (no expected output in text) |
| 1 | lesson.md line 342 | `lesson_lesson_342` | LIVE-syntax-only | NOT RUN (live API/SDK sample): py_compile ok |
| 2 | lesson.md line 415 | `lesson_lesson_415` | OFFLINE | PASS: exit 0 (no expected output in text) |
| 3 | lesson.md line 453 | `lesson_lesson_453` | LIVE-syntax-only | NOT RUN (live API/SDK sample): py_compile ok |
| 4 | lesson.md line 537 | `lesson_lesson_537` | LIVE-syntax-only | NOT RUN (live API/SDK sample): py_compile ok |
| 5 | lab.md line 198 | `costs.py` | OFFLINE | PASS: output matches expected text |
| 6 | lab.md line 243 | `limits.py` | OFFLINE | PASS: output matches expected text |
| 7 | lab.md line 269 | `errors.py` | OFFLINE | PASS: output matches expected text |
| 8 | lab.md line 323 | `idem.py` | OFFLINE | PASS: output matches expected text |
| 9 | lab.md line 368 | `approve.py` | OFFLINE | PASS: output matches expected text |
| 10 | lab.md line 423 | `memory_path.py` | OFFLINE | PASS: output matches expected text |
| 11 | lab.md line 458 | `cache_check.py` | OFFLINE | PASS: output matches expected text |
| 12 | lab.md line 492 | `shed.py` | OFFLINE | PASS: output matches expected text |
| 13 | lab.md line 554 | `rag_vs_prompt.py` | OFFLINE | PASS: output matches expected text |
| 14 | lab.md line 601 | `batch_check.py` | OFFLINE | PASS: output matches expected text |
| 15 | lab.md line 667 | `mcp_gate.py` | OFFLINE | PASS: output matches expected text |
| 16 | lab.md line 717 | `hardening.py` | OFFLINE | PASS: output matches expected text |
| 17 | lab.md line 768 | `telemetry_check.py` | OFFLINE | PASS: output matches expected text |
| 18 | lab.md line 841 | `delegation.py` | OFFLINE | PASS: output matches expected text |
| 19 | lab.md line 889 | `eligibility.py` | OFFLINE | PASS: output matches expected text |
| 20 | solution.md line 275 | `ops_kit.py` | OFFLINE | PASS: exit 0 (plain-assert checks) |
| 21 | solution.md line 391 | `test_ops_kit.py` | OFFLINE | PASS: exit 0 (plain-assert checks) |
| 22 | solution.md line 503 | `guards.py` | OFFLINE | PASS: exit 0 (plain-assert checks) |
| 23 | solution.md line 602 | `test_guards.py` | OFFLINE | PASS: exit 0 (plain-assert checks) |
