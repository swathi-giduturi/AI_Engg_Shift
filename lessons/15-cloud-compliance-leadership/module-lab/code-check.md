# Code check: Lab 15 module-lab

Date: 2026-11-27
Python: 3.12.13 (project venv in the scratchpad `coderun/.venv`)
Packages used: pytest 9.2.0, anthropic (import names checked only), pydantic 2.14.4
Files read: `lab.md`, `starter.md`, `solution.md` (`lab.md` has no runnable Python blocks; there are no `exercise.md`, `debug.md` or `lesson.md` files in this folder)
Run location: copies of the code blocks were written to `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_15-cloud-compliance-leadership_module-lab/` and run there. No file in this folder was edited except this one. No packages were installed. No API key was set. No network call was made.

## Summary

| Count | Value |
|---|---|
| Python samples found | 13 |
| OFFLINE samples run | 13 |
| LIVE samples run | 0 |
| LIVE samples syntax-checked | 0 (no standalone LIVE sample exists; see note on `routes.py`) |
| PASS | 13 |
| FAIL | 0 |
| SYNTAX OK | 0 |
| SKIPPED | 0 |

**LIVE samples were not executed.** The direct, Bedrock and Vertex branches of `routes.py` need the Claude API or a cloud account, so they were not run. For those branches only the imported names were checked (see below).

## Sample table

| # | Source file and section | Target file | OFFLINE or LIVE | Result | Notes |
|---|---|---|---|---|---|
| 1 | `starter.md`, S1 (lines 28-82) | `company.py` | OFFLINE | PASS | Imports. `get_claim_status` and `add_claim_note` return the expected values for C-1001. Unknown claim raises `ValueError` inside `run_tool`. |
| 2 | `starter.md`, S2 (lines 90-140) | `agent.py` | OFFLINE | PASS | `run_agent` with `FakeClient` returned 3 turns, stop reasons `['tool_use', 'tool_use', 'end_turn']`, 300 input and 60 output tokens. Matches the text. |
| 3 | `starter.md`, S3 (lines 148-176) | `fake_client.py` | OFFLINE | PASS | Used by row 2 and by `run_routes.py fake`. |
| 4 | `starter.md`, S4 (lines 186-220) | `routes.py` | OFFLINE for the `fake`, typo and missing-region paths. LIVE for the `direct`, `bedrock` and `vertex` branches | PASS (offline paths) | Typo raises `ValueError: Unknown route: 'typo'`. `bedrock` with `AWS_REGION` unset records `RuntimeError: Environment variable AWS_REGION is not set`. The three LIVE branches were not executed. |
| 5 | `starter.md`, S5 (lines 234-280) | `features.py` | OFFLINE | PASS | Data module. Used by rows 8 and 9. |
| 6 | `starter.md`, S6 (lines 290-356) | `stores.py` | OFFLINE | PASS | Data module. Used by rows 11 and 12. |
| 7 | `solution.md`, section 2, Milestone 1 and 2 (lines 43-77) | `run_routes.py` | OFFLINE for `fake` and `bedrock` without region. LIVE for `direct`, `bedrock` and `vertex` | PASS (offline paths) | `python run_routes.py fake` printed `fake: ok, turns=3, stops=['tool_use', 'tool_use', 'end_turn'], in=300, out=60`, exactly as the text expects. The bedrock run printed `bedrock: FAILED RuntimeError Environment variable AWS_REGION is not set`. This overwrote `route_evidence.json` with only the bedrock record, because the script writes just the routes it was given. |
| 8 | `solution.md`, section 3, Milestone 3 (lines 113-124) | `route_check.py` | OFFLINE | PASS | `gaps(WANTED, 'bedrock')` = `['files_api', 'message_batches', 'web_search']`. `gaps(WANTED, 'vertex')` = `['files_api', 'message_batches']`. `gaps(WANTED, 'direct')` = `[]`. These match the table in the text. |
| 9 | `solution.md`, section 3, Milestone 3 (lines 128-158) | `test_route_check.py` | OFFLINE | PASS | `pytest -q`: 6 passed. The text gives no file name, so `test_route_check.py` was chosen. |
| 10 | `solution.md`, section 4.1, scan and erase (lines 190-245) | `scan.py` | OFFLINE | PASS | Module imports cleanly and is used by row 11. It has no `__main__` block, so it prints nothing when run directly. |
| 11 | `solution.md`, section 4.1, deletion driver (lines 249-258) | `deletion_driver.py` | OFFLINE | PASS | Output matched the text exactly: `before: [...6 stores]`, `after document delete: ['MEMORY', 'TRACES', 'EVAL_SET', 'ERROR_REPORTS']`, `after full erasure: []`, `RESULT: PASS (7 stores scanned)`. The text gives no file name, so `deletion_driver.py` was chosen. |
| 12 | `solution.md`, section 4.1, access check (lines 281-300) | `test_access.py` | OFFLINE | PASS | `pytest -q`: 1 passed. The text gives no file name, so `test_access.py` was chosen. |
| 13 | `solution.md`, section 4.2, checker (lines 306-344) | `review_check.py` | OFFLINE | PASS (with limit) | Compiles and runs. Against a synthetic bad table it reported: `PASS with no evidence`, `status must be PASS, FAIL or OPEN, got 'MAYBE'`, and `OPEN needs an owner and a date`. A synthetic good table gave no problems. There is no `review.md` in this folder, so the command-line form `python review_check.py review.md` was NOT run on a real review. |

## LIVE imports checked (not executed)

Run as `python -c "from anthropic import ..."` with the venv Python. No client was created and no request was sent.

- `from anthropic import Anthropic, AnthropicBedrockMantle, AnthropicVertex`: all three names exist in the installed package.

## Failures

None. Every OFFLINE sample ran and matched what the text promises.

## Limits and notes

- The text does not name the file for rows 9, 11 and 12. The names above are my choice, and they are the only names the code was run under.
- `routes.py` is classed as OFFLINE because the file runs without network for the paths tested. Its LIVE branches are untested.
- Row 13 was tested on synthetic input written for this check, not on a learner's `review.md`.
- Warnings from pytest-asyncio about the default fixture loop scope appeared during the pytest runs. They do not affect the results.
- Token counts in rows 2 and 7 come from the scripted fake client, not from a real model. They prove the loop logic, not any real usage.
