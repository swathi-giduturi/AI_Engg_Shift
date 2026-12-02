# Code check: 13.3 containerise agent services

## Deepening run (2026-11-27)

Scope: Python code blocks under headings containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md, plus any block named as a failure in this file. This file did not exist before this run, so there were no named failure blocks.

Counts:

| Item | Count |
|---|---|
| Python blocks in the six files (all headings) | 17 |
| Python blocks under a "(added 2026-11, deepening)" heading | 1 (lab.md, Step 13, line 476) |
| Named failure blocks in this file before the run | 0 |
| Blocks run | 1 |
| Blocks passed | 1 (output matched on the bad-file run) |
| Blocks failed | 0 |
| Runs not performed | 2 (`python3 tools/dockerlint.py mcp/Dockerfile agent/Dockerfile`: the real Dockerfiles are not in this run's folder) |

Details:

- lab.md Step 13 `tools/dockerlint.py`: copied to `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.3/lab-step13-dockerlint/tools/dockerlint.py`. Compiled with py_compile. Ran offline on `bad.Dockerfile` (copied from the lab's bad Dockerfile block) with the venv Python, 60 second limit. Exit code 1 and all five findings plus the summary line matched the "You should see" block exactly.
- The two real-file runs in the lab were not performed, so the "0 error(s), 3 warning(s)" expectation is unverified.

Failures:

| File | Block | Line | Error | Likely cause |
|---|---|---|---|---|
| (none) | | | | |

Not run: Docker builds, compose commands, and CI steps in the deepening sections were not Python and were not executed. No packages were installed.
