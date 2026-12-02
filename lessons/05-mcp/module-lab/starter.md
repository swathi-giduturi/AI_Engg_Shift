Not run by the content team — if a step fails, check the current official docs listed in the topics' resources.md.

# Lab 5 starters

Use these only if your own earlier work is missing or broken. Each starter stops before the milestone it feeds, so you still do the milestone yourself. All data is made up. No starter holds a real secret.

| Starter | Replaces your work from | Feeds milestone |
|---|---|---|
| A: `ticket_api.py` | 5.3 mock API | 1 to 7 |
| B: `server.py`, tools only | 5.3 server | 2 |
| C: resources and prompt | 5.4 server | 3 |
| D: `client.py`, list and call | 5.5 client | 4 |
| E: Claude loop | 2.2 loop and 5.5 loop | 8 |

Code in these starters is adapted from the code in the lessons (`lessons/05-mcp/5.3-build-mcp-server/lesson.md` section 5, `5.4-mcp-resources-and-prompts/lesson.md` section 5, `5.5-build-mcp-client/lesson.md` section 5). Names follow the `mcp` 2.x docs. Check imports against your installed version.

---

## Starter A: the mock API and the synthetic data

Save as `ticket_api.py`. It has no `mcp` import, so you can test it alone.

```python
import asyncio
import os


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

    def ids(self) -> list[str]:
        return list(self._tickets)

    def snapshot(self) -> dict[str, dict]:
        """A plain copy with no delay. For resources."""
        return {k: dict(v) for k, v in self._tickets.items()}

    async def get(self, ticket_id: str) -> dict:
        await asyncio.sleep(self._delay)
        if ticket_id not in self._tickets:
            key = os.environ.get("TICKETS_API_KEY", "")
            # A careless real client might put the key in its error text.
            raise TicketNotFound(f"GET /tickets/{ticket_id}?key={key} returned 404")
        return dict(self._tickets[ticket_id])

    async def search(self, status: str, limit: int) -> list[dict]:
        await asyncio.sleep(self._delay)
        found = [dict(t) for t in self._tickets.values() if t["status"] == status]
        return found[:limit]
```

Notes:

- The `TicketNotFound` text holds the value of `TICKETS_API_KEY` on purpose. It is a planted weakness, as in lesson 5.7, section 5. You will meet it in milestones 6 and 7. In your shell leave `TICKETS_API_KEY` unset. Tests set a fake value.
- The six tickets are the synthetic data. Four are open and two are closed.

---

## Starter B: a tools-only server (5.3 fallback)

Save as `server.py`. It needs starter A.

```python
import asyncio
import logging
import re
from typing import Annotated, Literal

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from pydantic import Field

from ticket_api import TicketAPI, TicketNotFound

logging.basicConfig(level=logging.INFO)  # writes to stderr, never stdout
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
    tickets = await api.search(status, limit)
    if not tickets:
        return f"No {status} tickets."
    return "\n".join(f"{t['id']}: {t['title']} ({t['status']})" for t in tickets)


@mcp.tool()
def whoami() -> str:
    """Report who is calling. Local stdio calls are anonymous."""
    return "local"


if __name__ == "__main__":
    mcp.run()  # stdio is the default
```

Known gaps, left for you: no resources, no prompt, no progress tool, no HTTP mode, no auth, no tests. The `{ticket_id!r}` in the not-found message is also not length-limited. Milestone 7 asks about that.

---

## Starter C: resources and a prompt (5.4 fallback)

Add to starter B, above the run block. Add the imports at the top of the file.

```python
import json

from mcp.server.mcpserver.exceptions import ResourceNotFoundError
from mcp.server.mcpserver.prompts.base import AssistantMessage, Message, UserMessage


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
```

Remove `import json` if you do not use it. Not confirmed in our notes: whether `ResourceNotFoundError` takes a plain message. Check by reading a missing ticket and recording the result. (`lessons/05-mcp/5.4-mcp-resources-and-prompts/resources.md`, sections 2 and 8.)

