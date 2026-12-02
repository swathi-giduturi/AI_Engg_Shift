Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 5.5 Guided lab — an MCP client, one piece at a time

**What you build:** the lesson's client, grown in three pieces: connect, list and convert, call and return. You first drive your server by hand, with no model. Then you feed its tools into your 2.2 loop. On the way you cause four failures on purpose, so that you recognise each one later.

**Time:** about 90 minutes for steps 0 to 10, plus about 90 minutes for steps 11 to 20 (added 2026-11, deepening).

**Code quality:** learning prototype, not production.

**Cost — read this first.**

- Steps 0 to 7 are free. They start a server on your own machine and talk to it. No model is called and no API key is needed.
- Steps 8 to 10 call the Claude API, and that costs money. They make about 6 to 10 short requests in total, each with a small prompt. Expect a very small total. The content team did not check current prices, so we cannot give you a figure. Look at the pricing page linked from the official docs before you start, and watch the usage page of your account.
- Steps 11 to 20 (added 2026-11, deepening) are free. They use small local servers, stand-in objects and scripted fake answers. No model is called and no API key is needed.
- There is no mock route for steps 8 to 10 in this lab, because their purpose is to see a real model use your server. The exercise and the debug task both have a free offline route.

**The API is young.** This lab uses version 2 of the Python MCP SDK (`from mcp import Client`). Code from older blog posts that uses `ClientSession` is version 1. Do not mix the two.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. Use 3.11 or later.

   ```bash
   python3 --version
   ```

2. Create the project. These are the official tutorial's commands. `uv` is the project tool you installed in topic 5.3.

   ```bash
   uv init mcp-client
   cd mcp-client
   uv venv
   source .venv/bin/activate
   uv add mcp anthropic python-dotenv
   rm main.py
   touch client.py
   ```

   Keep the virtual environment activated for the whole lab. Every command below is run from inside the `mcp-client` folder.

3. Check the installed SDK version. It must be 2.0.0 or higher.

   ```bash
   uv run python -c "from importlib.metadata import version; print(version('mcp'))"
   ```

4. Set the environment variable `ANTHROPIC_API_KEY` in your shell, the way you learned in topic 1.6. You only need it from step 8 onward. **Do not create a `.env` file with your real key in it.** The tutorial offers a `.env` file as an option. This lab does not use it: the key is read from the environment, exactly as in 2.2.

5. Confirm the key is visible to Python, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

6. Choose the server you will connect to.

   - **Your own server from 5.3.** Find the absolute path to its `server.py` (run `pwd` in its folder). You will pass that path on the command line.
   - **The fallback, if your 5.3 server is not in a usable state.** Save the file below as `fallback_server.py` in the `mcp-client` folder. It is the ticket server from the 5.3 lesson, merged into one file. Nothing in it is new. The server-side imports (`MCPServer`, `ToolError`) and `mcp.run(transport="stdio")` come from the 5.3 sources (build-server and servers/handling-errors pages, listed in the 5.3 resources.md), not from this topic's sources.

   ```python
   """Ticket server from lesson 5.3, in one file. Fallback for the 5.5 lab. Learning prototype."""
   import asyncio
   import logging
   from typing import Annotated, Literal

   from mcp.server import MCPServer
   from mcp.server.mcpserver.exceptions import ToolError
   from pydantic import Field

   logger = logging.getLogger(__name__)  # logging writes to stderr, never use print()
   mcp = MCPServer("tickets")

   TICKETS = {  # synthetic data
       "T-1001": {"id": "T-1001", "title": "Login page is slow", "status": "open"},
       "T-1002": {"id": "T-1002", "title": "Export fails on big files", "status": "closed"},
       "T-1003": {"id": "T-1003", "title": "Typo on billing page", "status": "open"},
   }


   @mcp.tool()
   async def get_ticket(
       ticket_id: Annotated[str, Field(description="Ticket ID, for example T-1001.")],
   ) -> str:
       """Get one support ticket by its ID.

       Use this when the user names a specific ticket. If you do not know
       the ID, call search_tickets first.
       """
       await asyncio.sleep(0.1)  # stands in for a network delay
       if ticket_id not in TICKETS:
           raise ToolError(
               f"No ticket with ID {ticket_id!r}. IDs look like T-1001. "
               "Call search_tickets to find valid IDs."
           )
       ticket = TICKETS[ticket_id]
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
       await asyncio.sleep(0.1)
       found = [t for t in TICKETS.values() if t["status"] == status][:limit]
       if not found:
           return f"No {status} tickets."
       return "\n".join(f"{t['id']}: {t['title']} ({t['status']})" for t in found)


   if __name__ == "__main__":
       mcp.run(transport="stdio")
   ```

**You should see:** a Python version of 3.11 or higher, an install that finishes without errors, an `mcp` version of 2.0.0 or higher, and `key set` (or `key MISSING` if you plan to set it before step 8).

**Why:** the client needs the `mcp` package to speak the protocol and the `anthropic` package to call Claude. The server will be started by your client as a child program, using the `python` it finds on `PATH`. While your virtual environment is activated, that is this project's Python, which has `mcp` installed. So the 5.3 lesson's server can import what it needs. If your own 5.3 server imports a package that is not installed here, add it with `uv add <package>`.

**Names in this lab.** The expected outputs below use the tool names of the 5.3 lesson's ticket server: `get_ticket` and `search_tickets`. If your own server has other tools, your names, arguments and results will differ. Wherever a step uses `get_ticket` or a ticket ID, use one of your own tools and a value that fits it.

**Model ID.** The lab uses `claude-sonnet-5-5`, the same as 2.2. The tutorial uses `claude-haiku-5-5`, which you may use for cheaper practice. Both IDs were confirmed on the define-tools page on 2026-11-26. If the API still says the model is unknown, pick a current ID from the docs and change the `MODEL` line.

---

## Step 1 — Connect and list (free)

**Do this.** Put this in `client.py`.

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


async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    async with Client(server) as client:
        for tool in await list_all_tools(client):
            print(tool.name, "-", tool.description)
            print("   ", tool.input_schema)


asyncio.run(main())
```

Run it. Use the path to your own server, or the fallback:

```bash
uv run client.py fallback_server.py
```

**You should see:** one block per tool. For the ticket server, something close to this. The layout of the schema may differ.

```text
get_ticket - Get one support ticket by its ID. ...
    {'type': 'object', 'properties': {'ticket_id': {...}}, 'required': ['ticket_id']}
search_tickets - List support tickets that have the given status. ...
    {'type': 'object', 'properties': {'status': {...}, 'limit': {...}}, 'required': ['status']}
```

Then the script ends by itself.

**Why:** three things happened.

1. `StdioServerParameters(...)` only described the child program. Nothing started.
2. Entering `async with Client(server) as client` launched the server process and opened the connection.
3. `list_tools()` sent the wire message `tools/list`, and the server answered with its tool definitions.

Look at what came back. The name is your function name from 5.3. The description is your docstring. The schema was built from your type hints. In 2.2 you typed these three things by hand. Here the server sent them.

`list_all_tools` follows `next_cursor` until it is `None`. A small server sends everything in one page, so the loop runs once. You cannot see pagination with this server. The exercise tests it with a stand-in that sends two pages.

Note the field name: `tool.input_schema`. If you type `tool.inputSchema` you get an `AttributeError`. `inputSchema` is the name on the wire and in the TypeScript client.

---

## Step 2 — Give it a wrong path and read the failure (free)

**Do this.** Run the client with a server file that does not exist.

```bash
uv run client.py no_such_server.py
```

Read the error. Then run the server command directly, the way the client would:

```bash
python no_such_server.py
```

**You should see:** the first command ends with a traceback from inside the SDK, before any tool is listed. The official tutorial's Python troubleshooting list names `Connection closed` for a wrong server path. Your exact wording may differ. Write down what you got. The second command prints one clear line from Python saying it cannot open the file.

**Why:** the client launched `python no_such_server.py`. That child exited at once, so the connection closed before the client got an answer. The error you see in the client is about the connection, not about the file. That is why the fix is always the same first move: run the server command directly in a terminal and see whether it starts.

There is a second form of this failure. If the *command* is wrong (for example `command="pythn"`), the tutorial says you get `FileNotFoundError`, because the program itself is not on `PATH`. You can try that by editing the `command=` value, then put it back.

---

## Step 3 — See when the connection lives and dies (free)

**Do this.** Create a new file, `lifecycle.py`.

```python
import asyncio
import sys

