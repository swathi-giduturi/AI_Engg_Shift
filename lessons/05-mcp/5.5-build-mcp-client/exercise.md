Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`fakes.py`, `check_offline.py`, and `check_plus.py` in Part B, added 2026-11, deepening) and the outputs stated for them.

# 5.5 Solo exercise — a guarded bridge between your loop and an MCP server

Build this from a blank file. Do not copy your lab file and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 2 hours.

**Cost.** Checks 1 to 4 use scripted stand-ins and cost nothing. Check 5 starts a real server on your machine and makes no model call, so it is free too. Check 6 makes two real runs, each 1 to 4 short requests to Claude. That is a very small cost, but the content team did not check current prices, so look at the pricing page in the official docs.

**Before you start.** Work in the lab's `mcp-client` folder with its virtual environment activated (`source .venv/bin/activate`). Your file imports `mcp` and `anthropic` at the top, so both packages must be installed even for the free checks. The free checks do not need an API key.

---

## Goal

The lab client rejects a server whose tool names Claude will not accept. It waits for ever on a slow tool. It says nothing when a tool returns only an image. A real client cannot behave like that.

You will write `bridge.py`: one module that sits between a hand-written agent loop and one MCP server. It does the lesson's three pieces — connect, list and convert, call and return — and adds the guards the lesson describes in sections 3.5, 6 and 8:

- it **renames** tools for Claude and maps each name back to the real one;
- it puts a **timeout** on every tool call;
- it turns **every** outcome of a call into a `tool_result`, so the loop never breaks;
- it prints one **trace line** per call.

The server is your own 5.3 server, or the fallback server from the lab. All data is synthetic.

---

## Requirements

### R1. Module layout

`bridge.py` must expose these names, because the check script imports them.

| Name | What it is |
|---|---|
| `TextContent` | Imported **by name** at the top of the file, from whichever path worked in lab step 4. The check script swaps this name for a stand-in class, so your code must use `isinstance(block, TextContent)` and nothing else to recognise text blocks. |
| `MAX_TURNS` | Integer. Use 6. The most requests to Claude in one run. |
| `TOOL_TIMEOUT_S` | Number. Use 5. The default time limit for one tool call, in seconds. |
| `list_all_tools(client)` | `async`. Returns a list of every tool the server offers, across all pages. |
| `build_tool_map(mcp_tools, prefix)` | Plain function. Returns a pair: `(anthropic_tools, name_map)`. |
| `call_mcp_tool(client, name_map, block, timeout_s=TOOL_TIMEOUT_S)` | `async`. Runs one `tool_use` block on the server and returns one `tool_result` dictionary. It never raises. |
| `run_agent(client, claude, task, prefix)` | `async`. Runs the loop for one task and returns a string. `client` is the MCP client. `claude` is the Anthropic client. Both are passed in. |

Two rules for the file as a whole:

- Do not create `anthropic.Anthropic()` or open a connection when the file is imported. Do both only under `if __name__ == "__main__":`. The check script imports your file with no API key set.
- `claude.messages.create(...)` is called with keyword arguments `model`, `max_tokens`, `tools` and `messages`, as in the lab.

### R2. `list_all_tools`

- Ask for the first page with no cursor (`None`).
- Keep asking with the `next_cursor` you were given, until `next_cursor is None`.
- Return the tools in the order the server sent them.

### R3. `build_tool_map`

For each MCP tool, build the name Claude will see:

```text
<prefix>__<tool name with every dot replaced by an underscore>
```

With prefix `tk`, the tool `get_ticket` becomes `tk__get_ticket`, and the tool `ticket.close` becomes `tk__ticket_close`.

- `anthropic_tools` is a list of dictionaries with exactly three keys: `name` (the new name), `description` and `input_schema`. The description and the schema are passed through unchanged.
- `name_map` is a dictionary from each new name to the real MCP name, for example `{"tk__ticket_close": "ticket.close"}`.
- If a new name does not match Anthropic's rule `^[a-zA-Z0-9_-]{1,128}$`, raise `ValueError`. The message names the tool.
- If two tools end up with the same new name, raise `ValueError`. The message names the tool. Do not let one silently replace the other.

### R4. `call_mcp_tool`

`block` is a `tool_use` block: it has `id`, `name` and `input`. `block.name` is the name Claude used, which is the *new* name.

The function always returns a dictionary with exactly these four keys:

```python
{"type": "tool_result", "tool_use_id": block.id, "content": <a string>, "is_error": <True or False>}
```

| Situation | What to return |
|---|---|
| `block.name` is not in `name_map` | `is_error` true. The content says the tool is unknown and lists the names that exist. **Do not call the server.** |
| The server answers | Call the server with the **real** name and `block.input`. `content` is the text of every `TextContent` block, joined with newlines. `is_error` is the server's own flag, as a `bool`. |
| The server answers, but no block is a `TextContent` | `content` is a short sentence that says no text came back and how many blocks were dropped. Never an empty string. `is_error` is still the server's own flag. |
| The call takes longer than `timeout_s` seconds | Stop waiting. `is_error` true. The content says how long you waited and what to do next. |
| The call raises any other exception | `is_error` true. The content says the call failed. |

After every call, print one trace line with: the name Claude used, the real name, the **names** of the arguments (not their values), the duration in milliseconds and the `is_error` flag.

### R5. `run_agent`

- Call `list_all_tools` and `build_tool_map` once, at the start of the run. Not once per turn.
- The loop is hand-written, in the shape of your 2.2 loop. No framework.
- Send the converted tools on every request.
- Handle every `tool_use` block of a response with `call_mcp_tool`. Put all the results in ONE user message, straight after the assistant message.
- Append the assistant message with `response.content` unchanged.
- Never make more than `MAX_TURNS` requests in one run.

The start of the returned string tells the caller how the run ended.

| How the run ended | Returned string |
|---|---|
| `end_turn` | The model's final text, nothing added |
| `MAX_TURNS` requests were made and the model still wanted tools | Starts with `[stopped` |
| Any other stop reason | Starts with `[stopped` and contains the stop reason |

### R6. Running it as a script

