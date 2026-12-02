Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `inventory_server.py`, `buggy_client.py`, `repro.py` and the outputs stated for them.

# 5.5 Debug task — the warehouse assistant

A colleague wrote this MCP client for the warehouse team's inventory server and says it is finished. It ran on the colleague's laptop. It has **4 planted faults** (the fourth was added 2026-11, deepening). Each one matches a common mistake from `lesson.md` section 8.

Your job: find the four faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all four, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none, if you use the offline route below. The route starts the real inventory server on your machine, and uses a scripted stand-in for Claude. You do not need the Claude API or an API key.

**Before you start.** Work in the lab's `mcp-client` folder with its virtual environment activated (`source .venv/bin/activate`). Both files below import `mcp`, and `buggy_client.py` imports `anthropic`, so the packages must be installed even on the offline route.

All data is synthetic.

---

## The server — correct, and not yours to change

Save this as `inventory_server.py` in the `mcp-client` folder. It belongs to the warehouse team. **It has no faults, and you may not edit it.** It is written with what 5.3 taught.

```python
"""Inventory server, owned by the warehouse team. Learning prototype. Do not edit."""
import os
from typing import Annotated

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from pydantic import Field

mcp = MCPServer("inventory")

STOCK = {"SKU-1": 12, "SKU-2": 0, "SKU-3": 40}  # synthetic data


@mcp.tool()
def list_skus() -> str:
    """List every product code the warehouse knows.

    Use this to find valid product codes. It takes no arguments and
    returns one code per line.
    """
    return "\n".join(sorted(STOCK))


@mcp.tool()
def stock_check(
    sku: Annotated[str, Field(description="Product code, for example SKU-1.")],
) -> str:
    """Check how many units of one product are in stock.

    Use this when the user asks about the stock of a specific product.
    If you do not know the product code, call the listing tool first.
    """
    if not os.environ.get("INVENTORY_API_TOKEN"):
        raise ToolError(
            "Stock lookups are not configured on this server. Retrying will not help."
        )
    if sku not in STOCK:
        raise ToolError(
            f"No product with code {sku!r}. Codes look like SKU-1. "
            "Call the listing tool to find valid codes."
        )
    return f"{sku}: {STOCK[sku]} in stock"


if __name__ == "__main__":
    mcp.run(transport="stdio")
```

The stock tool needs a configured token.

Set a **made-up** practice value in your shell. It is not a real secret, and it does not go in any file:

```bash
export INVENTORY_API_TOKEN=practice-token-not-a-secret
```

---

## The code under test

Save this as `buggy_client.py` in the same folder. If the `TextContent` import fails, use the other path from lab step 4. That import line is not one of the faults.

