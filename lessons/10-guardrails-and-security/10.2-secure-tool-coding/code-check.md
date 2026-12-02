# Code check: 10.2 Secure tool coding

- **Date:** 2026-11-27
- **Python:** 3.12.13 (scratch venv; the lab recommends 3.11+, so this satisfies it)
- **Packages:** mcp 2.3.0, pytest 9.2.0, anyio 4.16.0 (pytest-asyncio is also installed in that venv and only prints a deprecation warning; it does not change results)
- **Work folder (scratch, not the lesson folder):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_10-guardrails-and-security_10.2-secure-tool-coding/`
- **Method:** every Python fence in `lab.md`, `solution.md`, `exercise.md`, `debug.md` and `lesson.md` was extracted and diffed against the files written to the work folder. Full files ran with `python -m pytest -q` under a 60-second limit. Fragments were checked to appear verbatim in a full file that ran.
- **LIVE samples: none were found, so none were executed.** Every sample uses the in-memory MCP `Client` and fake mock APIs. No Claude API, paid API, cloud, Docker or network call was made, and no API key was set.

## Results

| # | Source file and section | Class | Result |
|---|---|---|---|
| 1 | lab.md, Step 1 (line 65), vulnerable `server.py` | OFFLINE | PASS (imports; used by row 2) |
| 2 | lab.md, Step 3 (line 144), `test_security.py` vs vulnerable server | OFFLINE | PASS: 4 failed, 1 passed, as the lab predicts (intended) |
| 3 | lab.md, Steps 4 to 6 (lines 240, 285, 318) | OFFLINE | SKIPPED (fragment; verbatim in row 4 file, which passed) |
| 4 | lab.md, Steps 4 to 6 applied as one file (`lab_fixed/server.py`) with Step 3 tests | OFFLINE | PASS: 5 passed, and the fake key is not in `server.py` |
| 5 | lab.md, Step 7 (line 378) and Step 8 (line 401) | OFFLINE | SKIPPED (one-line mutation; the lab gives no full test code for Steps 7 and 8) |
| 6 | lesson.md, line 91 | n/a | SKIPPED (`>>>` REPL transcript, not a script) |
| 7 | lesson.md, Part 1 (line 263), vulnerable `server.py` | OFFLINE | PASS (diffed: identical to lab.md line 65) |
| 8 | lesson.md, Part 2 (line 331) and Part 3 (line 385) | OFFLINE | SKIPPED (fragments; verbatim in row 4 file, which passed) |
| 9 | lesson.md, Part 4 (line 419), `ticket_status` with `DIGITS` constant | OFFLINE | PASS: 5 passed (run as a spliced copy of row 4 with this block) |
| 10 | lesson.md, Parts 5 and 6 (lines 465 and 528), `test_security.py` | OFFLINE | PASS: 5 passed against the fixed server (lesson text diffed; only a comment line differs) |
| 11 | exercise.md, mock API (line 26) | OFFLINE | SKIPPED (fragment; the exercise asks the learner to write the server, so there is no runnable script) |
| 12 | solution.md, Part A `reports_server.py` (line 15) | OFFLINE | PASS (diffed; imports and runs under row 13) |
| 13 | solution.md, Part A `test_reports_security.py` (line 116) | OFFLINE | PASS: 8 passed |
| 14 | solution.md, Part B fixes 1 to 3 (lines 254, 273, 304) | OFFLINE | SKIPPED (fragments; verbatim in row 17 file, which passed) |
| 15 | solution.md, Part B tests S1 to S3 and good calls (line 316) | OFFLINE | PASS: 4 passed against the fixed notes server (fails against the broken one, as intended) |
| 16 | debug.md, broken `notes_server.py` (line 13) | OFFLINE | PASS: runs; all three symptoms reproduced (see Failures) |
| 17 | debug.md, test scaffold (line 95) and the fixed notes server | OFFLINE | PASS: `debugB_fixed/notes_server.py` (solution fixes applied) gives 4 passed |

Totals: 23 Python fences were found. 11 were run as full files, of which 11 passed. The 8 fragments were verified verbatim in those files, and 4 were non-runnable. Total LIVE samples: 0. Total SYNTAX OK (LIVE only): 0.

Two extra checks, in addition to the table:
- Every `mcp` name the samples import (`MCPServer`, `ToolError`, `Client`) imports cleanly.
- The debug symptom S2 was checked by calling `count_notes_with` directly on the broken code. It returned `1` and created the marker file (`marker exists after: True`), so the symptom is real.

## Failures

No sample failed against what its text promises. The pytest runs below produced failures on purpose, because the broken code is the lesson's deliberate starting point. Each is listed so the expected failure is visible.

**Intended failure A (lab.md Step 3 vs vulnerable server)**
- Command: `cd <work>/lab_vuln && <venv>/bin/python -m pytest -q`
- Errors (key lines): `test_path_escape_is_refused` gives `is_error=False`, `structured_content={'result': 'MARKER-OUTSIDE'}`. `test_shell_text_is_not_run` gives `is_error=False`, and the marker `.../attachments/pwned` is created. `test_failed_compression_is_not_success` gives `is_error=False`, `'Compressed missing.txt'`, with gzip's `can't stat` on stderr. `test_key_never_reaches_the_model` gives `is_error=False`, `'Error: 404 from https://tickets.internal/v1/T-9999?key=sk-test-FAKE123'`.
- Likely cause: the vulnerable code the lab asks the learner to fix. These are the expected results.

