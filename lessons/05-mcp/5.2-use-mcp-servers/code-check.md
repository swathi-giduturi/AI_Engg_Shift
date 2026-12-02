# Code check: 5.2 Using existing MCP servers

- **Date:** 2026-11-27
- **Python:** 3.12.13 (project venv, `scratchpad/coderun/.venv`)
- **Scope:** `lab.md`, `solution.md`, `exercise.md`, `debug.md`, `lesson.md`
- **Python blocks found:** 1 runnable script (`check_config.py`, in `exercise.md`, section "Part 1 — offline check"). The other Python-free blocks are bash, JSON, and text configuration and are not Python samples, so they are out of scope for this check.
- **Packages:** stdlib only (`json`, `sys`, `fnmatch`, `pathlib`). No package was missing, so nothing was skipped.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_05-mcp_5.2-use-mcp-servers/`

## Sample results

| Source file and section | Mode | Result | Notes |
|---|---|---|---|
| `exercise.md`, Part 1, `check_config.py` (run in an empty folder) | OFFLINE | PASS | Matches the promise in the text: FAIL lines, a failure count, exit code 1, no traceback. 15 checks failed and 3 passed. |
| `exercise.md`, Part 1, `check_config.py` (run on a made-up model answer) | OFFLINE | PASS | The "All checks passed." path works. Tool names `read_fake_a` and `write_fake_b` are made up, because the real Memory server inventory was not available. This tests the checker only, not a real Memory server. |
| `exercise.md`, Part 1, `check_config.py` (`py_compile`) | OFFLINE | SYNTAX OK | Compiled without error. |

No other Python samples exist in these files, so there are no LIVE samples to check.

## LIVE samples

**LIVE samples were not executed.** There are none in these five files. The lab's `claude mcp` commands, the MCP Inspector runs, and the Claude Code sessions were also not run. They need Claude Code, Node.js packages and a live session, and the task does not allow them.

## Failures

None. No sample failed.

## Notes

- The text writes `python3 check_config.py`. I ran it with the venv interpreter, as the task requires. Behaviour should be the same.
- The reader's pass mark depends on the reader's own files. The checker was run in its own work folder, not in the lesson folder. No file in the lesson folder was changed except this report.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`. Blocks named as failures in this file: none (the Failures section above says None).
- **Python blocks found under those headings:** 5. `debug.md`, `cheatsheet.md`, `lesson.md` and `exercise.md` have none. The other deepening fences are bash, JSON or text. The JSON and text blocks were used only as input files or expected output, not as code to run.
- **Python version and limits:** project venv Python 3.12.13. Offline only, stdlib only, no packages installed, no ports bound, 60 second limit per run (no run hit it).
- **Counts:** 5 blocks run, 5 of 5 executed. 7 script invocations in total (2 extra: a missing-file run and a deliberately broken `hooks.json`). 8 checks: 7 PASS, 1 NOT RUN, 0 FAIL. 0 blocks needed py_compile only.
- **Comparison:** stdout compared line by line with the expected output in the lesson text (trailing spaces ignored), and exit codes compared with the stated ones.

| Source and section | Block | Check | Result |
|---|---|---|---|
| `lab.md`, Step 17 | `matcher_demo.py` | Run; compare with "You should see" (16 lines) | PASS |
| `lab.md`, Step 18 | `policy_check.py` | Run; compare with "You should see" (18 lines) | PASS |
| `solution.md`, C.1 | `audit_mcp.py` | Run on `sample.mcp.json`; compare with exercise B1 output; exit 1 | PASS |
| `solution.md`, C.1 | `audit_mcp.py` | Run on a missing file; one line, exit 2, no traceback | PASS |
| `solution.md`, C.1 | `audit_mcp.py` | Run on the learner's own Part A `.mcp.json` | NOT RUN (no such file exists in the run folder) |
| `solution.md`, C.2 | `check_hooks.py` | Run with the reference `hooks.json`; compare with exercise B2 output; exit 0 | PASS |
| `solution.md`, C.2 | `check_hooks.py` | Mutant: first matcher changed to `mcp__memory`; FAIL verdicts and exit 1 | PASS |
| `solution.md`, C.3 | `try_policy.py` | Run; compare with exercise B3 output; exit 0 | PASS |

**Failures:** none. No check failed.

**Not run, and why:**
- The learner's own Part A `.mcp.json`, because the file does not exist in the run folder. Nothing was created to stand in for it.
- The live part of Step 17 (a hook that blocks inside Claude Code) and every `claude mcp` bash block. These are not Python, and they need a live Claude Code session. They were out of scope for this run.

**Notes:**
- `sample.mcp.json`, `hooks.json` and `policy.json` were written to the run folders from the reference JSON blocks in the same sections, unchanged. The `hooks.json` mutant was made by changing the first matcher to `mcp__memory`, to test that the checker fails.
- Run folders (one per block, dependencies copied as the text says): `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.2/lab_step17_matcher_demo/`, `.../lab_step18_policy_check/`, `.../solution_c1_audit_mcp/`, `.../solution_c2_check_hooks/`, `.../solution_c2_check_hooks_mutant/`, `.../solution_c3_try_policy/`. Results: `.../deepen/5.2/run_results.json`.
- No lesson file was changed except this one. The earlier sections above are unchanged.
