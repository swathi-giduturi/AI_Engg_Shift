Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.3 Guided lab — an MCP server and an agent that start together

**What you build:** a two-container stack (`mcp` and `agent`) started by one `docker compose up`. You build it in small steps and you break it on purpose three times (421, wrong bind address, missing key), so you recognise each failure later.

**Time:** about 90 minutes for Steps 0 to 11. Part B (Steps 12 to 23, added 2026-11, deepening) adds about 90 minutes.

**Code quality:** learning prototype, not production.

**Cost.** Steps 1 to 7, 9 and 10 call no model and cost nothing. Only Step 8 calls the model: one short task, a handful of requests, so a very small amount of API credit. Part B calls no model at all, except the optional Step 22, which makes the same very small call as Step 8. Current prices were not checked in the sources for this lesson; look at your account's usage page. Docker's licence terms were also not checked here, so read Docker's current terms yourself before you install Docker Desktop.

**No key, or no working 5.3 / 6.2 code?** Use this lab's own starter server (Step 1) and skip Step 8. Everything else works with no key.

---

## Step 0 — Setup

**Do this**

1. Check Docker and Compose. Commands are `docker compose ...` with a space, no hyphen.

   ```bash
   docker --version
   docker compose version
   ```

2. Make a project folder. Use the layout from the lesson.

   ```bash
   mkdir -p agent-stack/mcp agent-stack/agent
   cd agent-stack
   ```

3. Put your API key in your shell, as in topic 1.6. Never write it into a file in this folder.

   ```bash
   export ANTHROPIC_API_KEY="paste-your-key-here"
   ```

   No key yet? Use a placeholder so Compose can start: `export ANTHROPIC_API_KEY="placeholder-not-a-real-key"`. You then cannot do Step 8.

   This lab supplies the key from the shell only. A project `.env` file is an optional alternative for non-secret settings such as `TASK_PROMPT` or `LOG_LEVEL`; do not put your real key in it. If the same name is set in both places, the shell value overrides `.env` (Step 10 shows this order).

4. Create `.gitignore` and `.env.example`.

   ```bash
   printf '.env\n.venv\n' > .gitignore
   printf 'ANTHROPIC_API_KEY=\nTASK_PROMPT=\n' > .env.example
   ```

**You should see:** Docker and Compose versions print. Compose is v2 or later (the sources for this lesson show v5.8.0; yours may differ).

**Why:** the key lives in your shell, so no file can leak it. `.env.example` lists names only, so it is safe to commit.

---

## Step 1 — The MCP server, with default settings

**Do this.** Create `mcp/server.py`. If you have your 5.3 server, keep your own tools and only copy the last line. Otherwise use this starter.

```python
from mcp.server import MCPServer

mcp = MCPServer("tickets")


@mcp.tool()
def add(a: int, b: int) -> int:
    """Add two whole numbers and return the sum."""
    return a + b


# Default transport security on purpose. You will see what that does in Step 4.
app = mcp.streamable_http_app()
```

Create `mcp/requirements.txt`:

```text
mcp==2.3.0
uvicorn
```

Create `mcp/.dockerignore`:

```text
.env
.venv
```

Create `mcp/Dockerfile`:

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

**You should see:** four files in `mcp/`.

**Why:** the `app` variable is an ASGI app that `uvicorn server:app` runs. `--host 0.0.0.0` is there already, so Step 6 can remove it deliberately. The server definition (`from mcp.server import MCPServer`, `MCPServer("...")`, `@mcp.tool()`) is the quickstart from the python-sdk README (resources.md, Reference code D), and the deploy page uses `MCPServer` with `streamable_http_app(transport_security=...)`. This lab's exact listing is adapted from those pages and was not run, so if the import or decorator fails, check the README linked in resources.md. The README's own run route is `mcp run server.py --transport streamable-http`; the deploy page is the only source for the `uvicorn server:app` route used here. So whether `uvicorn` needs its own line in `requirements.txt` is unconfirmed; keeping it is harmless.

---

## Step 2 — Start the server alone with Compose

**Do this.** Create `compose.yaml` with one service.

```yaml
services:
  mcp:
    build: ./mcp
```

Run it.

```bash
docker compose up -d --build
docker compose logs -f mcp
```

