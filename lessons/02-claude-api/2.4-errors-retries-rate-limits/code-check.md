# Code check: 2.4 Errors, retries and rate limits

- **Date:** 2026-11-27
- **Python:** 3.12.13 (virtual environment in the scratchpad)
- **Packages:** anthropic 2.14.0, jsonschema 4.26.0, pytest 9.2.0
- **ANTHROPIC_API_KEY:** not set. No API key was used and no real API call was made.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_02-claude-api_2.4-errors-retries-rate-limits/`

**LIVE samples were not executed.** They need the Claude API, and this check made no network calls. For them I ran only `py_compile` and confirmed that the names they import from `anthropic` exist.

## Results

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 2: `resilient_agent.py` | LIVE | SYNTAX OK | `main` calls the API, not run. Module imports offline with no key. |
| 2 | lab.md, Step 3: `fake_api.py` | OFFLINE | PASS | Probe prints `FakeOverloadedError 529`, as the lab says. |
| 3 | lab.md, Steps 4 to 8: `try_it.py` (Step 4 file with the Step 5, 6, 7 and 8 lines appended in order) | OFFLINE | PASS | Output matches the lab for 4, 5, 6a, 6b, 7a, 7b and 8. The Step 8 "break it on purpose" edit was not applied. |
| 4 | lab.md, Step 1: `see_error.py` | LIVE | SYNTAX OK | Real request with a made-up key, not run. |
| 5 | lab.md, Step 9: `try_double.py` | LIVE | SYNTAX OK | Real network calls with a 1 ms timeout, not run. |
| 6 | lab.md, Step 10: `try_loop.py` | OFFLINE | PASS | Output matches the lab exactly. |
| 7 | lab.md, Step 14: `see_headers.py` | LIVE | SYNTAX OK | Real request, not run. |
| 8 | lab.md, Steps 11 to 13 and Finish: partial snippets that edit `resilient_agent.py` | SKIPPED | Not run | Fragments (`from jsonschema ...`, `check_input`, loop edits, `if __name__` replacement). Not runnable on their own. The Finish fragment is syntax-valid. |
| 9 | exercise.md, Starter code plus solution.md A.1: `reorder_agent.py` | LIVE | SYNTAX OK | Imports OK. `main` calls the API, not run. Its functions are exercised through `check_offline.py`. |
| 10 | exercise.md, Checks 1 and 2: `check_offline.py` | OFFLINE | PASS | 46 PASS lines, 0 FAIL, exit 0. Matches the count in solution.md A.2. |
| 11 | debug.md, The code and Reproduce: `buggy_summariser.py` and `repro.py` | OFFLINE | PASS | All 5 scenarios match the buggy table in debug.md. `main` of `buggy_summariser.py` is LIVE and was not run. |
| 12 | solution.md B.3 applied to the buggy file: `fixed_summariser.py` and `repro_fixed.py` | OFFLINE | PASS | All 5 scenarios match the expected output in solution.md B.4. The fix replaces `is_retryable`, `wait_seconds` and `call_with_retry`. The reproduction script's import was changed to the fixed module. |
| 13 | lesson.md, 3.4 sample | LIVE | SYNTAX OK | Real request with an unset key, not run. |
| 14 | lesson.md, 3.6 sample | SKIPPED | Not run | Fragment. Syntax OK, but `Anthropic` is not imported, so it would fail at runtime. |
| 15 | lesson.md, Part 1: retry policy | OFFLINE | PASS | Imports OK, with `is_retryable` and `wait_seconds` present. Its code is also in `resilient_agent.py`. |
| 16 | lesson.md, Part 2: `call_with_retry` | SKIPPED | Not run | Fragment. Depends on names defined elsewhere. |
| 17 | lesson.md, Part 3: loop | SKIPPED | Not run | Fragment. Depends on `client`, `run_tool`, `check_input` and other names defined elsewhere. |

**Totals:** 17 samples. 7 ran offline and passed. 0 failed. 6 LIVE samples are syntax checked only. 4 are skipped as fragments.

## Import names checked (LIVE samples)

These imports from `anthropic` all exist in SDK 2.14.0: `Anthropic`, `APIError`, `APIStatusError`, `APIConnectionError`, `RateLimitError`, `BadRequestError`, `AuthenticationError`, `OverloadedError`, `InternalServerError`, `EnforcedSpendLimitReachedError`. `with_raw_response` is also present on the client.

The attributes that the LIVE samples read from an error (`api_message`, `error_code`, `details`, `request_id`) were not run, so they are unverified.

## Failures

None.

## Run notes

- Commands were run with a 60 second `perl -e 'alarm 60'` limit, because `timeout` is not installed on this Mac.
- One mistake during the check: a redirect in a shell command created an empty file at `/tmp_unused`, outside the work folder. The later cleanup of it was blocked by a safety check, so it is still there. It can be deleted by hand. It is not part of this lesson.

## Deepening run (2026-11-27)

- **Scope:** the 24 Python blocks under headings that contain "(added 2026-11, deepening)": lesson.md 7, lab.md 12, exercise.md 1, debug.md 2, solution.md 2, cheatsheet.md 0. Non-Python fences under those headings (bash, text, json, mermaid) were not run. code-check.md names no failure blocks (its Failures section says None), so no extra blocks were added.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/2.4/blocks/` (one folder per block, `<file>_<nn>/main.py` plus `meta.txt` with the source line and heading). Results are in `.../deepen/2.4/results_fresh.json`.
- **Support files:** later blocks import modules made by earlier steps. These were copied into each block folder from the same lesson: `resilient_agent.py` and `fake_api.py` (lab.md Steps 2 and 3, not deepening), `throttle.py` (Step 18 block), `breaker.py` (Step 19 block), `buggy_orders.py` (debug.md second file) and `resilience_kit.py` (solution.md C.1).
- **Environment:** Python 3.12.13 and anthropic 2.14.0 in the scratchpad venv. `ANTHROPIC_API_KEY` set to empty. No package installs. Each run had a 60 second `perl -e 'alarm 60'` limit. No port was bound by any block. No live API call was made.

