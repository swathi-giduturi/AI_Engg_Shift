Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 13 starters

Everything here is synthetic. No file holds a secret. Keys come only from your shell.

Part A is plumbing you copy at setup. Parts B to F are fallbacks: use one only if you are stuck, or if earlier work is missing or broken. Each fallback stops before the milestone it feeds, so you still do the milestone yourself.

All code is a **learning prototype**. None of it was run by the content team.

| Part | What it is | Feeds milestone |
|---|---|---|
| A | Plumbing: `conftest.py`, `spans.py`, `fake_harness.py`, `baseline.json`, `make_incident.py` | 0, 5, 7, 9 |
| B | Fallback for Lab 5: the ticket server, over HTTP | 2 |
| C | Fallback for Lab 6 / 13.3: the one-shot agent | 2 |
| D | Fallback for Lab 9 / 9.3: the harness shape, and the gate spec tests | 5 |
| E | Spec tests for the service, and container and Compose fallbacks | 7 |
| F | Pointers for workflows and other files | 3, 4, 5 |

Code here is adapted from the lessons: `../13.3-containerise-agent-services/lesson.md` (section 5), `../13.8-production-monitoring/lesson.md` (section 5), `../13.9-production-debugging/lesson.md` (section 5) and `../13.10-eval-gates-in-ci/lesson.md` (section 5). Names follow the `mcp` 2.x docs. Check imports against your installed version.

---

## Part A. Plumbing

### `tests/conftest.py`

```python
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
for folder in (ROOT, ROOT / "triage_service", ROOT / "ticket_mcp"):
    sys.path.insert(0, str(folder))
```

It lets tests import `gate`, `logic` and `ticket_api` without installing anything. The folders are named `ticket_mcp` and `triage_service` so they cannot be confused with the real `mcp` package.

### `triage_service/spans.py`

```python
import json
import os
import time


class Trace:
    """Writes one JSON line per span. The format is the content team's own (13.9), not OpenTelemetry."""

    def __init__(self, version):
        self.id = f"t-{int(time.time() * 1000)}"
        self.version = version
        self.path = os.environ.get("TRACE_FILE", "traces.jsonl")
        self.seq = 0

    def add(self, span, name, ok, ms):
        self.seq += 1
        row = {"trace": self.id, "version": self.version, "seq": self.seq,
               "span": span, "name": name, "ok": ok, "ms": ms}
        with open(self.path, "a") as f:
            f.write(json.dumps(row) + "\n")
```

The span names come from the docs (`claude_code.llm_request`, `claude_code.tool`). The `ok` field is invented. It holds names, flags and times only. Never put prompt text, ticket text or keys in a span.

### `fake_harness.py` (no model calls, no cost)

This stands in for your 9.3 harness. It writes `results.json` in the shape the gate reads. The token and cost figures are made up.

```python
import json
import os
from pathlib import Path

TASKS = ["order-number", "status"]
TRIALS = 3
MODEL = "claude-haiku-5-5"
BROKEN_TASKS = set()  # planted regression: on a branch, put "order-number" in here


def run_trial(task_id, trial):
    broken = task_id in BROKEN_TASKS or (
        os.environ.get("PLANT_REGRESSION") == "1" and task_id == "order-number")
    flaky = os.environ.get("FLAKE") == "1" and task_id == "status" and trial == 0
    passed = not (broken or flaky)
    return {"task_id": task_id, "trial": trial, "passed": passed, "subtype": "success",
            "cost_usd": 0.0015, "latency_s": 1.0}


def main():
    records = [run_trial(t, i) for t in TASKS for i in range(TRIALS)]
    out = {
        "meta": {
            "model": MODEL,
            "trials_per_task": TRIALS,
            "tasks": len(TASKS),
            "spent_known_usd": sum(r["cost_usd"] or 0.0 for r in records),
            "unknown_cost_trials": sum(r["cost_usd"] is None for r in records),
        },
        "records": records,
    }
    Path("results.json").write_text(json.dumps(out, indent=2))
    print(f"wrote results.json with {len(records)} records")


if __name__ == "__main__":
    main()
```

Two switches: `PLANT_REGRESSION=1` makes `order-number` fail every trial. `FLAKE=1` makes one `status` trial fail. The set `BROKEN_TASKS` is the same fault as a code change, for the pipeline proof.

### `baseline.json`

