Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 5.5 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code can look different and still be right. What matters is that it passes the checks in `exercise.md` and `debug.md`, and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: the guarded bridge

### A.1 Reference `bridge.py`

```python
"""Guarded bridge between a hand-written agent loop and one MCP server.
Learning prototype, not production."""
import asyncio
import re
import sys
import time

import anthropic
from mcp import Client, StdioServerParameters
from mcp_types import TextContent   # or: from mcp.types import TextContent

MODEL = "claude-sonnet-5-5"
MAX_TOKENS = 10000
MAX_TURNS = 6        # hard stop: most requests to Claude in one run
TOOL_TIMEOUT_S = 5   # default time limit for one tool call, in seconds
CLAUDE_NAME = re.compile(r"^[a-zA-Z0-9_-]{1,128}$")


async def list_all_tools(client):
    tools, cursor = [], None
    while True:
        page = await client.list_tools(cursor=cursor)
        tools.extend(page.tools)
        if page.next_cursor is None:
            return tools
        cursor = page.next_cursor


def build_tool_map(mcp_tools, prefix):
    anthropic_tools, name_map = [], {}
    for tool in mcp_tools:
        new_name = f"{prefix}__{tool.name.replace('.', '_')}"
        if not CLAUDE_NAME.match(new_name):
            raise ValueError(
                f"Tool {tool.name!r} would be sent to Claude as {new_name!r}, which "
                "does not match ^[a-zA-Z0-9_-]{1,128}$. Choose a shorter prefix or "
                "handle this tool's name by hand."
            )
        if new_name in name_map:
            raise ValueError(
                f"Tools {name_map[new_name]!r} and {tool.name!r} would both be sent "
                f"to Claude as {new_name!r}. Rename one of them by hand."
            )
        name_map[new_name] = tool.name
        anthropic_tools.append({
            "name": new_name,
            "description": tool.description,
            "input_schema": tool.input_schema,
        })
    return anthropic_tools, name_map


def _tool_result(block, content, is_error):
    return {"type": "tool_result", "tool_use_id": block.id,
            "content": content, "is_error": is_error}


async def call_mcp_tool(client, name_map, block, timeout_s=TOOL_TIMEOUT_S):
    real_name = name_map.get(block.name)
    if real_name is None:
        print(f"[tool] {block.name} -> (unknown) not sent to the server is_error=True")
        return _tool_result(
            block,
            f"Unknown tool {block.name!r}. Available tools: "
            f"{', '.join(sorted(name_map))}. Use one of these exact names.",
            True,
        )

    started = time.monotonic()
    try:
        result = await asyncio.wait_for(
            client.call_tool(real_name, block.input), timeout=timeout_s
        )
        texts = [b.text for b in result.content if isinstance(b, TextContent)]
        if texts:
            content = "\n".join(texts)
        else:
            content = (
                f"[The tool returned no text. {len(result.content)} non-text "
                "block(s) were dropped by this client.]"
            )
        is_error = bool(result.is_error)
    except asyncio.TimeoutError:
        content = (
            f"The tool did not answer within {timeout_s} seconds and was stopped. "
            "Try once more. If it fails again, tell the user the server is slow."
        )
        is_error = True
    except Exception as exc:
        content, is_error = f"Tool call failed: {exc}", True

    duration_ms = round((time.monotonic() - started) * 1000)
    print(f"[tool] {block.name} -> {real_name} args={sorted(block.input)} "
          f"{duration_ms} ms is_error={is_error}")
    return _tool_result(block, content, is_error)


async def run_agent(client, claude, task, prefix):
    tools, name_map = build_tool_map(await list_all_tools(client), prefix)
    messages = [{"role": "user", "content": task}]

    for _ in range(MAX_TURNS):
        response = claude.messages.create(
            model=MODEL, max_tokens=MAX_TOKENS, tools=tools, messages=messages
        )
        if response.stop_reason != "tool_use":
            final_text = next((b.text for b in response.content if b.type == "text"), "")
            if response.stop_reason == "end_turn":
                return final_text
            return f"[stopped: stop_reason={response.stop_reason}] " + final_text

        tool_results = []
        for block in response.content:
            if block.type == "tool_use":
                tool_results.append(await call_mcp_tool(client, name_map, block))

        messages.append({"role": "assistant", "content": response.content})
        messages.append({"role": "user", "content": tool_results})

    return f"[stopped: reached MAX_TURNS={MAX_TURNS} without a final answer]"


async def main():
    if len(sys.argv) < 3:
        raise SystemExit('Usage: bridge.py <path/to/server.py> <prefix> ["task"]')
    server = StdioServerParameters(command="python", args=[sys.argv[1]])
    prefix = sys.argv[2]
    async with Client(server) as client:
        if len(sys.argv) == 3:
            _, name_map = build_tool_map(await list_all_tools(client), prefix)
            for new_name, real_name in name_map.items():
                print(new_name, "->", real_name)
            return
        print(await run_agent(client, anthropic.Anthropic(), sys.argv[3], prefix))


if __name__ == "__main__":
    asyncio.run(main())
```

