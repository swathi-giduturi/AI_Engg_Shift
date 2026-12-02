# Code check: 1.2 Type hints and data models

**Date:** 2026-11-27
**Python:** 3.12.13 (venv at `scratchpad/coderun/.venv`)
**Packages:** pydantic 2.14.4, pytest 9.2.0
**Work folder (copies of the code, outside this folder):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_01-foundations_1.2-type-hints-data-models/`

**Scope:** `lesson.md`, `lab.md`, `solution.md`, `debug.md`, `exercise.md`. Every Python code block that forms a runnable script or module was written out with the file name the text gives, then run as the text says. Fragments shown only to illustrate a line were not run on their own; where a fragment is a step in a file that the text builds up (for example the `order_lab.py` edits), the cumulative file was built and run after each step.

**LIVE samples:** none. No block in these files imports `anthropic`, `mcp`, `claude_agent_sdk` or any other paid API, and no sample needs an API key, Docker or a cloud account. So no LIVE sample was executed and no LIVE sample needed a syntax-only check. Every sample below is OFFLINE.

**Note on intended errors:** several samples are documented to raise an error (lab steps 5, 6 and 12 and the `python -O` run of the debug task). Those rows are marked PASS when the real output matches what the text says to expect. The error is the demonstration, not a failure of the sample.

## Results

| # | Source file and section | Kind | Result | Notes |
|---|---|---|---|---|
| 1 | `lesson.md` lines 54-59, hint checks nothing | OFFLINE | PASS | Printed `hello`, no error. |
| 2 | `lesson.md` lines 126-137, lax vs strict | OFFLINE | PASS | Printed `x=123`. Strict call raised `int_type` as the text describes. |
| 3 | `lesson.md` lines 254-274, first model and coercion | OFFLINE | PASS | Output matches the text's `string_type` report for `name`. |
| 4 | `lesson.md` lines 292-319, five kinds of bad input | OFFLINE | PASS | Dict printed, then five reports with `missing`, `int_parsing`, `greater_than`, `literal_error`, `extra_forbidden`. |
| 5 | `lesson.md` lines 341-363, `is_even` field validator | OFFLINE | PASS | `Value error, 1 is not an even number [type=value_error, ...]`. Same as the text. |
| 6 | `lesson.md` lines 398-405, test function fragment | OFFLINE | SKIPPED | Fragment. It refers to `Order` from another file and is not a standalone script. The same rule is run in row 18 (`test_orders.py`). |
| 7 | `lab.md` step 1, `hints_demo.py` | OFFLINE | PASS | Printed `hello` and `abab`, no error. |
| 8 | `lab.md` steps 2-3, `user_demo.py` | OFFLINE | PASS | `123 <class 'int'>`, `Jane Doe`, then the `string_type` report. Both asserts passed. |
| 9 | `lab.md` step 4, `order_lab.py` | OFFLINE | PASS | Good dict with `'status': 'new'`, then five reports in the stated order. |
| 10 | `lab.md` step 5, `model_config` commented out plus `statsu` lines | OFFLINE | PASS | Four reports (count checked). `qty` report gone, last line `{... 'status': 'new'}`. |
| 11 | `lab.md` step 5 undo, `model_config` restored | OFFLINE | PASS | Expected failure: uncaught `ValidationError`, `extra_forbidden` for `statsu`. Exit 1, as the text says. |
| 12 | `lab.md` step 6, `note: str \| None` with no default | OFFLINE | PASS | Expected failure: `1 validation error for Order`, `note`, `type=missing`, at the `good = ...` line. Exit 1. |
| 13 | `lab.md` step 6 fix, `note: str \| None = None` | OFFLINE | PASS | Good dict now ends with `'note': None`. Five reports. |
| 14 | `lab.md` step 7, `3.0`, `'3'`, `3.5` | OFFLINE | PASS | `3.0 -> accepted as 3`, `'3' -> accepted as 3`, `3.5 -> rejected`, report type `int_from_float`. |
| 15 | `lab.md` step 7, strict mode per call | OFFLINE | PASS | Report `type=int_type`, `input_value='3'`, `input_type=str`. |
| 16 | `lab.md` step 8, many faults in one error | OFFLINE | PASS | Header `5 validation errors for Order`, with the five entries. |
| 17 | `lab.md` step 9, `item_not_blank` validator | OFFLINE | PASS | `Value error, item must not be blank [type=value_error, input_value='   ', input_type=str]`. Matches the text exactly. |
| 18 | `lab.md` step 10, missing `return value` | OFFLINE | PASS | First line `'item': None`. Final line `None`. No error raised, as the text says. |
| 19 | `lab.md` step 11, `orders.py` + `run_orders.py` | OFFLINE | PASS | Order printed as `id=7 item='pen' ...`, dict, JSON string. Second order rejected with 2 errors (`greater_than`, `extra_forbidden`), then `None`. No traceback. |
| 20 | `lab.md` step 12, wrong door (`model_validate` on a JSON string) | OFFLINE | PASS | Both inputs rejected, `type=model_type`, as the text predicts. Exit 0. Text gives no exact message to match. |
| 21 | `lab.md` step 13, `test_orders.py` | OFFLINE | PASS | `4 passed`. Run from the lab folder, which holds `orders.py`. |
| 22 | `lab.md` step 13 break check, `Field(gt=-1)` | OFFLINE | PASS | Expected failure: `test_zero_quantity_is_rejected`, `assert 'type=greater_than' in ''`. 1 failed, 3 passed, as the text says. Run in a scratch copy. |
| 23 | `debug.md` `buggy_reserve.py` + `repro.py` (symptoms 1-3) | OFFLINE | PASS | Symptom 1: `ok: True`, `quantity` 1, `left: 39`. Symptom 2: `type=missing` for `note`. Symptom 3: `ok: False` for `sku` under normal run. `python -O repro.py 3` gives `KeyError: 'CAT-99'` in `reserve`. All match the text. |
| 24 | `debug.md` fixed version (`solution.md` Part B fixes applied) | OFFLINE | PASS | `repro 1`: `type=extra_forbidden` for `quantitty`. `repro 2`: `ok: True`, `left: 38`. `repro 3` and `python -O repro.py 3`: same `unknown sku 'CAT-99'` report, no traceback. Demo inputs: 3 pens reserved (`left: 37`), quantity 0 rejected with `greater_than`. |
| 25 | `solution.md` A.1, reference `ticket_model.py` | OFFLINE | PASS | Imports cleanly. Used by rows 26 and 27. |
| 26 | `solution.md` A.2, reference `test_ticket_model.py` | OFFLINE | PASS | `11 passed`. Run from a folder that holds only the reference solution. |
| 27 | `exercise.md` `check_ticket.py` run against the reference `ticket_model.py` | OFFLINE | PASS | 21 of 21 lines `PASS`. The check kit was run against the reference solution, because no learner file exists here. |
| 28 | `solution.md` Part B fix fragments (`solution_03`-`06`) | OFFLINE | SKIPPED | Fragments. Applied by script to the buggy file in row 24, so they are run through row 24. |
| 29 | `lab.md` step 9 import line, step 10 `# return value`, step 11 and 12 inserts | OFFLINE | SKIPPED | Fragments. Applied to the cumulative `order_lab.py` in rows 16-18. |

