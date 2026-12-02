# 13.7 code check

**Date:** 2026-11-27
**Python:** 3.12.13 (checker venv in the session scratchpad). The lab text targets `python:3.13` in Docker. Docker was not run.

**Scope:** every Python code block in `lab.md`, `solution.md`, `exercise.md` and `debug.md`. `lesson.md` has no Python blocks. The bash, Dockerfile, `compose.yaml`, `requirements.txt` and `deploy.sh` blocks are not Python and were not executed.

**LIVE samples were not executed.** The one LIVE sample got only `py_compile` and an import-name check. Nothing in it was run.

**Work directory (all generated files and harness scripts):** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_13-cicd-and-deployment_13.7-deploy-agent-service/`. Nothing in this lesson folder was edited except this file.

## Results

| # | Source (file, section) | Sample file (in work dir) | Class | Result | Notes |
|---|---|---|---|---|---|
| 1 | `debug.md`, broken `server.py` | `debug_broken/server.py` | OFFLINE | FAIL as-is, symptoms reproduced on a port-swapped copy | Unchanged run failed with `Address already in use` because port 8000 is held by other local processes on this Mac. The copy `debug_broken_freeport/server.py` replaces the two `8000` literals with a free port. On that copy: `/health` returns 200 with nothing configured, `/ask` returns 500 `MCP_SERVER_URL is not set`, and the socket is bound to `127.0.0.1` only. |
| 2 | `solution.md`, debug fixes (Faults 1 and 3, assembled) | `debug_fixed/server.py` | OFFLINE | PASS (13 of 13 checks) | `solution.md` has no complete fixed file. The fixes were applied to file 1 by script, and the snippets were applied exactly as written. The result has one extra `import urllib.request` line (from the snippet, harmless). Fault 2 is a shell command, not Python. Fixed server: `/health` returns 503 when `MCP_SERVER_URL` is unset, binds `0.0.0.0`, returns 200 when a reachable tool server is set, and 503 when set but unreachable. |
| 3 | `solution.md`, Part A `release_sim.py` (reference) | `release/release_sim.py` | OFFLINE | PASS (49 of 49, `ALL PASS`) | `solution.md` said a full `ALL PASS` was not confirmed. It is now confirmed on Python 3.12. |
| 4 | `exercise.md`, `check_release.py` | `release/check_release.py` | OFFLINE | PASS | Run as `python3 check_release.py` against sample 3 (cwd is the `release/` folder). |
| 5 | `lab.md`, Part A Step 1, `mcp_stub.py` | `lab_partA/mcp_stub.py` | OFFLINE | PASS | Run as local processes on loopback, not in Docker. Checks: `/health` 200 with token, 503 without token; POST 401 without or with a wrong bearer; 200 with 2 notes for `milk`; 404 for the wrong tool name; SIGTERM exits in 0.51 s. |
| 6 | `lab.md`, Part A Step 2, `agent.py` | `lab_partA/agent.py` | OFFLINE | PASS | Run against sample 5 on loopback, not through Compose. `v1`: `/health` 200, `/ask?q=milk` 200 with `found: 2`, token count in logs 0, SIGTERM exits in 0.51 s. `v2` (`bad-tool`): `/health` still 200, `/ask` 502, log line `tool call failed: HTTPError`. `v3` (`needs-new-setting`): `/health` 503 with `missing_settings: ["NOTES_REGION"]`. |
| 7 | `lab.md`, Part B `real_mcp/server.py` | `lab_partB/real_mcp/server.py` | OFFLINE (local run only) | PASS | Run locally with `uvicorn server:app` on loopback, not in Docker and not on Cloud Run. Import without the token fails clearly. With the token: no token 401, wrong token 401, good token 200. Bad `Host` header 421. The token string does not appear in server output. `mcp` 2.3.0 is installed. |
| 8 | `lab.md`, Part B `hosted_agent/hosted_agent.py` | `lab_partB/hosted_agent/hosted_agent.py` | LIVE | SYNTAX OK | Needs Cloud Run ID tokens, so it was not run. `py_compile` passed. Names verified: `mcp.Client`, `mcp.client.streamable_http.streamable_http_client` (has `http_client` parameter), `httpx2.AsyncClient` (has `headers` and `timeout`), `httpx2.Timeout`, `Client.list_tools`. Import check SKIPPED for `google.auth` and `google.oauth2.id_token` because the `google-auth` package is not installed. |

Not Python samples and not runnable here: the `deploy.sh` bash script (`debug.md`), the Dockerfiles, `compose.yaml`, the `requirements.txt` files, and the `curl`, `gcloud` and `docker` commands in `lab.md`. Those need Docker, Compose, gcloud or a Google Cloud project.

The four debug-fix snippets in `solution.md` (the port fix and the `/health` fix, each shown as a fragment) were not counted as separate samples. They are covered by row 2.

## Totals

- Samples found: 8 (7 OFFLINE, 1 LIVE)
- OFFLINE run: 7. PASS: 6. FAIL: 1 (row 1, as-is run).
- LIVE: 1, syntax-only, SYNTAX OK (partial import check skipped, see row 8).
- SKIPPED as a whole sample: 0. Missing package noted: `google-auth` (row 8, import part only).

## Failures

### Row 1: `debug_broken/server.py` (unchanged file)

- **Command:** `cd <work>/debug_broken && /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python server.py`
- **Real error (last lines of the traceback):**
  ```
  File ".../debug_broken/server.py", line 30, in <module>
      server = HTTPServer(("127.0.0.1", 8000), Handler)
  File ".../socketserver.py", line 478, in server_bind
      self.socket.bind(self.server_address)
  OSError: [Errno 48] Address already in use
  ```
- **Likely cause:** environment, not the code. Port 8000 is already held on this Mac by other processes (`lsof` showed PIDs 19381 and 65272). The debug file hard-codes port 8000, so it cannot start on this machine while those processes run. I did not stop them. Re-running on a machine where port 8000 is free would still show the same symptoms, which the port-swapped copy reproduced.

## Changes made to run samples (not edits to the lesson)

- Row 1: a copy with the port literal changed to a free port was run for the symptom checks. The original was run unchanged and failed as shown above.
- Row 2: the fixed file was assembled by script from the `solution.md` snippets. It is not a file that `solution.md` provides.
- Rows 5 to 7: the stand-ins ran as local processes on `127.0.0.1` with free ports. Docker, Compose and Cloud Run were not used. The "private network" check in the debug task (symptom 1) was approximated by checking the loopback-only bind and a refused connection from this Mac's LAN address. It is not a container test.
- The lab's SIGTERM expectation ("about a second or two") was measured at 0.51 s for both the stub and the agent.

## Deepening run (2026-11-27)

**Python:** 3.12.13 (checker venv in the session scratchpad). **Work directory:** `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/13.7/` (one folder per sample). Nothing in this lesson folder was edited except this file. Every run had a 60 second limit. Offline only: no paid or live API, no Docker, no cloud CLI, no package installs.

**Scope:** every Python block under a heading containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md` and `cheatsheet.md`, plus the block named as a failure in the earlier run (`debug.md`, broken `server.py`). The deepening headings hold 7 Python blocks (all in `lab.md`, `exercise.md` and `solution.md`). `lesson.md` and `cheatsheet.md` have no Python blocks under those headings.

