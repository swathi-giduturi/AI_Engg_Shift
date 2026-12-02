Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 13.3 Debug task — a stack that looks right and is not

The symptoms below are inferred from the cited defaults, not observed in a run.

The stack below looks complete. It has four faults, each one of the lesson's common mistakes (the fourth was added 2026-11, deepening). Find and fix all four. You get symptoms only; the answers are in `solution.md`.

**Cost.** Faults can be found with no model calls: the probe and the logs are enough. Only the last confirming run calls the model (a very small cost). Use `export ANTHROPIC_API_KEY="placeholder-not-a-real-key"` while debugging and a real key only for the final run.

## Setup

Create this layout in a new folder `broken-stack/`:

```text
broken-stack/
  compose.yaml
  .env
  mcp/  Dockerfile  requirements.txt  server.py  .dockerignore
  agent/ Dockerfile requirements.txt  agent.py  probe.py  .dockerignore
```

Both `.dockerignore` files hold the two lines `.env` and `.venv`.

`.env` (no secrets in it):

```text
TASK_PROMPT=Use the add tool from the tickets server to add 4 and 5, then tell me the result.
```

`compose.yaml`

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
      MCP_URL: "http://mcp:8000/mcp"
    depends_on:
      mcp:
        condition: service_healthy
```

`mcp/requirements.txt`

```text
mcp==2.3.0
uvicorn
```

`mcp/server.py`

```python
from mcp.server import MCPServer
from mcp.server.transport_security import TransportSecuritySettings

mcp = MCPServer("tickets")


@mcp.tool()
def add(a: int, b: int) -> int:
    """Add two whole numbers and return the sum."""
    return a + b


security = TransportSecuritySettings(
    allowed_hosts=["mcp"],
)
app = mcp.streamable_http_app(transport_security=security)
```

`mcp/Dockerfile`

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
CMD ["uvicorn", "server:app", "--port", "8000"]
```

`agent/requirements.txt`

```text
claude-agent-sdk==0.2.189
```

`agent/Dockerfile`

```dockerfile
FROM python:3.13-slim

ENV PYTHONUNBUFFERED=1
WORKDIR /usr/src/app

COPY . .
RUN pip install --no-cache-dir -r requirements.txt

CMD ["python", "./agent.py"]
```

`agent/agent.py`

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

`agent/probe.py`

```python
import os
import sys
import urllib.error
import urllib.request

request = urllib.request.Request(os.environ["MCP_URL"], method="GET")
try:
    with urllib.request.urlopen(request, timeout=5) as response:
        print("HTTP status:", response.status)
except urllib.error.HTTPError as err:
    print("HTTP status:", err.code)
except Exception as err:
    print("NO CONNECTION:", type(err).__name__, err)
    sys.exit(1)
```

## How to run

```bash
docker compose up --build
docker compose logs mcp
docker compose run --rm agent python probe.py
docker compose down
```

## Symptoms

The first three faults hide each other. You will meet them one at a time, in this order. Symptom 4 is independent of them: you can see it from the first build.

1. **First run.** The `mcp` container starts and the healthcheck passes. The `agent` container starts, then stops almost at once with a Python traceback that ends in a `KeyError`. No model call is made. The project has a `.env` file with a task prompt in it.
2. **After you fix symptom 1.** The agent runs, but the `init` line shows the server as `failed`, and the answer does not contain 9 or does not use the tool. `docker compose logs mcp` shows only the startup lines and no request at all. `docker compose run --rm agent python probe.py` prints `NO CONNECTION:`. The `mcp` healthcheck still says healthy.
3. **After you fix symptom 2.** The probe now connects, but prints `HTTP status: 421`. The agent's `init` line still shows `failed`, and the `mcp` logs now show a request being answered with 421.
4. **Independent of the others (added 2026-11, deepening).** Build the agent image once with `docker compose build agent`. Then change one comment line in `agent/agent.py` and build again. The second build is as slow as the first. In its output the package install step runs again, instead of being reported as cached, and the packages are fetched again, although `agent/requirements.txt` did not change. The container itself behaves the same as before.

## Your task

1. Reproduce each symptom in order. Write down the exact output you saw.
2. For each, write one sentence on why it happens, then fix it with the smallest change.
3. Confirm with the probe that the status is no longer 421 and that a connection is made. If you have a key, run once more and confirm the `init` line says `connected` and the answer contains 9.
4. For each fault, write one sentence on how you would catch it earlier next time.
5. For symptom 4, reproduce it with two builds and write down which steps were reported as cached in each. Then fix it and show that a one-line edit now reuses the install step.