```bash
uv run bridge.py <path/to/server.py> <prefix>             # lists the tools, makes no model call
uv run bridge.py <path/to/server.py> <prefix> "<task>"    # runs the agent
```

- Open ONE connection with `async with Client(...)` and do everything inside it.
- With two arguments: print one line per tool in the form `new_name -> real_name`, then exit.
- With three arguments: create `anthropic.Anthropic()`, run the task, print the returned string.
- With fewer than two arguments: exit with a usage message.

---

## Constraints

- Only the Python standard library, the `mcp` package and the `anthropic` package.
- Version 2 of the SDK only: `from mcp import Client, StdioServerParameters`. No `ClientSession`.
- The API key comes from the `ANTHROPIC_API_KEY` environment variable. It never appears in a file, in a print, or in an error message.
- Trace lines print argument names, never argument values.
- Do not edit the server to make the client's job easier.
- Use the model ID from the lab.

---

## How to check it works

### Check kit, part 1 — `fakes.py`

This is test scaffolding, not part of your answer. Copy it into the `mcp-client` folder. It holds two scripted stand-ins: one for the MCP `Client` and one for the Anthropic client. Each copies a few rules of the real thing, and checks less than the real thing does.

```python
"""Scripted stand-ins for the MCP Client and the Anthropic client. Costs nothing.
Test scaffolding only."""
import asyncio
import re
from types import SimpleNamespace

NAME_RULE = re.compile(r"^[a-zA-Z0-9_-]{1,128}$")


# ---------- stand-in for the MCP side ----------

class FakeText:
    """Stands in for TextContent."""

    def __init__(self, value):
        self.type = "text"
        self.text = value


class FakeImage:
    """Stands in for a non-text block. It has no .text attribute."""

    def __init__(self):
        self.type = "image"


def tool(name, description="A synthetic tool. It does nothing real."):
    return SimpleNamespace(name=name, title=None, description=description,
                           input_schema={"type": "object", "properties": {}})


def result(*blocks, is_error=False):
    return SimpleNamespace(content=list(blocks), structured_content=None,
                           is_error=is_error)


class FakeMCPClient:
    """pages: a list of pages, each a list of tools.
    results: real tool name -> the result to return."""

    def __init__(self, pages, results=None, delay=0, raises=None):
        self.pages = pages
        self.results = results or {}
        self.delay = delay
        self.raises = raises
        self.list_calls = []   # the cursor received by each list_tools call
        self.tool_calls = []   # (name, arguments) for each call_tool call

    async def list_tools(self, cursor=None):
        self.list_calls.append(cursor)
        index = 0 if cursor is None else int(cursor)
        next_cursor = str(index + 1) if index + 1 < len(self.pages) else None
        return SimpleNamespace(tools=list(self.pages[index]), next_cursor=next_cursor)

    async def call_tool(self, name, arguments=None):
        self.tool_calls.append((name, arguments))
        if self.delay:
            await asyncio.sleep(self.delay)
        if self.raises is not None:
            raise self.raises
        if name not in self.results:
            return result(FakeText(f"Unknown tool: {name}"), is_error=True)
        return self.results[name]


# ---------- stand-in for the Anthropic side ----------

def text(value):
    return SimpleNamespace(type="text", text=value)


def call(call_id, name, **tool_input):
    return SimpleNamespace(type="tool_use", id=call_id, name=name, input=tool_input)


def reply(stop_reason, *blocks):
    return SimpleNamespace(stop_reason=stop_reason, content=list(blocks))


class FakeMessages:
    def __init__(self, script, repeat_last):
        self.script = list(script)
        self.repeat_last = repeat_last
        self.calls = 0
        self.tools_sent = []      # the tool names sent with each request
        self.last_messages = None

    def create(self, **kwargs):
        if self.calls >= 50:
            raise RuntimeError(
                "Simulated runaway: 50 model calls in one run. "
                "With the real API this would still be spending money."
            )
        tools = kwargs.get("tools") or []
        for definition in tools:
            if not NAME_RULE.match(definition["name"]):
                raise RuntimeError(
                    f"Simulated 400: tool name {definition['name']!r} does not match "
                    "^[a-zA-Z0-9_-]{1,128}$"
                )
        messages = kwargs["messages"]
        self._check_tool_results(messages)
        self.tools_sent.append([definition["name"] for definition in tools])
        self.last_messages = list(messages)  # a snapshot, so later appends do not change it
        index = self.calls
        if self.repeat_last:
            index = min(index, len(self.script) - 1)
        self.calls += 1
        step = self.script[index]
        # A step may be a ready reply, or a function that builds one from the tools sent.
        return step(tools) if callable(step) else step

    def _check_tool_results(self, messages):
        for position, message in enumerate(messages):
            if message["role"] not in ("user", "assistant"):
                raise RuntimeError(f"Simulated 400: there is no role {message['role']!r}")
            if message["role"] != "assistant" or isinstance(message["content"], str):
                continue
            wanted = [b.id for b in message["content"]
                      if getattr(b, "type", None) == "tool_use"]
            if not wanted:
                continue
            answered = []
            if position + 1 < len(messages):
                following = messages[position + 1]["content"]
                if not isinstance(following, str):
                    answered = [b.get("tool_use_id") for b in following
                                if isinstance(b, dict) and b.get("type") == "tool_result"]
            missing = [i for i in wanted if i not in answered]
            if missing:
                raise RuntimeError(
                    "Simulated 400: tool_use ids were found without tool_result "
                    "blocks immediately after: " + ", ".join(missing)
                )


class FakeClaude:
    def __init__(self, script, repeat_last=False):
        self.messages = FakeMessages(script, repeat_last)
```

### Check kit, part 2 — `check_offline.py`

Copy this into the same folder too.