A known-good run of the fake harness. Put your own date in.

```json
{
  "meta": {"model": "claude-haiku-5-5", "task_set_version": "1",
           "date": "2026-11-26", "trials_per_task": 3},
  "tasks": {"order-number": 3, "status": 3}
}
```

### `incident/make_incident.py`

Writes a trace file, a change record, two sets of answers and a hidden answer. It picks one of three failures at random. Run it as `python incident/make_incident.py`. For a repeatable run, add `--seed 7`. **Do not open `incident/out/private/` until Milestone 9 tells you to.**

```python
import argparse
import json
import pathlib
import random

OUT = pathlib.Path(__file__).parent / "out"
SCENARIOS = ["env_rename", "bad_arg", "outage"]

NOTES = {
    "env_rename": ("# Release notes 1.4.0\n\n"
                   "- Tool config: the ticket server address is now read from TICKET_URL (it was TICKET_SERVER_URL).\n"
                   "- Deployment file: not changed in this release.\n"),
    "bad_arg": ("# Release notes 1.4.0\n\n"
                "- Ticket tool wrapper: the argument sent to the ticket tool is now named \"id\" (it was \"ticket_id\").\n"
                "- The ticket server itself was not changed.\n"),
    "outage": ("# Release notes 1.4.0\n\n"
               "- Log messages reworded. No behaviour change.\n"
               "- No configuration change.\n"),
}

ANSWERS = {
    "env_rename": "Release 1.4.0 read a renamed environment variable while the deployment still set the old name, "
                  "so get_ticket failed before any network call. A rollback fixes it.",
    "bad_arg": "Release 1.4.0 sent the wrong argument name to get_ticket, so the tool rejected every call. "
               "A rollback fixes it.",
    "outage": "The ticket server stopped answering at about 10:00. Release 1.4.0 is a coincidence: old-release "
              "traces fail too. A rollback would not fix it.",
}

BROKEN = [
    "Sorry, I could not find ticket T-1042.",
    "I could not look up that ticket right now.",
    "The ticket tool failed, so I cannot summarise T-1042.",
    "Sorry, I could not find ticket T-1042.",
    "No summary is available because the lookup failed.",
]
FIXED = [
    "Ticket T-1042: Login page times out. Suggested priority: high.",
    "T-1042 is titled 'Login page times out'. I suggest priority high.",
    "Summary of T-1042 (Login page times out): users cannot log in. Priority: high.",
    "Ticket T-1042, Login page times out. Next step: check the login service. Priority: high.",
    "T-1042: Login page times out. This blocks sign-in, so priority high.",
]


def span(tid, version, minute, seq, name, tool, ok, ms):
    return {"trace": tid, "version": version, "minute": minute, "seq": seq,
            "span": name, "name": tool, "ok": ok, "ms": ms}


def make_trace(n, version, minute, rng, fail_ms=None):
    tid = f"t-{n:03d}"

    def llm(seq):
        return span(tid, version, minute, seq, "claude_code.llm_request", "", True, rng.randint(850, 1500))

    def tool(seq, ok, ms):
        return span(tid, version, minute, seq, "claude_code.tool", "get_ticket", ok, ms)

    if fail_ms is None:
        return [llm(1), tool(2, True, rng.randint(380, 480)), llm(3)]
    rows = [llm(1)]
    seq = 2
    for _ in range(3):
        rows.append(tool(seq, False, fail_ms + rng.randint(-3, 3)))
        rows.append(llm(seq + 1))
        seq += 2
    return rows


def build(scenario, rng):
    rows, n = [], 0
    for minute in range(0, 5):  # 09:55 to 09:59, before the release
        for _ in range(4):
            n += 1
            rows += make_trace(n, "1.3.2", minute, rng)
    for minute in range(5, 12):  # 10:00 onward
        for _ in range(4):
            n += 1
            if scenario == "outage":
                version = rng.choice(["1.3.2", "1.4.0"])
                rows += make_trace(n, version, minute, rng, fail_ms=5000)
            else:
                version = rng.choice(["1.4.0", "1.4.0", "1.4.0", "1.3.2"])  # some instances not updated yet
                if version == "1.3.2":
                    rows += make_trace(n, version, minute, rng)
                else:
                    rows += make_trace(n, version, minute, rng,
                                       fail_ms=30 if scenario == "env_rename" else 120)
    return rows


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--seed", type=int, default=None)
    args = parser.parse_args()
    rng = random.Random(args.seed)
    scenario = rng.choice(SCENARIOS)
    (OUT / "private").mkdir(parents=True, exist_ok=True)
    rows = build(scenario, rng)
    (OUT / "traces.jsonl").write_text("".join(json.dumps(r) + "\n" for r in rows))
    (OUT / "release_notes.md").write_text(NOTES[scenario])
    (OUT / "broken_answers.json").write_text(json.dumps(BROKEN, indent=2))
    (OUT / "fixed_answers.json").write_text(json.dumps(FIXED, indent=2))
    (OUT / "private" / "answer.txt").write_text(f"{scenario}\n{ANSWERS[scenario]}\n")
    print("Release 1.4.0 went out at 10:00. AgentHighErrorRatio fired at 10:05.")
    print(f"Wrote {len(rows)} spans to {OUT / 'traces.jsonl'}. The answer is hidden in {OUT / 'private'}.")


if __name__ == "__main__":
    main()
```

