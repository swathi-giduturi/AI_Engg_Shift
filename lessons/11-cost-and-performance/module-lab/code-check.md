# Code check: Lesson 11 module lab

- Date: 2026-11-27
- Python: 3.12.13 (project venv in the scratchpad coderun folder)
- Packages seen: claude-agent-sdk 0.2.189, anthropic 2.14.0, pydantic 2.14.4
- ANTHROPIC_API_KEY: not set in the run environment. No real API calls were made.
- Work folder used: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_11-cost-and-performance_module-lab/

Files read: `lab.md`, `starter.md`, `solution.md`. The folder has no `exercise.md`, `debug.md` or `lesson.md`. `README.md` has no Python blocks.

## Results table

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | starter.md, Part A, `ledger.py` | OFFLINE | PASS | Imported. `total()` returns 0.0 on an empty ledger. |
| 2 | starter.md, Part A, `prices.py` | OFFLINE | PASS | Exercised by `tests_free.py`. |
| 3 | starter.md, Part A, `tests_free.py` | OFFLINE | PASS | Prints "All free tests passed". Also runs the `report_tools` checks. |
| 4 | starter.md, Part C, S4 task set (saved as `tasks.py`) | OFFLINE | PASS | 8 tasks load. The `ORDERS` dict is copied in, because the original imports `agent_under_test`. |
| 5 | starter.md, Part C, S6 graders (saved as `graders.py`) | OFFLINE | PASS | `parse_reply` and `grade_category` behave as expected on a sample reply. |
| 6 | starter.md, Part D, `measured_run.py` | LIVE | SYNTAX OK | `py_compile` passes. Every SDK name it imports or reads exists (see below). Not executed. |
| 7 | starter.md, Part E, `run_variant.py`, mock mode (`LAB11_MOCK=1`) | OFFLINE | PASS | Ran `baseline_a` and `trim_kb`, 24 mock runs each (8 tasks x 3 trials), files saved. |
| 8 | starter.md, Part E, `run_variant.py`, live branch | LIVE | SYNTAX OK | Whole file passes `py_compile`. The live branch imports `agent_under_test`, which is not in this folder. Not executed. |
| 9 | starter.md, Part F, `report_tools.py` | OFFLINE | PASS | Exercised by `tests_free.py` and by the mock summaries. |
| 10 | starter.md, Part G, `mock_measure.py` | OFFLINE | PASS | Exercised through `run_variant.py` in mock mode. |
| 11 | solution.md, section 4, `variants.py` | OFFLINE | PASS | All five variants load with the expected model, `kb_top_n` and description. |
| 12 | solution.md, section 4, decision helper (saved as `decide_fragment.py`) | OFFLINE | SYNTAX OK | Imports cleanly and `decide` is defined. Not called, because the text gives no inputs. |

Not counted as samples, because they are fragments and not runnable scripts:
- starter.md, Part B: the `MODEL = os.environ.get(...)` patch.
- solution.md, section 4: the `search_kb` patch, which needs the Lab 9 stand-in's `@tool` decorator and `KB`.
- solution.md, "Key code": the `measured_run.py` and `report_tools.py` excerpts, which use `...`.

Templates in starter.md Part H, and `PASS_RULE.md`, `LOG.md` and `REPORT.md` in solution.md, are plain text and were not checked as code.

## SDK name check (sample 6)

Run against claude-agent-sdk 0.2.189:
- `query`, `AssistantMessage` and `ResultMessage` import.
- `query(prompt=..., options=...)` matches the signature used.
- `AssistantMessage` has `message_id` and `usage`.
- `ResultMessage` has `subtype`, `is_error`, `num_turns`, `total_cost_usd`, `usage`, `model_usage`, `duration_ms`, `duration_api_ms` and `result`.

This confirms the names exist. It does not confirm their runtime values, such as whether `message_id` is ever `None`. That needs a live run.

## Failures

None. No sample failed in the offline runs or in the syntax checks.

## Limits

- LIVE samples were not executed. Sample 6 and the live branch of sample 8 need the Claude API and the Agent SDK.
- Sample 4 uses a copied `ORDERS` dict, not the original import. Sample 7 runs with fake usage numbers from `mock_measure.py`. Those numbers say nothing about Claude and must not be reported as results.
- The `results/` and `spend.jsonl` files from the mock run are in the scratchpad work folder, not in this lab folder.
- No file in the lab folder was edited. This file is the only file written here.
