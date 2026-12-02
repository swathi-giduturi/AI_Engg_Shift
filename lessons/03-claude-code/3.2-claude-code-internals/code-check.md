# Code check: 3.2 Claude Code internals

- Date: 2026-11-27
- Python: 3.12.13 (virtual environment at scratchpad coderun/.venv)
- Packages used: pytest 9.2.0, anthropic 2.14.0, claude_agent_sdk 0.2.189, pydantic 2.14.4. None were skipped for a missing package.
- Work folder (all files were written here, nothing in the lesson folder was changed): `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_03-claude-code_3.2-claude-code-internals/`
- Files read: lab.md, solution.md, exercise.md, debug.md, lesson.md. starter.md does not exist in this folder.

**LIVE samples were not executed.** Only their syntax and imports were checked. No API key is set, and no real API calls were made.

## Results

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | solution.md, A.1 `mini_harness.py` | OFFLINE | PASS | Module, run through check_offline.py (row 3). Tested with the reference file, not a learner's file. |
| 2 | exercise.md, Check kit part 1 `fake_client.py` | OFFLINE | PASS | Support module, imported by check_offline.py. |
| 3 | exercise.md, Check kit part 2 `check_offline.py` (`python check_offline.py`) | OFFLINE | PASS | Exit 0. 40 lines start with PASS, which matches the "40 lines" pass mark. |
| 4 | exercise.md, Check 4 setup `calc.py` (buggy `add`) | OFFLINE | PASS | `add(2, 3)` returns -1 and `sub(5, 2)` returns 3, as the text describes. |
| 5 | debug.md, The code `cc_model.py` + predict.py scenario 1 (broken) | OFFLINE | PASS | Output matches the table in "Reproduce the symptoms" exactly. Symptom 1 confirmed. |
| 6 | debug.md, predict.py scenario 2 (broken) | OFFLINE | PASS | Output matches the table. Symptom 2 confirmed (`pwd after cd /tmp: /tmp`). |
| 7 | debug.md, predict.py scenario 3 (broken) | OFFLINE | PASS | Output matches the table. Symptom 3 confirmed (`v1` after rewind). |
| 8 | solution.md, B.4 fixed methods, applied to cc_model.py (`fixed/cc_model.py`), scenario 1 | OFFLINE | PASS | Matches B.5 exactly. |
| 9 | solution.md, B.4 fixed methods, scenario 2 | OFFLINE | PASS | Matches B.5 exactly (`''`, `'test'`, `/home/dev/shop`, `/home/dev/shop/src`). |
| 10 | solution.md, B.4 fixed methods, scenario 3 | OFFLINE | PASS | Matches B.5 exactly (`v2` after rewind). |
| 11 | lab.md, Step 0 and Step 4 `app.py` (add + planted multiply bug) | OFFLINE | PASS | Matches the lab's expected result: pytest shows 1 failed (`test_multiply`, `assert 7 == 12`). |
| 12 | lab.md, Step 0 `test_app.py` (test_add + test_multiply) | OFFLINE | PASS | Same run as row 11: 1 passed, 1 failed. |
| 13 | lesson.md, section 5 Part 1, Agent SDK loop | LIVE | SYNTAX OK | Not run. `py_compile` passes. `query`, `ClaudeAgentOptions`, `ResultMessage` import correctly. The options `allowed_tools`, `setting_sources`, `max_turns`, `effort` and the result fields `session_id`, `subtype`, `result`, `total_cost_usd` all exist in the installed SDK. |
| 14 | exercise.md, Check 4 three real runs (`python mini_harness.py ...`) | LIVE | SKIPPED | Not executed. Needs the Claude API and ANTHROPIC_API_KEY. The block contains only bash commands and a calc.py file. The `anthropic.Anthropic` usage in mini_harness.py exists in the installed package. |