Press Ctrl+C to leave the logs (the container keeps running). Then, from your host:

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8000/mcp
```

**You should see:** the build runs, then logs with a uvicorn line like `Uvicorn running on http://0.0.0.0:8000`. The `curl` fails to connect (it prints `000`).

**Why:** `0.0.0.0` is the listening address inside the container. The `mcp` service has no `ports:` entry, so nothing is published to your host. Only containers on the Compose network can reach it. `--build` forces a rebuild; that flag was not verified in the sources for this lesson, so check the Compose docs if it errors.

---

## Step 3 — Add the agent folder and a no-model probe

**Do this.** Create `agent/probe.py`. It uses only the standard library and sends one HTTP request to the server.

```python
import os
import sys
import urllib.error
import urllib.request

url = os.environ["MCP_URL"]
request = urllib.request.Request(url, method="GET")
host_override = os.environ.get("PROBE_HOST")
if host_override:
    request.add_header("Host", host_override)

try:
    with urllib.request.urlopen(request, timeout=5) as response:
        print("HTTP status:", response.status)
except urllib.error.HTTPError as err:
    print("HTTP status:", err.code)
except Exception as err:
    print("NO CONNECTION:", type(err).__name__, err)
    sys.exit(1)
```

Create `agent/requirements.txt`:

```text
claude-agent-sdk==0.2.189
```

Create `agent/.dockerignore` with the same two lines as before (`.env`, `.venv`).

Create `agent/agent.py`:

```python
import asyncio
import os
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage


async def main():
    options = ClaudeAgentOptions(
        mcp_servers={
            "tickets": {"type": "http", "url": os.environ["MCP_URL"]},
        },
        allowed_tools=["mcp__tickets__*"],
        max_turns=20,
    )
    async for message in query(prompt=os.environ["TASK_PROMPT"], options=options):
        if isinstance(message, SystemMessage) and message.subtype == "init":
            print("MCP servers:", message.data.get("mcp_servers"))
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)


asyncio.run(main())
```

Create `agent/Dockerfile`. It is the `mcp` Dockerfile with three differences: no `EXPOSE`, the last line is the agent command, and the non-root lines are left out for now (the lesson flags that as a known weakness).

```dockerfile
FROM python:3.13-slim

ENV PYTHONUNBUFFERED=1
WORKDIR /usr/src/app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

CMD ["python", "./agent.py"]
```

Now extend `compose.yaml`:

```yaml
services:
  mcp:
    build: ./mcp

  agent:
    build: ./agent
    environment:
      ANTHROPIC_API_KEY: "${ANTHROPIC_API_KEY:?set ANTHROPIC_API_KEY}"
      TASK_PROMPT: "${TASK_PROMPT:-Use the add tool from the tickets server to add 2 and 3, then tell me the result.}"
      MCP_URL: "http://mcp:8000/mcp"
```

Build the agent image only.

```bash
docker compose build agent
```

**You should see:** the build finishes with no error.

**Why:** `MCP_URL` uses the service name `mcp` and the container port 8000. Compose DNS turns `mcp` into the server's address. Nothing in `agent.py` knows about the network. The agent has no `depends_on` yet; you add it in Step 7.

---

## Step 4 — Failure 1: the 421 from the default Host check

**Do this.** The server from Step 2 is still running with default security. Probe it from the agent container.

```bash
docker compose run --rm agent python probe.py
```

**You should see:** `HTTP status: 421`. This is inferred from the SDK docs and was not run; if you see another code, note it and read the `mcp` logs: `docker compose logs mcp`.

**Why:** the request's `Host` header is `mcp:8000`. Without a `transport_security=` setting, the server accepts only `127.0.0.1:<port>`, `localhost:<port>` and `[::1]:<port>`, so it replies `421 Misdirected Request`. Note that the connection itself worked: bind address and DNS are fine.

---

## Step 5 — Fix it with an allowlist

**Do this.** Change the last lines of `mcp/server.py`.

```python
from mcp.server.transport_security import TransportSecuritySettings

security = TransportSecuritySettings(
    allowed_hosts=["mcp", "mcp:*"],
)
app = mcp.streamable_http_app(transport_security=security)
```

(Put the import at the top of the file if you prefer.) Rebuild and probe twice.

```bash
docker compose up -d --build mcp
docker compose run --rm agent python probe.py
docker compose run --rm -e PROBE_HOST=evil.example agent python probe.py
```

