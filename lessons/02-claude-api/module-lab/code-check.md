# Code check: lessons/02-claude-api/module-lab

Date: 2026-11-27
Python: 3.12.13 (virtual environment used for every run)
Packages used: anthropic 2.14.0 (import names only), jsonschema 4.26.0, pydantic 2.14.4, pytest 9.2.0
Scratch work folder: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_02-claude-api_module-lab/
Environment: ANTHROPIC_API_KEY unset for every run. No real API calls were made.

**LIVE samples were not executed.** Three samples need the Claude API. They were only checked with `py_compile` and with import checks of the names they use from `anthropic`. Their runtime behaviour is unverified.

Files read: `lab.md`, `solution.md`, `starter.md`. `README.md`, `rubric.md` and `review.md` contain no Python code blocks. There is no `exercise.md`, `debug.md` or `lesson.md` in this folder. `lab.md` has only a bash setup block, which is not counted.

## Sample results

| # | Source file and section | Type | Result | How it was checked |
|---|---|---|---|---|
| 1 | starter.md section 1, `data.py` | OFFLINE | PASS | `python -c "import data; print(len(data.NOTES))"` printed `8` |
| 2 | starter.md section 2, `fake_claude.py` | OFFLINE | PASS | module imports with no error |
| 3 | starter.md section 2, "How to use it in a test" | OFFLINE | PASS | run as `test_starter_snippet.py` against `notes_assistant.py`; 1 test passed |
| 4 | starter.md section 3, loop fallback | LIVE | SYNTAX OK | `py_compile` only. It is a skeleton with `...` placeholders and an undefined `QUESTION`, so it cannot run as written, even offline |
| 5 | starter.md section 4, validate and repair fallback | OFFLINE | PASS | module imports and runs; the repair loop is comments only, so nothing in the loop is exercised |
| 6 | starter.md section 5, retry fallback | OFFLINE | PASS | module imports and runs; no function is called |
| 7 | starter.md section 6, streamed turn fallback | LIVE | SYNTAX OK | `py_compile` only. Uses undefined `client`, `MODEL`, `messages` |
| 8 | starter.md section 7, `cost_of` fallback | OFFLINE | PASS | `cost_of(usage(i=20,o=200,r=5000))` returned `0.00254`, the 2.6 expected value |
| 9 | starter.md section 8, tool search fallback | OFFLINE | PASS | module runs; builds the tool lists, no assertions |
| 10 | solution.md Parts A to I, joined as `notes_assistant.py` | LIVE | SYNTAX OK | `py_compile` passed. Module-level code runs when the tests import it, but `main()` (the live path) was not run. Names checked: `anthropic.Anthropic`, `APIConnectionError`, `APIStatusError`, `EnforcedSpendLimitReachedError`, `RateLimitError`, `jsonschema.Draft202012Validator`, pydantic `BaseModel`, `ConfigDict`, `ValidationError`, `field_validator` all import. `messages.stream` and `messages.create` both exist |
| 11 | solution.md section 4, `test_notes.py` | OFFLINE | PASS | 5 tests, all passed (uses the fake client; no network). Run together with sample 3 the result was 6 passed |

Totals: 11 samples found. 8 OFFLINE samples ran and passed. 3 LIVE samples were syntax-checked only. 0 failed. 0 skipped.

## Failures

None.

## Notes that are not failures

- Sample 3 assigns `note = na.run_research("q")`. In solution.md, `run_research` returns a 4-tuple. The starter test never uses `note`, so it passes. The mismatch is harmless but would confuse a student.
- starter.md section 7 `cost_of` has no search term. lab.md milestone 6 check 1 ("add 2 searches, expect 0.02 more") cannot pass with the starter version. Only the solution's `cost_of` handles searches.
- solution.md section 4 lists further tests (bad note id repair, three bad answers, `max_tokens`, mid-stream failure, 11 turns, dollar cap) only in prose. They were not written or run.
- The tests in sample 11 cover the retry wait order with a fake error, not the SDK exception branches of `is_retryable`. solution.md section 7 says the same.
- The `notes_assistant.py` file is my own join of the solution's Parts A to I, copied from solution.md. It is not a file that exists in the lesson folder.

## Live checks still needed

Samples 4, 7 and 10 need an API key and a funded account before they can be run. Milestones 2 to 7 of lab.md list the live runs and their budgets. None were run here.
