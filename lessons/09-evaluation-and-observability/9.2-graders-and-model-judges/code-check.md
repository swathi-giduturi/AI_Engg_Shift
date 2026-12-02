# Code check: 9.2 Graders and model judges

- **Date:** 2026-11-27
- **Python:** 3.12.13 (the venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`)
- **Packages present:** anthropic 2.14.0, pydantic 2.14.4, pytest 9.2.0, claude_agent_sdk 0.2.189, mcp (present, no version string)
- **Packages missing:** `scikit-learn` (`sklearn`). Every sample that imports it is marked SKIPPED (OFFLINE) or has an import-unverified note (LIVE). Nothing was installed.
- **Work folder (all files written here, nothing in the lesson folder was edited):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_09-evaluation-and-observability_9.2-graders-and-model-judges/`
- **LIVE samples were not executed.** No API key is set in the environment, and no model call was made. LIVE samples were only checked for syntax and for the names they import.

## Results

| # | Source file and section | Sample (file as run) | Mode | Result | Notes |
|---|---|---|---|---|---|
| 1 | lab.md, Step 1 | `lab/refund.py` | OFFLINE | PASS | Printed 12 numbered lines, 0 to 11, as the text says. |
| 2 | lab.md, Step 2 | `lab/labels.py` (as written, empty `HUMAN = [ ]`) | OFFLINE | SKIPPED (learner-filled template) | As written, the check prints `0 set()`. The text expects `12` and `{pass, fail}` because the learner types the labels. For the later steps, the reference labels from lab.md Step 4 were put into `labels.py` (the as-written file is kept as `labels_placeholder_as_written.py`). With those labels the check prints `12 {'fail', 'pass'}`. |
| 3 | lab.md, Step 3 | `lab/graders.py` (code_grader) + `lab/run_code.py` | OFFLINE | PASS | Code labels: pass at items 0 and 5, fail elsewhere. Disagreements at items 1, 7 and 11. Two runs gave identical output. Run with the reference labels, not the learner's. |
| 4 | lab.md, Step 4, part 1 (`cohen_kappa_score` docs example) | `lab/step4_kappa_docs.py` | OFFLINE | SKIPPED | `ModuleNotFoundError: No module named 'sklearn'`. Expected output 0.6875 not checked by the tool. |
| 5 | lab.md, Step 4, part 4 (kappa added to `run_code.py`) | `lab/run_code_step4.py` | OFFLINE | SKIPPED | Same missing module. Hand check in pure Python, not a sample: raw 9/12 = 0.75, p_e = 80/144, kappa = 0.4375. This matches the text. |
| 6 | lab.md, Step 5 | `lab/graders.py` (parse_verdict added) + `lab/test_parse_step5.py` | OFFLINE | PASS | All 7 output lines match the text exactly. |
| 7 | lab.md, Step 6 | `lab/graders.py` (judge_grader added, imports anthropic) | LIVE | SYNTAX OK | Imports fine without a key (the client is created lazily). Not called. |
| 8 | lab.md, Step 6 | `lab/try_one.py` | LIVE | SYNTAX OK | Calls the API. Not run. |
| 9 | lab.md, Step 7 | `lab/run_judge.py` | LIVE | SYNTAX OK | Calls the API. Also imports sklearn, which is missing, so that import is unverified. Not run. |
| 10 | lab.md, Step 8 | `lab/run_twice.py` | LIVE | SYNTAX OK | Calls the API twice per item. Not run. |
| 11 | lab.md, Step 10 | `lab/step10_injection_oneliner.py` (the one-line `python -c` written to a file) | LIVE | SYNTAX OK | Calls the judge. Not run. |
| 12 | lab.md, Step 11 | `RUBRIC = "The reply should be good and helpful."` | n/a | not run | One-line replacement fragment, not a script. It is applied to `refund.py` in the lab, which is LIVE. |
| 13 | lab.md, Step 12 | `lab/run_judge_step12.py` (run_judge.py + the two added lines) | LIVE | SYNTAX OK | Calls the judge. Not run. |
| 14 | solution.md, 1.1 (reference `graders.py`) | `solution_ref/graders.py` | OFFLINE | PASS | Imports with no key. Used by sample 15. |
| 15 | exercise.md, Check 1 (`check_offline.py`) against sample 14 | `solution_ref/check_offline.py` | OFFLINE | PASS | 34 of 34 checks passed, every line starts with PASS. Run from the folder that holds `graders.py`. |
| 16 | solution.md, 1.2 (reference `measure.py`) | `solution_ref/measure.py` | LIVE | SYNTAX OK | Needs `items.json`, which the learner makes. `from graders import code_grade, judge_grade, real_ask, agreement` resolves. `anthropic.resources.messages.Messages.create` exists. Not run. |
| 17 | solution.md, 1.3 (`items.json` sample) | n/a | n/a | not run | JSON data (4 items), not Python. |
| 18 | solution.md, Faults 1 to 3 (fragments) | covered by sample 19 | OFFLINE | covered | The three fixes were applied together in sample 19. |
| 19 | debug.md, broken script | `debug/debug_graders.py` | OFFLINE | PASS | Symptoms reproduced: code grader 6/10 (60%), model judge 8/10 (80%), and every judge label is `pass`, including item 8 ("This does not pass"). |
| 20 | solution.md, Checking your fix (fixed version) | `debug/debug_graders_fixed.py` | OFFLINE | PASS | Output: `code grader: raw agreement 10/10, kappa 1.0000`; `model judge: raw agreement 8/10, kappa 0.2857`; DISAGREE lines for items 8 and 9; judge labels end with `unparseable`. Matches the text. |
| 21 | lesson.md, Part 1 (rubric, items, code grader) | `lesson/part1_code_grader.py` | OFFLINE | PASS | Runs clean. Code labels `pass, fail, fail, fail, fail`; raw agreement 4/5; the only disagreement is item 1. Matches the text. |
| 22 | lesson.md, Part 2 (model judge) | `lesson/lesson_parts2_3_live.py` (Parts 1 to 3 together, as the text says) | LIVE | SYNTAX OK | Calls `anthropic.Anthropic()` at import and the API inside `judge_grader`. Not run. |
| 23 | lesson.md, Part 3 (agreement report) | same file as sample 22 | LIVE | SYNTAX OK | Imports sklearn, which is missing, so that import is unverified. Not run. |

## Failures

None. No sample failed. No command returned an error except the sklearn imports, which are listed as SKIPPED above.

## Summary counts

- OFFLINE, PASS: 8 (samples 1, 3, 6, 14, 15, 19, 20, 21).
- OFFLINE, SKIPPED: 3 (sample 2 is a learner-filled template; samples 4 and 5 need the missing sklearn package).
- OFFLINE, covered by another sample: 1 (sample 18).
- LIVE, SYNTAX OK: 9 (samples 7, 8, 9, 10, 11, 13, 16, 22, 23). LIVE, executed: 0.
- Not run, not Python or not a runnable script: 2 (samples 12 and 17).

## Notes

- The offline `check_offline.py` (sample 15) depends on the reference `graders.py` from solution.md 1.1. The learner's own `graders.py` must pass it as well.
- To run samples 4 and 5 and the sklearn part of samples 9, 23 for real, install `scikit-learn` in the venv. This was not done, because the task forbids installing packages.
- Samples 2 and 3 used the reference labels from lab.md Step 4 in place of the labels the learner types. That was the only change made to any sample.

## Deepening run (2026-11-27)

- **Scope:** every ```python block under a heading that contains "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md`. A block counts as in scope when any heading above it contains the tag, so `## 3.1` and `## Fault 4` inside the tagged `# Part 3` and `# Part 4` count. `cheatsheet.md` has no tagged Python block. The `code-check.md` file has no block named as a failure (its Failures section says "None"), so nothing was added from there.
- **Blocks found:** 28 (lesson.md 6, lab.md 17, exercise.md 1, debug.md 1, solution.md 3).
- **Python:** the venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python` (3.12.13). `scikit-learn` is not in the venv and was not installed.
- **Run folders:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/9.2/` (one folder per block, `block.py` plus `run.out` and `run.err`). Shared support files are in `.../deepen/9.2/_support/`.
- **Support files:** blocks that import other lesson files got copies of the lesson's own code: `refund.py` (lab.md Step 1), `graders.py` (solution.md 1.1), `structured.py` (block 10, lab.md Step 14) and `judge2.py` (block 26, solution.md 3.1). Nothing was edited.
- **Offline guard:** every run used a copy of the environment with `ANTHROPIC_*` variables removed and `ANTHROPIC_BASE_URL` set to `http://127.0.0.1:9`, so a stray API call would fail locally. `ANTHROPIC_API_KEY` is not set on this machine. Each run had a 60 second limit. No run timed out.
- **py_compile:** all 28 blocks compile (28 of 28), including the ones not executed.

### Counts

| Outcome | Count | Blocks |
|---|---|---|
| Executed offline, PASS | 11 | 10, 11, 14, 17, 18, 20, 21, 22, 23, 24, 26 |
| Executed offline, FAIL | 0 | none |
| Not run: needs scikit-learn (not installed, not installed by this run) | 6 | 02, 07, 08, 16, 19, 25 |
| Not run: live API, Batch API or model download | 8 | 01, 03, 04, 05, 12, 13, 15, 27 |
| Not run: fragment that uses names defined elsewhere | 3 | 06, 09, 28 |
| **Total** | **28** | |

All 17 not-run blocks were checked with py_compile only.

### Results of executed blocks

| # | Source and section | Block (line) | Mode | Result | Notes |
|---|---|---|---|---|---|
| 10 | lesson.md, Part 4 / lab.md Step 14 (`structured.py`) | L487 in lesson, module | OFFLINE | PASS | Defines the module and creates no client at import. The text gives no printed output. Exit 0. |
| 11 | lab.md, Step 14 part 1 (`test_structured.py`) | L534 | OFFLINE | PASS | 10 of 10 lines match the expected block, character for character. |
| 14 | lab.md, Step 15 (`pairwise.py`, offline part) | L641 | OFFLINE | PASS | 3 of 3 lines match: `always_a` flip 1.00, `longer_wins` flip 0.00, `phrase_judge` `['x','tie']`. |
| 17 | lab.md, Step 17 (checklist) | L791 | OFFLINE | PASS | 5 of 5 lines match. |
| 18 | lab.md, Step 18 (similarity stand-in) | L832 | OFFLINE | PASS | 3 of 3 lines match. |
| 20 | lab.md, Step 19 part 2 (Fleiss) | L895 | OFFLINE | PASS | `fleiss 0.6250  randolph 0.6667` matches. |
| 21 | lab.md, Step 19 part 3 (bootstrap) | L916 | OFFLINE | PASS | Prints `0.5 1.0`, which the text calls roughly 0.5 and 1.0. |
| 22 | lab.md, Step 20 (canary) | L933 | OFFLINE | PASS | 6 of 6 lines match. |
| 23 | lab.md, Step 21 (batch mapping and cost) | L990 | OFFLINE | PASS | 12 of 12 lines match, including `sync $1.70` and `batch $0.85`. Uses the `graders.py` and `refund.py` support files. |
| 24 | exercise.md, Part 2, Check 4 (`check_offline_part2.py`) | L298 | OFFLINE | PASS | 41 of 41 checks print PASS. The text says every line should start with PASS. Uses `judge2.py` (block 26) as the module under test. |
| 26 | solution.md, Part 3, 3.1 (reference `judge2.py`) | L286 | OFFLINE | PASS | Module with no printed output. Exit 0. |

### Blocks not run

| # | Source and section | Block (line) | Reason | py_compile |
|---|---|---|---|---|
| 01 | lesson.md, Part 4 (`judge_structured`) | L487 | Live client and undefined `client`, `JUDGE_MODEL`, `RUBRIC`, `ALLOWED`. It is a fragment that calls the API. | ok |
| 02 | lesson.md, Part 5 (`judge_quality`) | L537 | Needs scikit-learn. | ok |
| 03 | lesson.md, Part 6 (`ask`, `pairwise`) | L568 | Live client and undefined `client`, `JUDGE_MODEL`. | ok |
| 04 | lesson.md, Part 7 (similarity grader) | L606 | Needs `sentence_transformers` and a model download. Not installed. | ok |
| 05 | lesson.md, Part 8 (Batch API) | L631 | Live Batch API calls and undefined names. | ok |
| 06 | lesson.md, Part 8 (fragment) | L678 | Two comment lines and two calls to undefined names. | ok |
| 07 | lab.md, Step 13 (`judge_stats.py`) | L425 | Needs scikit-learn. | ok |
| 08 | lab.md, Step 13 (test) | L446 | Needs scikit-learn and `judge_stats.py`. | ok |
| 09 | lab.md, Step 13 (fragment) | L476 | Fragment with undefined `HUMAN`, `code`, `judge`. | ok |
| 12 | lab.md, Step 14 part 2 (`structured_response`) | L592 | Live client. Also needs `judge_prompt` and `SCHEMA`, which come from the earlier block. | ok |
| 13 | lab.md, Step 14 part 2 (`run_structured.py`) | L614 | Live API, learner file `labels.py`, and scikit-learn through `judge_stats`. | ok |
| 15 | lab.md, Step 15 live part | L716 | Live client created at import and live call. | ok |
| 16 | lab.md, Step 16 (injection) | L737 | Needs `judge_stats`, which needs scikit-learn. | ok |
| 19 | lab.md, Step 19 part 1 (weighted kappa) | L872 | Needs scikit-learn. | ok |
| 25 | debug.md, Part B (broken version) | L129 | Needs scikit-learn. Its expected failing output is therefore not confirmed here. | ok |
| 27 | solution.md, Part 3, 3.2 (`measure2.py`) | L397 | Live calls, and reads `items.json` and `injection.json`, which the learner creates. | ok |
| 28 | solution.md, Part 4, Fault 4 (fragment) | L498 | Two-line fix fragment with undefined `human`, `judge`, `confusion_matrix`. | ok |

Live-call blocks were checked with py_compile only. No live call was made, and no key was read or used.

### Failures

| # | Source and section | Block (line) | Failure | Cause |
|---|---|---|---|---|
| none | | | No executed block failed. | |

### Notes

- The 6 blocks that need scikit-learn (02, 07, 08, 16, 19, 25) are the largest gap. To run them, install `scikit-learn` in the venv. This run did not install it, per the rules. Block 25 is the debug task's broken version, so its FAIL-as-described behavior is unconfirmed until it can run.
- The executed results reflect the reference code in the lesson. The learner's own files may differ.