**You should see:** the first probe prints an HTTP status that is not 421 (the exact code depends on how the endpoint answers a plain GET; any non-421 code proves the Host check passed). The second prints 421.

**Why:** `allowed_hosts` entries are exact strings, so both `"mcp"` and `"mcp:*"` are listed. The second probe shows protection is still on for other hosts. `docker compose run -e` sets a variable for one run only, and it has the highest precedence.

---

## Step 6 — Failure 2: the server listens only on 127.0.0.1

**Do this.** In `mcp/Dockerfile`, change the `CMD` to remove the host flag.

```dockerfile
CMD ["uvicorn", "server:app", "--port", "8000"]
```

Rebuild and probe.

```bash
docker compose up -d --build mcp
docker compose logs mcp
docker compose run --rm agent python probe.py
```

**You should see:** the uvicorn log line now says `127.0.0.1:8000`, and the probe prints `NO CONNECTION:` with a connection-refused style error (exact text unconfirmed).

**Why:** uvicorn's `--host` default is `127.0.0.1`. Inside the `mcp` container that means "this container only". The server runs happily and logs no error, yet the other container is refused. Now restore the full `CMD` (with `"--host", "0.0.0.0"`), rebuild with `docker compose up -d --build mcp`, and check the probe is back to a non-421 status.

---

## Step 7 — Make start order reliable

**Do this.** Add a healthcheck to `mcp` and make `agent` wait for it. Your `compose.yaml` becomes:

```yaml
services:
  mcp:
    build: ./mcp
    healthcheck:
      test: ["CMD", "python", "-c", "import socket; socket.create_connection(('127.0.0.1', 8000), 2)"]
      interval: 5s
      timeout: 3s
      retries: 5
      start_period: 10s

  agent:
    build: ./agent
    environment:
      ANTHROPIC_API_KEY: "${ANTHROPIC_API_KEY:?set ANTHROPIC_API_KEY}"
      TASK_PROMPT: "${TASK_PROMPT:-Use the add tool from the tickets server to add 2 and 3, then tell me the result.}"
      MCP_URL: "http://mcp:8000/mcp"
    depends_on:
      mcp:
        condition: service_healthy
```

Tear down and start fresh.

```bash
docker compose down
docker compose up --build
```