```python
"""Offline checks for bridge.py. No server, no API calls, no cost."""
import asyncio
import time

import bridge
from fakes import (FakeClaude, FakeImage, FakeMCPClient, FakeText,
                   call, reply, result, text, tool)

# The fakes are not real TextContent objects. Swap the name your module uses,
# so that isinstance(block, TextContent) recognises FakeText.
bridge.TextContent = FakeText


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def run(coroutine):
    return asyncio.run(coroutine)


def raises_value_error(mcp_tools):
    """Return the ValueError message, or None if nothing was raised."""
    try:
        bridge.build_tool_map(mcp_tools, "tk")
    except ValueError as exc:
        return str(exc)
    return None


TICKET_LINE = "T-1001: Login page is slow (status: open)"
OK = result(FakeText(TICKET_LINE))

# --- Check 1: listing, across pages ---
mcp = FakeMCPClient(pages=[[tool("get_ticket"), tool("search_tickets")],
                           [tool("ticket.close")]])
tools = run(bridge.list_all_tools(mcp))
check("1a all three tools, from two pages, in order",
      [t.name for t in tools] == ["get_ticket", "search_tickets", "ticket.close"])
check("1b first request had no cursor, second used the cursor it was given",
      mcp.list_calls == [None, "1"])

# --- Check 2: converting and renaming ---
converted, name_map = bridge.build_tool_map(tools, "tk")
check("2a new names carry the prefix, and the dot is gone",
      [t["name"] for t in converted]
      == ["tk__get_ticket", "tk__search_tickets", "tk__ticket_close"])
check("2b each definition has exactly name, description, input_schema",
      all(sorted(t) == ["description", "input_schema", "name"] for t in converted))
check("2c description and schema passed through unchanged",
      all(c["description"] == t.description and c["input_schema"] == t.input_schema
          for c, t in zip(converted, tools)))
check("2d the map leads back to the real names",
      name_map == {"tk__get_ticket": "get_ticket",
                   "tk__search_tickets": "search_tickets",
                   "tk__ticket_close": "ticket.close"})
message = raises_value_error([tool("ticket.close"), tool("ticket_close")])
check("2e two tools with the same new name are rejected, and the message names the tool",
      message is not None and "ticket" in message)
message = raises_value_error([tool("get ticket")])
check("2f a name Claude would not accept is rejected, and the message names the tool",
      message is not None and "get ticket" in message)
check("2g a new name over 128 characters is rejected",
      raises_value_error([tool("a" * 127)]) is not None)

# --- Check 3: one call, every outcome ---
name_map = {"tk__get_ticket": "get_ticket", "tk__ticket_close": "ticket.close"}

mcp = FakeMCPClient([[]], results={"get_ticket": OK})
out = run(bridge.call_mcp_tool(
    mcp, name_map, call("toolu_1", "tk__get_ticket", ticket_id="T-1001")))
check("3a the server got the real name and the input",
      mcp.tool_calls == [("get_ticket", {"ticket_id": "T-1001"})])
check("3b a tool_result with exactly four keys and the right values",
      out == {"type": "tool_result", "tool_use_id": "toolu_1",
              "content": TICKET_LINE, "is_error": False})

mcp = FakeMCPClient([[]], results={"ticket.close": result(FakeText("T-1001 closed"))})
out = run(bridge.call_mcp_tool(
    mcp, name_map, call("toolu_2", "tk__ticket_close", ticket_id="T-1001")))
check("3c a renamed tool is called by its real, dotted name",
      mcp.tool_calls == [("ticket.close", {"ticket_id": "T-1001"})]
      and out.get("content") == "T-1001 closed")

failed = result(FakeText("get_ticket: No ticket with ID 'T-9999'."), is_error=True)
mcp = FakeMCPClient([[]], results={"get_ticket": failed})
out = run(bridge.call_mcp_tool(
    mcp, name_map, call("toolu_3", "tk__get_ticket", ticket_id="T-9999")))
check("3d a failed tool: the server's flag and message are forwarded",
      out.get("is_error") is True and "T-9999" in out.get("content", ""))

mixed = result(FakeText("line one"), FakeImage(), FakeText("line two"))
mcp = FakeMCPClient([[]], results={"get_ticket": mixed})
out = run(bridge.call_mcp_tool(
    mcp, name_map, call("toolu_4", "tk__get_ticket", ticket_id="T-1001")))
check("3e text blocks joined with a newline, the image dropped",
      out.get("content") == "line one\nline two" and out.get("is_error") is False)

mcp = FakeMCPClient([[]], results={"get_ticket": result(FakeImage())})
out = run(bridge.call_mcp_tool(
    mcp, name_map, call("toolu_5", "tk__get_ticket", ticket_id="T-1001")))
check("3f no text at all: the content says so and is not empty",
      isinstance(out.get("content"), str) and out["content"].strip() != ""
      and out.get("is_error") is False)

mcp = FakeMCPClient([[]], results={"get_ticket": OK})
out = run(bridge.call_mcp_tool(mcp, name_map, call("toolu_6", "tk__delete_everything")))
check("3g an unknown name: an error result, and the server was not called",
      out.get("is_error") is True and out.get("tool_use_id") == "toolu_6"
      and mcp.tool_calls == [])

mcp = FakeMCPClient([[]], results={"get_ticket": OK}, delay=0.5)
started = time.monotonic()
out = run(bridge.call_mcp_tool(
    mcp, name_map, call("toolu_7", "tk__get_ticket", ticket_id="T-1001"),
    timeout_s=0.05))
elapsed = time.monotonic() - started
check("3h a slow call is cut off at the timeout and reported as an error",
      out.get("is_error") is True and out.get("tool_use_id") == "toolu_7"
      and elapsed < 0.4)

mcp = FakeMCPClient([[]], raises=RuntimeError("the server returned a JSON-RPC error"))
out = run(bridge.call_mcp_tool(
    mcp, name_map, call("toolu_8", "tk__get_ticket", ticket_id="T-1001")))
check("3i a raised exception becomes an error result",
      out.get("is_error") is True and out.get("tool_use_id") == "toolu_8"
      and isinstance(out.get("content"), str))

# --- Check 4: the loop ---
# 4a: two calls in one turn, tools spread over two pages, then the answer
mcp = FakeMCPClient(pages=[[tool("get_ticket")], [tool("search_tickets")]],
                    results={"get_ticket": OK,
                             "search_tickets": result(FakeText(TICKET_LINE))})
claude = FakeClaude([
    reply("tool_use", text("Checking."),
          call("toolu_1", "tk__get_ticket", ticket_id="T-1001"),
          call("toolu_2", "tk__search_tickets", status="open")),
    reply("end_turn", text("T-1001 is open.")),
])
answer = run(bridge.run_agent(mcp, claude, "scripted task", "tk"))
check("4a returns the final text", answer == "T-1001 is open.")
check("4a made exactly 2 requests", claude.messages.calls == 2)
check("4a sent both converted tools on every request",
      claude.messages.tools_sent == [["tk__get_ticket", "tk__search_tickets"]] * 2)
check("4a listed the server's tools once per run, not once per turn",
      mcp.list_calls == [None, "1"])
check("4a two tool_use blocks got two tool_results in one message",
      len(claude.messages.last_messages) == 3
      and len(claude.messages.last_messages[2]["content"]) == 2)
check("4a the server received both calls under their real names",
      [name for name, _ in mcp.tool_calls] == ["get_ticket", "search_tickets"])

# 4b: a tool that fails on the server
mcp = FakeMCPClient(pages=[[tool("get_ticket")]], results={"get_ticket": failed})
claude = FakeClaude([
    reply("tool_use", call("toolu_1", "tk__get_ticket", ticket_id="T-9999")),
    reply("end_turn", text("There is no ticket T-9999.")),
])
answer = run(bridge.run_agent(mcp, claude, "scripted task", "tk"))
block = claude.messages.last_messages[2]["content"][0]
check("4b the loop survived and returned the final text",
      answer == "There is no ticket T-9999.")
check("4b the failure went back as is_error with the right id",
      block.get("is_error") is True and block.get("tool_use_id") == "toolu_1")

# 4c: a model that never stops asking for tools
mcp = FakeMCPClient(pages=[[tool("get_ticket")]], results={"get_ticket": OK})
claude = FakeClaude([
    reply("tool_use", call("toolu_1", "tk__get_ticket", ticket_id="T-1001")),
], repeat_last=True)
answer = run(bridge.run_agent(mcp, claude, "scripted task", "tk"))
check("4c stopped at MAX_TURNS requests", claude.messages.calls == bridge.MAX_TURNS)
check("4c says it stopped", answer.startswith("[stopped"))

# 4d: a stop reason that is not a finished answer
mcp = FakeMCPClient(pages=[[tool("get_ticket")]])
claude = FakeClaude([reply("max_tokens", text("The ticket is"))])
answer = run(bridge.run_agent(mcp, claude, "scripted task", "tk"))
check("4d max_tokens is reported as stopped, with the reason",
      answer.startswith("[stopped") and "max_tokens" in answer)
```