from mcp import Client, StdioServerParameters


async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    client = Client(server)
    print("1. Client object built. No server process yet.")
    async with client as connected:
        print("2. Inside async with. The server process is running.")
        page = await connected.list_tools()
        print("3. Tools:", [tool.name for tool in page.tools])
    print("4. Block ended. The connection is closed.")
    try:
        await asyncio.wait_for(connected.list_tools(), timeout=5)
        print("5. The call worked. This is not expected.")
    except Exception as exc:
        print("5. After the block:", type(exc).__name__, exc)


asyncio.run(main())
```

Run it:

```bash
uv run lifecycle.py fallback_server.py
```

**You should see:** lines 1 to 4 in order, with your tool names on line 3. Then a line that starts `5. After the block:` followed by the name of an exception. The content team did not run this, so we cannot tell you which exception. Write it down.

**Why:** building `Client(server)` only selects the transport. The connection opens when you enter `async with`, and for stdio that is the moment the server process is launched. Leaving the block closes the connection. A `Client` cannot be reused after that. If you need a new connection, build a new `Client`.

The `asyncio.wait_for(..., timeout=5)` from topic 1.4 is there so that the script cannot hang if the dead client waits forever. A timeout also lands in the `except` branch.

This is common mistake 5. In real code it shows up when a helper function opens the connection, returns the `client` object, and the caller uses it after the helper's `async with` block has already ended.

---

## Step 4 — Call a tool by hand, with no model (free)

**Do this.** Create `call_direct.py`.

```python
import asyncio
import sys

from mcp import Client, StdioServerParameters


async def show(client, name, arguments):
    print(f"--- call_tool({name!r}, {arguments})")
    try:
        result = await client.call_tool(name, arguments)
    except Exception as exc:
        print("RAISED:", type(exc).__name__, exc)
        return
    print("is_error:          ", result.is_error)
    print("content:           ", result.content)
    print("structured_content:", result.structured_content)


async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    async with Client(server) as client:
        await show(client, "get_ticket", {"ticket_id": "T-1001"})
        await show(client, "get_ticket", {"ticket_id": "T-9999"})
        await show(client, "search_tickets", {"status": "open", "limit": 500})
        await show(client, "no_such_tool", {})


asyncio.run(main())
```

Run it:

```bash
uv run call_direct.py fallback_server.py
```

**You should see:** four blocks.

| Call | What to expect |
|---|---|
| `get_ticket` with `T-1001` | `is_error` is false. `content` is a list holding one text block with the ticket line. `structured_content` holds the same answer as JSON. The 5.3 lesson says a `str` return value is wrapped as `{"result": ...}` (source: the 5.3 servers/structured-output page; not covered by this topic's sources). |
| `get_ticket` with `T-9999` | **No `RAISED:` line.** `is_error` is `True`. `content` holds your `ToolError` message. `structured_content` is `None`. |
| `search_tickets` with `limit` 500 | **No `RAISED:` line.** `is_error` is `True`. `content` holds a validation message such as "Input should be less than or equal to 50". |
| `no_such_tool` | The SDK docs say an unknown tool name behaves the same way: a result with `is_error=True`. The specification lists an unknown tool as a protocol error, which would show as `RAISED:`. Write down which one you see. |

**Why:** this is the idea most people get wrong. A tool that fails does **not** raise an exception on the client. The call returns normally, with `is_error=True` and the message in `content`. The first failure came from your own code (Layer 2 in 5.3: the ticket does not exist). The second came from the SDK (Layer 1: the schema). On the client both look the same.

So a `try` / `except` around `call_tool` does not catch tool failures. You must read `result.is_error`. An exception, `MCPError`, is raised only for a protocol error, when the server answers with a JSON-RPC error object and no result.

The three fields have different readers. `content` is for the model. `structured_content` is for your application code. `is_error` is for both.

**Now find out which import works.** The lesson warned that two official pages disagree. Run both lines:

```bash
uv run python -c "from mcp_types import TextContent; print('mcp_types works')"
uv run python -c "from mcp.types import TextContent; print('mcp.types works')"
```

**You should see:** at least one of them prints its message. The other may end in `ModuleNotFoundError` or `ImportError`. Write down which one works with your installed version. You use it from step 7 onward, and in the exercise.

---

## Step 5 — The server does not get your environment (free)

**Do this.** Save this small server as `probe_server.py`. It uses only what 5.3 taught (build-server page, see the 5.3 resources.md). Its first tool returns the *names* of the environment variables the server process can see. It never returns a value.

```python
"""Probe server for the 5.5 lab. Learning prototype."""
import os

from mcp.server import MCPServer

mcp = MCPServer("probe")


@mcp.tool()
def show_env_names() -> str:
    """List the names of the environment variables this server process can see.

    Use this to check what the server was started with. It returns names
    only, one per line, and never returns a value.
    """
    return "\n".join(sorted(os.environ))


@mcp.tool()
def echo(text: str) -> str:
    """Return the given text unchanged.

    Use this to test that a call reaches the server. text is any short string.
    """
    return text


if __name__ == "__main__":
    mcp.run(transport="stdio")
```

Save this as `probe_client.py`.

```python
import asyncio
import os

from mcp import Client, StdioServerParameters


async def names_seen_by(server):
    async with Client(server) as client:
        result = await client.call_tool("show_env_names", {})
        return result.content[0].text.split("\n")


async def main():
    plain = StdioServerParameters(command="python", args=["probe_server.py"])
    names = await names_seen_by(plain)
    print("Without env=:", names)
    print("  LAB_SETTING visible?      ", "LAB_SETTING" in names)
    print("  ANTHROPIC_API_KEY visible?", "ANTHROPIC_API_KEY" in names)

    passed = StdioServerParameters(
        command="python",
        args=["probe_server.py"],
        env={"LAB_SETTING": os.environ["LAB_SETTING"]},
    )
    names = await names_seen_by(passed)
    print("With env=:   ", names)
    print("  LAB_SETTING visible?      ", "LAB_SETTING" in names)


asyncio.run(main())
```

Set a harmless variable in your shell and run the client:

```bash
export LAB_SETTING=hello
uv run probe_client.py
```

**You should see:** on macOS or Linux, the first list holds `HOME`, `LOGNAME`, `PATH`, `SHELL`, `TERM` and `USER`. There may be a few extra names that the system or Python adds. `LAB_SETTING visible?` is `False`, even though your shell has it. `ANTHROPIC_API_KEY visible?` is also `False`. In the second half, `LAB_SETTING visible?` is `True`.

**Why:** the stdio child process does not inherit your environment. It gets a minimal allow-list. Anything else must be passed through `env=` on `StdioServerParameters`. This is common mistake 2: the server works when its owner starts it by hand, in a shell that has the variable, and its tools fail when your client launches it.

Notice the good side of this rule. Your Anthropic key did not reach the server. A server gets only what you decide to hand it.

Notice also that `main` opened two connections, one after the other, each with its own `Client`. That is correct here, because the two servers are started with different settings. The first connection was closed before the second opened.

---

## Step 6 — Convert the tools, and meet a name Claude will not accept (free)

**Do this.** Open `client.py`. Keep the imports and `list_all_tools`. Add `import re` and `from types import SimpleNamespace` at the top. Replace `main` with this, and keep `asyncio.run(main())` as the last line.

The content team could not confirm that a version 2 `MCPServer` accepts a tool name with a dot. So this step does not ask a server for one. It builds a stand-in tool definition by hand, which is a fair test: your conversion code only sees the tool's `name`, `description` and `input_schema`, wherever they came from.

```python
CLAUDE_NAME = re.compile(r"^[a-zA-Z0-9_-]{1,128}$")


def to_anthropic_tools(mcp_tools):
    converted = []
    for tool in mcp_tools:
        if not CLAUDE_NAME.match(tool.name):
            raise ValueError(f"Rename this tool before sending it: {tool.name}")
        converted.append({
            "name": tool.name,
            "description": tool.description,
            "input_schema": tool.input_schema,
        })
    return converted


