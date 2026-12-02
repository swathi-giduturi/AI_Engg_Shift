# Code check: 15.4 Enterprise architecture

- **Date:** 2026-11-27
- **Python:** 3.12.13 (the prepared scratch virtual environment; standard library only, no packages installed)
- **Files read:** lab.md, solution.md, exercise.md, debug.md, lesson.md
- **Work folder (outside this lesson folder):** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_15-cloud-compliance-leadership_15.4-enterprise-architecture/
- **LIVE samples were not executed.** This folder has no LIVE sample: no Python block calls the Claude API, MCP, the Claude Agent SDK, a cloud account or Docker. No API key was set and no network call was made.

## Which blocks count as Python

Only two fenced blocks are Python programs. The other fenced blocks are Markdown templates, Bash commands, a Mermaid diagram or plain text, and were not counted as code samples.

- lab.md, Part C, Step 6: `check_adr.py` (78 lines).
- solution.md, Part A, section A2: `reflint.py` (256 lines, reference prototype).

debug.md and exercise.md contain no Python block. lesson.md contains no Python block either; its three samples are Markdown.

## Results

| # | Source file and section | Type | Result | What was run |
|---|---|---|---|---|
| 1 | lab.md, Step 6, `check_adr.py` | OFFLINE | SYNTAX OK, then PASS | `py_compile` OK. Run in a folder built from lab Steps 1, 2, 4 and the Step 3 example row (QR-5). Output: `PASS ADR-001-single-agent-for-claims-faq.md` and `All checks passed.` |
| 2 | lab.md, Step 7, break test on `check_adr.py` | OFFLINE | PASS | Options 1 and 3 deleted from a copy of ADR-001. Output: `FAIL ADR-001-...` and `only 1 considered option(s); need at least 2`, which matches the lab text. |
| 3 | solution.md, A2, `reflint.py` | OFFLINE | SYNTAX OK, then PASS | `py_compile` OK. Run on the debug.md records (see row 5). Output has FAIL C2, C4 and C7 lines, plus WARN C6 lines. No traceback. |
| 4 | solution.md, A2, `reflint.py`, empty-file claim | OFFLINE | PASS | A 0-byte `ADR-009-empty.md` gave 16 FAIL lines (C1, C2, C3, C4, C7, C8 WARN) and no traceback. Exit code 1. |
| 5 | solution.md, A2, `reflint.py`, C9 claim | OFFLINE | PASS | `evidence.md` with a fake `api_key = ...` line gave `FAIL C9 evidence.md: text looks like a secret`. The fake value was not printed (checked by grep, 0 matches). |
| 6 | solution.md, A2, `reflint.py`, C6 lock claim | OFFLINE | PASS | `--lock` on a copy of the debug records wrote `adr.lock`. (a) Check with no edits: no C6 line. (b) One word changed in an Accepted ADR: `FAIL C6 ADR-002-iteration-cap.md: accepted record was edited`. (c) Only the Status line changed to `Superseded by ADR-007`: no C6 line (C5 appears because ADR-007 does not exist, as expected). |
| 7 | debug.md, the broken records, run through `check_adr.py` | OFFLINE | PASS (run as a check of the claim in debug.md) | ADR-002 PASS. ADR-004 FAIL: `only 1 considered option(s); need at least 2`. |
| 8 | debug.md, the broken records, run through `reflint.py` | OFFLINE | PASS (run as a check of the claim in debug.md) | FAIL C2 on ADR-004 (symptom 1). FAIL C4 on QR-2 `not testable` (symptom 3). Symptom 2 (edited ADR-002) gives no FAIL, because no lock file existed. |

## Failures

None. No sample failed.

## Notes: where the text and the run differ

- **Row 1, lab Step 6.** The lab expects two PASS lines (ADR-001 and ADR-002). ADR-002 is student work with no reference text, so it was not created and was not checked. The run shows the PASS for ADR-001 only. Without the Step 3 QR-5 row, the checker prints `FAIL ADR-001...: QR-5 is cited but not in qr.md`. This is correct behaviour and follows from the lab order, where Step 3 comes before Step 4.
- **Row 7, debug.md.** The debug text says "each file looks complete". The format checker does not agree for ADR-004, which has only one option. That matches symptom 1. Symptom 2 (ADR-002 edited after acceptance) is not visible to the format checker, which passes ADR-002. Only the lock check can catch it, and it needs a lock made before the edit. Symptom 3 (QR-2 not testable) is not checked by `check_adr.py`, which does not read qr.md. It is caught by `reflint.py` (C4).
- **solution.md corrected text.** The "fixed" versions in solution.md (ADR-004 replacement, ADR-007, the QR-2 row) are Markdown fragments, not full files. They were not run as code. The claim that Test 13 proves the empty-file behaviour was checked by running the same case (row 4). The full 13-case plant-a-fault table in exercise.md is student work and was not run.
- **No reference refarch folder** exists in this content, so a full clean run of `reflint.py` ("PASS all checks") was not possible.
- **Scope.** Only the five named files were read. Other files in the folder (cheatsheet.md, interview.md, quiz.md, resources.md, review.md, rubric.md) were not checked for code.

