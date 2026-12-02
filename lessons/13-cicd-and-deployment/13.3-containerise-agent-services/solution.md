Try the exercise and debug task before reading this.

Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.3 Worked reference answers

Both answers are learning prototypes. Your exact code can differ; judge yours against the reasoning, not the text.

---

## Part A — The exercise: notes service and runner

### Layout

```text
notes-stack/
  compose.yaml
  .env.example   .gitignore
  notes/   Dockerfile  .dockerignore  requirements.txt  server.py
  runner/  Dockerfile  .dockerignore  requirements.txt  runner.py  probe.py
```

### `notes/server.py`

```python
import os

from mcp.server import MCPServer
from mcp.server.transport_security import TransportSecuritySettings

MAX_NOTE_CHARS = int(os.environ.get("MAX_NOTE_CHARS", "200"))

mcp = MCPServer("notes")
_notes: list[str] = []


@mcp.tool()
def add_note(text: str) -> str:
    """Store one short note in memory. Use it when the user wants something remembered.
    Do not use it to read notes back; use count_notes for the total.
    `text` is the note, non-empty, at most the server's character limit."""
    if not text.strip():
        return "Error: text is empty. Send a non-empty note."
    if len(text) > MAX_NOTE_CHARS:
        return f"Error: note is {len(text)} characters; the limit is {MAX_NOTE_CHARS}. Shorten it and try again."
    _notes.append(text)
    return f"Stored note number {len(_notes)}."


@mcp.tool()
def count_notes() -> int:
    """Return how many notes are stored right now."""
    return len(_notes)


security = TransportSecuritySettings(allowed_hosts=["notes", "notes:*"])
app = mcp.streamable_http_app(transport_security=security)
```

Reasoning:

- The allowlist uses the service name `notes`, not `mcp`. The entry must match the name the agent puts in the URL, exactly. Both the bare name and the `:*` form are listed, because entries are exact strings.
- The limit is read once at start. A bad value (not an integer) makes `int(...)` raise at import, so the container stops at start with a traceback instead of failing at the first call. That is the stretch goal for free.
- Errors are returned as text that says what was wrong and what to do. The lesson does not cover how `mcp` 2.3.0 reports a raised exception, so a returned string is the safe choice.
- The tool names `add_note` and `count_notes` are read by the model through the docstrings, so the docstrings say when to use each.

### `notes/Dockerfile`, `notes/requirements.txt`

```dockerfile
FROM python:3.13-slim

ENV PYTHONUNBUFFERED=1
WORKDIR /usr/src/app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN groupadd -r app && useradd --no-log-init -r -g app app
USER app

EXPOSE 8000
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
```

```text
mcp==2.3.0
uvicorn
```

- `--host 0.0.0.0` so other containers can connect; `EXPOSE` only documents. The user lines come from 10.4. The server writes nothing to disk (notes live in memory), so non-root costs nothing.

### `runner/runner.py`

```python
import asyncio
import os
import sys

from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage


async def main() -> int:
    try:
        options = ClaudeAgentOptions(
            mcp_servers={"notes": {"type": "http", "url": os.environ["MCP_URL"]}},
            allowed_tools=["mcp__notes__*"],
            max_turns=int(os.environ.get("MAX_TURNS", "10")),
        )
        prompt = os.environ["TASK_PROMPT"]
    except KeyError as err:
        print(f"ERROR: required setting {err} is not set.")
        return 1
    except ValueError:
        print("ERROR: MAX_TURNS must be a whole number, for example 10.")
        return 1

    def status_of(entry):
        # Entry shape is unconfirmed: accept a dict or an object with a status attribute.
        if isinstance(entry, dict):
            return entry.get("status")
        return getattr(entry, "status", None)

    exit_code = 1
    got_result = False
    try:
        async for message in query(prompt=prompt, options=options):
            if isinstance(message, SystemMessage) and message.subtype == "init":
                servers = message.data.get("mcp_servers") or []
                print("MCP servers:", servers)
                bad = [s for s in servers if status_of(s) in ("failed", "needs-auth")]
                pending = [s for s in servers if status_of(s) == "pending"]
                if bad or not servers:
                    print("ERROR: MCP server failed or needs auth. Check MCP_URL, the host allowlist and the bind address.")
                    exit_code = 1
                    break
                if pending:
                    print("WARNING: an MCP server is still pending; continuing. The result check below decides the exit code.")
            if isinstance(message, ResultMessage):
                got_result = True
                if message.subtype == "success":
                    print(message.result)
                    exit_code = 0
                else:
                    print(f"ERROR: run ended with subtype {message.subtype}")
    except Exception as err:
        print(f"ERROR: run failed: {type(err).__name__}")
        return 1
    if not got_result and exit_code != 1:
        print("ERROR: run ended with no result")
    return exit_code


sys.exit(asyncio.run(main()))
```

