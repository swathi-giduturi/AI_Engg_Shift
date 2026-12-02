Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 10.4 Worked reference answers

All code here is a learning prototype, not production-ready. It follows the Dockerfile and run-flag patterns in `resources.md`.

---

## Part 1 — Exercise: the locked-down order summary

### `summarise.py`

```python
import csv
import json
import os
import sys
import tempfile
import urllib.request

DATA_FILE = "/data/orders.csv"


def read_totals():
    totals = {}
    with open(DATA_FILE, newline="") as f:
        for row in csv.DictReader(f):
            totals[row["customer"]] = totals.get(row["customer"], 0) + float(row["amount"])
    return dict(sorted(totals.items(), key=lambda item: item[1], reverse=True))


def report():
    try:
        totals = read_totals()
    except FileNotFoundError:
        print(f"ERROR: cannot read {DATA_FILE}. Mount a folder that holds orders.csv at /data.")
        return 1
    result = {"title": os.getenv("REPORT_TITLE", "Untitled"), "totals": totals}
    # Round-trip through a scratch file, to prove /tmp is usable.
    with tempfile.NamedTemporaryFile("w+", dir="/tmp", suffix=".json") as tmp:
        json.dump(result, tmp)
        tmp.seek(0)
        print(json.dumps(json.load(tmp)))
    return 0


def can_do(action):
    try:
        action()
        return True
    except Exception:
        return False


def read_data():
    with open(DATA_FILE) as f:
        f.read()


def write_into(folder):
    def action():
        with open(os.path.join(folder, "selftest.txt"), "w") as f:
            f.write("x")
    return action


def fetch():
    urllib.request.urlopen("https://example.com", timeout=5)


def selftest():
    # (label, action, should_work)
    checks = [
        ("read-data", read_data, True),
        ("write-data", write_into("/data"), False),
        ("write-app", write_into("/usr/src/app"), False),
        ("write-tmp", write_into("/tmp"), True),
        ("network", fetch, False),
    ]
    failed = False
    for label, action, should_work in checks:
        passed = can_do(action) == should_work
        failed = failed or not passed
        print(("PASS " if passed else "FAIL ") + label)
    return 1 if failed else 0


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--selftest":
        sys.exit(selftest())
    sys.exit(report())
```

**Decisions**

- Two modes in one file, with a separate function for each. The self-test turns the lesson's "prove each limit with a failing action" into something you can re-run after every change.
- `can_do` catches `Exception` and returns a bool. The test cares only whether the action was blocked, not which error was raised. The brief did not record which exception types the actions raise.
- Each expectation is in a table (`should_work`), so the policy is visible in one place.
- The temp file lives in `/tmp` on purpose: under `--read-only` plus `--tmpfs /tmp` it is the one place a write can work.
- The error for a missing file is one line with a next step, and exits 1. No stack trace.
- No environment variable value is printed except `REPORT_TITLE`, which is the intended output and not a secret.
- `write-app` is expected to be blocked. With `--read-only` it is blocked by the flag. The non-root user alone might also block it, but the brief did not check this, so the flag is the reason you rely on.

### `requirements.txt`

```text
# summarise.py needs no extra package
```

(If the build fails at `pip install`, put one pinned package from topic 1.1 in this file, as the lesson says.)

### `Dockerfile`

```dockerfile
FROM python:3.13-slim

WORKDIR /usr/src/app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN groupadd -r app && useradd --no-log-init -r -g app app
USER app

CMD [ "python", "./summarise.py" ]
```

**Decisions**

- Same shape as the official python image example: dependencies first, code after, exec-form `CMD`.
- `RUN groupadd ... && useradd ...` comes before `USER app`, and `pip install` comes before both, because steps that need root go before `USER`.
- No `ENV` for any secret. `REPORT_TITLE` is passed at run time.
- Not done, and said plainly: no digest pin on the base image, no explicit UID/GID. For production you would add both.

### `.dockerignore`

