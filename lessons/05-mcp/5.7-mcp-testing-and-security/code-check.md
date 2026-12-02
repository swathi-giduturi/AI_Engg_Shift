# 5.7 Code check: mcp testing and security

- **Date:** 2026-11-27
- **Python:** 3.12.13 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv`)
- **Packages used:** mcp 2.3.0, pytest 9.2.0, anyio 4.16.0, pytest-asyncio 1.5.0 (also installed; it prints a deprecation warning and did not change any result), pydantic 2.14.4, pyjwt 2.15.1, httpx2 2.16.2. anthropic 2.14.0 and claude-agent-sdk 0.2.189 are installed but no sample in this folder imports them.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_05-mcp_5.7-mcp-testing-and-security/` (`lab/`, `stock/`, `stock_careless/`, `parcels/`, `parcels_stage/`, `parcels_fixed/`, `parcels_bonus_fixed/`, `lesson_p/`, `lesson_p4/`, `variants/`).
- **Files read:** lab.md, solution.md, exercise.md, debug.md, lesson.md. cheatsheet.md was also read because it contains Python blocks, but it is not one of the five listed files (see notes).

**LIVE samples were not executed.** Only one LIVE sample exists in this folder (the JWT verifier excerpt). It was checked with `py_compile` only. No API key was set, and no real API, cloud, Docker, or Claude Code call was made.

Counts: 44 sample rows, from 47 Python fences in the five files. Some fences that belong together (for example, a test file and its server file) are grouped into one row. Results: 39 OFFLINE PASS, 1 LIVE SYNTAX OK, 4 SKIPPED (fragments), 0 FAIL.

## Results

"Expected failure" means the text says the sample should fail on purpose, and the real run failed in the way the text describes. That counts as PASS.