async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    async with Client(server) as client:
        for tool in to_anthropic_tools(await list_all_tools(client)):
            print(tool["name"], sorted(tool))

    # A stand-in for a server tool whose name has a dot. Built by hand, no server.
    dotted = SimpleNamespace(
        name="probe.echo",
        description="Stand-in for a tool whose name has a dot.",
        input_schema={"type": "object", "properties": {}},
    )
    try:
        to_anthropic_tools([dotted])
    except ValueError as exc:
        print("ValueError:", exc)
```

Run it against your ticket server.

```bash
uv run client.py fallback_server.py
```

**You should see:** one line per real tool, each with the three keys, then the stand-in being refused:

```text
get_ticket ['description', 'input_schema', 'name']
search_tickets ['description', 'input_schema', 'name']
ValueError: Rename this tool before sending it: probe.echo
```

**Why:** an MCP tool already has the three things an Anthropic tool definition needs. The conversion is one small dictionary, and the schema is passed through unchanged. Compare it with the `tools` list you typed by hand in 2.2. It has the same shape.

The trap is the name. MCP allows a dot in a tool name (the lesson says so; whether your SDK's server class lets you create one was not checked, which is why a stand-in is used here). Anthropic's rule, `^[a-zA-Z0-9_-]{1,128}$`, does not. The check stops the bad name on your side, with a clear message, before any request is sent. Without the check you would find out from a failed API request. This is common mistake 3.

Rejecting is one option. The other is to rename the tool for Claude and map the new name back to the real one when you call the server. You build that in the exercise.

---

## Step 7 — Turn one call into a `tool_result` (free)

**Do this.** In `client.py`, add the `TextContent` import that worked in step 4 to the top of the file:

```python
from mcp_types import TextContent   # or: from mcp.types import TextContent
```

Add this function below `to_anthropic_tools`.

```python
async def run_mcp_tool(client, block):
    try:
        result = await client.call_tool(block.name, block.input)
        text = "\n".join(b.text for b in result.content
                         if isinstance(b, TextContent))
        is_error = result.is_error
    except Exception as exc:
        text, is_error = f"Tool call failed: {exc}", True
    print(f"  ran {block.name}({block.input}) -> is_error={is_error}")
    return {"type": "tool_result", "tool_use_id": block.id,
            "content": text, "is_error": is_error}
```

Now test it without a model. A `tool_use` block from Claude has an `id`, a `name` and an `input`. You can build a stand-in with those three fields. Make sure `from types import SimpleNamespace` is in the imports (you added it in step 6), and replace `main` with this.

```python
async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    async with Client(server) as client:
        good = SimpleNamespace(id="toolu_test_1", name="get_ticket",
                               input={"ticket_id": "T-1001"})
        bad = SimpleNamespace(id="toolu_test_2", name="get_ticket",
                              input={"ticket_id": "T-9999"})
        print(await run_mcp_tool(client, good))
        print(await run_mcp_tool(client, bad))
```

Run it against the ticket server.

```bash
uv run client.py fallback_server.py
```

**You should see:** two trace lines and two dictionaries. The first has `'is_error': False` and the ticket line as `'content'`. The second has `'is_error': True` and your error message as `'content'`. Each has the `tool_use_id` you gave it.

**Why:** this function is the replacement for `run_tool` in your 2.2 loop. It does four things.

- It forwards the call to the server with `client.call_tool(block.name, block.input)`.
- It keeps only the `TextContent` blocks and joins them with newlines. Images and other block types are dropped by this code.
- It copies `result.is_error` into the `tool_result`. A failed tool did not raise. The flag is the only way Claude learns that the text is an error.
- Its `except` branch covers the cases that do raise, such as a protocol error. It keeps the 2.2 rule: every `tool_use` gets a `tool_result`.

You tested the whole "call and return" piece for free. That is worth remembering: most of a client can be tested with no model at all.

---

## Step 8 — Feed the tools into your 2.2 loop (small cost)

This step calls the Claude API.

**Do this.** Open your loop from 2.2 (`calendar_agent.py` or `triage_agent.py`) in a second window, to compare. If you do not have it, the code below is the fallback: it is the 2.2 loop with the two changes already made.

In `client.py`, add `import anthropic` to the imports. Remove the `SimpleNamespace` import. Replace `main` with all of this.

```python
claude = anthropic.Anthropic()   # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-sonnet-5-5"
MAX_TOKENS = 10000
MAX_TURNS = 10


async def run_agent(client, task):
    tools = to_anthropic_tools(await list_all_tools(client))          # change one
    messages = [{"role": "user", "content": task}]
    for turn in range(1, MAX_TURNS + 1):
        response = claude.messages.create(
            model=MODEL, max_tokens=MAX_TOKENS, tools=tools, messages=messages
        )
        print(f"turn {turn}: stop_reason={response.stop_reason}")
        if response.stop_reason != "tool_use":
            break
        tool_results = []
        for block in response.content:
            if block.type == "tool_use":
                tool_results.append(await run_mcp_tool(client, block))   # change two
        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})
    if response.stop_reason == "tool_use":
        print(f"[Stopped after {MAX_TURNS} tool-use turns]")
    return next((b.text for b in response.content if b.type == "text"), "")


async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    async with Client(server) as client:
        print(await run_agent(client, sys.argv[2]))
```

The last line of the file is still `asyncio.run(main())`. Run it with a task as the second argument:

```bash
uv run client.py fallback_server.py "Which support tickets are still open?"
```

**You should see:** something close to this. The number of turns and the wording can differ.

```text
turn 1: stop_reason=tool_use
  ran search_tickets({'status': 'open'}) -> is_error=False
turn 2: stop_reason=end_turn
Two tickets are open: T-1001 (Login page is slow) and T-1003 (Typo on billing page).
```

**Why:** compare this with your 2.2 file line by line. Only two lines changed.

1. `tools` is no longer a list you typed. It comes from the server, through `list_all_tools` and `to_anthropic_tools`.
2. `run_tool(block.name, block.input)` became `await run_mcp_tool(client, block)`. The server runs the tool, not a local function.

A third change is around the loop, not in it: the loop now lives inside `async def` and is started by `asyncio.run`, because `Client` is async.

Everything else is the 2.2 loop: the `messages` list, the `stop_reason` check, every `tool_use` block handled, the assistant message replayed exactly as returned, ONE user message with all the results, the same tools on every request, and the turn cap.

Two names to keep apart: `client` is the MCP client, and `claude` is the Anthropic client. In 2.2 the Anthropic one was called `client`.

`MAX_TOKENS` is 10000, not the 1024 of 2.2. This is the tutorial's value. The model thinks adaptively unless told otherwise, and `max_tokens` caps thinking plus the reply, so it leaves room for both.

**If it fails**, read the exception raised by `claude.messages.create` (from the `anthropic` package). The cause, such as an invalid key or no credits, is in its message. The MCP side is not involved.

---

## Step 9 — A failing tool, seen through the loop (small cost)

**Do this.** Ask about a ticket that does not exist.

```bash
uv run client.py fallback_server.py "What is the status of ticket T-9999?"
```

**You should see:** a trace line that ends `-> is_error=True`. The script does not crash. The model may call `search_tickets` next, because your error message told it to. The final answer says that T-9999 does not exist, and may list the tickets that do.

**Why:** follow the error message on its journey. You wrote it in 5.3, inside `raise ToolError(...)`. The server put it in a normal result with `isError: true`. Your client read `result.is_error` and copied it into the `tool_result`. Claude read the text, saw the flag, and corrected itself. The specification says clients SHOULD give tool execution errors to the model, so that it can do exactly this.

A good error message on the server and a forwarded flag on the client are two halves of one behaviour. You have now written both.

---

## Step 10 — One connection, several tasks (small cost)

**Do this.** Replace `main` once more, so that every argument after the server path is a task.

```python
async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    async with Client(server) as client:
        for task in sys.argv[2:]:
            print("=== task:", task)
            try:
                print(await run_agent(client, task))
            except Exception as exc:
                print("This task failed:", type(exc).__name__)
