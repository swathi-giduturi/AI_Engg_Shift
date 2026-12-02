# Code check: 10.4 Docker basics

- **Date:** 2026-11-27
- **Python used:** 3.12.13 (from the prepared check venv). The lesson's container target is `python:3.13-slim`, which was not run here (Docker was not run).
- **Packages:** every sample uses only the standard library (`os`, `urllib.request`, `csv`, `json`, `sys`, `tempfile`). No `anthropic`, `mcp`, `claude_agent_sdk` or `pydantic` imports, so no package import checks were needed. No package was installed.
- **Scope:** `lab.md`, `solution.md`, `exercise.md`, `debug.md`, `lesson.md`. `exercise.md` has no Python block (only a CSV and text). Bash, Dockerfile, console and mermaid blocks are not Python and were not run.
- **LIVE samples were not executed.** They need Docker and the `/data` bind mount, and they make a network request to `https://example.com`. They were only checked with `py_compile`.

## Sample results

| # | Source file and section | Type | Result | Notes |
|---|---|---|---|---|
| 1 | `lab.md`, Step 1, `probe.py` | LIVE | SYNTAX OK | Needs Docker, `/data` mount and network. Not run. |
| 2 | `solution.md`, Part 1, `summarise.py` | LIVE | SYNTAX OK | Needs Docker, `/data/orders.csv` and network (`--selftest` fetches example.com). Not run. |
| 3 | `lesson.md`, Part 1, `probe.py` | LIVE | SYNTAX OK | Same program as sample 1, split into functions. Needs Docker and network. Not run. |
| 4 | `debug.md`, Setup, `tally.py` (broken version) | OFFLINE | FAIL (as written, on host) | Ran `python tally.py` in the work copy. Output: `read notes: FAILED (FileNotFoundError)`. Its paths (`/data`) exist only inside the container, so the host run never reaches the stated symptoms. See failure 1. |
| 4b | `debug.md`, Setup, `tally.py`, verification copy | OFFLINE | PASS (logic only) | Copy with `/data/` and `/tmp/tally.json` redirected into the work folder. Output: `cache written to /data` then `words: 9`. This matches the word count the text promises. The copy is not the lesson's file. It only checks the logic. |
| 5 | `debug.md` / `solution.md`, fixed version | LIVE (no Python) | NOT RUN | The fix is in `run.sh` flags (`readonly`, `--tmpfs /tmp`) and `.dockerignore`. There is no fixed `tally.py`. Checking the fix needs Docker (`docker build`, `docker run`, `docker inspect`). Not run. |

Summary: 5 Python samples counted (samples 1 to 4 plus the verification copy 4b). 4 LIVE/OFFLINE checks were syntax-only or not run as described in the table.

## Failures

### Failure 1: `debug.md` broken `tally.py`, run as written on the host

- **Command:** `cd /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/work/lessons_10-guardrails-and-security_10.4-docker-basics/tally && /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/.venv/bin/python tally.py`
- **Real output (exit 0):**
  ```
  read notes: FAILED (FileNotFoundError)
  ```
- **Likely cause:** the script hard-codes `/data/notes.txt`. That path only exists inside the container after the `--mount` in `run.sh`. On this Mac `/data` does not exist, so the read fails before any of the symptoms in `debug.md` can appear. This is an environment limit of the host run, not a bug in the text. The symptoms (`.env` in the image, writable mount, failed `/tmp` write) need Docker to check. The redirected copy (4b) shows the logic is correct: `words: 9`.

No other failures. Nothing was guessed: the only results above are from commands that were actually run, and every LIVE sample is listed as not executed.

## Deepening run (2026-11-27)