| # | Source file and section | Mode | Result | What was observed |
|---|---|---|---|---|
| L1 | lab.md step 0, import check | OFFLINE | PASS | `imports ok` |
| L2 | lab.md step 1, `server.py` (planted fault) | OFFLINE | PASS | Prints `Printer on floor 2 is offline` |
| L3 | lab.md step 2, `test_server.py` plain function | OFFLINE | PASS | 1 passed |
| L4 | lab.md step 3, fixtures and `test_known_ticket` | OFFLINE | PASS | 2 passed |
| L5 | lab.md step 4, `test_unknown_ticket_is_a_tool_error` | OFFLINE | PASS | 3 passed. The `-s` output shows `is_error: True` and text starting `Error executing tool get_ticket:`. The key already appears in the text here. |
| L6 | lab.md step 5, `test_error_text_never_leaks_the_key` | OFFLINE | PASS (expected failure) | 1 failed, 3 passed. The key `fake-key-for-tests-only` is in the content. |
| L7 | lab.md step 6, fixed `get_ticket` | OFFLINE | PASS | 4 passed |
| L8 | lab.md step 7, masked crash variant | OFFLINE | PASS (expected failure) | `is_error: True`, text is only `Error executing tool get_ticket`. The unknown-ticket test fails on the ID assertion. The leak test passes. |
| L9 | lab.md step 7, returned-string variant | OFFLINE | PASS (expected failure) | `is_error: False`. The test fails on `assert result.is_error`. |
| L10 | lab.md step 8, bad-argument scratch test | OFFLINE | PASS | Refused by the SDK before the function ran. Text is a pydantic `1 validation error for get_ticketArguments`, not the tool's own message. |
| L11 | lab.md step 9, unknown tool scratch test | OFFLINE | PASS | Returned, not raised: `is_error True`, text `Unknown tool: no_such_tool`. The lab's guess of a JSON-RPC -32602 error was not visible as an exception. |
| L12 | lab.md step 10, list_tools scratch test | OFFLINE | PASS | `ListToolsResult`. `tools[0].name` is `get_ticket`. Each tool has `name`, `description` and `input_schema` (with `ticket_id`). |
| L13 | lab.md step 11, `pytest.raises(ToolError)` | OFFLINE | PASS (expected failure) | `Failed: DID NOT RAISE ToolError` |
| L14 | lab.md step 11, `Client(mcp)` without `raise_exceptions` | OFFLINE | PASS | 4 passed, as the lab expects. The file was restored to `raise_exceptions=True` afterwards. |
| L15 | lab.md step 14, careless `audience_ok` and `downstream_headers` with tests | OFFLINE | PASS (expected failures) | 3 failed (2 audience tests, plus a `TypeError` in the downstream test), 2 passed |
| L16 | lab.md step 14, fixed `guards.py` | OFFLINE | PASS | 5 passed |
| L17 | lab.md step 15, careless `check_iss` with tests | OFFLINE | PASS (expected failures) | Full file: 2 failed (`missing_iss_rejected_when_supported`, `trailing_slash_is_not_normalised`). See note 2 on `-k iss`. |
| L18 | lab.md step 15, fixed `check_iss` | OFFLINE | PASS | All four iss tests pass. Full `test_guards.py` at this stage: 16 passed. |
| L19 | lab.md step 16, `naive_is_safe` and the TRICKS test | OFFLINE | PASS | The test passes, so the naive filter calls all five URLs safe, as the lab says |
| L20 | lab.md step 16, `is_safe_url` and 3 replacement tests | OFFLINE | PASS | 3 passed |
| L21 | lab.md step 17, Part B `serve_http.py` | OFFLINE (localhost only) | PASS | Compiles. Ran on `localhost:3000` for a few seconds, then stopped. POST with `Host: evil.example` gave **421**. POST with the localhost Host gave **400** (not stated in the lab, but it is not a Host refusal). |
| L22 | lab.md step 18, careless `ConsentRegistry` with tests | OFFLINE | PASS (expected failures) | 3 failed (`unknown_client`, `per_user`, `redirect_uri_must_match_exactly`), 1 passed |
| L23 | lab.md step 18, fixed `ConsentRegistry` | OFFLINE | PASS | 4 passed. Full lab run (`test_server.py` + `test_guards.py`): **20 passed**, no skipped or errored tests. |
| S1 | lesson.md section 5, Part 1 `server.py` (fault) | OFFLINE | PASS | Import works |
| S2 | lesson.md section 5, Part 2 `test_server.py` | OFFLINE | PASS (expected failure) | 3 passed, 1 failed (leak test) |
| S3 | lesson.md section 5, Part 3 fixed tool (fragment, applied to S1) | OFFLINE | PASS | 4 passed |
| S4 | lesson.md section 5, Part 4 `iss_check.py` and `test_iss_check.py` | OFFLINE | PASS | 4 passed |
| S5 | lesson.md section 6, `JWTTokenVerifier` excerpt | LIVE | SYNTAX OK | `py_compile` passes. The excerpt needs an auth server, a JWKS URL and httpx2 at run time, and it is not executed. Names used exist in pyjwt 2.15.1 (`PyJWKClient`, `PyJWKClientConnectionError`, `PyJWTError`). |
| X1 | solution.md Part 1, careless `server.py` (Part A) with finished tests | OFFLINE | PASS (expected failures) | 6 failed, 7 passed. Failures: `reserve_more_than_stock`, quantity `0`, `-3`, `11`, invalid SKU, leak test. The wrong-type test and the unknown-tool test pass. This matches the "should see" list. |
| X2 | solution.md Part 1, finished `server.py` | OFFLINE | PASS | Import works |
| X3 | solution.md Part 1, finished `test_server.py` | OFFLINE | PASS | 13 passed. The unknown-tool test uses Variant A, which matches what this SDK does (L11). |
| X4 | solution.md Part 3, careless `is_safe_url` (fragment, run ad hoc) | OFFLINE | PASS | Judged safe for `169.254.169.254`, `::ffff:127.0.0.1`, `::1` and `http://`, as the solution says. `10.0.0.5` literal is refused, as stated. |
| X5 | solution.md Part 3, finished `fetcher.py` | OFFLINE | PASS | Import works |
| X6 | solution.md Part 3, `test_fetcher.py` | OFFLINE | PASS | 20 passed. With Part B, `stock/` has 33 passed. An extra mutation check (skip the redirect check) made `test_redirect_to_private_target_is_refused` fail, as stated. |
| X7 | solution.md Part 2, debug fix 1 (fragment) | OFFLINE | SKIPPED (fragment) | Applied in the staged debug run (D3). Result there: 5 passed. |
| X8 | solution.md Part 2, debug fix 2 (fragment) | OFFLINE | SKIPPED (fragment) | Same as X7 |
| X9 | solution.md Part 2, debug fix 3 (fragment) | OFFLINE | SKIPPED (fragment) | Same as X7 |
| X10 | solution.md Part 4, fixed `fetch_guard.py` | OFFLINE | PASS | Import works |
| X11 | solution.md Part 4, `fetch_for_user` snippet (fragment) | OFFLINE | SKIPPED (fragment) | The same function is inside X10 and is tested there |
| X12 | solution.md Part 4, updated `test_fetch_guard.py` | OFFLINE | PASS | **8 passed** (1 public, 4 old private, 3 reviewer URLs), as stated |
| D1 | debug.md, broken `server.py` | OFFLINE | PASS (symptoms reproduced) | Symptom 1: `cancel_parcel` on a delivered parcel returns text `Error: parcel P-1002 is delivered...` with `is_error=False`, so `assert result.is_error` fails. Symptom 2: the `ToolError` text for `P-9999` contains `?key=fake-parcel-key-for-tests-only`. |
| D2 | debug.md, broken `test_server.py` | OFFLINE | PASS (symptom 3 reproduced) | 3 passed, 1 failed, and the unmarked `test_error_text_never_leaks_the_key` shows as **ERROR at setup** ("requested an async fixture ... no plugin"). This is the "skipped or errored" case the debug text allows. |
| D3 | debug.md, staged fixes (marker, then fault 2, then fault 1) | OFFLINE | PASS | Marker only: 2 failed, 3 passed (leak test fails, showing the key). After fault 2: 1 failed, 4 passed. After fault 1: **5 passed**, none skipped. The fixed tool's print shows no key. |
| D4 | debug.md bonus, original `fetch_guard.py` and `test_fetch_guard.py` | OFFLINE | PASS | 5 passed. Symptom 4 confirmed: `169.254.169.254`, `172.16.0.9` and `[::ffff:127.0.0.1]` each return a body. |