```

Run it with two tasks:

```bash
uv run client.py fallback_server.py "Which tickets are closed?" "In one sentence, what is a support ticket?"
```

**You should see:** two `=== task:` sections. The first has a tool call. The second most likely has `turn 1: stop_reason=end_turn` and no `ran ...` line, because the question needs no tool.

**Why:** both tasks ran inside ONE `async with` block, so the server process was launched once. Each stdio connection launches a process. Opening a new connection for every question is slow and wasteful. This is common mistake 6.

The `try` / `except` around one task follows a rule from the tutorial's Rust section: report a single query's error without ending the whole session. It prints only the exception type, not its text, so that nothing sensitive from an error body lands on the screen by accident. `async with` closes the connection even when a task fails.

Each task starts with a fresh `messages` list, so the second task does not remember the first. That is the right behaviour for separate tasks.

---

## Steps 11 to 20: closing the gaps (added 2026-11, deepening)

These steps match lesson parts 4 to 10 and sections 3.8 to 3.16. They are all free and need no API key. Each step is a separate file, so they do not disturb your `client.py`. Work from the `mcp-client` folder with the virtual environment active. Where a step says "write it down", the content team could not confirm the behaviour from the docs, so your own run is the evidence.

---

## Step 11 — Two servers, one name: build the routing table (free) (added 2026-11, deepening)

**Do this.** Create four files.

`helpers.py`, the pagination loop from step 1, so the new files can import it:

```python
async def list_all_tools(client):
    tools, cursor = [], None
    while True:
        page = await client.list_tools(cursor=cursor)
        tools.extend(page.tools)
        if page.next_cursor is None:
            return tools
        cursor = page.next_cursor
```

`server_a.py`:

```python
"""Tiny server A for the 5.5 lab. Synthetic data. Learning prototype."""
from mcp.server import MCPServer

mcp = MCPServer("tickets")


@mcp.tool()
def search(query: str) -> str:
    """Search support tickets. query is a short word, for example login."""
    return f"tickets server: 1 hit for {query!r}"


if __name__ == "__main__":
    mcp.run(transport="stdio")
```

`server_b.py` is the same with two changes: `MCPServer("web")`, and the return text `f"web server: 1 hit for {query!r}"`, and the docstring `"""Search the web. query is a short word."""`.

`s11_routing.py`:

```python
import asyncio
import re
from types import SimpleNamespace

from mcp import Client, StdioServerParameters

from helpers import list_all_tools

SAFE = re.compile(r"[^a-zA-Z0-9_-]")


def build_routes(tools_by_server):
    claude_tools, routes = [], {}
    for key, tools in tools_by_server.items():
        for tool in tools:
            claude_name = SAFE.sub("_", f"{key}__{tool.name}")[:128]
            if claude_name in routes:
                raise ValueError(f"Name collision after cleaning: {claude_name}")
            routes[claude_name] = (key, tool.name)
            claude_tools.append({"name": claude_name,
                                 "description": tool.description,
                                 "input_schema": tool.input_schema})
    return claude_tools, routes


async def call_routed(clients, routes, block):
    if block.name not in routes:
        raise ValueError(f"Unknown tool name from the model: {block.name}")
    key, original = routes[block.name]
    return await clients[key].call_tool(original, block.input)


async def main():
    a = StdioServerParameters(command="python", args=["server_a.py"])
    b = StdioServerParameters(command="python", args=["server_b.py"])
    async with Client(a) as ca, Client(b) as cb:
        clients = {"tk": ca, "web": cb}
        listed = {k: await list_all_tools(c) for k, c in clients.items()}
        claude_tools, routes = build_routes(listed)
        print(routes)
        print([t["name"] for t in claude_tools])
        for name in routes:
            block = SimpleNamespace(id="toolu_t", name=name, input={"query": "login"})
            result = await call_routed(clients, routes, block)
            print(name, "->", result.content[0].text)
        try:
            await call_routed(clients, routes,
                              SimpleNamespace(id="x", name="search", input={}))
        except ValueError as exc:
            print("ValueError:", exc)

    # Two different names that clean to the same string. No server needed.
    one = SimpleNamespace(name="x.y", description="d", input_schema={})
    two = SimpleNamespace(name="x_y", description="d", input_schema={})
    try:
        build_routes({"k": [one, two]})
    except ValueError as exc:
        print("ValueError:", exc)


asyncio.run(main())
```

Run it:

```bash
uv run s11_routing.py
```

**You should see:**

```text
{'tk__search': ('tk', 'search'), 'web__search': ('web', 'search')}
['tk__search', 'web__search']
tk__search -> tickets server: 1 hit for 'login'
web__search -> web server: 1 hit for 'login'
ValueError: Unknown tool name from the model: search
ValueError: Name collision after cleaning: k__x_y
```

**Why:** both servers offer `search`, and both calls worked, each reaching its own server. Three different strings are involved: the name Claude sees (`web__search`), the server key you chose (`web`), and the real name sent on the wire (`search`). `routes` is the only link between them. The bare name `search` is refused because it is not in the table. The last line shows why the collision check runs after cleaning: `x.y` and `x_y` are different MCP names that become one Claude name. If you remove the check, the second tool silently replaces the first in `routes`. That is common mistake 13.

**Now the SDK helper.** Create `s11_group.py`:

```python
import asyncio

from mcp import ClientSessionGroup, StdioServerParameters
from mcp.types import Implementation

A = StdioServerParameters(command="python", args=["server_a.py"])
B = StdioServerParameters(command="python", args=["server_b.py"])


def claude_safe(name: str, server_info: Implementation) -> str:
    return f"{server_info.name}__{name}"


async def collide():
    try:
        async with ClientSessionGroup() as group:
            await group.connect_to_server(A)
            await group.connect_to_server(B)
    except Exception as exc:
        if hasattr(exc, "exceptions"):          # an anyio wrapper: unwrap one level
            exc = exc.exceptions[0]
        print("no hook:", type(exc).__name__, exc)


async def with_hook():
    async with ClientSessionGroup(component_name_hook=claude_safe) as group:
        await group.connect_to_server(A)
        await group.connect_to_server(B)
        print("keys:", sorted(group.tools))
        print("wire name behind web__search:", group.tools["web__search"].name)
        result = await group.call_tool("web__search", {"query": "login"})
        print(result.structured_content)


asyncio.run(collide())
asyncio.run(with_hook())
```

```bash
uv run s11_group.py
```

**You should see:** the docs give the collision message as `{'search'} already exist in group tools.`, raised as `MCPError`. Your wording may differ a little. Then:

```text
no hook: MCPError {'search'} already exist in group tools.
keys: ['tickets__search', 'web__search']
wire name behind web__search: search
{'result': "web server: 1 hit for 'login'"}
```

The last line has the shape you saw in step 4 for a `str` return (`{"result": ...}`). If yours differs, write down what you got.

**Why:** the hook ran on every name from every server, and its return value became the dictionary key. Only the key changed: the name behind it is still `search`, which is what goes to the server (common mistake 14). The group did the routing for you. It did not make the name Claude-safe on its own: the `__` separator is our choice, and `server_info.name` is whatever each server called itself, which the specification says not to rely on for uniqueness. Your own table (the first half of this step) lets you choose the key.

---

## Step 12 — Map every kind of result block (free) (added 2026-11, deepening)

**Do this.** Create `s12_content.py`. Use the `TextContent` import that worked in step 4.

```python
import json
from types import SimpleNamespace

from mcp.types import TextContent   # or: from mcp_types import TextContent


def to_claude_content(result):
    parts = []
    for b in result.content:
        kind = getattr(b, "type", None)
        if isinstance(b, TextContent):
            parts.append({"type": "text", "text": b.text})
        elif kind == "image":
            parts.append({"type": "image", "source": {
                "type": "base64", "media_type": b.mime_type, "data": b.data}})
        elif kind == "resource_link":
            parts.append({"type": "text", "text": f"[resource link] {b.uri}"})
        elif kind == "audio":
            parts.append({"type": "text", "text": "[audio omitted: Claude has no audio block]"})
        else:
            parts.append({"type": "text", "text": f"[{kind} block not shown]"})
    return parts or [{"type": "text", "text": "(the tool returned no content)"}]


def cap(parts, limit=40):
    out = []
    for p in parts:
        if p["type"] == "text" and len(p["text"]) > limit:
            p = {"type": "text",
                 "text": p["text"][:limit] + f"... [truncated, {len(p['text'])} characters in total]"}
        out.append(p)
    return out


