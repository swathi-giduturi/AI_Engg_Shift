Try the lab before reading this.

Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 5: reference design and key code

This is one way to do it. Yours can differ. Compare the reasoning, not the exact lines. Names follow the `mcp` 2.x docs as the lessons record them. Where a name is not confirmed in the lessons, the text says so. Check imports against your installed version.

Facts come from `lessons/05-mcp/5.1-mcp-architecture` to `5.8-advanced-mcp-protocol`, their `lesson.md` and `resources.md` files.

---

## 1. Reference design

```text
client.py  --stdio (subprocess, env= passes the token)-->  server.py
client.py  --Streamable HTTP, Authorization: Bearer ----->  server.py --http  (127.0.0.1:8000/mcp)
tests      --in-memory Client(mcp)------------------------>  server.py (no HTTP, no auth)
tests      --subprocess + httpx--------------------------->  server.py --http (real 401)

server.py
  |- MCPServer("tickets", token_verifier=..., auth=AuthSettings(...))
  |- tools:     get_ticket, search_tickets, export_tickets (progress), whoami
  |- resources: tickets://{ticket_id}/detail, stats://queue
  |- prompt:    triage_ticket
  '- TicketAPI (mock API, no MCP import)   logs -> stderr only
```

Design decisions, with reasons:

1. **The mock API has no MCP in it.** Layer 1 tests need no SDK, and the tools stay thin (`lessons/05-mcp/5.3-build-mcp-server/lesson.md`, section 5, Part 1).
2. **One server file serves both transports.** A flag picks the transport, and the tools do not change. The meaning of messages is the same on both transports (`5.1` section 3.6). Transport options go to `run()` (`5.8` mistake 8).
3. **Auth is always configured, but it only acts over HTTP.** Stdio and the in-memory client skip authorization (`5.6` section 3.8, mistake 2). So tests of tools need no token. A separate HTTP test proves the refusal.
4. **The token is in the environment only.** The server stops if it is missing. The error names the variable, not a value (`5.6` section 5, Part 1; topic 1.6). The client passes the token to the stdio child with `env=`, because the child does not inherit your environment (`5.5` section 3.3).
5. **The token is compared with `hmac.compare_digest`.** The docs say it is designed to prevent timing analysis (`5.6` section 5).
6. **The audience check is on and set by hand.** Leaving `validate_token_resource` out gives a deprecation warning and acts as `False` (`5.6`, Part 1 bullet list).
7. **Each tool decides who is in control.** Actions the model chooses are tools. Read-only data the application attaches is a resource. A user-picked workflow is a prompt (`5.4` section 3.8).
8. **Two layers of checking in `get_ticket`.** The type hint checks shape for `search_tickets`. For `get_ticket`, a regex runs first, so any text echoed in an error is already bounded (`5.3` section 3.4; `5.7` section 5).
9. **Errors the model can fix are `ToolError`.** Messages are written by you. They never contain the API's raw error text (`5.7`, Part 3).
10. **Progress rises on every message.** One call per ticket, `i` from 1 to `total` (`5.8` section 3.2).
11. **The client has one connection and a timeout per call.** One `async with`, one process (`5.5` mistake 6). A custom `httpx2.AsyncClient` carries the header and a long read timeout (`5.6` Part 3; `5.8` mistake 9).
12. **Logs never carry tokens.** They carry the tool name and the caller's client ID (`5.6` mistake 4).

---

## 2. Key code

### `server.py`

