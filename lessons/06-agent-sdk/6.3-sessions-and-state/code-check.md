# Code check: 6.3 Sessions and state

- **Date:** 2026-11-27
- **Python:** 3.12.13 (check venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv`)
- **claude-agent-sdk:** 0.2.189 (installed in the venv)
- **ANTHROPIC_API_KEY:** not set. No API calls were made.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_06-agent-sdk_6.3-sessions-and-state/`
- **LIVE samples were not executed.** They need the Claude API. They were only checked with `py_compile`, and their SDK names and option fields were checked against the installed package. Live behaviour is unverified.

## Results

Totals: 14 runnable samples found. 8 OFFLINE samples ran: 8 PASS, 0 FAIL, 0 SKIPPED. 6 LIVE samples: SYNTAX OK. Skipped for a missing package: none.

| Source file and section | Sample file | Category | Result | Notes |
|---|---|---|---|---|
| lab.md, Step 0 (`utils.py`) | `lab/utils.py` | OFFLINE | PASS | 8 functions. Sample calls return the expected values. |
| solution.md, A.1 reference `job_runner.py` | `job_runner.py` | OFFLINE | PASS | Checked by `check_offline.py`: 30 of 30 PASS. This is the reference answer, not a learner's file. |
| exercise.md, Check kit part 1 (`fake_sdk.py`) | `fake_sdk.py` | OFFLINE | PASS | Imported by `check_offline.py` and `repro.py`. |
| exercise.md, Check kit part 2 (`check_offline.py`) | `check_offline.py` | OFFLINE | PASS | 30 PASS, 0 FAIL, exit 0. Output matches the stated pass mark. |
| exercise.md, Check 3 step 1 (`make_notes.py`) | `make_notes.py` | OFFLINE | PASS | Wrote `notes/alpha.md` and `notes/beta.md`. `alpha.md` has 6 headings. |
| debug.md, buggy code (`buggy_helpdesk.py`) | `buggy_helpdesk.py` | OFFLINE | PASS | Imported by `repro.py`. Symptoms reproduce as stated. |
| debug.md, repro scenario 1 | `repro.py 1` | OFFLINE | PASS | Output matches the stated table: `Answer: Bob's answer.`, `resume=None continue_conversation=True max_turns=6`. |
| debug.md, repro scenario 2 | `repro.py 2` | OFFLINE | PASS | Output matches: `Answer: None`, `state file: (no file)`, `1 time(s)`, then a traceback ending `Exception: Claude Code returned an error result: <turn-limit report>` (scripted text after the colon is illustrative; wording changed 2026-12-01 and this row was not re-run after the change). The exit code is 1, which is the expected symptom. |
| solution.md, B.3 fixed `ask` (assembled into `fixed_helpdesk.py`) | `fixed_helpdesk.py`, `repro_fixed.py 1` and `2` | OFFLINE | PASS | Built by replacing only `ask()` in the buggy file. Both scenarios match the B.4 expected output and exit 0. |
| lab.md, Step 1 (`ask.py`) | `lab/ask.py` | LIVE | SYNTAX OK | Not run. |
| lab.md, Step 3 (`peek.py`) | `lab/peek.py` | LIVE | SYNTAX OK | Not run. |
| lab.md, Step 4 (`run.py`, base script) | `lab/run.py` | LIVE | SYNTAX OK | Not run. The edits in Steps 4 and 7 are fragments and were not applied. |
| lab.md, Step 8 (`cont.py`) | `lab/cont.py` | LIVE | SYNTAX OK | Not run. |
| lab.md, Step 9 (`fork.py`) | `lab/fork.py` | LIVE | SYNTAX OK | Not run. |
| lesson.md, `run.py` | `lesson_run.py` | LIVE | SYNTAX OK | Not run. |

## Skipped fragments (not counted as samples)

These blocks are fragments, not runnable scripts:

- lab.md, the indented `AssistantMessage` and `total_cost_usd` snippets (around lines 288 and 297).
- lesson.md, the "Fork, for comparison" block (around line 281). It uses top-level `async for` and names `session_id` and `forked_id` without defining them.
- exercise.md, the starter data block (around line 29) and the import snippet (around line 60). The reference `job_runner.py` covers them.

## Failures

None. Every OFFLINE sample ran and matched the text. Every LIVE sample compiled.

## Not checked

- The real runs in exercise.md Check 3 (`python job_runner.py ...`) and the lab's real runs and Ctrl-C test. These are LIVE and cost money.
- The bash commands in the lab and exercise.
- The checks in `check_offline.py` were run against the reference `job_runner.py` from solution.md, not against a learner's own file.

## Deepening run (2026-11-27)

- **Scope:** every Python block under a heading containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md. That is 21 blocks. The cheatsheet heading reads "6b. Added 2026-11 (deepening)"; its one block was included.
- **Failure blocks named in this file:** none. The earlier run's Failures section says "None", so no extra blocks were added.
- **Support files (not counted as samples):** `fake_sdk.py` from exercise.md, Check kit part 1, copied next to block 18. `buggy_stop.py` (block 17) and `hardening.py` (block 19) were copied next to the scripts that import them.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/6.3/`, one folder per block named `bNN_<file>_L<line>`.
- **Python:** 3.12.13 in the venv. **claude-agent-sdk:** 0.2.189. Every name the 21 blocks import from `claude_agent_sdk` exists in this version (checked by attribute lookup only; nothing was called).
- **API:** `ANTHROPIC_API_KEY` removed from the environment for every run. No model call was made. No package was installed. No port was bound. Every run had a 60 s limit; none timed out.
- **Lesson folder:** only this file was edited.

## Counts

| Result | Count | Blocks |
|---|---|---|
| OFFLINE, ran, matched the expected output | 10 | 4, 5, 12, 13, 14, 15, 16, 17, 18, 19 |
| OFFLINE, ran, prerequisite missing (not a code defect) | 1 | 7 |
| LIVE (calls the SDK or a model), py_compile OK, not run | 8 | 1, 2, 3, 6, 8, 9, 10, 11 |
| Fragment, py_compile OK, not run | 1 | 20 |
| Fragment, py_compile error (not a runnable file) | 1 | 21 |
| FAIL at runtime | 0 | none |

Total: 21 blocks. Runtime PASS: 10. Runtime FAIL: 0.

Notes on the PASS group:
- Block 16 (`check_part2.py` with block 19 as `hardening.py`): 21 of 21 lines start with `PASS`, which meets the pass mark in exercise.md.
- Block 18 (`repro_stop.py` with block 17 as `buggy_stop.py`): the output is `stop_and_ask: None` and `ask: reply to: Just say hello`. That is the broken behaviour the text describes, so it counts as a PASS.
- Block 12 (Step 16 ledger): output matches the "You should see" block line for line.
- Block 13 (Step 17 archive): `returned: {}` twice, then `2 archived copies; True`. The file names differ only in their timestamps, as the lab says.
- Blocks 14 and 15 (Steps 18 and 19): output matches the expected block exactly.
- Blocks 4, 5, 17 and 19: no printed output is stated. They ran with exit code 0.

## Failures

| Block | Source | Category | Result | Notes |
|---|---|---|---|---|
| 7 | lab.md line 543 (Step 11) | Prerequisite, not run | Printed `0 sessions found for this folder`, then `ValueError: max() iterable argument is empty` | The script reads sessions made by lab steps 1 to 9. Run in an empty folder, it stops at `max()`. The expected output cannot be reached offline. |
| 21 | cheatsheet.md line 127 | Fragment, not a runnable file | `py_compile`: `SyntaxError: 'await' outside function` | A snippet with a top-level `await`, and it uses `client` and `checkpoint_id`, which it does not define. It is not a code defect, so it is not counted as a runtime failure. |

No block failed at runtime and none showed a mismatch with its expected output.

## Not checked

- **LIVE blocks 1, 2, 3, 6, 8, 9, 10, 11** were only checked with `py_compile`. Their imports resolve in the installed SDK, but nothing was run. Their behaviour (streaming, interrupt, drain, rewind, fork, resume) is unverified. These need a live API and cost money.
- **Block 7** needs sessions from lab steps 1 to 9. It was not run with real sessions, so its listing, tag and rename output is unverified.
- **Block 20** (`stop_and_ask`) uses `ask` and `client` from other code. It was not run.
- **Real SDK behaviour** (what `interrupt()` does to the buffer, what a killed process leaves in the JSONL) is not covered by these offline runs. The offline runs test the lesson's own stand-ins (`FakeClient`, `MiniStore`, the scripted `fake_sdk.py`) and the reference modules.
