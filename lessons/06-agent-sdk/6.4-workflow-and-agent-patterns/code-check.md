# 6.4 code check

**Date:** 2026-11-27
**Folder checked:** /Users/coschool/Documents/Agentic_AI_engg/lessons/06-agent-sdk/6.4-workflow-and-agent-patterns/
**Python:** 3.12.13 (scratch venv)
**Packages:** claude-agent-sdk 0.2.189, anthropic 2.14.0, pydantic 2.14.4
**Work folder (copies of the code, nothing in the lesson folder was edited):** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_06-agent-sdk_6.4-workflow-and-agent-patterns/

**LIVE samples were not executed.** Every sample that needs the Claude API, Claude Code or a cloud account was only checked with py_compile and an import-name check. No ANTHROPIC_API_KEY is set, and no real model call was made.

## Results

| # | Source (file and section) | Sample file in work folder | Type | Result |
|---|---|---|---|---|
| 1 | lab.md, Step 0, make_tickets.py | lab/make_tickets.py | OFFLINE | PASS (prints "Tickets ready", exit 0) |
| 2 | lab.md, Steps 1-13 helper code, assembled as triage_lib.py (blocks of Steps 1, 2, 5, 8, 9, 10, 11, 13) | lab/triage_lib.py | OFFLINE | PASS (imports cleanly; code_check checks below) |
| 3 | exercise.md, Part 1 kit, fake_runner.py and check_offline.py, run against solution.md Part 1 reference bug_pipeline.py | exercise/check_offline.py | OFFLINE | PASS (17 of 17) |
| 4 | exercise.md, Part 2 kit, check_part2.py, run against solution.md Part 3 reference plan_reflect.py | exercise/check_part2.py | OFFLINE | PASS (16 of 16) |
| 5 | debug.md, buggy_pipeline.py and repro.py, scenario 1 | debug/repro.py 1 | OFFLINE | PASS (matches the "as given" row: note "Which product...", /bin/zsh.0600 reported and actual, 3 requests) |
| 6 | debug.md, scenario 2 | debug/repro.py 2 | OFFLINE | PASS (matches: note None, reported /bin/zsh.0000, actual /bin/zsh.0700, 1 request) |
| 7 | debug.md, scenario 3 | debug/repro.py 3 | OFFLINE | PASS (matches: RuntimeError "Simulated runaway: 50 model calls in one run") |
| 8 | solution.md Part 2, the three fixes applied to buggy_pipeline.py, scenario 1 | debug_fixed/repro.py 1 | OFFLINE | PASS (note "Orbit now supports dark mode.", /bin/zsh.0600 = /bin/zsh.0600, 3 requests) |
| 9 | solution.md Part 2, fixed version, scenario 2 | debug_fixed/repro.py 2 | OFFLINE | PASS (note None, /bin/zsh.0700 = /bin/zsh.0700, 1 request) |
| 10 | solution.md Part 2, fixed version, scenario 3 | debug_fixed/repro.py 3 | OFFLINE | PASS (note None, no traceback, 7 requests, /bin/zsh.1600 = /bin/zsh.1600) |
| 11 | lab.md, Step 1, step1.py | lab/step1.py | LIVE | SYNTAX OK, names OK |
| 12 | lab.md, Step 2, step2.py | lab/step2.py | LIVE | SYNTAX OK, names OK |
| 13 | lab.md, Step 3, step3.py | lab/step3.py | LIVE | SYNTAX OK, names OK |
| 14 | lab.md, Step 4, step4.py | lab/step4.py | LIVE | SYNTAX OK, names OK |
| 15 | lab.md, Step 5, step5.py | lab/step5.py | LIVE | SYNTAX OK, names OK |
| 16 | lab.md, Step 6, step6.py | lab/step6.py | LIVE | SYNTAX OK, names OK |
| 17 | lab.md, Step 7, step7.py | lab/step7.py | LIVE | SYNTAX OK, names OK |
| 18 | lab.md, Step 8, step8.py | lab/step8.py | LIVE | SYNTAX OK, names OK |
| 19 | lab.md, Step 9, step9.py | lab/step9.py | LIVE | SYNTAX OK, names OK |
| 20 | lab.md, Step 10, step10.py | lab/step10.py | LIVE | SYNTAX OK, names OK |
| 21 | lab.md, Step 11, step11.py | lab/step11.py | LIVE | SYNTAX OK, names OK |
| 22 | lab.md, Step 12a, step12.py (todo tools, needs Claude Code) | lab/step12.py | LIVE | SYNTAX OK, names OK |
| 23 | lab.md, Step 12b, step12b.py (plan mode, needs Claude Code) | lab/step12b.py | LIVE | SYNTAX OK, names OK |
| 24 | lab.md, Step 13, step13.py | lab/step13.py | LIVE | SYNTAX OK, names OK |
| 25 | lesson.md, Part 1 (run_step, cost_of) | lesson_snips/lesson_part1.py | LIVE | SYNTAX OK, names OK |
| 26 | lesson.md, Part 2 (fixed_workflow) | lesson_snips/lesson_part2.py | LIVE | SYNTAX OK, names OK |
| 27 | lesson.md, Part 3 (agent_version and comparison) | lesson_snips/lesson_part3.py | LIVE | SYNTAX OK, names OK |
| 28 | lesson.md, Routing fragment | lesson_snips/lesson_prompts.py | LIVE | SYNTAX OK, names OK |
| 29 | lesson.md, Parallel fragment | lesson_snips/lesson_parallel.py | LIVE | SYNTAX OK, names OK |
| 30 | lesson.md, Checker fragment | lesson_snips/lesson_verdict.py | LIVE | SYNTAX OK, names OK |
| 31 | lesson.md, Plan fragment | lesson_snips/lesson_plan.py | LIVE | SYNTAX OK, names OK |
| 32 | lesson.md, Watch the agent's own plan | lesson_snips/lesson_watch.py | LIVE | SYNTAX OK, names OK |
| 33 | lesson.md, Reflection with code check | lesson_snips/lesson_codecheck.py | LIVE | SYNTAX OK, names OK |
| 34 | exercise.md, Optional real run | exercise/real_run.py | LIVE | SYNTAX OK, names OK (needs bug_pipeline.py and triage_lib.py beside it) |

