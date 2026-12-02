# Code check: 03-claude-code / module-lab

- Date: 2026-11-27
- Python: 3.12.13 (the prepared scratch virtual environment; nothing was installed)
- pytest: 9.2.0 (from the same environment)
- Scope: lab.md has no code blocks. Runnable Python comes from starter.md and solution.md.
- Work folder used for runs: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_03-claude-code_module-lab/shop/`
- The lab folder was not edited. This file is the only thing written into it.

## Results

Samples found: 10. Ran: 8 (all PASS). Syntax only: 2 (both SYNTAX OK). Failed: 0. Skipped: 0.

| # | Source file and section | Mode | Result | What was run and what it showed |
|---|---|---|---|---|
| 1 | starter.md, Starter A, `src/shop/errors.py` | OFFLINE | PASS | `python -m pytest -q` gave `2 passed`. The module is imported by `cart.py` and the tests. |
| 2 | starter.md, Starter A, `src/shop/cart.py` | OFFLINE | PASS | Same pytest run, `2 passed`. |
| 3 | starter.md, Starter A, `src/shop/legacy/old_totals.py` | OFFLINE | SYNTAX OK | `py_compile` only. No test imports this module, so the suite does not run it. |
| 4 | starter.md, Starter A, `tests/conftest.py` | OFFLINE | PASS | Loaded by the same pytest run, `2 passed`. |
| 5 | starter.md, Starter A, `tests/test_cart.py` | OFFLINE | PASS | Two tests passed: total of two items, bad quantity rejected. |
| 6 | starter.md, Starter B, `tools/truth.py` | OFFLINE | PASS | `python tools/truth.py` printed the four lines the text predicts: `src/shop/cart.py __init__`, `src/shop/cart.py add`, `src/shop/cart.py total_pence`, `src/shop/legacy/old_totals.py total_pounds`. |
| 7 | starter.md, Starter C, `tools/fake_claude.py` | OFFLINE | PASS | Each mode behaved as the table says: `ok` exit 0 with correct `structured_output`; `wrong_content` exit 0 with one invented name; `no_structured` exit 0 without the field; `is_error` exit 0 with `is_error: true`; `max_turns` exit 1 with `error_max_turns`; `not_json` exit 1 with stderr only; `hang` still running after a 5 second alarm (killed by the alarm, exit 142). |
| 8 | solution.md, Milestone 5, `tools/run_report.py`, run against the stub | OFFLINE | PASS | Run with `LAB3_CLAUDE_BIN` pointing at the stub. Exit codes matched the prediction table: `ok` 0, `wrong_content` 0, `no_structured` 13, `is_error` 12, `max_turns` 12, `not_json` 11, `hang` with `LAB3_TIMEOUT=3` 10. `reports/latest.json` was written on success. Seven heartbeat lines were written, failures included. |
| 9 | solution.md, Milestone 5, `tools/run_report.py`, real `claude -p` mode | LIVE | SYNTAX OK | NOT EXECUTED. Only `py_compile` was run on the same file, which covers this path. |
| 10 | solution.md, Milestone 6, `tools/verify_report.py` | OFFLINE | PASS | Healthy run after a stub `ok` run: `PASS`, exit 0. Fault injection, each one a separate run: wrong content gave exit 22 (missing `old_totals.py total_pounds`, invented `invented_name` reported); planted failing test gave exit 23 (`tests/test_planted.py` removed afterwards); missing heartbeat gave exit 20; stale heartbeat gave exit 20. |

## Failures

None. No sample failed, so there are no failure commands or error texts to report.

## LIVE samples

LIVE samples were not executed. Row 9 (the real `claude -p` path of `run_report.py`) was only checked with `py_compile`. No Claude API, Claude Code, Docker or cloud call was made, and no `ANTHROPIC_API_KEY` was set or read.

Import check: a grep of the lab markdown found no `import` or `from` lines for `anthropic`, `mcp`, `claude_agent_sdk` or `pydantic`. The import check therefore had nothing to verify.

## Not counted as samples

These are shell or config blocks, not Python, so they were not run:
- starter.md, Starter E, `tools/before_after.sh`. Bash. It calls `claude -p`, so it is LIVE and was not run.
- solution.md, the cron line and the blocked `claude -p` run in Milestone 5. Bash. LIVE, not run.
- Starter D and solution.md's `settings.json` and `CLAUDE.md` blocks. JSON and Markdown.

## Deviations and notes

- Milestone 6 stale-heartbeat check: the text says to `sleep 10` and then run the verifier with `0.1`. Foreground `sleep` is blocked in this environment, so the check ran with a maximum age of `-1` instead. The verifier still alerted with exit 20, but this is not the exact text procedure.
- The pytest run printed a pytest-asyncio deprecation warning about fixture loop scope. This comes from the prepared environment's plugins. It is a warning only, and the tests passed.
- The `hang` check in Starter C was judged by the 5 second alarm killing the process (exit 142). It was not a natural finish.
- `py_compile` and test runs wrote `__pycache__`, `runs/`, `reports/` and `.pytest_cache` inside the work folder only.
- One stray command wrote a temporary file to `/tmp/x` by mistake. It was deleted immediately. Nothing else was written outside the work folder except this `code-check.md`.