Run it:

```bash
uv run check_offline.py
```

**Pass mark for checks 1 to 4:** every line starts with `PASS`. Your own trace lines appear between them. That is expected.

If the script crashes instead, read the last line of the traceback:

- `Simulated 400: tool name ... does not match ...` means a name went to the model without being renamed.
- `Simulated 400: tool_use ids were found without tool_result blocks ...` means a `tool_use` block did not get its `tool_result`.
- `Simulated runaway: 50 model calls ...` means nothing stopped your loop.
- A traceback that starts inside `call_mcp_tool` means the function raised. It must never raise.
- `AttributeError: 'FakeImage' object has no attribute 'text'` means you read `.text` from a block without checking that it is a `TextContent`.

**How the swap works.** The stand-ins are not real `TextContent` objects. So the check script replaces the name `TextContent` inside your module with the stand-in class `FakeText`. Your `isinstance(block, TextContent)` then looks up that name at the moment it runs and finds the stand-in. This is why R1 asks you to import `TextContent` by name and to use it in an `isinstance` check.

### Check 5 — a real server, no model (free)

Run the listing mode against a real server. Use your own 5.3 server, or the lab's `fallback_server.py`. Then run it against the lab's `probe_server.py`.

The content team could not confirm that an SDK server accepts a tool name with a dot, so this check does not depend on one. The dotted-name behaviour (`ticket.close`) is already proved by checks 2a, 2d and 3c, which use a stand-in client.

```bash
uv run bridge.py fallback_server.py tk
uv run bridge.py probe_server.py probe
```

Expected for the ticket server:

```text
tk__get_ticket -> get_ticket
tk__search_tickets -> search_tickets
```

Expected for the probe server: two lines, `probe__show_env_names -> show_env_names` and `probe__echo -> echo`. No `ValueError`. If your own server does have a tool with a dot, its line should show the dot replaced by an underscore on the left.

If the import of `TextContent` fails here, you picked the wrong one of the two paths. Use the one that worked in lab step 4.

### Check 6 — two real runs (small cost)

The model's wording will differ from run to run. The facts should not. The examples use the ticket server. With your own server, use a task that fits your tools, and one that makes a tool fail.

```bash
uv run bridge.py fallback_server.py tk "Which support tickets are still open?"
```

Expected: at least one trace line for `tk__search_tickets`, showing the real name `search_tickets`, argument names only, a duration, and `is_error=False`. The answer names T-1001 and T-1003.

```bash
uv run bridge.py fallback_server.py tk "What is the status of ticket T-9999?"
```

Expected: a trace line for `tk__get_ticket` with `is_error=True`. No crash. The answer says the ticket does not exist. The model may call `tk__search_tickets` as well.

Look at your trace lines. If a ticket ID or any other argument value is printed, R4 is not met.

### Then do Part B before you grade

Part A is complete when checks 1 to 6 pass. Part B (below) is a second file and a second check script. Do it, then grade both parts with `rubric.md`.

---

## Part B — a guarded dispatcher for several servers (added 2026-11, deepening)

**Time:** about 2 more hours. **Cost:** none. Every check is offline, with stand-ins. No model, no server, no API key.

**Before you start.** `uv add jsonschema` in the `mcp-client` folder.

### Goal

Part A guards one server. Part B writes the pieces a real client needs when it faces several servers and results that are not plain text. You write `bridge_plus.py`, from a blank file, with five groups of functions:

