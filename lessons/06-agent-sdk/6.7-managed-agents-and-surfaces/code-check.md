# Code check: 6.7 Managed Agents and surfaces

**Date:** 2026-11-27
**Python:** 3.12.13 (venv in the code-runner scratchpad)
**anthropic SDK installed:** 2.14.0
**Files checked:** lab.md, lesson.md, exercise.md, solution.md, debug.md (solution.md and exercise.md were read after the attempt sections, as the text asks)

**LIVE samples were not executed.** Nothing here called the Claude API, a hosted Managed Agents session, or Claude Code. No ANTHROPIC_API_KEY was set. The LIVE samples only got a syntax check and a check that the SDK names they use exist.

Working files (not in this folder): `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_06-agent-sdk_6.7-managed-agents-and-surfaces/`

## Sample table

| # | Source file and section | Class | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 1 (`tickets.py`) | OFFLINE | PASS | Prints `Login page returns 500 for all users`, as the lab says. |
| 2 | lab.md, Steps 2 to 6 assembled into one file (`lab_managed_triage.py`) | LIVE | SYNTAX OK | Steps 3 to 6 are edits to step 2's file, so I joined them into the final state. Not run. |
| 3 | lesson.md, 5.1 (`lesson_5_1_triage.py`) | LIVE | SYNTAX OK | Not run. |
| 4 | lesson.md, 5.2 permission policy | fragment | SKIPPED | Uses an undefined `client`. Compiles. Not a module. |
| 5 | solution.md, Part 1 handler (`solution_handler.py`) | OFFLINE | PASS | Tested with `test_handler.py`: 12 passed. See note A. |
| 6 | solution.md, Debug fault 2 excerpt | fragment | SKIPPED | Compiles. Excerpt with `...`. |
| 7 | solution.md, Debug fault 3 excerpt | fragment | SKIPPED | Starts with `elif`, so it is not a module and does not compile on its own (`SyntaxError: invalid syntax`). It is an excerpt of the loop, not a runnable sample. |
| 8 | exercise.md, synthetic data block | fragment | SKIPPED | Data only. Compiles. |
| 9 | debug.md, broken triage client (`debug_broken.py`) | OFFLINE | FAIL (real SDK) | Fails before any request. Symptoms 1 to 3 reproduced only under the mock harness. See failures. |
| 10 | debug.md, fixed version (`debug_fixed.py`) | OFFLINE | PASS (mock) | Runs clean under the mock harness. Reconstructed from solution.md's fixes. See note B. |

**Totals**
- Runnable samples: 4 OFFLINE (`tickets.py`, `solution_handler.py` + tests, broken debug, fixed debug)
- Ran and passed: 3 (samples 1, 5, 10)
- Failed: 1 (sample 9, against the real SDK)
- LIVE, syntax OK: 2 (samples 2, 3)
- LIVE, executed: 0
- Fragments, skipped: 4 (samples 4, 6, 7, 8)
- Skipped for missing packages: 0. Packages present: anthropic, pydantic, mcp, claude-agent-sdk, pytest.

## SDK name check (LIVE samples, not executed)

All names used by the LIVE samples exist in the installed SDK (checked by import and `inspect.signature`):
- `from anthropic import Anthropic`
- `client.beta.agents.create` (params include `name`, `model`, `system`, `tools`)
- `client.beta.environments.create` (params include `name`, `config`)
- `client.beta.sessions.create` (params include `agent`, `environment_id`, `budget`)
- `client.beta.sessions.delete(session_id)`, `client.beta.sessions.retrieve`
- `client.beta.sessions.events.send(session_id, events=...)`
- `client.beta.sessions.events.stream(session_id, ...)`

This checks that the names exist. It does not check the field values (for example, that `"50"` is accepted by the live API). That needs a live run.

## Failures

### Sample 9: debug.md broken triage client

**Command** (working directory is the work folder above):
```
perl -e 'alarm 60; exec @ARGV' /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python debug_broken.py
```

**Real error** (first lines, as printed; the exact last line is the TypeError):
```
Traceback (most recent call last):
  File ".../work/lessons_06-agent-sdk_6.7-managed-agents-and-surfaces/debug_broken.py", line 11, in <module>
    agent = client.beta.agents.create(
            ^^^^^^^^^^^^^^^^^^^^^^^^^^
  File ".../anthropic/resources/beta/agents/agents.py", line 155, in create
    return self._post(
           ^^^^^^^^^^^
  File ".../anthropic/_base_client.py", line 1696, in post
    return cast(ResponseT, self.request(cast_to, opts, stream=stream, stream_cls=stream_cls))
           ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File ".../anthropic/_base_client.py", line 1247, in request
    return self._request(cast_to, options, stream=stream, stream_cls=stream_cls)
           ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File ".../anthropic/_base_client.py", line 1281, in _request
    response, prepared = self._attempt_request(
...
TypeError: "Could not resolve authentication method. Expected one of api_key, auth_token, or credentials to be set. Or for the `Authorization` header to be explicitly omitted"
```
Exit code 1.

**Likely cause.** No `ANTHROPIC_API_KEY` is set in this sandbox, and the run must not set one. The SDK stops while it builds the request headers, before any HTTP call. So the real SDK never reaches the 400 that debug.md describes as symptom 1. This is an environment limit, not a fault in the file.

**What the mock showed (not the real API).** `mock_harness.py` replaces `anthropic` with a fake that encodes only the rules the text states: budget amount must be whole cents, a stream only sees events emitted after it opens, and a finished turn goes `session.status_idle` with `end_turn`. Under that fake:
- Broken file as written: `400 invalid_request: budget amount '0.50' must be whole cents` at session creation. Matches symptom 1.
- Broken file with only the amount fixed (`debug_variant_fix1.py`): no events printed, the stream has nothing to read, and the loop would block. Matches symptom 2.
- Broken file with amount and stream order fixed (`debug_variant_fix1_2.py`): both answers printed, the `end_turn` idle is ignored, and the loop would block. Matches symptom 3.

The mock is my stand-in for the API, so it confirms the logic the text describes. It does not confirm that the live API behaves this way. Only a live run can do that.

## Notes

- **A. Solution handler tests.** solution.md gives a test sketch, not a test file. I wrote `test_handler.py` from the ten cases in exercise.md, plus two small extra checks (no-match search, data present). All 12 pass. The test file is mine, not from the text.
- **B. Fixed debug version.** solution.md gives the three fixes as snippets, not a full fixed file. `debug_fixed.py` applies those fixes to the broken file. The variant files `debug_variant_fix1.py` and `debug_variant_fix1_2.py` are my own intermediate steps used to reproduce symptoms 2 and 3.
- **C. Lab steps 9, 10, 11, 12 and 13** are prose or commands with no runnable Python block. Not checked.
- **D. Live parts not run:** lab steps 2 to 8 and 9 to 11, lesson 5.1, lesson 5.2, exercise Part C. Any run creates hosted agents, environments and sessions that cost money and need cleanup. None were created.
