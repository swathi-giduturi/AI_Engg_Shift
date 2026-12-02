# 10.4 Rubric — grade your own exercise

Use this on your `orders/` project from `exercise.md`. Grade it before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | The image builds and the strict run prints the expected JSON | Check 1 |
| M2 | The selftest run prints five `PASS` lines and exits 0 | Check 3 and `echo $?` |
| M3 | The loose run shows `FAIL` for the network, and for the write to `/data` too unless host ownership blocks that write (then you recorded it) | Check 4 |
| M4 | The Dockerfile uses `FROM`, `WORKDIR`, `COPY`, `RUN`, `USER` and an exec-form `CMD` | Read it |
| M5 | The container runs as a non-root user | Check 6 |
| M6 | `.dockerignore` lists `.env`, `.venv` and `data`; `.env` is not in the image | Check 7 |
| M7 | The data folder is mounted with `--mount ...,readonly`, and nothing else is mounted | Read `run.sh` |
| M8 | The strict run has `--network none`, `--read-only` and `--tmpfs /tmp` | Read `run.sh` |
| M9 | `REPORT_TITLE` is passed with `-e REPORT_TITLE` and its value is in no file | Read `run.sh`, Dockerfile |
| M10 | No secret value is in the Dockerfile, in `run.sh` or in the code | Check 9 |
| M11 | Every `docker run` flag comes before the image name | Read `run.sh` |
| M12 | A missing data file gives one `ERROR:` line and exit 1, not a stack trace | Check 5 |
| M13 | Standard library only | Read your imports |
| M14 | The host `data/` folder holds only `orders.csv` at the end | Check 10 |
| M15 (added 2026-11, deepening) | `dockerlint.py` prints the six expected findings for `bad.Dockerfile` with the right rule ids and line numbers, and exits 1 | Check B1 |
| M16 (added 2026-11, deepening) | `good.Dockerfile` and `edge.Dockerfile` give `OK: no findings` and exit 0; the continued `RUN` is handled | Checks B2, B3 |
| M17 (added 2026-11, deepening) | The worker stops in under 3 seconds on `docker stop` and logs the clean-shutdown line; `CMD` is exec form | Checks C2, C8 |
| M18 (added 2026-11, deepening) | The worker run has `--read-only`, `--tmpfs /tmp`, `--network none`, `--cap-drop ALL`, `no-new-privileges`, `--pids-limit`, `-m` with swap off and `--cpus`, and the image has a working `HEALTHCHECK` that does not use `curl` | Read `run_worker.sh`, check C3 |
| M19 (added 2026-11, deepening) | The restart run uses `--restart on-failure:N` without `--rm`, and you saw the restarts happen | Checks C5, C6 |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 28.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | Layer order | `requirements.txt` is copied and installed before `COPY . .`; steps that need root come before `USER` |
| Q2 | Test is real | The selftest decides PASS or FAIL by trying the action, not by reading a flag or a config |
| Q3 | Policy in one place | The expected result of each action is in one table or list, not scattered |
| Q4 | Error message | Says what failed and what to try next (for example, mount a folder with the file) |
| Q5 | Unset variable | `REPORT_TITLE` has a default and the program does not crash when it is missing |
| Q6 | Exit status | Normal mode and selftest mode return meaningful statuses |
| Q7 | Scratch use | The temp file is in `/tmp` and is cleaned up, or lives only as long as it is needed |
| Q8 | Flags explained | `run.sh` has a short comment for each limit and what should fail when it is set |
| Q9 | Evidence | You wrote down what you saw for checks 4 and 6, not what you expected |
| Q10 | Honest limits | You wrote down what this setup does not protect against |
| Q11 (added 2026-11, deepening) | Instruction parsing | The linter joins `\` continuation lines, skips comments and blank lines, and reports the line where an instruction starts |
| Q12 (added 2026-11, deepening) | Rules are data | The six rules are separate, small checks that are easy to add to or remove, not one long tangle of conditions |
| Q13 (added 2026-11, deepening) | Handler design | The `SIGTERM` handler only sets a flag, and the loop exits through normal code. The heartbeat and health check use only `/tmp` |
| Q14 (added 2026-11, deepening) | Evidence for the new material | You wrote down times for `docker stop` (exec form and shell form), what `docker logs` showed after the crashes, and your false positive and false negative for the linter |

**Reading your score:** the maximum is now 28. 22 to 28 with all must-haves is a strong answer. 15 to 21: fix the zeros and re-run the checks. 14 or below: redo the lesson sections that match your zeros before moving on. (Before the added items, the bands were 16 to 20, 11 to 15 and 10 or below out of 20.)

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own work. An honest list of gaps is worth more than a high score.

### Architecture

- Are the limits set only inside the Python code (for example "do not write to /data"), where they should be set by the run flags? Code limits can be changed by whoever edits the code. Run flags are the control point.
- Is the data folder baked into the image? Then the run command no longer decides which data the program sees.
- Are all limits in one script (`run.sh`) so someone can read the policy in one place? Or are they spread across notes and memory?
- Does the self-test run inside the same image and flags as the real run? A test under different flags proves nothing about the real one.
- Is there any step where the strict run needs network (for example, a package install at run time)? Installs belong at build time.
- (Added 2026-11, deepening) Does the worker depend on a restart policy to hide a crash at start? The "Start containers automatically" page says a policy "only takes effect after a container starts successfully" (up 10 seconds) and that this prevents a container that doesn't start from going into a restart loop. The exact count and back-off are not documented, so the learner should have confirmed them in lab step 22. A program that dies at start needs its bug fixed, not a policy.
- (Added 2026-11, deepening) Is the health check something the image really contains? A check that calls a missing tool reports unhealthy for a healthy app.
- (Added 2026-11, deepening) Is `--network none` set on a worker that must call the model API? State which parts of your system need network and which do not.

### Code

- A bare `except:` or an `except Exception` that hides a real bug in normal mode. In the self-test it is fine, because any exception means "blocked". Is it fine in normal mode?
- `csv` opened without `newline=""`.
- Totals stored as strings, or sorted as text, not as numbers.
- `CMD python summarise.py` (string form, no brackets).
- `USER` placed before `pip install`.
- `-v` used instead of `--mount`, so a typing error silently creates a host folder.
- A flag placed after the image name, so it was treated as the command.
- A `docker run` without `--rm`, leaving stopped containers behind. (The restart run is the exception: `--rm` with `--restart` is an error.)
- (Added 2026-11, deepening) A `SIGTERM` handler that does real work (long writes, network calls) inside the handler, instead of setting a flag.
- (Added 2026-11, deepening) The linter reads the file line by line, so continued `RUN` instructions give wrong results.
- (Added 2026-11, deepening) `healthcheck.py` returns exit status 2 for some case. Status 2 is reserved.
- (Added 2026-11, deepening) A bare `except:` in the health check that hides a real programming error as "unhealthy".

### Security

- A secret in `ENV`, in the Dockerfile, or typed into a `docker run` command or `run.sh`.
- `.env` missing from `.dockerignore`, so `COPY . .` copies it.
- A writable bind mount. Did you see `"RW": false` for the mount, or only assume it?
- A mount whose source is wider than `./data`: the project folder, your home directory, or the Docker socket.
- Running as root. Run `id -u` inside the image.
- `--network none` not set, or set only on the loose run.
- Treating "it runs in Docker" as proof of safety. State what is not covered: no digest pin, no `--cap-drop`, no memory limit, and Docker is not a perfect security boundary (topic 10.5).
- The self-test prints an environment variable value instead of only whether it is set.
- (Added 2026-11, deepening) A secret passed with `ARG` or `ENV`, or "removed" in a later step. Check with `docker history --no-trunc`. Did you run it, or only assume?
- (Added 2026-11, deepening) `--privileged`, or `--cap-add` of something you cannot justify. The worker needs no capability, so `--cap-drop ALL` should stay with nothing added back.
- (Added 2026-11, deepening) `--security-opt no-new-privileges=true` missing, or a user that is root.
- (Added 2026-11, deepening) You treat the limits as a sandbox. The kernel is shared. Say so, and name VM-level isolation (10.5) for untrusted code.
- (Added 2026-11, deepening) The linter's rule `L2` is a word list. Does your write-up say what it misses?

### Performance

- `COPY . .` before `pip install`, so every code change repeats the install. (The lesson explains the reason from the cache rule (3.10); prove it with two builds and `docker image history`.)
- No `.dockerignore`, so the whole folder, including a big `.venv`, is sent to the builder.
- A `--tmpfs` with no size limit and big temp files. It uses memory.
- No `-m` memory limit. Docker supports a hard limit, and the stretch task asks you to try it.
- Base image `python:3` instead of a `-slim` tag: a bigger download and a larger image.
- (Added 2026-11, deepening) The worker image copies code before installing dependencies (rule `L1`). You can now prove the cost with two builds and `docker image history`.
- (Added 2026-11, deepening) No `-m`, `--pids-limit` or `--cpus`: by default a container has no resource constraints. Set `--memory-swap` equal to `-m` to be sure swap is off (resources.md fact 57).
- (Added 2026-11, deepening) The shell-form `CMD` makes `docker stop` wait out the grace period. Did you time it?
- (Added 2026-11, deepening) A health interval so short it wastes work, or a start period of 0 for a slow program. The defaults are 30s interval, 30s timeout, 0s start period and 3 retries.

---

## 4. After grading

1. Fix every must-have gap and re-run checks 1 to 10.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Then read `solution.md` and compare decisions, not wording.