Reasoning:

- All settings come from `os.environ`. The reads and the `int(...)` for `MAX_TURNS` sit in their own `try`, before the run starts. A missing `MCP_URL` or `TASK_PROMPT`, or a `MAX_TURNS` that is not a number, prints one clear message and exits 1, with no raw traceback. The loop does not return early on a result: it records the exit code and lets the stream finish. On a bad `init` status the code sets `exit_code = 1` and uses `break` rather than `return`, so the code after the loop runs and there is one exit path. What leaving the stream early does to the CLI subprocess is not covered by our sources, so this is a style choice, not a verified cleanup guarantee; the process exits right after anyway.
- The `init` check fails the run before any work if a server is `failed` or `needs-auth`. A failed connection does not raise, so without this check Claude could carry on with built-in tools and the pipeline would see "success". `pending` is deliberately not a failure: the Agent SDK MCP page says not to treat it as one on its own (the server may still be connecting, or its tool list came from a cache), so the runner warns and carries on. The cost of that choice: a server that stays pending and never works is caught only if the task result or turn limit then fails. A stricter rule (exit 1 on anything but `connected`) is a valid team choice only if you have seen that your server always reports `connected` at init on an uncached first run; the docs do not promise that. The empty-list case still exits 1, because then no server was registered at all. The lesson does not confirm the shape of each list entry, so `status_of` accepts either a dict or an object with a `status` attribute and never crashes on the wrong one. Your first real run must confirm the shape: read the printed `MCP servers:` line and adapt the helper if needed.
- `max_turns` comes from the environment. Hitting it raises after yielding an `error_max_turns` result; the `try` turns that into a clear message and exit code 1.
- Only the exception type is printed, not its text, as a small habit against leaking values into logs.
- `sys.exit(...)` turns the return value into the container's exit code, which is what a pipeline reads.

### `runner/probe.py`

Same as the lab's probe: GET `MCP_URL`, print `HTTP status: <code>` for any HTTP answer (including 4xx), print `NO CONNECTION:` and exit 1 only when no connection is made. Optional `PROBE_HOST` sets the `Host` header.

### `runner/Dockerfile`

```dockerfile
FROM python:3.13-slim

ENV PYTHONUNBUFFERED=1
WORKDIR /usr/src/app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Runs as root on purpose for now: the Agent SDK writes state to disk and we have
# not verified which directories a non-root user needs. Before adding a user, run
# the container as that user and watch for permission errors on the config dir.
CMD ["python", "./runner.py"]
```

`runner/requirements.txt` holds `claude-agent-sdk==0.2.189`.

### `compose.yaml`

```yaml
services:
  notes:
    build: ./notes
    restart: unless-stopped
    environment:
      MAX_NOTE_CHARS: "${MAX_NOTE_CHARS:-200}"
    healthcheck:
      test:
        - CMD
        - python
        - -c
        - |
          import urllib.request, urllib.error
          try:
              urllib.request.urlopen("http://127.0.0.1:8000/mcp", timeout=2)
          except urllib.error.HTTPError:
              pass
      interval: 5s
      timeout: 3s
      retries: 5
      start_period: 10s

  runner:
    build: ./runner
    environment:
      ANTHROPIC_API_KEY: "${ANTHROPIC_API_KEY:?set ANTHROPIC_API_KEY}"
      MCP_URL: "http://notes:8000/mcp"
      TASK_PROMPT: "${TASK_PROMPT:-Add a note saying hello, then tell me how many notes exist.}"
      MAX_TURNS: "${MAX_TURNS:-10}"
    depends_on:
      notes:
        condition: service_healthy
```

