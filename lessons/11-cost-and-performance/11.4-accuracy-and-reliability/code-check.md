# Code check: 11.4 Accuracy and reliability

- **Date:** 2026-11-27
- **Python:** 3.12.13 (runner venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/`)
- **Packages in the venv:** `anthropic` 2.14.0 (used for name checks only; no client was constructed and no API key is set). `pytest` is present but no pytest run was needed.
- **Work folder (all extracted and run files):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_11-cost-and-performance_11.4-accuracy-and-reliability/`
- **Timeouts:** macOS has no `timeout` command, so each command ran under `perl -e 'alarm 60; exec @ARGV'`. No command hit the 60 second limit.

**LIVE samples were not executed.** Anything that needs the Claude API, a real key, or a lab run file was only checked with `py_compile` and by confirming that the `anthropic` names it uses exist. No API call was made.

## Results

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| S1 | `lab.md` Step 0, `kit.py`, command `selfcheck` (Step 1) | OFFLINE | PASS | Output matches the lab: 9 PASS lines, `FAIL T04`, `1 task(s) disagree`. |
| S2 | `lab.md` Step 0, `kit.py`, commands `run` / `report` / `show` (Steps 3 to 10) | LIVE | SYNTAX OK | `py_compile` passes. The `anthropic` names it uses exist. Not run. |
| S3 | `lab.md` Step 2, `grade()` fix, applied to a copy `kit_step2.py` | OFFLINE | PASS | 10 PASS lines and `graders agree with all reference answers`, as the lab says. The copy was made by a string replace. |
| S4 | `lab.md` Step 6, `ORDER_TOOL` replacement | fragment | SKIPPED | A dict fragment, not a script. It is used only inside `kit.py` in a live run. |
| S5 | `lesson.md` section 3 retry and fallback handler (`call_model`) | LIVE | SYNTAX OK | `py_compile` passes. `anthropic.Anthropic`, `EnforcedSpendLimitReachedError`, `RateLimitError`, `APIConnectionError`, `APIStatusError` all exist. The client was not constructed, because that needs a key. |
| S6 | `lesson.md` capping tool-level retries | fragment | SKIPPED | Commented-out pseudocode inside a fenced block. Not runnable. |
| S7 | `solution.md` Part 1, reference `compare.py` | OFFLINE | PASS | `py_compile` passes. Exercised through S8. |
| S8 | `exercise.md` "How to check it works", `check_compare.py` | OFFLINE | PASS | 16 of 16 checks PASS and `ALL CHECKS PASSED`, exit 0. Run against the reference `compare.py` from `solution.md`, because the learner's own `compare.py` is not in the folder. |
| S9 | `exercise.md` steps 2 and 3, `compare.py` on the lab's `runs/*.jsonl` | LIVE | SKIPPED | Needs run files from the live lab (`baseline`, `fix1`, `fix1_repeat`, `badmodel`). Not executed. |
| S10 | `debug.md`, `debug_harness.py` (the broken harness) | OFFLINE | PASS | Output is exactly `pass rate: 5/5 = 100%` and `total model calls: 55`, as stated. Symptom 2 is confirmed: the spend-cap trials are recorded as `fallback`. Symptom 3 is confirmed: the `bad_id` trial uses 40 calls. |
| S11 | `solution.md` Part 2, the three fault fixes, assembled into `debug_fixed.py` | OFFLINE | PASS | The solution gives snippets, not a whole file. The three snippets were applied to a copy of `debug_harness.py` by string replace, so this is an assembled version. Output is exactly the "Expected output after the three fixes" block: `trials run: 8 finished: 5 fallbacks: 2 stopped by a cap: 1`, `5/8 = 62%`, `5/5`, `total model calls: 15`. |

Totals: 11 samples. 6 run offline and passed. 2 LIVE samples syntax-checked only. 3 skipped (2 fragments, 1 LIVE that needs lab run files).

## Failures

None. No sample failed.

## Observations (not failures)

- `kit.py selfcheck` (S1) exits with code 0 even when it prints `1 task(s) disagree`. The lab says the grader bug must be fixed before the baseline, so a non-zero exit code would make that easier to catch. This is a design note, not a crash.
- The debug harness (S10) also exits 0 while showing the symptoms. That is what the debug task describes.
- No API calls were made. No key was read or set.

## Deepening run (2026-11-27)

- **Scope:** Python code blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md` and `solution.md`. `cheatsheet.md` has no Python block in its deepening section, so nothing was run from it. Its heading "8b. Added 2026-11, deepening" does not contain the exact marker, so it was not in scope. The lab's Part B covers Steps 11 to 20, so its block range runs to `## Finish`.
- **Failures marked in this file:** none listed, so no extra block was added on that basis.
- **Runner:** the venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`. Each run had a 60 second limit. No run hit it. No API key was set, no package was installed, and no port was bound.
- **Copies and runs:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/11.4/`. The index is `blocks_index.json` in the same folder.

### Counts

| Measure | Count |
|---|---|
| Python blocks found under deepening headings | 15 |
| Blocks run offline and PASS | 9 (16 invocations in total) |
| Blocks not run (live API, needs run files, or fragment), py_compile only | 6 |
| Blocks FAIL | 0 |

Offline PASS blocks: lesson 6a, 6b, 6g and 6h; lab Part B `reliability.py` (8 subcommands plus the no-argument usage line); exercise Part B `check_ladder.py`, which exercises the reference `ladder.py` from solution Part 3; debug Part B broken `debug_idem.py`; solution Part 4 fix, assembled into the debug file.

### Results by block

| Source and section | Block | Result | Notes |
|---|---|---|---|
| lesson.md 6a retry with time budget | 1 | PASS | Definitions only. No expected output in the text. Exit 0. |
| lesson.md 6b circuit breaker | 1 | PASS | Definitions only. No expected output in the text. Exit 0. |
| lesson.md 6c fallback ladder | 1 | NOT RUN (syntax only) | Needs live `anthropic` client and model calls. py_compile OK. |
| lesson.md 6d stream error | 1 | NOT RUN (syntax only) | Live API. py_compile OK. |
| lesson.md 6e max_tokens fragment | 1 | NOT RUN (syntax only) | Fragment; uses `response`, `messages`, `tools` from earlier code. py_compile OK. |
| lesson.md 6f Pydantic structured output | 1 | NOT RUN (syntax only) | Live API. py_compile OK. |
| lesson.md 6g idempotency key | 1 | PASS | Runs with no output and the assert passes. |
| lesson.md 6h paired comparison | 1 | PASS | Output `mean diff 0.80  SEM 0.291  95% CI (0.23, 1.37) of 3` matches the text. |
| lab.md Part B `reliability.py` (Steps 11 to 19) | 1 | PASS | The 8 subcommands match their "You should see" blocks line for line. The no-argument run prints the usage line and exits 2. |
| lab.md Step 20 `paired_from_runs.py` | 1 | NOT RUN (syntax only) | Needs run files from live Steps 3 and 6. py_compile OK. |
| exercise.md Part B fragment (`Ladder(...)` usage) | 1 | NOT RUN (syntax only) | Fragment; `fn_a`, `fn_b` and `clock_fn` are undefined. py_compile OK. |
| exercise.md Part B `check_ladder.py` | 1 | PASS | 15 PASS lines and `ALL CHECKS PASSED`, exit 0. Ran against the reference `ladder.py` from solution Part 3, not a learner's file. |
| solution.md Part 3 `ladder.py` reference | 1 | PASS (via check_ladder) | Imported and exercised by the check above. |
| debug.md Part B broken `debug_idem.py` | 1 | PASS | Output `result: created book` / `rows: ['book', 'book']`. The broken version fails as described, which counts as PASS. |
| solution.md Part 4 fix (fault 4) | 1 | PASS | Snippet assembled into the debug file. Output `result: created book` / `rows: ['book']` matches "Expected output after the fix". |

### Failures

| File | Where | Error | Likely cause |
|---|---|---|---|
| none | none | none | none |

### Notes

- The 6 NOT RUN blocks were checked with `py_compile` only. They need a live API, run files from a live lab, or context from earlier code. No API call was made.
- The `check_ladder.py` PASS shows the reference `ladder.py` in the solution passes the exercise checks. It does not test a learner's own `ladder.py`.
- The debug and fix blocks were run as written. The fix was applied to a copy by replacing the `run_with_retry` function.