def build_user_message(tool_results, note=None):
    content = list(tool_results)
    if note:
        content.append({"type": "text", "text": note})   # text goes AFTER the results
    return {"role": "user", "content": content}


mixed = SimpleNamespace(is_error=False, content=[
    TextContent(type="text", text="Report ready."),
    SimpleNamespace(type="image", data="aGVsbG8=", mime_type="image/png"),
    SimpleNamespace(type="resource_link", uri="file:///reports/q3.pdf"),
    SimpleNamespace(type="audio", data="AAAA", mime_type="audio/wav"),
    SimpleNamespace(type="resource"),
])
for part in to_claude_content(mixed):
    print(part)

print(to_claude_content(SimpleNamespace(is_error=False, content=[])))
print(cap([{"type": "text", "text": "abcdefghij" * 10}]))

results = [
    {"type": "tool_result", "tool_use_id": "toolu_a", "content": to_claude_content(mixed), "is_error": False},
    {"type": "tool_result", "tool_use_id": "toolu_b", "content": "ok", "is_error": False},
]
message = build_user_message(results, note="Please answer in one sentence.")
print([b["type"] for b in message["content"]])
```

```bash
uv run s12_content.py
```

**You should see:**

```text
{'type': 'text', 'text': 'Report ready.'}
{'type': 'image', 'source': {'type': 'base64', 'media_type': 'image/png', 'data': 'aGVsbG8='}}
{'type': 'text', 'text': '[resource link] file:///reports/q3.pdf'}
{'type': 'text', 'text': '[audio omitted: Claude has no audio block]'}
{'type': 'text', 'text': '[resource block not shown]'}
[{'type': 'text', 'text': '(the tool returned no content)'}]
[{'type': 'text', 'text': 'abcdefghijabcdefghijabcdefghijabcdefghij... [truncated, 100 characters in total]'}]
['tool_result', 'tool_result', 'text']
```

**Why:** Claude's `tool_result` can hold text, image, document and search_result blocks, so each MCP block kind needs a decision: text and image map directly; a resource link becomes a line with its URI; audio has no Claude block, so the stand-in says it was left out; anything unknown is named, not silently dropped. An empty result still gets one sentence, so the model never receives nothing. The bare `Client` has no size guard, so `cap` is yours to write. The last line shows the ordering rule: all `tool_result` blocks first, any text after. Putting text first, or skipping a result, gives the "tool_use ids were found without tool_result blocks immediately after" error (common mistake 16).

**Caution: these block objects are stand-ins.** The lesson could not confirm the Python attribute names `mime_type`, `uri` and `type` on real result blocks. Check the real class:

```bash
uv run python -c "from mcp.types import ImageContent; print(sorted(ImageContent.model_fields))"
```

Write down the field names you see. If `mime_type` is not among them, change `b.mime_type` in your code before you rely on it with a real server.

---

## Step 13 — Validate `structured_content` yourself (free) (added 2026-11, deepening)

**Do this.** Add the validator, then create `s13_validate.py`.

```bash
uv add jsonschema
```

```python
from types import SimpleNamespace

from jsonschema import Draft202012Validator

SCHEMA = {"type": "object",
          "properties": {"count": {"type": "integer"}},
          "required": ["count"]}


def check_structured(tool, result):
    if tool.output_schema is None or result.is_error:
        return None
    if result.structured_content is None:
        return "The tool declares an output schema but returned no structured content."
    problems = list(Draft202012Validator(tool.output_schema)
                    .iter_errors(result.structured_content))
    if problems:
        return f"Structured content does not match the output schema ({len(problems)} problems)."
    return None


def to_tool_result(tool, result, tool_use_id):
    problem = check_structured(tool, result)
    if problem:
        return {"type": "tool_result", "tool_use_id": tool_use_id,
                "content": problem, "is_error": True}
    return {"type": "tool_result", "tool_use_id": tool_use_id,
            "content": "ok", "is_error": result.is_error}


tool = SimpleNamespace(name="count_open", output_schema=SCHEMA)
plain = SimpleNamespace(name="echo", output_schema=None)


def res(structured, is_error=False):
    return SimpleNamespace(structured_content=structured, is_error=is_error)


print("good payload:   ", check_structured(tool, res({"count": 3})))
print("no payload:     ", check_structured(tool, res(None)))
print("wrong type:     ", check_structured(tool, res({"count": "SECRET-three"})))
print("no schema:      ", check_structured(plain, res({"anything": 1})))
print("tool failed:    ", check_structured(tool, res(None, is_error=True)))
print(to_tool_result(tool, res({"count": "SECRET-three"}), "toolu_x"))
```

```bash
uv run s13_validate.py
```

**You should see:**

```text
good payload:    None
no payload:      The tool declares an output schema but returned no structured content.
wrong type:      Structured content does not match the output schema (1 problems).
no schema:       None
tool failed:     None
{'type': 'tool_result', 'tool_use_id': 'toolu_x', 'content': 'Structured content does not match the output schema (1 problems).', 'is_error': True}
```

**Why:** the specification says the server MUST return conforming `structuredContent` and the client SHOULD validate it. No SDK validation call was found in the pages the content team read, so this is code you write. Two details matter. A failed tool is not validated: on error `structured_content` is `None`, and that is not a schema problem. And the message sent to the model is short and never contains the bad payload: look for `SECRET-three` in the last line and you will not find it. Whether a mismatch should set `is_error` or only be logged is a design decision. This lab chooses `is_error`, and you should be able to say why you would choose otherwise.

---

## Step 14 — Answer a server's question: the MRTR loop (free, with stand-ins) (added 2026-11, deepening)

The content team did not find a working server that returns `input_required`, so this step cannot use a real one. It does two things you can run: it calls a real elicitation callback by hand, and it runs the manual retry loop against a stand-in session that follows the rules in the lesson. It proves your understanding of the rules, not the SDK's behaviour. Treat the stand-in's behaviour as the rules from the specification, nothing more.

**Do this.** Create `s14_input_required.py`.

```python
import asyncio
from types import SimpleNamespace

from mcp.types import ElicitResult

ANSWERS = iter(["decline", "accept"])      # a fake user: no first, then yes


async def on_elicit(context, params):
    action = next(ANSWERS, "cancel")
    print(f"  server asks ({params.mode}): "
          f"{params.message if params.mode == 'form' else params.url}")
    if action == "accept" and params.mode == "form":
        return ElicitResult(action="accept", content={"confirm": True})
    return ElicitResult(action=action)


# ---- stand-ins for the session side (not the SDK) ----
class NeedsInput:
    def __init__(self, input_requests, request_state):
        self.input_requests = input_requests
        self.request_state = request_state


class Done:
    def __init__(self, text):
        self.content, self.is_error = [SimpleNamespace(text=text)], False


class FakeSession:
    """The server wants a yes or no. It protects its state: a changed state is refused."""

    def __init__(self, always_ask=False):
        self.calls, self.always_ask = [], always_ask

    async def call_tool(self, name, arguments=None, *, input_responses=None,
                        request_state=None, allow_input_required=False):
        self.calls.append((name, arguments, input_responses, request_state))
        if self.always_ask or input_responses is None:
            return NeedsInput({"confirm": {"message": "Close T-1001?"}}, "opaque-state-123")
        if request_state != "opaque-state-123":
            raise RuntimeError("Invalid or expired requestState")
        if input_responses["confirm"]["action"] == "accept":
            return Done("closed")
        return Done("not closed: the user declined")


async def manual_loop(session, name, arguments, answer, max_rounds=10, tamper=False):
    responses, state = None, None
    for _ in range(max_rounds):
        result = await session.call_tool(name, arguments, input_responses=responses,
                                         request_state=state, allow_input_required=True)
        if not isinstance(result, NeedsInput):
            return result
        responses = {key: await answer(key, req) for key, req in result.input_requests.items()}
        state = result.request_state
        if tamper:
            state = state.upper()                 # NEVER do this
    raise RuntimeError(f"Still asked for input after {max_rounds} rounds.")


async def fake_answer(key, request):
    params = SimpleNamespace(mode="form", message=request["message"], requested_schema={})
    result = await on_elicit(None, params)
    return {"action": result.action}