Samples 11 to 34 are LIVE. Each one was only py_compiled and had its imported names checked against claude_agent_sdk, pydantic, triage_lib and bug_pipeline. Sample 2 counts as OFFLINE because importing it makes no call.

## Other checks

- ClaudeAgentOptions accepts the option sets the lab uses (model, max_turns, max_budget_usd, allowed_tools, output_format, permission_mode, env). Checked by constructing the object only; no call was made.
- ClaudeSDKClient has query, receive_response and set_permission_mode (used by Step 12b).
- Lab Step 13 claim, checked offline on triage_lib.code_check: a reply that says "refund" is flagged even when it denies one ("I cannot promise a refund." gives "mentions a refund"). A 3-sentence reply with "12.00" in it is flagged as "more than three sentences", because the split on periods counts the decimal point. The lesson's warning about this holds.
- solution.md fragments (the three fixes for the debug task) were applied to a copy of buggy_pipeline.py by exact string replacement, each matched once. They are not counted as separate samples.

## Failures

None. Nothing in the lesson's code failed to run or to compile.

Two problems came up during the check, and both were in my harness, not in the lesson. Neither is counted as a failure:
- The Step 0 block in lab.md is indented three spaces inside a numbered list. Copied raw from the markdown, it gives IndentationError. Dedenting it makes make_tickets.py run. A learner who copies from a rendered page will not hit this.
- No live sample was run, so the lab's real behaviour (model output, cost estimates, turn counts, the Step 12 file writes) is still unverified.

## Not verified

- All 24 LIVE samples: not executed. Syntax and imported names only.
- The cost figures and turn counts in the lab tables: not produced, because nothing was run against the API.

## Deepening run (2026-11-27)

**Scope:** the 22 Python code blocks under headings that contain "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. Code blocks named as failures in this file: none (the earlier "Failures" section says None). The lesson folder was not edited except this file.
**Python:** 3.12.13 (scratch venv). The `anthropic` and `claude_agent_sdk` imports succeeded. No package was installed.
**Work folder (copies of the code, one folder per sample):** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.4/runs/
**Machine-readable results:** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.4/_extract/results.json

**LIVE samples were not executed.** Samples that call the Claude API were only checked with py_compile. No API key was used and no model call was made. No sample bound a port, and each run had a 60 second limit.

### Counts

| Measure | Count |
|---|---|
| Deepening Python blocks found | 22 |
| Run offline | 16 |
| Run offline and PASS | 16 |
| Run offline and FAIL | 0 |
| NOT RUN (live API or skeleton), py_compile only | 6 |
| Check-kit checks (check_part3.py against the solution reference) | 31 of 31 passed |
| Debug Part B scenarios as given (broken, match the text) | 3 of 3 |
| Debug Part B scenarios after the solution fixes | 3 of 3 |

Blocks 5, 7 and 17 are imported by other samples and count as run through those samples. Blocks 18, 19 and 20 are fix fragments. They were applied by exact replacement to a copy of buggy_guard.py, and the three scenarios were then run.

### Sample results

