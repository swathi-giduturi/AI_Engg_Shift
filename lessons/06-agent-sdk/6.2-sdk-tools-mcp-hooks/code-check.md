# Code check, 6.2 SDK tools, MCP and hooks

## Deepening run (2026-11-27)

Scope: Python blocks under headings (and bold labels) containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md` and `solution.md`. `cheatsheet.md` has a deepening section (8b) but it contains no Python blocks. No block is named as a failure in this file, because this file did not exist before the run.

Method: each block was copied to its own folder under `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.2/` and run with the coderun venv (Python 3.12.13, pytest installed), with a 60 second limit. Helper modules that the lab or debug text creates in an earlier block were copied into the folder of the block that imports them. Printed output was compared with the "You should see" or expected text.

### Counts

| Item | Count |
|---|---|
| Python blocks found in scope | 28 |
| Ran | 23 |
| Ran and passed | 18 |
| Ran and failed | 5 |
| Not run (py_compile only, counted under notRun) | 5 |
| Blocks with an expected-output comparison | 8 (exact match on 7, 1 mismatch) |
| Blocks in `cheatsheet.md` deepening section | 0 |

Not run, all five passed py_compile:
- `lesson.md:743` (Part 6, skills), live `query()` call.
- `lesson.md:793` (Part 7, `can_use_tool`), live `query()` call with streaming prompt.
- `lab.md:775` (Step 13 client run), live `ClaudeSDKClient` session.
- `lab.md:965` (Step 16 skill variants), live `query()` calls.
- `exercise.md:384` (How to check it works, Part B), needs the learner's `fleet_agent.py` from exercise Parts A and B, which is not in the lesson text. Not run.

Expected-output matches: `lab.md:695` (Step 13 tests), `lab.md:902` (Step 15), `lab.md:1070` (Step 16 offline), `lab.md:1123` (Step 17), `lab.md:1231` (Step 18), `lab.md:1318` (Step 19), `debug.md:317` (Part 2, the broken version, which fails as the text describes, so this is a PASS by the rule), and `lab.md:848` (Step 14, mismatch, see table).

### Failures

| File | Line | Section | Result | Cause |
|---|---|---|---|---|
| lab.md | 848 | Step 14, permission order model | Output mismatch: cases A to H match the expected text exactly, but the code also prints case I (`find_devices`, allow rule `mcp__fleet__*`, prints `allow (5 allow rule)`). The expected text stops at H. | The expected text omits case I, which is in the code's CASES list. The printed result for I is what the rules predict. Documentation gap, not a crash. |
| solution.md | 379 | Part C.1, single line | IndentationError | The block is one indented `elif` line that belongs inside `guard_retire` in `fleet_agent.py`. It is a snippet and cannot run on its own. |
| solution.md | 385 | Part C.1, `normalise_tag` and other handlers | NameError: `re` | Depends on `import re` in the block at line 372, which is a separate code block. Snippet, not standalone. |
| solution.md | 442 | Part C.1, `_hooks` and `build_options` | NameError: `ClaudeAgentOptions` | Depends on imports, `audit_log`, `guard_retire`, `fleet_server`, `SERVER_KEY` and `ALLOWED_TOOLS` from the rest of `fleet_agent.py`. Snippet, not standalone. |
| solution.md | 538 | Fault 4 fix, `round_days` return statement | IndentationError | This is the body of `round_days` from `debug.md`, shown as a fragment. Snippet, not standalone. |

Notes on the failures:
- The four `solution.md` failures are snippets that are meant to be pasted into a larger file. Running them alone is not a meaningful test, so they are reported as failing standalone, with no defect claimed in the snippet itself. A combined run needs the learner's `fleet_agent.py`, which was not in scope.
- The `lab.md:848` mismatch is the only check where the code and the text disagree. Either add line I to the expected output in `lab.md`, or drop case I from the code.

### Other notes

- The GitHub MCP config block (`lesson.md:1004`) ran with a dummy `GITHUB_TOKEN` value set in the environment for that run only. It builds options and makes no request.
- Blocks that only define functions or modules (`lesson.md:854`, `lab.md:633`, `lab.md:815`, `lab.md:1013`, `lab.md:1123`, `lab.md:1198`, `lab.md:1281`, `debug.md:291`, `solution.md:372`) ran with exit code 0 and no output, which is their expected behaviour.
- No port was bound by any run. No API, Docker, cloud CLI or package installation was used.
- Nothing was installed. Scripts and results are in the scratchpad folder listed above (`results.json` holds the per-block record).