```text
# keep secrets, local environments and run-time data out of the image
.env
.venv
data
```

**Decision:** `data` is excluded because the run command, not the image, decides what data the program sees. `COPY . .` would otherwise bake your sample data into the image.

### `run.sh`

```bash
docker build -t orders .

echo "--- strict ---"
docker run --rm --network none --read-only --tmpfs /tmp -e REPORT_TITLE \
  --mount type=bind,source="$(pwd)"/data,target=/data,readonly \
  orders

echo "--- selftest ---"
docker run --rm --network none --read-only --tmpfs /tmp -e REPORT_TITLE \
  --mount type=bind,source="$(pwd)"/data,target=/data,readonly \
  orders python ./summarise.py --selftest

echo "--- loose (expect FAIL lines) ---"
docker run --rm --read-only --tmpfs /tmp -e REPORT_TITLE \
  --mount type=bind,source="$(pwd)"/data,target=/data \
  orders python ./summarise.py --selftest
```

**Decisions**

- `--mount` with `readonly`, not `-v`: it is the recommended syntax, and `-v` would create a missing host path silently.
- `-e REPORT_TITLE` with no `=`: the value comes from your shell, so it never appears in the command.
- Every flag is before the image name. The words after `orders` replace `CMD`, which is exactly what the self-test mode needs.
- The loose run removes both `readonly` and `--network none`, so you should see `FAIL write-data` and `FAIL network`. This shows each limit changes one thing. If the host write is still blocked on your machine (for example by file ownership), record that. The brief did not check it, and the flag is still the limit you should rely on.
- Remember to delete any file the loose run leaves in `data/`.

### What the checks teach

- Check 1 and 2: the program works inside the limits and the default title works.
- Check 3 and 4: the same self-test gives opposite results under strict and loose flags, so the limits come from the run command.
- Check 5: the missing-file path is handled without a stack trace.
- Checks 6 and 7: you inspect the image itself, using the fact that arguments after the image name replace `CMD`.

---

## Part 1b — Exercise Part B: `dockerlint.py` (added 2026-11, deepening)

```python
import re
import sys

SECRET_WORDS = ("KEY", "TOKEN", "SECRET", "PASSWORD")


def read_instructions(path):
    """Return (line_number, KEYWORD, rest) for each instruction, joining `\\` continuations."""
    instructions = []
    current = None  # [start_line, text so far]
    with open(path) as f:
        for number, raw in enumerate(f, start=1):
            stripped = raw.strip()
            if stripped.startswith("#"):
                continue
            if current is None:
                if not stripped:
                    continue
                current = [number, ""]
            if stripped.endswith("\\"):
                current[1] += stripped[:-1].strip() + " "
            else:
                current[1] += stripped
                keyword, _, rest = current[1].strip().partition(" ")
                instructions.append((current[0], keyword.upper(), rest.strip()))
                current = None
    if current is not None:
        keyword, _, rest = current[1].strip().partition(" ")
        instructions.append((current[0], keyword.upper(), rest.strip()))
    return instructions


def copies_everything(rest):
    parts = [p for p in rest.split() if not p.startswith("--")]
    return len(parts) >= 2 and parts[0] == "."


def check(instructions):
    findings = []  # (line, rule, message)
    if not any(keyword == "USER" for _, keyword, _ in instructions):
        findings.append((0, "L5", "no USER instruction, container runs as root"))
    for index, (line, keyword, rest) in enumerate(instructions):
        if keyword in ("ARG", "ENV"):
            name = re.split(r"[=\s]", rest, maxsplit=1)[0]
            if any(word in name.upper() for word in SECRET_WORDS):
                findings.append((line, "L2", f"{keyword} {name} looks like a secret"))
        if keyword in ("CMD", "ENTRYPOINT") and not rest.startswith("["):
            findings.append((line, "L3", f"{keyword} is in shell form"))
        if keyword == "RUN" and "apt-get update" in rest and "apt-get install" not in rest:
            findings.append((line, "L4", "apt-get update without apt-get install in the same RUN"))
        if keyword == "HEALTHCHECK" and "curl" in rest:
            findings.append((line, "L6", "HEALTHCHECK uses curl"))
        if keyword == "COPY" and copies_everything(rest):
            for later_line, later_keyword, later_rest in instructions[index + 1:]:
                if later_keyword == "RUN" and "pip install" in later_rest:
                    findings.append(
                        (line, "L1", f"COPY . . comes before pip install (line {later_line})")
                    )
                    break
    return sorted(findings)


def main():
    if len(sys.argv) != 2:
        print("usage: python dockerlint.py PATH_TO_DOCKERFILE")
        return 2
    try:
        instructions = read_instructions(sys.argv[1])
    except OSError:
        print(f"ERROR: cannot read {sys.argv[1]}")
        return 2
    findings = check(instructions)
    if not findings:
        print("OK: no findings")
        return 0
    for line, rule, message in findings:
        print(f"WARN {rule} line {line}: {message}")
    print(f"{len(findings)} warnings")
    return 1


if __name__ == "__main__":
    sys.exit(main())
```