### A.2 Expected output of `check_offline.py`

Every line that the check script prints starts with `PASS`. There are 29 of them: 1a and 1b (2), 2a to 2g (7), 3a to 3i (9), then 4a six times, 4b twice, 4c twice and 4d once. Between them you see the `[tool] ...` trace lines printed by the bridge. That is expected.

### A.3 The reasoning for each decision

**`TextContent` is imported by name and used only in `isinstance`.** That is how the lesson and the tutorial recognise text blocks. It also makes the function testable: the check script swaps the module's `TextContent` name for a stand-in. Two official pages disagree on the import path, so keep the one that worked for you in lab step 4.

**`list_all_tools` is the lesson's function, unchanged.** It starts with no cursor and follows `next_cursor` until it is `None`. Calling `list_tools()` once would pass check 1a only for a one-page server (common mistake 7).

**Rename, do not reject.** The lab client raised an error for a name with a dot. That makes a whole server unusable because of one character. The lesson names the other option: rename the tool, and map the new name back when calling. `name_map` is that map. Claude only ever sees the new name. The server only ever sees the real one.

**The prefix is chosen by the caller.** The specification says a client that combines several servers may meet two tools with the same name, and SHOULD disambiguate, for example with a prefix. It also says the server's own `name` should not be relied on for this. So the prefix is an argument, not something read from the server.

**The validity check is on the new name, after renaming.** A prefix can push a legal name over 128 characters (check 2g). A name with a space is still illegal after the dot rule is applied (check 2f). Checking the final string catches both.

**A collision raises.** `ticket.close` and `ticket_close` both become `tk__ticket_close`. If the second silently replaced the first in the dictionary, Claude would ask for one tool and the server would run the other. That is worse than failing at start-up. The message names both tools so a person can decide.

**The description and the schema pass through unchanged.** The lesson says the MCP schema is passed through as it is. The bridge changes the name and nothing else.

**An unknown name never reaches the server.** If `block.name` is not in the map, the model asked for something the bridge never offered. The bridge answers with an error result that lists the real choices. It still returns a `tool_result`, because every `tool_use` needs one.

**`asyncio.wait_for` gives each call a time limit.** The specification says clients SHOULD implement timeouts for tool calls. Without one, a hung server hangs your whole agent, and the turn cap never gets a chance to fire. The timeout branch is listed before the general `except`, because a timeout is also an exception.

**`is_error` is read from the result, not inferred from an exception.** A failed tool does not raise. It returns with `is_error=True`. A `try` / `except` alone would never see it (common mistake 4, and check 3d). `bool(...)` makes sure the value sent to Claude is a plain `True` or `False`.

**The general `except` is still needed.** It covers what does raise: a protocol error (`MCPError`), or a connection that died. The specification says clients MAY give protocol errors to the model. The import path is `mcp.shared.exceptions.MCPError`. The broad `Exception` is still used so that a timeout or a dead connection also becomes a `tool_result`.

**A result with no text gets a sentence, not an empty string.** The join keeps only `TextContent` blocks. If a tool returns only an image, the model would receive an empty `tool_result` and could not tell that anything happened (common mistake 10). The sentence tells it what the client did.

**The trace line prints argument names, not values.** The lesson's advice is to log every call with the name, the arguments with secrets removed, and the duration. Printing only the names is the simplest way to be sure no secret and no personal data is printed. The duration shows you which tool is slow.

