# Code check: 10.7 Audit logging

**Date:** 2026-11-27
**Python:** 3.12.13 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv`)
**claude-agent-sdk:** 0.2.189 (installed; `HookMatcher` has the `on_failure` field the lab needs)
**Work directory (all files run from here):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_10-guardrails-and-security_10.7-audit-logging/`
**Environment:** no `ANTHROPIC_API_KEY` set. No packages installed. No network calls.

**LIVE samples were not executed.** Only `py_compile` and import-name checks were run on them. Steps 9 and 10 of the lab (real agent runs, which cost money) were not run.

## Results

| # | Source file and section | Mode | Result | Notes |
|---|---|---|---|---|
| 1 | lesson.md, Part 1, `audit.py` (line 302) | OFFLINE | PASS | Imported and wrote two records with the stdlib-only writer. |
| 2 | lab.md, Step 1, `try_writer.py` (line 79) | OFFLINE | PASS | 3 lines, JSON keys sorted, `prev` of line 1 is 64 zeros, command shown only as len and sha256, approver as `p_` + 12 chars. Hand chain check matched. |
| 3 | lab.md, Step 2, `test_audit.py` (line 126) | OFFLINE | PASS | Printed the expected four lines and `PASS: planted values are not in the summary`. |
| 4 | lab.md, Step 3, leaky snippet (line 171) and value-scan edit (lines 184, 197) | OFFLINE | PASS | Before the fix: `leaky -> {'file_path': '/home/jo.fake@example.test/notes.txt'}`. After the fix: `[REDACTED]`. The edits were applied to `audit.py` as the lab says. |
| 5 | lab.md, Step 4, `try_injection.py` (line 214) | OFFLINE | PASS | `2 audit.jsonl`. The newline in the injected text is escaped as `\n` on one physical line. No forged record. See observation A. |
| 6 | lesson.md, Part 4, `verify_audit.py` (line 497) with the Step 5 last-line change (line 242) | OFFLINE | PASS | Clean file prints `ok`. Editing line 2 prints `chain broken at line 3`. Deleting the last line prints `ok` with 2 lines left. |
| 7 | lab.md, Step 6, restart check (bash block, inline `python -c`) | OFFLINE | PASS | Prints `chain broken at line 4`, as the lab expects. |
| 8 | lab.md, Step 7, `gate_demo.py` (line 304) with lesson Part 3 pasted at the marker (line 437) | OFFLINE | PASS | Results: `PermissionResultAllow`, `PermissionResultDeny` (refused text), `PermissionResultDeny` (no-reply text). Verify `ok`. Approver `none` on timeout. `reviewer-1` not in file. |
| 9 | lab.md, Step 7, fail-closed variant (inline one-line change) | OFFLINE | PASS | All three results are `PermissionResultDeny` with `Audit log unavailable. The action was NOT run. Stop and report.` The one-line change was placed at the top of `main()`, not before the loop. Same effect. |
| 10 | lesson.md, Part 2, `audit_hooks.py` (line 371) | OFFLINE | PASS | Imports `ClaudeAgentOptions` and `HookMatcher` from the SDK, and builds options at import. No network. Imported successfully by sample 11. |
| 11 | lab.md, Step 8, `try_hooks.py` (line 370) | OFFLINE | PASS | 4 lines. Request shows `file_path` readable and `content` as len and sha256. Results show `result_chars` 12 and 0. Error record shows `error_chars` 39 with no text. `sk-FAKE` absent. Verify `ok`. |
| 12 | lesson.md, section 6, `RedactFilter` (line 565) and lab bonus (line 403), as `filter_demo.py` | OFFLINE | PASS | Output: `user jo.fake@example.test failed login` then `user [EMAIL] failed login`. |
| 13 | exercise.md, check kit `check_audit.py` (line 66) | OFFLINE | PASS | 14 of 14 PASS. |
| 14 | solution.md, Part 1, `audit_trail.py` (line 15) | OFFLINE | PASS | Imported and exercised by sample 13 (14 of 14 PASS). |
| 15 | solution.md, Part 1, `demo.py` (line 150) | OFFLINE | PASS | Output matches the exercise's expected lines: `toolu_1` lookup, `toolu_2` granted, `toolu_3` refused, `toolu_4` timeout, then `verify: ok`. `grep -c` finds 0 for the fake email and 0 for `sk-FAKE`. A second run also prints `verify: ok`. |
| 16 | debug.md, `buggy_audit.py` (line 21) | OFFLINE | PASS | Runs. All three stated symptoms reproduce (see sample 17). |
| 17 | debug.md, `repro_debug.py` (line 80), scenarios 1, 2, 3 | OFFLINE | PASS | Buggy version: S1 `fake token in file: True`, `fake email in file: True`. S2 `decision: deny` and a timeout record naming `p_demo00000001`. S3 `decision: allow` and `the refund would run: True`. All three match the symptoms. |
| 18 | solution.md, fixed version (fragments at lines 254, 278, 297 applied to `buggy_audit.py`) | OFFLINE | PASS | The fixed `decide` was composed by hand from the fault 2 and fault 3 fragments. Fixed S1 `False` / `False`. Fixed S2 `decision: deny` with `approver` `none`. Fixed S3 `decision: deny` and `the refund would run: False`. Yes-approver check (timeout 1.0) returns `allow` and names the stand-in. |
| 19 | lab.md, Steps 9 and 10, `live_run.py` (line 419) with lesson Part 3 pasted | LIVE | SYNTAX OK | `py_compile` passed. Import names checked: `ClaudeAgentOptions`, `HookMatcher`, `ResultMessage`, `query` from `claude_agent_sdk`; `PermissionResultAllow`, `PermissionResultDeny` from `claude_agent_sdk.types`. All exist. NOT executed. Steps 9 and 10 (including the fail-closed and refusal runs) were not run. |

Totals: 19 samples. OFFLINE 18: 18 PASS, 0 FAIL, 0 SKIPPED. LIVE 1: 1 SYNTAX OK, 0 FAIL, 0 SKIPPED.

Samples that are fragments applied to a file (lab edits to `audit.py` at lines 67 and 73, the `verify_audit.py` last-line change at line 242, the bonus at line 403, the fail-closed line at line 519) were applied as the text says and counted inside the sample they change, not as separate samples. The lesson.md Part 3 `can_use_tool` is run through sample 8 (OFFLINE) and sample 19 (LIVE, syntax only).

## Failures

None. No sample failed to run, and no output differed from what the text promises.

## Observations (not failures)

A. Sample 5 (`try_injection.py`): the lab's `args_summary={"note": evil}` passes the raw text straight into the record, because the sample does not call `summarize()`. The injected text therefore appears readable in `args_summary`, as well as in `free_text`. The newline is still escaped, so the lab's stated outcome holds. The lab only calls `free_text` a deliberate mistake, so the readable `args_summary` may surprise a reader.

B. The lesson's `audit.py` and `verify_audit.py` run as written. Sample 6's verifier output (`ok`) depends on the file state left by earlier steps.

C. The lab's `sed -i ''` (macOS) was replaced by an equivalent `perl -pi` edit, because the sandbox has no `timeout` command. This does not change the result.

D. Scratch files that the lab does not name were also created in the work directory: `_audit_stage1_snapshot.py`, `audit_stage2.py`, `_leaky_snippet.py`, `gate_failclosed.py` and `lesson_raw/`. They are only in the work directory. Nothing in the lesson folder was changed except this file.
