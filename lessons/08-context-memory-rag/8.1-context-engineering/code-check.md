# Code check: 8.1 Context engineering

**Date:** 2026-11-27
**Python:** 3.12.13 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv`)
**Packages seen:** anthropic 2.14.0, claude_agent_sdk 0.2.189, pydantic 2.14.4, pytest 9.2.0. No package was missing, so nothing was skipped for that reason.
**Work folder (all OFFLINE runs):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_08-context-memory-rag_8.1-context-engineering/`
**Environment:** no `ANTHROPIC_API_KEY` set. No API calls were made.

**LIVE samples were not executed.** They need the Claude API or the Agent SDK. Only `py_compile` and name-import checks were run on them. The Agent SDK runs and API runs described in the lab and lesson are unverified.

## Summary

| Result | Rows (see table) | Count |
|---|---|---|
| OFFLINE, PASS | 1, 2, 3, 4, 5, 6, 7, 10, 12, 13 | 10 |
| OFFLINE, FAIL on purpose (broken debug code, symptoms confirmed) | 9, 11 | 2 |
| OFFLINE, covered by another row | 27, 28 | 2 |
| LIVE, SYNTAX OK (not executed) | 14, 15, 16, 18, 19, 20, 21, 22, 23, 24 | 10 |
| LIVE, not run (bash run commands) | 25, 26 | 2 |
| SKIPPED (fragment, text, or data, not runnable alone) | 8, 17, 29, 30, 31 | 5 |
| Unexpected FAIL | none | 0 |
| Missing package (SKIPPED for that reason) | none | 0 |

Unexpected failures: none. The broken debug code fails on purpose, and those FAIL lines are the symptoms the debug task asks you to find (listed below).

## Sample table

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 1, `make_logs.py` (line 71) | OFFLINE | PASS | Prints `wrote 5 files`. Log sizes 28,006 to 29,211 bytes, matching "roughly 28,000 to 30,000". |
| 2 | lesson.md, Part 1, measure each turn (line 484) | OFFLINE | PASS | Fragment (constant and `context_tokens`). Executed as a module, no output expected. |
| 3 | lesson.md, Part 2, trim at source (line 514) | OFFLINE | PASS | `list_logs()` returns 5 files. `read_log('db-2.log', 'ERROR')` returns 3 matching lines, as the lab describes. |
| 4 | exercise.md, check kit part 1, `ctx_fake.py` (line 141) | OFFLINE | PASS | Imports cleanly. |
| 5 | exercise.md, check kit part 2, `check_offline.py` (line 241), against solution.md Part A `ticket_agent.py` (solution.md line 15, with starter data from exercise.md line 27) | OFFLINE | PASS | 27 of 27 checks PASS. |
| 6 | Same check, against the Part A2 edited `ticket_agent.py` | OFFLINE | PASS | Part A2 edits applied (see note A2 below). 27 of 27 PASS. |
| 7 | exercise.md, Part B `check_notes.py` (line 453), against solution.md `session_agent.py` (line 234) and the Part A2 `ticket_agent.py` | OFFLINE | PASS | 29 of 29 checks PASS. |
| 8 | solution.md, Part A2 `run_agent`/`compact` snippet (line 198) | SKIPPED | n/a | Partial snippet with `# ... unchanged`. Applied by hand as six string edits (see note A2). |
| 9 | debug.md, `docs_agent.py` (line 24) with `check_debug.py` (line 159), as written | OFFLINE | FAIL (expected) | Four labels FAIL. This is the intended symptom set. See "Expected FAILs". |
| 10 | debug.md, `docs_agent.py` with the four solution.md fixes for Faults 1 to 3 applied, `check_debug.py` unchanged | OFFLINE | PASS | 4 of 4 labels PASS. Faults 1, 2 and 3 from solution.md, applied as text replacements. |
| 11 | debug.md, `notes_debug.py` (line 247) with `check_notes_debug.py` (line 274), as written | OFFLINE | FAIL (expected) | 1 of 2 labels FAILs (`only passes may change`). This is symptom 4. |
| 12 | Same, with the Fault 4 fix from solution.md applied | OFFLINE | PASS | 2 of 2 labels PASS. |
| 13 | exercise.md, `check_offline.py` run command (line 366) | OFFLINE | PASS | Same run as row 5. |
| 14 | lab.md, Step 2, `log_agent.py` (line 123) | LIVE | SYNTAX OK | Calls the API at run time. Not executed. |
| 15 | lab.md, Step 4, `count_upfront.py` (line 309) | LIVE | SYNTAX OK | Calls `count_tokens`. Not executed. |
| 16 | lab.md, Step 6, `compact_demo.py` (line 412) | LIVE | SYNTAX OK | Calls the API. Not executed. |
| 17 | lab.md, Step 7 and Step 8 single-line edits (lines 477, 489) | SKIPPED | n/a | Single-line edits to row 16. Not runnable alone. |
| 18 | lab.md, Step 11, `rot_probe.py` (line 604) | LIVE | SYNTAX OK | Calls the API. Not executed. |
| 19 | lab.md, Step 13, `notes_agent.py` (line 688) | LIVE | SYNTAX OK | Calls the API. Not executed. |
| 20 | lab.md, Step 14, `sdk_subagent.py` (line 872) | LIVE | SYNTAX OK | Agent SDK run. Not executed. |
| 21 | lesson.md, Part 3 API snippet, `context_management` call (line 553) | LIVE | SYNTAX OK | Top-level fragment. Compiles; not run. |
| 22 | lesson.md, Part 4, compact script (line 592) | LIVE | SYNTAX OK | Calls the API. Not executed. |
| 23 | lesson.md, Part 5, Agent SDK agent (line 668) | LIVE | SYNTAX OK | Agent SDK run. Not executed. |
| 24 | lesson.md, Part 6, subagent (line 721) | LIVE | SYNTAX OK | Agent SDK run. Not executed. |
| 25 | exercise.md, "Check 3 — two real runs" bash commands (lines 381 and 387) | LIVE | SKIPPED (not run) | Needs the API. Listed for completeness. |
| 26 | exercise.md, Part B `notes` run commands and lab.md, Steps 13 and 14 bash (lines 837 to 933) | LIVE | SKIPPED (not run) | Need the API or the Agent SDK. |
| 27 | solution.md, `session_agent.py` used in row 7 | OFFLINE | PASS | Covered by row 7. |
| 28 | solution.md, `ticket_agent.py` Part A used in row 5 | OFFLINE | PASS | Covered by row 5. |
| 29 | solution.md, Part A2 `docs_read` / compact snippet fragments (lines 416, 440, 470) | SKIPPED | n/a | Replacement fragments. Applied by text patch in rows 10 and 12. |
| 30 | exercise.md, Part B `research` tool description (line 416) | SKIPPED | n/a | Text signature, not code. |
| 31 | Remaining `text`, `json`, `markdown` and `mermaid` blocks (lab.md line 234, lesson.md lines 366 to 448, 652, 768) | SKIPPED | n/a | Output, diagrams or data. Not Python. |

