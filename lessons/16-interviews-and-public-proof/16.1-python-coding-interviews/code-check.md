# 16.1 Code check

**Date:** 2026-11-27
**Python:** 3.12.13 (scratch virtual environment; the lesson needs 3.11 or newer)
**Work folder used (outside this lesson folder):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_16-interviews-and-public-proof_16.1-python-coding-interviews/`

**LIVE samples were not executed.** This folder has no code that calls the Claude API, Docker or a cloud account. Every runnable sample is OFFLINE (standard library plus a fake client). The one `from anthropic import AsyncAnthropic` in `lesson.md` section 6 is inline prose, not a code block, so it was not sampled. A check of that import succeeded (anthropic 2.14.0 is installed in the venv), but no key was set and no request was sent.

No packages were installed. No sample was skipped for a missing package.

## Sample table

| # | Source file and section | Sample | OFFLINE / LIVE | Result |
|---|---|---|---|---|
| 1 | lab.md, Step 1 | `fake.py`, happy one-liner | OFFLINE | PASS (`end_turn hi`) |
| 2 | lab.md, Step 1 | `fake.py`, empty-script one-liner | OFFLINE | PASS (traceback ends `IndexError: pop from empty list`, as the text says) |
| 3 | lab.md, Step 2 | `loop.py` | OFFLINE | PASS (matches the two expected lines) |
| 4 | lab.md, Step 3 | `loop.py` with the appended block | OFFLINE | PASS (`max_turns`, 3 calls, `max_tokens`, `refusal`) |
| 5 | lab.md, Step 4 | `tools_async.py` | OFFLINE | PASS (imports cleanly, run through row 6) |
| 6 | lab.md, Step 4 | `try_async.py` | OFFLINE | PASS (3 results in order, `took 0.5s`, `0.1s`, `0.2s`) |
| 7 | lab.md, Step 4, "Try one change" | `tools_async` without `return_exceptions=True` | OFFLINE | PASS (same output as row 6) |
| 8 | lab.md, Step 5 | `retry.py` | OFFLINE | PASS (`ok [0.5, 1.0]`, `HTTP 400` with no waits, `HTTP 429` after 3 attempts) |
| 9 | lab.md, Step 6 | `parse.py` | OFFLINE | PASS (two dicts, two errors; the trailing-comma error reads column 28) |
| 10 | lab.md, Step 6, "Try this" | fifth sample `'Note {braces} here: {"a": 1}'` | OFFLINE | PASS (returns an error, not data, as the text says) |
| 11 | lab.md, Step 7 | `broken.py` (reuses `loop.py`) | OFFLINE | PASS (runs; output matches the text: clean run 1, `ValueError` in run 2, `StopIteration` in run 3, wrong message shape in `last_messages`) |
| 12 | lab.md, Step 8 | `memory.py` | n/a | Not sampled. The text gives no code, only instructions to write it from memory. |
| 13 | lesson.md, Sample 1 | `fake.py` | OFFLINE | PASS (identical to rows 1 and 2) |
| 14 | lesson.md, Sample 2 | sync loop from memory | OFFLINE | PASS (`('end_turn', 'The sum is 5.')` and the two-result user message) |
| 15 | lesson.md, Sample 3 | `run_tools` | OFFLINE | PASS (identical to rows 5 and 6) |
| 16 | lesson.md, Sample 4 | retry with backoff | OFFLINE | PASS (`ok [0.5, 1.0]`) |
| 17 | lesson.md, Sample 5 | `extract_json` | OFFLINE | PASS (identical to row 9) |
| 18 | lesson.md, Sample 6 | `run_agent_broken` (deliberately wrong) | OFFLINE | SYNTAX OK. It has no driver, so it was compiled and imported, not run. Its behaviour is covered by row 11. |
| 19 | solution.md, Part 1 | reference `agent.py` | OFFLINE | PASS (21 of 21 checks, via row 20) |
| 20 | exercise.md, "How to check it works" | `check_agent.py` | OFFLINE | PASS, 21 of 21. Run against the reference `agent.py` from solution.md Part 1, because the learner's own `agent.py` is not in the folder. |
| 21 | solution.md, Part 2 | full fixed `run_agent` (`debug_agent_fixed.py`) | OFFLINE | PASS (check lines 1, 1b, 2 and 3 all PASS) |
| 22 | debug.md | broken `debug_agent.py` with `debug_check.py` | OFFLINE | FAIL, as designed. All four check lines fail, which confirms the symptoms the text describes. |
| 23 | solution.md, Part 2, Faults 1 to 3 | fragment snippets | n/a | Not run on their own. They are covered by row 21, the full fixed function. |

**Totals:** 21 runnable samples. 19 PASS, 1 SYNTAX OK (row 18), 1 FAIL as designed (row 22), 0 SKIPPED, 0 LIVE run. Rows 12 and 23 have no runnable code.

## Failures

No sample failed unexpectedly.

### Expected failure: debug.md broken agent (row 22)

- **Command:** `cd <work folder> && <venv python> debug_check.py`
- **Real output (first lines):**
  ```text
  tool boom failed: service down
  tool nope failed: 'nope'
    tool_use blocks sent by the model: 3 | tool_result blocks the loop returned: 1
  FAIL 1 one result per call, ids in order
  FAIL 1b failures flagged with is_error
    three 0.2 s tools took 0.61s
  FAIL 2 the three tools overlapped (< 0.4s)
  the loop asked the model for another reply that was never scripted (IndexError)
  FAIL 3 cut-off reply reported as max_tokens
  ```
- **Likely cause:** the three planted faults in `debug.md`. Fault 1 is the `except` branch that only prints, so no `tool_result` is built. Fault 2 is the `await` inside the `for` loop, so the tools run one after another (0.61 s, not about 0.2 s). Fault 3 is the exit test that checks only `end_turn`, so a `max_tokens` reply triggers another model call. The fixed version (row 21) passes all four lines.

## What this check does not prove

- The fake client does not check message roles, order or `tool_use_id` against the API rules. Passing here does not rule out a 400 from the real API. `last_messages` was read by eye for the broken loop (row 11).
- Timing lines depend on the machine. The expected values are the text's own expectations, and the observed values were close to them.
- The exercise check (row 20) was run against the reference solution, not a learner's file.

## Deepening run (2026-11-27)

**Scope:** every Python code block under a heading containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md, plus the debug.md broken agent named as a failure above (Task 1, with `debug_check.py`).

**Python:** 3.12.13 (scratch venv). No packages installed. Offline only. Every run had a 60 second limit; none timed out. No block binds a port. No live API call was made.

**Work folder (outside this lesson folder):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/16.1/`. Copies of each block are in `src/`. The chains that run them are in `run/labchain`, `run/lessonchain`, `run/exerchain`, `run/debugchain`, `run/debugfixed` and `run/debug_task1`.

