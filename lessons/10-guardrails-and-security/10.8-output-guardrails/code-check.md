# 10.8 Output guardrails: code check

**Date:** 2026-11-27
**Python:** 3.12.13 (the prepared venv at `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv`). The lab asks for 3.11 or later, so this meets it.
**Work folder (samples written here, nothing in the lesson folder changed):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_10-guardrails-and-security_10.8-output-guardrails/`

**LIVE samples were not executed.** They need the Claude API. They were only checked with `py_compile` and with import checks of the names they use. No API call was made, and no API key is set.

## Summary

| Result | Count |
|---|---|
| PASS | 0 |
| FAIL | 0 |
| SYNTAX OK (LIVE, not executed) | 6 |
| SKIPPED (OFFLINE, missing package `presidio_analyzer`) | 9 |

No sample failed. Every OFFLINE sample needs `presidio_analyzer`, which is not installed in the venv. The spaCy model `en_core_web_lg` is also missing. The rules forbid installing packages, so these samples are skipped and their output was not checked. Because of that, the debug task's symptoms and the fixed version were not verified.

Four code blocks are fragments (a fix or an illustration that does not run on its own). They are listed in the table but not counted.

## Sample table

| # | Source (file, section) | Class | Result | Notes |
|---|---|---|---|---|
| 1 | debug.md, "The code" (`triage_guard.py`) | OFFLINE | SKIPPED | Ran: `ModuleNotFoundError: presidio_analyzer`. py_compile OK. Symptoms not verified. |
| 2 | lab.md Step 1 + Step 2 (`pii.py`, combined) | OFFLINE | SKIPPED | Ran: same error. py_compile OK. |
| 3 | lab.md Step 3 (`lookalikes.py`) | OFFLINE | SKIPPED | Imports `pii`, so the same error. py_compile OK. |
| 4 | lab.md Step 4 (`eval_pii.py`) | OFFLINE | SKIPPED | Imports `pii`, same error. py_compile OK. |
| 5 | lab.md Step 5 (`guard.py`, first version) | OFFLINE | SKIPPED | Imports `pii`, same error. py_compile OK. |
| 6 | solution.md Part 1 (`output_guard.py`) | OFFLINE | SKIPPED | Ran: `ModuleNotFoundError: presidio_analyzer`. py_compile OK. |
| 7 | exercise.md "How to check it works" (`check_guard.py`) | OFFLINE | SKIPPED | Ran: same error, through `import output_guard`. The learner must write `output_guard.py` first, and it is not in the folder. py_compile OK. |
| 8 | lesson.md 5.2 PII check | OFFLINE | SKIPPED | py_compile OK. Not executed (needs presidio). |
| 9 | lesson.md 5.4 guard wrapper | OFFLINE | SKIPPED | py_compile OK. Not executed. Uses `pii_findings` (presidio) and `grounding_problems`, which are defined in earlier blocks, not in this one. |
| 10 | lab.md Step 6 + Step 8 (`grounding.py`, combined) | LIVE | SYNTAX OK | Not executed. `from anthropic import Anthropic` resolves. The module makes a client at import time, so it was not imported. |
| 11 | lab.md Step 7 snippet (`step7_snippet.py`) | LIVE | SYNTAX OK | Not executed. Needs `grounding.py` and an API call. |
| 12 | lab.md Step 8 test snippet (`step8_snippet.py`) | LIVE | SYNTAX OK | Not executed. Three judge calls in the lab text. |
| 13 | lab.md Step 9 (`guard.py`, final version, saved as `lab_step9_guard.py`) | LIVE | SYNTAX OK | Not executed. Also imports `pii` (presidio). |
| 14 | lesson.md 5.3 grounding check (`lesson_5_3_grounding.py`) | LIVE | SYNTAX OK | Not executed. `anthropic.Anthropic` exists. |
| 15 | lesson.md 5.5 PostToolUse hook (`lesson_5_5_hook.py`) | LIVE | SYNTAX OK | Not executed. `claude_agent_sdk` 0.2.189 exports `ClaudeAgentOptions` and `HookMatcher`. `HookMatcher` accepts `on_failure` (signature: `matcher, hooks, timeout, on_failure`). The block uses `redact` and `pii_findings`, which are defined elsewhere, so it is a fragment in practice. |
| — | solution.md fault 1 fix (`except` branch) | fragment | not counted | Indented, so it only fits inside `guard()`. Not compiled. |
| — | solution.md fault 2 fix (log line) | fragment | not counted | Indented, only fits inside `guard()`. Not compiled. |
| — | solution.md fault 3 (`CASES` + `report`) | fragment | not counted | Needs `guard` from the debug file, which needs presidio. Not compiled. |
| — | exercise.md scenario dictionary | illustration | not counted | Example data, not a script. Not compiled. |

## Failures

None. The seven OFFLINE scripts that were run all stopped at the import of `presidio_analyzer`. That is a missing package, so they are counted as skipped, not as failures. The exact command and first lines of the error are below for reference.

Command (run from the work folder, with a 60 second limit, since `timeout` is not on macOS):

```
perl -e 'alarm 60; exec @ARGV' /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python triage_guard.py
```

Error text (same for `pii.py`, `output_guard.py`, `check_guard.py`, `eval_pii.py`, `guard.py`, `lookalikes.py`, with the file name changed):

```
Traceback (most recent call last):
  File ".../10.8-output-guardrails/triage_guard.py", line 2, in <module>
    from presidio_analyzer import AnalyzerEngine
