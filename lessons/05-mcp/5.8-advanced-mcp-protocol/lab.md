Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 5.8 Guided lab — progress, sampling and two transports, one step at a time

**What you build:** the 5.3 ticket server, extended with a tool that reports progress and a tool that uses sampling. You run both over stdio and over Streamable HTTP, fill in a test matrix from what you actually see, and then run two copies of the server to find out what "no session state" means in practice.

**Time:** about 120 minutes for steps 0 to 12, plus about 120 minutes for steps 13 to 19 (added 2026-11, deepening).

**Quality label:** learning prototype, not production. The sampling part teaches a **deprecated** feature (see `lesson.md`). Do not copy it into new work.

**Cost — read this first.** Every step runs on your machine only. The sampling callback is canned, so no model is called, no API key is needed and nothing is billed. There is no step in this lab that calls a paid API.

**Keep your code.** Topic 5.6 (remote servers) builds on this server, and Lab 5 reuses it.

**What the content team did not see.** No code in this lab was run. These details are not in `resources.md`, so the lab says "record what you see" instead of telling you the answer: the exact text of `NoBackChannelError` and its import path, the "Session not found" text, whether `mode="legacy"` or `mode="auto"` is needed for sampling, where `stateless_http` goes, and the exact shape of a refusal. Keep a file `notes.txt` and paste the real text into it as you go.

---

## Step 0 — Setup

**Do this**

1. Check Python (3.11 or later) and `uv` (from 5.3).

   ```bash
   python3 --version
   uv --version
   ```

2. Make a working folder inside this topic folder and install the SDK.

   ```bash
   cd /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.8-advanced-mcp-protocol
   mkdir -p work && cd work
   uv init adv
   cd adv
   uv venv
   source .venv/bin/activate
   uv add "mcp[cli]"
   rm -f main.py
   touch notes.txt
   ```

3. Check the SDK version.

   ```bash
   uv run python -c "from importlib.metadata import version; print(version('mcp'))"
   ```

4. Fallback for the 5.3 server. This lab needs the ticket server. If your own 5.3 project is working, you may copy `ticket_api.py` and `server.py` into the `adv` folder and add the tools below to it. If you are not sure, use the files in this lab: they are the 5.3 server with nothing new in it. Every step below assumes you are in the `adv` folder.

**Environment variables:** none. The server needs no key, and no step asks you to put any secret in a file.

**You should see:** Python 3.11 or higher, a `uv` version, an install that ends without errors, and an `mcp` version of 2.0.0 or higher (the version checked for the lesson is 2.3.0).

**Why:** the SDK pages say this topic needs Python MCP SDK 2.x. Version 1 code (`ClientSession`) is a different API. If your version is below 2.0.0, imports in this lab will fail.

---

## Step 1 — The 5.3 server as the starting point

**Do this.** Create `ticket_api.py`.

```python
import asyncio


class TicketNotFound(Exception):
    """Raised when a ticket ID is not in the system."""


class TicketAPI:
    """Mock internal ticket system. The data lives in memory. Synthetic data."""

    def __init__(self) -> None:
        self._tickets = {
            "T-1001": {"id": "T-1001", "title": "Login page is slow", "status": "open"},
            "T-1002": {"id": "T-1002", "title": "Export fails on big files", "status": "closed"},
            "T-1003": {"id": "T-1003", "title": "Typo on billing page", "status": "open"},
        }

    async def get(self, ticket_id: str) -> dict:
        await asyncio.sleep(0.1)  # stands in for a network delay
        if ticket_id not in self._tickets:
            raise TicketNotFound(ticket_id)
        return self._tickets[ticket_id]

    async def search(self, status: str, limit: int) -> list[dict]:
        await asyncio.sleep(0.1)
        found = [t for t in self._tickets.values() if t["status"] == status]
        return found[:limit]
```

Create `server.py` with one tool and the two-transport run block from the lesson (Part 3).

```python
import asyncio
import logging
import sys
from typing import Annotated

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from pydantic import Field

from ticket_api import TicketAPI, TicketNotFound

logger = logging.getLogger(__name__)  # logging goes to stderr. Never use print() here.
mcp = MCPServer("tickets")
api = TicketAPI()


@mcp.tool()
async def get_ticket(
    ticket_id: Annotated[str, Field(description="Ticket ID, for example T-1001.")],
) -> str:
    """Get one support ticket by its ID."""
    try:
        ticket = await asyncio.wait_for(api.get(ticket_id), timeout=5)
    except TicketNotFound:
        raise ToolError(f"No ticket with ID {ticket_id!r}. IDs look like T-1001.")
    return f"{ticket['id']}: {ticket['title']} (status: {ticket['status']})"


if __name__ == "__main__":
    if "--http" in sys.argv:
        mcp.run(transport="streamable-http", port=3001)  # http://127.0.0.1:3001/mcp
    else:
        mcp.run()  # stdio is the default
```

Start it by hand, wait a few seconds, press Ctrl+C. Then start it in HTTP mode, wait, press Ctrl+C.

```bash
uv run server.py
uv run server.py --http
```

**You should see:** the first command waits silently (stdio server with no client). The second prints some start-up text from the HTTP server (its exact text was not seen by the content team) and keeps running. Neither shows an `ImportError`.

**Why:** the same `mcp` object serves both transports. Only the last lines choose the transport. Transport options (`port=3001`) go to `run()`, not to `MCPServer(...)` (lesson mistake 8). The HTTP server listens on `127.0.0.1`, port 3001, path `/mcp` (SDK `run` page).

---

## Step 2 — A client that speaks to the server over stdio

**Do this.** Create `client_basic.py`.

```python
import asyncio

from mcp import Client, StdioServerParameters

stdio = StdioServerParameters(command="uv", args=["run", "server.py"])


async def main() -> None:
    async with Client(stdio) as client:  # mode="auto" is the default
        print("negotiated protocol version:", client.protocol_version)
        tools = await client.list_tools()
        print("tools:", [t.name for t in tools.tools])
        result = await client.call_tool("get_ticket", {"ticket_id": "T-1001"})
        print("is_error:", result.is_error, "| content:", result.content)


asyncio.run(main())
```

Run it from the `adv` folder:

```bash
uv run client_basic.py
```