**Support files for chained blocks** were taken from the same file set, not written by hand. `fake.py` is lab Step 1 and `loop.py` is lab Step 2. `retry.py` is lab Step 5 (lesson Sample 4 in the lesson chain), with the main-guard change from lab Step 16 step 1 applied. The exercise chain runs the solution.md reference `batch.py` and `stream.py` against the exercise check files, because no learner file exists in this folder.

### Counts

| Measure | Count |
|---|---|
| Deepening code blocks found | 35 (lesson 11, lab 13, exercise 4, debug 2, solution 5) |
| Named failure sample (debug.md Task 1 broken agent, run with `debug_check.py`) | 1 |
| Total samples | 36 |
| Executed | 30 (29 deepening blocks plus the named failure) |
| Executed and matched a stated expected output | 13 blocks, plus 2 reference files (`batch.py`, `stream.py`) checked by their exercise checks |
| Executed, exit 0, no expected output stated in the text | 12 blocks |
| Failed as designed (debug text says the broken version fails) | 3 (debug.md Task 2 broken pool, its check, and the Task 1 broken agent). Counted as PASS under the debug rule |
| Unexpected failures | 0 |
| Not executed (see the list below) | 6 blocks |

### Results by block

| Block | Source and section | Result |
|---|---|---|
| lesson 5B, Sample 7 | lesson.md, 5B | PASS, prints `ok [3.0, 1.0]` as the content team expects |
| lesson 5B, Sample 8 | lesson.md, 5B | RAN, exit 0 |
| lesson 5B, Samples 9, 10, 11, 12, 13 | lesson.md, 5B | RAN, exit 0 each |
| lesson 5B, Sample 14 | lesson.md, 5B | RAN, exit 0 |
| lesson 5B, Sample 15 | lesson.md, 5B | RAN, exit 0 |
| lesson 5B, Sample 16 test file | lesson.md, 5B | RAN, pytest 5 passed (the lesson does not state a count) |
| lab Step 9, `retry2.py` | lab.md | RAN, exit 0 (module) |
| lab Step 9, `try_retry2.py` | lab.md | PASS, output matches all 5 lines of "You should see" |
| lab Step 10, `idem.py` | lab.md | PASS, `key_by_id 2` and `key_by_args 1` |
| lab Step 11, `breaker.py` | lab.md | RAN, exit 0 (module) |
| lab Step 11, `try_breaker.py` | lab.md | PASS, all 9 lines match |
| lab Step 12, `bucket.py` | lab.md | RAN, exit 0 (module) |
| lab Step 12, `try_bucket.py` | lab.md | PASS, `[True, True, False, True]` and `[0.5, 0.5] 1.0` |
| lab Step 13, `pool.py` | lab.md | PASS, `5 1`, the naive-pool line and `[1, 4, 16, 25]` |
| lab Step 13, `waiting.py` | lab.md | PASS, all 3 lines |
| lab Step 14, `stream_lab.py` | lab.md | PASS, all 3 lines |
| lab Step 15, `checks.py` | lab.md | PASS, all 9 lines |
| lab Step 16, `test_retry.py` | lab.md | PASS, 5 passed (text expects 5) |
| exercise Part B, `check_batch.py` vs reference `batch.py` | exercise.md, solution.md Part 3 | PASS, 12 of 12 lines |
| exercise Part C, `check_stream.py` vs reference `stream.py` | exercise.md, solution.md Part 3 | PASS, 9 of 9 lines |
| solution Part 3, reference `batch.py` | solution.md | PASS through the exercise check (first real run; the text says it was only traced by hand) |
| solution Part 3, reference `stream.py` | solution.md | PASS through the exercise check (same note) |
| debug Task 2, broken `debug_pool.py` with `debug_pool_check.py` | debug.md | FAIL as designed, so PASS. Both lines FAIL. "run_batch did not finish within 2 s" and "Task exception was never retrieved" appear, and a `ValueError: bad item` ends the worker before `task_done()` |
| solution Part 4, fixed `debug_pool.py` with the same check | solution.md | PASS, lines 1 and 2 both PASS, `calls made: 1 \| waits: []` |
| debug Task 1 broken agent with `debug_check.py` (named failure) | debug.md | FAIL as designed, so PASS. Lines 1, 1b, 2 and 3 FAIL, as the text describes |