```python
"""Warehouse assistant: an MCP client for the inventory server. Learning prototype."""
import asyncio
import sys

import anthropic
from mcp import Client, StdioServerParameters
from mcp_types import TextContent   # or: from mcp.types import TextContent

MODEL = "claude-sonnet-5-5"
MAX_TOKENS = 10000
MAX_TURNS = 10
SERVER_SCRIPT = "servers/inventory_server.py"
READ_ONLY = {"list_skus"}   # tools that never need a human's approval


def approve(block):
    """Ask the person at the keyboard before a tool that is not read-only runs."""
    answer = input(f"Run {block.name} with arguments {sorted(block.input)}? [y/N] ")
    return answer.strip().lower() == "y"


async def list_all_tools(client):
    tools, cursor = [], None
    while True:
        page = await client.list_tools(cursor=cursor)
        tools.extend(page.tools)
        if page.next_cursor is None:
            return tools
        cursor = page.next_cursor


def to_anthropic_tools(mcp_tools):
    return [
        {
            "name": tool.name,
            "description": tool.description,
            "input_schema": tool.input_schema,
        }
        for tool in mcp_tools
    ]


async def run_mcp_tool(client, block):
    try:
        result = await client.call_tool(block.name, block.input)
        text = "\n".join(b.text for b in result.content
                         if isinstance(b, TextContent))
        is_error = result.is_error
    except Exception as exc:
        text, is_error = f"Tool call failed: {exc}", True
    return {"type": "tool_result", "tool_use_id": block.id,
            "content": text, "is_error": is_error}


async def run_agent(client, claude, task):
    tools = to_anthropic_tools(await list_all_tools(client))
    messages = [{"role": "user", "content": task}]
    for _ in range(MAX_TURNS):
        response = claude.messages.create(
            model=MODEL, max_tokens=MAX_TOKENS, tools=tools, messages=messages
        )
        if response.stop_reason != "tool_use":
            break
        tool_results = []
        for block in response.content:
            if block.type == "tool_use":
                if block.name not in READ_ONLY and not approve(block):
                    continue   # the user said no
                tool_results.append(await run_mcp_tool(client, block))
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})
    if response.stop_reason == "tool_use":
        return f"[Stopped after {MAX_TURNS} tool-use turns]"
    return next((b.text for b in response.content if b.type == "text"), "")


async def main(task, claude):
    server = StdioServerParameters(command="python", args=[SERVER_SCRIPT])
    async with Client(server) as client:
        return await run_agent(client, claude, task)


if __name__ == "__main__":
    print(asyncio.run(main(sys.argv[1], anthropic.Anthropic())))
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause. Faults 1 to 3 sit one behind the other: you will not see symptom 2 until symptom 1 is gone, and you will not see symptom 3 until symptom 2 is gone. Symptom 4 shows only in its own scenario (`decline`, below), and only once symptoms 1 and 2 are gone.

**Symptom 1.** "It starts fine on the author's laptop. For everyone else it dies during start-up, before any question reaches the model. The traceback comes from inside the MCP package and talks about the connection, not about our code."

**Symptom 2.** "Now it starts. But every question is rejected by the Claude API with an HTTP 400, on the very first request. It makes no difference what we ask. Even 'hello' fails. The error text is about the request, not about the question."

**Symptom 3.** "Now questions go through. 'Which product codes do you have?' works. 'How many units of SKU-1 are in stock?' gets an apology: the assistant says stock lookups are not set up. The warehouse team says their server is fine, and they are right: they start it from this same terminal, where the token is exported, and stock lookups work for them."

**Symptom 4.** "The new approval prompt works when the manager says yes. When the manager types `n`, the whole run dies with an Anthropic API error, an HTTP 400, instead of the assistant saying that the check was cancelled. The error text complains about tool calls that were not answered. Saying yes always works."

---

## Reproduce the symptoms offline (free)

You need `fakes.py` from `exercise.md` (section "Check kit, part 1"). Copy only the `fakes.py` code block into the `mcp-client` folder. Do not read the rest of that section until you have finished this task, because it explains what some of the errors below mean.

Also copy the support file `warehouse_naming.py` (it sits next to this file in the topic folder) into the `mcp-client` folder. **Do not open it** until you have finished this task. It is part of the test set-up, not part of the code under test.

Then save this as `repro.py`. It plays the part of the model. It never invents a tool name: it picks a tool from the list your client sent, by its description, the way a model would.

```python
"""Drives buggy_client.py with a scripted stand-in for Claude. Starts the real
inventory server. No API calls, no cost."""
import asyncio
import sys

import buggy_client
from fakes import FakeClaude, call, reply, text
from warehouse_naming import WarehouseNaming

buggy_client.Client = WarehouseNaming   # route the client under test through the helper


def pick(tools, words):
    """Return the name, as sent to the model, of the tool whose description has these words."""
    for definition in tools:
        if words in (definition["description"] or ""):
            return definition["name"]
    raise SystemExit(f"No tool with {words!r} in its description was sent to the model.")


scenario = sys.argv[1] if len(sys.argv) > 1 else ""

if scenario == "list":
    script = [
        lambda tools: reply("tool_use",
                            call("toolu_1", pick(tools, "List every product code"))),
        reply("end_turn", text("(scripted final answer)")),
    ]