### Counts

| Outcome | Count | Blocks |
|---|---|---|
| Ran, printed output matched the expected text (line by line) | 12 | debug.md #2; lab Steps 15, 16, 17, 18 (token bucket), 19 (breaker, both blocks), 20, 21, 22, 23; exercise.md Part B check (45 PASS lines) |
| Ran clean, no expected output in the text (module or kit only) | 5 | debug.md #1 (buggy order poster); lab Steps 18 (throttle module) and 19 (breaker module); lesson.md Part 4; solution.md C.1 kit |
| Ran, failed as written | 3 | lesson.md Part 6, Part 7, Part 9 (see failures) |
| Not run: needs the Claude API, compile only (py_compile OK) | 3 | lesson.md Part 5, Part 8, Part 10 |
| Not run: a single indented line, not a file (py_compile fails as expected) | 1 | solution.md B.7 fix line |

**Totals:** 24 blocks. 20 ran, 17 passed as written, 3 failed as written. 4 were not run. 0 LIVE calls were made.

### Extra checks (not counted above)

- solution.md B.7 fix applied to `buggy_orders.py` (one line, `key = block_id`), then the repro ran: `same result text: True`, `orders created: 1`, `stored entries: 1`. This matches the expected output in B.7.
- The three failing blocks, with the missing import added, ran clean (see failures table).

### Failures

| # | Source and section | Block | Error as written | Cause | Result with the import added |
|---|---|---|---|---|---|
| 1 | lesson.md, Part 6: "a token bucket and a semaphore" (block at line 791) | `NameError: name 'asyncio' is not defined` | The block uses `asyncio.Lock`, `asyncio.sleep` and `asyncio.Semaphore` but has only `import time`. | Add `import asyncio`. It also calls `acall_with_retry` from Part 5, so it runs only in a file that has Part 5. |
| 2 | lesson.md, Part 7: "a circuit breaker and a model fallback" (block at line 837) | `NameError: name 'time' is not defined` | The default argument `clock=time.monotonic` is evaluated when the class is defined, and the block has no `import time`. | Add `import time`. |
| 3 | lesson.md, Part 9: "one structured log line per attempt" (block at line 931) | `NameError: name 'anthropic' is not defined` | The module-level line `anthropic.Anthropic(...)` runs on load, and the block has no `import anthropic`. `json` and `time` are used only when the functions are called. | Add `import anthropic`. With `json`, `time` and `anthropic` imported, it ran clean. |

### Not run, with static notes (not failures)

- **lesson.md Part 5** (`acall_with_retry`, line 760): needs the Claude API. Compile OK. It uses `anthropic` without importing it, so it would fail at load even offline.
- **lesson.md Part 8** (refusal and fallback, line 892): needs the Claude API (`beta.messages.create` with a live model). Compile OK.
- **lesson.md Part 10** (context editing, line 960): needs the Claude API (`client.beta.messages.create`). Compile OK.
- **solution.md B.7 fix line** (line 358): a single indented line from inside a function. py_compile reports an unexpected indent, which is expected for a fragment. The fixed file was checked as an extra check above.
- **lesson.md Part 4** (line 718) loads clean, but `run_tool_once` and `save_checkpoint` use `json` without importing it, and `run_tool` is not defined in the block. Only the module load was checked.

### Run notes

- Each block was run in its own folder, so a file written by one block does not change another block's run.
- Output was compared by hand, line by line, against the text that follows each block. The exercise check was compared by counting PASS lines (45, 0 FAIL), matching the Pass mark in exercise.md and C.2 in solution.md.