async def main():
    global ANSWERS
    print("1. the callback, called by hand")
    for _ in range(3):
        result = await on_elicit(None, SimpleNamespace(
            mode="form", message="Close T-1001?", requested_schema={}))
        print("  ->", result.action, result.content if result.action == "accept" else "")

    for label, answers in (("decline", ["decline"]), ("accept", ["accept"])):
        print(f"2. manual loop, user says {label}")
        ANSWERS = iter(answers)
        session = FakeSession()
        done = await manual_loop(session, "close_ticket", {"ticket_id": "T-1001"}, fake_answer)
        print("  result:", done.content[0].text)
        print("  calls:", len(session.calls), "| retry state:", session.calls[1][3],
              "| retry keys:", sorted(session.calls[1][2]))

    print("3. a tampered requestState")
    ANSWERS = iter(["accept"])
    try:
        await manual_loop(FakeSession(), "close_ticket", {"ticket_id": "T-1001"},
                          fake_answer, tamper=True)
    except RuntimeError as exc:
        print("  RuntimeError:", exc)

    print("4. a server that never stops asking")
    ANSWERS = iter(["accept"] * 10)
    try:
        await manual_loop(FakeSession(always_ask=True), "close_ticket", {"ticket_id": "T-1001"},
                          fake_answer, max_rounds=3)
    except RuntimeError as exc:
        print("  RuntimeError:", exc)


asyncio.run(main())
```

```bash
uv run s14_input_required.py
```

**You should see:**

```text
1. the callback, called by hand
  server asks (form): Close T-1001?
  -> decline 
  server asks (form): Close T-1001?
  -> accept {'confirm': True}
  server asks (form): Close T-1001?
  -> cancel 
2. manual loop, user says decline
  server asks (form): Close T-1001?
  result: not closed: the user declined
  calls: 2 | retry state: opaque-state-123 | retry keys: ['confirm']
2. manual loop, user says accept
  server asks (form): Close T-1001?
  result: closed
  calls: 2 | retry state: opaque-state-123 | retry keys: ['confirm']
3. a tampered requestState
  server asks (form): Close T-1001?
  RuntimeError: Invalid or expired requestState
4. a server that never stops asking
  server asks (form): Close T-1001?
  server asks (form): Close T-1001?
  server asks (form): Close T-1001?
  RuntimeError: Still asked for input after 3 rounds.
```

**Why:** read what the loop does, against the lesson (section 3.11). It calls the same tool with the same arguments every round. It passes `input_responses` with the same keys as `input_requests`. It passes `request_state` through exactly as received, and the stand-in server refuses the upper-cased copy, the way a real server would refuse an altered one with `-32602`. It stops after a fixed number of rounds, as `input_required_max_rounds` (default 10) does. Decline and cancel are different answers from accept: the tool ran with a no, and the model should hear that. The callback you wrote is the real kind: registering it as `Client(..., elicitation_callback=on_elicit)` is what declares the capability. In `mode="auto"` the SDK runs this loop for you, and `call_tool` returns only the final result. With no callback registered, the SDK raises `MCPError` "Elicitation not supported" (common mistake 19).

**Mind the limits.** The real SDK type that signals "input required" is `InputRequiredResult`. The SDK multi-round-trip page (https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/) shows the import as `from mcp.types import InputRequiredResult`. The content team has not run it, so confirm it in your installed version: `uv run python -c "from mcp.types import InputRequiredResult; print(InputRequiredResult)"`. This lab uses the stand-in `NeedsInput` only because the fake session cannot return the real class. Against a real session, write the test as `isinstance`:

```python
from mcp.types import InputRequiredResult

if not isinstance(result, InputRequiredResult):      # real SDK type
    return result
# the stand-in form used in this step: if not isinstance(result, NeedsInput)
# the attribute form, which also works but is weaker: if not hasattr(result, "input_requests")
```

`isinstance` is the better choice in real code: an attribute test would also match any other object that happens to carry an `input_requests` field. The trailing space after `decline` and `cancel` in the output is the empty second print argument.

---

## Step 15 — Timeouts that actually fire (free) (added 2026-11, deepening)

**Do this.** Create `slow_server.py`:

```python
"""A tool that waits. For timeout tests. Learning prototype."""
import asyncio

from mcp.server import MCPServer

mcp = MCPServer("slow")


@mcp.tool()
async def slow(seconds: float) -> str:
    """Wait for the given number of seconds, then say done. Use this to test timeouts."""
    await asyncio.sleep(seconds)
    return "done"


if __name__ == "__main__":
    mcp.run(transport="stdio")
```

Create `s15_timeouts.py`:

```python
import asyncio
import time

from mcp import Client, StdioServerParameters

SERVER = StdioServerParameters(command="python", args=["slow_server.py"])


async def outer_timeout():
    async with Client(SERVER) as client:
        started = time.monotonic()
        try:
            async with asyncio.timeout(1):
                await client.call_tool("slow", {"seconds": 5})
        except TimeoutError:
            print(f"A: outer asyncio.timeout fired after about {time.monotonic() - started:.1f} s")


async def call_timeout():
    async with Client(SERVER) as client:
        started = time.monotonic()
        try:
            async with asyncio.timeout(4):                  # safety net only
                await client.call_tool("slow", {"seconds": 5}, read_timeout_seconds=1)
            print("B: no timeout at all (unexpected)")
        except Exception as exc:
            print(f"B: after about {time.monotonic() - started:.1f} s got "
                  f"{type(exc).__name__}: {exc}")


async def fast_call():
    async with Client(SERVER) as client:
        result = await client.call_tool("slow", {"seconds": 0.1}, read_timeout_seconds=1)
        print("C:", result.content[0].text)


asyncio.run(outer_timeout())
asyncio.run(call_timeout())
asyncio.run(fast_call())
```

```bash
uv run s15_timeouts.py
```

**You should see:** line A and line C exactly as below. Line B is the one to write down.

```text
A: outer asyncio.timeout fired after about 1.0 s
B: after about 1.0 s got <ExceptionType>: <message>
C: done
```

If line B says "after about 4.0 s got TimeoutError", then `read_timeout_seconds` did not stop the wait in your version. Write that down too. If the script hangs for more than 10 seconds, press Ctrl-C and write that down.

**Why:** two different clocks. A is your own `asyncio.timeout`, from topic 1.4: you cancel the waiting task. B is the SDK's per-call limit, `read_timeout_seconds`. The docs name the parameter and say giving up means "cancelling the task that awaits `call_tool`, or letting its `read_timeout_seconds` run out", but they do not name the exception, which is why you record it. That is why the lesson's `guarded_call` catches `Exception` and sets a second, longer outer cap. C shows that a call inside its limit is untouched. On stdio, when a call is abandoned, the specification says the client MUST send `notifications/cancelled` with the request id, and that it SHOULD ignore a late response. You cannot see that on the screen, but the server stops waiting only if its handler learns of the cancel.

Keep the three clocks apart (lesson 3.14): the call limit you just tested, the HTTP transport timeout (Step 20), and the Anthropic client timeout, which has its own default.

---

## Step 16 — An approval gate and an audit log (free) (added 2026-11, deepening)

**Do this.** Create `s16_guard.py`. It talks to your real ticket server (`fallback_server.py` or your own). The human's answer is passed in as a function, so the step needs no keyboard. In the lesson's `guarded_call` that argument is `input`.

```python
import asyncio
import json
import sys
import time
from types import SimpleNamespace

from mcp import Client, StdioServerParameters
from mcp.types import TextContent   # or: from mcp_types import TextContent

ALLOW = {"tk__get_ticket", "tk__search_tickets"}
CONFIRM = {"tk__close_ticket"}          # our own list, not the server's hints
SECRET_KEYS = {"token", "password", "api_key", "authorization"}


def redact(args):
    return {k: ("***" if k.lower() in SECRET_KEYS else v) for k, v in args.items()}