### Not executed

| Block | Reason | Check |
|---|---|---|
| lesson 5B, official error-in-stream pattern (`client = anthropic.Anthropic()`, before Sample 14) | Calls the live API. Not run, per the offline rule | py_compile: compiles. The `anthropic` package imports (2.14.0). No key was set and no request was sent |
| lab Step 16 step 1, the main-guard fragment | Fragment, applied to `retry.py` instead of run alone | py_compile of the bare fragment compiles, but it is not a program on its own |
| exercise Part B, `async def process_batch(...)` signature | Signature line from the task, with no body | py_compile: SyntaxError (expected ':'). Expected, because it is a spec line |
| exercise Part C, `def assemble(...)` and `def trim_to_budget(...)` signatures | Signature lines from the task, with no body | py_compile: SyntaxError (expected ':'). Expected, because they are spec lines |
| solution Part 4, `worker` fragment (`async def worker(...)`) | Fragment of the fix. Covered by the full reference in solution Part 3 | py_compile: compiles |
| solution Part 4, `except` fragment with `...` | Fragment with a placeholder, indented | py_compile: IndentationError (expected for a fragment) |

### Failures table

No unexpected failure. The table lists the three designed failures and the one open item. Each was checked against the text.

| # | Block | Observed | Why it is not a failure |
|---|---|---|---|
| 1 | debug Task 2, broken `debug_pool.py` | `run_batch did not finish within 2 s`, a `ValueError: bad item` that ends the worker before `task_done()`, and waits `[0.5, 1.0, 2.0]` on a spend-cap 429 | The text says the broken version stalls and retries a spend-cap 429. The debug rule counts this as PASS |
| 2 | debug Task 2, `debug_pool_check.py` (broken) | FAIL 1 and FAIL 2 | Same as 1 |
| 3 | debug Task 1, `debug_agent.py` (broken, named failure) | FAIL 1, 1b, 2, 3 | The text describes the three faults. The debug rule counts this as PASS |
| 4 | Open item: no learner file exists | The exercise checks ran against the solution.md reference, not a learner's `batch.py` or `stream.py` | Not a code failure. It means the exercise checks are proven only against the reference |

### What this run does not prove

- Timing lines depend on the machine. The debug Task 1 run printed `0.60s` for three 0.2 s tools (a previous run printed `0.61s`). The check threshold is 0.4 s, so the result does not change.
- Blocks without a stated expected output (12 blocks) show only that they run clean. No output is compared.
- The fake client and the fake clock do not check the API's real message rules, so a PASS does not rule out a real API rejection.
- The live client block was not run. Its streaming error path is unverified.