- **Scope:** Python blocks under headings containing "(added 2026-11, deepening)" in `lesson.md`, `lab.md`, `exercise.md`, `debug.md`, `solution.md`, `cheatsheet.md`, plus the `debug.md` `tally.py` block named as a failure above. `lesson.md`, `exercise.md` and `cheatsheet.md` have no Python block under a deepening heading (their deepening blocks are Bash, Dockerfile, text, console or mermaid). `exercise.md` Part B and Part C fixtures are Dockerfiles and were used only as inputs to `dockerlint.py`.
- **Python used:** 3.12.13 from the prepared check venv. Pytest was not needed. No package was installed. Offline only. No Docker or cloud CLI was used. No port was bound.
- **Time limit:** every run had a 60 second limit (the runner's `subprocess` timeout). No run hit it.
- **Copies:** each block was copied into its own folder under `/private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/10.4/`. The results are in `.../deepen/10.4/results.json`. Two copies were changed only in their file paths, to keep writes out of `/tmp` and `/data`: the heartbeat path in `worker.py` and `healthcheck.py`, and the `/data` and `/tmp` paths in the `tally.py` verification copy. The lesson files were not changed.

### Counts

| Item | Count |
|---|---|
| Python blocks in scope | 8 |
| Blocks run | 6 (`lab.md` step 15, `lab.md` step 20, `solution.md` dockerlint, `solution.md` worker, `solution.md` healthcheck, `debug.md` tally as written) |
| Runs passed | 6 blocks, plus 1 verification copy of `tally.py` (paths redirected), plus the 5 dockerlint checks B1 to B5 |
| Not run (need Docker), syntax check only | 2 (`lab.md` step 24 `hog.py` and `forks.py`; `py_compile` OK for both) |
| Failures | 0 |

### Per-block results

| Block | Source | Result | Notes |
|---|---|---|---|
| `cache_sim.py` | `lab.md` step 15 | PASS | Output matches the 41-line text block exactly. |
| `slow.py` | `lab.md` step 20 | PASS (host signal check only) | SIGTERM sent after 2 s: exit 0, log is `started` then `got SIGTERM, exiting cleanly`. The `docker stop` timings were not run. |
| `hog.py` | `lab.md` step 24 | NOT RUN | Needs the `-m 64m` memory ceiling. Running it on the host would allocate memory without a limit. `py_compile` OK. |
| `forks.py` | `lab.md` step 24 | NOT RUN | Needs `--pids-limit`. `py_compile` OK. |
| `dockerlint.py` | `solution.md` Part 1b | PASS | B1 matches the expected 6 `WARN` lines and `6 warnings`, exit 1. B2 and B3 give `OK: no findings`, exit 0. B4 gives a one-line usage message, exit 2. B5 gives one `ERROR:` line, exit 2. B6 was not run because there is no Part A Dockerfile in the workspace. |
| `worker.py` | `solution.md` Part 1c | PASS | `--crash-after 1` prints tick 1 and `crashing on purpose`, exit 3. SIGTERM after 2.5 s gives `got SIGTERM, shutting down`, exit 0. Docker checks C2 to C9 were not run. |
| `healthcheck.py` | `solution.md` Part 1c | PASS | Missing file exit 1, fresh file exit 0, 60-second-old file exit 1, unreadable content exit 1. |
| `tally.py` (as written) | `debug.md` setup | PASS | On the host it prints `read notes: FAILED (FileNotFoundError)`. `debug.md` line 106 says this is what the host run does, so this matches the text. `/data` does not exist here. |
| `tally.py` (paths redirected) | verification copy | PASS (logic only) | Prints `words: 9` for the 9-word sample. The read-only `/data` behaviour and the `/tmp` write failure need Docker and were not checked. |

### Failures

| File | Where | Error | Likely cause |
|---|---|---|---|
| None | | | |

The earlier `Failure 1` entry above recorded the host run of `debug.md` `tally.py` as a failure. In this run it is a PASS, because `debug.md` says the host run fails with `FileNotFoundError` before any symptom appears.

### Still not verified

- Every Docker build and run, including `docker stop` timing, `docker inspect` health, the limit flags, `--restart` behaviour and `run_worker.sh`. The `FROM python:3.13-slim` image was not pulled.
- `lab.md` step 24 memory and process limits (`hog.py`, `forks.py`).
- `dockerlint.py` B6 on the Part A Dockerfile.