```python
import asyncio
import hmac
import logging
import os
import re
import sys
from typing import Annotated, Literal

from pydantic import AnyHttpUrl, Field

from mcp.server import MCPServer
from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.auth.provider import AccessToken, TokenVerifier
from mcp.server.auth.settings import AuthSettings
from mcp.server.mcpserver import Context
from mcp.server.mcpserver.exceptions import ResourceNotFoundError, ToolError
from mcp.server.mcpserver.prompts.base import AssistantMessage, Message, UserMessage

from ticket_api import TicketAPI, TicketNotFound

logging.basicConfig(level=logging.INFO)  # stderr, never stdout
logger = logging.getLogger(__name__)

RESOURCE = "http://127.0.0.1:8000/mcp"
DEMO_TOKEN = os.getenv("TICKETS_DEMO_TOKEN")
if not DEMO_TOKEN:
    raise RuntimeError("TICKETS_DEMO_TOKEN is not set. Set it, then start the server.")

TICKET_ID = re.compile(r"T-\d{4}")


class StaticTokenVerifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        if not hmac.compare_digest(token.encode(), DEMO_TOKEN.encode()):
            return None
        return AccessToken(token=token, client_id="alice",
                           scopes=["tickets:read"], resource=RESOURCE)


mcp = MCPServer(
    "tickets",
    token_verifier=StaticTokenVerifier(),
    auth=AuthSettings(
        issuer_url=AnyHttpUrl("https://auth.example.com"),
        resource_server_url=AnyHttpUrl(RESOURCE),
        required_scopes=["tickets:read"],
        validate_token_resource=True,
    ),
)
api = TicketAPI()


def caller() -> str:
    token = get_access_token()
    return token.client_id if token else "local"


@mcp.tool()
async def get_ticket(
    ticket_id: Annotated[str, Field(description="Ticket ID, for example T-1001.")],
) -> str:
    """Get one support ticket by its ID.

    Use this when the user names a specific ticket. If you do not know
    the ID, call search_tickets first.
    """
    logger.info("tool=get_ticket caller=%s", caller())
    if not TICKET_ID.fullmatch(ticket_id):
        raise ToolError("ticket_id must look like T-1001. Call search_tickets to find IDs.")
    try:
        ticket = await asyncio.wait_for(api.get(ticket_id), timeout=5)
    except TicketNotFound:  # the raw text holds internals: never reuse it
        raise ToolError(f"No ticket with ID {ticket_id!r}. Call search_tickets to find valid IDs.")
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
    logger.info("tool=search_tickets caller=%s", caller())
    tickets = await api.search(status, limit)
    if not tickets:
        return f"No {status} tickets."
    return "\n".join(f"{t['id']}: {t['title']} ({t['status']})" for t in tickets)


@mcp.tool()
async def export_tickets(ctx: Context) -> str:
    """Export all tickets, reporting progress. Slow on purpose."""
    logger.info("tool=export_tickets caller=%s", caller())
    ids = api.ids()
    lines = []
    for i, ticket_id in enumerate(ids, start=1):
        ticket = await asyncio.wait_for(api.get(ticket_id), timeout=5)
        lines.append(f"{ticket['id']}: {ticket['title']}")
        await ctx.report_progress(float(i), float(len(ids)), f"ticket {i}/{len(ids)}")
    return "\n".join(lines)


@mcp.tool()
def whoami() -> str:
    """Report which client is calling."""
    token = get_access_token()
    if token is None:
        return "local (no token: stdio or in-memory)"
    return f"{token.client_id} (scopes: {', '.join(token.scopes)})"


@mcp.resource("tickets://{ticket_id}/detail")
def ticket_detail(ticket_id: str) -> str:
    """One ticket's title and status."""
    ticket = api.snapshot().get(ticket_id)
    if ticket is None:
        raise ResourceNotFoundError(f"No ticket {ticket_id[:20]!r}")
    return f"Ticket {ticket_id}: {ticket['title']} (status: {ticket['status']})"


@mcp.resource("stats://queue", mime_type="application/json")
def queue_stats() -> dict[str, int]:
    """Live counts for the ticket queue."""
    tickets = api.snapshot().values()
    return {"open": sum(1 for t in tickets if t["status"] == "open"), "total": len(tickets)}


@mcp.prompt()
def triage_ticket(ticket_id: str, focus: str = "priority") -> list[Message]:
    """Start triage of one ticket. ticket_id looks like T-1001."""
    return [
        UserMessage(f"Please triage ticket {ticket_id}."),
        UserMessage(f"Focus on: {focus}. Give a priority and one next step."),
        AssistantMessage("I'll triage that ticket. First, the facts I have:"),
    ]


if __name__ == "__main__":
    if "--http" in sys.argv:
        mcp.run(transport="streamable-http", port=8000)  # 127.0.0.1 by default
    else:
        mcp.run()  # stdio
```

Why it is built this way:

- `fullmatch` instead of `match` with `$`. In Python, `$` also matches before a trailing newline, so `"T-1001\n"` would pass the `match` version. The starter B version has this small gap on purpose. This is general Python behaviour, not an MCP fact.
- The `except TicketNotFound` branch drops the exception on purpose. The `ToolError` text goes to the client word for word, so the mock API's text (with the key) must not be copied (`5.7` section 3.5).
- `export_tickets` takes `ctx: Context`. It does not appear in the schema (`5.8` section 3.3).
- `whoami` never returns the token. It returns the client ID and scopes (`5.6`).
- `mcp.run(transport="streamable-http", port=8000)`: host stays at the default `127.0.0.1` (`5.8` resources fact 28). The docs say do not set `0.0.0.0` just to make a server remote (`5.6`, section 7).
- The two resource functions run only when read (`5.4` section 4). `ResourceNotFoundError` is the SDK's route to `-32602` (`5.4` section 6). Whether it takes a plain message is not confirmed in the lessons, so check.
- The prompt has no ID check. Prompt arguments are untyped strings (`5.4` section 3.6). A stricter version would validate them too. What happens when a prompt function itself raises is not covered by the lessons. Record what you see.

### `client.py`

```python
import argparse
import asyncio
import logging
import os
import sys
import time

import httpx2

from mcp import Client, StdioServerParameters
from mcp.client.streamable_http import streamable_http_client

logging.basicConfig(level=logging.INFO)
log = logging.getLogger("client")
CALL_TIMEOUT = 30.0
HTTP_URL = "http://127.0.0.1:8000/mcp"


async def list_all_tools(client):
    tools, cursor = [], None
    while True:
        page = await client.list_tools(cursor=cursor)
        tools.extend(page.tools)
        if page.next_cursor is None:
            return tools
        cursor = page.next_cursor


async def timed_call(client, name, args, **kwargs):
    start = time.perf_counter()
    try:
        return await asyncio.wait_for(client.call_tool(name, args, **kwargs), CALL_TIMEOUT)
    finally:
        log.info("call_tool name=%s arg_keys=%s seconds=%.2f",
                 name, sorted(args), time.perf_counter() - start)


async def work(client, mode_label: str) -> None:
    for tool in await list_all_tools(client):
        print(tool.name, "-", tool.input_schema)

    result = await timed_call(client, "search_tickets", {"status": "open"})
    print("is_error:", result.is_error, "|", result.content[0].text)
    bad = await timed_call(client, "get_ticket", {"ticket_id": "T-9999"})
    print("is_error:", bad.is_error, "|", bad.content[0].text)
    print("whoami:", (await timed_call(client, "whoami", {})).content[0].text)

    updates = []

    async def collect(progress, total, message):
        updates.append((progress, total, message))

    await timed_call(client, "export_tickets", {}, progress_callback=collect)
    await asyncio.sleep(0.2)  # the callback may run after call_tool returns
    print(mode_label, "progress:", updates)

    # NOT confirmed in the lessons: check these method names on
    # https://py.sdk.modelcontextprotocol.io/client/
    print(await client.read_resource("stats://queue"))
    print(await client.get_prompt("triage_ticket", {"ticket_id": "T-1001"}))


async def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--http", action="store_true")
    parser.add_argument("--mode", default="auto", choices=["auto", "legacy"])
    args = parser.parse_args()
    token = os.environ["TICKETS_DEMO_TOKEN"]  # KeyError names the variable only

    if args.http:
        async with httpx2.AsyncClient(
            headers={"Authorization": f"Bearer {token}"},
            timeout=httpx2.Timeout(30.0, read=300.0),
        ) as http_client:
            transport = streamable_http_client(HTTP_URL, http_client=http_client)
            async with Client(transport, mode=args.mode) as client:
                await work(client, f"http/{args.mode}")
    else:
        server = StdioServerParameters(
            command=sys.executable, args=["server.py"],
            env={"TICKETS_DEMO_TOKEN": token},  # the child does not inherit your env
        )
        async with Client(server, mode=args.mode) as client:
            await work(client, f"stdio/{args.mode}")


asyncio.run(main())
```

Why it is built this way:

- One `async with` per run, and all work inside (`5.5` mistakes 5 and 6).
- `timed_call` is the single place that times, logs and limits a call. The log has the tool name and argument keys, not values, so a secret argument cannot reach the log.
- A failed tool prints `is_error True` and does not raise (`5.5` section 3.7). The server's error text is already clean.
- The header sits on the `httpx2.AsyncClient`, not on `streamable_http_client` (`5.6` Part 3).
- `mode` goes on `Client(...)` (`5.8` Part 4). The `sampling_callback` is not used here, so `auto` should work. The matrix is for you to fill in from real runs.
- The last two calls use method names that the lessons do not confirm. The comment says so.

### What the observation table usually shows

Do not copy this. Your runs decide. The lessons predict:

| Transport | `mode` | Progress arrived? | Why you might see this |
|---|---|---|---|
| stdio | auto | Yes | Progress is a notification on the same channel |
| stdio | legacy | Yes | Same, with the `initialize` handshake |
| HTTP | auto | Yes | The server answers on a request-scoped SSE stream (`5.8` section 3.6) |
| HTTP | legacy | Record it | The `mode` advice in `5.8` is for sampling callbacks, and the lessons did not run this case |

If a cell differs, the real text is the finding. Write it down.

### Test files

`conftest.py`:

```python
import os

# Set before server.py is imported. Obvious fakes, never real secrets.
os.environ.setdefault("TICKETS_DEMO_TOKEN", "test-token-not-real")
os.environ["TICKETS_API_KEY"] = "fake-key-for-tests-only"
```

`test_api.py` (layer 1, no MCP):

```python
import asyncio

import pytest

from ticket_api import TicketAPI, TicketNotFound


def test_get_known_ticket():
    ticket = asyncio.run(TicketAPI(delay=0).get("T-1001"))
    assert ticket["status"] == "open"


def test_get_missing_ticket_raises():
    with pytest.raises(TicketNotFound):
        asyncio.run(TicketAPI(delay=0).get("T-9999"))


def test_search_respects_limit():
    found = asyncio.run(TicketAPI(delay=0).search("open", 2))
    assert len(found) == 2
```

`test_server.py` (layer 2, in memory):

```python
import anyio
import pytest
from mcp import Client

from server import mcp

FAKE_KEY = "fake-key-for-tests-only"


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client():
    async with Client(mcp, raise_exceptions=True) as c:
        yield c


@pytest.mark.anyio
async def test_tools_are_listed(client: Client):
    names = {t.name for t in (await client.list_tools()).tools}
    assert {"get_ticket", "search_tickets", "export_tickets", "whoami"} <= names


@pytest.mark.anyio
async def test_known_ticket(client: Client):
    result = await client.call_tool("get_ticket", {"ticket_id": "T-1001"})
    assert not result.is_error
    assert "Login page is slow" in result.content[0].text


@pytest.mark.anyio
async def test_missing_ticket_is_a_tool_error_without_the_key(client: Client):
    result = await client.call_tool("get_ticket", {"ticket_id": "T-9999"})
    assert result.is_error
    assert "T-9999" in result.content[0].text
    assert all(FAKE_KEY not in block.text for block in result.content)


@pytest.mark.anyio
async def test_bad_shape_is_a_short_tool_error(client: Client):
    bad = "x" * 500
    result = await client.call_tool("get_ticket", {"ticket_id": bad})
    assert result.is_error
    assert bad not in result.content[0].text


@pytest.mark.anyio
async def test_limit_out_of_range_is_rejected(client: Client):
    result = await client.call_tool("search_tickets", {"status": "open", "limit": 500})
    assert result.is_error  # the lesson says a tool error; record what you saw in NOTES.md


@pytest.mark.anyio
async def test_progress_only_rises_and_ends_at_total(client: Client):
    updates = []

    async def collect(progress, total, message):
        updates.append((progress, total))

    await client.call_tool("export_tickets", {}, progress_callback=collect)
    await anyio.sleep(0.2)  # the callback may run after call_tool returns
    values = [p for p, _ in updates]
    assert values, "no progress arrived"
    assert values == sorted(set(values))
    assert values[-1] == updates[-1][1]


@pytest.mark.anyio
async def test_missing_resource_is_refused(client: Client):
    # read_resource is NOT confirmed in the lessons; adapt to the real method name.
    with pytest.raises(Exception):
        await client.read_resource("tickets://T-9999/detail")
```