elif scenario == "stock":
    script = [
        lambda tools: reply("tool_use",
                            call("toolu_1", pick(tools, "Check how many units"),
                                 sku="SKU-1")),
        reply("end_turn", text("(scripted final answer)")),
    ]
elif scenario == "decline":
    # The manager types "n" at the approval prompt.
    script = [
        lambda tools: reply("tool_use",
                            call("toolu_1", pick(tools, "Check how many units"),
                                 sku="SKU-1")),
        reply("end_turn", text("(scripted final answer)")),
    ]
else:
    raise SystemExit("Usage: python repro.py list|stock|decline")

# The stand-in for the person at the keyboard: yes, except in the decline scenario.
buggy_client.approve = lambda block: scenario != "decline"

claude = FakeClaude(script)
answer = asyncio.run(buggy_client.main("scripted task", claude))

print("tool names sent to the model:", claude.messages.tools_sent[0])
for message in claude.messages.last_messages:
    if message["role"] == "user" and not isinstance(message["content"], str):
        for block in message["content"]:
            print("tool_result sent to the model:")
            print("  is_error:", block["is_error"])
            print("  content: ", block["content"])
print("final answer:", answer)
```

Run all three scenarios from inside the `mcp-client` folder:

```bash
uv run repro.py list
uv run repro.py stock
uv run repro.py decline
```

The final answer is scripted, so it is always `(scripted final answer)`. The evidence is in the lines above it: the tool names that went to the model, and the `tool_result` that came back from the real server.

**With the code as given**, all three scenarios end in a traceback during start-up. The official tutorial's troubleshooting list names `Connection closed` for this kind of failure. Your exact wording may differ.

As you fix the faults, the output changes. This table tells you what each stage looks like. It does not tell you why. "The fourth" is the symptom 4 fault, which can be fixed at any stage once the first two are fixed.

| Faults fixed so far | `uv run repro.py list` | `uv run repro.py stock` | `uv run repro.py decline` |
|---|---|---|---|
| None | Traceback during start-up | Traceback during start-up | Traceback during start-up |
| The first | Traceback. Last line starts `RuntimeError: Simulated 400` (a 400 error from the stand-in model; read the rest of the message yourself) | The same | The same |
| The first and second | `is_error: False`, and the three product codes | `is_error: True`, and a message that stock lookups are not configured | Traceback. Last line starts `RuntimeError: Simulated 400` and talks about tool calls without results |
| The first, second and third | `is_error: False`, and the three product codes | `is_error: False`, and `SKU-1: 12 in stock` | The same traceback as the row above |
| All four | `is_error: False`, and the three product codes | `is_error: False`, and `SKU-1: 12 in stock` | `is_error: True`, and a message that the call was declined; no traceback |

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code.
2. Fix the four faults in `buggy_client.py`. Change as little as you can.
3. Keep to these rules:
   - Do not edit `inventory_server.py`.
   - Do not edit `repro.py`, `fakes.py` or `warehouse_naming.py`.
   - The assistant must be able to use **both** of the server's tools. Hiding a tool from the model is not a fix.
   - No token value may be written in `buggy_client.py`.
   - Do not remove the approval prompt.
4. Prove each fix by running all three scenarios again and matching the table.
5. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.
6. One more question, to answer in writing: after your third fix, run `unset INVENTORY_API_TOKEN` and start the client again. What should a well-behaved client do, and what does yours do? Put the variable back afterwards.

**Note on symptom 2.** It appears only through `repro.py`; the plain `inventory_server.py` will not show it, so the optional real run below will not show symptom 2 at all.

**Optional, with a very small cost:** after fixing, run the real thing once. It needs `ANTHROPIC_API_KEY` in your environment.

```bash
uv run buggy_client.py "How many units of SKU-1 are in stock?"
```

The real run asks the approval question at your keyboard before the stock tool runs. Answer `y`. Run it a second time and answer `n` to see symptom 4 in the real API, if the fault is still there.

Then compare your work with `solution.md`.
