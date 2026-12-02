# Code check: 1.8 Tokens and context windows

**Date:** 2026-11-27
**Python:** 3.12.13 (project venv in the scratch area)
**anthropic SDK:** 2.14.0 (installed in that venv; the lab asks you to note your own version)
**Work folder (scratch copies, nothing in this lesson folder was edited):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_01-foundations_1.8-tokens-and-context-windows/`

**LIVE samples were not executed.** Every sample that calls the Claude API, or needs a key, was only checked with `py_compile` and by confirming that the names it imports exist in the installed SDK. No API key is set, and none was used. No real message or count call was made.

## Summary

| Measure | Count |
|---|---|
| Samples found | 26 |
| OFFLINE, run | 13 |
| OFFLINE, PASS | 13 |
| OFFLINE, FAIL | 0 |
| LIVE, syntax and import-name check only | 13 |
| SKIPPED | 0 |

## Sample results

| # | Source file and section | Kind | Staged file | Result | Notes |
|---|---|---|---|---|---|
| 1 | exercise.md, Check kit part 1 (`fake_client.py`) | OFFLINE | `fake_client.py` | PASS | Imported and exercised by row 2. Identical to the source block. |
| 2 | exercise.md, Check kit part 2 (`check_offline.py`) | OFFLINE | `check_offline.py` | PASS | Run with `python check_offline.py`. All 29 checks print PASS, exit 0. Identical to the source block. |
| 3 | solution.md A.1 (reference `context_budget.py`, offline functions) | OFFLINE | `context_budget.py` | PASS | Exercised through row 2. `main()` is LIVE and was not run (see row 19). |
| 4 | debug.md, "The code" (`buggy_chat.py`) | OFFLINE | `buggy_chat.py` | PASS | Imports cleanly and runs through `repro.py`. Identical to the source block. |
| 5 | debug.md, repro scenario 1 (`repro.py 1`) | OFFLINE | `repro.py` | PASS | Output matches the documented symptom: turns 1 to 7 logged (`counted=75` on every line, `used` climbing to 975), then `FakeAPIError: Simulated 400 ... prompt is too long`. Exit code 1, as the traceback implies. |
| 6 | debug.md, repro scenario 2 | OFFLINE | `repro.py` | PASS | `turn 1: counted=900 used=900 out=100 answer complete`, `requests made: 1`. Matches. |
| 7 | debug.md, repro scenario 3 | OFFLINE | `repro.py` | PASS | `turn 1: counted=300 used=300 out=60 answer complete`, `requests made: 1`. Matches. |
| 8 | debug.md, repro scenario 4 (buggy code) | OFFLINE | `repro.py` | PASS | Runs. The text gives no expected output for the buggy code ("for after your fixes"). Recorded: `counted=700 used=900 out=100 answer complete`. |
| 9 | solution.md B.3 (fixed `fits` and `run_chat`) | OFFLINE | `fixed_buggy_chat.py`, `repro_fixed.py` | PASS | The B.3 fragment has no imports or `WINDOWS`. These were added from `buggy_chat.py`, and every line of the fragment is present in the module. Scenario 1: turns 1 to 5 with `counted` equal to `used` (75, 225, 375, 525, 675), turn 6 `NOT SENT`, `requests made: 5`, no traceback. Matches. |
| 10 | Same, scenario 2 | OFFLINE | `repro_fixed.py` | PASS | `turn 1: counted=900 NOT SENT, it would not fit`, `requests made: 0`. Matches. |
| 11 | Same, scenario 3 | OFFLINE | `repro_fixed.py` | PASS | `turn 1: counted=300 used=300 out=60 answer CUT OFF (max_tokens)`, `requests made: 1`. Matches. |
| 12 | Same, scenario 4 | OFFLINE | `repro_fixed.py` | PASS | `turn 1: counted=700 used=900 out=100 answer CUT OFF (model_context_window_exceeded)`, `requests made: 1`. Matches. |
| 13 | lab.md, Step 0 (`common.py`), missing-key path only | OFFLINE | `common.py` | PASS | `import common` then `get_client()` with no key: prints `ANTHROPIC_API_KEY is not set. Set it and run again.` and exits 1, before any client is built. The success path needs a key and was not run. See the note on indentation below. |
| 14 | lesson.md, Example 1 (count tokens) | LIVE | `lesson_example1.py` | SYNTAX OK | Not executed. Calls `count_tokens`, which needs the API. |
| 15 | lesson.md, Example 2 (will it fit) | LIVE | `lesson_example2.py` | SYNTAX OK | Not executed. |
| 16 | lesson.md, Example 3 (oversized prompt, real send) | LIVE | `lesson_example3.py` | SYNTAX OK | Not executed. Would send a real request that the API rejects. |
| 17 | lab.md, Step 1 | LIVE | `count_one.py` | SYNTAX OK | Not executed. |
| 18 | lab.md, Step 2 | LIVE | `words_vs_tokens.py` | SYNTAX OK | Not executed. |
| 19 | lab.md, Step 3 | LIVE | `two_models.py` | SYNTAX OK | Not executed. |
| 20 | lab.md, Step 4 | LIVE | `what_counts.py` | SYNTAX OK | Not executed. |
| 21 | lab.md, Step 5 | LIVE | `growth.py` | SYNTAX OK | Not executed. |
| 22 | lab.md, Step 6 | LIVE | `fits.py` | SYNTAX OK | Not executed. The "make it fail on purpose" variant changes only the `WINDOW` line. |
| 23 | lab.md, Step 7 | LIVE | `send_one.py` | SYNTAX OK | Not executed. Sends a real, small request if run. |
| 24 | lab.md, Steps 8 and 9 (`overflow.py`) | LIVE | `overflow.py` | SYNTAX OK | Not executed. Step 9 is the same file with `SEND = True`, so it was not compiled separately. |
| 25 | lab.md, Step 10 (`edge.py`) | LIVE | `edge.py` | SYNTAX OK | Not executed. Would send a real request of about 199,000 input tokens if confirmed. |
| 26 | exercise.md, Check 6 (`python context_budget.py`, `main()`) | LIVE | `context_budget.py` | SYNTAX OK | Not executed. Calls the real API through `count_tokens`. |

Fragments that were not counted as separate samples: the lab's `WINDOW = {OLDER: 1_000, NEWER: 1_000}` one-liner (Step 6 variant), and the exercise's starter data block (every line of it is in `context_budget.py`).

## Import-name checks (LIVE samples)

Checked against the installed SDK without creating a client:

- `anthropic.Anthropic`: exists.
- `anthropic.APIStatusError`: exists, and is a subclass of `anthropic.APIError` (used in `overflow.py`).
- `anthropic.resources.messages.Messages` has `count_tokens` and `create`.
- `anthropic.types.Usage` has `input_tokens` and `output_tokens`.

No import errors were found.

## Failures

None. No sample failed.

## Notes

1. **Indentation in lab.md Step 0.** The `common.py` block sits inside a numbered list, so its source lines carry a 3-space indent. Copied exactly as it appears in the markdown, it gives `IndentationError: unexpected indent`. Removing the common indent (dedent) fixes it. This is a formatting artefact of the markdown, not a code bug, but a learner who copies the raw text will hit it.
2. **Expected traceback in debug.md scenario 1.** The documented output shows the traceback as `...`. The real traceback is longer and names `repro.py`, `buggy_chat.py` and `fake_client.py` with line numbers. The symptom is the same.
3. **Versions.** The lab says the first version with the `2026-10-21` API version is 2.0.0. The installed SDK is 2.14.0, so the lab's version note should be checked against the current release when the lab is run.
4. **Not verified by this check.** Everything that needs the Claude API is unverified here: the real token counts, the ratio between models, the 400 exception class for an oversized prompt, `stop_reason` values from real responses, and whether a rejected request is billed. These need a run with a key, which was out of scope.

## Deepening run (2026-11-27)

**Scope:** Python code blocks under headings containing `(added 2026-11, deepening)` in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`. `cheatsheet.md` has no such heading. `code-check.md` has no code block named as a failure. The lesson folder was not edited, apart from this section.
**Python:** 3.12.13 in the scratch venv. Nothing was installed. No API key was set, and no live API call was made.
**Staged copies:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.8/` (one folder per block, with `stdout.txt` and `stderr.txt` for each run).

| Measure | Count |
|---|---|
| Python blocks in scope | 23 |
| OFFLINE, run (blocks) | 14 |
| OFFLINE, PASS | 14 |
| OFFLINE, FAIL | 0 |
| Extra run: debug repro against the fixed code | 1 (counted in the 14 blocks' runs; PASS) |
| LIVE, py_compile only | 7 |
| NOT RUN, py_compile only (tiktoken missing, needs network) | 2 |
| py_compile OK, all not-run blocks | 9 of 9 |

Total runs executed: 15 (14 blocks plus one extra run). Each run had a 60 second limit, and none reached it. No run bound a port, so port 8000 was not used.

### Offline runs

| # | Source | Staged as | Result | Notes |
|---|---|---|---|---|
| R01 | lesson.md line 567 | see `deepen/1.8/R01_*` | PASS | output matches expected / lesson gives expected figures in prose, not a printed block |
| R02 | lesson.md line 587 | see `deepen/1.8/R02_*` | PASS | output matches expected / lesson gives 1,568 for 1920x1080 standard and 1,568 and 4,784 for 3840x2160 in prose; the other values follow from the same formula |
| R03 | lesson.md line 610 | see `deepen/1.8/R03_*` | PASS | output matches expected / definitions only; usage is commented out |
| R04 | lab.md line 490 | see `deepen/1.8/R04_*` | PASS | output matches expected |
| R05 | lab.md line 612 | see `deepen/1.8/R05_*` | PASS | output matches expected |
| R06 | lab.md line 650 | see `deepen/1.8/R06_*` | PASS | output matches expected |
| R07 | lab.md line 703 | see `deepen/1.8/R07_*` | PASS | output matches expected |
| R08 | lab.md line 789 | see `deepen/1.8/R08_*` | PASS | output matches expected |
| R09 | lab.md line 924 | see `deepen/1.8/R09_*` | PASS | output matches expected |
| R10 | exercise.md line 499 | see `deepen/1.8/R10_*` | PASS | output matches expected / exercise's checker imports context_tools.py, which the learner writes; the reference solution (solution.md Part C) is staged in its place |
| R11 | solution.md line 334 | see `deepen/1.8/R11_*` | PASS | output matches expected / reference context_tools module, no main |
| R12 | debug.md line 218 | see `deepen/1.8/R12_*` | PASS | output matches expected / buggy module, no main |
| R13 | debug.md line 254 | see `deepen/1.8/R13_*` | PASS | output matches expected / repro imports buggy_trim, staged from debug.md block at line 218 (the broken version) |
| R14 | solution.md line 497 | see `deepen/1.8/R14_*` | PASS | output matches expected / fixed module, no main |
| R15 | solution.md line 497 | see `deepen/1.8/R15_*` | PASS | output matches expected / extra run: the debug repro (debug.md line 254) against the fixed code (solution.md line 497), staged as buggy_trim.py |

### Not run (LIVE or needs a missing package)

| # | Source | Mode | py_compile | Reason |
|---|---|---|---|---|
| C01 | lesson.md 185 (tiktoken) | NOTRUN | OK | needs the tiktoken package, which is not installed in the venv, and fetches the o200k_base encoding file over the network on first use |
| C02 | lesson.md 533 | LIVE | OK | calls client.messages.count_tokens (live API, needs ANTHROPIC_API_KEY) |
| C03 | lesson.md 637 | LIVE | OK | calls client.beta.messages.create (live API, beta header) |
| C04 | lesson.md 708 | LIVE | OK | calls client.beta.messages.create (live API) |
| C05 | lesson.md 748 | LIVE | OK | calls client.messages.create (live API) |
| C06 | lab.md 560 | LIVE | OK | imports get_client from lab common.py (not staged) and calls count_tokens (live API) |
| C07 | lab.md 594 (tiktoken) | NOTRUN | OK | needs tiktoken (not installed) and tokenizer_probe (not staged); tiktoken needs network for the encoding |
| C08 | lab.md 851 | LIVE | OK | imports get_client from common.py and calls messages.create (live API) |
| C09 | lab.md 886 | LIVE | OK | imports get_client from common.py and calls count_tokens (live API) |

### Failures

| File | Where | Error | Likely cause |
|---|---|---|---|
| None | None | None | No offline block failed. |

### Notes

1. **Exercise checker (R10).** `exercise.md` line 499 imports `context_tools`, which the learner writes. The reference from `solution.md` Part C (line 334) was staged in its place. The check prints 41 lines, all `PASS`, which matches the expected 41 in the exercise. This tests the checker against the reference, not against a learner's file.
2. **Debug repro (R13, R15).** `debug.md` line 254 imports `buggy_trim`, staged from `debug.md` line 218. R13 matches the expected output at line 296. R15 runs the same repro against the fixed code from `solution.md` line 497, and matches the expected output at line 532. Nothing in the repro file was changed.
3. **Expected values in prose (R01, R02).** `lesson.md` gives the expected figures in prose, not as a printed block. R01 matches the stated 27,500 / $0.0550 and 8,500 / $0.0170. R02 matches the stated 1,568 and 4,784 values for 3840x2160 and the stated 1,568 for 1920x1080. The other values come from the same formula and match `lab.md` line 683.
4. **Not run, not failed (C01, C07).** `tiktoken` is not installed in the venv. Installing it was not allowed, and its first use would download the encoding from the network. Both blocks were checked with py_compile only.
5. **Live blocks (C02 to C06, C08, C09).** These call the Claude API or need `common.py` with a key. They were checked with py_compile only, and the live behaviour is unverified.