**You should see:** a protocol version line, the tool list `['get_ticket']`, and a call result with `is_error: False` and the text `T-1001: Login page is slow (status: open)`. Write the protocol version in `notes.txt`.

**Why:** `StdioServerParameters` makes the client launch `uv run server.py` as a subprocess, and nothing starts until `async with`. With `mode="auto"` the client sends `server/discover` first and falls back to `initialize` for old servers. `client.protocol_version` shows which era you got. A server run by `uv run server.py` relative to the current folder works only because you are in this folder.

---

## Step 3 — Add a tool that reports progress

**Do this.** In `server.py`, add this import near the others:

```python
from mcp.server.mcpserver import Context
```

and this tool above the `if __name__ == "__main__":` block:

```python
@mcp.tool()
async def export_tickets(ctx: Context) -> str:
    """Export all tickets, reporting progress. Slow on purpose."""
    ids = ["T-1001", "T-1002", "T-1003"]
    lines = []
    for i, ticket_id in enumerate(ids, start=1):
        ticket = await api.get(ticket_id)
        lines.append(f"{ticket['id']}: {ticket['title']}")
        await ctx.report_progress(float(i), float(len(ids)), f"ticket {i}/{len(ids)}")
    return "\n".join(lines)
```

Create `client_progress.py`.

```python
import asyncio

from mcp import Client, StdioServerParameters

stdio = StdioServerParameters(command="uv", args=["run", "server.py"])


async def main() -> None:
    updates: list[tuple[float, float | None, str | None]] = []

    async def collect(progress: float, total: float | None, message: str | None) -> None:
        updates.append((progress, total, message))

    async with Client(stdio) as client:
        result = await client.call_tool("export_tickets", {}, progress_callback=collect)
        print("result:", result.content)
        await asyncio.sleep(0.5)  # the callback may run after call_tool returns
        print("updates:", updates)


asyncio.run(main())
```

```bash
uv run client_progress.py
```

**You should see:** the result with three lines, one per ticket, and three updates close to
`(1.0, 3.0, 'ticket 1/3'), (2.0, 3.0, 'ticket 2/3'), (3.0, 3.0, 'ticket 3/3')`.

**Why:** the `Context` parameter is injected for each request and does not appear in the tool's input schema. Check that now: run `list_tools` and confirm that `export_tickets` has no `ctx` property in its schema (add one print to `client_basic.py` if you want). `report_progress(progress, total, message)` sends a `notifications/progress`. The client passes `progress_callback=` to `call_tool`, per call. The 0.5 second sleep is there because over a real transport the callback may still run after `call_tool` returns (lesson mistake 4). Try removing the sleep, run it five times, and write in `notes.txt` whether you ever see a short list.

---

## Step 4 — A test that fails when progress goes down

**Do this.** Add this check to the end of `main()` in `client_progress.py` (after the `print("updates:", ...)` line).

```python
    values = [u[0] for u in updates]
    assert values == sorted(values) and len(set(values)) == len(values), f"progress not rising: {values}"
    print("PASS progress is strictly increasing")
```

Run it. Then, in `server.py`, temporarily change the report line to `float(len(ids) - i + 1)` and run again. Restore the original line.

**You should see:** `PASS progress is strictly increasing` first. With the changed line, an `AssertionError` that prints `[3.0, 2.0, 1.0]`.

**Why:** the spec says `progress` MUST increase with every notification, even if `total` is unknown. A progress bar that counts down is a bug that no exception catches, so you need a test (lesson mistake 1).

---

## Step 5 — Break it: `progress_callback` on the constructor (mistake 2)

**Do this.** In a copy of `client_progress.py` named `bad_client.py`, move the callback: change `Client(stdio)` to `Client(stdio, progress_callback=collect)` and call `call_tool("export_tickets", {})` with no callback. Run it.

**You should see:** either an error about an unexpected argument, or the call works but `updates` stays empty. The team's code check (2026-11-27, `mcp` 2.3.0, see `code-check.md`) saw `TypeError: Client.__init__() got an unexpected keyword argument 'progress_callback'`. Write your real outcome in `notes.txt`.

**Why:** the callback is per call, not per client. Delete `bad_client.py` afterwards.

---

## Step 6 — Break it: `ctx` inside a helper (mistake 3)

**Do this.** In `server.py`, add above `export_tickets`:

```python
async def report(i: int, total: int) -> None:
    await ctx.report_progress(float(i), float(total), f"ticket {i}/{total}")
```

and in `export_tickets` replace the `await ctx.report_progress(...)` line with `await report(i, len(ids))`. Run `uv run client_progress.py`.

**You should see:** the call comes back marked as an error with a short generic message (the SDK hides ordinary exceptions from the client). In the terminal where the server's stderr goes, a traceback ending in `NameError: name 'ctx' is not defined`. If you do not see the traceback, run the server by hand in `--http` mode and call it from the HTTP client in step 8, and look at that terminal.

**Fix it.** Pass `ctx` as an argument: `async def report(ctx: Context, i: int, total: int)` and `await report(ctx, i, len(ids))`. Run again and confirm the three updates return.

**Why:** the SDK injects `ctx` only into the registered tool function. A plain helper must receive it as an argument.

---

## Step 7 — Add a sampling tool and a canned client callback

**Do this.** In `server.py`, add the import and tool (deprecated feature, learning prototype):

```python
from mcp.types import SamplingMessage, TextContent
```

```python
@mcp.tool()
async def summarize_ticket(ticket_id: str, ctx: Context) -> str:
    """Summarize one ticket by asking the client's model (sampling)."""
    ticket = await api.get(ticket_id)
    prompt = f"Summarize in one sentence: {ticket['title']} ({ticket['status']})"
    result = await ctx.session.create_message(  # deprecated API
        messages=[SamplingMessage(role="user", content=TextContent(text=prompt))],
        max_tokens=200,
    )
    assert isinstance(result.content, TextContent)
    return result.content.text
```

Create `client_sampling.py`.

```python
import asyncio

from mcp import Client, StdioServerParameters
from mcp.client import ClientRequestContext
from mcp.types import CreateMessageRequestParams, CreateMessageResult, TextContent

stdio = StdioServerParameters(command="uv", args=["run", "server.py"])


async def on_sample(context: ClientRequestContext, params: CreateMessageRequestParams) -> CreateMessageResult:
    print("server asks:", params)
    return CreateMessageResult(
        role="assistant",
        content=TextContent(text="[canned summary]"),
        model="stub-model",
        stop_reason="endTurn",
    )


async def main() -> None:
    async with Client(stdio, mode="legacy", sampling_callback=on_sample) as client:
        result = await client.call_tool("summarize_ticket", {"ticket_id": "T-1001"})
        print("is_error:", result.is_error, "| content:", result.content)


asyncio.run(main())
```

