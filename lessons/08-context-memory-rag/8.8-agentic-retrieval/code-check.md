# Code check: 8.8 Agentic retrieval

- Date: 2026-11-27
- Python: 3.12.13 (checker virtual environment), claude-agent-sdk 0.2.189
- Work folder (scratch copies, nothing in this lesson folder was edited): `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_08-context-memory-rag_8.8-agentic-retrieval/`
- Every run was made with no network calls and no API key. No API calls were made by any sample that ran.

**LIVE samples were not executed.** They call the Claude API through the Agent SDK, which costs money, so they were only checked with `py_compile` and by confirming that every name they import from `claude_agent_sdk` exists. Their runtime behaviour is unverified.

## Results

| # | Source file and section | Class | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 1 `corpus.py` (with Step 1 test block) | OFFLINE | PASS | Six lines printed. `m2` returned `ship-02` and `refund-01` and missed `ship-03`, as the lab predicted. |
| 2 | lab.md, Step 2 `agent_tool.py` | OFFLINE | PASS | Import only; printed `server built`. |
| 3 | lab.md, Step 3 `first_run.py` | LIVE | SYNTAX OK | Not run. Imports `query`, `ClaudeAgentOptions`, `ResultMessage`: all exist. |
| 4 | lab.md, Step 4 `rag_compare.py` (first version) | LIVE | SYNTAX OK | Not run. |
| 5 | lab.md, Steps 8 and 9 composed into `rag_compare_full.py` (Step 4 head + Step 8 pipeline code + Step 9 `score`, `summarise`, `main`) | LIVE | SYNTAX OK | Not run. The composition is our assembly of the lab's pieces, not a file the lab gives as one unit. |
| 6 | lesson.md, Parts 1 to 3 composed into `agentic_search.py` | LIVE | SYNTAX OK | Not run. |
| 7 | exercise.md, Starter data `it_data.py` | OFFLINE | PASS | Imports; 6 chunks and 4 golden questions. |
| 8 | exercise.md, Check kit `check_offline.py` (checks 1 to 5) | OFFLINE | PASS | 46 PASS, 0 FAIL, exit 0. Run against the reference `harness.py` from solution.md Part 1, not against a student's file. |
| 9 | solution.md, Part 1 reference `harness.py` (module code) | OFFLINE | PASS | Exercised by row 8. |
| 10 | solution.md, Part 1 "Optional check 6 main (sketch)", appended to `harness.py` | LIVE | SYNTAX OK | Not run. Sits under `if __name__ == "__main__"`, so it does not run on import. |
| 11 | debug.md, `buggy_compare.py` | OFFLINE | PASS | Imports; exercised through `repro.py`. |
| 12 | debug.md, `repro.py` scenario 1 on buggy code | OFFLINE | PASS | Reproduces symptom 1: `rows: 3`, `capped` 0, `cost_usd` 0.02 (the capped run is dropped, so its cost is ignored). |
| 13 | debug.md, `repro.py` scenario 2 on buggy code | OFFLINE | PASS | Reproduces symptom 2 at the configuration level: `allowed_tools` is `mcp__docs__search`, the real tool is `search_docs`. The empty-`searches` part of symptom 2 cannot appear offline. |
| 14 | debug.md, `repro.py` scenario 3 on buggy code | OFFLINE | PASS | Reproduces symptom 3: pipeline gets 4 chunk ids, tool result has 2. |
| 15 | debug.md fixed version (three fixes from solution.md Part 2, applied to a copy), scenario 1 | OFFLINE | PASS | `rows: 3`, `capped` 1, `cost_usd` 0.04333, matching the expected output of about 0.0433. |
| 16 | Fixed version, scenario 2 | OFFLINE | PASS | `allowed_tools` is `mcp__docs__search_docs`. |
| 17 | Fixed version, scenario 3 | OFFLINE | PASS | Both systems see 2 chunks. |
| 18 | lab.md, Step 6 one-line fragment (`max_budget_usd=0.001`) | SKIPPED | n/a | Fragment, not a runnable script. |
| 19 | lab.md, Step 7 one-line fragment (`raise RuntimeError`) | SKIPPED | n/a | Fragment, not a runnable script. |
| 20 | lab.md, Optional own-data `my_data.py` | SKIPPED | n/a | Fragment; imports the learner's own modules (`my_8_6`, `my_8_7`), which do not exist here. |
| 21 | solution.md, fault fragments (5 short snippets, Part 2) | SKIPPED | n/a | Fragments. The fixes they describe were applied to the copy used for rows 15 to 17. |

## Counts

- Offline samples: 12 (rows 1, 2, 7, 8, 9, 11, 12, 13, 14, 15, 16, 17). Rows 9 and 11 are modules exercised through the commands for rows 8 and 12 to 14.
- Offline results: 12 PASS, 0 FAIL
- LIVE samples: 5 blocks syntax-checked (rows 3, 4, 5, 6, 10); 0 executed
- Skipped: 4 table rows (18 to 21), covering 8 fragment snippets in total
- Package names: every name imported from `claude_agent_sdk` in the LIVE samples and the offline samples exists (checked by import). No `anthropic`, `mcp` or `pydantic` names are imported by these samples. No package was missing, so nothing was skipped for that reason.

