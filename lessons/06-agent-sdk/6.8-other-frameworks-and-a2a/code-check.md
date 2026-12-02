# 6.8 Code check

- **Date:** 2026-11-27
- **Python:** 3.12.13 (checker venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
- **Work folder (files written here, not in the lesson folder):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_06-agent-sdk_6.8-other-frameworks-and-a2a/`

**Summary:** 15 samples found. 0 passed, 0 failed. 12 OFFLINE samples were SKIPPED because the `langgraph` package is not installed in the checker venv (not installed by this check, per the rules). Their `py_compile` syntax check passed, but none ran. 3 LIVE samples were checked for syntax and imports only (SYNTAX OK). **LIVE samples were not executed.** No API key was set, and no API calls were made.

**Missing package:** `langgraph` (imported by every OFFLINE sample). Consequence: the debug task's symptoms (faults 1 to 3) were **not** confirmed, and the fixed version was **not** run.

## Sample table

| # | Source (file and section) | Written as | Mode | Result |
|---|---|---|---|---|
| 1 | solution.md, Part 1 (`review_graph.py`) | `review_graph.py` | OFFLINE | SKIPPED (langgraph missing); py_compile OK |
| 2 | exercise.md, Part B (`check_graph.py`) | `check_graph.py` | OFFLINE | SKIPPED (langgraph missing via review_graph); py_compile OK |
| 3 | debug.md (`buggy_triage.py`, broken code) | `buggy_triage.py` | OFFLINE | SKIPPED (langgraph missing); py_compile OK; symptoms NOT confirmed |
| 4 | solution.md, Part 2 fixes applied (`fixed_triage.py`) | `fixed_triage.py` | OFFLINE | SKIPPED (langgraph missing); py_compile OK. Built by applying the three fixes to debug.md's code, since solution.md gives edits, not a full file |
| 5 | solution.md, Part 2 test snippet (`test_triage.py`) | `test_triage.py` | OFFLINE | SKIPPED (langgraph missing); py_compile OK. Wrapped with `from fixed_triage import graph` |
| 6 | lesson.md, Part 1 (lines 184 to 225) | `lesson_part1.py` | OFFLINE | SKIPPED (langgraph missing); py_compile OK |
| 7 | lab.md, Step 1 | `step1.py` | OFFLINE | SKIPPED (langgraph missing); py_compile OK |
| 8 | lab.md, Step 2 | `triage_graph.py` | OFFLINE | SKIPPED (langgraph missing); py_compile OK |
| 9 | lab.md, Step 3 (variant: `graph = builder`) | `broken1.py` | OFFLINE | SKIPPED (langgraph missing); py_compile OK |
| 10 | lab.md, Step 4 (variant: route returns `"high"`) | `broken2.py` | OFFLINE | SKIPPED (langgraph missing); py_compile OK |
| 11 | lab.md, Step 5 (variant: escalate returns whole state) | `broken3.py` | OFFLINE | SKIPPED (langgraph missing); py_compile OK |
| 12 | lab.md, Step 8 (checkpointer added to a copy of triage_graph) | `checkpoint_triage.py` | OFFLINE | SKIPPED (langgraph missing); py_compile OK |
| 13 | lesson.md, Part 2 (lines 244 to 269, SDK workers) | `lesson_sdk_part2.py` | LIVE | SYNTAX OK (imports OK); not executed |
| 14 | lab.md, Step 6 (`sdk_triage.py`) | `sdk_triage.py` | LIVE | SYNTAX OK (imports OK); not executed |
| 15 | lab.md, Step 7 (`__main__` replaced with 5-run loop) | `sdk_triage_step7.py` | LIVE | SYNTAX OK (imports OK); not executed |

**Excluded as fragments (not runnable on their own):** lesson.md lines 319 to 329 (persistence reference; uses undefined `builder` and `store`); lab.md Step 4 `print(...)` line; lab.md Step 5 `escalate` replacement (folded into `broken3.py`); lab.md Step 9 (bash `curl`, not Python).

## Commands run

- `python check_graph.py`: `ModuleNotFoundError: No module named 'langgraph'` (from `review_graph.py`, line 3)
- `python buggy_triage.py`: `ModuleNotFoundError: No module named 'langgraph'` (line 3)
- `python step1.py`: `ModuleNotFoundError: No module named 'langgraph'` (line 3)
- `python -m pytest -q test_triage.py`: collection error, `ModuleNotFoundError: No module named 'langgraph'` (import via `fixed_triage.py`); 1 error, 0 tests run
- `python -m py_compile <file>` for all 15 files: all OK (SYNTAX OK)
- Import check: `from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition, ResultMessage` succeeded. Checked fields: `AgentDefinition` has `description`, `prompt`, `tools`, `maxTurns` (camelCase, as the lesson says); `ClaudeAgentOptions` has `allowed_tools`, `agents`, `max_budget_usd`; `ResultMessage` has `result` and `total_cost_usd`; `query(prompt=..., options=...)` matches the lesson's call.
- `anthropic` and `mcp` import without error (not used by any sample).

## Failures

None. All 12 OFFLINE failures are a missing package (`langgraph`), which counts as SKIPPED under the rules, not FAIL. To check the OFFLINE samples, install `langgraph` in the checker venv and rerun. That needs a separate, approved step, since this check does not install packages.

## Notes

- The lesson and lab labels that say "not run by the content team" are unchanged. This check did not confirm the debug symptoms, the exact LangGraph error wording, or the "same output on 5 runs" measurements.
- The 5-run LIVE loop (lab Step 7) and the single run (Step 6) would call the Claude API and cost money. They were not run.
