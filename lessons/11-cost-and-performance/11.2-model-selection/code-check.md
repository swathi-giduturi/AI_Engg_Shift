# Code check: 11.2 model selection

- **Date:** 2026-11-27
- **Python:** 3.12.13 (venv), anthropic SDK 2.14.0 installed
- **Scope:** code blocks in lab.md, solution.md, lesson.md, debug.md and cheatsheet.md that form runnable scripts or modules
- **Work folder (scratch copies):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_11-cost-and-performance_11.2-model-selection/`
- **Environment:** `ANTHROPIC_API_KEY` unset for every command. No API call was made.

**LIVE samples were not executed.** They need the Claude API and were only syntax-checked (`py_compile`) and checked for SDK names.

## Results

| # | Source file and section | Mode | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 2, `costs.py` | OFFLINE | PASS | Imported by test 2 |
| 2 | lab.md, Step 2, `test_costs.py` | OFFLINE | PASS | Printed 0.007, 0.00035, 0.0775, 0.005, 0.07503. All five match the lab's expected output. |
| 3 | lab.md, Step 3, `cases.py` | OFFLINE | PASS | 10 DEV cases, 4 HELD_OUT cases, labels only billing / bug / other |
| 4 | lab.md, Step 11, `config.py` | OFFLINE | PASS | Imports; value is the Sonnet 5.5 / medium row |
| 5 | lesson.md, Part 1 (`lesson_part1.py`) | OFFLINE | PASS | `request_cost` gives 0.007, 0.00035 and 0.005 (lesson's hand sums). Client constructs with no key. The Haiku long-tier gap is a known weakness the lesson states, so it is not tested here. |
| 6 | solution.md, Part 1, `swap_eval.py` | OFFLINE (module and pure functions) | PASS | Run with no `pass_rule.json`: stops with "Write pass_rule.json before running any experiment." and exit 1, before any client call. The dev and heldout modes are LIVE and were not run. |
| 7 | solution.md, Part 1, `test_swap_eval.py` | OFFLINE | PASS | `all tests passed`. pytest: 4 passed. |
| 8 | debug.md, `compare.py` (broken, as written) | OFFLINE, mock SDK | FAIL (as designed) | Crashes on the first call with the mock's 400. Symptom 1 is reproduced only against a mock that encodes debug.md's claim. The real API was not called. |
| 9 | debug.md, `compare.py` with only the `temperature=0,` line removed (probe) | OFFLINE, mock SDK | Symptoms 2 and 3 reproduced | Cost per call is $0.007000 for both Sonnet and Haiku (Haiku priced at Sonnet's rate). 0 of 36 requests send `output_config`, so effort is never sent. |
| 10 | solution.md, Part 2, fixed version (`fixed_compare.py`, assembled from the three fixes) | OFFLINE, mock SDK | PASS | Runs clean. 36 of 36 requests send effort medium and no temperature. Cost per call: Sonnet $0.007000, Haiku $0.000350. Accuracy shown (33%) is a mock artifact: the mock always answers "sales". |
| 11 | lab.md, Step 4, `run_one.py` | LIVE | SYNTAX OK | Not executed |
| 12 | lab.md, Step 5, `experiment.py` | LIVE | SYNTAX OK | Not executed. `from anthropic import` names checked (`Anthropic`). |
| 13 | lesson.md, Part 1 + Part 2 (`lesson_combined.py`) | LIVE | SYNTAX OK | Not executed. Part 2 is placed below Part 1 as the lesson says. |

Also checked: `output_config` is an accepted parameter of `messages.create` in SDK 2.14.0 (checked by signature, no call). `temperature` is not a parameter in that signature.

Totals: 13 samples found. Offline run: 9 (8 PASS, 1 FAIL as designed in row 8; row 9 is a probe). Live, syntax only: 3 (SYNTAX OK). Skipped for a missing package: 0.

## Not counted: fragments

These are partial code, meant to show one change, and were not run as standalone scripts.

- lab.md Steps 6, 7, 8, 9 (`check_rule`), 10, and the Step 12 edits
- solution.md, Part 2: the Fault 1 and Fault 3 edits, the fixed `run_model` call, and the fixed `PRICES` / `request_cost(model, usage)` block
- cheatsheet.md: three blocks (effort call, PRICES, exact-match grader)
- exercise.md: no code blocks

## Failures

### Row 8: debug.md `compare.py` (broken), HTTP 400 on the first call

- **Command:**
  ```
  cd <work folder> && MOCK_LOG=<work>/mock_broken.log PYTHONPATH=<work>/mock_anthropic env -u ANTHROPIC_API_KEY <venv>/bin/python compare.py
  ```
- **Real error text (first 15 lines, from the mock):**
  ```
  effort for both runs: medium
  Traceback (most recent call last):
    File ".../compare.py", line 52, in <module>
      results = {m: run_model(m) for m in MODELS}
                    ^^^^^^^^^^^^
    File ".../compare.py", line 37, in run_model
      message = client.messages.create(
                ^^^^^^^^^^^^^^^^^^^^^^^^
    File ".../mock_anthropic/anthropic.py", line 28, in create
      raise APIStatusError("Error code: 400 - MOCK: temperature rejected (per debug.md claim)")
  anthropic.APIStatusError: Error code: 400 - MOCK: temperature rejected (per debug.md claim)
  ```
- **Likely cause:** `temperature=0` is sent in the request. debug.md says the current API version rejects `temperature`, and that is the intended fault. This was NOT confirmed against the live API. The 400 text above comes from the mock, which was written to encode that claim.

## Caveats

- The mock SDK in `mock_anthropic/` is my own stand-in for the debug task. It proves what the code sends and computes, not how the live API behaves.
- The debug task's fixed version was assembled from the three fixes in solution.md. It is not a copy of a file that solution.md provides.
- Not verified: any accuracy number, any cost from a real API response, the HTTP 400 from the live API, and every LIVE sample.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings containing "(added 2026-11, deepening)" in lesson.md (6), lab.md (9), debug.md (1), solution.md (9); exercise.md and cheatsheet.md have none. Plus the one block named as a failure above (debug.md Part 1 `compare.py`, row 8). Total: 26 samples.
- **Scratch copies and run folders:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/11.2/` (one subfolder per block, `results.json` in the same folder).
- **Python:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python` (3.12.13, anthropic 2.14.0, pytest 9.2.0). `statsmodels` is not installed and was not installed.
- **Rules:** offline only. `ANTHROPIC_API_KEY` removed from the environment and `ANTHROPIC_BASE_URL` set to a closed local port, so an accidental API call fails locally. 60 s limit per run. No ports bound. No package installed.

### Counts

| Outcome | Samples | Notes |
|---|---|---|
| Ran offline, output matched the text | 14 | lesson capcheck (synthetic models.json), lesson Part 7 (with my driver), lab steps 15 to 21 (7), debug Part 2 as written, solution `cascade.py`, `test_cascade.py`, `lint.py`, `test_lint.py` |
| Ran offline, output or assertion mismatch | 4 | lab step 13, lab step 14, solution `stats.py` (module, exercised by its test), solution `test_stats.py` |
| Named failure (code-check row 8), fails as debug.md describes | 1 | PASS as designed; mock SDK only, not the live API |
| Not run, syntax only (live API client) | 2 | lesson Part 4, lesson Part 5 |
| Not run, statsmodels missing | 1 | lesson Part 3 (syntax OK; not executed) |
| Fragment, not a standalone module | 4 | lesson Part 6 (`return` outside function, SyntaxError by design); solution Part 4 fault 4 (syntax OK), fault 5 (IndentationError, indented line with no context), fault 6 (syntax OK) |

Totals: 26 samples. 14 offline runs passed, 4 offline mismatches (2 distinct lab mismatches, the second of which the solution test repeats), 1 named failure that fails as described, 7 not executed (live, missing package, or fragment).

Debug Part 2 variants, not counted separately: the fixed script (three fixes from solution Part 4 applied by me to the debug script) prints the values the solution text gives (`mean diff -0.100, 95% CI (-0.235, 0.035)`, `FAIL`, `escalation rate 30%, accuracy 100%, cost per task $0.002450`). With `STEP_MODEL` set to Sonnet and `tool_choice` auto it prints `ok`. Both matched.

### Failures

| # | File and section | Block | Expected (from text) | Actual | Cause |
|---|---|---|---|---|---|
| 1 | lab.md, Step 13 (wilson) | `wilson.py` | `100 of 100: ... rule of three upper bound on failure rate 0.040` | `... 0.030` | The text's arithmetic is wrong: 3 / 100 = 0.030. The code is right. |
| 2 | lab.md, Step 14 (paired) | `paired.py` | `cases needed, omega^2 = 1/9, delta 0.03: 969` | `970` | (1.96 + 0.8416)^2 x (1/9) / 0.03^2 = 969.008, and `math.ceil` gives 970. The text's 969 is not reproduced by its own formula. |
| 3 | solution.md, Part 3 (`test_stats.py`, line 15) | `test_stats.py` | Test passes and prints `stats tests passed` | `AssertionError` on `cases_needed(1 / 9, 0.03) == 969` | Same cause as row 2. Earlier asserts in the file pass. The `stats.py` module itself runs and imports cleanly. |

Notes on rows 2 and 3: the solution's own note "cases_needed(1/9, 0.10) = 88" is consistent with the formula. The 969 figure is the paper's example value as quoted in the text, and the formula with the given z-values does not reproduce it. Fix the text or the expected value. Not changed here, because lessons are not edited in this run.

### Other observations

- `pytest` on `test_cascade.py` and `test_lint.py` collects no tests (exit 5). These files are scripts with module-level asserts, so they pass when run with python. This is not a failure. `pytest` on `test_stats.py` fails at collection for the same reason as row 3.
- lesson Part 3 (`statsmodels`): not executed, because the package is not installed and installing is not allowed. Syntax check passed. The `wilson_interval(9, 9)` lower bound of about 0.70 in the text was not checked.
- lesson Part 7 and the lesson "Extra checks" block have no expected output in the text. I used a synthetic `models.json` (its `_note` key says so) and a driver line whose expected value (0.00105 = 3 x 0.00035) is my own arithmetic.
- debug Part 1 (named failure, row 8): run with the offline mock in `debug-part1-compare-broken-mock/mockpkg/anthropic.py`. It prints `effort for both runs: medium` and then raises the 400 `temperature` error that debug.md describes, so it counts as PASS under the rule for debug tasks. The mock encodes the debug.md claim. It does not confirm the live API behaviour, which was not called.
- Live samples (lesson Parts 4 and 5) were syntax-checked only.
- The lab's step 17 curl command and the lab's optional live check were not run.

Not verified: any live API behaviour, any real token count or cost, `statsmodels` output, and the fragment blocks as runnable code.
