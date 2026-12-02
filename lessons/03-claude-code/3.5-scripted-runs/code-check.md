# Code check: 3.5 Scripted runs

Date: 2026-11-27
Python: 3.12.13 (venv: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python, pytest 9.2.0, jsonschema 4.26.0)

Scope: lab.md, solution.md, exercise.md, debug.md, lesson.md in this folder. cheatsheet.md has one 4-line Python fragment (illustrative only, not a script, not counted). interview.md, quiz.md, resources.md, review.md and rubric.md have no Python blocks.

The extracted files were written to /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_03-claude-code_3.5-scripted-runs/ and run there. Nothing in this folder was edited except this file.

## Results table

| # | Source file and section | Sample | Class | Result | Note |
|---|---|---|---|---|---|
| 1 | lab.md, Step 6 | auth.py | OFFLINE | PASS | Imports; hash/check round trip returns True |
| 2 | lab.md, verify-demo setup (before Step 13) | calc.py | OFFLINE | PASS | Run through pytest |
| 3 | lab.md, verify-demo setup | test_calc.py | OFFLINE | PASS | `pytest -q` prints "2 passed" |
| 4 | lab.md, verify-demo setup | stub_claude.py | OFFLINE | PASS | ok, is_error and no_field scenarios print the JSON the text describes; no model call |
| 5 | lab.md, Step 13 | verifier.py | OFFLINE | PASS | ok gives PASS, exit 0; 13a gives FAIL with pytest tail, exit 1; 13b and 13c give "FAIL: run reported a problem, subtype success", exit 1; 13d gives ALERT, exit 1 |
| 6 | lab.md, Step 14 | check_heartbeat.py | OFFLINE | PASS | Fresh line gives "heartbeat fine"; no file gives ALERT, exit 1; a 2020 line gives ALERT, exit 1. nightly.sh (bash) not run |
| 7 | lab.md, Step 7 | run_claude.py | LIVE | SYNTAX OK | Calls the claude CLI. Not run |
| 8 | lesson.md, Part 2 | wrapper_part2.py (wrapper) | LIVE | SYNTAX OK | Calls the claude CLI. Not run |
| 9 | lesson.md, Part 3 | verifier_part3.py | OFFLINE | PASS | Record present and tests pass: PASS, exit 0. Missing record: ALERT, exit 1 |
| 10 | exercise.md, Check kit part 1 | fake_claude.py | OFFLINE | PASS | Exercised by check_offline.py and repro.py, which gave the expected outputs |
| 11 | exercise.md, Check kit part 2 | check_offline.py | OFFLINE | PASS | 52 of 52 lines start with PASS, exit 0 |
| 12 | exercise.md, Part 2 (check kit) | check_scheduled.py | OFFLINE | PASS | 21 of 21 lines start with PASS, exit 0 |
| 13 | solution.md, A.1 | triage_build.py | OFFLINE | PASS | Covered by check_offline.py (52/52); also compiles |
| 14 | solution.md, C.1 | verify_scheduled.py | OFFLINE | PASS | Covered by check_scheduled.py (21/21); also compiles |
| 15 | debug.md, buggy_todo_report.py | buggy_todo_report.py (as given) | OFFLINE | PASS | Runs; symptoms reproduced exactly as the debug.md table says |
| 16 | debug.md, repro.py | repro.py | OFFLINE | PASS | Scenarios 1, 2 and 3 match the "With the code as given" table |
| 17 | solution.md, B.3 | Fixed copy (B.3 fragments applied to a copy) | OFFLINE | PASS | B.3 snippets are fragments, so they were applied to a copy by string replacement. Repro 1, 2 and 3 match B.4 exactly (exit 1, no traceback for 1 and 2, --max-turns 8) |

Counts: 17 Python samples. OFFLINE 15, LIVE 2.

## Failures

None. No sample failed.

## LIVE samples (not executed)

LIVE samples were not executed. Samples 7 and 8 call the claude CLI and need a signed-in Claude Code or an API key. Only py_compile syntax checks were run. No ANTHROPIC_API_KEY was set and the claude command was never invoked.

Import check: no sample imports anthropic, mcp, claude_agent_sdk or pydantic (checked by grep on the extracted files). The only third-party import is jsonschema, which is installed and imports correctly. No import-name checks were needed and none failed.

## Packages

No package was missing, so no sample was skipped.

## Notes on how the runs were done