Notes:

- `minute` 0 is 09:55. Release 1.4.0 goes out at minute 5 (10:00). The alert fires at minute 10 (10:05).
- In two scenarios the failing release is the cause. In `outage` it is not: both releases fail after 10:00. That is the spurious-correlation trap.
- `release_notes.md` is the change record. Traces alone show where and when. They do not name the change.

---

## Part B. Fallback for Lab 5: the ticket server over HTTP

If your Lab 5 server is not usable (or is still on stdio), use these files. They are the Lab 5 starters A and B (`../../05-mcp/module-lab/starter.md`) with the changes from `../13.3-containerise-agent-services/lesson.md`, section 5, Part 1. The not-found error text no longer contains `TICKETS_API_KEY`.

### `ticket_mcp/ticket_api.py`

```python
import asyncio


class TicketNotFound(Exception):
    """Raised when a ticket ID is not in the system."""


class TicketAPI:
    """Mock internal ticket system. The data lives in memory."""

    def __init__(self, delay: float = 0.3) -> None:
        self._delay = delay  # stands in for a network delay
        self._tickets = {
            "T-1001": {"id": "T-1001", "title": "Login page is slow", "status": "open"},
            "T-1002": {"id": "T-1002", "title": "Export fails on big files", "status": "closed"},
            "T-1003": {"id": "T-1003", "title": "Typo on billing page", "status": "open"},
            "T-1004": {"id": "T-1004", "title": "Password reset email is late", "status": "open"},
            "T-1005": {"id": "T-1005", "title": "Dark mode hides the save button", "status": "closed"},
            "T-1006": {"id": "T-1006", "title": "Invoice PDF has wrong date", "status": "open"},
        }

    async def get(self, ticket_id: str) -> dict:
        await asyncio.sleep(self._delay)
        if ticket_id not in self._tickets:
            raise TicketNotFound(f"GET /tickets/{ticket_id[:20]} returned 404")
        return dict(self._tickets[ticket_id])

    async def search(self, status: str, limit: int) -> list[dict]:
        await asyncio.sleep(self._delay)
        found = [dict(t) for t in self._tickets.values() if t["status"] == status]
        return found[:limit]
```

### `ticket_mcp/server.py`

