# Code check — 2.2 Tool use and the agent loop

- **Date:** 2026-11-27
- **Python:** 3.12.13 (project virtual environment at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv`)
- **Packages checked:** `anthropic` 2.14.0, `pydantic` 2.14.4 (both already installed; nothing was installed)
- **Files checked:** `lab.md`, `solution.md`, `exercise.md`, `debug.md`, `lesson.md`
- **Work folder (outside this lesson folder):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_02-claude-api_2.2-tool-use-agent-loop/`
- **No `ANTHROPIC_API_KEY` was set, and none was set by this check. No API request was made.**

**LIVE samples were not executed.** They needed the Claude API. Only their syntax and imported names were checked. Their model output, tool trace and cost were not observed.

## Result summary

| Group | Samples counted | PASS | FAIL | SYNTAX OK | SKIPPED |
|---|---|---|---|---|---|
| OFFLINE (run) | 12 | 12 | 0 | — | 0 |
| LIVE (not run, syntax only) | 11 | — | 0 | 11 | 0 |
| **Total** | **23** | **12** | **0** | **11** | **0** |

Excluded as fragments, not counted: 17 indented snippets that are shown only to illustrate one change. Each is listed under "Fragments" below. Several were checked as part of a complete file.

## OFFLINE samples

| # | Source file and section | Sample | Result | What was run and what was seen |
|---|---|---|---|---|
| 1 | exercise.md, "Check kit, part 1" | `fake_client.py` | PASS | Copied to work folder. Imported by every offline run below. |
| 2 | solution.md, A.1 | `triage_agent.py` (Part A reference) | PASS | Module imports cleanly. Exercised through check 2. Its `__main__` path calls the API and was not run. |
| 3 | exercise.md, "Check kit, part 2" | `check_offline.py` | PASS | `python check_offline.py`, exit 0. 25 lines starting `PASS`, matching the 25 stated in solution.md A.2. Trace lines `[turn N]` appeared between them, as expected. |
| 4 | exercise.md, "How to check it works" (Part B) | `check_offline_b.py` | PASS | Run against a Part B `triage_agent.py` built by applying the solution.md C.1 changes to the Part A file (strict flags in both tool entries, the asyncio batch code inserted above `run_agent`, and the new `run_agent`). Output: 13 `PASS` lines, exit 0, matching the stated 13. `check_offline.py` also still printed 25 `PASS` lines against this Part B file. |
| 5 | debug.md, "The code" (Part 1, `buggy_agent.py`) | `buggy_agent.py` | PASS | Imports and compiles. Its behaviour is checked through sample 6. |
| 6 | debug.md, "Reproduce the symptoms offline" | `repro.py` | PASS | `python repro.py 1`, `2`, `3` on the buggy code. Each ends with the stated last line: scenario 1 `RuntimeError: Simulated 400: tool_use ids were found without tool_result blocks immediately after: toolu_2`; scenario 2 `ValueError: No order with ID 'Z999'`; scenario 3 `RuntimeError: Simulated runaway: 50 model calls in one run`. All three symptoms reproduce. |
| 7 | solution.md, B.3 "Fixed `run_agent`" | fixed `run_agent` applied to a copy of `buggy_agent.py` | PASS | Scenario 1: `A100 is delivered. A200 is in transit.` and `requests made: 2`. Scenario 2: `I could not find order Z999. Please check the ID.` and `requests made: 2`. Scenario 3: stops with `[stopped: reached MAX_TURNS=10 without a final answer]`, 10 requests, no traceback. Matches the table in debug.md and B.4. |
| 8 | debug.md, Part 2, `buggy_batch.py` | `buggy_batch.py` | PASS | Compiles. Its symptoms are checked through sample 9. |
| 9 | debug.md, Part 2, "Reproduce offline" | `repro_batch.py` | PASS | `python repro_batch.py 4`: `disable_parallel_tool_use` sits at top level, `tool_choice` is None (symptom 4). `5`: `order total is 40.00` after a refund of 500.0 is accepted (symptom 5). `6`: `RuntimeError: Simulated 400: tool_use ids were found without tool_result blocks immediately after: toolu_2`, exit 1 (symptom 6). |
| 10 | solution.md, D.3 "Fixed code" | Faults 4, 5 and 6 applied to a copy of `buggy_batch.py` | PASS | Scenario 4: `tool_choice: {'type': 'auto', 'disable_parallel_tool_use': True}`. Scenario 5: `rejected: amount must be more than 0 and at most the order total (40.00), got 500.0. ...`, then `order total is 40.00`. Scenario 6: `A999 does not exist. A300 was not processed.` and `requests made: 2`. Matches D.4b. |
| 11 | lab.md, Step 15 (free, offline) | `skip_demo.py` | PASS | Three dictionaries in order for `toolu_1`, `toolu_2`, `toolu_3`. `toolu_1` is `is_error: True` with the relative-path message. `toolu_2` and `toolu_3` are `Not executed: a preceding call failed.` with `is_error: True`. Matches the text. Cosmetic only: the error text reads `relative path.. Check the input`, with a doubled full stop, because the code adds `. Check the input and retry once.` to a message that already ends in a full stop. |
| 12 | lab.md, Step 12 (free, offline) | `_parse` and the `create_calendar_event` branch of `run_tool` | PASS (partial) | The exact code blocks were assembled in isolation with a small `run_tool` wrapper. The stated input (`end` before `start`) raised `ValueError: end (2026-11-26T09:00:00) must be later than start (2026-11-26T10:00:00). Call the tool again with an end after the start.`. A valid input returned `{'event_id': 'evt_123', 'status': 'created', 'title': 'x'}`. **Not run:** the full `calendar_strict.py`, because it depends on the earlier live steps (1, 3 and 11) being built first. |

## LIVE samples (syntax and import names only, NOT executed)

| # | Source file and section | Sample | Result | Notes |
|---|---|---|---|---|
| 13 | lab.md, Step 1 | Step 1 script | SYNTAX OK | `anthropic.Anthropic()` at import. |
| 14 | lab.md, Step 2 | "One round trip by hand" | SYNTAX OK | Relies on variables from Step 1. |
| 15 | lab.md, Step 3 | Replacement loop | SYNTAX OK | |
| 16 | lab.md, Step 14 | `parallel_demo.py` | SYNTAX OK | |
| 17 | lab.md, Step 16 | `desc_test.py` | SYNTAX OK | Imports `client, MODEL, tools` from `calendar_strict`, which was not built. That import was not checked. |
| 18 | lab.md, Step 17 | SDK tool runner | SYNTAX OK | `from anthropic import Anthropic, beta_tool` resolves. `client.beta.messages.tool_runner` exists in 2.14.0. |
| 19 | lesson.md, Part 1 | two tools | SYNTAX OK | |
| 20 | lesson.md, Part 2 | loop | SYNTAX OK | |
| 21 | lesson.md, Part 3 | strict tool | SYNTAX OK | |
| 22 | lesson.md, Part 4 | parallel and skipped calls | SYNTAX OK | Uses `tools=tools` from an earlier part. |
| 23 | lesson.md, Part 5 | SDK tool runner | SYNTAX OK | Same import and attribute checks as sample 18. |

Name checks: `anthropic.Anthropic`, `anthropic.Anthropic().messages.create`, `anthropic.beta_tool` (imported as `from anthropic import beta_tool`) and `Anthropic().beta.messages.tool_runner` all exist in the installed SDK. No package was missing, so nothing was skipped.

Also verified: `anthropic.Anthropic()` constructs without an API key (no request is made). That means the offline files can be imported without a key, and a key is needed only when a request is sent.

## Fragments (not standalone, not counted)

These are indented snippets that the text shows to illustrate one change. They are not runnable on their own. Where a fragment was part of a complete file, that file was checked (samples noted).

- lab.md Step 4 (L218), Step 5 (L249), Step 7 (L291, L304), Step 8 (L318, L333), Step 9 (L349), Step 10 (L378), Step 11 (L402), Step 12 (L425, L439 — checked in sample 12), Step 14 (L552).
- lesson.md Part 4 (L526) — indented loop body. Its complete form is not shown in the lesson.
- solution.md C.1 (L343, L402) — checked in sample 4. D.3 (L482, L487, L498) — checked in sample 10. B.3 (L257) — checked in sample 7.
- exercise.md starter data (L27) — same as the reference in solution.md A.1.

Fragments that did not compile standalone (indentation or a bare dict/`if` body) were not counted as failures: lab L249, L291, L304, L318, L378, L402, L439, lesson L526, solution L487, L498.

## Failures

None. No sample failed. No package was missing.

## Caveats

1. Samples 4, 7 and 10 were built by applying the text's change instructions to the earlier files. A learner's own edits may differ. The check confirms that the text's changes produce the stated output.
2. Sample 12 is partial, as described above.
3. All 11 LIVE samples were syntax and import checked only. Their output, the model's tool choices, the 400 errors described in Step 13, and the model IDs (for example `claude-sonnet-5-5`) were not verified against the live API.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings that contain "(added 2026-11, deepening)", in `lesson.md` (6 blocks), `lab.md` (10), `exercise.md` (2), `debug.md` (2) and `solution.md` (6). That is 26 blocks. Sub-headings under a marked heading count as in scope.
- **Not in scope:** `cheatsheet.md` has one Python block under "### Deepening additions (2026-11)". That heading does not contain the exact marker, so it was not run. The bold labels that carry the marker (for example the "Deepening: production concerns" lines in lesson section 6) are not headings and hold no Python blocks.
- **Named failure blocks in this file:** none. The earlier run on this date recorded no failures.
- **Work folder (outside this lesson folder):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/2.2/`. Each block is in its own folder as `block.py`, with its output in `out.txt`.
- **Helper files copied in, as the text instructs:** `kit.py` (the lab Step 18 block, copied into the folders for steps 18 to 23 and 25), `fake_client.py` (the exercise "Check kit, part 1" block) and `buggy_thinking.py` (the debug Part 3 code).
- **Environment:** Python 3.12.13 from the project virtual environment. Nothing was installed. Each run had a 60 second limit, and all offline runs finished in under a second. No API key was used, no live request was made, and no port was bound.

### Counts

| Result | Blocks | Which blocks |
|---|---|---|
| Ran, output matched the text | 7 | lab Step 18, 19, 20, 22, 23 (offline part), 25; debug Part 3 repro scenarios 7, 8 and 9 (one block, three runs) |
| Ran, output did not match | 1 | lab Step 21 |
| Ran cleanly, defines functions only (nothing to compare) | 8 | lesson Part 6; lab kit (Step 18 helper); solution E.1 (4 blocks); solution F.3 (2 blocks) |
| Syntax check only, needs the live API | 5 | lesson Part 7, Part 10; lab Step 23b, Step 24; debug Part 3 buggy file |
| Syntax check only, needs a file built from the whole lesson | 1 | exercise Part C check file (needs a complete `triage_agent.py`) |
| Syntax check only, excerpt or fragment | 4 | lesson Part 8, Part 9 (ran once: NameError, `client` comes from Part 2), Part 11 (top-level `await`, excerpt by design), exercise C-R3 (dict shape example) |
| **Total** | **26** | |

Totals: PASS 7 (matched output) + 8 (ran cleanly, no output to compare) = 15 blocks ran clean. FAIL 1. Not run 10 (5 live, 1 needs a full file, 4 fragments). The counts add up to 26.

### Failures

| # | File and section | Block folder | Result | What was seen |
|---|---|---|---|---|
| 1 | lab.md, Step 21 (`asyncio.gather` with a failing tool) | `11_lab_L1050` | FAIL, line order differs | The output has `  c was cancelled` before `  b was cancelled`. The text shows b before c. All other 8 lines match. The order was the same on two runs, so it is not random, and the script did not crash. |

### Not run, and why

- **Solution E.1 and exercise Part C (`check_offline_c.py`, `solution.md` E expected "20 PASS"):** not run. The text gives `triage_agent.py` changes as fragments with elisions, so a complete Part C file cannot be built from the text alone.
- **Solution F.3 and F.5 (debug Part 3 fixed `run_agent`):** not verified. The fixed `run_agent` in F.3 is elided with `...`, so the missing lines were not filled in. Only the buggy version was reproduced (scenarios 7, 8 and 9 matched the table in debug.md).
- **Lesson Part 9 and lab Step 23b, Step 24 (`client.messages.create`, `beta_tool` runner) and lesson Parts 7 and 10:** live API, so syntax check only. `calendar_strict` (lab Step 23b) is not built in these steps.
- **Lesson Part 11 (MCP excerpt):** top-level `await` as written, which the text says is an excerpt and not runnable alone. Wrapped in an `async def`, it compiles. No MCP server was available, so it was not run.
- **Lesson Part 8 (`create_with_retry`):** uses `client`, `MODEL` and `tools` from Part 2, so it is a fragment. It was syntax checked only.

### Caveats

1. Lab Step 21 uses `except*` and `TaskGroup`, which need Python 3.11 or later. The machine has 3.12, so those parts ran.
2. The live blocks were checked for syntax and for the names they import. Their model output, cost and tool choices were not observed.
