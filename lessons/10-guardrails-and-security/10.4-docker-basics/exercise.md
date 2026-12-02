# 10.4 Solo exercise — a locked-down order summary container

**Time:** 60 to 90 minutes. **Cost:** nothing. No API key and no model call.

**Code quality target:** learning prototype. No solution is in this file. Do not open `solution.md` until you have graded yourself with `rubric.md`.

---

## Goal

Package a small Python program that summarises a CSV of orders, and run it so that it can read exactly one host folder, change nothing on the host, and reach no network. Then prove each limit with a test that fails the way you expect.

This is a different program from the lab's `probe`. You start from a blank folder.

---

## Setup

Make a folder `orders/` and, inside it, a folder `data/` with this file.

`data/orders.csv` (synthetic data):

```text
customer,amount
acme,120.50
birch,80.00
acme,30.25
cedar,15.75
birch,20.00
```

Also create a fake `.env` file in `orders/` with one line, `FAKE_KEY=not-a-real-secret`. It is bait: it must never end up in your image. Do not put any real secret in any file.

---

## Requirements

### R1. `summarise.py`

The program runs in one of two modes.

**Normal mode** (no argument):

1. Read `/data/orders.csv` with the `csv` module.
2. Add up `amount` per `customer`.
3. Write the sorted result (highest total first) as JSON to a temporary file inside `/tmp`, read it back, and print it to standard output. The temporary file exists to prove that your scratch area works.
4. The printed JSON has the shape `{"title": "...", "totals": {"acme": 150.75, ...}}`. `title` comes from the environment variable `REPORT_TITLE`. If it is not set, use `"Untitled"`.
5. If `/data/orders.csv` is missing, print one line that starts with `ERROR:` and exit with status 1. Do not print a stack trace.

**Self-test mode** (`--selftest` as the first argument):

Try five actions, and print one line each in the form `PASS <label>` or `FAIL <label>`. An action passes when it behaves as the locked-down policy says:

| Label | Action | Passes when |
|---|---|---|
| `read-data` | read `/data/orders.csv` | it works |
| `write-data` | create a file in `/data` | it is blocked |
| `write-app` | create a file in the program's own folder (`/usr/src/app`) | it is blocked |
| `write-tmp` | create a file in `/tmp` | it works |
| `network` | call `urllib.request.urlopen("https://example.com", timeout=5)` | it is blocked |

"Blocked" means an exception was raised. Catch it with `except Exception`. Exit with status 1 if any line is `FAIL`, else 0. Never print the value of any environment variable.

### R2. `Dockerfile`

- Base image `python:3.13-slim`.
- Working directory `/usr/src/app`.
- Dependencies are installed from `requirements.txt` before the rest of the code is copied. (The program needs no package; keep the file anyway.)
- Create a non-root user and switch to it, after anything that needs root.
- `CMD` is in exec form and runs `summarise.py`.
- No `ENV` line that holds a key or any secret value.

### R3. `.dockerignore`

Keep `.env`, `.venv` and `data` out of the image. Add a comment line.

### R4. `run.sh`

A shell script with three commands, each starting from `docker run`:

1. **strict**: normal mode with every limit: one read-only bind mount (using `--mount`) from `./data` to `/data`, no network, read-only root filesystem, one `--tmpfs` scratch area at `/tmp`, `--rm`, and `-e REPORT_TITLE` passing the value from your shell (no `=` in the flag).
2. **selftest**: the same flags, running `python ./summarise.py --selftest`.
3. **loose**: the same as selftest but with the mount writable and without `--network none`, so that you can watch the self-test report `FAIL` lines.

---

## Constraints

- Standard library only. No third-party Python package.
- The program must never write into `/data`. In the strict run it must not be able to, either: your flags enforce this, not only your code.
- Pass `REPORT_TITLE` with `-e REPORT_TITLE`. Do not write its value in the command or in the Dockerfile.
- Mount only `./data`. Not the project folder, not your home directory.
- Every `docker run` flag goes before the image name.

---

## How to check it works

Set `export REPORT_TITLE="March orders"` first. Build with `docker build -t orders .`. Then confirm each line.