```bash
uv run client_sampling.py
```

**You should see:** a `server asks:` line that shows the request (read its `messages` and the max tokens value), then a result whose text is `[canned summary]`. If instead you get a deprecation warning, that is expected (the SDK says `create_message` emits one). If the call fails, copy the real error text, and look in the server's stderr, into `notes.txt`.

**Why:** registering `sampling_callback` makes the client declare the `sampling` capability. The server asked the client's model for a completion, so the server holds no API key. `mode="legacy"` is used because the SDK page says to use it when you pass a `sampling_callback`. The server needed a way back to the client for this call, which is the "back channel".

---

## Step 8 — Fill in the test matrix (stdio and HTTP, auto and legacy)

**Do this.** Start the HTTP server in a second terminal (same folder, venv active):

```bash
uv run server.py --http
```

Then create `matrix.py` in the first terminal.

```python
import asyncio

from mcp import Client, StdioServerParameters
from mcp.client import ClientRequestContext
from mcp.types import CreateMessageRequestParams, CreateMessageResult, TextContent

STDIO = StdioServerParameters(command="uv", args=["run", "server.py"])
HTTP = "http://127.0.0.1:3001/mcp"


async def on_sample(context: ClientRequestContext, params: CreateMessageRequestParams) -> CreateMessageResult:
    return CreateMessageResult(role="assistant", content=TextContent(text="[canned summary]"),
                               model="stub-model", stop_reason="endTurn")


async def cell(target, name: str, mode: str) -> None:
    updates: list[tuple[float, float | None, str | None]] = []

    async def collect(progress: float, total: float | None, message: str | None) -> None:
        updates.append((progress, total, message))

    label = f"[{name} / {mode}]"
    try:
        async with Client(target, mode=mode, sampling_callback=on_sample) as client:
            print(label, "protocol_version:", client.protocol_version)
            await client.call_tool("export_tickets", {}, progress_callback=collect)
            await asyncio.sleep(0.5)
            print(label, "progress updates:", len(updates))
            try:
                r = await client.call_tool("summarize_ticket", {"ticket_id": "T-1001"})
                print(label, "sampling is_error:", r.is_error, "|", [getattr(b, "text", b) for b in r.content])
            except Exception as exc:
                print(label, "sampling RAISED:", type(exc).__name__, exc)
    except Exception as exc:
        print(label, "FAILED:", type(exc).__name__, exc)


async def main() -> None:
    for target, name in ((STDIO, "stdio"), (HTTP, "http")):
        for mode in ("auto", "legacy"):
            await cell(target, name, mode)


asyncio.run(main())
```

```bash
uv run matrix.py
```

Fill in this table in `notes.txt` from the real output. Do not predict. Read the real error text. Where a sampling call returns only a generic "Error executing tool" message, read the traceback in the server's terminal (the HTTP server's terminal, and for stdio the stderr that appears in your own terminal).

| Transport | mode | protocol_version | Progress arrived? | Sampling worked? | Error text |
|---|---|---|---|---|---|
| stdio | auto | | | | |
| stdio | legacy | | | | |
| HTTP | auto | | | | |
| HTTP | legacy | | | | |

**You should see:** four blocks of output. Progress should arrive in all four (3 updates). Sampling should fail in the two `auto` cells, which negotiate protocol `2026-07-28` and so have no back channel, and work in the two `legacy` cells (protocol `2025-11-25`). The team's code check on 2026-11-27 (`mcp` 2.3.0) saw exactly this. The failing cells raised `MCPError` on the client, not `NoBackChannelError`. The message text was: "Cannot send 'sampling/createMessage': this transport context has no back-channel for server-initiated requests." `NoBackChannelError` is the server-side class, and you see its traceback in the server's terminal (lesson mistake 12). Your table is still the evidence: your SDK version may differ. Write one sentence under it saying which cells surprised you.

**Why:** the same tool code runs on every transport, because protocol semantics do not depend on the transport. What changes is the era (handshake or modern) that the client and server negotiate. Progress is sent on the request's own stream and survives in the modern era. A server request such as sampling needs a channel back to the client, and the modern era removed it.

Keep the HTTP server running for step 10.

---

## Step 9 — Put a human in the loop

**Do this.** Copy `client_sampling.py` to `client_human.py`. Replace `on_sample` with this version and add the import `from mcp.types import ErrorData`. (The import path of `ErrorData` is not in `resources.md`. If this import fails, search the SDK docs page on client callbacks for the right one.)

```python
async def on_sample(context: ClientRequestContext, params: CreateMessageRequestParams):
    print("The server wants to ask your model:")
    print(params)
    answer = input("Allow? [y/N] ").strip().lower()
    if answer != "y":
        return ErrorData(code=-1, message="Sampling request denied by the user")
    return CreateMessageResult(
        role="assistant",
        content=TextContent(text="[canned summary]"),
        model="stub-model",
        stop_reason="endTurn",
    )
```

Run it twice (stdio, `mode="legacy"`). Answer `y` once and `n` once.

**You should see:** with `y` the same result as step 7. With `n` the tool call does not return the canned text. The team's code check saw the denial reach the caller as an uncaught `MCPError: Sampling request denied by the user` (the script exits with an error). Record in `notes.txt` what your client printed (an error result, an exception, or something else). The error code `-1` is our own choice, not a code from the spec pages the content team read.

**Why:** the spec says there SHOULD always be a human able to deny a sampling request, and the client keeps control of the model. The callback is where that control lives. Compare this with the server calling a model provider directly: there nobody approves the call.

---

## Step 10 — See "no session state" with two copies of the server

This test is team advice. The docs state the behaviour, and you check it here.

**Do this.** First make the port configurable. In `server.py`, replace the run block with:

```python
if __name__ == "__main__":
    if "--http" in sys.argv:
        port = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3001
        mcp.run(transport="streamable-http", port=port)
    else:
        mcp.run()
```

Stop the old HTTP server. Start two copies, in two terminals:

```bash
uv run server.py --http --port 3001
uv run server.py --http --port 3002
```

Create `two_copies.py`. It sends raw HTTP requests with the Python standard library, so you can see the headers.

```python
"""Send raw requests to two copies of the server. Learning prototype."""
import json
import urllib.error
import urllib.request

A = "http://127.0.0.1:3001/mcp"
B = "http://127.0.0.1:3002/mcp"
BASE = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream"}


def post(url: str, body: dict, extra: dict | None = None):
    req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                 headers={**BASE, **(extra or {})}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            headers = {k.lower(): v for k, v in resp.headers.items()}
            return resp.status, headers, resp.read().decode()[:200]
    except urllib.error.HTTPError as exc:
        headers = {k.lower(): v for k, v in exc.headers.items()}
        return exc.code, headers, exc.read().decode()[:200]


print("=== Legacy (handshake) path ===")
init = {"jsonrpc": "2.0", "id": 1, "method": "initialize",
        "params": {"protocolVersion": "2025-06-18", "capabilities": {},
                   "clientInfo": {"name": "probe", "version": "0"}}}
status, headers, body = post(A, init)
print("initialize on A:", status, "| session id:", headers.get("mcp-session-id"))
session = headers.get("mcp-session-id")
if session:
    sid = {"Mcp-Session-Id": session}
    print("initialized notification on A:", post(A, {"jsonrpc": "2.0", "method": "notifications/initialized"}, sid)[0])
    print("tools/list on A (same copy):", post(A, {"jsonrpc": "2.0", "id": 2, "method": "tools/list"}, sid)[::2])
    print("tools/list on B (other copy):", post(B, {"jsonrpc": "2.0", "id": 3, "method": "tools/list"}, sid)[::2])
else:
    print("No session id was returned. Record this in notes.txt.")

print("=== Modern path (2026-07-28): no handshake, no session ===")
meta = {"io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientInfo": {"name": "probe", "version": "0"},
        "io.modelcontextprotocol/clientCapabilities": {}}
for n, url in enumerate([A, B, A, B], start=10):
    body = {"jsonrpc": "2.0", "id": n, "method": "tools/list", "params": {"_meta": meta}}
    status, headers, text = post(url, body, {"MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/list"})
    print(url, status, "| session id:", headers.get("mcp-session-id"), "|", text[:80])
```

```bash
uv run two_copies.py
```

