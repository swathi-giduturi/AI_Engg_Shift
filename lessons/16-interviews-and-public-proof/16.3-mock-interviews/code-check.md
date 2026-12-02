# Code check: 16.3 Mock interviews

- Date: 2026-11-27
- Python: 3.12.13 (virtual environment in the scratchpad coderun folder)
- Files checked: lab.md, solution.md, exercise.md, debug.md, lesson.md (fenced code blocks)
- Work folder (samples run here, nothing in this lesson folder was edited): `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_16-interviews-and-public-proof_16.3-mock-interviews/`
- No package installs, no API key, no network calls.
- LIVE samples were not executed. No LIVE Python blocks were found in these files; the only API-related item (lab.md Step 8, an interviewer prompt for Claude) is plain text, not Python, and was not run.

## Results

| # | Source file and section | Sample file | Type | Result | Notes |
|---|---|---|---|---|---|
| 1 | lab.md, Step 1 | grader.py | OFFLINE | PASS | Compiles. Output of try_grader.py matches the six expected lines (row 2). |
| 2 | lab.md, Step 1 | try_grader.py | OFFLINE | PASS | Output matches the lab's expected six lines exactly. |
| 3 | lab.md, Step 2 | passk.py | OFFLINE | PASS | Table matches: k=3 gives 0.9844 (pass@k) and 0.4219 (pass^k). |
| 4 | lab.md, Step 3 | check_tool.py | OFFLINE | PASS | Run on tools_list.json, copied from the lesson's section 5 JSON (the lab asks the learner to write it from memory first). Output matches. |
| 5 | lesson.md, section 5, Example 2 | lesson_example2.py | OFFLINE | PASS | Identical to lab grader.py (diff checked). Returns True and False as expected. |
| 6 | exercise.md, check script | check_round.py | OFFLINE | PASS | 13 of 13 checks PASS against solution.md's mock_round.py. |
| 7 | solution.md, Part 1 | mock_round.py | OFFLINE | PASS | Compiles. Full six-question round run with piped input (bank.json built from the exercise's id list). A raised after-check score was refused as specified. Ended with "Total: 30 FAIL", and six rows were written with the header. |
| 8 | debug.md, broken code | round_helper.py (broken) | OFFLINE | PASS | All three symptoms reproduced: all six questions printed at start; total 5 before and 7 after with no check; pass@k and pass^k values swapped (k=3 shows 0.4219 under pass@k and 0.9844 under pass^k). |
| 9 | solution.md, Part 2, the three fixes | fixed/round_helper.py | OFFLINE | FAIL | Built from solution.md's fixed start_round, apply_check and pass functions. The demo in `__main__` was left unchanged and raises ValueError in apply_check. See failure below. |

Summary: 9 samples run, 8 PASS, 1 FAIL, 0 SYNTAX OK, 0 SKIPPED, 0 LIVE run.

Variant (not counted above): fixed/round_helper_lowered_demo.py is row 9 with the demo's after-check scores lowered (decision 1, evidence 0). It runs clean. Totals print 5 and 5, and the table shows 0.9844 at k=3 for pass@k and 0.4219 for pass^k. The fixed functions are correct; the demo is the part that needs the update, as solution.md itself says.

## Failure

### Row 9: fixed round_helper, demo unchanged

Command (from the work folder):

```
/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python fixed/round_helper.py
```

Real error text (exit code 1):

```
Traceback (most recent call last):
  File ".../fixed/round_helper.py", line 63, in <module>
    final = apply_check(before, after)
            ^^^^^^^^^^^^^^^^^^^^^^^^^^
  File ".../fixed/round_helper.py", line 34, in apply_check
    raise ValueError(f"{c} went up ({before[c]} to {after[c]}); you may only lower")
ValueError: decision went up (1 to 2); you may only lower
```

Likely cause: the fix to apply_check is working as intended. The `__main__` demo still uses before and after values in which decision rises from 1 to 2, so the new check rejects it. solution.md warns about this ("update the demo so it uses lowered scores, or catch the error"). Fix: lower the demo's after-check scores, or wrap the call in try/except ValueError. The variant in the work folder does the first and runs clean.

## Other notes

- lab.md Step 3 expects a file tools_list.json. It was not in the lesson folder, so the JSON block from lesson.md section 5 was used as its content.
- Two interactive checks in the text (mock_round.py main, with a score refused and six rows written) were run with piped input, not by hand. Early runs failed because of mistakes in my piped input (not in the code); those runs are not counted. The reported run is the corrected one.
- Lab Step 4 (pass-mark arithmetic), Steps 5 to 7 and the exercise's "required final part" are manual or prose tasks with no code to run. They were not checked.
- No sample imports from anthropic, mcp, claude_agent_sdk or pydantic, so no import-name checks were needed.

## Deepening run (2026-11-27)

- Scope: every Python fenced block under a heading containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. Found by script: 13 Python blocks (lesson.md 1, lab.md 7, exercise.md 1, debug.md 1, solution.md 3, cheatsheet.md 0). Untagged and bash/json blocks under those headings were not run; the untagged ones are expected-output text.
- code-check.md itself has no fenced code blocks, so no block named as a failure was added.
- Python: the scratchpad venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`. No installs, no network, no port bound by any block.
- Work folders: one per block under `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/16.3/py/`, and the block index in `.../deepen/16.3/all_blocks.json`. Lesson files were not edited.
- Each run had a 60 second limit. No run hit it.

### Counts

| Item | Count |
|---|---|
| Python blocks found | 13 |
| Compiled with py_compile (OK) | 13 |
| Run | 12 |
| Passed | 11 |
| Failed | 1 |
| Not run (live API) | 1 |

### Failures

| # | Source file and section | Block | Result | Detail |
|---|---|---|---|---|
| 1 | exercise.md, Part 2, "How to check it works" (line 344) | check_ext.py | FAIL (expected-output mismatch) | The four checks print PASS (rrf_fuse, paired_ci, triage_error, swap_questions), but the last line prints "ALL PASS". The text says every line must start with PASS. This is a cosmetic mismatch, not a logic failure. Run with mock_ext.py (solution.md Part 3) and mock_round.py (solution.md Part 1, not a deepening block, copied only so the import works). |

### Not run

| Source | Block | Reason |
|---|---|---|
| lesson.md, Example 4 (line 368) | Python, multi-agent cost cap | Calls `query()` from claude_agent_sdk, which makes a live API call. Not run. py_compile OK, and the SDK imports. |

### Notes on the passing blocks

- lab.md Steps 9 to 15 (blocks at lines 199, 262, 331, 367, 419, 488, 544): output matches the expected output shown in lab.md after each block, line for line.
- debug.md Part B (line 108), the broken helper: the output matches the symptoms (spend cap 429 uses 5 attempts; total input tokens 12). A broken version failing as its text describes is counted as PASS.
- solution.md Part 4, Fault 4 and Fault 5 (lines 450 and 470): these are single functions with no output of their own. Run standalone with exit 0. Substituted into the debug helper (a derived copy in the scratchpad, not in the lesson), the output matches solution.md: spend cap attempts 1, overloaded then ok attempts 2, total input tokens 8012.
- Not run and not Python: the bash block in lesson.md Example 5, the protect-files.sh shell lines in lab.md Step 15, and the `npx @modelcontextprotocol/inspector` command in lab.md Step 16 (it downloads a package, so it was not run).
- The earlier row 9 failure in this file (fixed/round_helper.py, from solution.md Part 2) is not a deepening block and was not re-run in this pass.