| # | Check | You should see |
|---|---|---|
| 1 | The strict run (R4.1) | JSON equal to `{"title": "March orders", "totals": {"acme": 150.75, "birch": 100.0, "cedar": 15.75}}`, in that order |
| 2 | The strict run with `REPORT_TITLE` unset (`unset REPORT_TITLE`, then run) | `"title": "Untitled"` |
| 3 | The selftest run (R4.2) | five `PASS` lines, exit status 0 (`echo $?`) |
| 4 | The loose run (R4.3) | `FAIL network`, exit status 1, and normally also `FAIL write-data`. If write-data still passes, ownership is blocking the write on your system: record that, and check 4 then needs only `FAIL network`. After the run, `ls data`. Note whether a new file appeared on the host, and delete it |
| 5 | The strict run with the mount source changed to a folder that has no `orders.csv` | one line starting with `ERROR:` and exit status 1, no stack trace |
| 6 | `docker run --rm orders id -u` | a number that is not `0` |
| 7 | `docker run --rm orders ls -a` | no `.env`, no `data` |
| 8 | Read your Dockerfile | exec-form `CMD`, no secret in any `ENV` |
| 9 | Search the image's folder listing, the Dockerfile and `run.sh` for `not-a-real-secret` | it appears only in your local `.env` |
| 10 | `ls data` after all runs | only `orders.csv` |

Checks 6 and 7 work because arguments after the image name replace `CMD`.

---

## Part B (added 2026-11, deepening) — write a Dockerfile checker in Python

"Part A" in Parts B and C means the exercise above this line (R1 to R4). Do it first.

**Time:** 40 to 60 minutes. **Cost:** nothing. No Docker needed for this part. Standard library only.

### Goal

Write `dockerlint.py`. It reads a Dockerfile and reports the mistakes from lesson sections 3.10 to 3.15 that can be seen in the text alone. It is a learning prototype, not a real linter.

### Requirements

Run as `python dockerlint.py PATH_TO_DOCKERFILE`.

1. **Instructions, not lines.** Treat a line ending in `\` as continued on the next line. Skip blank lines and lines that start with `#`. An instruction's line number is the line where it starts.
2. **Six rules.** Each finding is one line: `WARN <rule> line <n>: <message>`. The message wording is yours. The rule ids and line numbers must match.

| Rule | Reports when |
|---|---|
| `L1` | a `COPY` whose source is `.` comes before a later `RUN` that contains `pip install`. Report at the `COPY` line |
| `L2` | an `ARG` or `ENV` has a name that contains `KEY`, `TOKEN`, `SECRET` or `PASSWORD`, in any letter case |
| `L3` | a `CMD` or `ENTRYPOINT` is in shell form (its argument does not start with `[`) |
| `L4` | a `RUN` has `apt-get update` but no `apt-get install` in the same instruction |
| `L5` | the file has no `USER` instruction. Report with line number `0` |
| `L6` | a `HEALTHCHECK` command uses `curl` |

3. **Output order and exit status.** Print findings sorted by line number. After them print `N warnings`. Exit with status 1 when there is any finding. When there is none, print `OK: no findings` and exit 0.
4. **Bad input.** With no argument, print a one-line usage message and exit 2. If the file cannot be read, print one line that starts with `ERROR:` and exit 2. No stack trace.

### Setup (synthetic files)

`bad.Dockerfile`:

```dockerfile
FROM python:3.13-slim
ARG API_TOKEN=fake-not-real
RUN apt-get update
WORKDIR /usr/src/app
COPY . .
RUN pip install --no-cache-dir -r requirements.txt
HEALTHCHECK --interval=30s CMD curl -f http://localhost:8000/ || exit 1
CMD python ./app.py
```

`good.Dockerfile`:

```dockerfile
FROM python:3.13-slim
WORKDIR /usr/src/app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN groupadd -r app && useradd --no-log-init -r -g app app
USER app
HEALTHCHECK --interval=30s CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/', timeout=2)"
CMD ["python", "./app.py"]
```

`edge.Dockerfile` (tests continuation lines and comments):

```dockerfile
# a comment first
FROM python:3.13-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl
USER nobody
# another comment
ENTRYPOINT ["python", "-m", "http.server"]
ENV MODE=production
```

### How to check it works

| # | Command | You should see |
|---|---|---|
| B1 | `python dockerlint.py bad.Dockerfile`; then `echo $?` | six `WARN` lines and `6 warnings`, exit 1 (below) |
| B2 | `python dockerlint.py good.Dockerfile`; `echo $?` | `OK: no findings`, exit 0 |
| B3 | `python dockerlint.py edge.Dockerfile`; `echo $?` | `OK: no findings`, exit 0 |
| B4 | `python dockerlint.py` ; `echo $?` | a usage line, exit 2 |
| B5 | `python dockerlint.py nope.Dockerfile`; `echo $?` | one `ERROR:` line, exit 2 |
| B6 | Run it on the Dockerfile from Part A | `OK: no findings` or findings you can explain |

Expected output for B1 (the rule id and the line number must match, the words may differ):