Note A2: The exercise Part A2 is a set of edits to `ticket_agent.py`, not a full file. These six edits were applied to the file from row 5 in the work folder:
1. `compact` takes `tools` as a parameter.
2. `compact` sends `tools=tools`.
3. `run_agent` takes `tools=None, runner=None` and sets their defaults.
4. `run_agent` sends `tools=tools`.
5. The tool loop calls `runner(...)` instead of `run_tool(...)`.
6. `run_agent` calls `compact(client, messages, tools)`.

## Expected FAILs (debug task symptoms reproduced)

These FAILs are the symptoms the debug task describes, so they count as confirmed, not as errors in the content.

**Row 9.** Command:
```
cd .../work/lessons_08-context-memory-rag_8.1-context-engineering && .../.venv/bin/python check_debug.py
```
Output (first lines):
```
S1 true total per request: [65, 214, 363, 512, 661, 810, 959, 1108, 1257]
S1 what the agent printed: ['turn 1: 53 tokens, 18% of budget, stop_reason=tool_use', ...]
S1 first over budget at request 2 ; first compaction request at None
FAIL  S1 compaction starts right after the first over-budget response
S2 answer: CRASH: Simulated 400 invalid_request_error: prompt is too long (6607 estimated tokens)
S2 largest tool_result sent, in characters: 3060
FAIL  S2 the run finishes
S3 answer: I do not see any task. What would you like me to do?
S3 compaction requests: 1
FAIL  S3 the run finishes with the scripted answer
FAIL  S3 at least one compaction produced a real summary
```
Likely causes, from the code in `docs_agent.py`:
- S1: `context_tokens` counts only `input_tokens` and `output_tokens`. Cache-read and cache-creation tokens are dropped. This is Fault 1.
- S2: `docs_read` returns the whole 3,000-character guide, so the history grows past the window. This is Fault 2.
- S3: `COMPACT_MAX_TOKENS = 300` cuts the summary, and `compact` never checks `stop_reason`. This is Fault 3.

**Row 11.** Command:
```
cd .../work/lessons_08-context-memory-rag_8.1-context-engineering && .../.venv/bin/python check_notes_debug.py
```
Output:
```
entry 0 before: {'category': 'diagnosis', 'description': 'Find the ticket', 'steps': ['Do it', 'Test it'], 'passes': False}
entry 0 after : {'category': 'diagnosis', 'description': 'Everything works', 'steps': [], 'passes': True}
FAIL  only passes may change
PASS  a plain passes update still works
```
Likely cause: `update_feature` uses `entries[index].update(changes)`, so any key the model sends is written. This is Fault 4.

## Other observations

- Every OFFLINE sample ran with no network and no key. None needed the API.
- `check_debug.py` and `check_notes_debug.py` print PASS/FAIL labels and do not call `sys.exit` on failure. Read the labels, not the exit status.
- Several LIVE scripts create `anthropic.Anthropic()` at import time. They will fail without `ANTHROPIC_API_KEY`. That is expected, and they were not run.
- The fixed debug version and the Part A2 `ticket_agent.py` are rebuilt copies in the work folder. The lesson files were not edited.
- Names checked for LIVE imports, all present in the installed packages: `anthropic.Anthropic`, `anthropic.resources.messages.Messages.create` and `.count_tokens`, `anthropic.resources.beta.messages.Messages.create`, `claude_agent_sdk.query`, `ClaudeAgentOptions` (with the kwargs `allowed_tools`, `agents`, `permission_mode`, `max_turns`, `max_budget_usd`, `setting_sources`), `AgentDefinition`, `ResultMessage`, `SystemMessage`.
- No file in the lesson folder was edited, except this file.
