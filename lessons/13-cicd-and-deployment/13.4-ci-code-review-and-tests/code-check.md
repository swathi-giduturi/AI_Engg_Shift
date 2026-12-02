# Code check: 13.4 CI code review and tests

- Date: 2026-11-27
- Python: 3.12.13 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
- pytest: 9.2.0
- pyyaml: NOT installed in the venv (not installed, not added: the check does not install packages)
- Scope: `lab.md`, `exercise.md`, `solution.md`, `debug.md`, `lesson.md`. Work copies were written to `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_13-cicd-and-deployment_13.4-ci-code-review-and-tests/`. No file in this folder was edited.
- No API key was set. No network calls were made. LIVE samples were not executed.

## Samples

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | `lab.md` Step 1, `shop/pricing.py` (lines 70-75) | OFFLINE | PASS | `pytest -q` on the `main` state: `2 passed` (text promises `2 passed`). |
| 2 | `lab.md` Step 1, `tests/test_pricing.py` (lines 79-92) | OFFLINE | PASS | Same run as sample 1: both tests pass. |
| 3 | `lab.md` Step 1, `bulk_price` addition (lines 116-125), appended to sample 1 | OFFLINE | PASS | Combined module: `pytest -q` gives `2 passed`. The planted bug is confirmed: `bulk_price(10.0, 10)` returns `100.0` (text says 10 percent off, expected `90.0`). `bulk_price(10.0, 0)` returns `0.0` and `bulk_price(10.0, -2)` returns `-20.0` (no validation, as the text says). `bulk_price(0.333, 3)` returns `0.9990000000000001` (not rounded, as the text says). |
| 4 | `exercise.md` "How to check it works", `check_offline.py` (lines 104-338) | OFFLINE | SKIPPED (run); SYNTAX OK | Needs `workflow_audit` and therefore `yaml` (pyyaml), which is not installed. `py_compile` passed. Not run. |
| 5 | `solution.md` Part A, `workflow_audit.py` (lines 18-204) | OFFLINE | SKIPPED (run); SYNTAX OK | Imports `yaml` (pyyaml), not installed. `py_compile` passed. Not run. |
| 6 | `debug.md` `buggy-review.yml` and `solution.md` fixed workflow | YAML, not Python | SKIPPED | Not a Python sample. Checking the symptoms needs `workflow_audit.py` plus pyyaml, which is not installed. Not run. |
| 7 | `lab.md`, `lesson.md` and `solution.md` YAML/bash blocks (for example `claude-assist.yml`) | Not Python | Not counted | Not Python samples. Not run. |
| 8 | All Python samples above: imports from `anthropic`, `mcp`, `claude_agent_sdk`, `pydantic` | LIVE | None found | No Python sample imports these packages, so no LIVE sample exists in this folder. |

Totals: 3 OFFLINE samples ran (samples 1-3), all PASS. 2 OFFLINE samples skipped because pyyaml is missing and both compiled with `py_compile` (samples 4-5). 0 LIVE samples. 0 failures.

## Failures

None. No sample failed. The two skipped samples are a missing package (pyyaml), not a code error.

## Limits

- LIVE samples were not executed. There are none in this folder that import the Claude API or other paid APIs.
- The exercise checks (samples 4-5) and the debug-task checks (sample 6) were not run, because pyyaml is not installed in the venv. Installing it was not allowed. To run them, add pyyaml to the venv and run `python check_offline.py` and `python workflow_audit.py buggy-review.yml` in the work folder.
- The debug.md symptoms and the solution.md fixed workflow were not verified by running code.

## Deepening run (2026-11-27)

- Scope: `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md`, `cheatsheet.md`. Python blocks under headings containing "(added 2026-11, deepening)" (a block counts when its nearest governing heading at that level or above carries the tag). `cheatsheet.md` has no such heading. `lesson.md` and `debug.md` have no Python block under such a heading (their blocks there are YAML and bash).
- Named failure blocks in this file: none (the "Failures" section above says none).
- Python: 3.12.13, pytest 9.2.0 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`). pyyaml is still not installed; nothing was installed.
- Work folders: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.4/`. Results JSON: `.../deepen/13.4/results13_4.json`.
- No API key, no network calls, no ports bound, no Docker or cloud CLI. Each run had a 60 second limit; none timed out.
- Fixtures: `labelled.json` and `reviewer_output.json` were written verbatim from the JSON blocks in lab Step 12. `shop/pricing.py` came from the earlier code-check work copy (lab Step 1 module with `bulk_price`).

### Counts

| Item | Count |
|---|---|
| Python blocks found under deepening headings | 8 (lab 4, exercise 1, solution 3) |
| Ran offline | 7 |
| PASS | 7 |
| FAIL | 0 |
| NOTRUN (py_compile only) | 1 |
| Named failure blocks checked | 0 |

### Results

| Block | Source and section | Result | Notes |
|---|---|---|---|
| b00 | `lab.md` Step 12, `score.py` | PASS | Output matches the text exactly (findings 5, true 2, false_positives 3, known_bugs 3, misses 1, precision 0.4, recall 0.67). |
| b01 | `lab.md` Step 13, `caps.py` | PASS | Output matches the text (two "too many findings" lines). |
| b02 | `lab.md` Step 14, `tests/test_bulk.py` | PASS | `2 passed`. |
| b03 | `lab.md` Step 14, ten-items test | PASS | Run appended to `tests/test_bulk.py`, as the lab says. The planted bug fails it: `assert 100.0 == 90.0`, which is the documented outcome. Run alone, the snippet has no import and gives `NameError`. That is a snippet issue in the lab, not a failure, and it is noted here rather than counted. |
| b04 | `exercise.md` "Checks for Parts 4 and 5" | NOTRUN | Imports `workflow_audit`, which imports `yaml`. pyyaml is not installed. py_compile OK. Not run, so the deepened `audit_extra`, `check_cap` and `score_review` checks are not verified by running. |
| b05 | `solution.md` A2, `audit_extra` constants | PASS | Definitions only. No output expected. |
| b06 | `solution.md` A2, `audit_extra` function | PASS (import only) | Uses helpers from `workflow_audit.py` that are not in the block, so the function is defined but not called. |
| b07 | `solution.md` A2, `review_quality.py` | PASS (import only) | Defines `score_review` and `check_cap`. The block has no driver code, so no behaviour was exercised. |

### Failures

| Block | File and line | Error | Likely cause |
|---|---|---|---|
| none | none | none | none |

### Limits

- b06 and b07 are import-only checks, and b04 was not run because pyyaml is missing. The deepened behaviour of `audit_extra`, `score_review` and `check_cap` is therefore not verified by execution.
- The lab's own check for the cap in Step 13 is a prompt-level request, as the text says. This run checks only the post-hoc check script.
- No Python block under a deepening heading was LIVE. The lab's Step 15 and Step 16 (paid, approval gate) contain no Python block, so nothing paid was run.
