# Code check: 1.3 JSON and JSON Schemas

- **Date:** 2026-11-27
- **Python:** 3.12.13 (virtual environment used for every run)
- **Packages:** jsonschema 4.26.0, pydantic 2.14.4, pytest 9.2.0
- **Files read:** lab.md, solution.md, exercise.md, debug.md, lesson.md
- **Run folder (scratch copies, nothing in this lesson folder was edited):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_01-foundations_1.3-json-and-json-schemas/`

**LIVE samples were not executed.** These five files contain no LIVE samples: every runnable Python block is OFFLINE (pure Python, jsonschema, pydantic, pytest). No API key was set, and no network call was made.

## Method

- Each Python block was copied out under the file name its text gives, then run with a 60-second limit.
- Real output was compared with what the text says should appear.
- Three things are not literal blocks in the text and are noted in the table: the exercise check kit needs a `run_request.py` that the learner writes, so the reference solution (solution.md A.1) was used as a control. The debug fixes in solution.md B.3 are snippets, so the three fixes were applied to a copy of `buggy_booking.py` with exact string replacements, and that copy was run.

## Results

| Source (file, section) | Sample | Mode | Result | Notes |
|---|---|---|---|---|
| lab.md, Step 1 | step1.py | OFFLINE | PASS | Output matches; "same as the original?" prints False |
| lab.md, Step 1 "Then try this" | `print(text["city"])` | - | SKIPPED | One-line fragment, not a script |
| lab.md, Step 2 | step2.py | OFFLINE | PASS | msg "Expecting value", lineno 1, colno 27, pos 26, ValueError True |
| lab.md, Step 3 | step3.py | OFFLINE | PASS | Parses `{'city': 42, 'dayz': 'three'}` without complaint |
| lab.md, Step 4 | weather_schema.py | OFFLINE | PASS | Module, no output; imported by all later steps |
| lab.md, Step 4 | step4.py | OFFLINE | PASS | Prints `[]`, one "not JSON" line, then three errors ([required], [enum], [additionalProperties]); writes weather_schema.json ending `"additionalProperties": false` |
| lab.md, Step 5 | step5.py | OFFLINE | PASS | Ten cases, one error each, keywords match the table |
| lab.md, Step 5 Part B | step5b.py | OFFLINE | PASS | `{}` gives three `required` errors; `{"suite": 42}` gives one `type` error only |
| lab.md, Step 6 | step6.py | OFFLINE | PASS | is_valid False; validate raises ValidationError with one message; three iter_errors lines (enum path ['units'], required and additionalProperties path []); errors found: 3; best_match picks `'city' is a required property`; None on good data |
| lab.md, Step 7 | step7.py | OFFLINE | PASS | False, True, False, True as expected |
| lab.md, Step 8 | step8.py | OFFLINE | PASS | True, False, True as expected |
| lab.md, Step 9 | step9.py | OFFLINE | PASS | 1 True, 1.0 True, 3.5 False, "3" False. Fifth line: `true bool False` (answer to the lab's open question: installed version rejects `true` as integer) |
| lab.md, Step 10 | step10.py | OFFLINE | PASS | Unanchored pattern accepts the sentence; anchored rejects it |
| lab.md, Step 11 | step11.py | OFFLINE | PASS | SchemaError, message `'city' is not of type 'array'` |
| lab.md, Step 12 | step12.py | OFFLINE | PASS | Both messages match; empty array True; duplicates False |
| lab.md, Step 13 | step13.py | OFFLINE | PASS | Second line `'not an email' True False`, so the format checker is live |
| lab.md, Step 14 Part A | step14.py (part A) | OFFLINE | PASS | `{"reading": NaN}`, then ValueError "Out of range float values are not JSON compliant: nan" |
| lab.md, Step 14 Part B | step14.py (part B, appended) | OFFLINE | PASS | Prints `{'items': {'type': 'integer'}, 'type': 'array'}`. Partial: the `Order` model paste from topic 1.2 was not run, because that code is not in this folder |
| lesson.md, Sample 1 | lesson_sample1.py | OFFLINE | PASS | Call 1 `[]`; call 2 one "not JSON" line; call 3 three errors. Name chosen by this check, the text gives none |
| lesson.md, Sample 2 | lesson_sample2.py | OFFLINE | PASS | Output matches the `#>` line in the text |
| debug.md, The code | buggy_booking.py (broken, as given) | OFFLINE | PASS | Module imports cleanly; exercised through repro.py |
| debug.md, Reproduce, scenario 0 | repro.py 0 (as given) | OFFLINE | PASS | `BOOKED:` for birch, 4 attendees, `bookings stored: 1`, exit 0 |
| debug.md, Reproduce, scenario 1 | repro.py 1 (as given) | OFFLINE | PASS | Symptom confirmed: traceback ending `json.decoder.JSONDecodeError: Unterminated string starting at: line 1 column 27 (char 26)`, exit 1 |
| debug.md, Reproduce, scenario 2 | repro.py 2 (as given) | OFFLINE | PASS | Symptom confirmed: `BOOKED:` with `"attendees": 2` for a request that asked for 8, exit 0 |
| debug.md, Reproduce, scenario 3 | repro.py 3 (as given) | OFFLINE | PASS | Symptom confirmed: `BOOKED:` with the sentence as the date, exit 0 |
| debug.md, fixed version, scenario 0 | fixed/buggy_booking.py + repro.py 0 | OFFLINE | PASS | Unchanged: `BOOKED:` birch, `bookings stored: 1` |
| debug.md, fixed version, scenario 1 | fixed copy, repro.py 1 | OFFLINE | PASS | `REJECTED: not JSON: Unterminated string starting at (line 1, column 27)`, no traceback, `bookings stored: 0`, exit 0 |
| debug.md, fixed version, scenario 2 | fixed copy, repro.py 2 | OFFLINE | PASS | `REJECTED: $ [additionalProperties] ... ('attendes' was unexpected)`, `bookings stored: 0` |
| debug.md, fixed version, scenario 3 | fixed copy, repro.py 3 | OFFLINE | PASS | `REJECTED: $.date [pattern] ...`, `bookings stored: 0` |
| exercise.md, Check 2 | check_request.py | OFFLINE | PASS | Run against the reference run_request.py (control, see Notes): 38 of 38 checks passed, every line PASS |
| solution.md, A.1 | run_request.py (reference) | OFFLINE | PASS | Module imports; check_schema runs at import. Its R5 comment still holds the placeholder `<accepted / rejected>` (comment only, runs fine) |
| solution.md, A.2 | test_run_request.py (shortened, as labelled) | OFFLINE | PASS | `10 passed` under pytest |
| exercise.md, Check 3 | import of a copy with `required` set to `"suite"` (command, not a block) | OFFLINE | PASS | Import fails with `SchemaError: 'suite' is not of type 'array'`, as the text expects |
| exercise.md, Goal | `def schedule_test_run(...): ...` | - | SKIPPED | Signature stub, not runnable |
| exercise.md, R3 | three result-shape dicts (blocks at exercise.md lines 70, 76, 83) | - | SKIPPED | Illustrations with `<...>` placeholders, not runnable |
| solution.md, B.3 | three fix snippets | - | SKIPPED | Fragments. Their effect was checked by applying them to a full copy (see debug fixed version rows) |