---

## Starter D: a client that lists and calls (5.5 fallback)

Save as `client.py`. It uses stdio only. Milestone 4 asks you to add progress, resource and prompt reads, logging, a timeout, and (in milestone 5) HTTP.

```python
import asyncio
import sys

from mcp import Client, StdioServerParameters


async def list_all_tools(client):
    tools, cursor = [], None
    while True:
        page = await client.list_tools(cursor=cursor)
        tools.extend(page.tools)
        if page.next_cursor is None:
            return tools
        cursor = page.next_cursor


async def main() -> None:
    server = StdioServerParameters(command=sys.executable, args=["server.py"])
    async with Client(server) as client:
        for tool in await list_all_tools(client):
            print(tool.name, "-", tool.description)
        result = await client.call_tool("search_tickets", {"status": "open"})
        print("is_error:", result.is_error)
        print(result.content[0].text)
        bad = await client.call_tool("get_ticket", {"ticket_id": "T-9999"})
        print("is_error:", bad.is_error, "|", bad.content[0].text)


asyncio.run(main())
```

Run it from your project folder: `uv run client.py`. The `while True` loop around the pagination lines is not confirmed by the SDK page (`lessons/05-mcp/5.5-build-mcp-client/lesson.md`, section 5). If you add a demo token to `server.py` later, pass it with `env=` on `StdioServerParameters`.

---

## Starter E: a Claude loop over your client (optional, costs a little)

For milestone 8 only. It makes paid API calls. Read the cost note in `README.md` first. Set `ANTHROPIC_API_KEY` in your environment. Do not write it in a file.

Add to `client.py`:

```python
import re

import anthropic

try:
    from mcp.types import TextContent
except ImportError:
    from mcp_types import TextContent  # the 5.5 lesson saw both import paths

CLAUDE_NAME = re.compile(r"^[a-zA-Z0-9_-]{1,128}$")
claude = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-haiku-5-5"
MAX_TOKENS = 10000
MAX_TURNS = 10


def to_anthropic_tools(mcp_tools):
    converted = []
    for tool in mcp_tools:
        if not CLAUDE_NAME.match(tool.name):
            raise ValueError(f"Rename this tool before sending it: {tool.name}")
        converted.append({"name": tool.name, "description": tool.description,
                          "input_schema": tool.input_schema})
    return converted


async def run_mcp_tool(client, block):
    try:
        result = await client.call_tool(block.name, block.input)
        text = "\n".join(b.text for b in result.content if isinstance(b, TextContent))
        is_error = result.is_error
    except Exception as exc:
        text, is_error = f"Tool call failed: {exc}", True
    return {"type": "tool_result", "tool_use_id": block.id,
            "content": text, "is_error": is_error}


async def run_agent(client, task):
    tools = to_anthropic_tools(await list_all_tools(client))
    messages = [{"role": "user", "content": task}]
    for _ in range(MAX_TURNS):
        response = claude.messages.create(
            model=MODEL, max_tokens=MAX_TOKENS, tools=tools, messages=messages)
        if response.stop_reason != "tool_use":
            break
        results = [await run_mcp_tool(client, b) for b in response.content if b.type == "tool_use"]
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": results})
    if response.stop_reason == "tool_use":
        print(f"[Stopped after {MAX_TURNS} tool-use turns]")
    return next((b.text for b in response.content if b.type == "text"), "")
```

Call `print(await run_agent(client, "Which tickets are open?"))` inside your `async with` block. If you still have your own 2.2 loop, prefer it. Replace its tool list with `to_anthropic_tools(...)` and its `run_tool` with `await client.call_tool(...)`. That is the two-place change from lesson 5.5, section 4.

Not confirmed in our notes: the 5.5 lesson says the loop's final text is the first text block only, and it does not handle API errors, retries or rate limits (topic 2.4).
