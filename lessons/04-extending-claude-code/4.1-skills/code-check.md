# Code check: 4.1 skills

Date: 2026-11-27
Python: 3.12.13 (virtual environment used for every run: `scratchpad/coderun/.venv/bin/python`)
Packages present in the environment: anthropic 2.14.0, mcp, claude_agent_sdk, pydantic. Nothing was installed.
Work folder (all generated files and runs): `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_04-extending-claude-code_4.1-skills/`

**LIVE samples were not executed.** They need the Claude API (no `ANTHROPIC_API_KEY` is set and none was set), or the Claude Code / Agent SDK run. For those samples only syntax and imported names were checked.

## Results

| # | Source file and section | Category | Result | What was run or checked |
|---|---|---|---|---|
| 1 | lab.md, Step 4, `app.py` (first version) | OFFLINE | PASS | py_compile OK; `python app.py` exits 0 with no output (the file only defines a function) |
| 2 | lab.md, Step 5, `app.py` (changed version) | OFFLINE | PASS | py_compile OK; runs with exit 0, no output |
| 3 | lab.md, Step 6, `scripts/count_functions.py` | OFFLINE | PASS | `count_functions.py app.py` prints `1` on the Step 4 file and `2` on the Step 5 file, as the text says. Note: with no argument it raises an IndexError (not covered by the text) |
| 4 | exercise.md, starter data, `src/cart.py` | OFFLINE | PASS | py_compile OK; runs with exit 0, no output |
| 5 | exercise.md, starter data, `src/orders.py` | OFFLINE | PASS | py_compile OK; runs with exit 0, no output |
| 6 | exercise.md, starter data, `src/report.py` | OFFLINE | PASS | py_compile OK; runs with exit 0, no output |
| 7 | solution.md, C.3 `scripts/todo_stats.py` | OFFLINE | PASS | On the starter data, `todo_stats.py src` prints `src/cart.py: 2`, `src/orders.py: 1`, `src/report.py: 1`, `TOTAL: 4`, which matches exercise.md lines 314-316. `nosuch` prints `ERROR: folder not found: nosuch` to stderr and exits 2. No argument prints the usage line and exits 2 |
| 8 | solution.md, D.1 `sdk_check.py` | LIVE | SYNTAX OK | py_compile OK. `claude_agent_sdk` provides `query` and `ClaudeAgentOptions`, and the fields `cwd`, `setting_sources`, `skills`, `allowed_tools` exist. Not run: it calls the model |
| 9 | lab.md, Step 15, `list_skills.py` | LIVE | SYNTAX OK | py_compile OK. Imports `query` and `ClaudeAgentOptions` exist. Not run: it calls the model |
| 10 | lab.md, Step 16, `pptx_skill.py` | LIVE | SYNTAX OK | py_compile OK. `anthropic.Anthropic` exists, and `Messages.create` accepts `model`, `max_tokens`, `container`, `tools`, `messages`. Not run: it makes a paid API call. The string values `pptx` and `code_execution_20250825` were not verified against the live API |
| 11 | lesson.md, Example E (Messages API skill) | LIVE | SYNTAX OK | py_compile OK. Same `anthropic` checks as row 10. Not run |
| 12 | lesson.md, Example F (Agent SDK skills) | LIVE | SYNTAX OK | py_compile OK. Same `claude_agent_sdk` checks as row 8. Not run |
| 13 | debug.md (test-results skills, symptoms 1-3) | SKIPPED | SKIPPED | debug.md and solution.md contain no Python code. The symptoms depend on Claude Code loading skills and running model prompts, which cannot run here. Nothing was reproduced or verified |

Totals: 13 entries. Offline and run: 7, all PASS. LIVE and syntax-checked: 5, all SYNTAX OK. Skipped: 1 (debug.md).

## Failures

None. No sample failed to run, to compile, or to match the output the text promises.

## Notes

- Row 3: the script has no argument check. This is not promised by the text, so it is recorded, not counted as a failure.
- Rows 8 to 12: a passing syntax check says nothing about whether the live call works. The Anthropic API version header and the skill ID `pptx` are as stated in the lesson and were not confirmed against the live service.
- No file in `lessons/04-extending-claude-code/4.1-skills/` was edited. The only file written here is this one.