Totals: 24 runnable Python blocks ran, all OFFLINE, 0 LIVE. 8 Python fragments skipped (1 in lab.md, 4 in exercise.md, 3 in solution.md). Plus the debug fixed version (4 scenarios) and the exercise Check 3 command.

## Failures

None. Zero samples failed and zero samples had syntax or import errors.

## Notes (not failures)

- **Reference used as control for the check kit.** The exercise check kit imports the learner's `run_request.py`, which does not exist in this folder. The reference solution (solution.md A.1) was used. This shows the kit and the reference agree, not that a learner's file would pass.
- **Debug fixed version is derived.** solution.md gives the three fixes as snippets only. They were applied with exact, asserted string replacements to a copy of `buggy_booking.py`. The output of that copy matches the table in solution.md B.4.
- **Open lab points now answered on this install:** `true` is rejected as an integer (step 9), and `best_match` picks the `required` error for the step 6 input.
- **Unfilled placeholder in the reference solution.** solution.md A.1 has a comment `<accepted / rejected>` in the R5 note. It is a placeholder, not code, and it does not affect the run.
- **Partial run of lab step 14 Part B.** The `Order` model from topic 1.2 is not in this folder, so the paste step was not run. Only the TypeAdapter line was run.
- **Not in scope.** cheatsheet.md, interview.md, quiz.md, resources.md, rubric.md and review.md were not read for code blocks, because the task named five files.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. The failure blocks named in this file are none ("Failures: None" in the earlier run above), so no extra failure blocks were added.
- **Python:** 3.12.13 venv, jsonschema 4.26.0, pydantic 2.14.4, pytest 9.2.0. fastjsonschema is not installed and was not installed.
- **Mode:** every run is OFFLINE. No LIVE block exists in these files. No API key, no network call, no Docker, no port bound.
- **Method:** each block was copied into its own folder under `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.3/run/` and run with the venv Python under a 60 second limit. Helper files the text names were copied in: `weather_schema.py` from lab Step 4 (for b11 and b12), and the reference `batch_checker.py` from solution A2.1 (for b17 and b19). b17 and b19 therefore test the reference, not a learner's file.