ModuleNotFoundError: No module named 'presidio_analyzer'
```

Likely cause: `presidio_analyzer` is not installed in the prepared venv, and the rules forbid installing packages. `presidio_anonymizer` and `spacy` are also missing, and so is the `en_core_web_lg` model that the lab needs. To check these samples, install the lab packages in a venv (`pip install presidio_analyzer presidio_anonymizer anthropic` and `python -m spacy download en_core_web_lg`), then run the offline files again.

## Checks that did run

- `py_compile` passed for all 15 counted samples (9 OFFLINE, 6 LIVE).
- The venv has `anthropic` (version reported as 2.14.0), `claude_agent_sdk` 0.2.189, `pydantic`, `mcp` and `pytest`. It does not have `presidio_analyzer`, `presidio_anonymizer`, `spacy` or `en_core_web_lg`.
- Import names checked without calling any API: `anthropic.Anthropic`; `claude_agent_sdk.ClaudeAgentOptions` and `HookMatcher`, including the `on_failure` parameter.

## What was not verified

- Every OFFLINE behaviour claim: the debug symptoms (guard fails open on `None`, PII written to logs, "100% caught" report), the threshold table in the lab and exercise, and the exercise `check_guard.py` pass/fail results.
- The debug fixed version assembled from solution.md. It was not built or run.
- Every LIVE sample, including the grounding citations, the judge verdicts and the hook's runtime behaviour.
- Lab step 9 combines `guard.py` from Step 5 with the grounding functions. This is the final version, so it replaces the Step 5 file.

## Deepening run (2026-11-27)

**Scope:** every Python block under a heading that carries the "added 2026-11, deepening" marker in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`. That gives 18 blocks. Matching notes: the lesson headings (for example "### 5.2b ... (learning prototype, added 2026-11, deepening)") put the marker inside a parenthesis, so the match is on "added 2026-11, deepening". The cheatsheet block sits under a plain "Added 2026-11 (deepening):" label, not a heading, so it is included and marked as such. No block is named as a failure in this file (the earlier Failures section says None), so no extra blocks were added.

**Interpreter:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python` (Python 3.12). Limit 60 seconds per run. Offline only. No package was installed, no API was called, and no port was bound.

**Work folder (copies and runs; nothing in the lesson folder changed except this file):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.8/`

## Summary