```text
WARN L5 line 0: no USER instruction, container runs as root
WARN L2 line 2: ARG API_TOKEN looks like a secret
WARN L4 line 3: apt-get update without apt-get install in the same RUN
WARN L1 line 5: COPY . . comes before pip install (line 6)
WARN L6 line 7: HEALTHCHECK uses curl
WARN L3 line 8: CMD is in shell form
6 warnings
```

Then write three sentences: one false positive and one false negative your checker has (for example, a name such as `MONKEY` contains `KEY`; `ENV` can hold a secret with an innocent name), and why a text check can never replace `docker history --no-trunc`.

---

## Part C (added 2026-11, deepening) — a worker that stops cleanly, reports health and runs with hard limits

**Time:** 45 to 60 minutes. **Cost:** nothing. Needs Docker. Work in a new folder `worker/`.

### Goal

Package a small background program so that `docker stop` ends it quickly and cleanly, Docker can tell whether it is healthy, and it runs with limits on memory, processes, CPU and privilege.

### Requirements

**R6. `worker.py`** (standard library only)

1. Once a second, write the current time (`time.time()`) to `/tmp/alive` and print `worker: tick N` (N counts from 1). Print with `flush=True`.
2. On `SIGTERM`, finish the current tick, print `worker: got SIGTERM, shutting down`, and exit with status 0.
3. With the arguments `--crash-after N`, print `worker: crashing on purpose` after tick N and exit with status 3.

**R7. `healthcheck.py`** reads `/tmp/alive`. It exits 0 when the file is less than 10 seconds old. It exits 1 when the file is older, missing or unreadable.

**R8. `Dockerfile`**

- `python:3.13-slim`, a working directory, dependency file copied before the code, non-root user.
- Exec-form `CMD` that runs `worker.py`.
- A `HEALTHCHECK` with `--interval`, `--timeout` and `--start-period` set, that runs `healthcheck.py`. Do not use `curl`.
- `.dockerignore` as in Part A.

**R9. `run_worker.sh`** with these commands:

1. **start**: a background run (`-d`, `--name worker`, no `--rm`) with `--read-only`, `--tmpfs /tmp`, `--network none`, `--cap-drop ALL`, `--security-opt no-new-privileges=true`, `--pids-limit 50`, `-m 128m` with `--memory-swap` set so that swap is off, `--cpus 0.5`, and `--health-interval 5s`.
2. **flaky**: `--name flaky`, the same limits, `--restart on-failure:2`, and the command `python ./worker.py --crash-after 12`.
3. **bad**: the start command with `--rm` and `--restart on-failure:2` both present. This one is meant to be refused.

### Constraints

- Standard library only. No `sleep` loop that ignores `SIGTERM` for more than one tick.
- Every `docker run` flag goes before the image name. Do not give the worker any mount or published port.
- Do not disable a limit to get a check to pass.

### How to check it works

Build with `docker build -t orders-worker .`.

| # | Check | You should see |
|---|---|---|
| C1 | start, wait 5 seconds, `docker logs worker` | `worker: tick 1`, `tick 2`, and so on |
| C2 | `time docker stop -t 10 worker` | returns in under 3 seconds; `docker logs worker` ends with `worker: got SIGTERM, shutting down` |
| C3 | start again (remove the stopped one first), wait 30 seconds, then `docker inspect worker` | a health state of healthy. Your limits appear in the host configuration part of the output (record the field names you find) |
| C4 | `docker run --rm orders-worker python -c "import os; print(os.getuid())"` | a number that is not `0` |
| C5 | flaky; wait about one minute; `docker logs flaky` | `worker: crashing on purpose` appears more than once and at most three times, because the container ran longer than 10 seconds each time |
| C6 | bad | `docker run` refuses to start and reports the two flags |
| C7 | `python dockerlint.py Dockerfile` (from Part B) | `OK: no findings` |
| C8 | Change `CMD` to shell form (`CMD python ./worker.py; echo finished`), rebuild, start, and time `docker stop -t 10` | record the time. By the docs it can wait the whole 10 seconds. Then put exec form back |
| C9 | Find the exit status of `docker run --rm orders-worker python ./worker.py --crash-after 1; echo $?` | `3` |

Clean up with `docker stop` and `docker rm` on `worker` and `flaky`.

---

## Stretch (optional)

- Add `-m 256m` and `--cap-drop ALL` to the strict run and see whether the program still works. Record the result. The brief says Docker already drops most dangerous capabilities by default, so say what you think `--cap-drop` adds.
- Run `docker inspect` on a long-running copy (see the lab, step 11) and confirm `"RW": false` for the mount.
- Write three sentences: what this setup does not protect against, and where you would go next (topic 10.5).

When finished, grade yourself with `rubric.md`.
