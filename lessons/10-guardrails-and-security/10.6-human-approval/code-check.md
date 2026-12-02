# Code check: 10.6 Human approval

- **Date:** 2026-11-27
- **Python:** 3.12.13 (project venv at scratchpad coderun/.venv)
- **claude-agent-sdk:** 0.2.189 (imports verified: ClaudeAgentOptions, ResultMessage, query, HookMatcher, PermissionResultAllow, PermissionResultDeny, ToolPermissionContext)
- **Work folder:** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_10-guardrails-and-security_10.6-human-approval/

**LIVE samples were not executed.** They need the Claude API (ANTHROPIC_API_KEY is not set and was not set), and the Agent SDK drives Claude Code. For those files only a syntax check (py_compile) and import-name checks were run. Their real behaviour is unverified.

## Sample table

| # | Source (file and section) | Type | Check file | Result |
|---|---|---|---|---|
| 1 | lab.md, Step 1 (`lab.py`) | LIVE | lab.py | SYNTAX OK (main() calls query; the module is imported, not run, by check 2) |
| 2 | lab.md, Step 2 (`offline_probe.py`) | OFFLINE | offline_probe.py | PASS (4 lines match the expected output in the lab) |
| 3 | solution.md, Part 1 (`gate.py`) | OFFLINE | gate.py | PASS (exercised through check 4; its `__main__` live run was not executed) |
| 4 | exercise.md, "How to check it works" (`check_gate.py`) | OFFLINE | check_gate.py | PASS (35 of 35 checks) |
| 5 | solution.md, Part 2 Faults A and B, broken code (`debug_gate.py`) | OFFLINE for A and B | debug_gate.py | PASS for symptoms A and B (see details); symptom C is LIVE and was not run |
| 6 | solution.md, Part 2 fixed version (`debug_gate_fixed.py`) | OFFLINE for A and B | debug_gate_fixed.py | PASS for fixes A and B (see details); fix C and its live run not executed |
| 7 | lesson.md, Part 1 + Part 2 (`lesson_example.py`) | LIVE | lesson_example.py | SYNTAX OK (calls query; not run) |
| 8 | lesson.md, Part 3 (options and hook, fragment) | LIVE (fragment) | lesson_part3_and_lab_step8.py | SYNTAX OK (fragment, not run) |
| 9 | lab.md, Step 8 (`protect_env_files` hook, fragment) | LIVE (fragment) | lesson_part3_and_lab_step8.py | SYNTAX OK (fragment, not run) |

Not code blocks, not run: the `python lab.py` and `python gate.py` live commands and the `APPROVER_MODE` / `PERMISSION_MODE` runs in lab.md Steps 4 to 9 and exercise.md, all LIVE.

## Symptom detail for debug.md (checked with debug_probe.py, a harness written for this check)

- **Symptom A (reproduced):** broken `can_use_tool` with a silent approver and a 3 second timeout returns `behavior=allow` with `updated_input={'command': 'rm /tmp/x'}`, after `DECISION no_reply`. Matches the stated symptom.
- **Symptom B (reproduced):** broken code with an always-yes approver returns `behavior=allow` with `updated_input=None`. Matches the stated symptom.
- **Fixed A:** the fixed file returns `behavior=deny` with the no-reply message.
- **Fixed B:** the fixed file returns `behavior=allow` with `updated_input={'command': 'ls'}`.
- **Symptom C (LIVE, not run):** the `.env` bypass with `permission_mode="acceptEdits"` needs a real model run. It is not verified. The fix (hook plus removing acceptEdits) was written and compiled, not run.

## Failures

None. Every OFFLINE sample ran and matched its stated output. No package was missing, so no sample was skipped.

## Counts

- Samples found: 9 (5 OFFLINE run, 4 LIVE/fragment syntax-only)
- Ran and passed: 5
- Failed: 0
- Syntax only: 4
- Skipped: 0

## Notes

- Nothing was installed, nothing was deleted outside the work folder, and no real API call was made.
- The lesson folder was not edited; only this file was created.

## Deepening run (2026-11-27)

- **Scope:** every Python block under a heading containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md and solution.md. cheatsheet.md has no such heading. The Failures section above lists no named blocks, so no extra blocks were added.
- **Python:** 3.12.13, claude-agent-sdk 0.2.189, pytest 9.2.0 (project venv at scratchpad coderun/.venv). Nothing was installed.
- **Work folder:** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.6/ (one subfolder per block). Results: .../scratchpad/coderun/deepen/results_106.json.
- **Rules applied:** offline only, no live API, no Docker, no cloud CLIs, no installs. The 60 second limit was applied to every run, and none timed out. Printed output was compared line by line with the expected output quoted in the text. The block that binds no port needed no port change.
- **Reference files:** `approvals.py` (solution.md Part 3) was used as the module that `check_approvals.py` (exercise.md Part B) imports. The check was run against the reference, not against a learner's file.

### Counts

- Samples found: 14
- Ran and passed: 11
  - Matched the expected output in the text: 8 (lesson Part 4; lab Steps 10, 11, 12, 13, 14, 15; debug Part 2 broken version)
  - Ran cleanly, no expected output stated: 3 (lesson Part 5 fragment; solution Part 3 `approvals.py`; exercise `check_approvals.py`, which printed 34 of 34 checks passed)
- Syntax only (not run): 2
  - lesson Part 6 options fragment: refers to undefined names (`ClaudeAgentOptions`, `HookMatcher`, `check_policy`), so it would fail if run as-is
  - lab Step 16 live run (`stop_all` deny with interrupt): LIVE, needs the Claude API, not run
- Failed: 1 (see table)
- Extra check, not a block: 1 passed. The solution Fault D fix was composed into a copy of the debug script (`debug_remember_fixed.py`). It printed `allow 1` and `[('addRules', 'session')]`, which matches the text.

### Failures

| # | Source (file, line) | Block | Type | Result | Detail |
|---|---|---|---|---|---|
| 1 | solution.md, line 269 (Fault D fix) | `narrow()` plus `# in can_use_tool:` return | OFFLINE, fragment | py_compile FAIL: `'return' outside function` (line 11) | The block is meant to be pasted inside `can_use_tool`, so it does not compile on its own. The fix itself is correct: the composed check passed (see the extra check above). Fix the doc by showing the whole function or indenting the return under `def can_use_tool`. |

### Not run

- lab Step 16 (live, needs the Claude API), and lesson Part 6 options fragment (syntax only, see Counts).
- No other blocks were skipped. No package was missing.
