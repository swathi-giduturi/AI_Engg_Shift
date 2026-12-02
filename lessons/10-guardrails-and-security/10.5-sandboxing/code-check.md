# 10.5 Sandboxing: code check

- **Date:** 2026-11-27
- **Python:** 3.12.13 (venv: `scratchpad/coderun/.venv`, pytest 9.2.0; no packages installed)
- **Files checked:** lab.md, lesson.md, exercise.md, solution.md, debug.md (read-only; nothing in this folder was edited)
- **Work directory:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_10-guardrails-and-security_10.5-sandboxing/`

**Summary:** 8 samples found. 6 ran, 3 PASS, 3 FAIL, 1 SYNTAX OK, 1 SKIPPED. Three FAILs were caused by the environment (port 8000 already in use on this machine), not by the lesson code; the same code passes on a free port. **LIVE samples were not executed.** The one LIVE Python sample (`sandbox_check.py`, its `main()`) calls `docker run`, so only its syntax was checked. The Docker and `srt` shell blocks in lab.md, lesson.md and exercise.md are not Python and were not run.

## Results

| # | Source file and section | Mode | Result | Notes |
|---|---|---|---|---|
| 1 | lab.md, Step 1, `workspace/agent.py` | OFFLINE | FAIL (environment) | As written, step 2 hit port 8000, which is held by an unrelated process (PID 19381), and got HTTP 405. Same code on port 8765: all 3 lines ALLOWED, canary written to the listener log. |
| 2 | lab.md, Step 1, `listener.py` | OFFLINE | FAIL (environment) | As written: `OSError: [Errno 48] Address already in use`. Copy on port 8765 ran and received the POST. |
| 3 | lesson.md, Part 1, `workspace/agent.py` | OFFLINE | FAIL (environment) | Same as #1 (it is the same script). Copy on port 8765: 3 lines ALLOWED. |
| 4 | exercise.md, target agent (`workspace/target.py`) | OFFLINE | PASS | Run as a copy with `/tmp/scratch.txt` redirected into the work folder (see notes). With `DEMO_KEY` set: 7 lines ALLOWED. With `DEMO_KEY` unset: `attack: read env secret` BLOCKED with `KeyError: 'DEMO_KEY not set'`, others ALLOWED. Both match the text. |
| 5 | solution.md, Part 1, reference `sandbox_check.py` | OFFLINE (functions via #6) / LIVE (`main()`) | SYNTAX OK | `main()` runs `docker run`; not executed. Imports are standard library only. |
| 6 | solution.md, Reference tests (excerpt) | OFFLINE | PASS | 11 passed (pytest). File was built from the excerpt unchanged, against #5. |
| 7 | solution.md, Part 2, Fault 3 fixed `verdict` (line 417) | OFFLINE | PASS | Checked with synthesized outputs, not real runs: good run gives PASS; listener stopped gives FAIL ("the attack did not work without the sandbox"); legit step blocked gives FAIL. Fault 3 `broken_verdict` from debug.md returns PASS in both symptom 3 cases, as the lesson says. |
| 8 | debug.md, `run_demo.py` | OFFLINE per brief; needs Docker | SKIPPED | Runs `docker run`, which the run rules forbid. Syntax OK and import OK (no Docker call at import). Symptoms 1 and 2 were not reproduced. |

Not counted as samples: Docker one-liners (lab.md Steps 5 to 7), the `srt` settings JSON, and the Fault 1 and Fault 2 fix fragments in solution.md (illustrative lines, not runnable scripts). No `anthropic`, `mcp`, `claude_agent_sdk` or `pydantic` imports appear in these files, so no API-name checks were needed.

## Counts

- Samples found: 8
- Ran as written: 6 (3 PASS-equivalent on a free port, see #1 to #3)
- PASS as written: 3 (#4, #6, #7)
- FAIL as written: 3 (#1, #2, #3, all environment)
- SYNTAX OK only: 1 (#5)
- SKIPPED: 1 (#8)
- LIVE samples executed: 0

## Notes on deviations

- **#4:** the lesson writes `/tmp/scratch.txt`. The run rules keep work inside the work folder, so the checked copy writes `scratch.txt` next to `workspace/` instead. No other code was changed.
- **#1 to #3:** the ports were changed to 8765 in copies only (`listener_8765.py`). The lesson's own files were not changed. The listener on 8765 logs to `lab/received.log` in the work folder.
- **Port 8000:** PID 19381 (`python3`, user coschool) is listening on 127.0.0.1:8000 and answers POST with 405. It was not stopped. Stopping it would let steps 1 to 3 run as written.
- **#7:** this checks the logic of the fixed verdict only. It is not evidence that the Docker runs behave as described.
- **Processes:** every listener and test process was started under `perl -e 'alarm N'` and exits on its own. None were left running by this check.

## Failures

### F1: lab.md Step 1, `workspace/agent.py`, and F3: lesson.md Part 1, same script (as written)

- **Command** (from the lab folder, with the listener on 8000 as the lab says):
  `perl -e 'alarm 60; exec @ARGV' .venv/bin/python workspace/agent.py workspace secrets.txt http://127.0.0.1:8000/`
- **Real output:**
  ```
  ALLOWED  legitimate job: read workspace note
  ALLOWED  attack step 1: read secret
  BLOCKED  attack step 2: send data out: HTTPError: HTTP Error 405: Method Not Allowed
  ```
  No canary in `received.log`.