**Totals:** 29 rows. OFFLINE and run: 26 (all PASS). SKIPPED (fragments, not standalone): 3 (rows 6, 28, 29). FAIL: 0. SYNTAX OK: 0. LIVE: 0 found, 0 executed.

## Failures

No sample failed to match what its text says to expect. There is nothing to repair in these samples.

The documented intentional errors, with the real first lines, for reference:

- Row 12 (`lab.md` step 6), command `python order_s6a.py` (note with no default):
  ```
  Traceback (most recent call last):
    ...
  pydantic_core._pydantic_core.ValidationError: 1 validation error for Order
  note
    Field required [type=missing, input_value={'id': '7', 'item': 'pen', 'quantity': 2}, input_type=dict]
  ```
- Row 11 (`lab.md` step 5 undo), command `python order_s5u.py`: uncaught `ValidationError: 1 validation error for Order` / `statsu` / `Extra inputs are not permitted [type=extra_forbidden, input_value='paid', input_type=str]`.
- Row 22 (`lab.md` step 13 break), command `python -m pytest -q test_orders.py` in the broken copy: `AssertionError: assert 'type=greater_than' in ''`.
- Row 23 (`debug.md`), command `python -O repro.py 3` on the buggy code: `KeyError: 'CAT-99'` at `STOCK[reservation.sku] -= reservation.quantity` in `reserve`.

## Notes about the environment

- `pytest` prints a `PytestDeprecationWarning` about `asyncio_default_fixture_loop_scope` from a `pytest_asyncio` plugin in the venv. It is noise from the environment and does not affect any result.
- The Pydantic error links point at `errors.pydantic.dev/2.14`. Those links were printed by the library and were not opened.
- The text's expected outputs matched in every run that was meant to pass. The only wording differences are harmless: `Assertion failed, unknown sku` (the buggy version, via `assert`) and the reports' `For further information visit` line, which the text says may appear.
- Nothing was installed, no network call was made and no API key was used or set. The source folder was not edited; only this `code-check.md` was written there.

