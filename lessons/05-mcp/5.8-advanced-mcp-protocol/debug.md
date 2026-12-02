Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `debug_server.py`, `repro.py` and the outputs stated for them.

# 5.8 Debug task — the ticket export server

A colleague says this server is finished. It looks right and lists its tool. It has **3 planted faults**. Each one matches a common mistake from `lesson.md` section 8.

**Part B (added 2026-11, deepening)** is at the end of this file: a second, offline module with 3 more planted faults about `requestState` and state handles. Do Part A first.

This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. No model is called and no key is needed. The data is synthetic.

**Setup:** use the lab's `adv` project (venv active, `mcp[cli]` installed). Save both files below in the `adv` folder.

---

## The code

`debug_server.py`

```python
"""Ticket export server. Learning prototype."""
import asyncio
import sys

from mcp.server import MCPServer
from mcp.server.mcpserver import Context

mcp = MCPServer("tickets-export")
print("tickets-export server ready")

TICKETS = {  # synthetic data
    "T-1001": "Login page is slow",
    "T-1002": "Export fails on big files",
    "T-1003": "Typo on billing page",
}


async def fetch(ticket_id: str) -> str:
    await asyncio.sleep(0.1)  # stands in for a network delay
    return TICKETS[ticket_id]


async def report(i: int, total: int) -> None:
    await ctx.report_progress(float(i), float(total), f"{i} of {total}")


@mcp.tool()
async def export_tickets(ctx: Context) -> str:
    """Export all tickets, reporting progress."""
    ids = list(TICKETS)
    lines = []
    for i, ticket_id in enumerate(ids, start=1):
        title = await fetch(ticket_id)
        lines.append(f"{ticket_id}: {title}")
        remaining = len(ids) - i + 1
        await report(remaining, len(ids))
    return "\n".join(lines)


if __name__ == "__main__":
    if "--http" in sys.argv:
        mcp.run(transport="streamable-http", port=3001)
    else:
        mcp.run()
```

`repro.py` (a client that checks progress; usage `uv run repro.py stdio` or `uv run repro.py http`, the second needs `uv run debug_server.py --http` running in another terminal)

```python
import asyncio
import sys

from mcp import Client, StdioServerParameters

TARGETS = {
    "stdio": StdioServerParameters(command="uv", args=["run", "debug_server.py"]),
    "http": "http://127.0.0.1:3001/mcp",
}


async def main(name: str) -> None:
    updates: list[tuple[float, float | None, str | None]] = []

    async def collect(progress: float, total: float | None, message: str | None) -> None:
        updates.append((progress, total, message))

    async with Client(TARGETS[name]) as client:
        result = await client.call_tool("export_tickets", {}, progress_callback=collect)
        await asyncio.sleep(0.5)
        print("is_error:", result.is_error)
        print("content:", [getattr(b, "text", b) for b in result.content])
        print("updates:", updates)
        values = [u[0] for u in updates]
        ok = len(values) == 3 and values == sorted(set(values)) and values[-1] == 3.0
        print("PASS" if ok else "FAIL", "- three updates, strictly rising, ending at 3.0")


asyncio.run(main(sys.argv[1]))
```

---

## The symptoms

Written as bug reports. They describe what was seen, not the cause. The faults can hide each other, so fix one at a time and run again.