(Foreground, so you see both services' logs. Without a key you will see the agent fail at the model call; that is fine, the order is what you are checking. If your Compose version rejects `--build`, run `docker compose build` first.)

The `mcp` service keeps running, so this command does not return by itself. Once the `agent` container has started and then exited (or failed), press Ctrl+C once in that terminal. Then run `docker compose down`.

**You should see:** the `mcp` logs first, a pause of a few seconds, then the `agent` container starting.

**Why:** Compose waits only until a container is running, not ready. `service_healthy` waits for the healthcheck. The healthcheck opens a connection to the port from inside the container. It would pass even in Step 6's broken state, because inside the container `127.0.0.1` works. So it proves the port is open, not that other containers can reach it.

---

## Step 8 — The real agent run (costs a little)

Skip this step if you have no key.

**Do this.**

```bash
docker compose up -d --build
docker compose logs -f agent
```

`logs -f agent` ends by itself when the agent container exits. If it does not return, press Ctrl+C (the containers keep running in the background). Then:

```bash
docker compose down
```

(Alternative: run `docker compose up --build` in the foreground, and press Ctrl+C once the agent has exited, because the `mcp` service never exits. Then run `docker compose down`.)

**You should see:** a line starting `MCP servers:` that shows the server named `tickets` with status `connected` (the exact shape of the list entries is not confirmed; look for the status word), then a final answer that contains `5`. A status of `pending` is not a failure on its own (the server may still be connecting, or its tool list may have come from a cache); if you see it, check the answer and the `mcp` logs before deciding. The `mcp` logs show the request. The agent container exits; the `mcp` container keeps running until `down`.

**Why:** the `init` message is your only signal that the connection worked. A `failed` server does not raise an error, and Claude may answer without your tools. If the status is `failed` or `needs-auth`, go back to Steps 4 to 6: the causes are the same.

---

## Step 9 — Failure 3: a missing key stops everything early

**Do this.** Override the key with an empty value for this one command.

```bash
ANTHROPIC_API_KEY= docker compose up -d
```

**You should see:** an error mentioning `set ANTHROPIC_API_KEY` (exact wording unconfirmed), and no container started.

**Why:** the `:?` operator stops at interpolation time when the variable is unset or empty. A bare `- ANTHROPIC_API_KEY` list entry would give no warning and fail only when the agent calls the model.

---

## Step 10 — A new setting, and which value wins

**Do this.** Add one line under the `agent` `environment:` mapping.

```yaml
      LOG_LEVEL: "${LOG_LEVEL:-info}"
```

Run each of these and read the output.

```bash
docker compose config | grep LOG_LEVEL
LOG_LEVEL=debug docker compose config | grep LOG_LEVEL
docker compose run --rm -e LOG_LEVEL=trace agent python -c "import os; print(os.environ['LOG_LEVEL'])"
```

**Warning.** Do not run `docker compose config` without the `grep`, and do not paste its output anywhere. It prints the interpolated file, which can include your real key.

**You should see:** `info` by default, `debug` when the shell sets it, and `trace` from the `run -e` command.

**Why:** your shell value beats the default in the file, and `run -e` beats both. This is the precedence order from the lesson. If you edit a value and nothing changes, look for an old `export` in your shell.

---

## Step 11 — Clean up

```bash
docker compose down
unset ANTHROPIC_API_KEY
```

**You should see:** both containers and the network removed.

**Why:** `down` removes containers but not images. `down -v` would also delete named volumes. You made none, but remember the flag deletes data for good. Keep this folder: topic 13.7 builds on it.

Part B starts here and needs the stack folder from Steps 0 to 10. Step 11 unset your key; Part B sets a placeholder again in Step 12.

---

# Part B: build it properly and harden it (added 2026-11, deepening)

Everything in Part B runs with no model call and no API cost, apart from the optional Step 22. All of it is a learning prototype. Every expected output marked "prediction" is reasoned from the lesson or resources.md and was not run; where your result differs, write it down and check the docs in resources.md.

## Step 12 — Measure the layer cache (added 2026-11, deepening)

**Do this.** Part B needs a key variable only so that Compose can read `compose.yaml`.

```bash
export ANTHROPIC_API_KEY="placeholder-not-a-real-key"
docker compose build mcp
echo "# one-line edit" >> mcp/server.py
docker compose build mcp
```

Read the output of the second build. Then break the order on purpose. In `mcp/Dockerfile`, delete the line `COPY requirements.txt ./` and put `COPY . .` above the `RUN pip install` line, so the file reads:

```dockerfile
WORKDIR /usr/src/app

COPY . .
RUN pip install --no-cache-dir -r requirements.txt
```

(The later `COPY . .` line further down can stay or go; remove it for a clean test.) Now build, edit, build again.

```bash
docker compose build mcp
echo "# second edit" >> mcp/server.py
docker compose build mcp
```

**You should see (prediction).** In the second build of the first pair, the steps up to and including the package install are reported as cached, and only the `COPY . .` step and those after it run again. The build is fast. In the second build of the second pair, the install step runs again, because it comes after a step whose files changed, and the build is as slow as a first build.

**Why:** "a layer is reused from the build cache if the instruction and the files it depends on hasn't changed", and when one step changes every step after it is rebuilt. The first order keeps the slow install in front of the part that changes. Now restore the file: put `COPY requirements.txt ./` back above the install and `COPY . .` below it. (Lesson 3.12.)

---

## Step 13 — A Dockerfile checker you can run offline (added 2026-11, deepening)

**Do this.** This step needs only Python 3 on your host, no Docker and no network. Create `tools/dockerlint.py` in `agent-stack/`. It reads each Dockerfile you name and reports four of the lesson's common mistakes (16, 17, 18 and 12) plus two hygiene warnings.

```python
import re
import sys

SECRET_WORDS = ("KEY", "TOKEN", "SECRET", "PASSWORD")


def read_instructions(text):
    """Return [(line_number, INSTRUCTION, rest)] with backslash continuations joined."""
    found = []
    buffer = ""
    start = 0
    for number, raw in enumerate(text.splitlines(), start=1):
        line = raw.strip()
        if not buffer and (not line or line.startswith("#")):
            continue
        if not buffer:
            start = number
        if line.endswith("\\"):
            buffer += line[:-1].strip() + " "
            continue
        buffer += line
        word, _, rest = buffer.partition(" ")
        found.append((start, word.upper(), rest.strip()))
        buffer = ""
    return found


def check(text):
    findings = []
    copy_all_line = None
    last_from = 0
    has_user = False
    for line, word, rest in read_instructions(text):
        if word == "FROM":
            last_from = line
            copy_all_line = None
            has_user = False
            if "@sha256:" not in rest:
                findings.append(("WARN", line, "base image is not pinned by digest"))
        elif word == "COPY":
            args = [a for a in rest.split() if not a.startswith("--")]
            if len(args) == 2 and args[0] == "." and copy_all_line is None:
                copy_all_line = line
        elif word == "RUN" and "pip install" in rest:
            if copy_all_line is not None:
                findings.append((
                    "ERROR", line,
                    f"pip install runs after COPY . . (line {copy_all_line}); "
                    "every code edit reinstalls all packages",
                ))
        elif word in ("ARG", "ENV"):
            names = re.findall(r"([A-Za-z_][A-Za-z0-9_]*)=", rest) or rest.split()[:1]
            for name in names:
                if any(w in name.upper() for w in SECRET_WORDS):
                    findings.append((
                        "ERROR", line,
                        f"{word} {name} looks like a secret; it will be visible in the image",
                    ))
        elif word in ("CMD", "ENTRYPOINT"):
            if not rest.startswith("[") and not rest.startswith("exec "):
                findings.append((
                    "ERROR", line,
                    f"{word} is in shell form; use exec form so signals reach your program",
                ))
        elif word == "USER":
            has_user = True
    if last_from and not has_user:
        findings.append(("WARN", last_from, "final stage has no USER line, so the process runs as root"))
    return sorted(findings, key=lambda f: f[1])


def main(paths):
    if not paths:
        print("usage: python3 tools/dockerlint.py Dockerfile [Dockerfile ...]")
        return 2
    errors = warnings = 0
    for path in paths:
        try:
            with open(path, encoding="utf-8") as handle:
                text = handle.read()
        except OSError:
            print(f"{path}: cannot read file")
            return 2
        print(path)
        for level, line, message in check(text):
            print(f"  {level:<5} line {line}: {message}")
            if level == "ERROR":
                errors += 1
            else:
                warnings += 1
    print(f"{errors} error(s), {warnings} warning(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
```

Create a deliberately bad file, `bad.Dockerfile`, in `agent-stack/`:

```dockerfile
FROM python:3.13-slim
WORKDIR /usr/src/app
COPY . .
RUN pip install --no-cache-dir -r requirements.txt
ARG ANTHROPIC_API_KEY
CMD uvicorn server:app --host 0.0.0.0 --port 8000
```

(Use the name `ANTHROPIC_API_KEY` only as a name. You are not giving it a value.) Run the checker on it, then on your real Dockerfiles.

```bash
python3 tools/dockerlint.py bad.Dockerfile
echo "exit code: $?"
python3 tools/dockerlint.py mcp/Dockerfile agent/Dockerfile
```

**You should see:**

```text
bad.Dockerfile
  WARN  line 1: base image is not pinned by digest
  WARN  line 1: final stage has no USER line, so the process runs as root
  ERROR line 4: pip install runs after COPY . . (line 3); every code edit reinstalls all packages
  ERROR line 5: ARG ANTHROPIC_API_KEY looks like a secret; it will be visible in the image
  ERROR line 6: CMD is in shell form; use exec form so signals reach your program
3 error(s), 2 warning(s)
exit code: 1
```

and for your two real files (assuming you restored `mcp/Dockerfile` as in Step 12):

```text
mcp/Dockerfile
  WARN  line 1: base image is not pinned by digest
agent/Dockerfile
  WARN  line 1: base image is not pinned by digest
  WARN  line 1: final stage has no USER line, so the process runs as root
0 error(s), 3 warning(s)
```

**Why:** each rule is a text check on one mistake from lesson section 8: the cache order (16), shell-form `CMD` (17), a key in `ARG` or `ENV` (18 and 12), and the missing non-root user (the "known weakness" in Part 3). The pin warning is correct: the lesson says `python:3.13-slim` is a floating tag, not a pin. A text check is a cheap early catch, not proof: it cannot see what a `RUN` does at run time. Keep the file; the exercise and the debug task use it.

---

## Step 14 — A multi-stage build (added 2026-11, deepening)

**Do this.** Save the lesson's Part 6 Dockerfile as `mcp/Dockerfile.multistage`.

```dockerfile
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

Check it, build both stages, then test the final image.

```bash
python3 tools/dockerlint.py mcp/Dockerfile.multistage
docker build -f mcp/Dockerfile.multistage --target builder -t agent-stack-mcp:builder ./mcp
docker build -f mcp/Dockerfile.multistage -t agent-stack-mcp:ms ./mcp
docker images agent-stack-mcp
docker run --rm agent-stack-mcp:ms python -c "import mcp, uvicorn; print('imports ok')"
```

**You should see:**

```text
mcp/Dockerfile.multistage
  WARN  line 1: base image is not pinned by digest
  WARN  line 7: base image is not pinned by digest
0 error(s), 2 warning(s)
```

then two successful builds, a table listing the `builder` and `ms` tags, and finally `imports ok` (prediction for the last line: the lesson says that a virtual environment copied between stages keeps working is our inference, and this run is the check).

**Why:** `--target builder` stops at the first stage, which is how you would keep a debug or test stage next to a lean one. `COPY --from=builder` takes only the installed packages. Do not expect a big size difference here: both stages start from the same base and the builder adds nothing heavy. The saving appears when a builder stage needs compilers or other tools that you then leave behind. Write down the two sizes you saw. If `imports ok` does not print, read the error: a broken venv path would show up here first.

---

## Step 15 — See a build-time secret leak, then stop it (added 2026-11, deepening)

**Do this.** Use a fake value. Never use your real key for this test.

```bash
mkdir -p leak-test
printf 'FROM python:3.13-slim\nARG FAKE_API_KEY\nRUN echo building\n' > leak-test/Dockerfile
docker build --build-arg FAKE_API_KEY=not-a-real-key -t leak-arg ./leak-test
docker history leak-arg | grep -c not-a-real-key
```

If the count is `0`, the history line may be cut off. Check `docker history --help` for an option that shows full text (we did not verify one), and repeat. Now the safe way.

```bash
printf 'not-a-real-key' > leak-test/fake_key.txt
printf 'FROM python:3.13-slim\nRUN --mount=type=secret,id=fake_key test -s /run/secrets/fake_key\n' > leak-test/Dockerfile.secret
docker build -f leak-test/Dockerfile.secret --secret id=fake_key,src=leak-test/fake_key.txt -t leak-secret ./leak-test
docker history leak-secret | grep -c not-a-real-key
rm -rf leak-test
docker rmi leak-arg leak-secret
```

**You should see (prediction).** The first count is `1` or more: the value of an `ARG` is visible in `docker history`. The second build succeeds, because `test -s` passes only if the secret file exists and is not empty, and the second count is `0`.

**Why:** the docs say it is not recommended to pass secrets with build arguments, because `ARG` values are visible in `docker history`; a secret mount appears at `/run/secrets/<id>` for one `RUN` and is not stored in a layer. This stack needs no build-time secret, since its only key is the run-time `ANTHROPIC_API_KEY`. This step is to recognise the leak, which `dockerlint.py` also flags by name. (Lesson 3.15.)

---

## Step 16 — Stop cleanly: exec form against shell form (added 2026-11, deepening)

**Do this.** First time the exec form you already have.

```bash
docker compose up -d --build mcp
time docker compose stop mcp
```

Now change the last line of `mcp/Dockerfile` to shell form:

```dockerfile
CMD uvicorn server:app --host 0.0.0.0 --port 8000
```

```bash
python3 tools/dockerlint.py mcp/Dockerfile
docker compose up -d --build mcp
time docker compose stop mcp
```

If the shell-form stop is also fast, your shell replaced itself with the single command, which is a finding worth recording. Force the shell to stay by ending the command with `| cat`, then repeat the three lines above. Finally restore the exec-form `CMD`.

**You should see (prediction).**

- Exec form: the stop returns well under 10 seconds. The sources do not say how uvicorn reacts to the signal, so record the real time.
- The checker reports `ERROR line N: CMD is in shell form; use exec form so signals reach your program` for the shell-form file.
- Shell form (if the shell stays as PID 1): the stop takes about 10 seconds, the default `stop_grace_period`, and then the container gets `SIGKILL`.

**Why:** with exec form your program is PID 1 and receives `SIGTERM`. With shell form PID 1 is `/bin/sh -c` and "will not receive Unix signals". The `| cat` trick is our own way to keep the shell in front; it is not from the docs. Compose waits `stop_grace_period` (10 seconds by default) and then sends `SIGKILL`. A kill gives your program no chance to finish work or log a clean shutdown. (Lesson 3.18, mistake 17.)

---

## Step 17 — Hardening, one control at a time (added 2026-11, deepening)

**Do this.** Create `compose.hardened.yaml`. It is the lesson's Part 7 file. Add it to the stack in three rounds, not at once. After each round run the command and read the result before you add the next lines.

```yaml
services:
  mcp:
    read_only: true
    tmpfs: [/tmp]
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    user: "1000:1000"
    mem_limit: 2g
    cpus: 2
    pids_limit: 600
    init: true
    stop_grace_period: 10s
    restart: unless-stopped
    logging:
      driver: local

  agent:
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    user: "1000:1000"
    environment:
      CLAUDE_CONFIG_DIR: /data
    tmpfs:
      - /tmp
      - /data:mode=755,uid=1000,gid=1000
```

- Round 1: keep only `read_only` and `tmpfs` under `mcp` (leave `agent` out).
- Round 2: add `cap_drop`, `security_opt`, `user`, `mem_limit`, `cpus` and `pids_limit`.
- Round 3: add `init`, `stop_grace_period`, `restart` and `logging`.

```bash
docker compose -f compose.yaml -f compose.hardened.yaml up -d --build mcp
docker compose ps
docker compose logs mcp
```

After round 3, check what Docker applied, then test a write.

```bash
docker inspect --format '{{.HostConfig.ReadonlyRootfs}} {{.HostConfig.PidsLimit}} {{.HostConfig.Memory}} {{.HostConfig.LogConfig.Type}}' $(docker compose ps -q mcp)
docker compose exec mcp sh -c 'touch /tmp/ok && echo tmp-ok; touch /usr/src/app/blocked || echo app-dir-blocked'
```

**You should see (prediction).** The server starts and the healthcheck passes after each round. If a round breaks it, `docker compose logs mcp` shows which write failed; the exact error text is not in our sources, so write down what you see. The `inspect` line prints `true 600 2147483648 local` (the `2g` limit in bytes). The write test prints `tmp-ok`, then an error from `touch`, then `app-dir-blocked`. (`docker compose ps` and `docker inspect` field names are not covered in the lesson. If the template fails, run plain `docker inspect` and look for the same four values.)

**Why:** the YAML only states intent. Reading the values back from Docker proves they were applied, which matters because the lesson could not confirm that every limit syntax is enforced by plain Compose. Now remove `read_only: true`, recreate with the same `up` command, and repeat the `touch /usr/src/app/blocked` test. Predict first. If it is still blocked, the non-root user alone stops that write, and `read_only` adds protection for any directory the user does own. Put `read_only` back afterwards. (Lesson 3.16.)

---

## Step 18 — Merge files and read the result (added 2026-11, deepening)

**Do this.** Create `compose.dev.yaml`.

```yaml
services:
  agent:
    environment:
      LOG_LEVEL: debug
      TASK_PROMPT: "Say hello"
```

Compare the two merged results. Always filter, because the output contains your key variable.

```bash
docker compose config | grep -E 'LOG_LEVEL|MCP_URL|TASK_PROMPT'
docker compose -f compose.yaml -f compose.dev.yaml config | grep -E 'LOG_LEVEL|MCP_URL|TASK_PROMPT'
```

**You should see (prediction).** The first command shows `LOG_LEVEL: info`, the unchanged `MCP_URL: http://mcp:8000/mcp` and the long default `TASK_PROMPT` text. The second shows `LOG_LEVEL: debug`, the same `MCP_URL`, and `TASK_PROMPT: Say hello`. The order of lines may differ.

**Why:** `environment` is merged by key and the later file wins, so `MCP_URL`, which the override never mentions, survives. A file named `compose.dev.yaml` is not picked up by itself: only `compose.yaml` and a file named `compose.override.yaml` are read automatically, so you named the second file with `-f`. Do not paste the unfiltered `config` output anywhere. (Lesson 3.19.)

---

## Step 19 — A profile for a debug service (added 2026-11, deepening)

**Do this.** Add this service to `compose.yaml`. It reuses the agent image to run the no-model probe.

```yaml
  probe:
    build: ./agent
    command: ["python", "probe.py"]
    environment:
      MCP_URL: "http://mcp:8000/mcp"
    profiles: ["debug"]
    depends_on:
      mcp:
        condition: service_healthy
```

Start the stack, look at what is running, then run the probe by name.

```bash
docker compose up -d
docker compose ps -a
docker compose run --rm probe
```

**You should see (prediction).** `docker compose up -d` starts `mcp` and `agent` and not `probe` (with a placeholder key the agent fails at the model call and exits; that is fine here). `docker compose ps -a` lists `mcp` and `agent` and no `probe`. `docker compose run --rm probe` activates the profile because you named the service, starts `mcp` if needed and prints `HTTP status:` followed by a code that is not 421.

**Why:** services with no `profiles` always start. A profiled service starts only when its profile is active, or when you name it on the command line. That keeps a debug tool in the same file without running it every time. `docker compose ps` is not covered in the lesson; confirm its output in the docs. (Lesson 3.19.)

---

## Step 20 — Log rotation (added 2026-11, deepening)

**Do this.** First read the default.

```bash
docker info --format '{{.LoggingDriver}}'
```

In `compose.hardened.yaml`, change the `mcp` `logging:` block to this.

```yaml
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"
```

```bash
docker compose -f compose.yaml -f compose.hardened.yaml up -d mcp
docker inspect --format '{{.HostConfig.LogConfig.Config}}' $(docker compose ps -q mcp)
```

**You should see (prediction).** The first command prints `json-file` unless your Docker install changed its default. The `inspect` line prints `map[max-file:3 max-size:10m]`.

**Why:** the default `json-file` driver performs no log rotation, so a chatty container can fill the disk. You can use the `local` driver, which rotates by default, or keep `json-file` and set `max-size` and `max-file`. The Compose spelling of the second route was not on the pages the lesson read, so this step is where you check it. If Compose rejects it, read the logging page named in resources.md. Daemon-level changes apply only to containers created afterwards. (Lesson 3.20, mistake 20.)

---

## Step 21 — An SBOM and a scan (added 2026-11, deepening)

**Do this.**

```bash
docker buildx build --sbom=true --output type=local,dest=out ./mcp
ls out
python3 -c "import json; d = json.load(open('out/sbom.spdx.json')); print('packages:', len(d['packages']))"
rm -rf out
```

Optional, if Docker Scout is available in your install:

```bash
docker scout quickview agent-stack-mcp:ms
```

**You should see (prediction).** `ls out` lists `sbom.spdx.json` next to the exported files of the image. The Python line prints `packages:` and a number greater than 0; we cannot predict the number. `quickview` prints vulnerability counts for the image and its base image; the numbers change with time, so just write them down.

**Why:** an SBOM is a list of what is inside an image, created at build time by the BuildKit scanner. Reading it with a ten-line script is the same idea as the exercise's checker. The lesson names no account requirement for local Scout analysis, but we could not confirm it; if Scout asks you to sign in, skip it. (Lesson 3.21.)

---

## Step 22 — Optional, costs a little: the agent as a non-root user (added 2026-11, deepening)

Do this only with a real key in your shell (the same very small cost as Step 8).

```bash
docker compose -f compose.yaml -f compose.hardened.yaml up --build
```

Press Ctrl+C once the `agent` container has exited, then run `docker compose down`.

**You should see.** The lesson cannot predict this. Either the agent connects and answers as in Step 8, or it fails on a write. The sources do not list which directories a non-root SDK process must write to, and the link to `CLAUDE_CONFIG_DIR` is our inference. Write down the first error you see and the path it names. If it fails, add that path as a tmpfs entry (with `uid=1000,gid=1000`) and try again. Record the final list.

**Why:** this closes the "known weakness" from Part 3 by experiment, since the documentation cannot.

---

## Step 23 — Clean up Part B (added 2026-11, deepening)

```bash
docker compose down
docker rmi agent-stack-mcp:builder agent-stack-mcp:ms
rm -f bad.Dockerfile compose.dev.yaml
unset ANTHROPIC_API_KEY
```

**You should see:** the containers and network removed. Keep `tools/dockerlint.py`, `compose.hardened.yaml` and `mcp/Dockerfile.multistage` for the exercise and for topic 13.7.