## Failures

None. No sample failed to run or gave a result different from the text. Items marked "expected failure" are the planted faults, and each failed in the way the text describes.

## Notes and small discrepancies

1. **`-k iss` in lab step 15.** The command `pytest test_guards.py -v -k iss` deselects `test_trailing_slash_is_not_normalised`, because its name has no "iss". That run shows 1 failure. The lab expects 2 failures, which only appear on the full-file run. The discrepancy is in the command, not the code.
2. **Unknown tool (lab step 9).** The lab says the spec gives a protocol error. The Python `Client` here returns a result with `is_error=True` and text `Unknown tool: no_such_tool`. This matches solution Variant A.
3. **Lab step 17 localhost status.** The lab gives 421 only for the wrong Host. The localhost request returned 400 in this run. This is outside the lab's stated expectation, and it is not a Host refusal.
4. **Lab step 12 (curl on port 3000) and the MCP Inspector commands** are shell, not Python, so they are not counted. They need a running 5.6 HTTP server with a token and were not run.
5. **Lesson section 6 `JWTTokenVerifier`** is the only LIVE sample. It is compile-checked only.
6. **cheatsheet.md** is not one of the five listed files, so its 5 Python blocks are not counted. They are fragments that depend on earlier fragments and were not run. Its `check_iss` matches the lesson's Part 4 code.
7. **Extra checks not counted as samples:** the mutation check in solution Part E6 (skip redirect check) was run once. In the debug bonus, the three reviewer URLs were also added to the original test with the 2-argument signature, which gave 3 failed and 5 passed, as solution Part 4 says. Neither is a sample in the table.
8. **Verification scope.** No test called the Claude API, a cloud service, Docker or a package install. The only network use was the localhost HTTP server in L21, which was started and stopped inside the run.

