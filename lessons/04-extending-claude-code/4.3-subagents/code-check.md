# Code check: 4.3 Subagents

- **Date:** 2026-11-27
- **Python:** 3.12.13 (the prepared virtual environment; no packages installed, only the standard library is used)
- **Folder checked:** `lessons/04-extending-claude-code/4.3-subagents/` (read only)
- **Work folder used:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_04-extending-claude-code_4.3-subagents/`

**LIVE samples were not executed.** This topic has no LIVE Python samples: every runnable Python block is offline. The subagent delegations described in `lab.md`, `exercise.md` and `debug.md` need Claude Code and a model, so they were not run. The symptoms in `debug.md` were not reproduced.

## Samples

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | `lab.md` Step 0.4, `src/pricing.py` | OFFLINE | PASS | Compiles (`py_compile`), and is imported and exercised by sample 2. |
| 2 | `lab.md` Step 0.5, `check_pricing.py` | OFFLINE | PASS | Output matches the text: `AssertionError: apply_discount(200, 10) gave -1800, expected 180`, exit code 1. The failure is the intended lab symptom. |
| 3 | `exercise.md` Starter files, `make_logs.py` | OFFLINE | PASS | Prints `wrote ... 400 lines` for three files. Data checks match the text: 1200 lines, 62 ERROR, 30 E-TIMEOUT, 8 E-STOCK, 24 E-PING. |
| 4 | `exercise.md` Starter files, `tools/check_note.py` | OFFLINE | PASS | Run on the six-line note from the text (written by me into the work folder): `PASS notes/INCIDENT-001.md`, exit 0. Extra negative test that I wrote: a note with a 7th line and an E-PING line gives the expected FAIL messages, exit 1. |
| 5 | `exercise.md` Check 2, `check_agents.py` | OFFLINE | PASS (script runs) | Empty folder (no learner files): `FAIL missing folder: .claude/agents`, exit 1. That is the correct behaviour for an empty folder. Against the reference agent files, `CLAUDE.md` and `settings.json` from `solution.md` A.1 to A.4 (written into a separate scratch copy): 22 of 23 checks PASS. The one FAIL is D1, because `CONTEXT.md` was not written in the scratch copy. |

Counts: OFFLINE 5 (PASS 5, FAIL 0, SYNTAX OK 0, SKIPPED 0). LIVE 0 (not executed).

## Files not counted as Python samples

- `solution.md`: the Python-free reference files (agent Markdown, `CLAUDE.md`, `settings.json`) were used only as input for sample 5. The debug fix in `solution.md` Part B is Markdown and was not run. It needs Claude Code.
- `debug.md`: no Python. The broken and fixed agent files need Claude Code to reproduce the symptoms. Result: SKIPPED (needs Claude Code, not executed).
- `lesson.md`, `exercise.md` (prose parts), `lab.md` (prose parts): no further runnable Python blocks. The shell commands in these files are not Python and were not run.

## Failures

No unexpected failures. Two outputs look like failures but are the expected results stated in the text:

1. `check_pricing.py` exits with an AssertionError. This is the intended lab symptom (sample 2).
2. `check_agents.py` in an empty folder reports missing learner files. This is the intended behaviour before the learner builds the exercise (sample 5).

No packages were missing, so no samples were skipped for that reason. No real API calls were made, and no ANTHROPIC_API_KEY was set or used.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md`, `cheatsheet.md`, plus the two blocks named as failures above (`lab.md` Step 5 `check_pricing.py`, `exercise.md` Check 2 `check_agents.py`). `src/pricing.py` (`lab.md` Step 4) was run as well, because `check_pricing.py` imports it.
- **Python:** 3.12.13 (`coderun/.venv`, pytest 9.2.0 present, not used). Standard library only. No packages installed, no API, Docker or cloud calls, no port bound.
- **Copies and runs:** `scratchpad/coderun/deepen/4.3/` (one folder per block, `block.py`, and `run_*` folders for the runs). Runner: `scratchpad/coderun/deepen_runner.py`. Raw results: `scratchpad/coderun/deepen/4.3/results.json`. Each run had a 60 second limit. None timed out.
- **Note on extraction:** `lab.md` indents its code fences inside numbered lists. The first extraction missed them. The count above includes them.

