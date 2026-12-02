# Code check: 6.5 Choosing an architecture

Date: 2026-11-27
Python: 3.12.13 (virtual environment in the scratchpad coderun folder)
claude-agent-sdk: 0.2.189 (installed, imports verified)
Work folder: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_06-agent-sdk_6.5-choosing-architecture/

**LIVE samples were not executed.** Samples marked LIVE call the Claude API, Claude Code, or both. They were only checked with `py_compile` and by importing the names they use from `claude_agent_sdk`. No API key was set and no model call was made.

## Sample table

| # | Source file and section | Work file | Category | Result | Notes |
|---|---|---|---|---|---|
| 1 | lab.md, Step 15, `src/auth.py` | `src/auth.py` | OFFLINE | PASS | Imports cleanly. `check_password("u", "letmein")` returns True, and `check_password("u", "x")` returns False. The lab gives no expected output. |
| 2 | solution.md, Part 1.1, `architect.py` | `architect.py` | OFFLINE | PASS | Run as a CLI. A record that passes prints `OK good_record.txt` (exit 0). A missing file prints one error line with no traceback (exit 1). No arguments prints usage (exit 2). |
| 3 | solution.md, Part 1.2, `test_architect.py` (shape) | `test_architect.py` | OFFLINE | PASS | The shape in solution.md has `GOOD` as a placeholder. I filled it with the record text from exercise.md (the `text` block). Output: `all tests passed`. The 10 choose_rung cases, the 10 lint mutations and the duplicate-Decision case all ran. |
| 4 | solution.md, Part 1.3, facts for `problems.py` | `problems.py` | OFFLINE | PASS | The `D`, `E` and `F` dicts are as given. I added a small `__main__` block for printing. Output: D single_call, E single_agent, F multi_agent. These match the Decision lines of the reference records. |
| 5 | debug.md, `compare_vendors.py` (broken code) | `compare_vendors.py` | LIVE | SYNTAX OK | debug.md lists this as an offline debug task. It is not offline. It calls `claude_agent_sdk.query()`, which starts Claude Code and calls the model. The symptoms were not reproduced. |
| 6 | solution.md, Part 2 fixes, assembled fixed version | `compare_vendors_fixed.py` | LIVE | SYNTAX OK | solution.md gives only fix fragments, not a complete fixed file. I applied the three fixes and the symptom 1 logging to the broken code. This is my assembly, not the reference file. The fixed version was not run. |
| 7 | lesson.md, section 5, Sample 2 | `lesson_sample2.py` | LIVE | SYNTAX OK | Calls `query()` with a subagent and a budget. Not run. |
| 8 | lab.md, Step 15, `sample_rung4.py` | `lab_sample_rung4.py` | LIVE | SYNTAX OK | Derived from lesson sample 2 with the lab's changes: `max_budget_usd=1.0` and a prompt about `src/auth.py`. The delegation-print fragment from the lab is not included. Not run. |

Skipped as fragments (not runnable on their own): the `"Agent"` log-block fragment in debug.md symptom 1, the delegation-print fragment in lab.md Step 15, and the single-line and `prompt=` fragments in solution.md Part 2. Text blocks (the mermaid diagram, the ADR templates, the reference records) are not Python. The three reference records (`adr_d.md`, `adr_e.md`, `adr_f.md`) were checked with `architect.py`. All three return OK.

## Counts

- Python samples found: 8
- Ran (OFFLINE): 4, all PASS
- Syntax and import check only (LIVE): 4, all SYNTAX OK
- Failed: 0
- Skipped: 0 (no package was missing)

## Failures

None. No sample failed a run, a syntax check, or an import check.

## Notes

- Category change for debug.md: the task listed the debug task as OFFLINE. I classified it as LIVE, because running it would make real model calls through the user's Claude Code login. The rule is to make no real API calls, so I did not run it. The symptoms in debug.md (for example, the `delegations` counter and the missing `"Agent"` in `allowed_tools`) were not reproduced.
- The LIVE samples use only names that exist in the installed `claude_agent_sdk` (`query`, `ClaudeAgentOptions`, `AgentDefinition`, `ResultMessage`). `ClaudeAgentOptions` accepts `max_budget_usd`, `env` and `agents`.
- Files written: the work folder under scratchpad (not the lesson folder). In the lesson folder, only this `code-check.md` was created. No other file was changed.

## Deepening run (2026-11-27)

Scope: the Python blocks under headings containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md, plus any block named as a failure in this file (none is named: the Failures section above says None). Work folder: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.5/ (one folder per block or assembled run). Raw results: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.5/results.json. Interpreter: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python (Python 3.12.13). Every run had a 60 second limit.