## Command pattern

Each run used the venv Python with a 60-second alarm, for example:

```
perl -e 'alarm 60; exec @ARGV' /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python -m pytest -v -p no:cacheprovider
```

`timeout` is not available on this Mac, so the alarm wrapper replaces it.

## Deepening run (2026-11-27)

- **Scope.** Python fenced blocks under headings containing "(added 2026-11, deepening)": lesson.md 9 blocks (Parts 5 to 11, under the "Parts 5 to 11" heading), lab.md 37 blocks (steps 20 to 31), debug.md 2 blocks (bonus 2), solution.md 8 blocks (Part F and Fault 5). Total 56. exercise.md and cheatsheet.md have no Python blocks under such headings. code-check.md has no code block named as a failure (its Failures section says "None"), so nothing was added from it.
- **Where the code is.** Sources: `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.7/src/` (with `MANIFEST.txt`). Runs: `.../deepen/5.7/runs/<id>/`, one folder per block or variant (62 folders). Raw results: `.../deepen/5.7/results57.json`. Driver: `.../scratchpad/coderun/run57.py`.
- **Method.** Venv Python `.venv/bin/python -m pytest <file> -v -p no:cacheprovider`, 60 s limit per run. Each folder also gets copies of the lab's `server.py` and `guards.py` (from the earlier 5.7 lab run) and a `conftest.py` with the `client` and `anyio_backend` fixtures. Fragments were spliced into a base file; the splices are listed in the table.
- **Packages.** mcp 2.3.0, pytest 9.2.0, httpx2 2.16.2. **hypothesis is not installed** in the venv and was not installed. No port was bound, and there were no network, API, Docker or install calls.
- **Checks on the SDK.** `StreamingASGITransport` is not found anywhere in the installed `mcp` package (grep of `site-packages/mcp`). Block 03 imports it and its helpers from the SDK test file, which is not in the block, so it cannot run as written.

### Counts (56 blocks)

| Outcome | Blocks |
|---|---|
| Ran, matched the text (includes modules and splices tested through another row) | 49 |
| Failed against the text | 1 (block 32) |
| Partial: non-hypothesis cases ran, `@given` part not run | 3 (06, 22, 23) |
| Not run (missing helper or hypothesis) | 2 (03, 21) |
| Compile check only (fragment) | 1 (05) |

pytest totals across 42 pytest invocations: **156 passed, 27 failed, 0 errors**. All 27 failures are intended: planted careless versions (11, 14, 17, 22, 25, 30, 32, 35, 38, 42, 55), the placeholder hash (01, 10), and the pin file's first run (49). The count for block 32 is the one mismatch (see failures table).

### Failures table

| Block | Source | Expected in the text | Observed | Notes |
|---|---|---|---|---|
| 32 | lab.md step 25, careless `state.py` with `test_state.py` | "predicted": `2 failed, 4 passed`. Failing: `test_attacker_built_state_is_rejected` and `test_replay_is_refused`. Flipped byte passes. | `3 failed, 3 passed`. The two named failures and the flipped-byte pass match. The extra failure is `test_attacker_state_with_a_made_up_signature_is_rejected`: the careless `check_state` returned True for a state with a made-up signature suffix. | Real mismatch with the text's prediction. Cause of the extra acceptance not investigated. The fixed version (block 34) passes all 6. |

### Results by block