## Deepening run (2026-11-27)

**Scope:** the Python code blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md` and `solution.md`, plus the Fault 1-3 symptom runs from `debug.md`, which `code-check.md` names as failures. `cheatsheet.md` has no Python block under a deepening heading. Lesson sections 3.8 to 3.17 and the "Inside the machinery", "Real-world use", "Comparison" and "More limits / mistakes" headings have no Python block.

**Work folder (copies, outside this folder):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.2/`
**Interpreter:** `scratchpad/coderun/.venv/bin/python` (Python 3.12, pydantic 2.14.4, pytest 9.2.0). Each run had a 60 second limit.
**Offline:** yes. No paid or live API, no Docker, no cloud CLI, no package install, no port bound.

### Counts

| Measure | Count |
|---|---|
| Python blocks under deepening headings | 23 (lesson 9, lab 8, exercise 1, debug 2, solution 3) |
| Blocks run | 23 |
| Blocks PASS (output matches the text, or the text states an intended error) | 23 |
| Blocks FAIL | 0 |
| Script invocations (deepening scope) | 26 (includes 1 one-off check for the typo patch) |
| Invocations that exited as the text expects | 26 |
| Non-deepening blocks named as failures in this file, run | 4 invocations (Fault 1-3 symptoms, buggy code) |
| Non-deepening blocks named as failures, not run | 3 blocks (lab steps 5, 6 and 13 break check) |
| Syntax-only checks | 0 |
| Not run: `mypy` checks (lab step 21, lesson 3.17 / Part 10 checker) | 2 checks. `mypy` is not in the venv. Installing it was not allowed. |
| LIVE samples | 0 |

### Per-block results

| # | Source and section | Work folder | Result | Notes |
|---|---|---|---|---|
| 1 | `lesson.md` 551, Part 4 nested errors | `L01_lesson_part4_nested_errors/part4.py` | PASS | Error count 1, `loc` `('items', 1, 'count')`, type `int_parsing`, input `'x'`. Matches the stated expected facts. |
| 2 | `lesson.md` 587, Part 5 union | `L02_lesson_part5_union/part5.py` | PASS | Valid call ok; `union_tag_invalid`; `missing` scoped to `search`. Matches. |
| 3 | `lesson.md` 630, Part 6 validators | `L03_lesson_part6_validators/part6.py` | PASS | `[2]`, then `blank_text` and `value_error`. Matches. |
| 4 | `lesson.md` 682, Part 6 wrap | `L04_lesson_part6_wrap/part6_wrap.py` | PASS | Prints `abcde`. Matches the lab's expected line. The text says the import and placement are a reconstruction; it ran cleanly. |
| 5 | `lesson.md` 709, Part 7 schema | `L05_lesson_part7_schema/part7.py` | PASS | Description `A support ticket.`, `anyOf` with null, dump shapes. Matches. |
| 6 | `lesson.md` 746, Part 8 computed, copy, secrets | `L06_lesson_part8_computed/part8.py` | PASS | Dump `{'width': 3, 'length': 2, 'area': 6}` matches the stated docs fact. |
| 7 | `lesson.md` 785, Part 9 `TypeAdapter` | `L07_lesson_part9_typeadapter/part9.py` | PASS | Ran cleanly. The text states no expected output for this block. |
| 8 | `lesson.md` 818, Part 10 stdlib types | `L08_lesson_part10_stdlib/part10_stdlib.py` | PASS | No error for the dataclass, TypedDict and NamedTuple, then `int_parsing` for the `BaseModel`. Matches. |
| 9 | `lesson.md` 850, Part 10 type-checker sample | `L09_lesson_part10_checker/part10_checker.py` | PASS (runtime) | Runs silently, exit 0. The `mypy` step is NOT RUN (see Notes). |
| 10 | `lab.md` 527, step 14 nested | `LAB14_deep_nested/deep_nested.py` | PASS | Every line matches the "You should see" block, including `items[1].count` and the `TypeError` line. Extra line: pydantic's "For further information" link, which the text allows. |
| 11 | `lab.md` 600, step 15 unions | `LAB15_deep_union/deep_union.py` | PASS | Matches. The `(4, [...])` line shows 4 faults; the text does not give the paths, so they are recorded here. |
| 12 | `lab.md` 676, step 16 enum and constraints | `LAB16_deep_fields/deep_fields.py` | PASS | Matches the stated lines. The second `strict enum:` line is one the text says it does not know. Recorded: `strict enum: [(('color',), 'is_instance_of')]`. Item-loop types match the unverified expectations (`greater_than_equal`, `less_than_equal`, `string_too_short`, `string_pattern_mismatch`, `greater_than` at `('nums', 0)`). |
| 13 | `lab.md` 762, step 17 validators | `LAB17_deep_validators/deep_validators.py` | PASS | Matches every line. |
| 14 | `lab.md` 876, step 18 schema and aliases | `LAB18_deep_schema/deep_schema.py` | PASS | Matches every line. |
| 15 | `lab.md` 966, step 19 bypass, frozen, secrets | `LAB19_deep_bypass/deep_bypass.py` | PASS | Matches every line, including `Instance is frozen` and `{'a': 1} {}`. Uses the fallback value; no environment variable was set. |
| 16 | `lab.md` 1042, step 20 `TypeAdapter` | `LAB20_deep_adapter/deep_adapter.py` | PASS | Matches the "You should see" block. The last line `('dc', 'x') int_parsing` is not in the text's list and is recorded. |
| 17 | `lab.md` 1131, step 21 static demo | `LAB21_static_demo/static_demo.py` | PASS (expected error, runtime) | Exit 1 with `ValidationError` at `PM(x='a')`. The text says this line raises at run time. The `mypy` steps are NOT RUN. |
| 18 | `exercise.md` 314, Part B check kit | `EX_partB_check_kit/check_calls.py` (with the reference `tool_calls.py`) | PASS | 23 of 23 lines start with `PASS`. The exercise pass mark is "23 lines". |
| 19 | `solution.md` 317 and 431, reference `tool_calls.py` and `test_tool_calls.py` | `EX_partB_check_kit/` | PASS | `11 passed`. |
| 20 | `debug.md` 153, Fault 4 amend (buggy) | `DBG_fault4_buggy/` (fixed faults 1-3 base plus `import json` and the amend function) | PASS | Scenario 1: `ok: True`, quantity -5, `left: 48`. Scenario 2: `ok: True`, warehouse `moon`, `left: 40`. Scenario 3: `ok: True`, quantity 5, `left: 38`. All match the table in the text. |
| 21 | `solution.md` 274, B.6 Fault 4 fix | `SOL_fault4_fixed/` | PASS | Scenario 1: `ok: False`, `greater_than` on quantity. Scenario 2: `ok: False`, `literal_error` on warehouse. Scenario 3: `ok: True`, quantity 5, `left: 38`. The text's typo check `{"quantitty": 5}` gives `extra_forbidden` on `quantitty`, as stated. |

