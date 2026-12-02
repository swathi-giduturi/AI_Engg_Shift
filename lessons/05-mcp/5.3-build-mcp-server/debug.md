Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `order_api.py`, `buggy_server.py` and the outputs stated for them.

# 5.3 Debug task — the orders server

A colleague wrote this MCP server and says it is finished. It answers simple questions about known orders correctly. It has **3 planted faults**. Each one is a mistake of a kind this topic warns about.

(Added 2026-11-27, deepening: the orders server below keeps its 3 faults. A second, separate server in "Part 2" near the end of this file has 1 more planted fault, about write tools.)

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. Everything here runs on your machine with the terminal and the Inspector. There is one optional Claude Code check at the end, with a very small cost.

All data is synthetic. No secret is needed.

---

## Setup

Use the lab's project, so that the `mcp` package is already installed.

```bash
cd work/tickets      # the lab project
```

Save the two files below in that folder, next to your lab files. Their names do not clash with the lab's. Run every command of this task from that folder.

---

## The code

### `order_api.py` — the mock internal API

This file has no planted faults. All three faults are in `buggy_server.py`.

```python
"""Mock internal order system. The data lives in memory. Learning prototype."""
import asyncio


class OrderNotFound(Exception):
    """Raised when an order ID is not in the system."""


class OrderAPI:
    def __init__(self) -> None:
        self._orders = {  # synthetic data
            "O-5001": {"id": "O-5001", "item": "USB-C cable", "status": "shipped", "days_left": 2},
            "O-5002": {"id": "O-5002", "item": "Laptop stand", "status": "processing", "days_left": 6},
            "O-5003": {"id": "O-5003", "item": "Webcam", "status": "delivered", "days_left": 0},
        }

    async def get(self, order_id: str) -> dict:
        await asyncio.sleep(0.1)  # stands in for a network delay
        if order_id not in self._orders:
            raise OrderNotFound(order_id)
        return self._orders[order_id]

    async def search(self, status: str, limit: int) -> list[dict]:
        await asyncio.sleep(0.1)
        found = [o for o in self._orders.values() if o["status"] == status]
        return found[:limit]
```

### `buggy_server.py` — the MCP server