| # | Source (file:line, heading) | Sample folder (under runs/) | Type | Result |
|---|---|---|---|---|
| 1 | lesson.md:782, Fixed workflow on the Client SDK | lesson_3.10_fixed_workflow_client_sdk/ | LIVE | NOT RUN, py_compile OK |
| 2 | lesson.md:841, Voting and a parallel guardrail | lesson_3.12_voting_async/ | LIVE | NOT RUN, py_compile OK |
| 3 | lesson.md:889, Retries, timeouts and an overall deadline | lesson_3.16_retries_timeouts/ | LIVE | NOT RUN, py_compile OK |
| 4 | lesson.md:935, Timing TTFT on a workflow step | lesson_3.18_ttft_stream/ | LIVE | NOT RUN, py_compile OK |
| 5 | lesson.md:978, A custom tool for the agent arm | lesson_3.15_tool_wiring_agent_sdk/ | OFFLINE | PASS (runs silently, exit 0) |
| 6 | lab.md:1067, Step 14, client_workflow.py | lab14_client_workflow/ | OFFLINE | PASS (import OK) |
| 7 | lab.md:1124, Step 14, step14.py | lab14_client_workflow/ | OFFLINE | PASS (8 lines match, cost $0.002790) |
| 8 | lab.md:1205, Step 15, patterns_lib.py | lab15_patterns_vote_guard/ | OFFLINE | PASS (run via sample 9) |
| 9 | lab.md:1236, Step 15, step15.py | lab15_patterns_vote_guard/ | OFFLINE | PASS (8 lines match exactly) |
| 10 | lab.md:1333, Step 16, step16.py | lab16_timeouts_retries_side_effects/ | OFFLINE | PASS (9 lines match) |
| 11 | lab.md:1471, Step 16, optional live variant | lab16_optional_live_variant/ | LIVE | NOT RUN, py_compile OK |
| 12 | lab.md:1490, Step 17, step17.py | lab17_paired_stats/ | OFFLINE | PASS (4 lines match) |
| 13 | lab.md:1555, Step 18, step18.py | lab18_ttft_wall/ | OFFLINE | PASS (2 lines match) |
| 14 | lab.md:1605, Step 19, step19.py | lab19_tool_inputs/ | OFFLINE | PASS (6 lines match) |
| 15 | exercise.md:788, Part 3 check kit, check_part3.py | exercise3_check_kit_vs_reference/ | OFFLINE | PASS, 31 of 31 (run against sample 16) |
| 16 | solution.md:391, Part 3 reference, robust_router.py | exercise3_check_kit_vs_reference/ | OFFLINE | PASS, all 31 checks pass (the text said "read by hand, not run") |
| 17 | debug.md:208, Part B buggy_guard.py | debugB_as_given/ | OFFLINE | PASS (as given, matches the text) |
| 18 | debug.md:253, Part B repro_b.py, scenario 1 | debugB_as_given/ | OFFLINE | PASS (broken as described: billing line, then KeyError 'Billing issue') |
| 19 | debug.md:253, Part B repro_b.py, scenario 2 | debugB_as_given/ | OFFLINE | PASS (decision: yes) |
| 20 | debug.md:253, Part B repro_b.py, scenario 3 | debugB_as_given/ | OFFLINE | PASS (released: Sorry..., log answer finished) |
| 21 | solution.md:556, fix fragment 1, pick() | debugB_fixed_from_solution/ | OFFLINE | PASS (applied; scenario 1 matches the fixed output) |
| 22 | solution.md:569, fix fragment 2, decide() | debugB_fixed_from_solution/ | OFFLINE | PASS (applied; scenario 2 gives no_majority) |
| 23 | solution.md:584, fix fragment 3, guarded_answer | debugB_fixed_from_solution/ | OFFLINE | PASS (applied; scenario 3 gives released None, answer cancelled) |
| 24 | cheatsheet.md:102, Client SDK skeleton | cheatsheet_client_sdk_skeleton/ | SKELETON | NOT RUN, py_compile OK (uses `client` and `...` placeholders, so it cannot run as written) |

The table has 24 rows because the 22 blocks include blocks that feed others, and rows 15 and 16 both come from the check kit run. Rows 8 and 9 use the same folder. Row 17 to 20 come from one folder.

### Failures

| Sample | Where | Error | Likely cause |
|---|---|---|---|
| None | | | No sample failed |

### Could not run or not verified

- All 6 LIVE and SKELETON samples (rows 1 to 4, 11, 24): py_compile only. The lab's live timeout probe (row 11) was not run, so the claim that it prints `APITimeoutError True` is not verified.
- Step 14 cost ($0.002790) and the other cost figures are from the offline stand-in and the price table in the text. They were not checked against any real invoice.
- Step 15 and step 18 times were compared exactly. Both matched, so no tolerance was needed.
- The debug fixes (rows 21 to 23) were applied by exact replacement in a scratch copy. The lesson folder's `buggy_guard.py` was not edited.
