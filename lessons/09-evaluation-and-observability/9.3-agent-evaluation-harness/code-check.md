# Code check: 9.3 Agent evaluation harness

- **Date:** 2026-11-27
- **Python:** 3.12.13 (checker venv in the session scratchpad)
- **Packages present:** claude-agent-sdk 0.2.189, anthropic 2.14.0, pydantic 2.14.4, pytest 9.2.0, mcp
- **Package missing:** inspect-ai (needed by the Part 5 sample; not installed, not installed by this check)
- **Work folder (all runs happened here, the lesson folder was not edited):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_09-evaluation-and-observability_9.3-agent-evaluation-harness/`
- **ANTHROPIC_API_KEY:** not set. No API call was made.

**LIVE samples were not executed.** They call the Claude Agent SDK (a paid model API), so they were only syntax-checked (`py_compile`) and had their SDK names and option fields checked against the installed package.

## Sample results

| # | Source file and section | Mode | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 2, grader cases (run through `harness.grade`) | OFFLINE | PASS | Output `True, True, False, False, False`, as the lab predicts |
| 2 | lab.md, Step 6, `check_report.py` | OFFLINE | PASS | `Accuracy: 4/6 (67%)`, A 3/3, B 1/3, reliability 1/2, 1 unknown cost, subtypes `error_max_turns: 1`, `success: 5`. All match the lab |
| 3 | solution.md, Part A, `harness_ex.py` (reference answer) with exercise.md mock | OFFLINE | PASS | Default run: 20 lines, `leaks: []`, `never` 0/4 with all `success`, `hits-limit` 0/4 `error_max_turns`, `flaky-net` 2 `no_result`, subtype counts sum to 20, zero-pass warning fires. Budget 0.6 run: stopped early after 2 trials, with the report counting only those 2 |
| 4 | exercise.md, Setup, `mock_agent.py` | OFFLINE | PASS | Support module with no entry point. Compiles and runs under sample 3 |
| 5 | debug.md, the broken `debug_harness.py` | OFFLINE | PASS | Symptoms reproduced, see below |
| 6 | solution.md, Part B, fixed version (assembled, see below) | OFFLINE | PASS | `Accuracy: 6/15 (40%)`, reliability 2/5, `Cost: $0.24 total over 9 trials (6 unknown)`, matching the expected output in solution.md |
| 7 | lab.md, Step 1, `probe.py` | LIVE | SYNTAX OK | Not executed (calls the model) |
| 8 | lab.md, Steps 2 to 5, `harness.py` (sections 02 + 04 + 05 + 07 concatenated) | LIVE | SYNTAX OK | Not executed. SDK names and options verified. `grade` and `report` were exercised offline through samples 1 and 2 |
| 9 | lesson.md, Part 1, task set and grader | LIVE | SYNTAX OK | Not executed. Imports `query`, `ClaudeAgentOptions`, `ResultMessage`, all present |
| 10 | lesson.md, Part 2, `run_agent` | LIVE | SYNTAX OK | Not executed. Options `model`, `allowed_tools`, `permission_mode`, `setting_sources`, `cwd`, `max_turns`, `max_budget_usd` all exist. Result fields `subtype`, `result`, `duration_ms`, `duration_api_ms`, `num_turns`, `total_cost_usd` all exist |
| 11 | lesson.md, Part 3, `run_trial` and `main` | LIVE | SYNTAX OK | Not executed |
| 12 | lesson.md, Part 4, `report` | LIVE | SYNTAX OK | Not executed. Its code matches the lab's `report`, which sample 2 exercised. The block ends with a bare `asyncio.run(main())`, which would start live calls if pasted as a file |
| 13 | lesson.md, Part 5, `simpleqa.py` (Inspect framework) | LIVE | SKIPPED | py_compile OK. Import check skipped because `inspect_ai` is not installed. Needs a paid model provider and a Hugging Face dataset download |

Fragments that are not standalone and were not counted as samples: lab.md Step 4 test block (`if __name__` temporary test), lab.md Step 9 two-line guard change, solution.md Part B fault snippets (their fixes are applied in sample 6), and the broken snippet in solution.md Fault 1.

**Totals:** samples found 13. Ran offline 6, passed 6, failed 0. Syntax-only (LIVE) 6. Skipped 1 (sample 13, inspect-ai not installed).

## Failures

None. No sample failed.

## Notes on the offline runs

- **Debug task symptoms (sample 5), confirmed on the broken code:**
  1. Report shows 9 trials and 100% accuracy. `limit` and `crash` are absent.
  2. Moving `hard` to the top of `TASKS` makes its first trial fail (`hard 0 False`, then two passes). Shared folder state is confirmed.
  3. Cost line prints `$0.12 total over 9 trials (0 unknown)`, although 3 `nocost` trials have unknown cost.
- **Fixed version (sample 6):** the file `debug_fixed.py` in the work folder is my assembly of the three fixes given in solution.md (fresh folder per trial, failed trials recorded, unknown costs excluded from the total). The text gives fragments, not a whole file, so this assembly is my interpretation of them. Its output matches the expected numbers in solution.md.
- **Budget stop (sample 3):** the lesson says the 0.6 run stops "after a few trials". The run stopped after 2 trials, both with unknown cost (0.50 each under the guard). This matches the stated arithmetic, but it is fewer trials than "a few".
- **Mock seed:** the mock uses a fixed seed, so per-task counts are reproducible for this file order. solution.md says exact numbers vary, and that is consistent.

No file in the lesson folder was modified. This file is the only file written there.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings containing "(added 2026-11, deepening)". Found in lesson.md (4 blocks, Parts 6 to 9), lab.md (10 blocks, Steps 11 to 20, including the "Steps 11 to 21" group), and solution.md (5 blocks: Fault 4 and Parts C and D). exercise.md, debug.md and the lesson's Part 10 have no Python blocks in scope. Part 10 and lab Step 21 are paid Inspect runs and were not run.
- **Counts:** in-scope blocks 19. py_compile: 19 of 19 OK. Execution runs: 22 (one per block, plus 4 runs of harness_b.py: N=1, N=4, interrupted, resume). Exit 0: 20 of 22. Blocks PASS: 17. FAIL: 1. Not standalone by design: 1.
- **Offline rules held:** no live or paid API calls, no Docker or cloud CLI, no packages installed, no port bound. ANTHROPIC_API_KEY was removed from the child environment. Every run had a 60 second limit and none timed out.
- **Support modules (copied verbatim from the lesson, not deepening blocks, run only as imports):** `mock_agent.py` from exercise.md line 20, `harness_ex.py` from solution.md line 15. `deep_lib.py` (lab.md line 403) was copied into each lab step folder.
- **Work folder (all runs happened here):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/9.3/2026-11-27-run/`. One folder per block, named `lab_bNN`, `lesson_bNN`, `solution_bNN`.
- **Expected output:** lab Steps 12 to 20 and the Part C run match the text line for line. Timings marked "about" were not compared.