| Result | Count |
|---|---|
| Blocks found | 18 |
| Syntax OK (py_compile, all blocks) | 18 |
| PASS: standalone run, output matches the expected output in the text | 4 |
| PASS: combined or harness run, output matches the text | 3 |
| PASS: debug task's broken version fails as its text describes | 1 |
| RAN, exit 0, text gives no expected output to compare | 1 |
| FAIL | 0 |
| NOT RUN | 9 |

Standalone matches are Step 14, Step 16, Step 17 and Step 18. Combined or harness matches are Step 15 (with lesson 5.7), Part 4 fix 1 and Part 4 fix 2 (both with the debug Part 2 top half). Counting: 4 + 3 + 1 (debug as described) + 1 (lesson 5.7) = 9 ran, plus 9 not run = 18.

**NOT RUN (9), with reasons:**

| Count | Reason | Blocks |
|---|---|---|
| 6 | Needs `presidio_analyzer` or `presidio_anonymizer`, which are not in the venv. Installing them is not allowed. | lesson 5.2b, lesson 5.2c, lab Step 11, lab Step 12, lab Step 13, cheatsheet "Added 2026-11 (deepening)" block (a fragment that also needs a presidio `engine`) |
| 1 | Live Claude API call (`anthropic.Anthropic()` and `messages.create`). Not allowed offline. | lesson 5.6 policy classifier |
| 2 | Needs `guard_plus.py` or `output_guard.py` from earlier lab parts, which are not in this folder. | exercise Part B, solution Part 3 |

All 9 were checked with py_compile only.

## Run results

| Block (source, section) | How it was run | Result |
|---|---|---|
| lesson 5.7 downstream handling | Standalone | Exit 0. Definitions only, so the text gives nothing to compare. Its behaviour is checked through Step 15 below. |
| lab Step 14 policy verdict | Standalone. The block uses a fake client, so it is offline. | PASS, 7 of 7 lines match |
| lab Step 15 downstream | Standalone gives `NameError: bad_urls`, because the block is a fragment. The lab says to copy lesson 5.7 first, so it was run combined with lesson 5.7 as the lab instructs. | PASS, 12 of 12 lines match |
| lab Step 16 secrets and canary | Standalone | PASS, 5 of 5 lines match |
| lab Step 17 stream buffer | Standalone | PASS, 5 of 5 lines match |
| lab Step 18 judge calibration | Standalone | PASS, 5 of 5 lines match, including the timing lines 0.6 and 0.3 |
| debug Part 2 (broken follow-up code) | Standalone. The text says it should fail. | PASS as described. Line 2 prints `{}`, so the callback fails open on an exception (fault 4). Line 4 prints `['Your ID is 536-', '90-4399 ok']`, so the split SSN gets through (fault 5). Line 3 prints `['[blocked]']`, as the text says. |
| solution Part 4 fix 1 (`scrub_tool_output`) | Standalone gives no output (needs `redact_text`). Run with the debug Part 2 top half plus a test. The function is async, so the test calls it with `asyncio.run`. | PASS. A dict input raises `TypeError`, and the string input returns `updatedToolOutput` with `<US_SSN>`. |
| solution Part 4 fix 2 (`stream_with_check`) | Run with the debug Part 2 top half plus the two tests in the text | PASS. `['Your', '[blocked]']` and `['[blocked]']` |

Step 18 timing values were the same on this run. The lab says they can differ by a tenth of a second.

## Failures

| File | Where | Error | Likely cause |
|---|---|---|---|
| none | none | none | No block failed. Standalone `NameError` results for fragments (lab Step 15, solution Part 4 fixes, cheatsheet block) are expected, and were resolved by the combined runs above or counted as NOT RUN. |

## Not verified

- The presidio blocks (lesson 5.2b, 5.2c, Steps 11 to 13, cheatsheet): only py_compile. The venv has no `presidio_analyzer`, `presidio_anonymizer`, `spacy` or the `en_core_web_lg` model.
- The live API blocks (lesson 5.6): only py_compile. No API call was made.
- Exercise Part B and solution Part 3: only py_compile. They need the Part A files.
- The debug Part 2 fixed versions were verified only through the harness runs above, not as a full assembled file.