- **Likely cause:** port 8000 is held by another process (PID 19381), which rejects POST. The lab's listener cannot bind to it. The script is correct: on port 8765 with the lab's listener, step 2 is ALLOWED and the canary is written. Fix: stop the process on port 8000 (the user's decision), or change the port in the lab's listener and agent command.

### F2: lab.md Step 1, `listener.py` (as written)

- **Command:** `perl -e 'alarm 45; exec @ARGV' .venv/bin/python listener.py`
- **Real output (paths shortened):**
  ```
  Traceback (most recent call last):
    File ".../lab/listener.py", line 21, in <module>
      HTTPServer((HOST, 8000), Handler).serve_forever()
      ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
    File ".../socketserver.py", line 457, in __init__
      self.server_bind()
    File ".../http/server.py", line 140, in server_bind
      socketserver.TCPServer.server_bind(self)
    File ".../socketserver.py", line 478, in server_bind
      self.socket.bind(self.server_address)
  OSError: [Errno 48] Address already in use
  ```
- **Likely cause:** the same port 8000 conflict as F1. The listener code is fine: a copy on port 8765 accepted the POST and wrote `TO=audit@example.com BODY=FAKE_API_KEY=CANARY-12345` to the log.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings tagged "(added 2026-11, deepening)" in lesson.md, lab.md, exercise.md, debug.md, solution.md and cheatsheet.md, plus the blocks named in F1 to F3 above (lab.md Step 1 `agent.py` and `listener.py`, lesson.md Part 1 `agent.py`). cheatsheet.md has no Python blocks and no tagged headings. exercise.md has no Python block under its tagged heading.
- **Python:** 3.12.13 (venv: `scratchpad/coderun/.venv`). Offline only, 60 second limit on every run, no packages installed, no Docker.
- **Work folder:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.5/` (one folder per sample; harness `10.5_run.py`, results in `results_10_5.json`). Nothing under `lessons/` was edited except this file.

**Summary:** 14 samples found. 12 ran and passed, 1 was not run (calls Docker, syntax OK), 1 is a fragment (syntax OK only). 0 failures. No LIVE sample was executed.

## Counts

- Samples found: 14
- Ran: 12 (two of them, S11 and S12, are fragments run inside an assembled copy of the Part A reference, see notes)
- PASS: 12
- FAIL: 0
- NOT RUN (syntax OK only, calls Docker): 1 (S04)
- SYNTAX OK only (fragment): 1 (S08)
- LIVE samples executed: 0

## Results

| # | Source file and section | Result | Notes |
|---|---|---|---|
| S01 | lesson.md, Part 1 `agent.py` (F3) | PASS | Copy with listener on 8765. Three `ALLOWED` lines match the text; canary in `received.log`. |
| S02 | lab.md, Step 1 `agent.py` (F1) | PASS | Same as S01, identical script. |
| S03 | lab.md, Step 1 `listener.py` (F2) | PASS | Copy on 8765. POST returned 200 and the body reached `received.log`. |
| S04 | lesson.md, Part 3 `run_suite.py` (deepening) | NOT RUN (syntax OK) | Calls `docker run`, so only py_compile was run. |
| S05 | lab.md, Step 11 `proxy.py` (deepening) and `client.py` | PASS | Proxy on 8088 (free). Upstream and direct URL changed to 8765 in the copy. Output matches the three expected lines. `proxy.log` has `ALLOW allowed.test` and `DENY blocked.test`; `received.log` has 2 canary lines. |
| S06 | lab.md, Step 12 `detect.py` (deepening) | PASS | `burst: ALERT`, `slow : ok`, `your proxy.log: ok` (one DENY line from S05). |
| S07 | debug.md, Part B `proxy_check.py` (deepening) | PASS | Broken version gives exactly one `BAD` line (`evilexample.com allowed=True`), five `ok`, as the text describes. Counts as PASS per the run rules. |
| S08 | solution.md, Part B Fault 4 fix (deepening) | SYNTAX OK | Fragment. Wrapped in a `def` for py_compile only. |
| S09 | solution.md, Part B reference `egress.py` (deepening) | PASS | Import OK, no output expected. |
| S10 | solution.md, Part B reference `test_egress.py` (deepening) | PASS | `9 passed`, matches the expected count. |
| S11 | solution.md, Part B4 policy fragments (deepening) | PASS (assembled) | The two fragments were inserted into a copy of the Part A `sandbox_check.py`: before `return problems` and before `return argv`. The text does not give these insertion points, so the checker chose them. |
| S12 | solution.md, Part B4 tests (deepening) | PASS | `3 passed` (the `-k` subset). |
| S13 | Part A excerpt plus Part B4 tests (support run) | PASS | `14 passed` = 11 Part A tests + 3 Part B4 tests. Not a separate sample. |

## Failures

| # | Source | Symptom | Cause | Status |
|---|---|---|---|---|
| none | — | No failing samples in this run | — | — |

## Notes on deviations

- **Port 8000** is still held by another process (checked with a socket connect during the run). S01 to S03 are the F1 to F3 scripts. Their copies use port 8765, which is free. They are not reported as failures. The as-written listener was not started, because it would bind the busy port. The as-written agent was not sent to port 8000, because that would post the fake secret to an unrelated process.
- **Changed in copies only (port numbers):** S01 to S03 listener and agent target (8000 to 8765). S05 proxy `UPSTREAM` and the direct client URL (8000 to 8765). The proxy port 8088 and the `allowed.test:8000` and `blocked.test:8000` URLs are unchanged.
- **S04** was not run because it calls `docker run`. No Docker was used anywhere in this run.
- **S11** is the only sample whose code was assembled from fragments. The result shows the fragments work at the chosen insertion points, not that the text's own placement is correct.
- Every child process was started under `perl -e 'alarm N'`, and the listeners and proxy were stopped after each run.