**`run_agent` takes both clients as arguments.** The loop can then be tested with stand-ins at no cost, and the function never touches the API key. `anthropic.Anthropic()` is created only under `__main__`, so importing the module needs no key.

**The tools are listed once per run.** The list is sent on every request, as the tutorial requires, but it is fetched from the server once. Fetching it every turn would add a round trip per turn for nothing (check 4a). The known cost: if the server's tools change in the middle of a run, this client does not notice. The lesson lists that as a limit.

**The loop is the 2.2 loop.** A `for` over a range, with the request as the first statement, so `MAX_TURNS` counts requests exactly. Every `tool_use` block is handled. The assistant message is appended unchanged. All results go in ONE user message.

**Only `end_turn` returns bare text.** The lesson's prototype treats every stop reason except `tool_use` as finished, and says that is a known gap from 2.2. Here every other exit returns a string that starts with `[stopped`, so a caller can tell a finished answer from a stopped run.

**One connection for the whole script.** `main` enters `async with` once and does all its work inside. Listing mode and task mode share that one block. Nothing uses `client` after the block ends.

### A.4 Known limits of this answer

These are outside this topic. Do not fix them now.

- There is no confirmation step before a call. The specification says a client SHOULD prompt for confirmation on sensitive operations and keep a human able to deny a call. Topic 10.6 builds that. Part A deliberately leaves this out; exercise Part B (`guarded_call`) and lesson Parts 6 and 8 cover it.
- The trace is a `print`, not an audit log. Topic 10.7 builds one. Part A deliberately leaves this out; exercise Part B (`guarded_call`) and lesson Parts 6 and 8 cover it.
- `structured_content` is ignored, and results are not validated against an output schema.
- `f"Tool call failed: {exc}"` sends the text of an unknown exception to the model. Check that such text can never hold a secret (topic 1.6).
- The server's text is passed to the model as it is. Treat it as untrusted input. Topic 10.1 covers the attack.
- Anthropic API errors, retries and rate limits are not handled. That is topic 2.4.
- The Anthropic call is synchronous inside an async function, as in the tutorial. Part A deliberately leaves this out; exercise Part B (`guarded_call`) and lesson Parts 6 and 8 cover it.
- A tool with no description is passed through with `None`. The lesson says it was not verified what the Anthropic API does with that.

---

## Part B — Debug task: the warehouse assistant

### B.1 The four faults (the fourth added 2026-11, deepening)

| # | Fault | Where | Lesson section 8 mistake |
|---|---|---|---|
| 1 | The server path is wrong: it points to a `servers/` folder that exists only on the author's laptop | `SERVER_SCRIPT = "servers/inventory_server.py"` | 1 |
| 2 | A tool name with a dot is sent to Claude as it is | `to_anthropic_tools`: `"name": tool.name` with no check and no rename | 3 |
| 3 | The server process is started without the token it needs | `StdioServerParameters(command="python", args=[SERVER_SCRIPT])` with no `env=` | 2 |
| 4 | A declined call is skipped with `continue`, so its `tool_use` gets no `tool_result` | `run_agent`: `if block.name not in READ_ONLY and not approve(block): continue` | 16 |

### B.2 Why each symptom appears

**Symptom 1 — it dies during start-up.** Entering `async with Client(server)` launches `python servers/inventory_server.py`. On every machine but the author's, there is no such file. Python prints one line and exits. The client was waiting for an answer on a connection that has just closed, so the error it raises is about the connection. That is why the traceback comes from inside the MCP package and says nothing about a path. The quick test is the one from the lesson: run the server command yourself.

```bash
python servers/inventory_server.py
```

It fails at once with a "can't open file" line, and the cause is plain.

**Symptom 2 — every request gets a 400.** In `repro.py`, the client is shown one tool named `stock.check` (the support file `warehouse_naming.py`, which you were told not to open, presents it that way, because the content team could not confirm that an SDK server accepts a dotted name; the real server file calls it `stock_check`). A dot is legal in an MCP tool name. Anthropic's rule is `^[a-zA-Z0-9_-]{1,128}$`, which has no dot. The tool list is sent on every request, so every request carries the bad name, and every request is rejected. The question does not matter, because the request is refused before the model reads it. The server is not wrong. The client's conversion is. (With the plain server and no wrapper this fault cannot show; it is real for any server that does use a dotted name.)