## Packages

No package was needed. Both samples use only the Python standard library. No sample was skipped.

## Deepening run (2026-11-27)

- **Scope:** Python fenced blocks under headings containing "(added 2026-11, deepening)" in lab.md (Part F, 7 blocks), debug.md (Part 2, 1 block), solution.md (A3 Part 3 reference answers, 2 blocks; Symptom 4, 2 blocks). Total **12 blocks**. lesson.md, exercise.md, cheatsheet.md, quiz.md and the other files have **no** Python fence in their deepening sections, so they add 0 blocks. (The solution.md A2 `reflint.py` and lab Step 6 `check_adr.py` blocks come from the earlier run above, not from the deepening sections, and are not counted here.)
- **Named failure blocks in this file:** none. The earlier run above recorded "Failures: None", so no block was added from that list.
- **Copies and run folder:** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/15.4/ (one folder per block, each with block.py, stdout.txt and stderr.txt).
- **Python:** 3.12.13 in the prepared scratch venv (`coderun/.venv`). Standard library only. No package was installed. Each run had a 60 second limit.
- **Offline:** no block calls a model, a cloud API, Docker or a cloud CLI, and no block binds a port (nothing needed port 8000 or any other port). No network call was made.
- **Compile check:** 12 of 12 blocks pass `py_compile`.

### Counts

| Measure | Count |
|---|---|
| Python blocks found | 12 |
| Compiled OK | 12 |
| Ran as-is, output matches expected (or silent when the text gives no output) | 10 |
| Failed as-is | 1 (solution_L866, a fragment; see table) |
| Ran, but no expected PASS can be checked | 1 (solution_L573) |
| Not run | 0 |

### Results by block

| Block (folder under 15.4/) | Source | Result | Detail |
|---|---|---|---|
| lab_L372 | lab.md Step 12, burn-rate and capacity arithmetic | PASS | Output matches the 17 expected lines exactly. |
| lab_L462 | lab.md Step 13, triage of API errors | PASS | Matches the 10 expected lines. |
| lab_L550 | lab.md Step 14, cutoff that closes again | PASS | Matches the 9 expected lines. The clock is fake, so the output is fixed. |
| lab_L634 | lab.md Step 15, async request-reply and back-pressure | PASS | Matches the 9 expected lines. |
| lab_L720 | lab.md Step 16, tenant id from code | PASS | Matches the 5 expected lines. |
| lab_L796 | lab.md Step 17, release record and retirement dates | PASS | Matches the 6 expected lines. The block fixes TODAY to 2026-11-27. |
| lab_L959 | lab.md Step 19, threat table | PASS (with set-up) | Needs threats.md and an adr/ folder. I wrote threats.md from the lab's Step 19 markdown table, and made adr/ with name-only placeholder files for ADR-003, ADR-004 and ADR-006 (the checker reads file names only). Output matches the 11 expected lines. The real ADR files are student work and were not used. |
| debug_L111 | debug.md Part 2, retry wrapper | PASS | Matches the 7 expected lines (six "waiting" lines and "demo stopped: still retrying"). |
| solution_L477 | solution.md A3.2, throttle.py | PASS | Prints "all throttle tests passed", as the text expects. All asserts T1 to T6 pass. |
| solution_L573 | solution.md A3.3, platform_check.py | NOT VERIFIED | Needs a refarch/ folder as argument. None exists in this lesson, so the PASS condition cannot be checked. I ran it on an empty folder only to see that it does not crash: it printed three FAIL lines (C10, C11, C12 "file is missing") and exited 1, which is the expected behaviour for a missing folder. |
| solution_L838 | solution.md Symptom 4, corrected call_with_retry | PASS | Defines SpendCapReached and call_with_retry. No output is expected and none is printed. |
| solution_L866 | solution.md Symptom 4, one-line test | FAIL as-is (fragment) | Run alone it raises NameError: name 'SpendCapReached' is not defined, because the test depends on names defined in solution_L838 and debug_L111 (fake_call). Run as a composed file (debug_L111 + solution_L838 + solution_L866) it passes: the assert calls == [1] holds, with no error. The composed run is in 15.4/composed_symptom4/. |

### Failures

| # | Block | Where | Error | Likely cause |
|---|---|---|---|---|
| 1 | solution_L866 | solution.md, Symptom 4, one-line test | NameError: name 'SpendCapReached' is not defined (run alone) | The block is a test fragment, not a standalone program. It needs the corrected function from the block above it and fake_call from debug.md. Composed, the same test passes. Not a defect in the lesson text, but a reader who copies only this block will see the error. |

No other block failed. Output mismatches: none.

### Gaps and limits

- solution_L573 (platform_check.py) has no refarch/ folder in this lesson, so its PASS check (`PASS all checks`) was not run. Only a crash check on an empty folder was run.
- lab_L959 was run with a fixture (threats.md from the lab text, name-only ADR placeholders), not with the student's own ADR files.
- The debug_L111 composed run also prints the debug demo lines, because the file keeps its `__main__` block. Those lines match the expected text.