**Counts**

| Measure | Count |
|---|---|
| Python blocks in scope | 11 (8 deepening-tagged, 2 named failure blocks, 1 support block) |
| Compiled with `py_compile` | 11 of 11 OK |
| Run offline | 11 (in 10 runs; the support file shares a run with `check_pricing.py`, and the two hook scripts share one) |
| PASS (output matches the text, or the stated non-zero exit is the expected result) | 10 |
| RAN (no expected output stated in the text, result recorded) | 1 |
| FAIL | 0 |
| SKIPPED / NOT RUN (needs Claude Code or a model) | 0 blocks. The live parts of Steps 16 to 22 and `debug.md` symptom 4 were not run |

**Results**

| # | Source (line) | Block | Command | Exit | Result |
|---|---|---|---|---|---|
| 1 | `lab.md` 50 | `src/pricing.py` (support) | py_compile, imported by 2 | 0 | PASS |
| 2 | `lab.md` 70 | `check_pricing.py` (named failure) | `python3 check_pricing.py` | 1 | PASS. Last line is `AssertionError: apply_discount(200, 10) gave -1800, expected 180`, as the text says |
| 3 | `lab.md` 559 | Step 16 `resolve_mode.py` | `python3 resolve_mode.py` | 0 | PASS. All 9 lines match |
| 4 | `lab.md` 647 | Step 17 `check_delegation.py` | `python3 check_delegation.py good.txt bad.txt` | 1 | PASS. 3 lines match, exit 1 as expected |
| 5 | `lab.md` 890 | Step 22 `validate-command.py` | four stdin inputs from the text | 0, 2, 2, 0 | PASS. The `sed -i` case passes (exit 0), which the text says is the point |
| 6 | `lab.md` 906 | Step 22 `log-start.py` | stdin JSON, then `cat` | 0 | PASS. Log shows `safe-runner a1` |
| 7 | `exercise.md` 428 | `make_fixtures.py` | `python3 make_fixtures.py` | 0 | PASS. `wrote 8 files` |
| 8 | `exercise.md` 452 | `make_reports.py` | `python3 make_reports.py` | 0 | PASS. `wrote 3 reports` |
| 9 | `solution.md` 335 | `lint_agents.py` (reference) | `python3 lint_agents.py fixtures/agents` | 1 | PASS. All 7 findings and the summary line match |
| 10 | `solution.md` 435 | `merge_reports.py` (reference) | starter reports, 5 allowed files | 1 | PASS. Full block matches |
| 11 | `solution.md` 435 | `merge_reports.py` | clean `one.txt`, `src/auth.py` | 0 | PASS. Full block matches |
| 12 | `exercise.md` 243 | Check 2 `check_agents.py` (named failure) | `python3 check_agents.py` in an empty folder | 1 | RAN. Prints `FAIL  missing folder: .claude/agents`. The text gives no expected output for an empty folder, and the learner's agent files were not present, so the check against a real setup was not run |

**Not run, and why**

- Lab Steps 16 to 22 "live" halves and the `/subtask` fork comparison in Step 18: need Claude Code and a model.
- `debug.md` symptom 4 (memory writes by a "read-only" subagent) and `solution.md` Part B fixes: Markdown, need Claude Code to reproduce.
- `lint_agents.py` against the Part 1 reference agents (`0 finding(s) in 2 file(s)`): those agent files are Markdown in `solution.md` A.1 to A.4 and were not written in this run.

**Failures table**

No failures. Non-zero exits in rows 2, 4, 9 and 10 are the results the text describes. Row 12 exits 1 on an empty folder, which is what the script's own message says. The text gives no expected output for that case, so it is recorded, not judged.

| File | Where | Error | Likely cause |
|---|---|---|---|
| none | none | none | none |
