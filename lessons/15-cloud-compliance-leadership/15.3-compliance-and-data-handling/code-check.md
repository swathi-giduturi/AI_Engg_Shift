# Code check: 15.3 Compliance and data handling

- **Date:** 2026-11-27
- **Python:** 3.12.13 (the prepared venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
- **Files read:** `lab.md`, `debug.md`, `solution.md`, `lesson.md`. `exercise.md` has no Python blocks.
- **Work folder (all runs happened here, nothing in this lesson folder was edited):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_15-cloud-compliance-leadership_15.3-compliance-and-data-handling/` (subfolders `lab/`, `debug/`, `solution/`, `lesson/`)
- **Timeout:** each command ran under a 60 second `alarm`.
- **Packages:** `anthropic` is installed in the venv (version string 2.14.0), and `anthropic.Anthropic` exists. No package was skipped for lack of install. No install was attempted.
- **No API key was set and no API call was made.**

**LIVE samples were not executed.** The two LIVE samples were only compiled with `py_compile` and checked for the `anthropic` name they use. Their model names (`claude-opus-5-5`, `claude-haiku-5-5`), the `inference_geo` parameter and the printed output were not verified.

## Results

Counts: 19 Python samples found. 17 OFFLINE, of which 16 PASS and 1 SKIPPED. 2 LIVE, both SYNTAX OK. 0 FAIL.

| # | Source file and section | Run file(s) in work folder | Kind | Result | Notes |
|---|---|---|---|---|---|
| 1 | lab.md, Step 1 | `lab/mock_p3.py` | OFFLINE | PASS | Module, imported by steps 2 and 4 |
| 2 | lab.md, Step 1 | `lab/seed.py` | OFFLINE | PASS | Module, imported by `demo.py`; prints nothing, as the text says |
| 3 | lab.md, Step 2 | `lab/demo.py` | OFFLINE | PASS | Output matches the block exactly (counts 2/4/2/2/2, both user lines) |
| 4 | lab.md, Step 4 | `lab/deletion_test.py` | OFFLINE | PASS | Prints `RESULT: FAIL` with the expected store lists, as the text promises |
| 5 | lab.md, Step 5 | `lab/mock_p3.py` + erase_subject block appended; call changed in `deletion_test.py` | OFFLINE | PASS | Output matches: stores after erasure `[]`, 0 chunks, `RESULT: PASS` |
| 6 | lab.md, Step 6 | print block appended to `deletion_test.py` | OFFLINE | PASS | Three audit records (two `ask`, one `erase_document`), ids only |
| 7 | lab.md, Step 10 | `lab/policy_sim.py` + `lab/policy.json` | OFFLINE | PASS | Base output matches. Change 1 gives the two `bedrock-mantle` project lines `ALLOWED` and the `bedrock:` lines stay `DENIED`. Change 2 gives the `bedrock:` lines `ALLOWED` and the `bedrock-mantle` lines `DENIED` (as the text says). Variant files are `lab/policy_variant1.json` and `lab/policy_variant2.json` |
| 8 | lab.md, Step 13 | `lab/frameworks_check.py` | OFFLINE | SKIPPED | Runs with no error on an empty stub `review_fragment.md`. The expected found/MISSING lines depend on the learner's own file, so the output was not compared |
| 9 | lab.md, Step 9 (optional) | `lab/geo_check.py` | LIVE | SYNTAX OK | Not executed. `py_compile` passed. `anthropic.Anthropic` exists |
| 10 | debug.md, Script 1 | `debug/erase_demo.py` | OFFLINE | PASS | Broken output matches the symptom exactly (`after: ['d1#0']`) |
| 11 | solution.md, Part 2, Script 1 fix | `debug/fixed/erase_demo_fixed.py` | OFFLINE | PASS | `after: []`, as the text says |
| 12 | debug.md, Script 2 | `debug/signoff.py` | OFFLINE | PASS | Broken output matches (`READY FOR SIGN-OFF`) |
| 13 | solution.md, Part 2, Script 2 fix | `debug/fixed/signoff_fixed.py` | OFFLINE | PASS | `NOT READY: rows [3] are open or have no evidence`, as the text says for the list as written |
| 14 | debug.md, Script 3 | `debug/policy_check.py` + `debug/policy.json` (broken), then `debug/fixed/policy_fixed.json` (solution.md JSON, all three project and account actions) | OFFLINE | PASS | Broken output matches the symptom. Fixed output gives the first line unchanged, `ALLOWED` for `none`, and `DENIED` for the two project actions, as the text says |
| 15 | debug.md, Script 4 | `debug/frameworks_check.py` | OFFLINE | PASS | Broken output matches the symptom (all PASS, `verdict: READY`) |
| 16 | solution.md, Part 2, Script 4 fix | `debug/fixed/frameworks_fixed.py` | OFFLINE | PASS | Tier and role `OPEN (owner: Legal)`, versions `OPEN (owner: Engineering)`, audit `PASS`, `verdict: NOT READY`, as the text says |
| 17 | solution.md, 1.2 reference `review_lint.py` | `solution/review_lint.py` | OFFLINE | PASS | Runs. No argument prints `usage: python review_lint.py review.md` and exits 2. Its checks need a learner-written `review.md`, so the seeded-fault results (traced by hand in the text) were not run |
| 18 | solution.md, 1.4 `lint_frameworks` addition | `solution/review_lint_with_frameworks.py` (function inserted before `verdict`, call added in `lint`) | OFFLINE | PASS | Runs with no NameError on an empty stub: verdict REJECT with the expected C1/C2/C3 etc. lines. Seeded-fault results not run |
| 19 | lesson.md, Example 2 (optional live call) | `lesson/geo_check_lesson.py` | LIVE | SYNTAX OK | Not executed. `py_compile` passed. `anthropic.Anthropic` exists |

## Failures

None. No OFFLINE sample produced output different from what the text promises, except where noted in the table (row 8 cannot be compared because its expected output depends on the learner's own file).

## Notes

- Several samples are fragments (rows 1, 2, 5, 6, 11, 13, 16, 18). They were combined into the runnable files named in the table, with the edits the text describes. The combined files are the ones that ran.
- Row 14 used the lab and debug `policy.json` files, which have different shapes (a list in the lab, one object in the debug). They were kept in separate folders to avoid collisions.
- Two JSON blocks in `solution.md` (the second Bedrock statement, lines 529 to 544) were not run. They are data, not Python.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`, plus the Part D reference code in `solution.md` (section 1.6, see note 1). No block is named as a failure in this file (the earlier run recorded "Failures: None").
- **Python:** 3.12.13 (the prepared venv). No package was installed and no network or paid API was used.
- **Work folder (nothing in this lesson folder was edited, except this file):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/15.3/`
- **Timeout:** each run had a 60 second limit (subprocess timeout). No run timed out.

**Counts:** 12 Python samples found. 11 PASS (10 compared line by line with the expected output in the text, and 1 checked by its stated behaviour, see row 12). 1 NOT RUN (`presidio_anonymizer` is not installed in the venv, so only `py_compile` ran). 0 FAIL. 0 LIVE samples (no live call in this section).

| # | Source file and section | Run folder (under `deepen/15.3/`) | Kind | Result | Notes |
|---|---|---|---|---|---|
| 1 | lesson.md, Example 5 (presidio Anonymizer) | `L1_lesson_example5_presidio/` | OFFLINE, needs package | NOT RUN | `py_compile` OK. `presidio_anonymizer` not installed, not installed by me. No printed output was given in the text, so none was compared |
| 2 | lab.md, Step 14 (breach clock) | `S14_lab_breach_clock/` | OFFLINE | PASS | Output matches the four lines in the text |
| 3 | lab.md, Step 15 (subject access) | `S15_lab_sar_report/` | OFFLINE | PASS | Output matches. `mock_p3.py` and `seed.py` were copied from the earlier run's lab folder (built from Step 1), not re-extracted this time |
| 4 | lab.md, Step 16 (redaction recall) | `S16_lab_redact/` | OFFLINE | PASS | Output matches, overall 3/5 = 0.60 |
| 5 | lab.md, Step 17 (hashes and masks) | `S17_lab_operators/` | OFFLINE | PASS | Output matches. Hash values not printed, only booleans and length |
| 6 | lab.md, Step 18 (disabled key) | `S18_lab_cmek_sim/` | OFFLINE | PASS | Output matches |
| 7 | lab.md, Step 19 (AI Act ceilings) | `S19_lab_ai_act_calc/` | OFFLINE | PASS | Output matches all four ceilings |
| 8 | debug.md, Script 5 (broken `breach_deadline.py`) | `D5_debug_breach_deadline_broken/` | OFFLINE, broken on purpose | PASS | Output matches the symptom: `INC-1 due 2026-12-01 09:30:00 - ON TIME` |
| 9 | solution.md, Script 5 fix (`deadline` uses `aware_at`) | `D5_debug_breach_deadline_fixed/` | OFFLINE | PASS | Fix snippet inserted into the broken script. Output: `INC-1 due 2026-11-30 02:00:00 - LATE`, as the text says |
| 10 | debug.md, Script 6 (broken `erase_by_key.py`) | `D6_debug_erase_by_key_broken/` | OFFLINE, broken on purpose | PASS | Output matches the symptom (3 lines, count 1) |
| 11 | solution.md, Script 6 fix (`erase_member` deletes items) | `D6_debug_erase_by_key_fixed/` | OFFLINE | PASS | Fix snippet inserted into the broken script. Output matches the text (count 0, Ben's note still readable) |
| 12 | solution.md, 1.6 `lint_incidents` (note 1) | `S16b_solution_1_6_review_lint/` | OFFLINE | PASS (by stated check) | Added to the base `review_lint.py` with `problems += lint_incidents(text)` before `return problems`. The text gives no printed output. Reference section 12 from 1.5 returns `[]` (no C19 to C25 problems). Seeded copy with "time aware" removed returns `C22 the breach row's evidence does not mention 'time aware'` |

## Failures

None. No OFFLINE sample printed output different from the text, and no run failed.

## Notes

1. **Row 12 is included by judgement.** The 1.6 heading ("Part D reference code: extend `review_lint.py`") does not contain the exact tag. It is the code for the tagged section 1.5 and sits in the same Part D block, so it was run. The base `review_lint.py` came from the earlier run's `solution/` folder (solution section 1.2), not re-extracted.
2. **Not counted:** `debug.md` Scripts 1 to 4 (the H1 title mentions "deepening" but those scripts are not tagged, and Script 4 is tagged "(added 2026-11)" only). `lab.md` Step 20, `lesson.md` sections 3.10 to 3.20, the "Added steps" section and Example 6 contain no Python. Examples 1b to 4 in `lesson.md` are not tagged. `exercise.md` has no Python. `cheatsheet.md` section "6b. Deepening quick facts (added 2026-11-27)" has no tag match and no code fence.
3. **Fix scripts (rows 9 and 11)** are the solution snippets combined with the broken debug script, with the snippet replacing the faulty function. The combined files are the ones that ran.
4. **Nothing was installed and nothing was called live.** The only blocked sample is row 1, which needs `presidio-analyzer` and `presidio-anonymizer` (not installed; the text itself says the install line was not verified).