**Counts**

- Samples: 8 (7 deepening blocks, 1 failure block from `debug.md`)
- OFFLINE run: 8. PASS: 8. FAIL: 0.
- LIVE: 0. Not run: 0. Packages installed: 0.

**Results**

| # | Source (file, section) | Folder (in work dir) | Result | Notes |
|---|---|---|---|---|
| 1 | `lab.md`, Step C1 probes | `lab_C1_probes/main.py` | PASS | Output matches the 9 tick lines and 3 summary lines in the text. |
| 2 | `lab.md`, Step C2 gate | `lab_C2_gate/main.py` | PASS | Output matches the 5 lines in the text. |
| 3 | `lab.md`, Step C3 sessions | `lab_C3_sessions/main.py` | PASS | Output matches the 3 lines in the text. |
| 4 | `lab.md`, Step C4 rollback scope | `lab_C4_traffic_rollback/main.py` | PASS | Output matches the 3 lines in the text. |
| 5 | `lab.md`, Step C5 lint | `lab_C5_lint_workflow/workflow_lint.py` | PASS | Run on `deploy.yml` (the lesson's Part 7 YAML, copied by script, 19 lines) gives the 4 expected lines, exit 0. Run on `deploy_nolid.yml` (same file without the `id-token` line) gives the expected FAIL line, `1 problem(s)`, exit 1. |
| 6 | `exercise.md`, "How to check it works" | `exercise_check_it_works/check_planner.py` | PASS | Imports `deploy_planner` from block 7. 23 of 23 cases print `PASS`, then `ALL PASS`, exit 0. This checks the reference planner, not a learner's file. |
| 7 | `solution.md`, Part A2 `deploy_planner.py` | `solution_A2_deploy_planner/main.py` (copied as `deploy_planner.py`) | PASS | Runs with no output and exit 0. Its behaviour is covered by block 6. |
| 8 | `debug.md`, broken `server.py` (failure row from the earlier run) | `debug_broken_server/server.py` (unchanged), `debug_broken_freeport/server.py` (port copy) | PASS (as described) | See the note below. On the free-port copy: `/health` 200 with nothing configured. `/ask` 500 with `MCP_SERVER_URL is not set`, and 200 when the variable is set. The socket accepts loopback and refuses `192.168.1.3`. These match symptoms 1 to 3 in `debug.md`. |

**Note on block 8.** The unchanged file was run on port 8000 and failed with `OSError: [Errno 48] Address already in use`. Port 8000 is held by other processes on this Mac, so that is an environment problem, not a result. Per the rules, the copy on free port 18473 (the only changed literal) was used for the checks. The broken version failing as its text describes counts as PASS.

**Not checked in this run:** the Part B and Part C deploy steps (Cloud Run, Docker, Compose, GitHub Actions) and the `gcloud`, `curl` and `docker` commands in `lab.md`. Those are not Python blocks in the deepening scope, or they need Docker or cloud access. The deepening section of `lab.md` Part B and the `google-auth` import check from the earlier run are also unchanged by this run.

**Failures**

| # | Source | Command | Error | Likely cause | Status |
|---|---|---|---|---|---|
| none | | | | | No failures in this run. |

## Changes made to run samples

- Block 5: `deploy.yml` and `deploy_nolid.yml` were created by script from the lesson's Part 7 YAML block. The lesson text was not edited.
- Block 6 and 7: `deploy_planner.py` is the `solution.md` reference copied into the exercise folder so that `check_planner.py` can import it.
- Block 8: the free-port copy changes the port literal `8000` to `18473`. The original file was run unchanged once and failed as described above.