- macOS has no `timeout` command. Each command was run under a 60 second limit with `perl -e 'alarm 60; exec @ARGV'`. No command reached the limit.
- pytest prints a pytest-asyncio deprecation warning from the venv plugin. This is a warning, not a failure.
- Sample 5 (fault 13a) edited calc.py inside the work copy and then restored it. The restored file gives "2 passed" and PASS.
- Sample 6 did not run nightly.sh, which is bash. The heartbeat line used in the test was written by hand in the lab's format, so the result shows that the checker works, not that the nightly job writes the line.
- Sample 9 calls `python -m pytest` through the name "python" inside a subprocess. For that run the venv bin directory was first on PATH, so the venv Python ran the tests.
- Sample 17 used the B.3 fix snippets from solution.md. The fixes were applied to a copy, not to the source debug file.
- Bash blocks (for example debug.md Part 2 buggy_nightly.sh, and the lab's nightly.sh and cron steps) are not Python and were not run.

## Deepening run (2026-11-27)

Scope: Python code blocks under headings containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. Also the failure blocks named in this file (none: the 2026-11-27 earlier run had no failures). Python: 3.12.13 from the scratchpad venv (`.venv/bin/python`). Nothing was installed. Each run was capped at 60 seconds. No port was bound and no model was called.

Working copies: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/3.5/run-2026-11-27/work/`. Extracted block files and `manifest.json` sit in the parent `run-2026-11-27/` folder.

Scope check: cheatsheet.md, lesson.md, and the lab's Steps 21 to 26 have no Python block under a deepening heading. The cheatsheet Python fragment is outside the marker and was not counted.

### Counts

| Measure | Count |
|---|---|
| Deepening Python blocks found | 8 |
| Failure blocks from this file | 0 |
| Blocks run and PASS | 8 |
| Blocks FAIL | 0 |
| Blocks not run (LIVE, or missing package) | 0 |
| Syntax-only checks (py_compile) | 1 (fragment, see note) |

Source breakdown: lab.md 2 (Steps 19 and 20), exercise.md 2 (Part C: fake_stream.py and check_fleet.py), debug.md 2 (Part 3: buggy_stream_report.py and repro_stream.py), solution.md 2 (Part E: reference fleet.py, and Part F: the fix fragment).

### Results

| # | Source and section | Block | Result | Note |
|---|---|---|---|---|
| 1 | lab.md, Step 19 | stub_stream.py | PASS | Four events printed. Bash checks match: by position prints the task_notification line, by type prints `success 0.01` |
| 2 | lab.md, Step 20 | read_stream.py | PASS | ok gives `PASS success 2 0.01`, exit 0. mcp_error gives the `FAIL: init reported errors: [...]` line, exit 1 |
| 3 | exercise.md, Part C | fake_stream.py | PASS | Exercised through debug repro and check_fleet. trailing and mcp_error scenarios match the text |
| 4 | exercise.md, Part C | check_fleet.py | PASS | 32 of 32 lines start with PASS, exit 0, about 4 seconds (run against the solution.md Part E fleet.py) |
| 5 | debug.md, Part 3 | buggy_stream_report.py | PASS | Runs as a module. The broken reader gives the expected symptoms through repro |
| 6 | debug.md, Part 3 | repro_stream.py | PASS | 6: `exit code: 0`, `reason: ok`, `report: {'cost': None, 'turns': None}`. 7: `exit code: 0`, `reason: ok`, `report: {'cost': 0.02, 'turns': 3}`. Matches the table |
| 7 | solution.md, Part E | fleet.py (reference) | PASS | Imported by check_fleet.py. Covered by row 4 |
| 8 | solution.md, Part F | F.3 fix fragment (indented, not a file) | PASS | Raw file fails with IndentationError, which is expected for a fragment. Wrapped in a def it compiles. Applied to a copy of buggy_stream_report.py in place of lines 24 to 31: repro 6 gives exit 0, ok, cost 0.02, turns 3. repro 7 gives exit 1, `init reported MCP or plugin errors`, None. garbage gives exit 0. no_result gives exit 1 with no crash. All match F.4 |

### Failures

| File | Section | Block | Error | Likely cause |
|---|---|---|---|---|
| None | None | None | None | None |

### Notes

- The 8 blocks are the full set under the marker. The first extraction missed exercise.md's second block because a column-0 Python comment (`# ...`) looked like a heading. The extractor was fixed to ignore headings inside fences, and the re-run found 8.
- No block calls the claude CLI or any live API, so no LIVE blocks were run.
- The solution.md Part F block is a fragment. It was checked on a copy, not as a standalone file.
- Bash commands from the same steps (Step 19 pipes, Step 20 pipes, debug repro commands) were run as checks. They are not counted as Python blocks.