**You should see (confirmed by the team's code check on 2026-11-27 with `mcp` 2.3.0, so it should match yours):**

- Legacy path: `initialize` on A returns a session id. `tools/list` on A with that id works. `tools/list` on B with the same id fails with status `404` and text like "Session not found", because B never saw that session.
- Modern path: all four requests return `200`, A and B alike, with no session id.

If the modern requests get a `400`, read the body. The exact placement of the `_meta` keys on the wire was not in the brief; the three key names are from the spec. Adjust until you get answers, and write the version that worked into `notes.txt`. If the legacy path returns no session id at all, write that down: it is a real finding.

**Why:** in the handshake era the session sits in one worker's memory, so a load balancer must send each client to the same copy (sticky sessions) or follow-ups fail. In the modern era each request carries its own version, client info and capabilities, so any copy can answer and nothing is stored. That is what "the server holds no session state" means.

---

## Step 11 — Try `stateless_http=True` (legacy path)

**Do this.** Stop both servers. Add a `--stateless` flag to the run block:

```python
        mcp.run(transport="streamable-http", port=port, stateless_http="--stateless" in sys.argv)
```

If `run()` rejects `stateless_http`, record the error text. The run page says options go to `run()`, but one official story uses `streamable_http_app(stateless_http=True)`, and the brief did not confirm which is right. Read the run page and decide. Start the server with `--http --stateless`, then run `uv run matrix.py` again, but only the HTTP legacy cell (comment out the others).

**You should see:** progress still works. Sampling now fails, with `NoBackChannelError` or similar, because stateless mode has no server-to-client channel. Run `two_copies.py` legacy part: write down whether a session id is returned and whether B accepts it.

**Why:** `stateless_http=True` creates a new transport per request, so no stickiness is needed. The cost is the back channel (sampling, elicitation, roots listing) and resumability. It is the legacy-path way to get what the modern era gives by design.

---

## Step 12 — The replacement for sampling: compare three points

**Do this.** No code. In `notes.txt`, complete this table in your own words. The spec now advises calling a model provider directly (as in 2.2).

| | Sampling | Server calls a provider API directly |
|---|---|---|
| Who holds the API key? | | |
| Who pays? | | |
| Who approves each call? | | |
| What breaks on a stateless or modern-era connection? | | |

Then write three lines: which tool in this server you would keep using progress for, whether you would ship `summarize_ticket` as written, and why.

**Why:** you will build the direct-call version in the exercise.

---

## Steps 13 to 19 — the deepening material (added 2026-11, deepening)

These steps cover `lesson.md` sections 3.9 to 3.19. **Cost: none.** Everything is local and canned, and no API key is needed. Steps 14 and 15 use only the Python standard library and print the same output on every run. Steps 13 and 16 to 18 use SDK names that `resources.md` took from page summaries, not from code seen verbatim. Where that is so, the step says "record what you see". If an import or a name fails, read the SDK page named in `lesson.md` and fix it. Do not guess. Keep adding to `notes.txt`.

Port note: servers in these steps use port 3001. Stop any server still running from step 10 or 11 first.

---

## Step 13 — One MRTR round with elicitation (3.9, 3.10)

**Do this.** Create `mrtr_server.py`. This is the lesson's Part 6 server (the official MRTR story with its wrapper removed) plus the run switch.

```python
import sys

from mcp.server.mcpserver import Context, MCPServer
from mcp.types import ElicitRequest, ElicitRequestedSchema, ElicitRequestFormParams, ElicitResult, InputRequiredResult

CONFIRM_SCHEMA: ElicitRequestedSchema = {
    "type": "object",
    "properties": {"confirm": {"type": "boolean", "description": "Proceed with the deployment?"}},
    "required": ["confirm"],
}

mcp = MCPServer("mrtr-example")


@mcp.tool(description="Deploy to an environment, asking the user to confirm first.")
async def deploy(env: str, ctx: Context) -> str | InputRequiredResult:
    responses = ctx.input_responses
    if responses is None or "confirm" not in responses:
        ask = ElicitRequest(
            params=ElicitRequestFormParams(message=f"Deploy to {env}?", requested_schema=CONFIRM_SCHEMA)
        )
        return InputRequiredResult(input_requests={"confirm": ask}, request_state="awaiting-confirm")
    assert ctx.request_state == "awaiting-confirm", ctx.request_state
    answer = responses["confirm"]
    if isinstance(answer, ElicitResult) and answer.action == "accept" and (answer.content or {}).get("confirm"):
        return f"deployed to {env}"
    return f"deployment to {env} cancelled"


if __name__ == "__main__":
    if "--http" in sys.argv:
        mcp.run(transport="streamable-http", port=3001)
    else:
        mcp.run()
```

Create `client_mrtr.py`. Its callback is canned, so no human and no model is involved. The callback parameter types are an assumption (the brief saw no verbatim client), so read any error the interpreter gives.

```python
import asyncio
import sys

from mcp import Client, StdioServerParameters
from mcp.types import ElicitResult

STDIO = StdioServerParameters(command="uv", args=["run", "mrtr_server.py"])
ANSWER = sys.argv[1] if len(sys.argv) > 1 else "accept"  # accept | no | decline | cancel


async def on_elicit(context, params) -> ElicitResult:
    print("server asks:", getattr(params, "message", params))
    if ANSWER == "accept":
        return ElicitResult(action="accept", content={"confirm": True})
    if ANSWER == "no":  # the user submitted the form but ticked "no"
        return ElicitResult(action="accept", content={"confirm": False})
    return ElicitResult(action=ANSWER)  # "decline" or "cancel"


async def main() -> None:
    async with Client(STDIO, elicitation_callback=on_elicit) as client:
        print("protocol:", client.protocol_version)
        result = await client.call_tool("deploy", {"env": "staging"})
        print("is_error:", result.is_error, "|", [getattr(b, "text", b) for b in result.content])


asyncio.run(main())
```

```bash
uv run client_mrtr.py accept
uv run client_mrtr.py no
uv run client_mrtr.py decline
uv run client_mrtr.py cancel
```

**You should see (expected from the lesson, not run by the content team):** for `accept`, the lines `protocol: 2026-07-28`, `server asks: Deploy to staging?` and `is_error: False | ['deployed to staging']`. For `no`, `decline` and `cancel`, the same first two lines and `['deployment to staging cancelled']`. You wrote one `call_tool` call, but two requests crossed the wire.

**Why:** the first request has no `inputResponses`, so the tool returns an `InputRequiredResult` with the key `"confirm"` and a `requestState`. With `elicitation_callback` registered, `Client` runs the retry loop itself (default cap 10 rounds). It answers, then retries the same call with a new JSON-RPC `id`, the `inputResponses` and the echoed state. The last two lines of the tool treat everything except "accept with `true`" as "cancelled", so `decline` and `cancel` are normal outcomes (lesson mistake 15).

**Now record, do not predict:**

1. Change `Client(STDIO, ...)` to `Client(STDIO, mode="legacy", elicitation_callback=on_elicit)` and run `accept`. Write down the protocol version and the result.
2. Remove `elicitation_callback` from `Client(...)` and run again. Write down the exact error. (The SDK docs say "Elicitation not supported." for a missing callback. Your text may differ.)
3. Optional, to watch both legs: with no callback, call `client.session.call_tool("deploy", {"env": "staging"}, allow_input_required=True)` and `print(type(result).__name__, result)`. The lesson says this form hands you the `InputRequiredResult` and you keep `request_state` yourself. Whether a client with no `elicitation` capability even gets that far is not documented in the brief, so write down what happens.

---

## Step 14 — Seal `requestState` and break it on purpose (3.10, mistakes 10, 13, 14)

The SDK seals `requestState` for you with a per-process key. This step builds a tiny version by hand, with the standard library only, so you can see why the rules exist. It is not the SDK's algorithm, which the brief did not describe. Learning prototype.

**Do this.** Create `seal.py`.

```python
"""Sealed request state with HMAC. Learning prototype, standard library only."""
import base64
import hashlib
import hmac
import json


def request_id(method: str, args: dict) -> str:
    """Identifier of the originating request: method plus a digest of the salient params."""
    digest = hashlib.sha256(json.dumps(args, sort_keys=True).encode()).hexdigest()[:16]
    return f"{method}:{digest}"


def seal(key: bytes, payload: dict) -> str:
    body = base64.urlsafe_b64encode(json.dumps(payload, sort_keys=True).encode()).decode()
    sig = hmac.new(key, body.encode(), hashlib.sha256).hexdigest()
    return f"{body}.{sig}"


def unseal(key: bytes, token: str, *, principal: str, req: str, now: float) -> dict:
    if "." not in token:
        raise ValueError("malformed state")
    body, sig = token.rsplit(".", 1)
    expected = hmac.new(key, body.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        raise ValueError("bad signature")
    payload = json.loads(base64.urlsafe_b64decode(body.encode()))
    if payload["exp"] < now:
        raise ValueError("expired")
    if payload["principal"] != principal:
        raise ValueError("wrong principal")
    if payload["req"] != req:
        raise ValueError("wrong request")
    return payload


def redeem(payload: dict, used: set[str]) -> None:
    """One-time use is NOT given by sealing. The server must enforce it (here: a set)."""
    if payload["jti"] in used:
        raise ValueError("already used")
    used.add(payload["jti"])


if __name__ == "__main__":
    KEY_A = bytes.fromhex("11" * 32)  # a demo key, not a secret
    KEY_B = bytes.fromhex("22" * 32)  # what replica B would have if you forgot to share the key
    NOW = 1000.0
    args = {"env": "prod"}
    req = request_id("tools/call deploy", args)
    token = seal(KEY_A, {"principal": "alice", "exp": NOW + 600, "req": req,
                         "step": "awaiting-confirm", "jti": "r-1"})

    def attempt(label, **kw):
        params = {"key": KEY_A, "token": token, "principal": "alice", "req": req, "now": NOW + 5}
        params.update(kw)
        try:
            payload = unseal(**params)
            print(f"{label}: OK step={payload['step']}")
            return payload
        except ValueError as exc:
            print(f"{label}: REJECTED ({exc})")

    body, sig = token.rsplit(".", 1)
    data = json.loads(base64.urlsafe_b64decode(body))
    data["principal"] = "admin"
    forged = base64.urlsafe_b64encode(json.dumps(data, sort_keys=True).encode()).decode() + "." + sig

    payload = attempt("valid retry")
    attempt("tampered principal", token=forged)
    attempt("other replica, different key", key=KEY_B)
    attempt("retry after expiry", now=NOW + 601)
    attempt("different principal", principal="bob")
    attempt("different arguments", req=request_id("tools/call deploy", {"env": "staging"}))
    used: set[str] = set()
    for label in ("first redemption", "second redemption"):
        try:
            redeem(payload, used)
            print(f"{label}: OK")
        except ValueError as exc:
            print(f"{label}: REJECTED ({exc})")
```

```bash
uv run seal.py
```

**You should see (derived from the code, not run by the content team):**

```
valid retry: OK step=awaiting-confirm
tampered principal: REJECTED (bad signature)
other replica, different key: REJECTED (bad signature)
retry after expiry: REJECTED (expired)
different principal: REJECTED (wrong principal)
different arguments: REJECTED (wrong request)
first redemption: OK
second redemption: REJECTED (already used)
```

**Why:** each line is one rule from 3.10. State the client can edit must be integrity-protected, so the tampered copy fails. Replica B with another key rejects state that A sealed: that is the SDK's `-32602 "Invalid or expired requestState"` with several workers and no shared `RequestStateSecurity` key. The expiry and principal limit replay. The "different arguments" line shows why the originating request identifier goes inside. The last two lines show that sealing does **not** give single use: the spec says one-time redemption MUST be enforced server-side, and your `used` set only works while there is one process. Write in `notes.txt` where `used` would have to live with three replicas.

**Experiment:** change `KEY_B` to equal `KEY_A` and run again. Which line changes? (Only "other replica, different key" now reads `OK`: sharing the key is the fix.)

---

## Step 15 — A state handle with the checks SEP-2567 suggests (3.16, mistake 17)

**Do this.** Create `handles.py`. It simulates the storage behind `create_basket` and `add_item`, with an injectable clock so the output is predictable. Learning prototype, standard library only.

```python
"""State handles with (handle, principal) checks and expiry. Learning prototype."""
import secrets


class HandleError(Exception):
    pass


class BasketStore:
    def __init__(self, ttl_s: float, clock) -> None:
        self._items: dict[str, dict] = {}
        self._ttl = ttl_s
        self._clock = clock

    def create(self, principal: str) -> str:
        handle = "bsk_" + secrets.token_urlsafe(16)  # 16 random bytes = 128 bits
        self._items[handle] = {"principal": principal, "expires": self._clock() + self._ttl, "items": []}
        return handle

    def _get(self, handle: str, principal: str) -> dict:
        basket = self._items.get(handle)
        if basket is None or basket["principal"] != principal:
            raise HandleError("unknown handle")  # same message: do not reveal that it exists
        if basket["expires"] <= self._clock():
            raise HandleError("handle expired, call create_basket again")
        return basket

    def add_item(self, handle: str, principal: str, item: str) -> int:
        basket = self._get(handle, principal)
        basket["items"].append(item)
        return len(basket["items"])


if __name__ == "__main__":
    now = [0.0]
    store_a = BasketStore(ttl_s=600, clock=lambda: now[0])
    store_b = BasketStore(ttl_s=600, clock=lambda: now[0])  # "another replica" with its own memory

    handle = store_a.create("alice")
    print("random part length:", len(handle) - len("bsk_"), "characters")

    def attempt(label, fn):
        try:
            print(f"{label}: OK ({fn()})")
        except HandleError as exc:
            print(f"{label}: REJECTED ({exc})")

    attempt("alice adds item", lambda: store_a.add_item(handle, "alice", "pen"))
    attempt("alice adds item again", lambda: store_a.add_item(handle, "alice", "ink"))
    attempt("bob uses alice's handle", lambda: store_a.add_item(handle, "bob", "x"))
    attempt("alice on replica B", lambda: store_b.add_item(handle, "alice", "x"))
    now[0] = 601.0
    attempt("alice after 601 s", lambda: store_a.add_item(handle, "alice", "x"))
```

```bash
uv run handles.py
```

**You should see (derived from the code, not run by the content team):**

```
random part length: 22 characters
alice adds item: OK (1)
alice adds item again: OK (2)
bob uses alice's handle: REJECTED (unknown handle)
alice on replica B: REJECTED (unknown handle)
alice after 601 s: REJECTED (handle expired, call create_basket again)
```

**Why:** the handle is an ordinary tool argument, not a protocol object. Sixteen random bytes make it about 22 URL-safe characters, which meets the "at least 128 bits for an unauthenticated server" guidance. `(handle, principal)` is checked on every call, and an unknown handle and a handle that belongs to someone else give the same message. An expired handle returns a clear "expired" error that tells the model what to do. The "replica B" line is the lesson of this step: a handle held only in one process's dictionary is session state in disguise. Statelessness needs the baskets in shared storage. Write in `notes.txt` what you would use for shared storage. Also write what is wrong with a `connect_basket` tool that makes an `add_item` tool appear in `tools/list` (it is no longer allowed).

---

## Step 16 — Cancel a slow tool over both transports (3.13, mistake 19)

**Do this.** Create `extras_server.py`. It also holds the tools for step 17.

```python
import logging
import sys
import time

import anyio
from mcp.server import MCPServer
from mcp.server.mcpserver import Context

logger = logging.getLogger("extras")  # warnings reach stderr even with no logging setup
mcp = MCPServer("extras")


@mcp.tool()
async def slow_hold(title: str, ctx: Context) -> str:
    """Place a hold, work for 5 seconds, release the hold. Cleanup is in finally."""
    logger.warning("hold placed for %s", title)
    try:
        for step in range(1, 11):
            await anyio.sleep(0.5)
            await ctx.report_progress(float(step), 10.0, f"step {step}/10")
        return f"done {title}"
    finally:
        with anyio.move_on_after(5, shield=True):
            await anyio.sleep(0)  # stands in for: await release_hold(title)
        logger.warning("hold released for %s", title)


@mcp.tool()
def slow_sync(title: str, check: bool = True) -> str:
    """Same job as a plain def tool. With check=True it polls for cancellation."""
    logger.warning("sync hold placed for %s (check=%s)", title, check)
    try:
        for _ in range(10):
            if check:
                anyio.from_thread.check_cancelled()
            time.sleep(0.5)
        return f"done {title}"
    finally:
        logger.warning("sync hold released for %s", title)


@mcp.tool()
async def touch_ticket(ticket_id: str, ctx: Context) -> str:
    """Tell subscribers that a ticket changed (used in step 17)."""
    await ctx.notify_resource_updated(f"tickets://{ticket_id}")
    return f"touched {ticket_id}"


if __name__ == "__main__":
    if "--http" in sys.argv:
        port = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 3001
        mcp.run(transport="streamable-http", port=port)
    else:
        mcp.run()
```

Create `client_cancel.py`.

```python
import asyncio
import json
import sys

from mcp import Client, StdioServerParameters

TARGETS = {
    "stdio": StdioServerParameters(command="uv", args=["run", "extras_server.py"]),
    "http": "http://127.0.0.1:3001/mcp",
}


async def main(name: str, tool: str, args: dict) -> None:
    async with Client(TARGETS[name]) as client:
        try:
            await asyncio.wait_for(client.call_tool(tool, args), timeout=2)
        except TimeoutError:
            print("client gave up after 2 seconds")
        await asyncio.sleep(4)  # leave time for the server's finally block to log
        print("client finished waiting")


asyncio.run(main(sys.argv[1], sys.argv[2], json.loads(sys.argv[3])))
```

Run each of these (for the `http` ones, start `uv run extras_server.py --http` in a second terminal first and watch its terminal; for `stdio` the server's stderr shows in your own terminal):

```bash
uv run client_cancel.py stdio slow_hold '{"title": "T-1001"}'
uv run client_cancel.py http slow_hold '{"title": "T-1001"}'
uv run client_cancel.py stdio slow_sync '{"title": "T-1001", "check": true}'
uv run client_cancel.py stdio slow_sync '{"title": "T-1001", "check": false}'
```

**You should see (what the docs say should happen, not run by the content team):** every run prints `client gave up after 2 seconds`. For `slow_hold`, `hold placed` is followed by `hold released` shortly after the client gave up, about 2 seconds after the placement, not 5. For `slow_sync` with `check` true, the release also comes about 2 seconds after the placement. For `slow_sync` with `check` false, the release comes about 5 seconds after the placement: the plain function ran to the end and its result was discarded.

**Why:** closing the SSE stream over HTTP is the cancellation, and the server must treat a disconnect as one. Over stdio the client must send `notifications/cancelled`. `finally` (not `except`) lets cancellation keep propagating while still running your cleanup, and `move_on_after(5, shield=True)` stops the cancellation from killing the cleanup itself. A plain `def` tool only notices cancellation where it calls `check_cancelled()`. **Record in `notes.txt`:** the real timings for all four runs, and whether stdio and HTTP differed. The brief did not find the exception type that a cancelled handler sees, so do not write one down unless you saw it.

---

## Step 17 — Subscribe, and watch replicas disagree (3.15, mistake 18)

**Do this.** Create `client_listen.py`. It uses `extras_server.py` from step 16. The `listen` names come from an SDK page summary: fix any that the interpreter rejects after reading the page.

```python
import asyncio

from mcp import Client, StdioServerParameters
from mcp.client.subscriptions import ResourceUpdated

STDIO = StdioServerParameters(command="uv", args=["run", "extras_server.py"])
URI = "tickets://T-1001"


async def main() -> None:
    async with Client(STDIO) as client:
        print("protocol:", client.protocol_version)
        async with client.listen(resource_subscriptions=[URI]) as sub:
            print("honored:", sub.honored, "| subscription id:", sub.subscription_id)
            await client.call_tool("touch_ticket", {"ticket_id": "T-1001"})
            event = await asyncio.wait_for(anext(sub), timeout=5)
            print("event:", event, "| is ResourceUpdated:", isinstance(event, ResourceUpdated))


asyncio.run(main())
```

```bash
uv run client_listen.py
```

**You should see (expected from the lesson, not run):** `protocol: 2026-07-28`, a `honored:` line that includes your URI, and an `event:` line showing `ResourceUpdated` with `uri='tickets://T-1001'`, and `is ResourceUpdated: True`. The event carries only the URI: it is a cue, and the client would now call `read_resource(uri)` to refetch. (There is no resource at this URI in the lab, so you do not refetch.)

**Now the replica drill.** Start two HTTP copies in two terminals (`uv run extras_server.py --http --port 3001` and `--port 3002`). Create `client_listen_two.py`.

```python
import asyncio

from mcp import Client

URI = "tickets://T-1001"


async def main() -> None:
    async with Client("http://127.0.0.1:3001/mcp") as listener, Client("http://127.0.0.1:3002/mcp") as caller:
        async with listener.listen(resource_subscriptions=[URI]) as sub:
            await caller.call_tool("touch_ticket", {"ticket_id": "T-1001"})  # publishes on copy B
            try:
                event = await asyncio.wait_for(anext(sub), timeout=5)
                print("event arrived:", event)
            except TimeoutError:
                print("no event within 5 seconds, and no error from either server")


asyncio.run(main())
```

```bash
uv run client_listen_two.py
```

**You should see (expected from the docs):** `no event within 5 seconds, and no error from either server`. Now change the `caller` URL to port 3001 and run again: the event arrives.

**Why:** the default `InMemorySubscriptionBus` lives inside one process. A publish on copy B never reaches a stream held by copy A, and nothing reports it. The docs' fix is a `SubscriptionBus` over real pub/sub (two methods, `publish` and `subscribe`) passed as `MCPServer(..., subscriptions=bus)`. You do not build one here. Write in `notes.txt` how you would notice this bug in production, given that no error is raised.

---

## Step 18 — Caching hints, and seeing a cache hit (3.18, mistake 21)

**Do this.** Create `cache_server.py`. `CacheHint` and `CacheConfig` come from the SDK caching page's API list (`CacheHint` from `mcp.server`, `CacheConfig` from `mcp.client`). If an import fails, check the page.

```python
import sys

from mcp.server import CacheHint, MCPServer

reads = {"n": 0}  # a counter in one process: fine for a demo, session-like state in real life
mcp = MCPServer("cache-demo", cache_hints={"resources/read": CacheHint(ttl_ms=5_000)})


@mcp.resource("demo://counter")
def counter() -> str:
    reads["n"] += 1
    return f"reads so far: {reads['n']}"


if __name__ == "__main__":
    if "--http" in sys.argv:
        mcp.run(transport="streamable-http", port=3001)
    else:
        mcp.run()
```

Create `client_cache.py`.

```python
import asyncio

from mcp import Client, StdioServerParameters
from mcp.client import CacheConfig

STDIO = StdioServerParameters(command="uv", args=["run", "cache_server.py"])


async def read(client, **kwargs) -> str:
    result = await client.read_resource("demo://counter", **kwargs)
    return result.contents[0].text


async def main() -> None:
    async with Client(STDIO, cache=CacheConfig(default_ttl_ms=5_000)) as client:
        print("1 first read     :", await read(client))
        print("2 within the TTL :", await read(client))
        print("3 cache_mode=refresh:", await read(client, cache_mode="refresh"))
    async with Client(STDIO, cache=None) as client:
        print("4 cache off, read A:", await read(client))
        print("5 cache off, read B:", await read(client))


asyncio.run(main())
```

```bash
uv run client_cache.py
```

**You should see (expected from the lesson, not run):**

```
1 first read     : reads so far: 1
2 within the TTL : reads so far: 1
3 cache_mode=refresh: reads so far: 2
4 cache off, read A: reads so far: 1
5 cache off, read B: reads so far: 2
```

Line 2 shows the same number because the client answered from its cache and never asked the server. Lines 4 and 5 start from 1 because the second `Client` starts a new server process with a new counter. If your lines 1 and 2 differ, record what you saw, and check that you used the `cache=` form shown on the SDK page. Then wait six seconds between two reads of line 2's kind and record whether the counter rises.

**Why:** `ttlMs` is a hint that a result stays fresh, and `cacheScope` says who may share it (`"public"` or `"private"`). The Python defaults are `ttlMs: 0` and `"private"`, so a server that sets nothing gets no caching. `cacheScope` is not access control: a server must not rely on it. Never cache the result of an MRTR retry. Write in `notes.txt` which of your lab tools could have `"public"`, and why `tickets` data probably could not.

---

## Step 19 — Paper drill: tasks, extensions, logging, tracing (3.11, 3.12, 3.14, 3.17, 3.19)

No code runs here. The Python SDK has no tasks extension yet, and the brief did not read the exact tasks method shapes. Write your answers in `notes.txt`, then compare with the key.

1. A 20-minute export is requested with `tools/call`. The client declared the tasks extension. Write the **fields** of the creation result the server may return instead of the final result. Do not invent fields.
2. Which three statuses are terminal? What does `completed` hold? Which method does the client call to poll, and which to send input?
3. Write the `_meta` key where a client declares `io.modelcontextprotocol/tasks`, and say what the server must do if the client did not declare it and it cannot serve without one.
4. Name the `_meta` key that turns on `notifications/message` for one request, and say why you should not build new work on it.
5. You want a trace from the client through your server. Which three `_meta` keys carry it, and what does the Python SDK need installed for spans to be anything but no-ops?
6. For each job, pick MRTR, task or state handle: confirm-before-delete; a 20-minute export; a shopping basket.

**Key:**

1. `resultType: "task"`, `taskId`, `status`, and optionally `statusMessage`, `createdAt`, `lastUpdatedAt`, `ttlMs` (integer or null), `pollIntervalMs`. The task must be durably created before the response is sent.
2. `completed`, `failed`, `cancelled`. `completed` holds `result`, what the request would have returned (including tool results with `isError: true`). `failed` holds a JSON-RPC `error`. Poll with `tasks/get`, send input with `tasks/update`.
3. Under `extensions` in `_meta["io.modelcontextprotocol/clientCapabilities"]`, key `io.modelcontextprotocol/tasks`, value `{}`. The server must not return a task; it returns `-32021` with `data.requiredCapabilities`.
4. `io.modelcontextprotocol/logLevel`. Logging is deprecated in 2026-07-28 (same twelve-month window as sampling and roots). Move to stderr or OpenTelemetry.
5. `traceparent`, `tracestate`, `baggage` (W3C formats). `opentelemetry-sdk` and an exporter (only `opentelemetry-api` is a dependency).
6. MRTR (one answer, seconds, nothing stored); task (minutes, must survive a disconnect; no Python SDK support yet, so in Python a state handle plus a status tool is team advice); state handle (explicit id on every call).

---

## Finish

1. Keep the `adv` folder. Delete nothing. The exercise reuses the run-block pattern and `two_copies.py`.
2. Stop all running servers (Ctrl+C in each terminal).
3. Answer the "Explain it back" questions in `lesson.md` section 9 (1 to 3, and 4 to 6 added 2026-11), in writing, before `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] The same server running over stdio and over Streamable HTTP, with only the run block changed.
- [ ] Progress updates arriving through `progress_callback` on `call_tool`, and `ctx` missing from the tool's input schema.
- [ ] A test failing when progress goes down.
- [ ] A `NameError` from a helper that used `ctx` without receiving it.
- [ ] A sampling call completed by a canned callback, and the request the server sent.
- [ ] A refusal path in the callback (human in the loop).
- [ ] A filled-in test matrix with real error text.
- [ ] Two server copies, with a session id failing on the wrong copy (legacy) and not mattering (modern), or your honest notes about what happened instead.
- [ ] The three-point comparison of sampling and a direct call.
- [ ] (added 2026-11, deepening) One MRTR elicitation round with all four answers (accept, no, decline, cancel) and your notes on `mode="legacy"` and on a missing callback.
- [ ] (added 2026-11, deepening) `seal.py` rejecting a tampered, wrong-key, expired, wrong-principal, wrong-request and replayed state, and a note on where the `used` set must live.
- [ ] (added 2026-11, deepening) `handles.py` rejecting another user's handle, another replica and an expired handle.
- [ ] (added 2026-11, deepening) Four cancellation timings in `notes.txt`.
- [ ] (added 2026-11, deepening) A subscription event on one copy and silence across two copies.
- [ ] (added 2026-11, deepening) A cache hit (same counter twice) and a refresh.
- [ ] (added 2026-11, deepening) The step 19 paper drill answered before you read the key.