### Counts

| Item | Count |
|---|---|
| Blocks found in scope | 20 |
| Ran | 17 |
| Ran, output matched the stated expectation | 13 |
| Ran cleanly, no exact output stated in the text (b04, b18 module, b19 pytest) | 3 |
| Ran, output did NOT match | 1 |
| Not run, py_compile only (needs fastjsonschema, not installed) | 1 |
| Skipped (not Python, or a one-line fragment) | 2 |
| Extra check outside the heading scope (debug.md repro, scenario 4) | 1 run, matched |

### Failures

| File | Block | Line | Expected in the text | Actual | Notes |
|---|---|---|---|---|---|
| lab.md | b10, Step 20 `json` options | 897 (expected output at 960) | line 1 of the output: `{"when": "2026-12-01T09:30:00", "name": "café"}` | `{"when": "2026-12-01T09:30:00", "name": "café"}` | The call is `json.dumps(record, default=encode_extra)` with the default `ensure_ascii=True`, so `é` is escaped. The text's own note at lab.md line 981 says `ensure_ascii=True` escapes `é`. The expected line is wrong. The second call with `ensure_ascii=False` does print `café`, which matches. |

### Not run

- b15, Step 25 `fastjsonschema` (lab.md line 1215): `py_compile` passed (rc 0). The module was not run because `fastjsonschema` is not installed and was not installed, per the run rules.

### Skipped

- b16 (exercise.md line 345): a JSON-shaped description block, not Python.
- b20 (solution.md line 498): a one-line fragment `data.get("duration_minutes", 60),`, not a runnable script.

### Extra check (outside the literal heading scope)

- debug.md "Reproduce the symptoms" block has scenario 4, the symptom added 2026-11. Its heading does not carry the phrase, so it was not counted above. `repro.py 4` on the copy of `buggy_booking.py` printed `BOOKED: {... "duration_minutes": null}` and `bookings stored: 1`, which matches the table in debug.md. Result: PASS.

### Notes (not failures)

- cheatsheet.md heading "### 3b. Added 2026-11 (deepening): more keywords" does not contain the exact phrase, and that section has no Python block. No cheatsheet Python block was in scope.
- debug.md "Symptom 4" is a bold label with no Python block under it. The fixed `buggy_booking.py` is not in scope for the same reason.
- b17 and b19 test the reference `batch_checker.py` from solution A2.1, as a control for the kit. A learner's own file was not tested.
- b18 and b19 are Part B reference code and tests; b19 is shortened, as its label says. Its 8 passed is the pytest result, and the text gives no count.
- Scratch results: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.3/results.json`. No lesson file other than this one was edited.