```python
import asyncio
import logging
import re
from typing import Annotated, Literal

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from mcp.server.transport_security import TransportSecuritySettings
from pydantic import Field

from ticket_api import TicketAPI, TicketNotFound

logging.basicConfig(level=logging.INFO)  # writes to stderr
logger = logging.getLogger(__name__)

mcp = MCPServer("tickets")
api = TicketAPI()
TICKET_ID = re.compile(r"^T-\d{4}$")


@mcp.tool()
async def get_ticket(
    ticket_id: Annotated[str, Field(description="Ticket ID, for example T-1001.")],
) -> str:
    """Get one support ticket by its ID.

    Use this when the user names a specific ticket. If you do not know
    the ID, call search_tickets first.
    """
    if not TICKET_ID.match(ticket_id):
        raise ToolError("ticket_id must look like T-1001. Call search_tickets to find IDs.")
    try:
        ticket = await asyncio.wait_for(api.get(ticket_id), timeout=5)
    except TicketNotFound:
        raise ToolError(f"No ticket with ID {ticket_id[:20]!r}. Call search_tickets to find valid IDs.")
    except asyncio.TimeoutError:
        raise ToolError("The ticket system did not answer within 5 seconds. Try again.")
    return f"{ticket['id']}: {ticket['title']} (status: {ticket['status']})"


@mcp.tool()
async def search_tickets(
    status: Literal["open", "closed"],
    limit: Annotated[int, Field(ge=1, le=50)] = 10,
) -> str:
    """List support tickets that have the given status.

    Use this to find ticket IDs, or when the user asks which tickets are
    open or closed. Returns one line per ticket: ID, title, status.
    """
    tickets = await api.search(status, limit)
    if not tickets:
        return f"No {status} tickets."
    return "\n".join(f"{t['id']}: {t['title']} ({t['status']})" for t in tickets)


@mcp.tool()
def whoami() -> str:
    """Report who is calling. This server has no authentication yet."""
    return "anonymous"


# Container route (13.3): an ASGI app that uvicorn runs. "mcp" is the Compose service name.
security = TransportSecuritySettings(allowed_hosts=["mcp", "mcp:*"])
app = mcp.streamable_http_app(transport_security=security)

if __name__ == "__main__":
    mcp.run()  # stdio, for local tests only
```

Not confirmed in the topics: that `streamable_http_app(...)` works on an `MCPServer` built as in the README quickstart in `mcp` 2.3.0. Both pages use `MCPServer`, but the lesson never saw the two in one listing. Check it when you run it.

Known gaps, left for you: no authentication (the server is protected only by not being published), no resources, no tests of the tools themselves.

### `ticket_mcp/requirements.txt`

```text
mcp==2.3.0
uvicorn
```

### `ticket_mcp/Dockerfile` and `ticket_mcp/.dockerignore`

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
.env
.venv
__pycache__
```

Whether `uvicorn` is already installed by `mcp` is not confirmed. Listing it is the safe choice (`../13.3-containerise-agent-services/lesson.md`, Part 3).

### `tests/test_ticket_api.py`

```python
import asyncio

import pytest

from ticket_api import TicketAPI, TicketNotFound


def run(coro):
    return asyncio.run(coro)


def test_get_known_ticket():
    ticket = run(TicketAPI(delay=0).get("T-1001"))
    assert ticket["title"] == "Login page is slow"


def test_missing_ticket_raises():
    with pytest.raises(TicketNotFound):
        run(TicketAPI(delay=0).get("T-9999"))


def test_four_open_tickets():
    assert len(run(TicketAPI(delay=0).search("open", 10))) == 4


def test_error_text_has_no_key(monkeypatch):
    monkeypatch.setenv("TICKETS_API_KEY", "fake-key-123")
    with pytest.raises(TicketNotFound) as info:
        run(TicketAPI(delay=0).get("T-9999"))
    assert "fake-key-123" not in str(info.value)
```

---

## Part C. Fallback for Lab 6 and 13.3: the one-shot agent

If your Lab 6 agent is not usable, or is too tied to its own folders to run in a container, use this. It is the 13.3 one-shot agent with two modes. The default mode makes no model call.

### `agent/agent.py`

```python
import asyncio
import os
import sys


async def list_mode():
    from mcp import Client  # imported here so the other mode needs no mcp import

    async with Client(os.environ["MCP_URL"]) as client:
        page = await client.list_tools(cursor=None)
        for tool in page.tools:
            print("tool:", tool.name, "-", tool.description)


async def model_mode():
    from claude_agent_sdk import ClaudeAgentOptions, ResultMessage, SystemMessage, query

    if not os.environ.get("ANTHROPIC_API_KEY"):
        sys.exit("AGENT_MODE=model needs ANTHROPIC_API_KEY in the environment")
    options = ClaudeAgentOptions(
        mcp_servers={"tickets": {"type": "http", "url": os.environ["MCP_URL"]}},
        allowed_tools=["mcp__tickets__*"],
        max_turns=20,
        max_budget_usd=0.50,
    )
    try:
        async for message in query(prompt=os.environ["TASK_PROMPT"], options=options):
            if isinstance(message, SystemMessage) and message.subtype == "init":
                print("MCP servers:", message.data.get("mcp_servers"))
            if isinstance(message, ResultMessage):
                print("result subtype:", message.subtype, "| cost estimate:", message.total_cost_usd)
                if message.subtype == "success":
                    print(message.result)
    except Exception as exc:
        print("run ended with:", type(exc).__name__)


