# Code check: 15.2 Claude on Vertex AI

**Date:** 2026-11-27
**Python:** 3.12.13 (virtual environment in the scratchpad coderun folder; anthropic 2.14.0 and pydantic and pytest installed; google-auth NOT installed)
**Work folder (copies of the code, not run from this lesson folder):** /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_15-cloud-compliance-leadership_15.2-claude-on-vertex-ai/

**LIVE samples were not executed.** No Claude API, Vertex, Bedrock or Google Cloud call was made. No API key was set or used. The LIVE samples were only checked with `py_compile` and with import checks.

## Sample table

| # | Source file and section | Type | Result | How it was checked |
|---|---|---|---|---|
| 1 | solution.md, Part 1 (`route_kit.py`, reference answer) | OFFLINE | PASS | Ran through check 2 below (module imports with no cloud extras) |
| 2 | exercise.md, "How to check Part A" (`check_routes.py`) | OFFLINE | PASS | `python check_routes.py`, run against the reference `route_kit.py` from sample 1: 38 of 38 checks passed, exit 0. This checks the checks, not a learner's file. |
| 3 | debug.md, "The code" (`route_plan.py`, broken) | OFFLINE | PASS (runs; all three symptoms reproduced) | Three commands from "How to run it" run; output recorded below |
| 4 | debug.md fixed version (`route_plan_fixed.py`, assembled by applying the fixes in solution.md Part 3 and the Fault 2 text) | OFFLINE | PASS | Output matches the "Expected output after all three fixes" block in solution.md |
| 5 | lesson.md, Section 5 Part 1 (route function script) | LIVE | SYNTAX OK | `py_compile`; import names checked |
| 6 | lab.md, Step 3 (`vertex_hello.py`) | LIVE | SYNTAX OK | `py_compile`; import names checked |
| 7 | lab.md, Step 4 (route chooser, `calendar_agent.py` replacement) | LIVE | SYNTAX OK | `py_compile` on the snippet alone (the 2.2 loop file it replaces is not in this folder) |
| - | lesson.md, Section 5 Part 2 loop (fragment that uses `client` and `tools` from earlier code) | SKIPPED | SKIPPED (fragment) | Not a standalone script |
| - | lab.md, Step 5 probe (fragment that uses `client`, `tools`, `TASK`) | SKIPPED | SKIPPED (fragment) | Not a standalone script |
| - | solution.md, Part 3 Fault 1 and Fault 3 fix snippets | folded into sample 4 | - | Used only to build `route_plan_fixed.py` |
| - | Non-Python blocks (lesson.md mermaid and cURL; lab.md Step 2 cURL) | not in scope | - | Not Python. The cURL calls go to an external host and were not run. |

## Import and syntax checks

- `from anthropic import AnthropicVertex, AnthropicBedrockMantle, Anthropic`: OK (all three names exist in the installed anthropic 2.14.0).
- `py_compile` of `vertex_hello.py`, `calendar_agent_route_step4.py` and `lesson_route_script.py`: exit 0 for all three.

## Offline run details

**Sample 2, `check_routes.py`:** 38 of 38 PASS, exit 0.

**Sample 3, `route_plan.py` (broken), as stated in debug.md:**

- `python route_plan.py vertex us-east5 claude-sonnet-5-5 tool_use,web_search` gives `model: anthropic.claude-sonnet-5-5`, `host: us-east5-aiplatform.googleapis.com (regional, +10%)`, `problems: ['web_search is not supported on vertex']`. Symptom 1 (Bedrock prefix on Vertex) and symptom 3 (web search wrongly flagged on Vertex) are reproduced. Symptom 2 (no endpoint warning) is reproduced: the problems list has no regional message.
- `NEWER_MODEL=no python route_plan.py vertex us-east5 claude-haiku-4-5-20251001 tool_use` gives `model: claude-haiku-4-5@20251001`, `problems: []`. Matches the debug text.
- `python route_plan.py bedrock us-east-1 claude-sonnet-5-5 tool_use,web_search` gives `problems: ['web_search is not supported on bedrock']`. Matches the debug text.

**Sample 4, `route_plan_fixed.py`:**

- `python route_plan_fixed.py vertex us-east5 claude-sonnet-5-5 tool_use,web_search` gives `problems: ['regional endpoints do not serve this model']`. Matches solution.md.
- `NEWER_MODEL=no python route_plan_fixed.py vertex us-east5 claude-haiku-4-5-20251001 tool_use` gives `model: claude-haiku-4-5@20251001` and `problems: []`. Matches solution.md.
- `python route_plan_fixed.py bedrock us-east-1 claude-sonnet-5-5 tool_use,web_search` gives `problems: ['web_search is not supported on bedrock']`. Matches solution.md.

## Failures

None. No OFFLINE sample failed, and no LIVE sample had a syntax or import error.

## Notes

- `google-auth` is not installed in the venv. `AnthropicVertex` needs it at runtime when a client is built, so the LIVE Vertex samples would fail at construction here. This does not affect the syntax result. Those samples were not run, so this is not verified.
- The Vertex client's environment variable names, the real error text for the lab's failure steps, and the live model and region behaviour are not checked by this run. They need a real Google Cloud project to verify.
- macOS has no `timeout` command, so every run was wrapped with `perl -e 'alarm 60; exec @ARGV'`.
- Nothing in the lesson folder was edited. The only file created here is this one.