1. map every result block into Claude `tool_result` content;
2. validate structured results against the tool's output schema;
3. build a routing table across servers;
4. dispatch a call through an allowlist, a human approval, a timeout and an audit log;
5. drive the retry loop for a server that asks for input.

The data is synthetic. Do not copy lab files and rename things. The lab shows one way to do some of these. Here the shapes are different, and the checks are stricter.

### Requirements

`bridge_plus.py` must expose these names, because the check script imports them.

| Name | What it is |
|---|---|
| `TextContent` | Imported **by name** at the top, from the path that worked in lab step 4. The check script swaps it for a stand-in. Recognise text blocks with `isinstance(block, TextContent)` only. |
| `Draft202012Validator` | Imported **by name** at the top, from `jsonschema`. The check script swaps it for a counting wrapper (B2h, B2i). |
| `MAX_RESULT_CHARS` | Integer. Use 2000. |
| `to_claude_content(result, max_chars=MAX_RESULT_CHARS)` | Plain function. Returns a list of Claude content blocks (dictionaries). |
| `check_structured(tool, result)` | Plain function. Returns `None` or a short message string. |
| `build_routes(tools_by_server)` | Plain function. Returns `(claude_tools, routes)`. |
| `guarded_call(clients, routes, block, policy, ask, audit)` | `async`. Returns one `tool_result` dictionary. Never raises. |
| `build_user_message(tool_results, note=None)` | Plain function. Returns one user message dictionary. |
| `run_input_required(session, name, arguments, answer, max_rounds=10)` | `async`. Returns the final result. |

Do not open a connection or create `anthropic.Anthropic()` at import time. Python 3.11 or later (you use `asyncio.timeout`).

**B1. `to_claude_content`.** `result.content` is a list of blocks. Return one Claude block per input block, in order:

| Block (stand-in has these attributes) | Output |
|---|---|
| text (`isinstance(block, TextContent)`) | `{"type": "text", "text": ...}`. A text longer than `max_chars` is cut to `max_chars` characters and ends with a marker that contains the word `truncated` and the original length |
| `type == "image"`, with `data` and `mime_type` | `{"type": "image", "source": {"type": "base64", "media_type": <mime_type>, "data": <data>}}` |
| `type == "resource_link"`, with `uri` | a text block that contains the URI |
| `type == "audio"` | a text block that says audio was left out |
| `type == "resource"` whose `.resource` has `.text` | a text block that contains the resource's text (cut like any text) |
| anything else | a text block that names the block type |

An empty `result.content` gives one text block with a sentence, never an empty list. The check kit uses `mime_type` for the image attribute. In lab step 12 you printed the real field names. If the real SDK uses another name, your code may read either.

**B2. `check_structured`.** `tool.output_schema` is `None` or a JSON Schema. Return `None` when there is nothing to complain about, otherwise a short message.

- No schema: `None`.
- The result is an error (`result.is_error` true): `None`. A failed tool has no structured content, and that is not a schema problem.
- A schema but `result.structured_content is None`: a message that says the tool declared a schema and returned nothing structured.
- A schema and a payload that does not conform: a message that says it does not match. Use the Draft 2020-12 validator from `jsonschema`.
- A message must **never contain the payload**, only a count or a description.
- **One validator per tool, built once (new in Part B; the lab does not show it).** Import `Draft202012Validator` **by name** at the top (`from jsonschema import Draft202012Validator`) and create validators only by calling `Draft202012Validator(schema)`. Keep a cache so that ten calls to the same tool build one validator, not ten. A second tool, with its own schema, gets its own validator. Tool objects may not be hashable, so choose your cache key with care (and say in a comment why you chose it). The check script swaps the name `Draft202012Validator` for a counting wrapper, just as it swaps `TextContent`.

**B3. `build_routes`.** `tools_by_server` maps a server key you choose to a list of MCP tools.

- Claude name: `f"{key}__{tool.name}"`, with every character outside `[a-zA-Z0-9_-]` replaced by `_`, cut to 128 characters.
- `claude_tools`: dictionaries with exactly `name`, `description`, `input_schema`.
- `routes`: `claude_name -> (server_key, tool)`. It holds the **tool object**, not only its name, so a later step can read `tool.name` and `tool.output_schema`.
- Two tools with the same Claude name raise `ValueError`. The message contains the Claude name.

**B4. `guarded_call`.** `block` has `id`, `name`, `input`. `policy` has `allow` (a set of Claude names), `confirm` (a set), `timeout_s` and `redact` (a set of lowercase argument names). `ask(prompt)` is a plain function that returns a string. `audit(record)` is a plain function that receives one dictionary. Behave like this:

| Situation | `tool_result` |
|---|---|
| Name not in `routes`, or in neither `allow` nor `confirm` | `is_error` true. `content` is a string that lists the allowed names. The server is **not** called |
| Name in `confirm` and `ask(...)` does not return `"y"` (any case, spaces ignored) | `is_error` true. `content` says the user declined and tells the model not to retry. The server is not called |
| Name in `confirm` | `ask` is called once, with a prompt that contains the Claude name and the argument **names**, not the values |
| Allowed | Call `clients[server_key].call_tool(tool.name, block.input)` with the **real** name and the **unredacted** arguments, inside `asyncio.timeout(policy.timeout_s)` |
| The call times out | `is_error` true, a string that says how long you waited and what to do |
| The call raises | `is_error` true, a string with the exception **type** but not its text |
| `check_structured` returns a message | `is_error` true, `content` is that message |
| Otherwise | `content` is `to_claude_content(result)` (a list). `is_error` is `bool(result.is_error)` |

Whatever happens, call `audit` **exactly once** with a dictionary that has exactly these keys: `ts` (a float), `server`, `tool` (the real name), `args` (a copy with each value replaced by `"***"` if the lowercase key is in `policy.redact`), `seconds`, `is_error`, `denied` (true only for the first two rows). For a name not in `routes`, `server` and `tool` are `None`. The returned dictionary always has exactly four keys: `type`, `tool_use_id`, `content`, `is_error`.

