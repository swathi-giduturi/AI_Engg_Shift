# Code check: 1.5 Calling HTTP APIs

**Date:** 2026-11-27
**Python:** 3.12.13 (scratch venv used for every run)
**Packages:** httpx 0.29.0 (the lab accepts 0.28.1 or 0.29.0; the lesson's source reading was on 0.28.1; see note 1), jsonschema 4.26.0, pytest 9.2.0
**Work folder (scratch, not in this lesson):** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_01-foundations_1.5-calling-http-apis/

**LIVE samples were not executed.** Only their syntax was checked (py_compile). No API key was set and no real network call was made.

## Summary

| Result | Count |
|---|---|
| PASS | 20 |
| FAIL | 5 |
| SYNTAX OK (LIVE, not run) | 1 |
| SKIPPED | 0 |
| Total samples | 26 |

## Sample table

Source abbreviations: lab = lab.md, lesson = lesson.md, exercise = exercise.md, solution = solution.md, debug = debug.md.

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 1 (ticket_client.py) | OFFLINE | FAIL | Lines before the last one match. The `elapsed` line raises RuntimeError. See F1. |
| 2 | lab.md, Step 2 (handler prints, 201 with user-agent and params) | OFFLINE | PASS | Five `[server]` lines, then 201. |
| 3 | lab.md, Step 3 (raise_for_status on 500) | OFFLINE | PASS | Output matches. The `raised:` wording differs from the lab example, which the text allows. |
| 4 | lab.md, Step 4 (six-outcome client) | OFFLINE | PASS | Matches the intended six lines exactly. |
| 5 | lab.md, Step 5 (RequestError moved above TimeoutException) | OFFLINE | PASS | `/slow` becomes `network`. Other lines unchanged. |
| 6 | lab.md, Step 6 (raise_for_status commented out) | OFFLINE | PASS | Every line except `/slow` is `ok: True`. |
| 7 | lab.md, Step 7 (ReadTimeout, with type field and httpx.Timeout prints) | OFFLINE | PASS | `type: ReadTimeout`. Prints `Timeout(connect=60.0, read=10.0, write=10.0, pool=10.0)` and `Timeout(timeout=5.0)`. |
| 8 | lab.md, Step 7 (ConnectTimeout variant) | OFFLINE | PASS | `kind: timeout`, `type: ConnectTimeout`. |
| 9 | lab.md, Step 7 (PoolTimeout variant) | OFFLINE | PASS | `kind: timeout`, `type: PoolTimeout`. |
| 10 | lab.md, Step 7 (ConnectError variant) | OFFLINE | PASS | `{'ok': False, 'kind': 'network', 'action': 'report'}`. |
| 11 | lab.md, Step 8 (302, 204, 200 probes) | OFFLINE | PASS | 302 raises HTTPStatusError from raise_for_status(). 204 and 200 do not raise. json() on each empty body raises json.decoder.JSONDecodeError, a ValueError. |
| 12 | lab.md, Step 9 (schema validation, 204 and bad replies) | OFFLINE | PASS | `/odd` detail is `['$.id [type]', '$ [required]']`. |
| 13 | lab.md, Step 10 (switch_demo.py, run with and without TESTING=TRUE) | OFFLINE | PASS | Both forms print the expected transport line. No network. |
| 14 | lesson.md, section 5 (Part 1 + Part 2, combined) | OFFLINE | PASS | Six lines as stated in the lesson. |
| 15 | lesson.md, section 6 (TESTING transport snippet, as printed) | OFFLINE | FAIL | NameError: name 'os' is not defined. The snippet has no imports. With `import os` and `import httpx` added, it runs (exit 0, no network). See F2. |
| 16 | lesson.md, section 6 (docs timeouts snippet: httpx.get to example.com, Client with Timeout) | LIVE | SYNTAX OK | Not run. It makes a real request to example.com. Names used (httpx.Timeout, httpx.Client, httpx.get) exist. |
| 17 | exercise.md, mock_warehouse.py (check kit) | OFFLINE | PASS | No entry point. Imported and exercised by check_client.py (row 18). |
| 18 | exercise.md, check_client.py, run against the reference stock_client.py (solution.md A.1) | OFFLINE | FAIL | 23 of 55 check lines PASS, 32 FAIL. Every failure comes from RuntimeError at `.elapsed` in stock_client.py `_trace`. See F3. |
| 19 | solution.md, A.1 stock_client.py, run as a script | OFFLINE | FAIL | RuntimeError at `.elapsed` (`_trace`). No output past the first request. See F4. |
| 20 | solution.md, A.2 test_stock_client.py, pytest -q | OFFLINE | FAIL | 2 failed, 2 passed. The two failures are the success and the 503 tests, both from `.elapsed`. The timeout and bad-input tests pass. See F5. |
| 21 | debug.md, buggy_rates.py + repro.py, scenario 1 | OFFLINE | PASS | Symptom reproduced: EUR line prints, then traceback ending `KeyError: 'rate'`. |
| 22 | debug.md, buggy_rates.py + repro.py, scenario 2 | OFFLINE | PASS | Symptom reproduced: `{'ok': False, 'kind': 'network', 'action': 'report'}`. |
| 23 | debug.md, buggy_rates.py + repro.py, scenario 3 | OFFLINE | PASS | Symptom reproduced: conversion line, then 429 with wait_seconds 2, then traceback ending `TypeError: int() argument must be a string, ... not 'NoneType'`. |
| 24 | solution.md, B.1 and B.3 fixed version (fixed_rates.py), scenario 1 | OFFLINE | PASS | Output matches debug.md exactly. |
| 25 | solution.md, B.1 and B.3 fixed version, scenario 2 | OFFLINE | PASS | Output matches debug.md exactly. |
| 26 | solution.md, B.1 and B.3 fixed version, scenario 3 | OFFLINE | PASS | Output matches debug.md exactly. |

Debug rows 21 to 26 use mock_rates.py (test scaffolding, run through repro.py). Debug rows 24 to 26 use a fixed_rates.py built from buggy_rates.py by replacing `_status_problem` and `get_rate` with the solution's code. This is a scratch copy, not a file from the lesson.

## Failures

### F1. lab.md, Step 1

- **Command:** `python lab/step1.py` (run as `.venv/bin/python step1.py` under a 60 s alarm)
- **Real error (first lines):**
```
status_code: 201 <class 'int'>
reason_phrase: Created
is it 200 OK? False
headers: Headers({'content-length': '34', 'content-type': 'application/json'})
Content-Type: application/json
content-type: application/json
text: '{"id":1,"title":"Printer is down"}'
json(): {'id': 1, 'title': 'Printer is down'} <class 'dict'>
Traceback (most recent call last):
  File ".../lab/step1.py", line 35, in <module>
    print("elapsed:", r.elapsed.total_seconds())
                      ^^^^^^^^^
  File ".../site-packages/httpx/_models.py", line 585, in elapsed
    raise RuntimeError(
RuntimeError: '.elapsed' may only be accessed after the response has been read or closed.
```
- **Likely cause:** the installed httpx is 0.29.0, not the 0.28.1 the lab was written against. In 0.29.0, `Response.elapsed` is set only when the response's stream wrapper closes, and `client.post(...)` returned a response that had not gone through that path. The lab's expectation that `elapsed:` prints a small number was not met here. Whether 0.28.1 behaves differently was not verified, because no package installs are allowed.

### F2. lesson.md, section 6 (TESTING transport snippet)

- **Command:** `python lab/lesson_section6_transport_asis.py`
- **Real error:**
```
Traceback (most recent call last):
  File ".../lab/lesson_section6_transport_asis.py", line 6, in <module>
    if os.environ.get('TESTING', '').upper() == "TRUE":
       ^^
NameError: name 'os' is not defined. Did you forget to import 'os'?
```
- **Likely cause:** the snippet omits `import os` and `import httpx`. The lesson says to add them. With both imports added (`lab/lesson_section6_transport_withimports.py`), the snippet runs cleanly with exit 0 and no network call.

### F3. exercise.md, check_client.py against the reference stock_client.py

- **Command:** `python check_client.py` (in the folder with the reference stock_client.py, mock_warehouse.py and check_client.py)
- **Real error (first lines of the failure set):**
```
FAIL  1 get_stock SKU-BOLT: raised RuntimeError: '.elapsed' may only be accessed after the response has been read or closed.
FAIL  2 reserve SKU-BOLT 2: raised RuntimeError: '.elapsed' may only be accessed after the response has been read or closed.
FAIL  3 get_stock SKU-NOPE: raised RuntimeError: '.elapsed' may only be accessed after the response has been read or closed.
...
23 of 55 checks passed
```
- **Likely cause:** the same as F1. The reference `_trace` function (stock_client.py, line 78) reads `response.elapsed`, which raises under httpx 0.29.0. The exception escapes the client call, so the check reports `raised` and the dependent checks fail.
- **Diagnostic only (not counted as a pass):** a copy in `diagnostic_no_elapsed/` with the `elapsed` read removed from `_trace` passes 45 of 45 checks and `pytest` 4 of 4. This shows the rest of the reference logic works under 0.29.0, and that the single cause is the elapsed read.

### F4. solution.md, A.1 stock_client.py as a script

- **Command:** `python stock_client.py`
- **Real error (last lines):**
```
  File ".../exercise_ref/stock_client.py", line 116, in _send
    _trace(method, path, r.status_code, r)
  File ".../exercise_ref/stock_client.py", line 78, in _trace
    print(f"{method} {path} -> {outcome} ({response.elapsed.total_seconds():.3f}s)")
RuntimeError: '.elapsed' may only be accessed after the response has been read or closed.
```
- **Likely cause:** the same as F1. Diagnostic copy with the elapsed read removed runs to the end and prints the four expected result dictionaries.

### F5. solution.md, A.2 test_stock_client.py

- **Command:** `pytest -q`
- **Real error (last lines):**
```
FAILED test_stock_client.py::test_success_returns_the_decoded_body - RuntimeError: '.elapsed' may only be accessed after the response has been read or closed.
FAILED test_stock_client.py::test_503_is_may_retry_and_reads_retry_after - RuntimeError: ...
2 failed, 2 passed in 0.06s
```
- **Likely cause:** the same as F1. Both failing tests reach `_trace`, which reads `.elapsed`. The diagnostic copy passes all 4 tests.

## Notes

1. **Version mismatch.** The lab accepts 0.28.1 or 0.29.0; the lesson's source reading was on 0.28.1. The scratch venv has httpx 0.29.0. The four failures F1 and F3 to F5 share one cause, the `.elapsed` access. The lesson says it should work after `client.post(...)`. Re-running under 0.28.1 would settle whether the failure is a version difference or a real defect in the lesson, but installing packages was not allowed, so this was not checked.
2. **Lesson section 5 is not affected.** Its client never reads `.elapsed`, so it passes.
3. **Diagnostics are not results.** The diagnostic copy in `diagnostic_no_elapsed/` changes the reference code, so its passing counts are not counted in the table above.
4. **Expected-output wording.** Row 3 (Step 3) shows a different `raised:` message from the lab example. The lab says wording may differ, so it counts as PASS.
5. **Environment.** `ANTHROPIC_BASE_URL` is set in the shell but no `ANTHROPIC_API_KEY` is set. No LIVE sample was run, so no API call was made.
6. **Nothing in the lesson folder was edited.** The only file written here is this `code-check.md`. All samples were run from the scratch work folder.

## Deepening run (2026-11-27)

**Scope:** every Python block under a heading containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md, plus the five blocks named as failures in the earlier sections of this file (lab Step 1, lesson section 6 TESTING snippet, exercise check_client.py with its mock, solution A.1 and A.2).
**Python:** 3.12.13. **Packages:** httpx 0.29.0 (the lab accepts 0.28.1 or 0.29.0; the lesson's source reading was on 0.28.1), pytest 9.2.0. Scratch venv only; no packages installed.
**Work folder (scratch, not in the lesson):** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.5/run/
**Limits applied:** offline only; 60 s limit per run; no Docker, no cloud CLI, no paid or live API. No port was bound by any run.

### Counts

| Result | Deepening blocks | Named-failure blocks | Total |
|---|---|---|---|
| PASS (ran, output matched the expected text, or exited 0 where the text gives no output) | 20 | 5 | 25 |
| FAIL | 0 | 0 | 0 |
| NOT RUN (live call or fragment; see below) | 6 | 0 | 6 |
| Total blocks | 26 | 5 | 31 |

Of the 6 NOT RUN deepening blocks, 1 is syntax-checked only (live network) and 5 are fragments that are not complete programs.

### Failures

| # | File and section | Block | Result | Real error or mismatch | Notes |
|---|---|---|---|---|---|
| none | | | | No block failed in this run | Lab Step 11 was first flagged as MISMATCH by a full-block comparison. The text's expected output is the first 5 lines of a longer output, so the check was re-run as a prefix match and passes. |

### Deepening blocks

| Block | Source | Result | Notes |
|---|---|---|---|
| Part 3 (retry, idempotency), two blocks | lesson.md section 5 | PASS | Block 2 exits 0 on its own. Block 3 alone raises NameError (it uses `httpx`, `seen` and `may_retry` from block 2), which is expected because the text says to put it in the same file. Combined, the output matches the intended output exactly. |
| Part 4 (SSE reader) | lesson.md section 5 | PASS | Output matches the expected text. |
| Part 5 (Link paging) | lesson.md section 5 | PASS | Exit 0. No expected text. |
| Part 6 (async deadline) | lesson.md section 5 | NOT RUN, syntax OK | Calls https://www.example.com/ live. Syntax checked only. |
| Part 7 (bearer and logging hook) | lesson.md section 5 | PASS | Output matches the expected text. |
| Step 11 (HTTP methods) | lab.md | PASS | First 5 lines match the expected text. Full output has 18 lines. |
| Steps 12 to 18 (retry, auth, hooks, Link, SSE, async, body types) | lab.md | PASS | Seven blocks. Each output matches its expected text exactly. |
| Step 19 (pool, TLS, proxy, HTTP/2) | lab.md | PASS | Exit 0. No expected text. Builds clients only, sends nothing. |
| Part B mock_feed.py and check_feed.py | exercise.md | PASS | check_feed.py prints "29 of 29 checks passed". |
| Part C feed_client.py and test_feed_client.py | solution.md | PASS | pytest: 3 passed. |
| A.1 fault helpers and the fixed book_trade (B.1) | solution.md | PASS | Run through a harness that drops the first reply. Result: ok, attempts 2, one Idempotency-Key reused. The harness is written here, not in the lesson. |
| B.1 fault fragments, four blocks (lines 297, 306, 314, 327) and one at 352 | solution.md | NOT RUN | Excerpts of the broken version, not complete programs. Not executed. |
| debug.md and cheatsheet.md | | none | No Python block sits under a deepening heading in these two files, so nothing was run from them under this rule. |

### Named-failure blocks (re-run)

| Block | Earlier result (02:26) | Result now | Notes |
|---|---|---|---|
| lab.md Step 1 | FAIL (RuntimeError on .elapsed) | PASS, exit 0 | The step now catches the RuntimeError and prints that it was raised. The same error still happens under httpx 0.29.0. |
| lesson.md section 6 TESTING snippet | FAIL (NameError: os) | PASS, exit 0 | The snippet now has its imports. |
| exercise.md check_client.py with mock_warehouse.py and the reference stock_client.py | FAIL, 23 of 55 | PASS, 45 of 45 | |
| solution.md A.1 stock_client.py as a script | FAIL | PASS, exit 0 | |
| solution.md A.2 test_stock_client.py | FAIL, 2 failed | PASS, 4 passed | |

The earlier failures came from a reference file state that has since changed. The lesson, lab, exercise and solution files were all edited after the earlier run (07:32 to 07:56, against 02:26 for this file). The run above used the current files.

### Notes

1. The version gap is still open. This venv has httpx 0.29.0; the lab accepts 0.28.1 or 0.29.0 and the lesson's source reading was on 0.28.1. Under 0.29.0, reading `Response.elapsed` after `client.post()` still raises, as Step 1's output shows. No install was allowed, so 0.28.1 was not tested.
2. Lab Step 11 excerpt: the expected text is the first five lines of a longer output, so the check was a prefix match.
3. Live calls not made: lesson.md Part 6 (example.com) was only syntax checked.
4. Nothing in the lesson folder was edited except this file. All runs used copies under the scratch work folder.