**Symptom 3 — stock lookups "not set up".** The stdio child process does not inherit your environment. It gets a minimal allow-list: on macOS and Linux, `HOME`, `LOGNAME`, `PATH`, `SHELL`, `TERM` and `USER`. `INVENTORY_API_TOKEN` is exported in your shell, and your client can see it, but the server your client launches cannot. When the warehouse team starts the server by hand from the same terminal, the server is a direct child of the shell and does inherit the variable. That is why both sides are telling the truth. The listing tool works because it never looks for the token.

Notice what the client did well here: it forwarded the server's `is_error=True` and its message, so the model could apologise accurately. That part of the code is correct.

**Symptom 4 (added 2026-11, deepening) — a "no" kills the run.** The model answered with a `tool_use` block. The user declined, and the code did `continue`. The assistant message (with its `tool_use`) was still appended, and so was a user message, but that user message held no `tool_result` for the declined call. The next request therefore carried a `tool_use` with no matching `tool_result` straight after it. The API refuses that, and the stand-in model in `repro.py` copies the refusal: `Simulated 400: tool_use ids were found without tool_result blocks immediately after: toolu_1`. "Saying yes always works" because on that path every `tool_use` gets its result. The rule from 2.2 and from the lesson (section 3.9, mistake 16) is: one `tool_result` per `tool_use`, even when the tool did not run.

### B.3 The fixed code

Only these parts of `buggy_client.py` change. The rest stays as it was.

```python
import os
import re

CLAUDE_NAME = re.compile(r"^[a-zA-Z0-9_-]{1,128}$")
SERVER_SCRIPT = os.path.join(                                   # fix 1
    os.path.dirname(os.path.abspath(__file__)), "inventory_server.py"
)


def to_anthropic_tools(mcp_tools):                              # fix 2
    converted, name_map = [], {}
    for tool in mcp_tools:
        new_name = tool.name.replace(".", "_")
        if not CLAUDE_NAME.match(new_name) or new_name in name_map:
            raise ValueError(f"Cannot make a safe, unique name for tool {tool.name!r}")
        name_map[new_name] = tool.name
        converted.append({
            "name": new_name,
            "description": tool.description,
            "input_schema": tool.input_schema,
        })
    return converted, name_map


async def run_mcp_tool(client, name_map, block):                # fix 2
    try:
        result = await client.call_tool(name_map[block.name], block.input)
        text = "\n".join(b.text for b in result.content
                         if isinstance(b, TextContent))
        is_error = result.is_error
    except Exception as exc:
        text, is_error = f"Tool call failed: {exc!r}", True
    return {"type": "tool_result", "tool_use_id": block.id,
            "content": text, "is_error": is_error}
```

In `run_agent`, two lines change to carry the map (fix 2):

```python
    tools, name_map = to_anthropic_tools(await list_all_tools(client))
    ...
                tool_results.append(await run_mcp_tool(client, name_map, block))
```

The inner `if` in `run_agent` becomes this (fix 4, added 2026-11, deepening):

```python
            if block.type == "tool_use":
                if block.name not in READ_ONLY and not approve(block):
                    tool_results.append({
                        "type": "tool_result", "tool_use_id": block.id,
                        "content": "The user declined this call. Do not retry. "
                                   "Ask the user what to do.",
                        "is_error": True,
                    })
                    continue
                tool_results.append(await run_mcp_tool(client, name_map, block))
```

And `main` passes the token to the child (fix 3):

```python
async def main(task, claude):
    token = os.environ.get("INVENTORY_API_TOKEN")
    if not token:
        raise SystemExit(
            "INVENTORY_API_TOKEN is not set. Set it in your shell before starting "
            "the assistant. The inventory server needs it."
        )
    server = StdioServerParameters(
        command="python",
        args=[SERVER_SCRIPT],
        env={"INVENTORY_API_TOKEN": token},
    )
    async with Client(server) as client:
        return await run_agent(client, claude, task)
```

### B.4 Expected output after all four fixes