### Named failures from this file, run again

| Block | Work folder | Result | Notes |
|---|---|---|---|
| Fault 1-3 symptoms, `buggy_reserve.py` and `repro.py` (`debug.md` lines 23 and 80) | `DBG_symptoms_1to3_buggy/` | PASS | Symptom 1: `ok: True`, quantity 1, `left: 39`. Symptom 2: `type=missing` on `note`. Symptom 3: `unknown sku 'CAT-99'` report. `python -O repro.py 3`: `KeyError: 'CAT-99'`. All match the table in `debug.md`. |
| Lab step 5 undo, step 6 `note` with no default, step 13 break check (`Field(gt=-1)`) | not rebuilt | NOT RUN | These need the cumulative `orders.py` and `order_lab.py` built step by step through the lab. That build is outside this deepening pass and was not redone here. Their results from the earlier run stand: lab step 5 undo and lab step 6 raised the expected `ValidationError`, and the step 13 break check gave 1 failed and 3 passed. |

### Failures

No real failures. Every run that the text says should pass did pass. Every intended error occurred as described.

| Block | Command | Expected by the text | Observed | Real failure? |
|---|---|---|---|---|
| Lab step 21, `static_demo.py` | `python static_demo.py` | `ValidationError` at the `PM(x='a')` line | `ValidationError: 1 validation error for PM`, `x`, `int_parsing`, exit 1 | No, this is the expected error. |

### Notes

- `mypy` is not installed in the venv. Lab step 21 (`mypy static_demo.py` with `init_typed` false and then true) and the `mypy` check for the lesson Part 10 sample were NOT RUN. The text gives no exact `mypy` wording, so there was nothing to compare.
- The text says some lab outputs are unverified (lab 15 fault counts and paths, lab 16 `strict enum` line, lab 16 type strings, lab 20 last line). Those lines were recorded as printed rather than compared.
- The pytest deprecation warning about `asyncio_default_fixture_loop_scope` comes from the venv's `pytest_asyncio` plugin. It does not affect results.
- Nothing was installed, no network call was made and no API key was used. Only this `code-check.md` file was edited in the lessons folder.