async def guarded_call(clients, routes, block, ask=input, timeout_s=5.0):
    key, original = routes.get(block.name, (None, None))
    denied = None
    if key is None or block.name not in ALLOW | CONFIRM:
        denied = f"Tool {block.name} is not allowed. Allowed: {sorted(ALLOW | CONFIRM)}."
    elif block.name in CONFIRM and ask(
            f"Run {block.name} with arguments {sorted(block.input)}? [y/N] ").strip().lower() != "y":
        denied = "The user declined this call. Do not retry. Ask the user what to do."
    started, text, is_error = time.monotonic(), denied, True
    if denied is None:
        try:
            async with asyncio.timeout(timeout_s + 5):        # outer cap
                result = await clients[key].call_tool(
                    original, block.input, read_timeout_seconds=timeout_s)
            text = "\n".join(b.text for b in result.content if isinstance(b, TextContent))
            is_error = result.is_error
        except Exception as exc:
            text = f"Tool call failed ({type(exc).__name__}). Check the arguments."
    record = {"ts": time.time(), "server": key, "tool": original,
              "args": redact(block.input), "seconds": round(time.monotonic() - started, 3),
              "is_error": is_error, "denied": denied is not None}
    print("AUDIT", json.dumps(record))      # the lesson writes to stderr; stdout here keeps the order readable
    return {"type": "tool_result", "tool_use_id": block.id, "content": text, "is_error": is_error}


async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    routes = {"tk__get_ticket": ("tk", "get_ticket"),
              "tk__search_tickets": ("tk", "search_tickets"),
              "tk__close_ticket": ("tk", "close_ticket")}
    said_no = lambda prompt: "n"
    async with Client(server) as client:
        clients = {"tk": client}
        tests = [
            SimpleNamespace(id="t1", name="tk__get_ticket", input={"ticket_id": "T-1001"}),
            SimpleNamespace(id="t2", name="tk__delete_all", input={"everything": True}),
            SimpleNamespace(id="t3", name="tk__close_ticket", input={"ticket_id": "T-1001"}),
        ]
        for block in tests:
            out = await guarded_call(clients, routes, block, ask=said_no)
            print("->", out["is_error"], out["content"])
    print(redact({"ticket_id": "T-1001", "token": "abc"}))


asyncio.run(main())
```

```bash
uv run s16_guard.py fallback_server.py
```

**You should see:** `ts` and `seconds` will differ.

```text
AUDIT {"ts": 1790000000.1, "server": "tk", "tool": "get_ticket", "args": {"ticket_id": "T-1001"}, "seconds": 0.11, "is_error": false, "denied": false}
-> False T-1001: Login page is slow (status: open)
AUDIT {"ts": 1790000000.2, "server": null, "tool": null, "args": {"everything": true}, "seconds": 0.0, "is_error": true, "denied": true}
-> True Tool tk__delete_all is not allowed. Allowed: ['tk__close_ticket', 'tk__get_ticket', 'tk__search_tickets'].
AUDIT {"ts": 1790000000.3, "server": "tk", "tool": "close_ticket", "args": {"ticket_id": "T-1001"}, "seconds": 0.0, "is_error": true, "denied": true}
-> True The user declined this call. Do not retry. Ask the user what to do.
{'ticket_id': 'T-1001', 'token': '***'}
```

**Why:** each call produced exactly one audit line, including the two denied ones, and each returned a normal `tool_result` with `is_error: True`. The 2.2 rule holds even for a denial: every `tool_use` gets a `tool_result`. A denial that returned nothing would break the next request (common mistake 16). The messages say what to do next, as Anthropic advises: "do not retry" stops a loop. The confirm list is yours, because the `destructiveHint` annotation is untrusted on a server you do not own. The prompt shows argument names, not values, and the audit line shows redacted values. `close_ticket` does not exist on this server and was never called, because the human said no. If you answer "y", the server will report an unknown tool; write down whether that is a result with `is_error` or an exception (you saw this in step 4).

**Try one change.** Make `said_no` return `"y"` and run again. Note the difference in the third audit line.

---

## Step 17 — See the blocking model call (free) (added 2026-11, deepening)

**Do this.** Create `s17_blocking.py`. It does not call Claude. A sleep stands in for the model call: `time.sleep` blocks like the synchronous `Anthropic()` client does, and `asyncio.sleep` yields like `await AsyncAnthropic()...` does.

```python
import asyncio
import time


async def ticker(gaps):
    last = time.monotonic()
    for _ in range(8):
        await asyncio.sleep(0.5)
        now = time.monotonic()
        gaps.append(now - last)
        last = now


async def sync_model_call():
    time.sleep(2.0)            # like claude.messages.create(...) with the sync client


async def async_model_call():
    await asyncio.sleep(2.0)   # like await claude.messages.create(...) with AsyncAnthropic


async def trial(label, model_call):
    gaps = []
    task = asyncio.create_task(ticker(gaps))
    await asyncio.sleep(0.6)
    await model_call()
    await task
    print(f"{label}: longest gap between ticks {max(gaps):.1f} s")


async def main():
    await trial("sync call ", sync_model_call)
    await trial("async call", async_model_call)


asyncio.run(main())
```

```bash
uv run s17_blocking.py
```

**You should see:** about these numbers. The first can be 2.1 or 2.2.

```text
sync call : longest gap between ticks 2.1 s
async call: longest gap between ticks 0.5 s
```

**Why:** the ticker should tick every 0.5 seconds. While the synchronous call ran, nothing else on the event loop could run, so one gap grew to about the length of the call. In a real client, the ticker would be your `client.listen` loop, a timeout, or a second task. They all freeze while Claude is thinking. With the async call the ticker keeps its rhythm. The real fix is `from anthropic import AsyncAnthropic`, `claude = AsyncAnthropic()` and `response = await claude.messages.create(...)`: the same arguments, the same interface, with `await` in front. This is common mistake 21.

---

## Step 18 — A live tool list and the cache (free) (added 2026-11, deepening)

**Part A, the design, with stand-ins.** The real `client.listen(...)` needs a server that changes its tools, which the content team could not set up. This part tests the part you design: swapping the tool list safely while a loop is reading it. Create `s18_live_list.py`.

```python
import asyncio


class ToolsListChanged:
    def __init__(self, new_tools, slow=False):
        self.new_tools, self.slow = new_tools, slow


async def watch(queue, state, lock, gate):
    while True:
        event = await queue.get()
        if isinstance(event, ToolsListChanged):
            if event.slow:
                await gate.wait()           # stands in for a slow list_tools() call
            fresh = list(event.new_tools)   # build the new list first ...
            async with lock:                # ... then swap it in
                state["tools"] = fresh
        queue.task_done()


async def snapshot(state, lock):
    async with lock:
        return list(state["tools"])


async def main():
    state = {"tools": ["get_ticket", "search_tickets"]}
    lock, queue, gate = asyncio.Lock(), asyncio.Queue(), asyncio.Event()
    watcher = asyncio.create_task(watch(queue, state, lock, gate))

    print("turn 1:", await snapshot(state, lock))
    queue.put_nowait(ToolsListChanged(["get_ticket", "search_tickets", "close_ticket"]))
    await queue.join()
    print("turn 2:", await snapshot(state, lock))

    queue.put_nowait(ToolsListChanged(["get_ticket", "close_ticket"], slow=True))
    await asyncio.sleep(0.1)
    print("turn 3 (rebuild still running):", await snapshot(state, lock))
    gate.set()
    await queue.join()
    print("turn 4:", await snapshot(state, lock))

    watcher.cancel()
    await asyncio.gather(watcher, return_exceptions=True)


asyncio.run(main())
```

```bash
uv run s18_live_list.py
```

**You should see:**

```text
turn 1: ['get_ticket', 'search_tickets']
turn 2: ['get_ticket', 'search_tickets', 'close_ticket']
turn 3 (rebuild still running): ['get_ticket', 'search_tickets', 'close_ticket']
turn 4: ['get_ticket', 'close_ticket']
```

**Why:** turn 3 ran while a slow rebuild was still in progress and saw the previous complete list, never a half-built one. The rebuild happens outside the lock and only the swap is locked. The loop takes one snapshot per model turn. In the real client, `watch` reads events from `async for event in sub` instead of a queue, and the rebuild is `to_anthropic_tools(await list_all_tools(client))`. Note the limit: a changed list also invalidates a Messages API prompt cache that includes the tools.

**Part B, the real SDK, partly exploratory.** Create `s18_sdk.py`:

```python
import asyncio
import sys