```text
$ uv run repro.py list
tool names sent to the model: ['list_skus', 'stock_check']
tool_result sent to the model:
  is_error: False
  content:  SKU-1
SKU-2
SKU-3
final answer: (scripted final answer)

$ uv run repro.py stock
tool names sent to the model: ['list_skus', 'stock_check']
tool_result sent to the model:
  is_error: False
  content:  SKU-1: 12 in stock
final answer: (scripted final answer)

$ uv run repro.py decline
tool names sent to the model: ['list_skus', 'stock_check']
tool_result sent to the model:
  is_error: True
  content:  The user declined this call. Do not retry. Ask the user what to do.
final answer: (scripted final answer)
```

The order of the two tool names may differ. (Here the renamed tool happens to match the real server's own name `stock_check`; the map still goes back to `stock.check`, which the wrapper translates.) The name you chose for the renamed tool may differ too. `repro.py` finds the tool by its description, so any valid new name works.

### B.5 The reasoning for each fix

**Fix 1: point at the file, and do not depend on where the command is run from.** The smallest fix is `SERVER_SCRIPT = "inventory_server.py"`. That works when you start the client from inside its folder, and it matches the table in `debug.md`. The reference goes one step further and builds the path from the client file's own location. A bare relative path is the same fault waiting to come back: it breaks as soon as someone starts the client from another folder. Lesson 5.3 gave the same advice for the server command in Claude Code: use an absolute path. An equally good fix is to take the server path from the command line, as the lab does.

**Fix 2: rename for Claude, and map the name back for the server.** The lesson gives two options for a name Claude does not accept: reject it, or rename it and map it back. Rejecting is not allowed here, because the assistant must be able to use both tools and you may not edit the server. So `to_anthropic_tools` now returns the converted list and a map from the new name to the real one, and `run_mcp_tool` looks the real name up before it calls the server.

Two tempting wrong fixes:

- Renaming in the conversion only. The 400 goes away, and then every stock call fails, because the client asks for `stock_check` while the name it was given, and must use, is `stock.check`.
- Filtering the dotted tool out of the list. The 400 goes away, and the assistant can no longer check stock at all.

The lookup `name_map[block.name]` is inside the `try`. If the model ever asks for a name that is not in the map, the `KeyError` becomes an error result, and the `tool_use` still gets its `tool_result`. The message uses `{exc!r}` because the plain text of a `KeyError` is only the key.

The collision check costs one extra condition. Without it, a server with both `stock.check` and `stock_check` would have one tool silently replace the other.

**Fix 3: pass the value through `env=`, read from your own environment.** `env={"INVENTORY_API_TOKEN": token}` hands the server the one variable it needs. The value is read from the client's environment with `os.environ.get`, so no token is written in the file. A tempting wrong fix is to type the value into the code, `env={"INVENTORY_API_TOKEN": "practice-token-not-a-secret"}`. It makes the table pass and it breaks the rule. With a real token it would put a secret in version control.

Do not pass your whole environment (`env=dict(os.environ)`) to make the problem go away. That hands the server every secret your shell holds, including your Anthropic key. Pass the variables the server needs and no others.

**The answer to question 6.** With the variable unset, a well-behaved client stops at start-up with a clear message that names the missing variable and never prints a value. That is the 1.6 rule: fail clearly when a setting is missing. The reference does this with `SystemExit`. If your fix used `os.environ["INVENTORY_API_TOKEN"]`, the client stops with a bare `KeyError`, which is correct but unfriendly. If your fix passed an empty string or `None`, the client starts and the stock tool fails later, which is symptom 3 again with a different cause.

**Fix 4 (added 2026-11, deepening): a refusal is still an answer.** A denial and a failure are both outcomes of a `tool_use`, so each returns a normal `tool_result` with `is_error: True`. The message says what to do next, in the way Anthropic advises: "Do not retry" stops the model asking again and again, and "Ask the user" gives it a next step. Two tempting wrong fixes: removing the approval step (the rules forbid it, and it removes a safety duty the specification gives the client), and answering the declined call by appending a plain user text message such as "the user said no" (the `tool_use` still has no `tool_result`, and text must come after results anyway). The fix also works for more than one `tool_use` in a turn: each declined block adds its own result, and approved blocks still run, in the same message. Note the `READ_ONLY` set is the client's own list. It names the tools that need no approval, so a new tool added to the server needs a human by default, which is the safe direction.

**What was not a fault.** `list_all_tools` follows the cursor correctly. `run_mcp_tool` forwards `result.is_error` and keeps a `tool_result` for every `tool_use`. The loop has a turn cap, replays the assistant message unchanged and answers all tool calls in one user message. One connection is opened and everything runs inside it. `anthropic.Anthropic()` is created only under `__main__`. The server validates its input and writes clear errors. If you "fixed" any of these, check that you did not change behaviour that was correct.

### B.6 If you found a different cause

Compare by behaviour, not by wording. Your fix is right if all three scenarios give the outputs in the last row of the table in `debug.md`, you did not edit the server, the repro script or the fakes, and no token value appears in your client file. For fault 4, the declined call must produce an `is_error: True` result and no traceback.

---

## Part C — Exercise part B: the dispatcher for several servers (added 2026-11, deepening)

### C.1 Reference `bridge_plus.py`

```python
"""Exercise part B: content mapping, validation, routing, guarded dispatch and the
input-required loop. Learning prototype, not production."""
import asyncio
import re
import time

from jsonschema import Draft202012Validator
from mcp.types import TextContent   # or: from mcp_types import TextContent

_VALIDATORS = {}   # id(tool) -> validator. Tool objects may be unhashable, so key by id.
MAX_RESULT_CHARS = 2000
SAFE = re.compile(r"[^a-zA-Z0-9_-]")
EMPTY = "(the tool returned no content)"


def _cut(text, max_chars):
    if len(text) <= max_chars:
        return text
    return text[:max_chars] + f"... [truncated, {len(text)} characters in total]"


def _text(value):
    return {"type": "text", "text": value}


def to_claude_content(result, max_chars=MAX_RESULT_CHARS):
    parts = []
    for b in result.content:
        kind = getattr(b, "type", None)
        if isinstance(b, TextContent):
            parts.append(_text(_cut(b.text, max_chars)))
        elif kind == "image":
            parts.append({"type": "image", "source": {
                "type": "base64", "media_type": b.mime_type, "data": b.data}})
        elif kind == "resource_link":
            parts.append(_text(f"[resource link] {b.uri}"))
        elif kind == "audio":
            parts.append(_text("[audio omitted: Claude has no audio block]"))
        elif kind == "resource" and hasattr(b.resource, "text"):
            parts.append(_text(_cut(f"[resource {b.resource.uri}]\n{b.resource.text}", max_chars)))
        else:
            parts.append(_text(f"[{kind} block not shown]"))
    return parts or [_text(EMPTY)]


def check_structured(tool, result):
    schema = getattr(tool, "output_schema", None)
    if schema is None or result.is_error:
        return None
    if result.structured_content is None:
        return "The tool declares an output schema but returned no structured content."
    validator = _VALIDATORS.get(id(tool))
    if validator is None:
        validator = _VALIDATORS[id(tool)] = Draft202012Validator(schema)
    problems = list(validator.iter_errors(result.structured_content))
    if problems:
        return f"Structured content does not match the output schema ({len(problems)} problem(s))."
    return None


def build_routes(tools_by_server):
    claude_tools, routes = [], {}
    for key, tools in tools_by_server.items():
        for tool in tools:
            claude_name = SAFE.sub("_", f"{key}__{tool.name}")[:128]
            if claude_name in routes:
                raise ValueError(
                    f"Name collision after cleaning: {claude_name} "
                    f"({tool.name!r} on server {key!r})")
            routes[claude_name] = (key, tool)
            claude_tools.append({"name": claude_name,
                                 "description": tool.description,
                                 "input_schema": tool.input_schema})
    return claude_tools, routes


def _redact(args, redact):
    return {k: ("***" if k.lower() in redact else v) for k, v in args.items()}


async def guarded_call(clients, routes, block, policy, ask, audit):
    started = time.monotonic()
    key, tool = routes.get(block.name, (None, None))
    allowed = policy.allow | policy.confirm
    denied, content, is_error = None, None, True

    if tool is None or block.name not in allowed:
        denied = f"Tool {block.name} is not allowed. Allowed: {sorted(allowed)}."
    elif block.name in policy.confirm and ask(
            f"Run {block.name} with arguments {sorted(block.input)}? [y/N] "
    ).strip().lower() != "y":
        denied = "The user declined this call. Do not retry. Ask the user what to do."

    if denied is not None:
        content = denied
    else:
        try:
            async with asyncio.timeout(policy.timeout_s):
                result = await clients[key].call_tool(tool.name, block.input)
            problem = check_structured(tool, result)
            if problem:
                content = problem
            else:
                content, is_error = to_claude_content(result), bool(result.is_error)
        except TimeoutError:
            content = (f"The tool did not answer within {policy.timeout_s} seconds and was "
                       "stopped. Try once more. If it fails again, tell the user it is slow.")
        except Exception as exc:
            content = f"Tool call failed ({type(exc).__name__}). Check the arguments and try again."

    audit({"ts": time.time(), "server": key, "tool": tool.name if tool else None,
           "args": _redact(block.input, policy.redact),
           "seconds": round(time.monotonic() - started, 3),
           "is_error": is_error, "denied": denied is not None})
    return {"type": "tool_result", "tool_use_id": block.id,
            "content": content, "is_error": is_error}


def build_user_message(tool_results, note=None):
    content = list(tool_results)
    if note:
        content.append({"type": "text", "text": note})
    return {"role": "user", "content": content}


async def run_input_required(session, name, arguments, answer, max_rounds=10):
    responses, state = None, None
    for _ in range(max_rounds):
        result = await session.call_tool(
            name, arguments, input_responses=responses,
            request_state=state, allow_input_required=True)
        if not hasattr(result, "input_requests"):
            return result
        requests = result.input_requests or {}
        responses = {key: await answer(key, req) for key, req in requests.items()} or None
        state = result.request_state
    raise RuntimeError(f"The server was still asking for input after {max_rounds} rounds.")
```

### C.2 Expected output of `check_plus.py`

53 lines, each starting with `PASS`. There are no other lines, because the module prints nothing. The count: B1 has 9, B2 has 9 (B2h and B2i test the validator cache), B3 has 6, B4 has 18, B5 has 3, B6 has 8.

### C.3 The reasoning for each decision

**`to_claude_content` returns one block per block, and never an empty list.** Claude's `tool_result` content takes text, image, document and search_result blocks, and has no audio block. Text and image map directly. A resource link becomes a line with its URI, because the model cannot follow a link by itself, and a link a tool returns is not guaranteed to be in `resources/list`. Audio is named as left out, so the model knows something existed. An unknown kind is named, not dropped. An empty result gets a sentence: an empty `tool_result` looks like a bug to the model. A cap is applied per text block, with a marker, because the bare `Client` has no size guard (Claude Code and the Agent SDK do, but your client does not).

**The `kind == "resource"` branch tests `hasattr(b.resource, "text")`.** An embedded resource holds either text or a blob. Text can go to the model as text. A blob falls into the last branch and is named, which is honest: this client cannot show it.

**`check_structured` uses `is None`, not "falsy".** `{}` and `0` and `[]` are valid JSON payloads. Treating them as "missing" would report a false problem, or hide a real mismatch (check B2g). `structuredContent` can be any JSON value. A failed tool returns no structured content, so it is skipped: that is not a schema fault. The message holds a count and never the payload, because the payload is exactly what failed validation and may hold user data.

**Why `Draft202012Validator`.** The specification says the schema is JSON Schema 2020-12 when it carries no `$schema`. The SDK pages did not name a validator, so the library is your choice. The reference builds the validator once per tool and keeps it in `_VALIDATORS` (checks B2h and B2i), because compiling a schema on every call is wasted work for a hot tool. The key is `id(tool)`, because a tool object may be unhashable (the check kit's tools are `SimpleNamespace` objects) and the tool name alone could repeat across servers. The known weakness: `id` can be reused after a tool object is freed, and the cache never empties. In a long-lived client, key by `(server_key, tool.name)` and clear the entry when the server sends a tools-changed notification or you re-list its tools. Naming `Draft202012Validator` at module level, and calling it only as `Draft202012Validator(schema)`, is what lets the check script count how many are built.

**`build_routes` cleans after prefixing, and keeps the tool object.** Cleaning the final string handles a dot, a space in the server key, and a length problem in one rule (checks B3a, B3e, B3f). The collision check follows the cleaning, because `a.b` and `a_b` are different MCP names that become one Claude name (check B3d). The prefix is a key you choose, not `serverInfo.name`, which the specification says not to rely on for uniqueness. `routes` holds `(key, tool)` so the dispatcher can read `tool.name` for the wire and `tool.output_schema` for validation with one lookup. A table that held only the name would need a second lookup, and drift.

**`guarded_call` checks the allowlist before it asks the human.** A tool that is not allowed at all should never reach a person's screen. A confirmed tool is allowed in principle, so the human is the last gate. The `confirm` set is yours, not the server's `destructiveHint` annotation, because annotations are untrusted unless the server is trusted.

**The human is the `ask` argument.** A hard-wired `input()` blocks the event loop and cannot be tested offline. Passing a function makes the module testable, and a real system can pass an async-aware one later. The prompt carries the Claude name and the argument names. A real approval screen should show the values to the person, because the specification says to show inputs before the call to prevent exfiltration. Keeping values out of the prompt string here keeps them out of logs. That trade-off is listed as a gap in the rubric.

**The server gets the real name and the real arguments.** Redaction is for the audit record only. If you redacted the arguments you send, the call would break (check B4a has both halves: the server sees `sekret-abc`, the record does not).

**One `tool_result` and one audit record on every path.** Denied, declined, approved, timed out, failed and invalid all produce both, from one place at the end of the function. That is why the function has no early `return`. An early return on the denial path is the shape of fault 4 in the debug task, and an early return also loses the audit line.

**`TimeoutError` is caught before `Exception`.** A timeout is an exception, so the general branch would swallow it and hide the better message. `asyncio.timeout` needs Python 3.11 or later and raises the built-in `TimeoutError` there.

**The exception branch sends the type and not the text.** This is content team advice (no official source covers it; resources.md section 7): send only the exception type to the model, and log the full text. The text of an unknown exception may hold a secret (check B4f plants `password=hunter2` to test this). The type is enough for the model to say something useful, and the log can hold more detail under your control. Note: the lesson's own `guarded_call` currently still sends the text (review item 1); this solution follows the advice, not the lesson's current code.

**The schema breach is reported as an error.** The server broke its own contract, so the model should not build on the data. The alternative is to log and pass on the text content. Either is defensible. The rule is to decide in advance and to tell the model something short.

**`build_user_message` puts results first.** The user message that follows a `tool_use` message must lead with its `tool_result` blocks. Text goes after them. A note first causes the "tool_use ids were found without tool_result blocks immediately after" error (mistake 16).

**`run_input_required` is the specification's rules, written out.** Same tool and arguments every round. `input_responses` carries the same keys as `input_requests`. `request_state` is echoed exactly as received, and it is never parsed, changed or invented: if none was received, `None` is passed. A state-only round is retried with the state and no responses, and `answer` is not called. The loop stops at `max_rounds`, like the SDK's `input_required_max_rounds` (default 10), so a server that never stops asking cannot hold the client for ever. The test for "input required" is `hasattr(result, "input_requests")` because the check kit's stand-in is not the real class. The SDK multi-round-trip page shows the real import as `from mcp.types import InputRequiredResult`; confirm it in your installed version. In real code the test is `isinstance(result, InputRequiredResult)`, and the loop body becomes `if not isinstance(result, InputRequiredResult): return result`. The attribute form is weaker, because any object that carries an `input_requests` field would match. In `mode="auto"` the SDK does this loop for you, and you write only the callbacks. Writing it by hand is for understanding, and for the manual route (`client.session.call_tool(..., allow_input_required=True)`).

### C.4 Known limits of this answer

- `redact` looks only at top-level key names. A secret inside a value, or inside a nested object, is not found.
- The prompt to the human shows names only. A real approval screen must show the values.
- The audit record goes to a function you pass in. A durable, tamper-evident log is topic 10.7.
- `ask` is synchronous. For many concurrent sessions, use an async approval channel.
- No test of the real SDK: the input-required objects are stand-ins, and no working server was found to test the real loop.
- The elicitation MUSTs (show which server is asking, decline and cancel options, URL consent, never pre-fetch a URL) belong to the UI layer and are not exercised here.
- Image attribute names (`mime_type`) are the lesson's assumption. Confirm with `ImageContent.model_fields` (lab step 12).