```python
"""Orders MCP server. Learning prototype."""
import asyncio
import logging
from typing import Annotated, Literal

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from pydantic import Field

from order_api import OrderAPI, OrderNotFound

logger = logging.getLogger(__name__)
mcp = MCPServer("orders")
api = OrderAPI()


@mcp.tool()
async def get_order(
    order_id: Annotated[str, Field(description="Order ID, for example O-5001.")],
) -> str:
    """Get one customer order by its ID: item and status.

    Use this when the user names a specific order. If you do not know
    the ID, call list_orders first.
    """
    logger.info("get_order called with %s", order_id)
    try:
        order = await asyncio.wait_for(api.get(order_id), timeout=5)
    except OrderNotFound:
        return (
            f"Error: no order with ID {order_id!r}. IDs look like O-5001. "
            "Call list_orders to find valid IDs."
        )
    except asyncio.TimeoutError:
        raise ToolError("The order system did not answer within 5 seconds. Try again.")
    return f"{order['id']}: {order['item']} (status: {order['status']})"


@mcp.tool()
async def list_orders(
    status: Literal["processing", "shipped", "delivered"],
    limit: Annotated[int, Field(ge=1, le=20)] = 10,
) -> str:
    """List customer orders that have the given status.

    Use this to find order IDs, or when the user asks which orders are
    processing, shipped or delivered. Returns one line per order.
    """
    try:
        orders = await asyncio.wait_for(api.search(status, limit), timeout=5)
    except asyncio.TimeoutError:
        raise ToolError("The order system did not answer within 5 seconds. Try again.")
    if not orders:
        return f"No {status} orders."
    return "\n".join(f"{o['id']}: {o['item']} ({o['status']})" for o in orders)


@mcp.tool()
async def delivery_estimate(
    order_id: Annotated[str, Field(description="Order ID, for example O-5001.")],
) -> str:
    """Say how many days are left until one order arrives.

    Use this when the user asks when a specific order will arrive. If you
    do not know the ID, call list_orders first.
    """
    order = await asyncio.wait_for(api.get(order_id), timeout=5)
    if order["status"] == "delivered":
        return f"{order['id']} has already been delivered."
    return f"{order['id']} should arrive in about {order['days_left']} days."


if __name__ == "__main__":
    print("orders server ready")
    mcp.run(transport="stdio")
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause.

**Symptom 1.** "The server worked last week. Since a small change on Tuesday, Claude Code shows a problem for the `orders` server and nobody can use its tools. The colleague says: it runs fine when I start it myself, it even tells me it is ready."

**Symptom 2.** "Our dashboard counts tool results that are marked as errors. For `get_order` it shows zero, every day. But support says at least a third of the lookups are for order IDs that do not exist. Yesterday an agent wrote a summary that listed 'Error: no order with ID ...' as if it were the details of an order."

**Symptom 3.** "A customer asked when order O-9999 would arrive. The model received only the text `Error executing tool delivery_estimate`. It apologised and said something went wrong, and it could not say what or what to try next. The same question about `get_order` gives a much more helpful reply. The server's log has a long traceback for each of these calls."

---

## Reproduce the symptoms (free)

**Do symptom 1 first, and fix it before the others.** Its cause may upset some clients. Whether the Inspector still connects with the code as given is for you to record.

### Symptom 1

Run the server by hand, with standard error thrown away, so that only standard output reaches your terminal:

```bash
uv run buggy_server.py 2>/dev/null
```

Wait three seconds, then press Ctrl+C.

**With the code as given:** something appears in the terminal as soon as the server starts, before any client has sent it a message. Note exactly what appears and which line of the code produces it.

### Symptoms 2 and 3

After fixing symptom 1, start the Inspector:

```bash
uv run mcp dev buggy_server.py
```

Run these calls.

| Call | With the code as given |
|---|---|
| `get_order` with `order_id` = `O-5001` | Success: `O-5001: USB-C cable (status: shipped)`. This is correct. |
| `get_order` with `order_id` = `O-9999` | A result that is **not** marked as an error, with a text that starts `Error: no order with ID 'O-9999'`. |
| `delivery_estimate` with `order_id` = `O-5001` | Success: `O-5001 should arrive in about 2 days.` This is correct. |
| `delivery_estimate` with `order_id` = `O-9999` | Marked as an error, with only the text `Error executing tool delivery_estimate`. A traceback appears on the server side. |

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the three faults in `buggy_server.py`. Change as little as you can. Do not rewrite the tools and do not change `order_api.py`.
3. Prove each fix by running the reproduction steps again.

**When all three are fixed, you should see:**

| Check | Result |
|---|---|
| `uv run buggy_server.py 2>/dev/null`, wait three seconds, Ctrl+C | Nothing appears before you press Ctrl+C. The server starts and waits. |
| `get_order` with `O-9999` | Marked as an error. The text names `O-9999`, shows what an ID looks like, and points to `list_orders`. |
| `delivery_estimate` with `O-9999` | Marked as an error, with a message as helpful as the one from `get_order`. No `Error executing tool` text. No traceback on the server side. |
| `get_order` and `delivery_estimate` with `O-5001` | Unchanged from the table above. |

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches. Open that section only now, after your fixes work.
5. One more question to answer in writing: after your fix for symptom 3, what does `delivery_estimate` do if the order system takes 30 seconds to answer? If your answer is "the model gets `Error executing tool delivery_estimate`", your fix is not complete.

**Optional, with a very small cost:** after fixing, register the server and ask Claude Code one question.

```bash
claude mcp add --transport stdio orders -- uv run buggy_server.py
claude
```

Ask: `When will order O-9999 arrive?` Claude should tell you the order does not exist, and may list the real orders. Then remove the server: `claude mcp remove orders`.

### Optional: reproduce with the Inspector CLI (added 2026-11)

This adds no new fault. It gives you a second way to reproduce and prove the same three. It is free. You need Node.js 22.23.4+, 24.22.1+ or 26.12.1+. Run from the `work/tickets` folder, and put the mode flag first.

```bash
npx @modelcontextprotocol/inspector --cli uv run buggy_server.py --method tools/list
echo "exit code: $?"
npx @modelcontextprotocol/inspector --cli uv run buggy_server.py --method tools/call --tool-name get_order --tool-arg order_id=O-9999
echo "exit code: $?"
npx @modelcontextprotocol/inspector --cli uv run buggy_server.py --method tools/call --tool-name delivery_estimate --tool-arg order_id=O-9999
echo "exit code: $?"
```

Run all three with the code as given, and again after each fix. Write down the exit code and the printed text each time, and say which one of the three runs changed after which fix. Before you run them, predict: does the first command even connect with the code as given? Then record whether it did connect and list the tools. A client may log a parse error for the stray stdout line and still connect, so do not assume the code as given fails to connect.

Then do Part 2, or compare your work with `solution.md`.

---

## Part 2 — the refunds server (added 2026-11-27, deepening)

**Time:** about 20 minutes. **Cost:** none. It runs in one process with the SDK's test client, so it needs no Node.js and no model. Learning prototype. Synthetic data, no secret.

Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `refund_server.py`, `try_refunds.py` and the outputs stated for them.

A colleague added a write tool to a support server and says it is "retry-safe, it even says so in the annotations". It has **1 planted fault**. Same rules as before: symptoms only here, answer in `solution.md`.

Save this as `refund_server.py` in the `work/tickets` folder. (The `ToolAnnotations` import path is the one the lesson says to verify.)

```python
"""Refunds MCP server. Learning prototype."""
import asyncio
import logging
from typing import Annotated

