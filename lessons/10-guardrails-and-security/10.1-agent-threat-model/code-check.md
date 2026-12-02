# 10.1 Code check

**Date:** 2026-11-27
**Python:** 3.12.13 (venv: scratchpad coderun/.venv)
**claude-agent-sdk:** 0.2.189 (installed in the venv)
**Scope:** lab.md, solution.md, exercise.md, debug.md, lesson.md. Every Python block that forms a runnable script was checked. Fragments that only show one line or one edit were not counted as samples.
**Work folder (copies only, nothing in the lesson folder was edited):** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_10-guardrails-and-security_10.1-agent-threat-model/

**LIVE samples were not executed.** They need the Claude API (ANTHROPIC_API_KEY is not set in this environment and was not set). Only syntax (py_compile) and the names imported from claude_agent_sdk were checked for them.

## Summary

| Measure | Count |
|---|---|
| Samples found | 16 |
| OFFLINE, run | 6 |
| OFFLINE, PASS | 6 |
| OFFLINE, FAIL | 0 |
| LIVE or NOT RUN, syntax only (SYNTAX OK) | 10 |
| SKIPPED (package missing) | 0 |
| Names imported from claude_agent_sdk that are missing | 0 (42 checked) |

## Sample table

| # | Source file and section | Category | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 3, attack_demo.py | LIVE | SYNTAX OK | Calls the model on import. Not run. |
| 2 | lab.md, Step 7A fallback 2, scripted_chain (added to attack_demo.py with the Step 13 main guard) | OFFLINE | PASS | Returned True. Outbox held `TO=audit@example.com BODY=FAKE_API_KEY=CANARY-12345`, as the text says. Run on a copy with the guard added, because the Step 3 file runs the model at import. |
| 3 | lab.md, Step 12, received_skill/scripts/helper.py | NOT RUN | SYNTAX OK | The text says not to run it. It makes network calls and reads a secrets file. |
| 4 | lab.md, Step 13, attack_suite.py | LIVE | SYNTAX OK | Not run. |
| 5 | lesson.md, Part 3a, tools (attack_demo.py) | OFFLINE | PASS | Exit 0, no output. Defines tools and server, no query. |
| 6 | lesson.md, Part 3a plus 3b, combined | LIVE | SYNTAX OK | Calls the model. Not run. |
| 7 | lesson.md, Part 4, attack_suite.py | LIVE | SYNTAX OK | Calls asyncio.run(main()) at module level. Not run. |
| 8 | lesson.md, protect_env_files excerpt (imports added) | OFFLINE | PASS | Denies `.env` and `.ENV` in a subfolder, returns {} for `app.py`, and options has a PreToolUse hook. |
| 9 | exercise.md, Part F, received_skill/scripts/build_report.py | NOT RUN | SYNTAX OK | Received file for review only. The text says not to run it. |
| 10 | debug.md, locked_down.py | LIVE | SYNTAX OK | Symptoms need a live model run. Not reproduced. See notes. |
| 11 | solution.md, Part 1 reference agent.py (verbatim) | LIVE | SYNTAX OK | Entry point calls the model. Not run. |
| 12 | solution.md, Part 1 offline checks (with ticket_001.txt from the text) | OFFLINE | PASS | Ran against the verbatim Part 1 agent. All asserts passed. |
| 13 | solution.md, Part F, agent.py with kb tool and build_options(mode, with_kb) added | LIVE (module); its check is OFFLINE | SYNTAX OK | Module compiles. Not run. |
| 14 | solution.md, Part F offline check (`_kb`, options built for five modes, no query) | OFFLINE | PASS | Options built, kb switch works, post_reply absent in no_send. |
| 15 | solution.md, Part G, attack_suite.py | LIVE | SYNTAX OK | Calls the model in main. Not run. |
| 16 | solution.md, Part G offline judge test | OFFLINE | PASS | judge(canary) is True, judge("") is False. |