### Failures

| File | Line | Block | Run as written | Result | Cause |
|---|---|---|---|---|---|
| solution.md | 461 | Part "The lying agent and state grading" (Part C section, reference code) | `python lying_demo.py` | FAIL, exit 1: `NameError: name 'asyncio' is not defined` | The block imports only `from mock_agent import FakeResult`. It is missing `import asyncio`, `import tempfile` and `from pathlib import Path`. |

Supplementary check (not the block as written): with those three imports added in a copy (`/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/9.3/2026-11-27-run/supp_b04_with_imports/`), the output is `message only: 4 / 4` and `state first:  2 / 4`, which matches the text.

### Notes (not counted as failures)

- **solution.md line 260 (Fault 4 snippet):** `NameError: name 'final'`. This is a snippet that the text says to place inside `run_trial`, so it is not meant to run alone. Counted as not standalone.
- **lesson.md lines 545, 591, 637, 673 and solution.md line 249:** these define functions only, so they exit 0 with no output. Their logic was not exercised here. They depend on Parts 1 to 5 (which call the live SDK) or on names they do not import. The same logic runs offline through `deep_lib.py` in lab Steps 12 to 19.
- **solution.md Part C, "about four times faster":** one run measured whole-process wall time of 0.77 s for N=1 and 0.35 s for N=4, including Python start-up. This does not confirm the claim, and the run is too short to measure it well. Not counted as a failure.
- **lab.md Step 11 check (bash, not a Python block):** `python -c "import deep_lib as l; print(len(l.TASKS) * l.TRIALS)"` printed `12`, as the text says.
- **Heading match:** the cheatsheet.md heading "### Added 2026-11 (deepening)" does not contain the exact string "(added 2026-11, deepening)", so its one Python block is outside the strict scope. It was run separately and fails: `SyntaxError: 'async with' outside async function` (`async with` at module level). It also uses `asyncio`, `run_agent` and `jobs`, which are not defined in the block.
- **Named failures in this file:** the earlier "Failures: None" list named no blocks, so no extra blocks were added from it.