from mcp.server import MCPServer
from mcp.types import ToolAnnotations
from pydantic import Field

logger = logging.getLogger(__name__)
mcp = MCPServer("refunds")
refunds: dict[str, dict] = {}  # synthetic data, in memory


@mcp.tool(annotations=ToolAnnotations(
    read_only_hint=False, destructive_hint=False, idempotent_hint=True, open_world_hint=False))
async def create_refund(
    request_id: Annotated[str, Field(min_length=1, description="Your unique key. Reuse it to retry.")],
    order_id: Annotated[str, Field(description="Order ID, for example O-5001.")],
    amount: Annotated[int, Field(ge=1, le=500, description="Refund amount in whole currency units.")],
) -> str:
    """Create a refund for an order. Safe to retry with the same request_id."""
    await asyncio.sleep(0.05)  # stands in for a network delay
    refund_id = f"R-{len(refunds) + 1:04d}"
    refunds[refund_id] = {"request_id": request_id, "order_id": order_id, "amount": amount}
    logger.info("created %s for %s", refund_id, order_id)
    return f"{refund_id}: refund of {amount} for {order_id}"


@mcp.tool(annotations=ToolAnnotations(read_only_hint=True, open_world_hint=False))
async def list_refunds() -> str:
    """List all refunds created so far, one per line. Changes nothing."""
    if not refunds:
        return "No refunds yet."
    return "\n".join(f"{rid}: {r['amount']} for {r['order_id']}" for rid, r in refunds.items())


if __name__ == "__main__":
    mcp.run(transport="stdio")
```

Save this as `try_refunds.py`. It plays the model: a call, then the same call again as a retry after a timeout.

```python
import asyncio

from mcp import Client

from refund_server import mcp


async def main():
    async with Client(mcp) as client:
        args = {"request_id": "req-1", "order_id": "O-5001", "amount": 20}
        for attempt in (1, 2):
            result = await client.call_tool("create_refund", args)
            print("attempt", attempt, "->", result.content[0].text)
        result = await client.call_tool("list_refunds", {})
        print(result.content[0].text)


asyncio.run(main())
```

Run it: `uv run try_refunds.py`.

**Symptom 4.** "Last month an agent hit a slow response from the refund system and retried the call with the same request key, exactly as the tool description tells it to. The customer was refunded twice. Finance found two refund records for one order. The client's approval prompt did not warn anyone, because the tool says it is safe to repeat. Nothing in the logs shows an error."

**With the code as given**, the script prints:

```text
attempt 1 -> R-0001: refund of 20 for O-5001
attempt 2 -> R-0002: refund of 20 for O-5001
R-0001: 20 for O-5001
R-0002: 20 for O-5001
```

**Your task.**
1. Write one sentence that names the cause and the lines responsible, before you change code.
2. Fix it with as little change as you can. Do not add a new tool.
3. Prove it: the script should print the same refund ID twice and `list_refunds` should show one line.
4. Write which numbered common mistakes from `lesson.md` section 8 this matches. Open that section only after your fix works.
5. One more question: the same `request_id` arrives again with a different `amount`. What does your fix do, and what should it do? You are not required to implement the better behaviour, but say what it would be.

Then compare your work with `solution.md`.