## Failures

None. Every sample that was run passed, and every LIVE sample compiled.

## Observations (not failures)

- The lab's expected output for `corpus.py` matched: `m2` misses `ship-03` in the one-shot search.
- The debug repro outputs matched solution.md's expected values for the fixed version.
- The check kit's pass mark is met: every line starts with `PASS`.
- The exercise's check kit was run against the reference harness, not a learner's file. A learner's `harness.py` still needs its own run.
- Live behaviour (agent queries, cap handling, whether `error_max_turns` raises) is not verified by this check.

## Deepening run (2026-11-27)

- Scope: Python blocks under headings containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md, plus blocks named as failures in this file (the Failures section above says "None", so none were added).
- Python: 3.12.13, claude-agent-sdk 0.2.189 (same checker virtual environment as above).
- Work folder (scratch copies only, nothing in this lesson folder was edited except this file): `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/8.8/`
- Support files: `corpus.py` (the untagged Step 1 block of lab.md, which the Step 12 to 14 blocks import) and `harness_b.py` (the tagged Part 3 reference block of solution.md, which the Part B check kit imports). No API key was used and no live call was made.
- The debug task's Symptom 4 (`error_max_turns` on the real SDK) is prose in debug.md under "## The symptoms", not a heading and not a Python block, so it has no block to run here. Its fix fragments in solution.md were run (rows 11 and 12).

### Counts

- Tagged Python blocks found: 13 (lesson.md 3, lab.md 6, exercise.md 1, solution.md 3). debug.md and cheatsheet.md have no Python block under a tagged heading.
- Executed offline: 9. Exact output matched the text in 4 (lab Steps 11, 12, 13 Part A and 14). The Part B check kit printed 25 lines, all starting with `PASS`. Four others ran with exit 0 and no output as the text describes.
- Not run (py_compile only, counted under notRun): 4. Two are live or paid (lesson.md Part 4 trajectory snippet, lab Step 13 Part B). Two are fragments that depend on names from other snippets (lesson.md Part 4 filter snippet, lab Step 12 schema snippet, which the lab itself marks "Not run here").
- PASS: 9. FAIL: 0.

### Results

| # | Source | Block | Class | Result | Notes |
|---|---|---|---|---|---|
| 1 | lesson.md:492 | Part 4 filter snippet (`@tool`) | FRAGMENT | NOTRUN, py_compile OK | Uses names defined elsewhere in Part 4 (`tool`, `ToolAnnotations`, `retrieve`, `CHUNKS`, `SEARCH_LOG`). |
| 2 | lesson.md:529 | Part 4 `ask_with_trajectory` | LIVE | NOTRUN, py_compile OK | Calls `query()` (paid). Needs `docs_server` and `SYSTEM_PROMPT` from earlier snippets. |
| 3 | lesson.md:569 | `search_result` dict shape | OFFLINE | PASS | Exit 0, no output. |
| 4 | lab.md:558 | Step 11 `trajectory.py` | OFFLINE | PASS | 9 lines matched the "You should see" text exactly. |
| 5 | lab.md:641 | Step 12 `filtered_tool.py` | OFFLINE | PASS | 4 lines matched exactly. Uses lab Step 1 `corpus.py`. |
| 6 | lab.md:695 | Step 12 schema snippet | FRAGMENT | NOTRUN, py_compile OK | Marked "Not run here" in the lab. Needs `TOPICS`. |
| 7 | lab.md:713 | Step 13 Part A `poison_offline.py` | OFFLINE | PASS | 4 lines matched exactly. |
| 8 | lab.md:757 | Step 13 Part B `poison_run.py` | LIVE | NOTRUN, py_compile OK | Paid Agent SDK runs. Imports `rag_compare` and `agent_tool`, which the lab does not give in this block. |
| 9 | lab.md:823 | Step 14 `blocks_check.py` | OFFLINE | PASS | 2 lines matched exactly. |
| 10 | exercise.md:470 | Part B `check_part_b.py` | OFFLINE | PASS | 25 checks, all `PASS`, exit 0. Run against the reference `harness_b.py` from solution.md Part 3, not a learner's file. |
| 11 | solution.md:349 | Fault 4 broken `turn_budget` | OFFLINE | PASS | Exit 0, no output. |
| 12 | solution.md:360 | Fault 4 fixed `turn_budget` | OFFLINE | PASS | Exit 0, no output. |
| 13 | solution.md:384 | Part 3 reference `harness_b.py` | OFFLINE | PASS | Module import, exit 0. Exercised through row 10. |

### Failures

| Source | Block | Error | Likely cause |
|---|---|---|---|
| None | None | None | None |

### Not verified in this run

- Live behaviour: whether `error_max_turns` raises, whether the agent's searches and answer match the lesson, and the poisoned-chunk red-team results (rows 2 and 8). These call the paid API and were not run.
- The `ToolSearch` turn question in Step 11 (whether the real SDK spends a turn on it) is not checked offline.