**Symptom 1.** Starting `uv run debug_server.py` by hand in a terminal shows one line of text on the screen, although a stdio server is supposed to wait silently for a client. Running `uv run repro.py stdio` prints a validation error about "Invalid JSON" that quotes that same line of text. (With `mcp` 2.3.0 the team's code check saw the connection stay up and the call itself fail because of a different fault, so the validation error is the clue to read. Copy the exact text you get and write it down.)

**Symptom 2.** With the server running over HTTP, `uv run repro.py http` connects, but the call to `export_tickets` comes back marked as an error with only a short generic message. The result has no ticket lines. The terminal running the server shows a traceback with a `NameError`.

**Symptom 3.** After the first two problems are gone, `repro.py` finally returns the three ticket lines, and it prints updates. But the last line says `FAIL`. The progress numbers it received are the right count (3 of them) but do not look right to the person who wrote the client's progress bar, which they say "starts full and empties".

---

## Your task

1. For each symptom, write one sentence that names the cause and the line responsible. Do this before you change any code.
2. Fix the three faults in `debug_server.py`. Change as little as you can. Do not rewrite the tool.
3. Prove each fix by running `repro.py` for stdio and for http.

**When all three are fixed, you should see**, for both `stdio` and `http`:

- `is_error: False`
- three ticket lines in `content`
- three updates that rise, with 3.0 as the last value
- `PASS - three updates, strictly rising, ending at 3.0`

4. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

Then do Part B, and compare your work with `solution.md`.

---

## Part B (added 2026-11, deepening) — the approval state and basket module

Standard library only. No server, no model, no key. All data is synthetic. A teammate wrote helpers for a confirm-before-act tool and a basket tool, and says they are ready to ship. They are the pieces behind `requestState` and a state handle (`lesson.md` 3.10 and 3.16). There are **3 planted faults**. Each matches a common mistake from section 8.

Save as `debug_state.py` in the `adv` folder.

```python
"""Approval state and baskets. Learning prototype."""
import base64
import json
import secrets
import time


def make_state(principal: str, role: str, ttl_s: int = 600, now: float | None = None) -> str:
    now = time.time() if now is None else now
    payload = {"principal": principal, "role": role, "exp": now + ttl_s}
    return base64.urlsafe_b64encode(json.dumps(payload).encode()).decode()


def read_state(token: str, now: float | None = None) -> dict:
    now = time.time() if now is None else now
    payload = json.loads(base64.urlsafe_b64decode(token.encode()))
    if payload["exp"] < now:
        raise ValueError("expired")
    return payload


class Baskets:
    def __init__(self) -> None:
        self._items: dict[str, dict] = {}

    def create(self, principal: str) -> str:
        handle = "bsk_" + secrets.token_hex(2)
        self._items[handle] = {"principal": principal, "items": []}
        return handle

    def add(self, handle: str, principal: str, item: str) -> int:
        basket = self._items.get(handle)
        if basket is None:
            raise KeyError("unknown handle")
        basket["items"].append(item)
        return len(basket["items"])
```

Save as `repro_state.py` next to it. It reads a key from the environment if the module uses one, and makes a throwaway random one if `STATE_KEY` is not set. The key is never printed.

```python
import base64
import json
import os
import secrets

os.environ.setdefault("STATE_KEY", secrets.token_hex(32))  # throwaway demo key, not a secret

from debug_state import Baskets, make_state, read_state  # noqa: E402

NOW = 1000.0
good = make_state("alice", "viewer", now=NOW)
print("honest state role:", read_state(good, now=NOW + 1)["role"])

body = good.split(".")[0]
data = json.loads(base64.urlsafe_b64decode(body.encode()))
data["role"] = "admin"
forged = base64.urlsafe_b64encode(json.dumps(data).encode()).decode()
try:
    print("forged state: ACCEPTED, role =", read_state(forged, now=NOW + 1)["role"])
except ValueError as exc:
    print("forged state: REJECTED (%s)" % exc)

baskets = Baskets()
handle = baskets.create("alice")
print("handle length:", len(handle))
try:
    print("bob adds to alice's basket: ACCEPTED (%d items)" % baskets.add(handle, "bob", "pen"))
except KeyError as exc:
    print("bob adds to alice's basket: REJECTED (%s)" % exc.args[0])
```

```bash
uv run repro_state.py
```

### Symptoms for Part B

Bug reports, not causes. Fix one at a time.

**Symptom 4.** A tester who has no key at all takes the state string from an honest request, changes one word inside it, and sends it back. The service accepts it and treats the tester as an administrator. The script prints `forged state: ACCEPTED, role = admin`.

**Symptom 5.** A second user, who only knows another user's basket handle, adds an item to that basket. The service answers as if it were their own. The script prints `bob adds to alice's basket: ACCEPTED (1 items)`.

**Symptom 6.** The security reviewer looks at the handle printed by the script (`handle length:` line) and says an attacker could find a live basket by trying handles one after another, without being near any rate limit. The handle looks short for what it protects.

### Your task for Part B

1. For each symptom, name the cause and the line responsible, before you change anything.
2. Fix the three faults with small changes. The fixed module must read its signing key from the environment variable `STATE_KEY` (a hex string of at least 64 characters, 32 bytes) and never contain a key.
3. Run `repro_state.py` again.

**When all three are fixed, you should see:**

```
honest state role: viewer
forged state: REJECTED (malformed state)
handle length: 26
bob adds to alice's basket: REJECTED (unknown handle)
```

(The `forged state` message may differ if your own fix names it differently. It must say REJECTED.)

4. Write which numbered common mistake from section 8 each fault matches, and which rule in `lesson.md` 3.10 or 3.16 you used.