from mcp import Client, StdioServerParameters


async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    async with Client(server) as client:
        for mode in ("use", "refresh", "bypass"):
            page = await client.list_tools(cache_mode=mode)
            print(mode, [t.name for t in page.tools])
        try:
            async with asyncio.timeout(3):
                async with client.listen(tools_list_changed=True) as sub:
                    print("listening; honored:", sub.honored)
        except Exception as exc:
            print("listen failed:", type(exc).__name__, exc)


asyncio.run(main())
```

```bash
uv run s18_sdk.py fallback_server.py
```

**You should see:** the first three lines, one per `cache_mode`, with the same names each time:

```text
use ['get_ticket', 'search_tickets']
refresh ['get_ticket', 'search_tickets']
bypass ['get_ticket', 'search_tickets']
```

The fourth line is the one to write down. Per the docs the possible outcomes are: it enters and prints what the server honours, or it fails with `ListenNotSupportedError` (the connection predates 2026), `MCPError` (the server does not serve the method), or `TimeoutError` (no acknowledgment). A failure inside `asyncio.timeout` may arrive wrapped in an `ExceptionGroup`.

**Why:** all three cache modes return the same names here because this server sends no caching hints, and `default_ttl_ms` defaults to 0, so nothing is cached. The modes only differ when a result is cached: `"use"` serves a fresh entry, `"refresh"` fetches and replaces it, `"bypass"` makes a round trip and leaves the cache alone. You can see the difference in time only against a server that sends `ttlMs`. After a `ToolsListChanged` event, a stale list can still appear for a short time, because eviction is eventual. Use `cache_mode="refresh"` on the first page when you need the new list at once.

---

## Step 19 — Resources and prompts from the client (free) (added 2026-11, deepening)

**Do this.** Create `s19_explore.py`:

```python
import asyncio
import sys

from mcp import Client, StdioServerParameters


async def try_call(label, make):
    try:
        print(label, "->", await make())
    except Exception as exc:
        print(label, "RAISED", type(exc).__name__, exc)


def as_document_block(text):
    return {"type": "document",
            "source": {"type": "text", "media_type": "text/plain", "data": text}}


async def main():
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    async with Client(server) as client:
        await try_call("resources", client.list_resources)
        await try_call("templates", client.list_resource_templates)
        await try_call("prompts", client.list_prompts)
    print(as_document_block("Opening hours: 9 to 5."))


asyncio.run(main())
```

```bash
uv run s19_explore.py fallback_server.py
```

**You should see:** the last line exactly:

```text
{'type': 'document', 'source': {'type': 'text', 'media_type': 'text/plain', 'data': 'Opening hours: 9 to 5.'}}
```

The three lines above it depend on the server. The ticket server offers no resources or prompts. The docs do not say what a `list_*` call returns for a capability a server does not have, so write down whether you got empty lists or a raised `MCPError`.

**If your 5.3 server does offer a resource or a prompt:** take a real URI from the list and call `await client.read_resource("<uri>")`, then print `type(item).__name__` for each item in `.contents`. For a prompt, call `await client.get_prompt("<name>", {"<arg>": "<string value>"})` and print `.messages`. Print whole objects first and build on the field names you actually see.

**Why:** the same `Client` that lists tools lists resources (`list_resources` for concrete ones, `list_resource_templates` for URI templates) and prompts, and reads them with `read_resource` and `get_prompt`. Nothing here is chosen by the model: your application decides which resource to read and how to show it to Claude. The last line is one way to present text: a `document` block in the user message, using the shape Claude accepts.

---

## Step 20 — Choose your client, and the HTTP timeout trap (free) (added 2026-11, deepening)

**Part A, on paper.** For each task, pick the Messages API connector, the Agent SDK, or your own client. Write one sentence naming the fact that decides it. Then check against lesson section 7.

1. Claude should use a read-only search tool on a server that your company hosts at a public `https://` address. No other features are needed.
2. Claude should use your local stdio ticket server, read one resource from it, and ask a human before closing a ticket.
3. You want Claude Code's agent loop and its permission system, with your server attached as an option.

**You should see (check yourself):** 1 is the connector: it is tools-only and needs a public `https://` server, and both hold here. 2 is your own client: the connector cannot reach a local stdio server and offers no resources, and you need your own approval step. 3 is the Agent SDK: it gives you Claude Code's loop, permissions and tool search, and you give up your own loop. If you chose differently, name the fact from the lesson that you weighed.

**Part B, the HTTP trap, no server needed.** Create `s20_http.py`:

```python
import httpx2
from mcp.client.streamable_http import streamable_http_client

try:
    streamable_http_client("http://localhost:8000/mcp", headers={"Authorization": "Bearer x"})
except TypeError as exc:
    print("TypeError:", exc)

http = httpx2.AsyncClient(
    headers={"Authorization": "Bearer placeholder-not-a-secret"},
    timeout=httpx2.Timeout(30.0, read=300.0),
)
transport = streamable_http_client("http://localhost:8000/mcp", http_client=http)
print("built a transport:", transport is not None)
```

```bash
uv run s20_http.py
```

**You should see:**

```text
TypeError: streamable_http_client() got an unexpected keyword argument 'headers'
built a transport: True
```

(The file never opens a connection, so nothing is sent. If you see a warning about an unclosed client at exit, it comes from this shortcut. In real code the `httpx2` client is yours to close: use `async with http:`.)

**Why:** headers and timeouts do not go on `streamable_http_client`. They go on an `httpx2.AsyncClient` that you pass as `http_client=`. A client built without a timeout falls back to httpx2's 5-second default, which cuts off long tool calls, so give it something like `httpx2.Timeout(30.0, read=300.0)`. This is common mistake 15. Nothing connects in this step, because the transport only connects inside `async with Client(transport)`. Use a placeholder, never a real token, in any file.

---

## Finish

1. Keep the `mcp-client` folder. The exercise and the debug task use the same environment, and the module 5 lab asks for your own client.
2. Leave the virtual environment with `deactivate` when you stop for the day.
3. Answer the "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`. Questions 1 to 3 go with steps 0 to 10. Questions 4 to 8 go with steps 11 to 20.

**Things you wrote down — check that you have all four**

- [ ] The error you got for a wrong server path (step 2).
- [ ] The exception you got when using a client after its block ended (step 3).
- [ ] What an unknown tool name does in your SDK version: an `is_error` result, or a raised exception (step 4).
- [ ] Which `TextContent` import works with your installed `mcp` (step 4).

**Checklist — you have seen each of these with your own eyes**

- [ ] A tool list that came from the server, with `name`, `description` and `input_schema`.
- [ ] A failed tool call that returned normally with `is_error=True` and did not raise.
- [ ] A server process that could not see a variable from your shell until you passed it through `env=`.
- [ ] A stand-in tool name with a dot stopped by your own check.
- [ ] A `tool_result` dictionary built from a real server answer, with no model involved.
- [ ] Your 2.2 loop finishing a task with tools it did not define.
- [ ] A tool error forwarded to Claude, and Claude recovering.
- [ ] Two tasks served by one connection.

**Added with steps 11 to 20 (added 2026-11, deepening) — things to write down**

- [ ] The exact `ClientSessionGroup` collision message you got (step 11).
- [ ] The real field names on `ImageContent` (step 12).
- [ ] The exception type, if any, that `read_timeout_seconds` raised, and how long it took (step 15).
- [ ] What `list_resources` and `list_prompts` did on a server that offers neither, and what `listen` did (steps 18 and 19).

**Added with steps 11 to 20 — checklist**

- [ ] Two servers with the same tool name, both reachable through one routing table, and a collision caught after cleaning.
- [ ] A result with image, audio and a resource link turned into Claude-safe blocks, never empty, with `tool_result` blocks first.
- [ ] A structured payload rejected by your own validator, with a short message that does not contain the payload.
- [ ] The retry loop for a server's question, with the state echoed unchanged and a round cap.
- [ ] Both timeout styles tested against a tool that sleeps.
- [ ] A denied call and an approved path, each with one audit line and a `tool_result`.
- [ ] A blocking call freezing a ticker, and the same ticker running free with an async call.
- [ ] A tool-list swap that no turn can see half done.