Reasoning, decision by decision:

- **No `ports:` on `notes`.** The server has no authentication, and agent-to-server traffic uses the container port anyway. Check 3's host `curl` failing is the proof.
- **Healthcheck.** A plain TCP connect only shows an open port. This one makes an HTTP request. `HTTPError` (any 4xx or 5xx answer) is caught and treated as "alive"; a refused connection raises `URLError`, which is not caught, so Python exits non-zero and the check fails. It calls `127.0.0.1:8000` from inside the container, a host the default check accepts, so it works regardless of the allowlist. It still cannot catch a wrong bind address (inside the container, loopback works), which is why the `probe.py` check from the other container exists. Lesson 3.17 documents how the result is judged (exit code 0 healthy, 1 unhealthy, 2 reserved, from the Dockerfile reference) and that Compose uses the HEALTHCHECK defaults. The only open point is our expectation that an uncaught Python exception exits non-zero; check 2 (pointing it at port 9999) proves this.
- **`restart: unless-stopped` on `notes` only.** A long-running server should come back. A one-shot runner with a restart policy would run again after finishing and spend again.
- **Required key with `:?`**, mapped only into `runner`. The server never needs it.
- **`MCP_URL` as a plain value** with the service name and container port. **Defaults with `:-`** for the other two settings, each mapped only to the service that uses it.
- **Nothing secret in any file.** The key comes from the shell.

### Other files

```text
# .gitignore
.env
.venv
```

```text
# .env.example
ANTHROPIC_API_KEY=
TASK_PROMPT=
MAX_NOTE_CHARS=
MAX_TURNS=
```

Each `.dockerignore` lists `.env` and `.venv`.

### What a good run looks like

- Check 1: stops at interpolation with an error mentioning `set ANTHROPIC_API_KEY`.
- Check 3: probe prints a non-421 code; with `PROBE_HOST=evil.example` it prints 421; host `curl` is refused.
- Check 4: the variable is read when the container is created, so the stack must be started with it set. Order: `MAX_NOTE_CHARS=10 docker compose up -d notes`, then `docker compose exec notes python -c "import os; print(os.environ['MAX_NOTE_CHARS'])"` prints `10`, then `docker compose run --rm runner python -c "import os; print(os.environ['MAX_NOTE_CHARS'])"` raises `KeyError`, which proves the variable did not reach `runner`. Running `exec` without the first command would show the default `200`, or fail if `notes` is not running.
- Check 5: with `localhost` as the host, the probe prints `NO CONNECTION:` and the runner should exit 1. Where exactly a bad URL surfaces (init status `failed`, `pending`, or a raised error) is not confirmed by the lesson. With `failed` the init check exits 1; otherwise the result check or the `except` exits 1 (a run that never produces a `success` result ends in `ERROR: run ended with no result` or `ERROR: run ended with subtype ...`). Write down which path you saw.
- Check 6: `init` shows `connected`, the answer says 1, exit code 0. With `MAX_NOTE_CHARS=3` the tool returns its error text and the answer reports the refusal.

---

## Part B — The debug task

### Fault 1 — `TASK_PROMPT` never reaches the container (symptom 1)

**Cause.** The project `.env` feeds `${...}` interpolation in `compose.yaml` only. The `agent` service has no `TASK_PROMPT` entry, so the container has no such variable, and `os.environ["TASK_PROMPT"]` raises `KeyError`. This is mistakes 8 and 10 from the lesson.

**Fix.** Add one line under `agent.environment`:

```yaml
      TASK_PROMPT: "${TASK_PROMPT:-Use the add tool from the tickets server to add 4 and 5, then tell me the result.}"
```

`.env` now supplies the value through interpolation. (An `env_file:` entry would also work.)