## Deepening run (2026-11-27)

**Scope:** every Python code block under a heading containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md (15 blocks). cheatsheet.md has no Python block under a deepening heading (its blocks there are text and bash, not run). The Failures section of the sample table above is "None", so no extra block was added for a named failure.

**Environment:** Python 3.12.13 venv in the scratchpad coderun folder (anthropic 2.14.0, pytest 9.2.0; google-auth NOT installed). Each block was copied to its own folder under the scratchpad `coderun/deepen/15.2/` (names start with `d27_`). Every run was wrapped in a 60 second limit (`perl -e 'alarm 60; exec @ARGV'`). Offline only: no Claude, Vertex, Bedrock or gcloud call, no API key, no Docker, no package install, no port bound.

**Counts**

| Result | Count |
|---|---|
| Python blocks found under deepening headings | 15 |
| Run directly, exit 0, printed output matches the text (or no output is stated) | 11 |
| Assembled fixed copy run (debug fixes from solution.md, see below) | 1 |
| Compiled only, LIVE (needs a Google Cloud project, one step is paid) | 2 |
| Fragments compiled only, folded into the assembled fixed copy | 2 |
| Failures | 0 |

**Per-block results**

| # | File and section | Type | Result | How it was checked |
|---|---|---|---|---|
| 1 | lesson.md, Part 3 (`AnthropicVertex()` from environment) | LIVE | COMPILE OK, not run | `py_compile`. Makes a Vertex call. |
| 2 | lesson.md, Part 4 (retry wrapper) | Fragment, run with harness | PASS | Uses `client` and `MODEL` from earlier code, so a harness added a stub client (not the SDK) that raises 429 twice, then succeeds. Block ran verbatim: reply `end_turn` after 3 calls. |
| 3 | lab.md, Step 12 (`vertex_config.py`) | OFFLINE | PASS | Output matches the 9 lines under "You should see". |
| 4 | lab.md, Step 12 optional SDK check | OFFLINE (no request sent) | PASS | Printed `https://us-east-aiplatform.googleapis.com/v1/`. The lab allows a trailing slash. Built with a dummy `access_token`, so google-auth was not needed on this path. The no-token path was not tested. |
| 5 | lab.md, Step 13 (`retry_demo.py`) | OFFLINE | PASS | Four lines match exactly, including sleeps `[1.0, 2.0, 4.0, 8.0, 16.0, 32.0, 60.0]`. |
| 6 | lab.md, Step 14 (`batch_demo.py`) | OFFLINE | PASS | Five lines match exactly. |
| 7 | lab.md, Step 15 (`cache_think.py`) | OFFLINE | PASS | Nine lines match exactly. |
| 8 | lab.md, Step 16 (`quota_math.py`) | OFFLINE | PASS | Three lines match exactly (21.6, 216.0 and binding limits). |
| 9 | lab.md, Step 17 (`policy_demo.py`) | OFFLINE | PASS | Eight lines match exactly. |
| 10 | lab.md, Step 18 (optional, paid) | LIVE, paid | COMPILE OK, not run | `py_compile`. Makes real Vertex calls and costs money. |
| 11 | exercise.md, "How to check Part D" (`check_ops.py`) | OFFLINE | PASS | Run against the reference `ops_kit.py` from solution.md Part 5 (copied next to it). 35 of 35 PASS, exit 0. This checks the checker and the reference, not a learner's `ops_kit.py`, which was not in the folder. |
| 12 | debug.md, Part 2 "The code" (`ops_check.py`, broken) | OFFLINE | PASS (fault reproduced) | Output matches the symptoms text: `300 ... binding: qpm`, `600 ... binding: qpm`, and `False True True False`. The broken version fails as the text describes. |
| 13 | solution.md, Part 5 (`ops_kit.py`, reference) | OFFLINE module | PASS | Import OK. Also used by row 11. |
| 14 | solution.md, Part 6, Fault 4 fix (`utilisation`) | Fragment | COMPILE OK | `py_compile`. Folded into row 16. |
| 15 | solution.md, Part 6, Fault 5 fix (`CACHE_MIN`, `cacheable`) | Fragment | COMPILE OK | `py_compile`. Folded into row 16. |
| 16 | Assembled: debug.md broken copy with the fixes from rows 14 and 15 | OFFLINE | PASS | Built by string replacement (each target found once). Output matches "Expected output after both fixes": 49.2 and 98.4 percent, binding `input_tpm`, then `True False False False`. |

**Failures**

| # | File and section | Expected | Got | Likely cause |
|---|---|---|---|---|
| - | None in this run | - | - | - |

**Not verified in this run** (needs a real Google Cloud project; not run here): the environment variable names `AnthropicVertex` reads, the real error text and `status_code` from the SDK (lab step 18, item 1), forced `tool_choice` on the Vertex route (lab step 18, item 2), the count-tokens and request-response logging endpoints, and the live quota numbers.

**Notes**

- Row 2 uses scratch harness code only to supply the `client` and `MODEL` names the lesson leaves to earlier code. Row 16 uses string replacement to apply the two fixes. Both helper files are in the scratchpad folder, not in the lesson files.
- No file in the lesson folder was edited in this run except this file, which had a section appended.