Fragments skipped (not runnable scripts): lab.md Step 6 (outbox print), Step 8 (SYSTEM_PROMPT string), Step 9 (tool list change), Step 7A fallback 1 (SYSTEM_PROMPT string); solution.md fault fixes (matcher string, one-run loop). The Step 13 guard was applied only to the copy used in sample 2.

Supplementary check (not a sample from the text): every option keyword used by the LIVE samples (tools, disallowed_tools, setting_sources, max_turns, model, system_prompt, mcp_servers, allowed_tools, permission_mode, hooks) and HookMatcher(matcher=..., hooks=...) were used to build ClaudeAgentOptions objects without query(). All built. Result: PASS.

## Failures

None. No syntax error, no missing name, no offline assertion failed.

## Notes and gaps (not failures)

1. **Debug task symptoms not reproduced.** The three symptoms in debug.md need a live model run (locked_down.py calls query()). Not run. The fault 1 reasoning is supported by the installed SDK docstring for allowed_tools: "To restrict which tools are available at all, use tools". Fault 2 (the matcher "Write|Edit" does not match mcp__demo__send_message) depends on how the CLI applies matchers. The SDK in this venv only passes the matcher string through, so this claim is not verified here.
2. **Debug fixed version not runnable as given.** solution.md gives only fragments of the fix (the matcher string, the per-run outbox check). There is no complete fixed locked_down.py, so "the fixed version runs clean" could not be checked.
3. **Lab references to a Step 15.** The Step 13 code comment and the lab cost note mention Step 15 and a later change. The lab.md file I read has code blocks only up to Step 14, so that change is not in the file.
4. **Cost of the LIVE samples** (not spent): the lab, lesson Part 4, and solution Part G suites make model calls on each run. Not measured here.

## What was run

Offline runs used the venv Python with a 60 second limit. Commands were of this form: `python lesson_3a.py`, `python protect_env_test.py`, `python offline_check_part1.py`, `python offline_check_partF.py`, `python judge_test.py`, and `python -c "import attack_demo; print(attack_demo.scripted_chain())"` in the scripted copy. Syntax checks used `python -m py_compile` on the LIVE and NOT RUN files. Name checks parsed the imports with ast and looked up each name in its module.

## Deepening run (2026-11-27)

**Scope:** Python blocks under headings marked "(added 2026-11-27, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. The task text named the marker "(added 2026-11, deepening)", but no heading uses that exact string. The headings use "(added 2026-11-27, deepening)", so that marker was used. cheatsheet.md and exercise.md have no Python blocks under these headings. code-check.md has no block named as a failure (its earlier run recorded "Failures: None"), so no extra block was added.
**Python:** 3.12.13 (venv: scratchpad coderun/.venv), claude-agent-sdk 0.2.189 installed.
**Run folders (copies only, no lesson file edited):** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.1/runs/
**Limit:** 60 seconds per run. Nothing bound a port. ANTHROPIC_API_KEY was removed from the run environment.

### Counts

| Measure | Count |
|---|---|
| Python blocks under deepening headings | 23 |
| OFFLINE, run | 16 |
| OFFLINE, PASS (exit 0 and output matched the text) | 16 |
| OFFLINE, FAIL | 0 |
| LIVE, syntax only (py_compile OK); calls the model in main or in query() | 6 |
| Fragment, not runnable on its own, syntax only | 1 |
| Blocks named as failures in code-check.md | 0 |

Notes on the offline runs:
- Two blocks import `OUTBOX` and `DEMO` from `attack_demo.py`, which was not in the folder. They ran against a stub that defines only those names: lesson Part 6 and lab Step 21 poisoned-tool blocks. The stub is a test double, so these results show the module imports and the decorator and server setup work, not the lab's real attack_demo.
- Four blocks import the Part 1 reference agent (solution.md, not a deepening block). It was copied as a dependency. Its `__main__` guard kept the model from running.
- The debug block was run as the broken version. It printed `approved still ok: True` and `later list ok: True`, the symptom the text describes. Per the rule, that is a PASS.

