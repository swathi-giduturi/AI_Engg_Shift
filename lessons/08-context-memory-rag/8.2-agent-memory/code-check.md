# Code check — 8.2 Agent memory

- Date: 2026-11-27
- Python: 3.12.13 (venv: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv)
- Packages present and importable: anthropic 2.14.0, claude_agent_sdk 0.2.189, mcp, pydantic 2.14.4, pytest 9.2.0. None were installed or missing, so no sample was skipped.
- ANTHROPIC_API_KEY: not set in the environment, and not set by this check.
- Work folder (scratch copies only, nothing in the lesson folder was edited): /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_08-context-memory-rag_8.2-agent-memory/

**LIVE samples were not executed.** The seven LIVE samples below were only syntax-checked (py_compile) and had their imported names verified. No Claude API, Claude Agent SDK session, or other paid service was called.

## Results

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | debug.md, "The code" (buggy_memory.py) | OFFLINE | PASS | Module imported by repro.py; symptoms reproduced |
| 2 | debug.md, repro.py scenario 1 (`python repro.py 1`) | OFFLINE | PASS | Output matches "with the code as given" row: file created outside, `True` |
| 3 | debug.md, repro.py scenario 2 | OFFLINE | PASS | Output matches: `token text found on disk: True` |
| 4 | debug.md, repro.py scenario 3 | OFFLINE | PASS | Output matches: both replacements edit, both lines start with ACME |
| 5 | solution.md faults 1-3 applied to buggy_memory.py (fixed version, built by script into fixed_buggy_memory.py), repro.py scenario 1 | OFFLINE | PASS | `ERROR:` line and `file outside ... exists: False` |
| 6 | Same fixed version, repro.py scenario 2 | OFFLINE | PASS | `token text found on disk: False` |
| 7 | Same fixed version, repro.py scenario 3 | OFFLINE | PASS | Both replacements print `ERROR:`; file stays `'Acme Corp prefers email.\nAcme Corp office: Leeds.\n'` |
| 8 | debug.md, merge_buggy.py + repro_merge.py ("Extra task") | OFFLINE | PASS | Prints the 2026-11-01 email line first, as stated in the text (symptom 4) |
| 9 | solution.md fault 4 applied to merge_buggy.py (merge_fixed.py), repro_merge.py | OFFLINE | PASS | Prints `2026-11-18 Correction: ...phone...` then `2026-11-02 Acme Corp office: Leeds.` as stated |
| 10 | exercise.md, Check kit part 1 (fake_client.py) | OFFLINE | PASS | Imported by check_offline.py and check_typed.py; both ran |
| 11 | exercise.md, Check kit part 2 (check_offline.py) | OFFLINE | PASS | 40 PASS, 0 FAIL. Run against the reference memory_agent.py from solution.md (the learner's own file is not in this folder) |
| 12 | solution.md, "The reference memory_agent.py" | OFFLINE | PASS | Module part, exercised by row 11. Its `__main__` block (real API call) is LIVE and was NOT run |
| 13 | exercise.md, Part B Check 4 (check_typed.py) | OFFLINE | PASS | 14 PASS, 0 FAIL. Run against the reference typed_memory.py from solution.md |
| 14 | solution.md, "The reference typed_memory.py" | OFFLINE | PASS | Module part, exercised by row 13 |
| 15 | lab.md, Step 1 (remember.py) | LIVE | SYNTAX OK | Not run. Imports `anthropic.tools.BetaLocalFilesystemMemoryTool` verified |
| 16 | lab.md, Step 6 (raw_loop.py) | LIVE | SYNTAX OK | Not run. Imports verified |
| 17 | lab.md, Step 11 (typed.py) | LIVE | SYNTAX OK | Not run. Imports verified |
| 18 | lab.md, Step 12 (consolidate.py) | LIVE | SYNTAX OK | Not run. Imports verified |
| 19 | lesson.md, Sample 1 (remember.py) | LIVE | SYNTAX OK | Not run. Imports verified. The text uses model `claude-opus-5-5` and the lab uses `claude-sonnet-5-5`; not a code error |
| 20 | lesson.md, Sample 3 (session resume, claude_agent_sdk) | LIVE | SYNTAX OK | Not run. `query`, `ClaudeAgentOptions`, `ResultMessage` import verified |
| 21 | lesson.md, Sample 5 (consolidation) | LIVE | SYNTAX OK | Not run. Imports verified |

Import checks that passed: `from anthropic.tools import BetaLocalFilesystemMemoryTool`; `from anthropic import Anthropic`; `anthropic.resources.beta.messages.messages.Messages` has `tool_runner` and `create` (checked as class attributes only, no call made); `from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage`.

## Not counted as samples

- lab.md Step 5 `system=(...)` snippet, and the solution.md fix snippets for faults 1-3 and the Part B consolidation fragment: these are fragments, applied by hand or by script to build the fixed versions (rows 5-9 for the debug fixes). They were not run on their own.
- exercise.md Check 3 (four `python memory_agent.py ...` runs) and lab.md Steps 1-4, 8, 9, 11, 12 shell commands: LIVE, not run.
- Lab Steps 7, 10, 13 and exercise questions: written answers, no code.

## Failures

None. No OFFLINE sample failed, and no LIVE sample had a syntax or import error.

## Caveats

- Checks 11 and 13 were run against the reference solution modules from solution.md, not a learner's memory_agent.py or typed_memory.py. A learner's files may differ and should be run with the same check scripts.
- `PASS` for the debug task means the symptoms appear as the text states, and the stated fixes make the stated outputs appear. It does not verify the wording of the explanations.