`test_http_auth.py` (layer 3, real HTTP):

```python
import os
import socket
import subprocess
import sys
import time

import httpx
import pytest

URL = "http://127.0.0.1:8000/mcp"
BODY = {"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {"_meta": {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {}}}}
HEADERS = {
    "Accept": "application/json, text/event-stream",
    "MCP-Protocol-Version": "2026-07-28",
    "Mcp-Method": "tools/list",
}
TEST_TOKEN = "test-token-not-real"


def wait_for_port(port: int, seconds: float = 15.0) -> None:
    deadline = time.time() + seconds
    while time.time() < deadline:
        with socket.socket() as s:
            s.settimeout(0.5)
            if s.connect_ex(("127.0.0.1", port)) == 0:
                return
        time.sleep(0.2)
    raise RuntimeError("server did not start")


@pytest.fixture(scope="module")
def http_server():
    env = dict(os.environ, TICKETS_DEMO_TOKEN=TEST_TOKEN)
    proc = subprocess.Popen([sys.executable, "server.py", "--http"], env=env,
                            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        wait_for_port(8000)
        yield
    finally:
        proc.terminate()
        proc.wait(timeout=10)


def post(token=None):
    headers = dict(HEADERS)
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"
    return httpx.post(URL, json=BODY, headers=headers, timeout=10.0)


def test_no_token_is_refused(http_server):
    r = post()
    assert r.status_code == 401
    assert "www-authenticate" in r.headers


def test_wrong_token_is_refused(http_server):
    assert post("not-the-real-token").status_code == 401


def test_good_token_is_not_refused(http_server):
    assert post(TEST_TOKEN).status_code != 401  # 200 or 400, per lesson 5.6
```

Why the tests are built this way:

- **Three layers** (`5.7` section 4, diagram 1). Layer 1 is fast and needs no SDK. Layer 2 proves the MCP contract. Layer 3 is the only place a status code can appear, because the in-memory client has no HTTP.
- **`conftest.py` runs before the test files import `server`.** The server reads the token at import time and stops if it is missing. The fake token is set first.
- **The leak test asserts on a fake key.** It knows exactly which string must never appear (`5.7` section 5, Part 2).
- **`bad not in text`** proves the echo is bounded. A 500-character ID cannot travel into the reply.
- **Progress test:** `sorted(set(values))` fails if a value repeats or falls. The sleep covers the case where the callback runs late (`5.8` mistake 4).
- **Layer 3 uses a subprocess, a port poll and `terminate()` in `finally`.** The server must not be left running. It also keeps the real token out of the test. If you have your own server running on port 8000, stop it first.
- **The good-token test asserts `!= 401`, not `200`.** A hand-written body may give 400 even when authentication passed (`5.6` Part 2). A stricter check would use the SDK client.

### The risk table (milestone 7)

| Risk | Mitigation in this lab | Test? |
|---|---|---|
| Unvalidated tool input | Enum and limits from hints. Regex in `get_ticket`. | Yes (layer 2) |
| Leaky error text | `ToolError` messages written by us. | Yes |
| Leaky logs | Tool name and client ID only. | No: review by `grep` |
| No access control over HTTP | `TokenVerifier` plus `required_scopes`. | Yes (layer 3) |
| Token passthrough | `validate_token_resource=True`. No downstream token is used. | No: a static token cannot show a wrong audience |
| Broad scopes | One narrow scope, `tickets:read`. | No |
| State handle hijacking | No handles exist. | Not applicable |
| No rate limit | Not done. | No. The spec says MUST. Listed as a gap. |
| Local server reachable by DNS rebinding | Bind to `127.0.0.1`. SDK Host/Origin checks stay on. | No |
| Output not sanitized | Output is short, bounded text from a mock. | No. The spec says MUST. Listed as a gap. |
| Confused deputy | Does not apply: not a proxy. | Not applicable |
| Mix-up | Does not apply: no client OAuth flow here. | Not applicable |
| SSRF | Does not apply: no tool fetches a URL. | Not applicable |

