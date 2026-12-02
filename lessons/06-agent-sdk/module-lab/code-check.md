# Code check: lessons/06-agent-sdk/module-lab

Date: 2026-11-27
Python: 3.12.13 (venv: scratchpad/coderun/.venv)
Installed: claude_agent_sdk 0.2.189, pydantic 2.14.4, anthropic 2.14.0
Work copy: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_06-agent-sdk_module-lab/

Files read: starter.md, solution.md. lab.md, README.md, review.md and rubric.md contain no Python code blocks (lab.md has no code fences at all). exercise.md, debug.md and lesson.md do not exist in this folder.

**LIVE samples were not executed.** They call the Claude API and were only checked with `py_compile` and by importing their names. No ANTHROPIC_API_KEY was set and no model call was made.

## Results

| # | Source file and section | Sample | Kind | Result |
|---|---|---|---|---|
| 1 | starter.md Part A, make_data.py | make_data.py | OFFLINE | PASS (built 8 tickets, 3 policies, expected.json, db.json) |
| 2 | starter.md Part A, ledger.py | ledger.py | OFFLINE | PASS (imported; check() and record() not called directly) |
| 3 | starter.md Part A, common.py | common.py | LIVE | SYNTAX OK (imports resolve) |
| 4 | starter.md Part A, desk_tools.py | desk_tools.py | OFFLINE | PASS (handler asserts in tests_free.py; in-process MCP server created at import) |
| 5 | starter.md Part A, grader.py | grader.py | OFFLINE | PASS (grade(None) returns category_correct 1, pass False) |
| 6 | starter.md Part A, tests_free.py | tests_free.py | OFFLINE | FAIL on a clean tree (see failure 1); PASS after `make_data.py` is run first, prints "All free tests passed" |
| 7 | solution.md section 3, hooks.py | hooks.py | OFFLINE | PASS (deny for mcp__desk__issue_refund, {} for mcp__desk__set_category, via tests_free.py; audit.jsonl line written) |
| 8 | solution.md section 4, triage_single.py | triage_single.py | LIVE | SYNTAX OK (module import resolves; main() calls the model, not run) |
| 9 | solution.md section 6, triage_multi.py | triage_multi.py | LIVE | SYNTAX OK (module import resolves; run_multi() calls the model, not run). check_multi() contract checks passed offline inside tests_free.py |
| 10 | solution.md section 7, compare.py | compare.py | LIVE | SYNTAX OK (import resolves; main() calls the model, not run) |
| 11 | starter.md Part B, show_init | partB_show_init.py | fragment | SYNTAX OK, import OK |
| 12 | starter.md Part B, mcp_servers stdio config | (placeholder path) | fragment | SKIPPED (illustrative snippet with a placeholder path) |
| 13 | starter.md Part C, bare triage_single.py | partC_triage_single_bare.py | LIVE | SYNTAX OK; import OK with the lab modules on the path. Its name clashes with solution section 4, so it was checked in fragments/ |
| 14 | starter.md Part E, example_hook | partE_example_hook.py | fragment | SYNTAX OK |
| 15 | starter.md Part E, hook registration | (uses undefined your_log_hook) | fragment | SKIPPED (illustrative; names are placeholders) |
| 16 | starter.md Part E, run_with_client | partE_run_with_client.py | LIVE | SYNTAX OK; ClaudeSDKClient and ResultMessage resolve |

Also checked: ClaudeAgentOptions has every keyword the samples pass (model, cwd, tools, allowed_tools, disallowed_tools, permission_mode, setting_sources, mcp_servers, hooks, max_turns, max_budget_usd, output_format, resume, agents, env). AgentDefinition takes camelCase maxTurns. HookMatcher has matcher, hooks and on_failure.

Totals: 16 samples. Offline executed: 6 (5 PASS, 1 FAIL on a clean tree). LIVE syntax OK: 6. Fragment syntax OK: 2. Skipped: 2. Failed to import: 0.

## Failures

### 1. tests_free.py on a clean tree

Command:
```
cd <work copy> && <venv>/bin/python tests_free.py
```

Real error (clean tree, make_data.py not yet run):
```
Traceback (most recent call last):
  File ".../tests_free.py", line 6, in <module>
    import grader
  File ".../grader.py", line 6, in <module>
    EXPECTED = json.loads((pathlib.Path(__file__).parent / "private" / "expected.json").read_text())
  File ".../pathlib.py", line 1027, in read_text
  ...
FileNotFoundError: [Errno 2] No such file or directory: '.../private/expected.json'
```

Likely cause: grader.py reads private/expected.json at import time. tests_free.py imports grader before it calls make_data.build(), so the build never runs first. The file's own comment ("It rebuilds the data first") is wrong for a clean copy. Running `make_data.py` first (which lab.md Milestone 0 asks for) avoids it. Fix: move the file read into grade(), or call make_data.build() before the imports.

After `make_data.py` ran, `tests_free.py` passed: "All free tests passed", exit 0.

## Notes

- The hook audit log for the deny test was written to audit.jsonl in the work copy.
- Nothing under lessons/06-agent-sdk/module-lab/ was edited except this file.
- The hooks under query() (solution section 3) and the real tool-call behaviour were not checked, since that needs the live API.
