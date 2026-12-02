# Code check: 2.8 server and built-in tools

- **Date:** 2026-11-27
- **Python:** 3.12.13 (virtual environment in the scratchpad coderun folder; anthropic 2.14.0 installed)
- **API key:** none set. No real API calls were made. No packages were installed.
- **Files checked:** lab.md, solution.md, exercise.md, debug.md, lesson.md (no starter.md exists in this folder)
- **Working copies:** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_02-claude-api_2.8-server-and-built-in-tools/ (nothing in this lesson folder was edited except this file)

**LIVE samples were not executed.** They need the Claude API, cost money, and need an API key. Each was only checked with `python -m py_compile`, and the anthropic names they use were checked to exist.

## Results

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | exercise.md, Check kit part 1, `fake_client.py` | OFFLINE | PASS | Imports cleanly. Used by checks 2 and 3. |
| 2 | exercise.md, Check kit part 2, `check_offline.py` | OFFLINE | PASS | Run against the reference `research_agent.py` from solution.md Part 1 (the learner's own file was not available). 49 PASS, 0 FAIL. |
| 3 | solution.md, Part 1, `research_agent.py` | OFFLINE | PASS | Imported and exercised by row 2. Its real run (`python research_agent.py "..."` and `--compare`) is LIVE and was not run. |
| 4 | debug.md, "The code", `buggy_server_agent.py` | OFFLINE | PASS | Imports cleanly. Its faults are shown by row 5. |
| 5 | debug.md, "The code", `repro.py` on the buggy agent | OFFLINE | PASS (broken code fails as promised) | 4 FAIL lines, matching the three symptoms in debug.md: A crashes with the stated `Simulated 400` (a server tool used but no web_search tool provided), B returns the partial text and makes 1 request, and C fails the same-tools check. |
| 6 | solution.md, debug fixes applied to `buggy_server_agent.py`, then `repro.py` | OFFLINE | PASS | solution.md has no full fixed file. This copy was made by applying its three fixes (answer only `tool_use`, add the `pause_turn` branch, remove `tools = CLIENT_TOOLS`). `repro.py` prints the 6 PASS lines that solution.md expects. |
| 7 | solution.md, Fault 1 fragment (`if block.type == "tool_use":`) | fragment | SKIPPED | One-line fragment, not a runnable file. Covered by row 6. |
| 8 | solution.md, Fault 2 fragment (`pause_turn` branch) | fragment | SKIPPED | Indented fragment for inside the loop, not standalone. Covered by row 6. |
| 9 | lab.md, Step 1, `step1.py` | LIVE | SYNTAX OK | Not run. |
| 10 | lab.md, Step 2 (replaces the print loop in step1.py) | LIVE fragment | SYNTAX OK | Compiled as a standalone snippet. Not run. |
| 11 | lab.md, Step 3 (`cost_line`, added to step1.py) | LIVE fragment | SYNTAX OK | Compiled as a standalone snippet. Not run. |
| 12 | lab.md, Step 4, `loop.py` | LIVE | SYNTAX OK | Not run. Creates `anthropic.Anthropic()` at import, so it needs an API key. |
| 13 | lab.md, Step 5, `step5.py` | LIVE | SYNTAX OK | Imports loop.py. Not run. |
| 14 | lab.md, Step 6, `step6.py` | LIVE | SYNTAX OK | Not run. |
| 15 | lab.md, Step 7, `step7.py` | LIVE | SYNTAX OK | Uses `anthropic.BadRequestError`, which exists. Not run. |
| 16 | lab.md, Step 8, `step8.py` | LIVE | SYNTAX OK | Not run. |
| 17 | lab.md, Step 9, `step9.py` | LIVE | SYNTAX OK | Imports step8, which makes live requests. Not run. |
| 18 | lab.md, Step 10, `step10.py` | LIVE | SYNTAX OK | Imports step8. Uses `anthropic.BadRequestError`. Not run. |
| 19 | lab.md, Step 11, `step11.py` | LIVE | SYNTAX OK | Not run. |
| 20 | lesson.md, section 5, Example A | LIVE fragment | SYNTAX OK | Depends on names from lesson 2.2 (`client`, `MODEL`, `tools`, `run_tool`). Compiled only. |
| 21 | lesson.md, section 5, Example B | LIVE fragment | SYNTAX OK | Depends on `client` and `MODEL`. Compiled only. |
| 22 | lesson.md, section 5, Example C | LIVE fragment | SYNTAX OK | Depends on `client` and `MODEL`. Compiled only. |
| 23 | exercise.md, Check 6 commands (`python research_agent.py "..."`, `python research_agent.py --compare`) | LIVE | SKIPPED | Need the Claude API and cost money. Not run. |

## Totals

- Samples found: 23
- Ran offline: 6 (rows 1 to 6), all PASS
- Failed: 0
- Syntax only (LIVE): 14 (rows 9 to 22), all SYNTAX OK
- Skipped: 3 (rows 7, 8 and 23)

## Failures

No sample failed.

The debug repro (row 5) prints FAIL lines on the broken code. That is the expected result, because the debug task is meant to show those symptoms.

## Notes

- macOS has no `timeout` command, so each offline run used `perl -e 'alarm 60; exec @ARGV'` (60 second limit). Every offline run finished well within the limit.
- The solution's check kit imports `research_agent.py`, which the learner writes. It was run against the reference answer in solution.md, so row 2 shows that the check kit and the reference agree. It does not test any learner's own code.
- Row 6 applies the three fixes from solution.md to a copy of the buggy file. The fixed copy is a check artifact in the scratchpad, not a file in this lesson folder.
- The LIVE rows were not executed, so the request and response shapes in them (for example `server_tool_use`, `web_search_tool_result`, `usage.server_tool_use`, and the `code_execution_20260120` and tool-search types) are unverified here. Only syntax and the names imported from anthropic were checked.

## Deepening run (2026-11-27)

- **Scope:** every Python block under a heading containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. 23 blocks found. This file names no failing block, so no extra blocks were added.
- **Python:** 3.12.13 virtual environment in the scratchpad coderun folder. No packages installed. No API key used and no live call made. Every offline run had a 60 second limit and finished in under 3 seconds. No block bound a port.
- **Working folders:** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/2.8/ (one folder per block, with the helper modules it imports copied in; each run's output is in its `out.txt`).
- **Nothing in the lesson folder was edited** except this file.

## Counts

| Category | Blocks | Count | Result |
|---|---|---|---|
| Offline, ran, output compared with the text | lesson D-less lab Steps 13 to 21 (`ptc_loop`, `step14` to `step21`), exercise Check 7, debug repro | 10 | 10 PASS |
| Offline, ran, no expected output in the text (definition modules) | lesson Example F, `ptc_fake`, `editor`, `memory_guard`, `bash_session`, `buggy_ptc`, solution Part C `builtin_tools` | 7 | 7 ran clean (no output to compare) |
| Live API, py_compile only, not run | lesson Examples D, E, G, H | 4 | 3 compile OK, 1 SyntaxError (see failures) |
| Fragments, py_compile only | solution Part 4 fix line, cheatsheet 8b snippet | 2 | Not standalone files (see notes) |
| **Total** | | **23** | **17 of 17 offline runs PASS; 1 failure** |

Detail for the 10 offline runs with expected output:
- Lab Step 13 (`ptc_loop.py`): 4 output lines match.
- Lab Step 14 (`step14.py`): 4 lines match.
- Lab Step 15 (`step15.py`): 8 lines match.
- Lab Step 16 (`step16.py`): 11 lines match.
- Lab Step 17 (`step17.py`): 10 lines match.
- Lab Step 18 (`step18.py`): 8 lines match.
- Lab Step 19 (`step19.py`): 3 lines match.
- Lab Step 21 (`step21.py`): 5 lines match. The shell is a real `/bin/bash`, and the `sleep 5` deadline kill ran as the text says.
- Exercise Check 7 (`check_part_c.py` with the solution's `builtin_tools.py`): 36 PASS lines, 0 FAIL. The symlink check ran, so no SKIP line appeared.
- Debug Part 2 repro (`repro_ptc.py` with the buggy `buggy_ptc.py`): the broken code fails as its text describes (`FAIL  D crashed: Simulated 400 ...`). Counts as PASS for a debug block.

## Failures

| # | File and line | Block folder | Type | Error | Likely cause |
|---|---|---|---|---|---|
| 1 | lesson.md, line 684 (Example E, "reuse a container and download a file") | 02_lesson_L684/lesson_example_E_live.py | py_compile of live code (not run) | `SyntaxError` at line 19: closing parenthesis `]` does not match `{` on line 17 | The last `messages` entry ends `'...']}])`. The `]` after the string should not be there. The line should end `'}])`. |

Nothing else failed.

## Notes

- Failure 1 is a real defect in the lesson code, found by the syntax check only. The block needs a live API call to run, so the rest of it is unverified. Fixing the lesson file is outside this run's permissions, so it was not changed.
- Solution Part 4 (`kwargs` fix, block 22 at solution.md line 542) is an indented fragment from inside a loop. `py_compile` reports `IndentationError: unexpected indent`, which is expected for a fragment and is not counted as a failure. The complete fixed `repro_ptc.py` from Part 4 was not rebuilt, so its "four PASS lines" expectation was not checked.
- Cheatsheet 8b snippet (cheatsheet.md, line 166) compiles. It uses names defined elsewhere (`run_my_tool`, `response`, `container_id`), so it is not runnable alone.
- The solution's `builtin_tools.py` (Part 3) and the buggy debug file were checked only through the tests that import them. Their reference outputs are the check kit and the repro, not a separate run.
- One scratch file was briefly written to /tmp (a syntax-check output) and removed. Every run file lives in the scratchpad folder.
