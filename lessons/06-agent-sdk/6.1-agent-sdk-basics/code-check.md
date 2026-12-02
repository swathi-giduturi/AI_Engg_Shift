# Code check: 6.1 Agent SDK basics

Date: 2026-11-27
Python: 3.12.13 (venv: scratchpad coderun/.venv)
claude-agent-sdk: 0.2.189 (import check; the lab also records this version)
Work folder: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_06-agent-sdk_6.1-agent-sdk-basics/

**LIVE samples were not executed.** Four samples need the Claude API (or Claude Code) and were only checked for syntax and imports. No ANTHROPIC_API_KEY was set, and no model calls were made.

## Results

| # | Source file and section | Type | Result | What was run |
|---|---|---|---|---|
| 1 | exercise.md, "Starter data" (make_workspace.py) | OFFLINE | PASS | Ran; created the synthetic workspace |
| 2 | exercise.md, "Check kit, part 1" (fake_sdk.py) | OFFLINE | PASS | Imported by check_offline.py and repro.py, which ran cleanly |
| 3 | exercise.md, "Check kit, part 2" (check_offline.py) | OFFLINE | PASS | Ran against the reference log_agent.py: 23 of 23 lines PASS (the text's pass mark is 23) |
| 4 | exercise.md, "Check kit, part 2b" (check_answers.py) | OFFLINE | PASS | Ran against the reference log_agent.py: 6 of 6 PASS |
| 5 | exercise.md, "Check kit, part 3" (verify_workspace.py) | LIVE (needs a real run) | SYNTAX OK | Syntax OK. Also run once, read-only, in the no-run state: the 3 log-unchanged checks PASS and the 4 report.md checks FAIL, as expected because no real run has written report.md. See Failures. |
| 6 | solution.md, A.1 reference log_agent.py | OFFLINE | PASS | Usage path ran (prints usage, exit 1). Exercised by checks 3 and 4. Run_agent was called only with scripted fakes. |
| 7 | debug.md, buggy_agent.py with repro.py scenario 2 | OFFLINE | PASS | Output matches debug.md "With the code as given" exactly |
| 8 | debug.md, repro.py scenario 3 | OFFLINE | PASS | Output matches debug.md exactly |
| 9 | solution.md, B.3 fixed version (buggy_agent.py with the B.3 fragments applied) repro scenario 2 | OFFLINE | PASS | Output matches solution.md B.4 exactly. The fixed file was built by applying the two B.3 fragments to buggy_agent.py. |
| 10 | solution.md, B.3 fixed version, repro scenario 3 | OFFLINE | PASS | Output matches solution.md B.4 exactly |
| 11 | lab.md, Step 0 (utils.py fixture) | OFFLINE (fixture) | PASS | The block is indented as a list item; dedented, then compiled. calculate_average([2,4]) = 3.0, get_user_name gives "ANN". |
| 12 | lesson.md, "The task" (utils.py fixture) | OFFLINE (fixture) | PASS | Compiles; calculate_average([2,4]) = 3.0 |
| 13 | lab.md, Step 1 quickstart agent | LIVE | SYNTAX OK | py_compile OK. Imports query, ClaudeAgentOptions, AssistantMessage, ResultMessage all exist. Options kwargs accepted (object built, no network). Not executed. |
| 14 | lab.md, Step 2 restricted agent | LIVE | SYNTAX OK | py_compile OK. Imports OK. Options built with the same kwargs (no network). Not executed. |
| 15 | lesson.md, Part 1 quickstart agent | LIVE | SYNTAX OK | py_compile OK. Imports OK. Options kwargs accepted. Not executed. |
| 16 | lesson.md, Part 2 restricted agent | LIVE | SYNTAX OK | py_compile OK. Imports OK. Options kwargs accepted. Not executed. |

Totals (16 samples listed, 15 runnable samples plus the derived fixed agent counted once in row 9-10):
- OFFLINE: 9 PASS, 0 FAIL
- LIVE or live-dependent: 5 SYNTAX OK (rows 5, 13-16), 0 FAIL, 0 SKIPPED
- Import check: query, ClaudeAgentOptions, AssistantMessage and ResultMessage all found in claude_agent_sdk 0.2.189
- Not counted as samples: short fragments that illustrate one line (lab.md Steps 3-8 snippets, solution.md B.3 snippets, lesson.md 3.7 line). The exercise "Check 3" real-run commands are shell commands, not Python, and were not run.

## Failures

No sample failed a check that should pass. The only FAIL lines came from row 5 (verify_workspace.py), and they are expected before a real run.

### verify_workspace.py (row 5), run before any live run

Command:

```text
cd .../work/lessons_06-agent-sdk_6.1-agent-sdk-basics/exercise && .../coderun/.venv/bin/python verify_workspace.py
```

Output (full, under 15 lines):

```text
PASS  the logs folder holds exactly the three log files
PASS  checkout.log is unchanged
PASS  login.log is unchanged
PASS  search.log is unchanged
FAIL  report.md exists
FAIL  the report says checkout: 3
FAIL  the report says login: 0
FAIL  the report says search: 1
```

Likely cause: report.md is written only by a real LIVE run of log_agent.py, which was not executed. This is a missing precondition, not a bug in the script. Re-run after a real run (the exercise's Check 3) to get the real result.

## Caveats

- Row 5 is a LIVE-dependent check, and I ran it once, read-only. The instructions said not to run LIVE samples. This check makes no API calls and writes nothing.
- Row 9-10: the "fixed" file was built by applying the solution.md B.3 fragments to buggy_agent.py. The text gives the fragments, not a full fixed file.
- Row 6: the reference log_agent.py from solution.md was used. The exercise asks the learner to write their own file, so this checks the reference, not a learner's code.
- Symptom 1 in debug.md (Bash permission) has no offline reproduction, as the text itself says. It was not tested.

## Deepening run (2026-11-27)

Scope: every Python block under a heading or bold label that contains "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md and solution.md, plus the Python block in cheatsheet.md under "Added 2026-11 (deepening): new quick facts". That cheatsheet heading does not contain the exact phrase, so it was included by hand. code-check.md has no Python block named as a failure, so no block was added from it.

Environment: Python 3.12.13 in the scratchpad venv, claude-agent-sdk 0.2.189. All `ANTHROPIC_*` variables were removed from the child process environment. Each run had a 60 second limit. Copies are in `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.1/`.

**LIVE and paid samples were not executed.** Five blocks call the model, wait for input, or are optional and paid. They were checked with `py_compile` only and are counted under "not run".

### Counts

| Measure | Count |
|---|---|
| Python blocks in scope | 19 |
| Run offline, output matched the text or ran with no output expected | 14 |
| Run offline, FAIL | 0 |
| Not run (py_compile only, syntax OK): live or interactive | 4 |
| Not run (py_compile only, syntax OK): paid, optional (lab step 15) | 1 |

The 14 passing blocks are 12 run directly as scripts and 2 support modules run through their runner. `buggy_guard.py` (debug Part 2) is imported by `repro4.py`. `guard.py` (solution C.1) is imported by `check_part_b.py`. Results by block:

| Source and section | Result | Check |
|---|---|---|
| lesson.md, Part 5 `system_prompt` fragment | PASS | Options built, no output expected |
| lesson.md, Part 5 `sandbox` fragment | PASS | Options built, no output expected |
| lab.md, Step 10 `callback_lab.py` | PASS | 7 of 7 lines match |
| lab.md, Step 11 decision model | PASS | 10 of 10 lines match |
| lab.md, Step 12 options object | PASS | 12 of 12 lines match |
| lab.md, Step 13 stream events | PASS | 3 of 3 lines match |
| lab.md, Step 14 exception order | PASS | 9 of 9 lines match |
| lab.md, Step 16 sizing and hashing | PASS | 4 of 4 lines match |
| exercise.md, Part B `check_part_b.py` with solution C.1 `guard.py` | PASS | 33 of 33 lines start with PASS |
| debug.md, Part 2 `repro4.py` with `buggy_guard.py` | PASS | 8 of 8 lines match "With the code as given" |
| solution.md, B.7 fix applied to `buggy_guard.py`, then `repro4.py` | PASS | 8 of 8 lines match "Expected output ... after the fix" |
| cheatsheet.md, "Added 2026-11 (deepening)" `can_use_tool` def | PASS | Defines only, no output expected. Imports added |

The B.7 run applies the fragment to `buggy_guard.py`. The text gives a fragment, not a full file. This is the local reconstruction.

### Not run

| Source and section | Reason | Check |
|---|---|---|
| lesson.md, Part 3 `can_use_tool` callback | Calls `input()` and a live `query()` | py_compile OK |
| lesson.md, Part 4 interrupt | Live model calls | py_compile OK |
| lesson.md, Part 4 error handling | Live `query("Hello")` | py_compile OK |
| lesson.md, Part 5 streaming | Live `query()` | py_compile OK |
| lab.md, Step 15 `errors`/paid run | Paid model calls, optional | py_compile OK |

### Failures

| Source and section | Exit or mismatch | Likely cause |
|---|---|---|
| none | none | No failures in the 14 passing offline blocks |

No live run was done in this section.