| Block | Where | Run | Result | Matches text |
|---|---|---|---|---|
| 01 | lesson Part 5 `test_contract` | Placeholder hash, then the hash from that run pasted in | 2 passed, 1 failed (placeholder, by design); pinned run 3 passed | Yes (lesson gives no count) |
| 02 | lesson Part 6 `guards_fs` + test | Run | 5 passed | Yes (no count in text) |
| 03 | lesson Part 7 HTTP tests | Not run | py_compile OK; helpers missing | Not run |
| 04 | lesson Part 8 rate limiter | Run | 1 passed | Yes |
| 05 | lesson Part 8 wiring | Fragment | py_compile OK | Not run |
| 06 | lesson Part 9 fuzz | Parametrized schema test | 4 passed; `@given` not run; full block py_compile OK | Partial |
| 07 | lesson Part 10 `state.py` | Import check | Import OK (tested in 08) | Yes |
| 08 | lesson Part 10 `test_state` | Run | 3 passed | Yes |
| 09 | lesson Part 11 audit | Run | 1 passed | Yes |
| 10 | lab step 20 `test_contract` | As 01 | 2 passed, 1 failed (placeholder); pinned run 3 passed | Yes |
| 11 | lab step 20 careless `aggregate.py` with 12 | Run | 3 failed | Yes (text: 3 failed) |
| 12 | lab step 20 `test_aggregate` with fixed 13 | Run | 3 passed | Yes (text: 3 passed) |
| 13 | lab step 20 fixed `aggregate.py` | Module | Compile OK (tested in 12) | Yes |
| 14 | lab step 21 careless `guards_fs` with 15 | Run | 4 failed, 2 passed | Yes (predicted 4 and 2) |
| 15 | lab step 21 `test_fs` with fixed guards (16 spliced) | Run | 6 passed | Yes (text: 6 passed) |
| 16 | lab step 21 fixed `safe_path`/`count_lines` | Fragment | Spliced into 15 | Yes |
| 17 | lab step 22 careless `TokenBucket` with 18, 19 | Run | 3 failed | Yes (text: 3 failed) |
| 18 | lab step 22 `limited.py` | Module | Compile OK (tested in 19) | Yes |
| 19 | lab step 22 `test_limit` with fixed bucket (20) | Run | 3 passed | Yes (text: 3 passed) |
| 20 | lab step 22 fixed `ratelimit.py` | Module | Compile OK (tested in 19) | Yes |
| 21 | lab step 23 `test_fuzz` (docs example) | Not run | py_compile OK; hypothesis missing | Not run |
| 22 | lab step 23 malformed URLs, careless `guards.py` | Parametrized cases only | 3 failed, all `ValueError: Invalid IPv6 URL` (text predicted this); `@given` not run | Partial, matches |
| 22c | lab step 23 full block | py_compile | OK; hypothesis missing | Not run |
| 23 | lab step 23 fixed `is_safe_url` | Parametrized cases only | 3 passed; `@given` not run | Partial, matches |
| 24 | lab step 24 schema-layer test | Run | 4 passed | Yes (text: 4 more passes) |
| 25 | lab step 24 careless `audit` with 26 | Run | 1 failed | Yes |
| 26 | lab step 24 `test_audit` with fixed audit (27) | Run | 1 passed | Yes |
| 27 | lab step 24 fixed `audit` | Fragment | Spliced into 26 | Yes |
| 28 | lab step 24 free-text scratch test, `-s` | Run | 1 passed; printed `tool=get_ticket subject=alice args={'note': 'my key is sk-fake'} outcome=ok` | Yes, exact line |
| 29 | lab step 24 `whoami` in memory | Run | 1 passed | Yes |
| 30 | lab step 24 downstream outage, careless server | Run with `-s` | 1 passed, 1 failed; printed `Error executing tool get_ticket` | Yes |
| 30b | same, with block 31 spliced into `server.py` | Run | 2 passed | Yes (text: both pass) |
| 31 | lab step 24 `except ConnectionError` | Fragment | Indented clause, not standalone; spliced into 30b | Yes |
| 32 | lab step 25 careless `state.py` with 33 | Run | 3 failed, 3 passed | **No**, see failures table |
| 33 | lab step 25 `test_state` with signed state (34) | Run | 6 passed | Yes (text: 6 passed) |
| 34 | lab step 25 signed `state.py` | Fragment | Spliced with header from 32; tested in 33 | Yes |
| 35 | lab step 26 careless `oauth_state` with 36 | Run | 2 failed, 3 passed | Yes (predicted 2 and 3) |
| 36 | lab step 26 `test_oauth_state` with pop fix (37) | Run | 5 passed | Yes (text: 5 passed) |
| 37 | lab step 26 `consume` fix | Fragment | Spliced into 36 | Yes |
| 38 | lab step 27 careless `pin.py` with 39 | Run | 1 failed, 1 passed | Yes (predicted 1 and 1) |
| 39 | lab step 27 `test_pin` with fixed pin (40) | Run | 2 passed | Yes (text: 2 passed) |
| 40 | lab step 27 pinned connect line | Fragment | Spliced into 39 | Yes |
| 41 | lab step 28 `Host` and `Origin` test | Run | 1 passed | Yes (text said "expected, not verified"; now run) |
| 42 | lab step 29 careless `inbox` with 43 | Run | 2 failed, 2 passed | Yes (predicted 2 and 2) |
| 43 | lab step 29 `test_untrusted` with escaped label (44) | Run | 4 passed | Yes (text: 4 passed) |
| 44 | lab step 29 escaped label | Fragment | Spliced into 43 | Yes |
| 45 | lab step 30 `supply` module | Module | Compile OK (tested in 46) | Yes |
| 46 | lab step 30 `test_supply` | Run | 2 passed | Yes (text: 2 passed) |
| 47 | debug bonus 2, broken guard with 48 | Run | 4 passed | Yes (text: all four pass) |
| 48 | debug bonus 2, test with fixed guard (56) | Run | 4 passed | Yes |
| 49 | solution Part F `desk.py`, two runs | First run, then second run | First run: 17 passed, 1 failed (pin written, by design). Second run: 18 passed | Yes (text describes the first-run failure) |
| 50 | solution Part F `test_desk` | Part of 49 | As 49 | Yes |
| 51 | solution Part F `state.py` with tests | Run | 14 passed (the runner's expected count of 13 was my miscount; the text gives no count) | Yes |
| 52 | solution Part F `test_state` | Module | Tested in 51 | Yes |
| 53 | solution Part F `pin.py` with tests | Run | 10 passed | Yes |
| 54 | solution Part F `test_pin` | Module | Tested in 53 | Yes |
| 55 | solution Fault 5 test, broken guard (47) | Run | 4 passed, 1 failed (`../files-archive/q3.txt`) | Yes (text: 4 passed, 1 failed) |
| 55b | same test, fixed guard (56) | Run | 5 passed | Yes |
| 56 | solution Fault 5 `safe_path` fix | Fragment | Spliced into 55b and 48 | Yes |

### Not verified or not run

- Hypothesis property tests (06, 21, 22, 22c, 06c) and the lesson's Part 9 `@given` test: hypothesis is not installed in the venv.
- Block 03 (lesson Part 7): needs SDK helpers that are not in the block, and `StreamingASGITransport` is not in the installed `mcp`.
- Solution Part F mutation table: not run.
- Lab step 17 HTTP server and the MCP Inspector steps: not in this section and not run.
- Lesson Parts 5 to 11 give no expected counts; their results are reported as observed.
- Splices (base file plus block): 16 into the step 14 imports; 23 into `guards.py`; 27 into `audit.py`; 31 into `server.py`; 34 with the header from 32; 37 into `oauth_state.py`; 40 into `pin.py`; 44 into `inbox.py`; 56 into `attachments.py`. The base files for the lab blocks are the lab's `server.py` and `guards.py`.