### Per-block results

| Block | Run | Result |
|---|---|---|
| lab.md line 403 (Step 11, `deep_lib.py`) | import only | PASS, exit 0 |
| lab.md line 640 (Step 12) | N=1 and N=4 | PASS. Output matches: 12 trials, 13 agent calls, peak 1 and 4, labels same |
| lab.md line 689 (Step 13) | run | PASS. Both blocks match: 6/12 with retry, 5/11 without |
| lab.md line 729 (Step 14) | run | PASS. `run aborted: 429 SPEND_CAP`, `agent calls made: 1` |
| lab.md line 764 (Step 15) | run | PASS. `N=1: ran 3 of 12`, `N=4: ran 4 of 12` |
| lab.md line 786 (Step 16) | run | PASS. Both graders match (state-first 6/12, message-only 7/12) |
| lab.md line 822 (Step 17) | run | PASS. First run 4 finished pairs, second run 8 trials, 13 lines and 12 pairs |
| lab.md line 863 (Step 18) | run | PASS. Naive dump error, hash length 64, metadata keys match |
| lab.md line 898 (Step 19) | run | PASS. Both comparisons match, including "Inconclusive" for A vs C |
| lab.md line 974 (Step 20) | run | PASS. All 7 values match |
| lesson.md line 545 (Part 6) | run | PASS (define only). Logic not exercised here |
| lesson.md line 591 (Part 7) | run | PASS (define only). Logic not exercised here |
| lesson.md line 637 (Part 8) | run | PASS (define only). Logic not exercised here |
| lesson.md line 673 (Part 9) | run | PASS (define only). Logic not exercised here |
| solution.md line 249 (Fault 4, `check_state`) | run | PASS (define only) |
| solution.md line 260 (Fault 4, snippet) | run | NOT STANDALONE (NameError `final`, by design) |
| solution.md line 301 (Part C, `harness_b.py`) | N=1, N=4, `--stop-after 18`, `--resume` | PASS. 20 of 20 trials, leaks `[]`. `never` 0/4 with warning, `hits-limit` all `limit`. Interrupted run: 18 trials, 1 infra error. Resume: 3 trials, 21 lines, 20 distinct pairs |
| solution.md line 461 (Part D lying agent) | run | FAIL (see Failures) |
| solution.md line 511 (Part D `compare_ex.py`) | run | PASS. Mean +0.08, SE 0.08, Inconclusive. Matches a hand check. The text gives no printed output |

### Totals

- Scope blocks: 19. Passed: 17. Failed: 1. Not standalone: 1. Outside strict scope (run separately): 1 (cheatsheet, SyntaxError).
- Live or paid calls made: 0. Docker or cloud CLI: 0. Packages installed: 0.
- Lesson files edited: none. Only this file was written in the lesson folder.