**Catch it earlier.** After any change to settings, run a one-line check in the container (`docker compose run --rm agent python -c "import os; print('TASK_PROMPT' in os.environ)"`), and remember `.env` is not a container environment.

### Fault 2 — the server listens only on `127.0.0.1` (symptom 2)

**Cause.** The `CMD` has no `--host`. uvicorn's default is `127.0.0.1`, which inside the `mcp` container means that container alone. The server runs, logs no request, and the other container gets connection refused. The healthcheck passes because it connects from inside the same container. This is mistake 3.

**Fix.**

```dockerfile
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
```

Rebuild with `docker compose up -d --build mcp`.

**Catch it earlier.** Probe from the other container (`probe.py`) after every server change; a check from inside the server's own container cannot see this fault.

### Fault 3 — the host allowlist lacks the `:*` form (symptom 3)

**Cause.** The agent's `Host` header is `mcp:8000`. Entries are exact strings, and `["mcp"]` matches only the bare name. The request is refused with 421 Misdirected Request. This is mistake 4; the lesson says to list both forms.

**Fix.**

```python
security = TransportSecuritySettings(allowed_hosts=["mcp", "mcp:*"])
```

Rebuild, then probe: the status is no longer 421. With a key, the `init` line shows `connected` and the answer contains 9.

**Catch it earlier.** Probe with the exact URL the agent will use, and read the server logs: a 421 there is the signature. Also probe with `-e PROBE_HOST=evil.example` to check that the protection is still on.

### Fault 4 — `COPY . .` before the install (symptom 4) (added 2026-11, deepening)

**Cause.** In `agent/Dockerfile`, `COPY . .` comes before `RUN pip install`. "A layer is reused from the build cache if the instruction and the files it depends on hasn't changed", and a change forces a rebuild of every step after it. Editing `agent.py` changes what `COPY . .` copies, so the install step after it runs again, although `requirements.txt` did not change. The container behaves the same, which is why nothing fails; you only lose time and bandwidth on every build. This is mistake 16.

**Fix.** Copy the dependency list, install, then copy the rest:

```dockerfile
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
```

Show it: build, edit one comment line in `agent.py`, build again. The `COPY requirements.txt` and install steps are now reported as cached, and only `COPY . .` and later steps run.

**Catch it earlier.** Run `python3 tools/dockerlint.py agent/Dockerfile` (Lab Step 13) before the first build; on the broken file, with the layout from `debug.md`, it prints `ERROR line 7: pip install runs after COPY . . (line 6); every code edit reinstalls all packages` (plus the two warnings about the unpinned base and the missing `USER`). Also read the output of the second build in any new project.

### Why the order was fixed

The `KeyError` (fault 1) stops the agent before it touches the network, so it hides the other two. Fault 2 hides fault 3, because a refused connection never reaches the Host check. When several faults exist, remove the ones that stop the run earliest first, and re-test after each change. Fault 4 is different: it never stops a run, so no other fault hides it and it hides none. It shows only in build timing, which is why a text check is the cheapest way to find it.

---

# Part C — Part B of the exercise (added 2026-11, deepening)

Learning prototypes again. Judge yours against the reasoning. Everything here is unrun; the "you should see" lines are predictions from the lesson and resources.md.

### B-1 `notes/Dockerfile`

```dockerfile
# Base is a floating tag, so the checker warns. In production: pin by digest
# (FROM python:3.13-slim@sha256:<digest>) and rebuild on a schedule with --pull.
FROM python:3.13-slim AS builder
WORKDIR /app
COPY requirements.txt ./
RUN python -m venv /app/.venv \
 && /app/.venv/bin/pip install --no-cache-dir -r requirements.txt

FROM python:3.13-slim AS final
ENV PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH"
WORKDIR /usr/src/app
COPY --from=builder /app/.venv /app/.venv
COPY . .
RUN groupadd --gid 1000 app && useradd --no-log-init --uid 1000 -g app app
USER app
EXPOSE 8000
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000"]
```

Reasoning:

- Named stages (`builder`, `final`) keep `COPY --from=builder` working if the file is reordered, and let `--target builder` stop early.
- `COPY requirements.txt ./` before the install keeps the install layer cached while you edit `server.py`.
- Only the virtual environment crosses the stage boundary, so build-only content stays behind. With this small stack the saving is small; it grows when a builder needs compilers.
- UID and GID 1000 are explicit, as the docs advise, and match `user: "1000:1000"` in the override. `USER` comes after the files are in place.
- The exec-form `CMD` makes `uvicorn` PID 1, so `docker stop` reaches it.
- The checker prints `0 error(s), 2 warning(s)`: both are digest warnings, on the two `FROM` lines, which are physical lines 3 and 9 here because the two comment lines at the top count in the numbering (the parser skips comments but not their line numbers). The 2 warnings are expected.
- Whether the copied virtual environment keeps working is the lesson's open inference. Check 2 (`imports ok`) is the proof.

### B-2 `ticker/ticker.py`, `ticker/Dockerfile`

```python
import signal
import sys
import time

running = True


def stop(signum, frame):
    global running
    running = False


signal.signal(signal.SIGTERM, stop)

count = 0
while running:
    count += 1
    print(f"ticker: tick {count}", flush=True)
    time.sleep(1)

print("ticker: SIGTERM received, bye", flush=True)
sys.exit(0)
```

```dockerfile
FROM python:3.13-slim
WORKDIR /usr/src/app
COPY ticker.py ./
RUN groupadd --gid 1000 app && useradd --no-log-init --uid 1000 -g app app
USER app
CMD ["python", "ticker.py"]
```

Service entry:

```yaml
  ticker:
    build: ./ticker
    profiles: ["debug"]
    stop_grace_period: 5s
```

Reasoning:

- The handler only flips a flag. The loop ends within about a second, the goodbye line is printed, and the process exits 0 on its own. Doing little in a signal handler is the safe habit.
- `flush=True` makes the lines reach `docker compose logs` at once, like `PYTHONUNBUFFERED` in the other images.
- Exec form makes Python PID 1, so it receives `SIGTERM` (`stop_signal` defaults to `SIGTERM`). That is why the stop is quick.
- `profiles: ["debug"]` keeps it out of a plain `docker compose up`. `stop_grace_period: 5s` shortens the wait before `SIGKILL`, so check 4 is quick.
- You should see for check 3: a stop time of about one to two seconds, the last log line `ticker: SIGTERM received, bye`, exit code 0.
- Check 4, shell form with a pipe: `/bin/sh -c` stays PID 1 and does not forward the signal, so you should see about 5 seconds (the grace period), no goodbye line, and a non-zero exit code because the container was killed. The pipe is our device to stop the shell from replacing itself; it is not from the docs.

### B-3 `compose.hardened.yaml`

```yaml
services:
  notes:
    read_only: true
    tmpfs: [/tmp]
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    user: "1000:1000"
    mem_limit: 2g
    cpus: 2
    pids_limit: 600
    init: true
    restart: unless-stopped
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"

  runner:
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    user: "1000:1000"
    environment:
      CLAUDE_CONFIG_DIR: /data
    tmpfs:
      - /tmp
      - /data:mode=755,uid=1000,gid=1000
```

Reasoning:

- It is an override: single values (`user`, `mem_limit`) are added, `environment` merges by key so the base keys stay, and `tmpfs` is a sequence so lists join. No `ports:` anywhere, because a sequence in an override cannot remove a base entry and a published port would expose an unauthenticated server.
- `read_only` is on `notes` only. `notes` writes nothing to disk, so it costs nothing. The runner's writes (`/data`, `/tmp`) go to tmpfs; whether the SDK needs more paths is open, so do not add `read_only` to it before testing.
- `cap_drop: [ALL]` and `no-new-privileges` remove capabilities and setuid escalation; neither should break a Python web server on port 8000 (a port above 1023 needs no capability, an inference).
- `mem_limit`, `cpus` and `pids_limit` are service-level, not `deploy.resources`, because the lesson could not confirm that plain Compose enforces `deploy`. The numbers are the secure-deployment page's examples, not tuned.
- Rotation keeps `json-file` but bounds the file: `max-size` and `max-file` strings. The lesson did not find a Compose example for this form, so check 5 (`inspect` printing `map[max-file:3 max-size:10m]`) is the proof.
- Reading the values back with `docker inspect` is part of the answer: the YAML only states intent.
- You should see for check 5: `notes` healthy, and from `docker inspect --format '{{.HostConfig.ReadonlyRootfs}} {{.HostConfig.PidsLimit}} {{.HostConfig.Memory}} {{.HostConfig.LogConfig.Config}}'` the line `true 600 2147483648 map[max-file:3 max-size:10m]` (prediction; with different numbers in your file, your numbers).