**Expected output** on `bad.Dockerfile` (exit status 1):

```text
WARN L5 line 0: no USER instruction, container runs as root
WARN L2 line 2: ARG API_TOKEN looks like a secret
WARN L4 line 3: apt-get update without apt-get install in the same RUN
WARN L1 line 5: COPY . . comes before pip install (line 6)
WARN L6 line 7: HEALTHCHECK uses curl
WARN L3 line 8: CMD is in shell form
6 warnings
```

`good.Dockerfile` and `edge.Dockerfile` print `OK: no findings` (exit 0). With no argument you get the usage line (exit 2), and with a missing file one `ERROR:` line (exit 2).

**Decisions**

- Parse instructions first, then apply rules. A rule that looked at raw lines would miss `RUN apt-get update \` followed by `&& apt-get install ...` (the `edge.Dockerfile` test), because the two halves are on different lines but are one instruction. That is why `L4` fires on `bad.Dockerfile` line 3 and not on `edge.Dockerfile`.
- The checker only reads text. Each rule maps to a lesson mistake: `L1` is 16, `L2` is 18, `L3` is 9 and 20, `L4` is 17, `L5` is the non-root rule in 3.9, `L6` is 22.
- `L1` looks only at instructions after the `COPY . .`, so the correct order in `good.Dockerfile` (install first) stays quiet.
- `sorted(findings)` gives line order with `L5` (line 0) first, as the check expects.
- Exit codes: 1 for findings, 2 for bad input, so a script can tell "your Dockerfile has problems" from "the checker could not run".
- **Known false positives and negatives** (say these in your notes): a name such as `MONKEY` contains `KEY`; a secret held in an `ENV` named `X1` is missed; `COPY src/ ./` is missed by `L1` because only a source of `.` counts (a destination other than `.`, as in `COPY . /app`, is handled); a `pip install` hidden in a script is missed. A text check cannot see what is really in the image, which is why `docker history --no-trunc IMAGE` still matters (lesson 3.11).

---

## Part 1c — Exercise Part C: the worker (added 2026-11, deepening)

### `worker.py`

```python
import signal
import sys
import time

HEARTBEAT = "/tmp/alive"
stopping = False


def handle_term(signum, frame):
    global stopping
    stopping = True


def beat(tick):
    with open(HEARTBEAT, "w") as f:
        f.write(str(time.time()))
    print(f"worker: tick {tick}", flush=True)


