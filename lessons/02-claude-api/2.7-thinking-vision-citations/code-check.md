# Code check: 2.7 Thinking, vision and citations

- **Date:** 2026-11-27
- **Python:** 3.12.13 (venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv`)
- **anthropic SDK in venv:** 2.14.0 (the lab says the brief records 2.14.0)
- **Other packages:** pydantic present. No `mcp` or `claude_agent_sdk` code is in this folder.
- **Work folder (all files written and run here):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_02-claude-api_2.7-thinking-vision-citations/`
- **API key:** not set. Every offline command ran with `ANTHROPIC_API_KEY` unset.

**LIVE samples were not executed.** They needed the Claude API, so only `py_compile` ran on them, plus a check that the SDK names they import or use exist. No model call was made at any point.

## Results

Counts: 16 runnable samples. 7 OFFLINE, all run. 9 LIVE, syntax only. 0 failures. 0 skipped.

| # | Source (file and section) | Work file | Category | Result | What was run and what was seen |
|---|---|---|---|---|---|
| 1 | lab.md, Step 1 (`common.py`) | `common.py` | OFFLINE | PASS | Cost check from the lab printed `0.012`, as the text says. |
| 2 | lab.md, Step 6 (`tasks.py`) | `tasks.py` | OFFLINE | PASS | Printed 12 lines of `answer <- question`, as the text says. |
| 3 | lab.md, Step 10 (`handbook.py`) | `handbook.py` | OFFLINE | PASS | Module runs with no output. Structure check on `make_pdf`: starts with `%PDF-1.4`, ends with `%%EOF`, `startxref` points at `xref`, and all 11 object offsets point at the matching `N 0 obj`. I did not open the PDF in a viewer. |
| 4 | solution.md, Part 1 (`cited_fields.py`), offline functions | `cited_fields.py` | OFFLINE | PASS | Exercised by row 6 (22 of 22 checks PASS). |
| 5 | solution.md, Part 1 (`cited_fields.py`), `main()` | `cited_fields.py` | LIVE | SYNTAX OK | Not run. `main()` makes a `count_tokens` call and a `create` call. |
| 6 | exercise.md, Check kit (`check_offline.py`) | `check_offline.py` | OFFLINE | PASS | 22 of 22 lines start with `PASS`, exit 0. Output matches the text's pass mark. |
| 7 | debug.md, `debug_task.py` + `debug_offline.py` (as shipped, broken) | `debug_task.py`, `debug_offline.py` | OFFLINE | PASS (broken as described) | The harness reproduces the stated symptoms. See the output below. Passing here means the faults show as described, not that the code works. |
| 8 | solution.md, fixes applied to a copy (`fixed/debug_task.py` + `fixed/debug_offline.py`) | `fixed/debug_task.py`, `fixed/debug_offline.py` | OFFLINE | PASS | Output matches the text: `('', '21')`, `('Euclid steps', '21')`, `page 2: ok`, `page 4: ok`. |
| 9 | debug.md / solution.md, Fault 1 (`ask_no_thinking` with `between_tools`) | `debug_task.py`, `fixed/debug_task.py` | LIVE | SYNTAX OK | Not run. This is the real `claude-sonnet-5-5` call that gives the 400. |
| 10 | lab.md, Step 2 (`step2.py`) | `step2.py` | LIVE | SYNTAX OK | Not run. |
| 11 | lab.md, Step 5 (`step5.py`) | `step5.py` | LIVE | SYNTAX OK | Not run. It is designed to provoke a real 400. |
| 12 | lab.md, Step 7 (`think_experiment.py`) | `think_experiment.py` | LIVE | SYNTAX OK | Not run. Its imports from `common` and `tasks` resolve. |
| 13 | lab.md, Step 10 (`pdf_cited.py`) | `pdf_cited.py` | LIVE | SYNTAX OK | Not run. When run it writes `handbook.pdf`, and it calls `count_tokens` and `create`. |
| 14 | lab.md, Step 11 (`image_demo.py`) | `image_demo.py` | LIVE | SYNTAX OK | Not run. The PNG builder inside it was not run separately. |
| 15 | lesson.md, Part 1 (thinking on vs off) | `lesson_part1_thinking.py` | LIVE | SYNTAX OK | Not run. |
| 16 | lesson.md, Part 2 (PDF with citations) | `lesson_part2_pdf.py` | LIVE | SYNTAX OK | Not run. It still has the placeholder path `/path/to/small.pdf`, so it needs an edit before a real run. |

### SDK and import checks (no API call)

- `anthropic.Anthropic` and `anthropic.BadRequestError` exist (lab Steps 1 and 5).
- `Messages.create` accepts `model`, `max_tokens`, `messages`, `thinking` and `output_config`.
- `Messages.count_tokens` accepts `model` and `messages`.
- Every `from common`, `from tasks`, `from handbook`, `from debug_task` and `from cited_fields` import in the samples resolves to a name that exists in those modules.

## Failures

None. The only non-clean-looking output is row 7, where the broken code fails as the text says it should. The output is below.

```
--- fault 2 scenario: the model did not think ---
crashed: AttributeError 'types.SimpleNamespace' object has no attribute 'thinking'
--- fault 2 scenario: the model did think ---
('Euclid steps', '21')
--- fault 3 scenario: two correct citations ---
page 2: NOT FOUND
crashed: IndexError list index out of range
```

The fault 1 symptom (400 for `"disabled"`) needs a live call, so it was not reproduced.

## Notes

- **Code extraction.** Code blocks were pulled from the five `.md` files with a script, and the file names come from the text. The file name for the solution's Part 1 block was set by hand, because the automatic hint pointed at `handbook.py`.
- **Fragments not counted.** These were not treated as runnable samples: the starter data block in exercise.md, the Step 3 and Step 4 edits to `step2.py`, the Step 9 `think_effort.py` change, the Step 10 image-token note, and the three one-line or function snippets in solution.md's fault section. The solution's fault 2 and fault 3 snippets, and the fault 1 one-line change, were applied to the copy in `fixed/`. The original `debug_task.py` was not changed.
- **Shell.** `timeout` is not installed on this Mac, so every command was wrapped with `perl -e 'alarm 60; exec @ARGV'` instead.
- **Not verified.** Live behaviour (model output, cost, thinking tokens, citations, the 400 messages, the PNG from `image_demo.py`) is not checked here. The PDF was checked for structure only, not visually. Only the live files' syntax and SDK names are confirmed.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under any heading containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`, plus blocks named as failures in this file (none: the Failures section above lists no code block).
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/2.7/` (one folder per block, each with `block.py` and `run.py`, plus `out.txt` for offline runs).
- **Python:** 3.12 venv in `scratchpad/coderun/.venv`. Offline runs used `ANTHROPIC_API_KEY` unset and `ANTHROPIC_BASE_URL` pointed at a dead local port, so no call could reach the API. Each run had a 60 second limit. No packages were installed and no port was bound.
- **Where the blocks are:** 18 Python blocks. `lesson.md` 6 (Parts 3b to 8), `lab.md` 9 (Steps 12 to 19, Step 14 has two blocks), `exercise.md` 1 (check kit), `solution.md` 2 (Fault 4 fix, Part 3 `agent_extras.py`). `debug.md` Fault 4 and the deepening note in `cheatsheet.md` have no Python block.

### Counts

| Category | Count | Result |
|---|---|---|
| Deepening Python blocks found | 18 | |
| Offline, run | 10 | 10 ran with exit 0. 7 printed output that matches the text exactly. 1 is a stub with no expected output. 2 are definitions only, with no output expected. |
| Live (needs the API), syntax check only | 8 | 8 SYNTAX OK, not run |
| Failures | 0 | |
| Not run (live) | 8 | |

Offline blocks that matched the text's expected output: lab Step 12 (`blocks_check`, 5 lines), Step 14 (both `stream_mock` outputs), Step 15 (sweep table, 4 lines), Step 16 (image token table, 7 lines), Step 17 (fake Files API, 5 lines), Step 18 (citation types, 5 lines), exercise check kit (20 PASS lines, matches the pass mark of 20).

### Offline runs

| Block | Source | Output check | Result |
|---|---|---|---|
| D06 | lesson.md Part 8 (effort sweep) | No expected output in the text. Body is `...` (stub), so every line prints `None` | PASS (exit 0), stub only |
| D07 | lab.md Step 12 | Matches the 5 expected lines | PASS |
| D09 | lab.md Step 14, `stream_mock.py` | Matches the expected lines | PASS |
| D11 | lab.md Step 15, sweep table | Matches the expected table | PASS |
| D12 | lab.md Step 16, image tokens | Matches the 7 expected lines | PASS |
| D13 | lab.md Step 17, fake Files API | Matches the 5 expected lines | PASS |
| D14 | lab.md Step 18, citation types | Matches the 5 expected lines | PASS |
| D16 | exercise.md Part B check kit, run against D18 saved as `agent_extras.py` | 20 of 20 lines start with `PASS`, exit 0 | PASS |
| D17 | solution.md Fault 4 fix | Definition only, no output expected | PASS (exit 0) |
| D18 | solution.md Part 3 `agent_extras.py` | Module only, no output expected | PASS (exit 0) |

### Live blocks (syntax only, not run)

| Block | Source | Why not run |
|---|---|---|
| D01 | lesson.md Part 3b (images) | Calls `messages.create` |
| D02 | lesson.md Part 4 (tool round trip with thinking) | Calls `messages.create` twice |
| D03 | lesson.md Part 5 (streaming thinking) | Calls `messages.stream` |
| D04 | lesson.md Part 6 (Files API upload, cited question) | Calls `files.upload` and `messages.create` |
| D05 | lesson.md Part 7 (search results with citations) | Calls `messages.create` twice |
| D08 | lab.md Step 13 (tool loop with thinking) | Calls `messages.create` |
| D10 | lab.md Step 14 (streaming, time to first text) | Calls `messages.stream` |
| D15 | lab.md Step 19 (cache a cited PDF) | Calls `messages.create` |

### Failures

| # | Source | Block | Error | Likely cause |
|---|---|---|---|---|
| none | | | | No deepening block failed. |

### Notes

- The debug task's Fault 4 harness (broken version fails as the text describes) is not a block under a deepening heading, so it was not run here. The earlier run in this file covered the debug task's code as shipped.
- Live results (model output, thinking tokens, cache counts, the 400 errors) are not verified. Only the SDK names used by the live blocks were checked by syntax, not against the live API.
- D06 prints `None` on every line because its body is a stub. The text gives no expected output for it, so it can only confirm that the loop runs.