**All runs were OFFLINE.** No model call, no API key, no port, no package install, no Docker or cloud CLI. Nothing in this set is LIVE, so nothing was counted under notRun.

### Counts

- Python blocks found under deepening headings: 14 (lesson.md 1, lab.md 5, exercise.md 1, debug.md 2, solution.md 5). cheatsheet.md has a deepening heading but no Python block.
- Blocks run as their own file: 10 (b01, b02, b04, b05, b06, b07, b08, b09, b10, b11).
- Blocks run only inside an assembled file: 4 (b03 appended to the Step 16 file, as lab Step 17 says; b12 applied to a copy of the broken debug B script; b13 and b14 applied to a copy of the broken debug C script). Each assembled file was run and its output checked.
- Extra variant run: 1 (lab Step 20 with MAX_TURNS changed to 10, as the lab asks).
- Total runs: 14. Passed: 14. Failed: 0. Not run: 0. Skipped: 0.
- The two debug broken versions were run on purpose. Each printed the symptom its text describes, so they count as PASS.

### Run table

| # | Source and block | Run folder | Result | Notes |
|---|---|---|---|---|
| 1 | lesson.md, Sample 3 (b01) | 01_lesson_sample3 | PASS | Prints the 4 lines of lab Step 16. Matches "about $0.450, $0.030 and 15x". |
| 2 | lab.md, Step 16 (b02) | 02_lab_step16 | PASS | Matches the "You should see" block. |
| 3 | lab.md, Step 17 (b03, appended to b02) | 03_lab_step17 | PASS | Fifth line $0.151 matches. |
| 4 | lab.md, Step 18 (b04) | 04_lab_step18 | PASS | All 4 lines match. |
| 5 | lab.md, Step 20 (b05) | 05_lab_step20 | PASS | Six lines match. |
| 6 | lab.md, Step 20 variant, MAX_TURNS=10 | 05b_lab_step20_max_turns_10 | PASS | Only the s3 line changes to "stopped: budget ($0.09)". Total stays $0.21. |
| 7 | exercise.md, Part 4.2 DESIGNS dict (b06) | 06_exercise_part4_designs | PASS | Data only. No output stated, so the check is exit 0 and no output. |
| 8 | debug.md, Part B broken (b07) | 07_debug_B_broken | PASS | Reproduces symptom 4 exactly ($0.050 vs $0.110, 45%, 1.7x). |
| 9 | solution.md, Part 4 fault 4 fix (b12) | 07b_debug_B_fixed | PASS | Fix applied to the broken copy. Gives $0.110 / $0.110, 100%, 3.7x as the solution says. |
| 10 | debug.md, Part C broken (b08) | 08_debug_C_broken | PASS | Reproduces symptom 5: every line says ok and "complete: 4 of 4 sources". |
| 11 | solution.md, Part 4 fault 5 fix (b13, b14) | 08b_debug_C_fixed | PASS | Fix applied to the broken copy. Output matches the solution, including "stopped (needs a human or a retry): ['s3', 's4']". |
| 12 | solution.md, Part 3.1 estimate.py (b09) | 09_solution_estimate_module | PASS | Imports cleanly. No output expected. |
| 13 | solution.md, Part 3.2 test_estimate.py (b10) | 10_solution_test_estimate | PASS | Ran with estimate.py. Prints "all estimate tests passed". |
| 14 | solution.md, Part 3 estimates.md snippet (b11) | 11_solution_estimates_md | PASS | Ran with estimate.py. Prints "hybrid $3.22  multi-agent $6.56". |

### Failures

| File | Where | Error | Likely cause |
|---|---|---|---|
| None | None | None | None. All 14 runs matched their expected output with exit code 0. |

### Notes

- The exercise and solution text do not give an expected output for the DESIGNS dict (b06) or for the module file estimate.py (b09). Those two runs check only exit code 0 and no output.
- The lesson's Sample 4 (the Y-statement text used by the Part 4 checks) is a document block, not Python. Case 17 to 20 of the exercise table (check_y on that text) were not run as a separate file. The solution's test_estimate.py has its own copy of the Y statement and runs those checks, and it passed.
- The cheatsheet.md heading "## 6b. Added 2026-11, deepening" has no Python block, so it contributes 0 runs.
- Heading matching was case-insensitive, because some headings say "Added" and others say "added".
- Files written: only this section was appended to code-check.md. All run files are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.5/, outside the lesson folder.