Sources for the rows: `5.7` sections 3.7, 3.8 and 6; `5.6` sections 3.6 and 3.7.

### The fix, test first (milestone 7)

If you started from starter B, the weak spot is the `match` with `$` and the unbounded echo. The test that fails first:

```python
@pytest.mark.anyio
async def test_trailing_newline_id_is_rejected(client: Client):
    result = await client.call_tool("get_ticket", {"ticket_id": "T-1001\n"})
    assert result.is_error
    assert "must look like" in result.content[0].text
```

It fails with `match(...)` and passes with `fullmatch(...)`.

If you already wrote the clean version, pick another weak spot, such as a log line that includes a header. Either way the process is the same: failing test, run, fix, run (`5.7` section 4).

### Sequence diagram for `NOTES.md`

```mermaid
sequenceDiagram
    participant K as client.py
    participant S as server (verifier + tools)
    participant A as mock TicketAPI

    K->>S: POST /mcp tools/call export_tickets (no token)
    S-->>K: 401 + WWW-Authenticate (no tool runs)
    K->>S: POST /mcp tools/call export_tickets, Authorization: Bearer
    Note over S: verify_token ok, scope and audience checked
    S->>A: get(T-1001)
    A-->>S: ticket
    S-->>K: SSE: notifications/progress 1/6
    S->>A: get(T-1002) ... and so on
    S-->>K: SSE: notifications/progress 6/6
    S-->>K: SSE: final result
    Note over K,S: stream closes. Next request carries its own token and _meta
```

Sources: `5.1` section 5, Part 4 (reply patterns), `5.6` section 4, `5.8` section 4.

### The no-session-state explanation (milestone 5, item 10)

A good answer says these things, in your words:

- Under 2026-07-28 each request carries its own version, client info and capabilities in `_meta`. The server keeps nothing for the client between requests (`5.8` section 3.7).
- So any copy of the server can answer any request. A load balancer needs no sticky sessions.
- On the legacy path the default keeps the session in one worker's memory. A follow-up that lands on another copy fails with "Session not found" (the exact text is from a summary in `5.8`). The fixes are sticky sessions or `stateless_http=True`, and the second loses the server-to-client channel.
- If a server needs input mid-call, it can return `input_required` with a signed `requestState` and forget the request. The client retries with the answers (`5.8` section 3.8).

---

## 3. Optional: connect Claude Code (milestone 8, step 6)

```text
claude mcp add --transport http tickets http://127.0.0.1:8000/mcp --header "Authorization: Bearer <your token>"
```

This puts your demo token in Claude Code's config. The token is made up, but the habit matters. A safer team form is a project `.mcp.json` with `"headers": {"Authorization": "Bearer ${TICKETS_DEMO_TOKEN}"}` (`5.6` section 6). `claude mcp add` does not check credentials. Use `/mcp` to see the status. A rejected `Authorization` header is reported as a failed connection and Claude Code does not fall back to OAuth (`5.6`, "Connecting from Claude Code").

---

## 4. Common ways this lab goes wrong

| Symptom | Likely cause | Lesson |
|---|---|---|
| Server exits at start with the token error | `TICKETS_DEMO_TOKEN` is not set in that terminal | 5.6 Part 1 |
| Stdio client fails: server cannot start | The token was not passed with `env=` | 5.5 section 3.3 |
| `ValueError` when the server object is built | Only one of `token_verifier=` and `auth=` was passed | 5.6 mistake 1 |
| Unauthenticated test passes with no token | The test used stdio or in-memory, not HTTP | 5.6 mistake 2 |
| No progress updates | Callback given to `Client(...)` instead of `call_tool` | 5.8 mistake 2 |
| Slow tool fails over HTTP after 5 seconds | No timeout on the `httpx2.AsyncClient` | 5.8 mistake 9 |
| Connection breaks after a debug line | A `print()` in a stdio server | 5.3 mistake 1 |
| Layer 3 test fails to start | Port 8000 is in use by your dev server | This lab |
| Import errors | SDK version differs, or `mcp_types` and `mcp.types` | 5.5 mistake 8 |