if __name__ == "__main__":
    mode = os.environ.get("AGENT_MODE", "list")
    if mode == "list":
        asyncio.run(list_mode())
    elif mode == "model":
        asyncio.run(model_mode())
    else:
        sys.exit(f"Unknown AGENT_MODE: {mode}")
```

The `init` message status must be checked for `"failed"` and `"needs-auth"`. A failed connection does not raise. Not confirmed in the topics: the exact shape of the `mcp_servers` entries, and whether the HTTP entry works with no `headers` key.

### `agent/requirements.txt`

```text
mcp==2.3.0
claude-agent-sdk==0.2.189
```

### `agent/Dockerfile`

```dockerfile
FROM python:3.13-slim

ENV PYTHONUNBUFFERED=1
WORKDIR /usr/src/app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

CMD ["python", "./agent.py"]
```

The two non-root user lines are left out on purpose, as in 13.3: the SDK writes state to disk and the topics do not say which folders it needs. Add the user back after it works, and see what breaks. Use the same `.dockerignore` as above.

---

## Part D. Fallback for Lab 9 / 9.3, and the gate spec tests

If your 9.3 harness is not usable, use `fake_harness.py` (Part A). If you use your own harness, it must write `results.json` like this, and the records need the fields `task_id`, `passed`, `subtype`, `cost_usd` and `latency_s` (`../13.10-eval-gates-in-ci/lesson.md`, section 5, Sample 1). Pin a full model ID, not the alias `"sonnet"`.

```python
import json
from pathlib import Path

# inside main(), after report(records):
out = {
    "meta": {
        "model": "claude-haiku-5-5",
        "trials_per_task": TRIALS,
        "tasks": len(TASKS),
        "spent_known_usd": sum(r["cost_usd"] or 0.0 for r in records),
        "unknown_cost_trials": sum(r["cost_usd"] is None for r in records),
    },
    "records": records,
}
Path("results.json").write_text(json.dumps(out, indent=2))
```

Keep `None` costs as unknown. Do not treat them as zero.

### `tests/test_gate.py` (the spec for your `gate.py`)

```python
from gate import check, check_model

BASE = {"meta": {"model": "claude-haiku-5-5", "trials_per_task": 3},
        "tasks": {"order-number": 3, "status": 3}}


def fake(order_passes, status_passes):
    rows = [("order-number", i < order_passes) for i in range(3)]
    rows += [("status", i < status_passes) for i in range(3)]
    return [{"task_id": t, "passed": p} for t, p in rows]


def test_unchanged_passes():
    problems, _ = check(BASE, fake(3, 3))
    assert problems == []


def test_one_flaky_trial_is_tolerated():
    problems, _ = check(BASE, fake(2, 3))
    assert problems == []


def test_planted_regression_blocks():
    problems, _ = check(BASE, fake(0, 3))
    assert problems


def test_incomplete_run_blocks():
    problems, _ = check(BASE, fake(3, 3)[:4])
    assert problems


def test_same_model_is_fine():
    assert check_model(BASE, {"model": "claude-haiku-5-5"}) == []


def test_changed_model_blocks():
    assert check_model(BASE, {"model": "claude-sonnet-5-5"})
```

The first four cases are the zero-cost tests from the 13.10 lesson. The last two are this lab's extra: a baseline and a gate must use the same model.

---

## Part E. Spec tests for the service, and container fallbacks

### `tests/test_logic.py` (the spec for your `triage_service/logic.py`)

```python
import pytest

import logic


def test_settings_need_mcp_url():
    with pytest.raises(logic.SettingsError):
        logic.read_settings({})


def test_standin_needs_no_url():
    assert logic.read_settings({"STANDIN": "1"})["standin"] is True


def test_health_fails_when_setting_missing():
    ok, reasons = logic.check_health({}, lambda host, port: True)
    assert not ok and reasons


def test_health_fails_when_server_unreachable():
    ok, reasons = logic.check_health({"MCP_URL": "http://mcp:8000/mcp"}, lambda host, port: False)
    assert not ok and reasons


def test_health_ok_and_asks_the_right_address():
    seen = []

    def can_connect(host, port):
        seen.append((host, port))
        return True

    ok, reasons = logic.check_health({"MCP_URL": "http://mcp:8000/mcp"}, can_connect)
    assert ok and reasons == [] and seen == [("mcp", 8000)]