def main():
    crash_after = None
    if len(sys.argv) == 3 and sys.argv[1] == "--crash-after":
        crash_after = int(sys.argv[2])
    signal.signal(signal.SIGTERM, handle_term)
    tick = 0
    while not stopping:
        tick += 1
        beat(tick)
        if crash_after is not None and tick >= crash_after:
            print("worker: crashing on purpose", flush=True)
            return 3
        time.sleep(1)
    print("worker: got SIGTERM, shutting down", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

### `healthcheck.py`

```python
import sys
import time

try:
    with open("/tmp/alive") as f:
        age = time.time() - float(f.read())
except (OSError, ValueError):
    sys.exit(1)
sys.exit(0 if age < 10 else 1)
```

### `Dockerfile`

```dockerfile
FROM python:3.13-slim

WORKDIR /usr/src/app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN groupadd -r app && useradd --no-log-init -r -g app app
USER app

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD python ./healthcheck.py

CMD [ "python", "./worker.py" ]
```

`.dockerignore` is the same as Part A (`.env`, `.venv`, `data`), and `requirements.txt` holds only a comment.

### `run_worker.sh`

```bash
LIMITS="--read-only --tmpfs /tmp --network none --cap-drop ALL \
  --security-opt no-new-privileges=true --pids-limit 50 \
  -m 128m --memory-swap 128m --cpus 0.5"

echo "--- start ---"
docker run -d --name worker $LIMITS --health-interval 5s orders-worker

echo "--- flaky (crashes after 12 ticks, restarted twice at most) ---"
docker run -d --name flaky $LIMITS --restart on-failure:2 \
  orders-worker python ./worker.py --crash-after 12

echo "--- bad (expect a refusal: --rm with --restart) ---"
docker run --rm --restart on-failure:2 $LIMITS orders-worker
```

**Expected results**

- C1: `docker logs worker` prints `worker: tick 1`, `worker: tick 2` and so on.
- C2: `docker stop -t 10 worker` returns in about a second. The last log line is `worker: got SIGTERM, shutting down`. (The loop finishes its one-second sleep first.)
- C3: after about 30 seconds, `docker inspect worker` shows the health state as healthy. The healthcheck passes because the heartbeat file in `/tmp` is fresh.
- C5: `flaky` runs 12 seconds each time, which is more than 10, so the restart policy applies. You see `worker: crashing on purpose` up to three times in total.
- C6: Docker refuses the third command, because `--rm` and `--restart` cannot be combined.
- C9: the status is `3`, the worker's own exit code.

**Decisions**

- The `SIGTERM` handler only sets a flag. The loop checks the flag once per tick, so the program finishes the current tick and exits through normal code. Exec-form `CMD` means Python is the main process and gets the signal. The handler is also what makes a clean exit possible at all: without it the program would not log a clean shutdown.
- The heartbeat lives in `/tmp`, the one writable place (`--read-only` plus `--tmpfs /tmp`). The health check reads the file's content, not its age on disk, so it needs no extra tool. It works on the slim image because it is plain Python, not `curl`.
- `--memory-swap` equal to `--memory` turns swap off, so `-m 128m` is a real ceiling. `--pids-limit` and `--cpus` close the other two "no limit by default" gaps (lesson 3.16).
- `--cap-drop ALL` is safe here: the worker needs no administrator power. `no-new-privileges` stops a process gaining more. Together with the non-root user they leave the program the least it needs.
- `--network none` is right for this worker because it calls nothing. A worker that must call the model API would need network, so you would drop this flag and say why.
- `flaky` has no `--rm`, because `--rm` and `--restart` conflict. Its 12-tick crash is longer than the 10-second rule on purpose. With `--crash-after 3` the docs lead you to expect a single crash (the "Start containers automatically" page says a policy applies only after 10 seconds of running, which prevents a container that doesn't start from going into a restart loop; the exact count and back-off are not documented, so confirm them in lab step 22).
- Not done, and said plainly: no digest pin, no explicit UID, no image scan, and the containers still share the host kernel (10.5).

---

## Part 2 — Debug task: the word tally

### Fault 1 — `.env` was copied into the image (mistake 2)

**Cause:** `.dockerignore` lists `.venv` and `data` but not `.env`. `COPY . .` copies everything left in the build context, so `.env` is in the image.

**Fix:** add one line to `.dockerignore`:

```text
.env
```

Rebuild, then `docker run --rm tally ls -a` should no longer list `.env`.

**Reasoning:** matching files are removed before the context reaches the builder, so nothing can copy them. If the image had held a real key and had been shared, you would also rotate the key (topic 1.6). Also check `docker build` was re-run: an old image still has the file.

**How to catch it before running:** a Dockerfile with `COPY . .` and a folder with a `.env` file needs `.env` in `.dockerignore`.

### Fault 2 — the bind mount is writable (mistake 4)

**Cause:** the `--mount` in `run.sh` has no `readonly`. Bind mounts have write access to host files by default, so the program wrote `last_count.txt` into your real `data` folder.

**Fix:** add `,readonly` to the mount:

```bash
--mount type=bind,source="$(pwd)"/data,target=/data,readonly \
```

Delete the stray `data/last_count.txt`. Run again: `FAILED` should appear for `write cache to /data`, and `docker inspect` of a long-running copy should show `"Mode": "ro"` and `"RW": false`.

**Reasoning:** the safe setting is not the default. You must ask for it, then check it with `docker inspect` instead of trusting what you meant to type.

**How to catch it before running:** read every `--mount` and `-v` and ask "is `readonly` or `:ro` there?"

### Fault 3 — `--read-only` with nowhere to write (mistake 11)

**Cause:** the run has `--read-only` but no `--tmpfs`. The program writes `/tmp/tally.json`, and the root filesystem is read-only, so the scratch write fails. This was hidden behind the first symptom while the cache write was still succeeding.

**Fix:** add one scratch area:

```bash
--tmpfs /tmp \
```

The run then prints `words: 9`.

**Reasoning:** do not remove `--read-only` (that would weaken the limit). Give the program exactly one small in-memory place to write. Do not take away the limit to fix the symptom.

**How to catch it before running:** list every path the program writes to. Each one must be a mount, a `--tmpfs`, or a deliberate failure.

### Fault 4 — `COPY . .` before the dependency install (mistake 16) (added 2026-11, deepening)

**Cause:** the Dockerfile copies the whole build context first and installs afterwards. Any edit to `tally.py` changes the `COPY . .` layer, and a changed layer invalidates every layer after it, so `RUN pip install` runs again every time.

**Fix:** copy only the dependency file, install, then copy the rest:

```dockerfile
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
```

Check: build, add a comment line to `tally.py`, build again. The `COPY requirements.txt` and `RUN pip install` steps are now reused, and only `COPY . .` and the steps after it run. `docker image history tally` shows the layers.

**Reasoning:** put steps that change rarely first and source code last. The lesson states the rule as the author's conclusion from the cache rule, so the proof is your own two builds. This task uses a comment-only `requirements.txt`, so the saving is tiny here. With real dependencies it is minutes.

**How to catch it before running:** read the Dockerfile top to bottom and ask which line changes most often. Nothing slow may sit after it. `dockerlint.py` rule `L1` finds exactly this.

### Fixed Dockerfile

```dockerfile
FROM python:3.13-slim

WORKDIR /usr/src/app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN groupadd -r app && useradd --no-log-init -r -g app app
USER app

CMD [ "python", "./tally.py" ]
```

### Fixed `run.sh`

```bash
docker build -t tally .

docker run --rm --network none --read-only --tmpfs /tmp \
  --mount type=bind,source="$(pwd)"/data,target=/data,readonly \
  tally
```

Expected output: `write cache to /data: FAILED (...)` with the exception type name your machine shows, then `words: 9`.

### Mapping to the lesson

| Symptom | Lesson mistake |
|---|---|
| 1 | 2 — no `.dockerignore`, so `.env` goes into the image |
| 2 | 4 — forgetting `readonly` on a bind mount |
| 3 | 11 — `--read-only` with nowhere to write |
| 4 | 16 — `COPY . .` before the dependency install |

---

## Note on limits

Both setups are mechanics, not a full defence. Docker is a convenience isolation layer, not a perfect security boundary. Topic 10.5 takes this further.
