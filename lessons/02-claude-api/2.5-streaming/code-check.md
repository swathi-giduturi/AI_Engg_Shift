# Code check: 2.5 streaming

## Deepening run (2026-11-27)

Scope: the 19 Python code blocks that sit under headings containing "(added 2026-11, deepening)" in lesson.md (4), lab.md (8), exercise.md (2), debug.md (2) and solution.md (3). No block named as a failure was listed, because this file did not exist before this run. Non-Python blocks under those headings (text, json, mermaid, bash) were not run, but the text blocks were used as expected output.

Environment: venv Python 3.12.13 (anthropic 2.14.0, pytest 9.2.0; fastapi not installed). Offline only, 60 second limit per run (none hit it). No port was bound, no package was installed, no live API was called.

### Counts

| Item | Count |
|---|---|
| Python blocks in scope | 19 |
| Ran and passed | 13 |
| Ran and failed as written | 2 |
| Not run (needs live API or missing package; py_compile only) | 4 |
| Expected-output blocks compared | 8 (7 lab/debug text blocks, plus the solution D.4 output for the applied fix) |
| Expected-output blocks not compared | 1 (lab.md "You should see" after Step 17, a live sample) |
| Extra runs of the fix applied to a copy (not in the 19) | 2, both passed |

Passed (13): lesson.md L554, lab.md L599, L658, L689, L771, L816, L946, L1017, debug.md L305, L324 (broken version, output matches the described symptom, counted as PASS), exercise.md L637, exercise.md L687 (checker run against the reference relay.py, 32 PASS lines), solution.md L376.

### Failures

| File and line | Block | Result | Cause |
|---|---|---|---|
| solution.md L543 | D.3 "except BaseException" fix, as written | py_compile: IndentationError, unexpected indent | It is a fragment of changed lines, not a standalone file. Applied to a copy of debug's buggy_relay.py, it passes (matches D.4 output). |
| solution.md L551 | D.3 narrow "except asyncio.CancelledError" fix, as written | py_compile: IndentationError, unexpected indent | Same as above. Applied to a copy (with `import asyncio` added), it passes. |

### Not run

| File and line | Why |
|---|---|
| lesson.md L472 | FastAPI relay. Needs the fastapi package (not installed in the venv) and a live API key to serve /chat. py_compile ok. |
| lesson.md L519 | TTFT fragment. Uses undefined `client` and `MODEL`, and needs the live API. py_compile ok. |
| lesson.md L665 | Tool runner with streaming. Live API, beta tool runner, claude-opus-5-5 (costly). `calculate_sum` is not defined in the block. py_compile ok. |
| lab.md L884 | Step 17 TTFT measurement. Five real streamed requests on claude-haiku-5-5 (small cost). py_compile ok. |

### Not covered by this run (noted 2026-12-01)

- The rewritten lesson.md Part 6 helpers (`recovery_action`, `with_continue`, `turn_with_recovery`) and the section 4 WebSocket sketch have no run record. The earlier lesson.md Part 6 block that passed was the older version.
- `recovery_action` was edited on 2026-12-01 to continue only for an open `text` block with shown text. It is a pure function and could be run offline, but it was not run when it was edited (no code execution in that session). Re-run it and record the result here.

### Setup notes

- Each block was copied into its own folder under `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/2.5/run-2026-11-27/`.
- Support files were copied verbatim from the lesson code, never written by hand: `lab_fake.py` (lab Step 14), `buggy_relay.py` (debug Part 2), `fake_async.py` (exercise Part B check kit), and `fake_stream.py` (exercise Part A check kit, not a deepening block).
- The exercise check (`check_relay.py`) was run against the reference `relay.py` from solution.md C.1, not a learner's file. It verifies the checker, not a learner's answer.
- Solution D.3 fixes were applied to copies of `buggy_relay.py` by string replacement. The lesson files were not changed.
- The lab Step 17 output (live sample) was not compared.