def test_health_standin_needs_no_network():
    ok, _ = logic.check_health({"STANDIN": "1"}, lambda host, port: False)
    assert ok


def test_cost_matches_lesson_arithmetic():
    assert logic.usd_cost(1200, 300) == pytest.approx(0.00027)
```

The cost uses the Haiku 5.5 list price from 13.8: $0.10 in and $0.50 out per million tokens. Check the pricing page before you hard-code a price in anything real.

### `triage_service/requirements.txt`

```text
prometheus-client==0.26.0
mcp==2.3.0
```

### `triage_service/Dockerfile`

```dockerfile
FROM python:3.13-slim

ENV PYTHONUNBUFFERED=1
WORKDIR /usr/src/app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8080
CMD ["python", "./service.py"]
```

Known weakness, left in on purpose: no non-root user (the service writes `traces.jsonl` into its folder). Add a user and a writable trace path after it works. Use the same `.dockerignore` as above, and add `traces.jsonl`.

Build each release with a tag, as in 10.4: `docker build -t triage-service:v1 ./triage_service`.

### `compose.yaml` fallback

```yaml
services:
  mcp:
    build: ./ticket_mcp
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "python", "-c", "import socket; socket.create_connection(('127.0.0.1', 8000), 2)"]
      interval: 5s
      timeout: 3s
      retries: 5
      start_period: 10s

  service:
    image: triage-service:${SERVICE_TAG:-v1}
    restart: unless-stopped
    environment:
      SERVICE_VERSION: "${SERVICE_TAG:-v1}"
      MCP_URL: "http://mcp:8000/mcp"
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8080/health', timeout=3)"]
      interval: 10s
      timeout: 5s
      retries: 3
      start_period: 20s
    depends_on:
      mcp:
        condition: service_healthy

  agent:
    build: ./agent
    environment:
      AGENT_MODE: "${AGENT_MODE:-list}"
      ANTHROPIC_API_KEY: "${ANTHROPIC_API_KEY:-}"
      MCP_URL: "http://mcp:8000/mcp"
      TASK_PROMPT: "${TASK_PROMPT:-Which tickets are open?}"
    depends_on:
      mcp:
        condition: service_healthy
```

Notes:

- `mcp` has no `ports:` entry. Only containers on the Compose network reach it. Do not add one until the server has authentication (topic 5.6).
- The key is passed with `:-` so the default `list` mode starts with no key. A missing key then shows up only in `model` mode, where `agent.py` stops with a clear message. The stricter `${ANTHROPIC_API_KEY:?...}` would fail at start for everyone. Decide, and write why in `NOTES.md`.
- The `urllib` healthcheck is not from the topics. The topics do not say how Compose judges the command. Verify that a 503 from `/health` leaves the container unhealthy.
- A slim Python image may not contain `curl`, which the 13.7 sample uses. That is why the checks use Python.
- Not confirmed in the topics: `docker compose up --build`, `docker compose ps`, `docker compose run --rm`. Check them in the Compose docs.

---

## Part F. Pointers for the other files

Write the workflows yourself from the lesson samples. If you are stuck, the shape is here:

| File | Sample to start from |
|---|---|
| `.github/workflows/tests.yml` | `../13.2-ci-pipeline-basics/lesson.md`, section 5, Sample 1 (drop `pytest-cov`) |
| `.github/workflows/review.yml` | `../13.4-ci-code-review-and-tests/lesson.md`, section 5, Sample 1 (and Sample 2 for the stretch) |
| `.github/workflows/eval-gate.yml` | `../13.10-eval-gates-in-ci/lesson.md`, section 5, Sample 4 |
| `policy/*.json` | `../13.6-cloud-basics/lesson.md`, section 5, Parts 1, 2, 4 and 6 |
| `monitoring/*.yml` | `../13.8-production-monitoring/lesson.md`, section 5, Parts 2 and 3 |
| `incident/runbook.md` | `../13.9-production-debugging/lesson.md`, section 6, "The runbook entry" |
| `incident/postmortem.md` | `../13.9-production-debugging/lesson.md`, section 6, "The incident review" |
| `incident/prod-inc-001.json` | `../13.9-production-debugging/lesson.md`, section 6, "The evaluation task" |

Check every action version tag (`checkout`, `setup-python`, `upload-artifact`) against your own current docs before you rely on it.