### B-4 `tools/sbomcheck.py`

```python
import argparse
import json
import sys


def main(argv):
    parser = argparse.ArgumentParser()
    parser.add_argument("path")
    parser.add_argument("--deny", nargs="*", default=[])
    args = parser.parse_args(argv)
    try:
        with open(args.path, encoding="utf-8") as handle:
            document = json.load(handle)
        packages = [p for p in document["packages"] if isinstance(p, dict)]
    except (OSError, ValueError, KeyError, TypeError):
        print(f"ERROR: cannot read {args.path}")
        return 2
    print(f"packages: {len(packages)}")
    denied = {name.lower() for name in args.deny}
    hits = [p for p in packages if str(p.get("name", "")).lower() in denied]
    for package in hits:
        print(f"DENIED {package.get('name')} {package.get('versionInfo', '?')}")
    if hits:
        return 1
    print("OK: no denied packages")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

Reasoning:

- The read, the JSON parse and the `packages` lookup sit in one `try`. A missing file (`OSError`), bad JSON (`ValueError`, which `json.JSONDecodeError` subclasses), a missing key (`KeyError`) and `{"packages": 5}` (iterating an int raises `TypeError`) all end as one clear line and exit 2, with no traceback. The path is printed, the file content is not.
- Names are compared in lower case, so `--deny Requests` matches `requests`. Non-dict entries are skipped instead of crashing.
- The three exit codes (0 clean, 1 denied, 2 unreadable) let a pipeline tell "found something" from "the gate itself is broken". A gate that treats a missing SBOM as a pass is worse than none, which is why 2 is a failure too.
- Expected on the synthetic file, as in the exercise: `packages: 3` then `OK: no denied packages`; with `--deny Requests flask`, `packages: 3` then `DENIED requests 2.0.0` and exit 1; with `nope.json`, `ERROR: cannot read nope.json` and exit 2.
- Limit: it matches names only, with no version ranges and no vulnerability data. A scanner such as `docker scout cves` answers a different question (known vulnerabilities).

### B-5 `.github/workflows/image.yml`

```yaml
name: Build and push notes image
on:
  push:
    branches: [main]
  pull_request:
permissions:
  contents: read
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Extract Docker image metadata
        id: meta
        uses: docker/metadata-action@v6
        with:
          images: ${{ vars.DOCKERHUB_USERNAME }}/notes-stack-notes
      - name: Sign in to Docker Hub
        if: github.event_name != 'pull_request'
        uses: docker/login-action@v4
        with:
          username: ${{ vars.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}
      - uses: docker/setup-buildx-action@v4
      - uses: docker/build-push-action@v7
        with:
          context: ./notes
          push: ${{ github.event_name != 'pull_request' }}
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
```

Reasoning:

- This is the Docker docs example, adapted as in lesson Part 8. Action versions are as printed on the docs page and may be out of date; check it. `context: ./notes` is our guess for a subfolder build and is not on the page.
- A pull request builds, which proves the Dockerfile still works, but never signs in and never pushes, so the token never meets pull-request code. The login `if:` and the `push:` expression use the same test.
- `permissions: contents: read` is the least the job needs. The token and user name are `secrets.` and `vars.` references only.
- What it does not do: scan, make an SBOM, or run the lint and SBOM gate. Adding them needs the checkout action and its version, which topic 13.2 covers, so this answer stops at the documented example.
