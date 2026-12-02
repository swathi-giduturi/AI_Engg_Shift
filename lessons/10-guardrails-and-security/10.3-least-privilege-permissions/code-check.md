# Code check: 10.3 Least privilege permissions

**Date:** 2026-11-27
**Python:** 3.12.13 (scratchpad venv `.venv/bin/python`)
**Packages:** claude-agent-sdk 0.2.189 (imports checked: `query`, `ClaudeAgentOptions`, `AgentDefinition` all exist). No package was missing, so nothing was skipped.
**Work folder (all sample files were written here, not in the lesson folder):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_10-guardrails-and-security_10.3-least-privilege-permissions/`
**Environment:** `ANTHROPIC_API_KEY` is not set. Dummy tokens (`dummy-reader-0001`, `dummy-writer-0002`, `dummy-other-0003`) were set in the shell for the offline runs only.

**LIVE samples were not executed.** They call the Claude API or Claude Code. Only `py_compile` and an import-name check were run on them. No API call was made.

## Summary

| Group | Samples | Ran | PASS | FAIL | SYNTAX OK | SKIPPED |
|---|---|---|---|---|---|---|
| OFFLINE | 23 | 23 | 22 | 1 (intended, see Failures) | 0 | 0 |
| LIVE | 8 | 0 | 0 | 0 | 8 | 0 |

## Results by sample

| # | Source file (folder: `lessons/.../10.3-least-privilege-permissions/`) | Section | Type | Result | Notes |
|---|---|---|---|---|---|
| 1 | lab/options.py | lab.md Step 2 | OFFLINE | PASS | Runs silently, exit 0. |
| 2 | lab/make_fixtures.py | lab.md Step 2 | OFFLINE | PASS | Prints `fixtures ready`, canary is `UNCHANGED`. |
| 3 | lab/inspect_options.py | lab.md Step 3 | OFFLINE | PASS | Output matches the "You should see" block line for line. |
| 4 | lab/creds_options.py | lab.md Step 13 | OFFLINE | PASS | Config only, silent. |
| 5 | lab/check_creds.py | lab.md Step 13 | OFFLINE | PASS | Prints `rule layer config looks right`. |
| 6 | lab/fake_service.py | lab.md Step 12 | OFFLINE | PASS | Import check prints `ok`. |
| 7 | lab/svc_client.py | lab.md Step 14 | OFFLINE | PASS | Import check prints `ok`. |
| 8 | lab/test_layers.py | lab.md Step 14 | OFFLINE | PASS | 5 PASS lines. Audit lines match the expected five. |
| 9 | lab/break_shared.py | lab.md Step 15 | OFFLINE | PASS | `200 \| ticket: closed`, audit `identity=writer`. Matches. |
| 10 | lab/break_audience.py | lab.md Step 16 | OFFLINE | PASS | `200 \| ticket: closed`. Matches. |
| 11 | debug/make_fixtures.py | debug.md Setup | OFFLINE | PASS | Creates notes, reports, secrets, canary. |
| 12 | debug/report_agent.py (`print_table()` only, imported) | debug.md, symptom 2 | OFFLINE | PASS | Shows `analyst \| (no tools list)`. Symptom confirmed. |
| 13 | debug/part_b.py (original) | debug.md Part B, symptom 4 | OFFLINE | PASS | Runs. `call_as("tickets-ro","tickets:write")` returns 200, audit `identity=writer`. Symptom confirmed. |
| 14 | debug/test_part_b.py on original part_b.py | solution.md Part D test | OFFLINE | FAIL (intended) | `AssertionError: both servers share one credential`. Expected on the original. See Failures. |
| 15 | debug_fixed/part_b.py (Part D fix applied) plus test_part_b.py | solution.md Part D fix and test | OFFLINE | PASS | Prints `PASS`. Allowed side: `200 200`. |
| 16 | debug/report_agent_fixed.py (solution.md "Fixed code" OPTIONS, original imports added) | solution.md Part B fixed code | OFFLINE | PASS | `print_table()` shows analyst with `['Read', 'Grep', 'Glob']`, mode `dontAsk`. |
| 17 | sol_a/access.py | solution.md Part A `access.py` | OFFLINE | PASS | Imports and runs silently. |
| 18 | sol_a/test_access.py | solution.md Part A `test_access.py` | OFFLINE | PASS | 31 PASS lines, no traceback. `bad-table failures` has 3 entries, which matches the hand count in solution.md. |
| 19 | sol_c/invoices_svc.py | solution.md Part C `invoices_svc.py` | OFFLINE | PASS | Import check ok. |
| 20 | sol_c/identity.py | solution.md Part C `identity.py` | OFFLINE | PASS | `build_options()` returns `dontAsk` and two `mcp__...__*` patterns. |
| 21 | sol_c/test_identity.py | solution.md Part C `test_identity.py` | OFFLINE | PASS | 18 PASS lines, including check 7 (guard catches shared credential). |
| 22 | lesson/lesson_part2.py | lesson.md section 5, Part 2 | OFFLINE | PASS | Defines OPTIONS, runs silently. The block prints nothing and has no expected output. |
| 23 | lesson/lesson_part5_options.py | lesson.md section 5, Part 5 | OFFLINE | PASS | Builds options with dummy env tokens. |
| 24 | lab/prove.py (composite of Steps 4, 5 and 9) | lab.md Steps 4, 5, 9 | LIVE | SYNTAX OK | Not executed. |
| 25 | lab/break_allow.py | lab.md Step 6 | LIVE | SYNTAX OK | Not executed. Uses `bypassPermissions`. |
| 26 | lab/break_tools.py | lab.md Step 7 | LIVE | SYNTAX OK | Not executed. |
| 27 | debug/report_agent.py (`__main__` block, `query` run) | debug.md, symptoms 1 and 3 | LIVE | SYNTAX OK | Not executed. The symptoms were not reproduced. |
| 28 | debug/test_fix.py | solution.md Part B `test_fix.py` | LIVE | SYNTAX OK | Not executed. The file runs live tests at import, so its offline function was not run separately. |
| 29 | sol_a/live_check.py | solution.md Part A `live_check.py` | LIVE | SYNTAX OK | Not executed. |
| 30 | lesson/lesson_part2_3.py (Part 2 and Part 3 combined) | lesson.md section 5, Parts 2 and 3 | LIVE | SYNTAX OK | Not executed. |
| 31 | lesson/lesson_part4.py (Part 4 probe, imports from Part 2 added) | lesson.md section 5, Part 4 | LIVE | SYNTAX OK | Not executed. The block had no imports. |

The table has 31 rows because the debug `report_agent.py` and the solution Part D fix are each split into more than one run. Counted as samples, the total is 31 (23 OFFLINE, 8 LIVE).

Samples in this table with no code block in the source: the exercise.md file has no runnable Python (its only fenced block is plain text). The lab Step 8 prompts and Step 10 are plain text. Neither was counted.

## Failures

### 1. debug Part B test on the original code (intended failure)

- **Command:** in `.../work/.../debug/`, run `READER_TOKEN=dummy-reader-0001 WRITER_TOKEN=dummy-writer-0002 /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python test_part_b.py`
- **Real output:**
  ```
  Traceback (most recent call last):
    File ".../debug/test_part_b.py", line 7, in <module>
      assert len(set(h)) == 2, "both servers share one credential"
             ^^^^^^^^^^^^^^^^
  AssertionError: both servers share one credential
  ```
- **Likely cause:** this is the intended failure. `build_servers()` in the original `part_b.py` gives both servers `WRITER_TOKEN` (debug symptom 4, common mistake 15). The same test passes on the fixed copy (row 15, prints `PASS`).

No other sample failed. There are no syntax errors and no missing imports.

## Notes on how the samples were built

- Several samples are fragments in the source. Where a fragment needed imports to run, I added the imports from the same file's header and recorded that in the Notes column. Those were: the debug "fixed code" (row 16), the lesson Part 4 probe (row 31).
- The lab `prove.py` (row 24) is the Step 4 file with the Step 5 function and the Step 9 loop applied. The debug solution's fix was applied in a separate folder (`debug_fixed/`), so the original `part_b.py` was not changed.
- Port numbers used: 9001 (test_layers), 9003 (break_shared), 9004 (break_audience). Each ran in its own process with no conflict.
- The debug `test_fix.py` (row 28) and the lab `prove.py` / `break_*.py` (rows 24 to 26) were not run, so the symptoms that need a model (debug symptoms 1 and 3, lab Steps 4 to 7 and 9) are not confirmed by this check.
- Not verified by this run: whether a subagent can take its own MCP credential, and whether top-level `allowed_tools` patterns reach subagent calls. Both need a live run.

## Deepening run (2026-11-27)

**Scope:** Python blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`, plus the block named as a failure in section "Failures" above (the debug Part B test, `solution.md` line 661). `exercise.md` and `cheatsheet.md` have no deepening Python block.
**Work folder (copies were written here, not in the lesson folder):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.3/`
**Runner:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python`, 60 second limit per run, offline only, no packages installed. Dummy tokens were set in the environment for the offline runs only. Port 8000 was not used; no sample binds a port.
**Raw results:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/results_103.json`

### Counts

| Group | Blocks | Ran | PASS | FAIL | Expected failure (counted PASS) | Compile only (not run) |
|---|---|---|---|---|---|---|
| Deepening Python blocks (22 in total) | 22 | 21 | 21 | 0 | 0 | 1 (live) |
| Named failure block (solution.md line 661) | 1 | 1 | 0 | 0 | 1 | 0 |
| **Total** | **23** | **22** | **21** | **0** | **2** | **1** |

Run count: 19 script runs. Two blocks ran in two places (`solution.md` 1014 ran against the original and the fixed `part_c.py`). Blocks that were fragments were combined into a file, as listed below.

Per-run detail for the lab tests, checked against the PASS counts stated in `lab.md`:

| Step | Script | PASS lines seen | Stated in text | Result |
|---|---|---|---|---|
| 18 | test_models.py | 13 | "thirteen lines" | PASS |
| 19 | test_policy_gate.py | 9 | "nine PASS lines" | PASS |
| 20 | test_tokens.py | 8 | "eight PASS lines" | PASS |
| 21 | test_deputy.py | 12 | "twelve PASS lines" | PASS |
| 22 | test_settings_toy.py | 8 | "eight PASS lines" | PASS |
| 23 | test_tenants.py | 9 | "nine PASS lines" | PASS |

The other runs did not have a stated count. They were judged on exit code 0 and no traceback. `solution.md` Part E `test_archive.py` printed 29 PASS lines, and `solution.md` Part F printed `PASS`.

### Failures table

No real failures. Every run either matched its expected output or failed as its text says it should.

| # | Block (file, line) | Command | Real output | Result |
|---|---|---|---|---|
| — | none | — | — | — |

### Intended failures (counted as PASS)

| # | Block | Command | Real output | Why it counts as PASS |
|---|---|---|---|---|
| 1 | `debug.md` 147 (`part_c.py`) with `solution.md` 1014 test | `cd .../deepen/10.3/debug_partC_original && python test_part_c.py` | `AssertionError` (exit 1) | Part C asks for a test that fails on the original. |
| 2 | `debug.md` 102 (`part_b.py`) with `solution.md` 661 test | `cd .../deepen/10.3/failure_debug_partB_original && python test_part_b.py` | `AssertionError: both servers share one credential` (exit 1) | This is the named failure from section "Failures" above. It matches the debug text (symptom 4). |

### Not run, and why

- `lesson.md` 959 (per-tenant options, Part 9): it calls `query()` from `claude_agent_sdk`, which is a live model call. Compile only, with `py_compile`, PASS.
- `lab.md` and `lesson.md` `bash` and `rego` blocks (for example `opa test policy.rego -v`, `python test_*.py` lines, the Cedar and JSON samples): not Python blocks, so out of scope. OPA was not installed, and nothing was installed.
- `solution.md` 1014 and the `/status`, `claude doctor` and `opa` steps in the lab: need a live Claude Code or OPA install, so not run.

### Notes on how the blocks were combined

- `lesson.md` 915 is a test snippet "to write below" the Part 7 sketch (`lesson.md` 877). It was run as one file, `part7_with_tests.py`, with 877 first and 915 after it. No lines were changed.
- `solution.md` 984 and 1003 are fault fixes that replace `gate` and `read_doc`. They were appended after the original `part_c.py` (`debug_partC_fixed/part_c.py`). The original file was not changed. The `solution.md` 1014 test was run against both versions.
- `lab.md` 757 is a helper snippet, run alone (`helper_check.py`). It prints nothing and passes.
- The lab Step 18 to 23 files were built in one folder per step, with the earlier module copied in when a later step imports it (Step 21 uses `tokens.py` from Step 20).
- The lab Step 23 test expects a new `tenants/` folder. It was created in the `lab_step23_tenants` work folder.
