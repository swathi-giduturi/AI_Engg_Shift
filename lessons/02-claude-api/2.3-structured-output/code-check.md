# Code check: 2.3 Structured output

**Date:** 2026-11-27
**Python:** 3.12.13 (the sandbox venv; `anthropic` 2.14.0, `pydantic` 2.14.4)
**Folder checked:** `lessons/02-claude-api/2.3-structured-output/`
**Files run from:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_02-claude-api_2.3-structured-output/`

**LIVE samples were not executed.** They need the Claude API, an API key, or Claude Code. No `ANTHROPIC_API_KEY` is set, and none was set. Those samples were only syntax-checked (`py_compile`) and had their imported names checked. No API call was made.

Sources read: `lab.md`, `solution.md`, `exercise.md`, `debug.md`, `lesson.md`. The `starter.md` file does not exist in this folder.

## Results

Totals: 17 runnable samples. 11 OFFLINE, all PASS (0 FAIL). 6 LIVE, all SYNTAX OK (not run). 3 fragments not counted (see below). No package was missing, so nothing was SKIPPED.

| # | Source file and section | Mode | Result | Notes |
|---|---|---|---|---|
| 1 | `lab.md`, Step 4: `standup_model.py` | OFFLINE | PASS | Imported by sample 2. |
| 2 | `lab.md`, Step 4: `validate_only.py` | OFFLINE | PASS | Output matches the text: `good: StandupResult True 15`; `zero` gives one error on `duration_minutes`; `two faults` gives two errors (`start`, `duration_minutes`); `cut off` raises `ValidationError` (`Invalid JSON: EOF while parsing`, locations `[()]`). |
| 3 | `lab.md`, Step 5: `peek_schema.py` | OFFLINE | PASS | Runs with no network. Pydantic schema key is `exclusiveMinimum: 0`. The SDK's `transform_schema` output removes it from the properties and puts `"{exclusiveMinimum: 0}"` in the field's `description`, and sets `additionalProperties: false`. The lab said "as words"; the actual text is in braces. Not a failure. |
| 4 | `exercise.md`, Starter kit: `tracker_tools.py` | OFFLINE | PASS | Imports; 2 tools. |
| 5 | `exercise.md`, Check kit part 1: `fake_client.py` | OFFLINE | PASS | Imports. |
| 6 | `exercise.md`, Check kit part 2: `check_offline.py` | OFFLINE | PASS | Run against the reference `triage_report.py` from `solution.md` A.1. 35 of 35 lines start with `PASS`, exit 0. |
| 7 | `solution.md`, A.1: `triage_report.py` (reference answer) | OFFLINE | PASS | Checked through sample 6. Compiles. Not run as a script, because that needs the API (LIVE path). |
| 8 | `debug.md`, The code: `buggy_claims.py` | OFFLINE | PASS | Module imports; the symptoms reproduce through sample 9. |
| 9 | `debug.md`, Reproduce offline: `repro.py` scenarios 1, 2, 3 | OFFLINE | PASS | Buggy code: scenario 1 `FAILED: Still invalid after 2 repairs`, requests 3; scenario 2 `FAILED: Still invalid after 2 repairs`, requests 4; scenario 3 `route: general-queue`, requests 2 for category `Travel`. All match the table in `debug.md`. |
| 10 | `solution.md`, B.3 fixed code, applied to `buggy_claims.py` | OFFLINE | PASS | B.3 is a two-function fragment. It was spliced in place of `run_agent` and `route` to make a fixed copy (`debug_fixed/`). Scenario 1 `FAILED: No usable answer: stop_reason=refusal`, requests 1. Scenario 2 `amount=12.0`, `route: general-queue`, requests 3. Scenario 3 `route: travel-desk`, requests 2. All match `solution.md` B.4. |
| 11 | `lesson.md`, Part 2: data model, schema, `run_all_tools` | OFFLINE | PASS | Imports and defines names only; no output, exit 0. |
| 12 | `lab.md`, Step 1: `extract_helper.py` | LIVE | SYNTAX OK | Not run (calls `messages.parse`). |
| 13 | `lab.md`, Step 2: `extract_raw.py` | LIVE | SYNTAX OK | Not run (calls `messages.create`). |
| 14 | `lab.md`, Step 6: `standup_agent.py` | LIVE | SYNTAX OK | Not run (agent loop calls the API). |
| 15 | `lab.md`, Step 10: `parse_invalid.py` | LIVE | SYNTAX OK | Not run. The `parse()` behaviour on a broken rule is still unverified. |
| 16 | `lesson.md`, Part 1: `ContactInfo` example | LIVE | SYNTAX OK | Not run. |
| 17 | `lesson.md`, Part 3: loop | LIVE | SYNTAX OK | Not run. Needs the 2.2 `client`, `MODEL`, `tools` and `run_tool` names, which are not in this folder. Compiles only. |

Fragments not counted (too small to run on their own, as the rule says):
- `lab.md`, Step 3: one-line edit (`"name": {"type": "string", "maxLength": 50}`). Its 400 result is LIVE, not checked.
- `lab.md`, Step 7: one-line edit (`Field(gt=20)`).
- `lab.md`, Step 11: a tool definition snippet for strict mode.

## Import-name checks (LIVE samples)

- `anthropic.Anthropic`, `anthropic.transform_schema`: present.
- `Anthropic().messages.parse` accepts `output_format`: present.
- `Messages.create` accepts `output_config`: present.
- `pydantic`: `BaseModel`, `Field`, `ValidationError`: present.

These are checks that the names exist. They do not show that the calls return what the text says.

## Failures

None. No sample failed.

## Not verified (because LIVE samples were not run)

- Whether `client.messages.parse()` returns `parsed_output` as the text describes (lab Step 1, lesson Part 1).
- Whether a 400 is raised for a missing `additionalProperties` or a `maxLength` (lab Step 3).
- Which of the three `parse()` outcomes happens for a broken `gt=20` rule (lab Step 10).
- Whether the tool-loop and `output_config` combination is accepted by the API (lab Step 6, lesson Part 3).
- Anything about the real model's answers, including whether `is_duplicate` is judged correctly.

Writing scripts and results: all work files are in the scratchpad work folder above, not in this lesson folder. The lesson folder was not edited, apart from this file.