**B5. `build_user_message`.** Returns `{"role": "user", "content": [...]}`. All `tool_result` blocks come first, in the order given. If `note` is given, one text block with the note is added **after** them. With no `note`, no text block.

**B6. `run_input_required`.** `session.call_tool(name, arguments, *, input_responses=None, request_state=None, allow_input_required=True)` returns either a final result or an object that has the attributes `input_requests` (a dictionary of key to request, or `None`) and `request_state` (a string or `None`). Treat a result that **has** an `input_requests` attribute as "input required". (The real SDK type is `InputRequiredResult`. The SDK docs (https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/) show `from mcp.types import InputRequiredResult`; confirm that import in your installed version. This exercise's stand-in is not that class, so the check kit can only be passed by testing the attribute, `hasattr(result, "input_requests")`. In real code, use `isinstance(result, InputRequiredResult)`. For an extra step after the checks pass, write a second version that uses the `isinstance` form and note in your gaps list what you would have to change in `check_plus.py` to test it.) `answer(key, request)` is an `async` function that returns the response for one key.

- The first call has no `input_responses` and no `request_state`.
- Every call uses the same `name` and `arguments`, and passes `allow_input_required=True`.
- After an input-required result, call `answer` once per key, wait for all answers, and retry with `input_responses` holding the **same keys**, and `request_state` set to the value received, **unchanged**.
- If a result has no `input_requests` (or an empty one), retry with `input_responses=None` and the received `request_state`. Do not call `answer`.
- Make at most `max_rounds` calls. If the last one still asks for input, raise `RuntimeError` whose message contains the word `rounds`.

### Constraints

- Standard library, `mcp`, `anthropic` and `jsonschema` only.
- Version 2 of the SDK only.
- No secret in any file. Argument values are never printed. Only the audit record holds arguments, and only redacted ones.
- Do not call `input()` inside `guarded_call`. The human is `ask`.

### How to check it works

Save this as `check_plus.py` in the `mcp-client` folder. It is test scaffolding, not part of your answer.

```python
"""Offline checks for bridge_plus.py (exercise part B). No server, no API, no cost."""
import asyncio
import json
import time
from types import SimpleNamespace

import bridge_plus


class FakeText:
    def __init__(self, value):
        self.type = "text"
        self.text = value


bridge_plus.TextContent = FakeText          # isinstance(block, TextContent) now sees FakeText


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def run(coroutine):
    return asyncio.run(coroutine)


def block(kind, **fields):
    return SimpleNamespace(type=kind, **fields)


def result(*blocks, is_error=False, structured=None):
    return SimpleNamespace(content=list(blocks), structured_content=structured,
                           is_error=is_error)


def tool(name, output_schema=None):
    return SimpleNamespace(name=name, description=f"Synthetic tool {name}.",
                           input_schema={"type": "object", "properties": {}},
                           output_schema=output_schema)


def use(call_id, name, **tool_input):
    return SimpleNamespace(type="tool_use", id=call_id, name=name, input=tool_input)


SCHEMA = {"type": "object", "properties": {"count": {"type": "integer"}},
          "required": ["count"]}

# --- B1: content mapping ---
parts = bridge_plus.to_claude_content(result(
    FakeText("Report ready."),
    block("image", data="aGVsbG8=", mime_type="image/png"),
    block("resource_link", uri="file:///reports/q3.pdf"),
    block("audio", data="AAAA", mime_type="audio/wav"),
))
check("B1a a text block is kept", parts[0] == {"type": "text", "text": "Report ready."})
check("B1b an image becomes a base64 image block with its media type",
      parts[1] == {"type": "image", "source": {
          "type": "base64", "media_type": "image/png", "data": "aGVsbG8="}})
check("B1c a resource link becomes a text block that holds the URI",
      parts[2]["type"] == "text" and "file:///reports/q3.pdf" in parts[2]["text"])
check("B1d audio becomes a text block that says it was left out",
      parts[3]["type"] == "text" and "audio" in parts[3]["text"].lower())
check("B1e one output block per input block", len(parts) == 4)
parts = bridge_plus.to_claude_content(result(block(
    "resource", resource=SimpleNamespace(uri="kb://faq", text="Opening hours: 9 to 5."))))
check("B1f an embedded text resource becomes a text block with its text",
      len(parts) == 1 and parts[0]["type"] == "text"
      and "Opening hours: 9 to 5." in parts[0]["text"])
parts = bridge_plus.to_claude_content(result())
check("B1g an empty result gives one non-empty text block",
      len(parts) == 1 and parts[0]["type"] == "text" and parts[0]["text"].strip() != "")
parts = bridge_plus.to_claude_content(result(FakeText("x" * 500)), max_chars=100)
check("B1h text over the cap is cut and says so",
      len(parts[0]["text"]) < 300 and "truncated" in parts[0]["text"].lower())
parts = bridge_plus.to_claude_content(result(block("hologram")))
check("B1i an unknown block type is named, not dropped",
      len(parts) == 1 and "hologram" in parts[0]["text"])

# --- B2: structured validation ---
counted = tool("count_open", SCHEMA)
check("B2a a conforming payload passes",
      bridge_plus.check_structured(counted, result(FakeText("3"), structured={"count": 3})) is None)
check("B2b no schema, nothing to check",
      bridge_plus.check_structured(tool("x"), result(FakeText("3"), structured={"any": 1})) is None)
message = bridge_plus.check_structured(counted, result(FakeText("3")))
check("B2c a schema but no structured content is reported",
      isinstance(message, str) and message != "")
message = bridge_plus.check_structured(
    counted, result(FakeText("x"), structured={"count": "SECRET-three"}))
check("B2d a wrong type is reported", isinstance(message, str) and message != "")
check("B2e the message never contains the payload",
      message is not None and "SECRET-three" not in message)
check("B2f a failed tool is not validated",
      bridge_plus.check_structured(counted, result(FakeText("boom"), is_error=True)) is None)
check("B2g a missing required field is reported",
      isinstance(bridge_plus.check_structured(counted, result(FakeText("x"), structured={})), str))

# B2h and B2i: one validator per tool, built once. Count how often your module builds one.
built = []
_real_validator = bridge_plus.Draft202012Validator


def _counting_validator(schema, *args, **kwargs):
    built.append(schema)
    return _real_validator(schema, *args, **kwargs)


bridge_plus.Draft202012Validator = _counting_validator
cached = tool("cached_count", SCHEMA)
for n in (1, 2, 3):
    bridge_plus.check_structured(cached, result(FakeText("x"), structured={"count": n}))
check("B2h three calls on the same tool build the validator once", len(built) == 1)
other = tool("other_tool", {"type": "object", "properties": {"name": {"type": "string"}},
                            "required": ["name"]})
fine = bridge_plus.check_structured(other, result(FakeText("x"), structured={"name": "a"}))
broken = bridge_plus.check_structured(other, result(FakeText("x"), structured={"count": 1}))
again = bridge_plus.check_structured(cached, result(FakeText("x"), structured={"count": "no"}))
check("B2i a second tool gets its own validator, and both still catch a bad payload",
      len(built) == 2 and fine is None and isinstance(broken, str) and isinstance(again, str))
bridge_plus.Draft202012Validator = _real_validator

# --- B3: routes ---
tools_by_server = {"tk": [tool("search"), tool("get.ticket")], "web": [tool("search")]}
claude_tools, routes = bridge_plus.build_routes(tools_by_server)
check("B3a names carry the server key and are Claude-safe",
      sorted(t["name"] for t in claude_tools) == ["tk__get_ticket", "tk__search", "web__search"])
check("B3b routes hold the server key and the tool object",
      routes["web__search"][0] == "web" and routes["web__search"][1].name == "search"
      and routes["tk__get_ticket"][1].name == "get.ticket")
check("B3c each definition has exactly name, description, input_schema",
      all(sorted(t) == ["description", "input_schema", "name"] for t in claude_tools))
try:
    bridge_plus.build_routes({"k": [tool("a.b"), tool("a_b")]})
    problem = None
except ValueError as exc:
    problem = str(exc)
check("B3d a collision after cleaning raises ValueError that names the Claude name",
      problem is not None and "k__a_b" in problem)
claude_tools, _ = bridge_plus.build_routes({"my key": [tool("search")]})
check("B3e a space in the server key is cleaned",
      [t["name"] for t in claude_tools] == ["my_key__search"])
claude_tools, _ = bridge_plus.build_routes({"k": [tool("a" * 200)]})
check("B3f a long name is cut to 128 characters", len(claude_tools[0]["name"]) == 128)


# --- B4: guarded_call ---
class FakeClient:
    def __init__(self, results=None, delay=0, raises=None):
        self.results, self.delay, self.raises = results or {}, delay, raises
        self.calls = []

    async def call_tool(self, name, arguments=None):
        self.calls.append((name, arguments))
        if self.delay:
            await asyncio.sleep(self.delay)
        if self.raises is not None:
            raise self.raises
        return self.results[name]


ROUTES = {"tk__count_open": ("tk", counted),
          "tk__get_ticket": ("tk", tool("get_ticket")),
          "tk__close_ticket": ("tk", tool("close_ticket"))}


def policy(timeout_s=0.2):
    return SimpleNamespace(allow={"tk__count_open", "tk__get_ticket"},
                           confirm={"tk__close_ticket"}, timeout_s=timeout_s,
                           redact={"token"})


def guarded(client, blk, answer="n", timeout_s=0.2):
    audit, asked = [], []

    def ask(prompt):
        asked.append(prompt)
        return answer

    out = run(bridge_plus.guarded_call({"tk": client}, ROUTES, blk, policy(timeout_s),
                                       ask, audit.append))
    return out, audit, asked


client = FakeClient({"count_open": result(FakeText("3"), structured={"count": 3})})
out, audit, asked = guarded(
    client, use("t1", "tk__count_open", token="sekret-abc", state="open"))
check("B4a the server got the real name and the unredacted arguments",
      client.calls == [("count_open", {"token": "sekret-abc", "state": "open"})])
check("B4a a tool_result with exactly four keys and the right values",
      out == {"type": "tool_result", "tool_use_id": "t1",
              "content": [{"type": "text", "text": "3"}], "is_error": False})
check("B4a exactly one audit record, with exactly the right keys",
      len(audit) == 1 and set(audit[0]) == {"ts", "server", "tool", "args",
                                            "seconds", "is_error", "denied"})
check("B4a the audit record has the token redacted and the secret nowhere",
      audit[0]["args"] == {"token": "***", "state": "open"}
      and "sekret-abc" not in json.dumps(audit[0]))

client = FakeClient()
out, audit, asked = guarded(client, use("t2", "tk__delete_all", everything=True))
check("B4b an unlisted name: error result, server not called",
      out["is_error"] is True and out["tool_use_id"] == "t2" and client.calls == [])
check("B4b the message lists the allowed names", "tk__count_open" in out["content"])
check("B4b one audit record, denied", len(audit) == 1 and audit[0]["denied"] is True
      and audit[0]["server"] is None and audit[0]["tool"] is None)

client = FakeClient()
out, audit, asked = guarded(client, use("t3", "tk__close_ticket", ticket_id="T-SECRET"))
check("B4c the human was asked once, with the name and argument names but not values",
      len(asked) == 1 and "tk__close_ticket" in asked[0]
      and "ticket_id" in asked[0] and "T-SECRET" not in asked[0])
check("B4c declined: error result, server not called, message says declined",
      out["is_error"] is True and client.calls == [] and "declin" in out["content"].lower())
check("B4c one audit record, denied", len(audit) == 1 and audit[0]["denied"] is True
      and audit[0]["tool"] == "close_ticket")

client = FakeClient({"close_ticket": result(FakeText("closed"))})
out, audit, asked = guarded(client, use("t4", "tk__close_ticket", ticket_id="T-1"), answer=" Y ")
check("B4d approved: the server got the real name",
      client.calls == [("close_ticket", {"ticket_id": "T-1"})])
check("B4d approved: success result", out["is_error"] is False
      and out["content"] == [{"type": "text", "text": "closed"}])

client = FakeClient({"get_ticket": result(FakeText("late"))}, delay=1.0)
started = time.monotonic()
out, audit, asked = guarded(client, use("t5", "tk__get_ticket", ticket_id="T-1"), timeout_s=0.1)
check("B4e a slow call is cut off: error, right id, quick",
      out["is_error"] is True and out["tool_use_id"] == "t5" and isinstance(out["content"], str)
      and time.monotonic() - started < 0.6)
check("B4e one audit record, is_error true, not denied",
      len(audit) == 1 and audit[0]["is_error"] is True and audit[0]["denied"] is False)

client = FakeClient(raises=RuntimeError("password=hunter2"))
out, audit, asked = guarded(client, use("t6", "tk__get_ticket", ticket_id="T-1"))
check("B4f a raised exception: error result, right id, type but not text",
      out["is_error"] is True and out["tool_use_id"] == "t6"
      and isinstance(out["content"], str) and "hunter2" not in out["content"])
check("B4f one audit record", len(audit) == 1 and audit[0]["is_error"] is True)

client = FakeClient({"count_open": result(FakeText("x"), structured={"count": "three"})})
out, audit, asked = guarded(client, use("t7", "tk__count_open"))
check("B4g a payload that breaks the schema: error result without the payload",
      out["is_error"] is True and "three" not in json.dumps(out["content"]))

client = FakeClient({"get_ticket": result(FakeText("No ticket T-9"), is_error=True)})
out, audit, asked = guarded(client, use("t8", "tk__get_ticket", ticket_id="T-9"))
check("B4h the server's own error flag and message are forwarded",
      out["is_error"] is True and "No ticket T-9" in json.dumps(out["content"]))

# --- B5: the user message ---
results = [{"type": "tool_result", "tool_use_id": "a", "content": "x", "is_error": False},
           {"type": "tool_result", "tool_use_id": "b", "content": "y", "is_error": False}]
message = bridge_plus.build_user_message(results, note="Please answer briefly.")
check("B5a the role is user", message["role"] == "user")
check("B5b tool_result blocks first, the text after",
      [b["type"] for b in message["content"]] == ["tool_result", "tool_result", "text"])
message = bridge_plus.build_user_message(results)
check("B5c no note, no text block",
      [b["type"] for b in message["content"]] == ["tool_result", "tool_result"])


# --- B6: the input-required loop ---
class NeedsInput:
    def __init__(self, input_requests, request_state):
        self.input_requests, self.request_state = input_requests, request_state


class FakeSession:
    def __init__(self, rounds_needed=0, always=False, state_only=False):
        self.rounds_needed, self.always, self.state_only = rounds_needed, always, state_only
        self.calls = []

    async def call_tool(self, name, arguments=None, *, input_responses=None,
                        request_state=None, allow_input_required=False):
        self.calls.append({"name": name, "arguments": arguments,
                           "input_responses": input_responses,
                           "request_state": request_state,
                           "allow": allow_input_required})
        n = len(self.calls)
        if self.state_only:
            return NeedsInput(None, "keep-me") if n == 1 else result(FakeText("finished"))
        if self.always or n <= self.rounds_needed:
            return NeedsInput({f"q{n}": {"message": f"Question {n}?"}}, f"state-{n}")
        return result(FakeText("finished"))


asked_keys = []


async def answer(key, request):
    asked_keys.append(key)
    return {"action": "accept", "content": {"key": key}}


session = FakeSession(rounds_needed=2)
final = run(bridge_plus.run_input_required(session, "close_ticket", {"ticket_id": "T-1"}, answer))
check("B6a two rounds of questions, then the final result, in three calls",
      final.content[0].text == "finished" and len(session.calls) == 3)
check("B6b every call used the same name and arguments",
      all(c["name"] == "close_ticket" and c["arguments"] == {"ticket_id": "T-1"}
          for c in session.calls))
check("B6c the first call had no responses and no state",
      session.calls[0]["input_responses"] is None and session.calls[0]["request_state"] is None)
check("B6d each retry had the asked keys and the state, unchanged",
      set(session.calls[1]["input_responses"]) == {"q1"} and session.calls[1]["request_state"] == "state-1"
      and set(session.calls[2]["input_responses"]) == {"q2"} and session.calls[2]["request_state"] == "state-2")
check("B6e answer was called once per key, in order", asked_keys == ["q1", "q2"])
check("B6h every call passed allow_input_required=True", all(c["allow"] is True for c in session.calls))

session = FakeSession(always=True)
try:
    run(bridge_plus.run_input_required(session, "t", {}, answer, max_rounds=3))
    raised = None
except RuntimeError as exc:
    raised = str(exc)
check("B6f a server that never stops: RuntimeError that mentions rounds, after exactly 3 calls",
      raised is not None and "rounds" in raised and len(session.calls) == 3)

asked_keys.clear()
session = FakeSession(state_only=True)
final = run(bridge_plus.run_input_required(session, "t", {}, answer))
check("B6g a state-only round: answer not called, state passed on, no responses",
      asked_keys == [] and len(session.calls) == 2
      and session.calls[1]["request_state"] == "keep-me"
      and session.calls[1]["input_responses"] is None)
```

Run it:

```bash
uv run check_plus.py
```

**Pass mark:** 53 lines, and every one starts with `PASS`. The labels run B1a to B1i (9), B2a to B2i (9), B3a to B3f (6), then B4 (18 lines: 4 for the success case, 3 for the unlisted name, 3 for the declined call, 2 for the approved call, 2 for the timeout, 2 for the exception, 1 for the schema breach, 1 for the server's error flag), B5a to B5c (3) and B6a to B6h (8). If the script crashes, read the last line of the traceback. `KeyError` from `routes` means you looked a name up without checking it. `AttributeError: ... has no attribute 'text'` means you read `.text` without `isinstance`. A hang for more than a few seconds means `asyncio.timeout` is missing.

### Then grade yourself

Open `rubric.md` and grade both parts. After that, read `solution.md` and compare.

Keep `bridge.py` and `bridge_plus.py`. The module 5 lab asks you to call a server from your own client.