**Intended failure B (debug.md broken `notes_server.py`)**
- Command: `cd <work>/debugB && <venv>/bin/python -m pytest -q`
- Errors (key lines): `test_s1_read_note_cannot_climb_out` gives `structured_content={'result': 'MARKER-OUTSIDE'}`, `is_error=False`. `test_s2_shell_text_is_not_run` gives `'1'`, `is_error=False`, and the marker file is created. `test_s3_order_error_has_no_key_or_host` reports `'sk-test-FAKE123' is contained here: O-9999?key=sk-test-FAKE123`.
- Likely cause: the three planted faults (containment checked before resolving, `shell=True` on a built string, exception text in the model message). The good-calls test passes, as the debug task says it should.

## Notes

- Nothing was installed, nothing was run with sudo, and nothing outside the scratch work folder was written. The only file created in the lesson folder is this one.
- Not checked: the Step 7 symlink test and the Step 8 caplog test (the lab gives only prose and mutation lines for them). The mutation checks in the exercise and solution tables were also not run.
- The lab's `DIGITS` variant (lesson Part 4) and the lab's inline `set("0123456789")` variant both pass the same tests.

## Deepening run (2026-11-27)

- **Python:** 3.12.13 (scratch venv `coderun/.venv`, mcp 2.3.0, pytest 9.2.0). Nothing installed. Each run had a 60 s limit; none timed out.
- **Scope:** Python fences under headings containing "added 2026-11, deepening": `lab.md` Steps 10 to 19 (21 blocks), `lesson.md` "Parts 7 to 15: deepening examples" (9 blocks), `solution.md` Part B fault 4 and Part C (7 blocks, including the Part B fixes under the "fault 4 added" heading), `exercise.md` Part B (1 block). That is 38 blocks. `debug.md` and `cheatsheet.md` section 10 have no Python fences under a deepening heading. The two `debug.md` blocks and the two `lab.md` Step 1/3 blocks named as failures in the earlier run were also run (4 blocks, outside the scope above). Total: 42 Python blocks handled.
- **Not Python, not run:** `lab.md` bash blocks at lines 487, 506 and 1116 (the 1116 block runs `bandit`, which needs an install); `lesson.md` bash at line 1036 and yaml at line 1045.
- **LIVE samples:** none. No paid or live API, Docker, cloud CLI, or network call. Nothing bound a port, so port 8000 was not touched.
- **Working folder (scratch):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.2/runs/` (one folder per group). The block extractor is `.../deepen/10.2/extract2.py`, and the case builder is `.../deepen/10.2/cases.py`.
- **Dependency and supplement notes (each is also in the results table below):**
  - `server.py` for the Step 17 and lesson Part 13 tests is the Steps 4 to 6 result from the earlier run (`work/.../lab_fixed/server.py`). It was copied, not rebuilt from the lab in this run.
  - Lesson Part 11 is run with a `conftest.py` that supplies the `client` fixture. The block does not define it.
  - Lesson Part 15 is also run with the two missing imports added, and the as-written result is kept.
  - The `debug.md` scaffold and the `solution.md` Part B tests (line 341) are joined into one test file.
  - The four `solution.md` Part B fixes are applied to the `debug.md` broken server by exact-text replacement (each replaced exactly once). The fixed file is then tested.

## Results (deepening scope)

| # | Source and line | Block | Result |
|---|---|---|---|
| 1 | lab.md 476 | conftest.py (anyio fixture) | PASS (support for all lab tests) |
| 2 | lab.md 516 and 537 | optinj.py and tests (Step 11) | PASS: 2 passed |
| 3 | lab.md 584 and 608 | nofollow.py and tests (Step 12) | PASS: 6 passed |
| 4 | lab.md 694 and 711 | sqlsafe.py and tests (Step 13) | PASS: 5 passed |
| 5 | lab.md 785 | ip_check script (Step 14) | PASS: output matches the lab text |
| 6 | lab.md 795 and 825 | ssrf.py and tests (Step 14) | PASS: 13 passed (matches "13 passed") |
| 7 | lab.md 884 and 905 | schema_server.py and tests (Step 15) | PASS: 7 passed; the five printed lines are all `result` with is_error set |
| 8 | lab.md 959 | prefix check (indented fragment) | NOT RUN: fragment, not runnable on its own |
| 9 | lab.md 976 and 1000 | caps.py and tests (Step 16) | PASS: 5 passed (matches "5 passed") |
| 10 | lab.md 1058 | unicode script (Step 17) | PASS: False, True, False, I, notes (matches) |
| 11 | lab.md 1071 | unicode test (Step 17) | PASS: 4 passed (matches "4 passed") |
| 12 | lab.md 1143 and 1181 | ratelimit.py and tests (Step 19) | PASS: 7 passed (no count in lab) |
| 13 | lab.md 1274 and 1288 | limited_server.py and test (Step 19) | PASS: 1 passed (third real call refused) |
| 14 | lesson.md 775 | Part 7 option check | PASS: 1 passed |
| 15 | lesson.md 809 | Part 8 nofollow | PASS: 1 passed |
| 16 | lesson.md 854 | Part 9 SQL | PASS: 1 passed |
| 17 | lesson.md 893 | Part 10 SSRF | PASS: 1 passed |
| 18 | lesson.md 941 | Part 11 schema | FAIL as written (see failures); PASS with a `client` fixture: 4 passed |
| 19 | lesson.md 977 | Part 12 caps | PASS: 1 passed |
| 20 | lesson.md 1007 | Part 13 unicode | PASS: 1 passed |
| 21 | lesson.md 1064 | Part 15 middleware module | PASS: imports cleanly |
| 22 | lesson.md 1100 | Part 15 test | FAIL as written (see failures); PASS with two imports added: 1 passed |
| 23 | solution.md 254, 273, 304, 322 | Part B fixes 1 to 4 | PASS: applied to the debug server; the fixed file passes |
| 24 | solution.md 341 | Part B tests (S1 to S4, good calls) | PASS against the fixed server: 5 passed |
| 25 | solution.md 416 and 593 | reports_extra.py and tests (Part C) | PASS: 21 passed |
| 26 | exercise.md 133 | mock index (paste target) | PASS: smoke check prints 4 rows |

Deepening scope totals: 38 blocks. 35 PASS (including the 4 solution fragments applied in the fixed build), 2 FAIL as written (rows 18 and 22; both pass once the supplement is added), 1 NOT RUN (row 8). Passing test counts: lab 2+6+5+13+7+5+4+7+1 = 50 tests in the lab files, lesson 1 per part (plus 4 in Part 11 and 1 in Part 15 with imports), Part C 21, Part B 5.

## Failures

| Source | Block | Expected | Got | Cause |
|---|---|---|---|---|
| lesson.md line 1100 | Part 15 test (`test_part15.py`) | Runs as written | `NameError: name 'per_caller_limit' is not defined` | The block uses `per_caller_limit` and `MCPError` but imports neither. Passes once `from mcp import MCPError` and `from ratelimit import per_caller_limit` are added. |
| lesson.md line 941 | Part 11 schema test | Runs as written | Setup error: `fixture 'client' not found` (every test) | The block uses a `client` fixture it never defines. Passes (4 passed) with a conftest that supplies it. |

These two are defects in the lesson text, not in the learner's code. They were not fixed, because only `code-check.md` may be edited.

Intended failures (counted as PASS under the debug rule):
- `debug.md` broken `notes_server.py` with the scaffold and Part B tests: 4 failed (S1 path escape, S2 shell text run, S3 key/host in error, S4 SQL returns `Salaries`), 1 passed (good calls). This matches the debug text.
- `lab.md` Step 1 vulnerable server with Step 3 tests (named in the earlier run): 4 failed, 1 passed, as the lab predicts.

## Notes

- Not checked: the `lab.md` Step 18 Bandit scan and the lesson Part 14 gitleaks/pre-commit steps (bash, and they need installs). The Step 10 import check lines were not run.
- Not run: the Step 15 `prefix` fragment (row 8). Tests that depend on `O_NOFOLLOW` and `dir_fd` ran on macOS (Darwin 24.5). The lab's "6 passed" note says Linux, so this run is a macOS result.
- The Step 19 `test_limited.py` and `test_ratelimit.py` have no printed counts in the lab. Their results are recorded as observed.
