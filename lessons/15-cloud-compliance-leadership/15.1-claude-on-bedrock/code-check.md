# 15.1 Code check

- **Date:** 2026-11-27
- **Python:** 3.12.13 (scratchpad venv, `.venv/bin/python`)
- **anthropic SDK:** 2.14.0 (installed in the venv; `AnthropicBedrockMantle` and `AnthropicBedrock` import OK)
- **Work folder (scratch copies, nothing in this lesson folder was edited):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_15-cloud-compliance-leadership_15.1-claude-on-bedrock/`

**LIVE samples were not executed.** They need a Bedrock account (AWS credentials or a bearer token), a Region and model access. They were only checked with `py_compile` and with import-name checks. No API call was made and no `ANTHROPIC_API_KEY` was set.

## Results

| # | Source file and section | Category | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 8 `offline_check.py` (line 323) | OFFLINE | PASS | Ran with the fake client. Printed 3 `turn` lines, `answer: Done.`, and `models used: {'anthropic.claude-sonnet-5'}`. Imports `agent_bedrock.py` (row 6), which makes no API call at import time. |
| 2 | solution.md, Part 1 `bedrock_preflight.py` (line 13) | OFFLINE | PASS | Runs clean (exit 0). Checked with the worked answer, not a student file. |
| 3 | exercise.md `check_exercise.py` (line 90) | OFFLINE | PASS | 38 of 38 checks PASS, run against the solution's `bedrock_preflight.py`. |
| 4 | debug.md, broken `bedrock_agent.py` (line 21) with `debug_check.py` (line 110) | OFFLINE | FAIL (as designed) | 0 of 3 checks pass, and each failure matches the symptom the text describes. See the failures section. |
| 5 | debug.md fixed version: solution.md fixes (lines 155, 169, 191) applied to `bedrock_agent.py`, with `debug_check.py` | OFFLINE | PASS | 3 of 3 checks PASS. The text gives the three fixes as snippets, not a whole file, so the fixed file was built by replacing those functions and the `MODEL` line. |
| 6 | lab.md, Step 0 fallback `agent_bedrock.py` (line 69) | LIVE | SYNTAX OK | Not run. Its `__main__` block calls Bedrock. Compiles, and `AnthropicBedrockMantle` imports. |
| 7 | lab.md, Step 3 `first_call.py` (line 200) | LIVE | SYNTAX OK | Not run. Needs Bedrock. Compiles, and the name imports. |
| 8 | lesson.md, section 3 example (line 240) | LIVE | SYNTAX OK | Not run. Same call as row 7. |
| 9 | lesson.md, Bedrock Regional example, `AnthropicBedrock` (line 394) | LIVE | SYNTAX OK | Not run. Compiles, and `AnthropicBedrock` imports. Uses a `us.` inference profile ID, which is a runtime-route example. |
| 10 | lab.md, Step 4 one-line fragment (line 229) | SKIPPED | SKIPPED | Fragment: a single `model=` line. Does not parse on its own, which is expected. |
| 11 | lab.md, Step 7 edit fragment (line 291) | SKIPPED | SKIPPED | Fragment that shows the edit to the top of the file. Compiles, but it is not a standalone script. |
| 12 | lesson.md, section 5 fragment (line 272) | SKIPPED | SKIPPED | Fragment; the loop is shown only as comments. Compiles, but it is not a runnable script. |

Totals: 5 OFFLINE run (4 PASS, 1 FAIL as designed), 4 LIVE syntax-only (4 SYNTAX OK), 3 fragments skipped.

## Failures

Only row 4 fails, and that is by design: `debug.md` says the broken file must show the three symptoms.

**Command:** `cd <work folder> && .venv/bin/python debug_check.py` (with the broken `bedrock_agent.py`)

**Real output:**

```
FAIL  A preflight accepts a Bedrock setup that has no ANTHROPIC_API_KEY  (SystemExit: ANTHROPIC_API_KEY is not set. Set it and try again.)
FAIL  B the agent runs to a final answer  (RuntimeError: Simulated 400: unknown model identifier 'claude-sonnet-5')
FAIL  C the setup log line does not contain the bearer token
```

**Likely cause:** the three faults named in debug.md. A: `preflight` still requires `ANTHROPIC_API_KEY`. B: `MODEL = "claude-sonnet-5"` has no `anthropic.` prefix. C: `describe_setup` writes the bearer token into the log line. Row 5 shows that the fixed version passes all three checks.

## Not verified

- No LIVE sample was run, so Bedrock behaviour, error wording, model access and IAM rules are all unverified here.
- `exercise.md` is meant to be checked against a student's own `bedrock_preflight.py`. Only the solution's file was run here.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings containing "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md, plus the debug task's broken `bedrock_agent.py` and `debug_check.py`, which row 4 above names as the failure. Samples 5 to 7 in lesson.md sit under "Deepening samples" and are included by position. Sample 4 is JSON, not Python. cheatsheet.md has no Python in scope.
- **Scratch copies:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/15.1/` (one folder per block, plus `debug_run/` and `exercise_run/`). Python: `.venv/bin/python` (3.12.13). Offline only, 60 s limit per run, no packages installed.
- **Counts:** 12 blocks in scope. 9 run offline, 3 not run (1 needs boto3, which is not in the venv, and 2 are live Bedrock calls).

| Result | Count | Blocks |
|---|---|---|
| PASS | 8 | lab L423, lab L464, lab L527, lab L592, exercise L311 (30 of 30 checks), debug L21 (imports cleanly), solution L147 (module, exit 0), solution L305 (snippet, exit 0) |
| PASS (designed failure) | 1 | debug L128 `debug_check.py` against the broken `bedrock_agent.py`: A, B, C and D all FAIL, as debug.md describes |
| FAIL | 0 | none |
| NOT RUN | 3 | lesson L576 (boto3 missing, not installed), lesson L600 and L623 (live Bedrock `converse` calls, py_compile only) |

Printed output matched the "You should see" text blocks exactly for lab L423, L464, L527 and L592.

## Failures

No unexpected failures. The one failing run is the debug task's designed failure.

| Block | Command | Result | Notes |
|---|---|---|---|
| debug.md L128 `debug_check.py` (with broken `bedrock_agent.py`) | `cd debug_run && .venv/bin/python debug_check.py` | FAIL A, B, C, D (designed, PASS) | A: `SystemExit: ANTHROPIC_API_KEY is not set`. B: `Simulated 400: unknown model identifier 'claude-sonnet-5'`. C: bearer token appears in the setup log. D: retry decided by the error text. |
| lesson.md L576 (sample 5, boto3 client) | `.venv/bin/python block.py` | NOT RUN | `ModuleNotFoundError: No module named 'boto3'`. py_compile OK. Not installed, per the rules. |
| lesson.md L600 (sample 6, Converse with caching) | py_compile only | NOT RUN | Live Bedrock call. Also uses `client` from sample 5, so it is a fragment. |
| lesson.md L623 (sample 7, error handling) | py_compile only | NOT RUN | Live Bedrock call. Also uses `client` from sample 5, so it is a fragment. |

## Not verified

- The three live samples were not run. Bedrock behaviour, error wording, model access and the `us.` profile ID are unverified here.
- Exercise L311 was run against the worked answer `bedrock_ops.py` (solution L147), not a student's file. The text names `check_ops.py`; the copy here is `check_exercise.py`.
- Solution L147 and L305 have no printed output in the text, so they count as PASS on exit 0 only.
