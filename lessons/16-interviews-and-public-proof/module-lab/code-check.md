# Code check: Lab 16 module-lab

Date: 2026-11-27
Python: 3.12.13 (project venv in the scratchpad, `.venv/bin/python`). No packages were installed.
Work folder: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_16-interviews-and-public-proof_module-lab/`
Sources read: `lab.md`, `starter.md`, `solution.md`. No `lesson.md`, `exercise.md` or `debug.md` exists in this folder.
No ANTHROPIC_API_KEY was set. No network call was made.

LIVE samples were not executed. This lab has no LIVE samples. Every Python block runs against the fake client in `fake.py`, and no block imports `anthropic`, `mcp`, `claude_agent_sdk` or `pydantic`, so no import check was needed.

## Sample results

| Source file and section | Written as | Class | Result | Evidence |
|---|---|---|---|---|
| starter.md section 1 (fence line 17) | fake.py | OFFLINE | PASS | Compiles. Imported by test_loop.py and by the Milestone 0 check. |
| starter.md section 2 (fence line 46) | base.py | OFFLINE | PASS | Milestone 0 check printed `5`, as the lab states. |
| starter.md section 3 (fence line 66) | broken.py | OFFLINE | PASS (runs; faults as stated) | Compiles. The debug symptoms were confirmed, see the Debug section below. |
| solution.md section 1 (fence line 20) | score.py | OFFLINE | PASS | Compiles. `scores_first.json` gave coding 27 PASS, design 13 PASS, deep_dive 54 PASS, exit 0. With M1 correct set to 0, deep_dive FAILED (52 points) with the reason `M1 scored 0 on correct`, exit 1. |
| solution.md section 1 (fence line 120) | test_score.py | OFFLINE | PASS | 5 of 5 `ok` lines, exit 0. |
| solution.md section 2, Problem A (fence line 187) | loop.py | OFFLINE | PASS | Compiles. Imported by test_loop.py. |
| solution.md section 2, Problem A (fence line 228) | test_loop.py | OFFLINE | PASS | 4 of 4 `ok` lines, exit 0. |
| solution.md section 2, Problem B "To prove it" (fence line 303) | prove_fixed.py | OFFLINE | PASS | Output matched the lab text: the first line `broken loop called the model again and ran off the end of the script`, then `('max_tokens', 'cut off')`. exit 0. |
| solution.md section 2, Problem C (fence line 324) | retry.py | OFFLINE | PASS | Compiles. Imported by test_retry.py. |
| solution.md section 2, Problem C (fence line 365) | test_retry.py | OFFLINE | PASS | 4 of 4 `ok` lines, exit 0. |
| starter.md section 8 (fence line 162, JSON, not Python) | scores_first.json | data for score.py | used as input | Read by score.py in the row above. The tampered copy `scores_tampered.json` was made by a one-line script. |
| starter.md section 3, first scenario (prose, not a code block) | driver written by me, run from stdin | OFFLINE extra check | PASS | Not a lab code block. See the Debug section. |

Totals: 11 Python samples found. 11 OFFLINE, 0 LIVE. Results: 11 PASS, 0 FAIL, 0 SYNTAX OK only, 0 SKIPPED. The JSON file is data and is counted under `score.py`.

## Debug task: broken.py and its fixed version

The lab text gives two checks for `broken.py`. Both were run.

1. The max_tokens script (solution.md section 2 "To prove it"): the broken loop called the model again and the fake raised `IndexError`. The fixed loop in `loop.py` returned `('max_tokens', 'cut off')`. Both match the lab.
2. The tool_use script (starter.md section 3, first scenario, from prose): the broken loop returned `'The sum is 5.'`. The message shape it sent was:
   - `user`, plain string (the task). The assistant message was never appended.
   - `user`, blocks `['text', 'tool_result', 'tool_result']`. A text block comes before the results.
   - `tool_result` with `tool_use_id='add'` and content `'5'`. The id is the tool name, not the block id.
   - `tool_result` with `tool_use_id='nope'` and content `'failed'`, with no `is_error`.

This confirms the shape faults the lab lists (faults 1 to 4 in the solution table). It did not test whether the real API returns a 400; the fake does not check that.

## Failures

None. Every sample that was run passed.

## Notes

- Fault 6 (no turn cap in `broken.py`) was not run. A run that never ends would need a time limit to observe, and it is a reasoning point, not a runnable check.
- The "fixed.py" named in the lab is not a code block. The proof block imports `run_agent` from `loop.py`, so the fix was run through `loop.py`.
- The Mermaid diagram in solution.md section 3 is not Python and was not checked.
- The lab's own expected outputs matched in every case where they were stated.