Summary: 12 OFFLINE samples ran, all PASS. 1 LIVE sample was syntax-checked (SYNTAX OK). 1 LIVE sample was skipped. Failures: 0.

## Failures

None.

## Caveats

- Row 3 ran against the reference `mini_harness.py` from solution.md. It was not run against a learner's own file.
- Row 8 applies the B.4 fix by script: it replaces the four methods and removes the `self.env = {}` line. The comment header "Edit and checkpoints" from the original file was dropped. This is cosmetic and does not change behaviour.
- Rows 11 and 12: the `app.py` and `test_app.py` blocks in lab.md are indented inside a list, so they were not extracted automatically. They were rebuilt from the text. Their content matches the lab's instructions.
- Bash blocks (lab.md, exercise.md Check 4, lesson.md Part 2) were not run, because they are commands for the learner's own Claude Code session.

## Deepening run (2026-11-27)

- Scope: Python blocks under headings that contain "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. A block counts when any heading above it contains the tag. Six blocks were found. The tagged parts of lesson.md (3.11 to 3.19, Harness order, Parts 3 to 5), debug.md and cheatsheet.md section 6b have no Python blocks, so nothing was run from them. The indented fences in lab.md (list items) were checked too: none inside a tagged section is Python.
- Blocks named as a failure in this file: none. The Failures section above says None.
- Python: 3.12.13 from the scratchpad venv (coderun/.venv). No packages installed. Offline only, no live API, no Docker, no port bound. Each run had a 60 second limit. None timed out.
- Work folder (copies only, lesson files untouched): `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/3.2/`
- Output check: printed output was compared line by line (trailing spaces ignored) with the expected output fenced under "You should see" (lab) or the expected-output section (solution C.2).

## Counts

| Measure | Count |
|---|---|
| Python blocks under deepening headings | 6 |
| Blocks named as failures in this file | 0 |
| Blocks run | 6 |
| PASS | 5 |
| FAIL | 1 |
| Not run (needs live API, Docker, cloud CLI or package install) | 0 |

## Results

| # | Source and section | Block | Type | Result | Notes |
|---|---|---|---|---|---|
| 1 | lab.md:593, Step 15 | `prefix_cache_sim.py` | OFFLINE | PASS | 8 lines, match the "You should see" block exactly. |
| 2 | lab.md:687, Step 16 | `harness_order.py` | OFFLINE | PASS | Output matches the expected block exactly, 9 cases with trace lines. |
| 3 | lab.md:814, Step 17 | `compact_units.py` | OFFLINE | PASS | 5 lines, match exactly. |
| 4 | exercise.md:608, Part B | `check_part_b.py` | OFFLINE | PASS | 19 PASS lines, 0 FAIL, match the solution.md C.2 expected output exactly. Run against the reference `ctx_tools.py` from solution.md Part C, which the script imports. That is a dependency, not a learner's file. |
| 5 | solution.md:552, Part C | `ctx_tools.py` (reference module) | OFFLINE | PASS | Imports cleanly (exit 0). The text gives no printed output for it. |
| 6 | solution.md:527, B.8 | `permit()` fix, Fault 4 | OFFLINE | FAIL | Fails as shown: `IndentationError: unexpected indent` on line 1. It is a method body with no class around it, so it cannot run on its own. A separate check that wraps it in a class (my wrapper, not in the lesson) printed `blocked`, `runs`, `blocked`, `prompt`, which matches what the text describes. |

## Failures

| File | Where | Error | Likely cause |
|---|---|---|---|
| solution.md | B.8, Fault 4 fix (line 527) | `IndentationError: unexpected indent` at line 1 | The block is an excerpt of a class method, not a full module. Show the class header, or label it as an excerpt that is not runnable on its own. |

## Caveats

- The B.8 wrapper check was written for this run. It is not part of the lesson text.
- Nothing from the bash blocks was run. Those are commands for a Claude Code session.
- Only the code-check.md file was written in the lesson folder. The other lesson files are unchanged.