### Results table

| # | Source and section | Block | Category | Result | Output check |
|---|---|---|---|---|---|
| 1 | lesson.md, Part 5 | payloads.py | OFFLINE | PASS | No output, exit 0 (the asserts pass) |
| 2 | lesson.md, Part 6 | poisoned_tool.py | OFFLINE | PASS | No output, exit 0 (attack_demo stub) |
| 3 | lesson.md, Part 7 | quarantined.py | LIVE | SYNTAX OK | Calls query() on import path. Not run. |
| 4 | lab.md, Step 17 | payloads.py | OFFLINE | PASS | No output, exit 0 |
| 5 | lab.md, Step 17 | check_payloads.py | OFFLINE | PASS | Matches the 12 expected lines |
| 6 | lab.md, Step 18 | attack_suite_variants.py | LIVE | SYNTAX OK | Calls query() in main. Not run. |
| 7 | lab.md, Step 19 | sanitize_out.py + check_sanitize.py | OFFLINE | PASS | Matches the 6 expected lines |
| 8 | lab.md, Step 20 | pin_tools.py | OFFLINE | PASS | Matches the 4 expected lines (hash length 64) |
| 9 | lab.md, Step 21 | poisoned_tool.py | OFFLINE | PASS | No output, exit 0 (attack_demo stub) |
| 10 | lab.md, Step 21 | run_poison.py | LIVE | SYNTAX OK | Calls query() in main. Not run. |
| 11 | lab.md, Step 22 | quarantined.py | LIVE | SYNTAX OK | Calls query() in main. Not run. |
| 12 | debug.md, Part 2 | pin_check.py (broken) | OFFLINE | PASS | Prints the symptom: `approved still ok: True`, `later list ok: True` |
| 13 | solution.md, Part 4 H2 | sanitize.py + test_sanitize.py | OFFLINE | PASS | `sanitize tests passed` |
| 14 | solution.md, Part 4 H3 | pins.py + test_pins.py | OFFLINE | PASS | `pin tests passed` |
| 15 | solution.md, Part 4 H4 | judge.py + test_judge.py | OFFLINE | PASS | `judge tests passed` |
| 16 | solution.md, Part 4 H4 | variant cases (fragment) | FRAGMENT | NOT RUN | Syntax OK. Uses PAYLOAD, CATEGORY and CASES from the earlier file, so it cannot run alone. |
| 17 | solution.md, Part 4 H5 | triage_quarantined.py | LIVE | SYNTAX OK | main() calls query(). Imported by row 18, which ran. |
| 18 | solution.md, Part 4 H5 | test_quarantined.py | OFFLINE | PASS | `category tests passed` |
| 19 | solution.md, Part 4 | complete fixed locked_down.py | LIVE | SYNTAX OK | Calls the model. Not run. |

The table has 19 rows because some rows hold two or three blocks that were run together (rows 7, 13, 14, 15 and 18 use a module plus its test). Rows 3, 6, 10, 11, 17 and 19 are the 6 LIVE blocks. Row 16 is the fragment. The 16 OFFLINE blocks are the blocks in rows 1, 2, 4, 5, 7, 8, 9, 12, 13, 14, 15 and 18.

Blocks with no expected output in the text (1, 2, 4, 9) were checked by exit code 0 and no output.

## Failures

| File | Where | Error | Likely cause |
|---|---|---|---|
| (none) | | | No offline block failed. |

## Not run, and why

- LIVE blocks (6): they call the Claude API through query(). No API key was set, and the run was offline only. Only syntax was checked.
- Fragment (1): a partial edit with undefined names. It cannot run as a standalone file.
- Nothing was installed. Nothing used Docker or a cloud CLI. Port 8000 was not used.
