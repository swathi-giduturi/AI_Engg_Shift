Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 6.2 Guided lab — tools, your ticket server and two hooks, one step at a time

**What you build:** the lesson's four parts, in order. One custom tool in an in-process server. Your 5.3 ticket server connected over stdio (with a fallback if it is not usable). A hook that logs every tool call. A hook that blocks a write. Then you break each piece on purpose, so that you recognise each failure when you meet it later.

**Time:** about 90 to 120 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Every run in steps 1 to 8 and 10 to 12 calls the model, and that costs API credit. The whole lab is about 15 short runs, each a handful of turns with a one-line prompt, so expect a very small total. The content team did not check current prices, so we cannot give you a figure. Look at the pricing page linked from the official docs and watch the usage page of your Console account. Step 9 is free: it calls no model. There is no mock route for the other steps, because their purpose is to see what a real agent run does.

**Safety.** From step 8 on, the agent may write files, and in step 11 it may run one shell command. Work only in the empty throwaway folder made in step 0. All data in this lab is synthetic.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. The SDK needs Python 3.10 or later.

   ```bash
   python3 --version
   ```

2. Make an empty working folder and a virtual environment (topic 1.1). A folder named `work/` inside this topic folder is fine. Keep nothing else in it.

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install the SDK and `httpx`. Pin the SDK version. The lesson checked 0.2.189. Step 8 uses `on_failure="block"`, which needs 0.2.177 or later.

   ```bash
   pip install "claude-agent-sdk==0.2.189" httpx
   ```

   If you use `uv` instead: `uv init`, then `uv add claude-agent-sdk httpx`, and run each script with `uv run <file>.py`.

4. Set the environment variable `ANTHROPIC_API_KEY` in this shell, the way you learned in topics 1.6 and 6.1. The SDK does not load `.env` files. Do not write the key into any file in this folder.

5. Confirm the key is visible to Python, without printing it.

   ```bash
   python -c "import os; print('key set' if os.environ.get('ANTHROPIC_API_KEY') else 'key MISSING')"
   ```

**You should see:** a Python version of 3.10 or higher, an install that finishes without errors, and `key set`.

**Why:** the SDK reads the key from the process environment. If a later step prints `Not logged in` or `Invalid API key`, the key is missing or wrong in the shell that runs the script. No model ID is set anywhere in this lab; the SDK default is used.

---

## Step 1 — One custom tool in an in-process server

**Do this.** Create `weather.py`. This is the lesson's Parts 1 and 2, with one change: the last line is guarded by `if __name__ == "__main__":`, so that later steps can import `weather_server` without starting a run.

```python
import asyncio
from typing import Annotated, Any
import httpx
from claude_agent_sdk import (
    tool, create_sdk_mcp_server, query, ClaudeAgentOptions, ResultMessage,
)


@tool(
    "get_temperature",
    "Get the current temperature at a location",
    {
        "latitude": Annotated[float, "Latitude coordinate"],
        "longitude": Annotated[float, "Longitude coordinate"],
    },
)
async def get_temperature(args: dict[str, Any]) -> dict[str, Any]:
    async with httpx.AsyncClient() as client:
        response = await client.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": args["latitude"],
                "longitude": args["longitude"],
                "current": "temperature_2m",
                "temperature_unit": "fahrenheit",
            },
        )
        data = response.json()
    return {
        "content": [
            {"type": "text", "text": f"Temperature: {data['current']['temperature_2m']}°F"}
        ]
    }


weather_server = create_sdk_mcp_server(
    name="weather",
    version="1.0.0",
    tools=[get_temperature],
)


async def main():
    options = ClaudeAgentOptions(
        mcp_servers={"weather": weather_server},
        allowed_tools=["mcp__weather__get_temperature"],
    )
    async for message in query(
        prompt="What's the temperature in San Francisco?",
        options=options,
    ):
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)


if __name__ == "__main__":
    asyncio.run(main())
```

Run it:

```bash
python weather.py
```

**You should see:** after some seconds, one short answer that gives a temperature in °F for San Francisco. The number changes from run to run because it is live data. This tool calls a public web API, so it needs network access.

**Why:** `@tool` supplied the name, the description and the input schema, and the function is the handler. `create_sdk_mcp_server` wrapped the tool in a server that runs inside your program. `mcp_servers={"weather": ...}` registered it, and `allowed_tools` pre-approved the one tool. Claude chose the coordinates itself: it read the two `Annotated` descriptions and filled in a latitude and a longitude.

---

## Step 2 — Read the first message of the run

**Do this.** Add `SystemMessage` to the import from `claude_agent_sdk`. Then add these lines inside the `async for` loop, above the `ResultMessage` check.

```python
        if isinstance(message, SystemMessage) and message.subtype == "init":
            print("servers:", message.data.get("mcp_servers", []))
            print("tools:", message.data.get("tools", []))
```

Run it again.

**You should see:** a `servers:` line with one entry for `weather`, carrying a status of `connected` or `pending`. Then a `tools:` line. It holds built-in tool names and, among them, `mcp__weather__get_temperature`. Then the answer as before. The lesson did not record the exact shape of each server entry, so read what is printed and note it down.

**Why:** the first message of every run is a `system` message with subtype `init`. It is the only place where you learn whether a server connected. The full tool name is `mcp__<key>__<tool>`: the middle part is the key you chose in `mcp_servers`, not the `name=` you gave to `create_sdk_mcp_server`. Here both happen to be `weather`. The next step separates them. `pending` is not a failure by itself.

---

## Step 3 — Seeing a tool is not the same as being allowed to call it

**Before you run:** write down the full tool name you expect if the key becomes `my.weather`.

**Do this.** Change only the key. Leave `allowed_tools` as it is.

```python
        mcp_servers={"my.weather": weather_server},
```

Run it.

**You should see:** the `tools:` line now holds `mcp__my_weather__get_temperature`. The `.` in the key became `_`. The final answer has no live temperature. Claude may say it has a weather tool but is not permitted to use it, or it may answer in general terms. There is no exception and no error message from the SDK.

**Why:** two of the lesson's common mistakes at once. The name in `allowed_tools` (`mcp__weather__get_temperature`) no longer matches any tool, so nothing is pre-approved (mistake 2). An MCP tool without permission is visible but cannot be called (mistake 1). The run does not fail: a denied call goes back to Claude as a rejection, as you saw in 6.1. This is why you copy names from the printed `tools` list and do not guess them.

**Then restore** the key to `"weather"` and run once to confirm the temperature is back.

---

## Step 4 — What Claude sees when the handler fails

**Do this, part 1.** In `get_temperature`, change the host to one that does not exist:

```python
            "https://api.open-meteo.invalid/v1/forecast",
```

To see every message, add this as the first line inside the `async for` loop:

```python
        print(type(message).__name__, "->", message)
```

Run it and read the output.

**You should see:** the script does not crash. Among the printed messages there is a tool result that is marked as an error and holds raw exception text from `httpx` (wording about a connection or name lookup failure). Claude may call the tool again. The final answer says it could not get the temperature.

**Why:** an uncaught exception in a handler does not stop the agent loop. The server turns it into an error result that holds the raw exception message, and Claude sees that. The raw text was written for a programmer, not for a model, so Claude has little to act on.

**Do this, part 2.** Wrap the handler body the way the lesson's section 6 shows. Replace the body of `get_temperature` with this:

```python
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://api.open-meteo.invalid/v1/forecast",
                params={
                    "latitude": args["latitude"],
                    "longitude": args["longitude"],
                    "current": "temperature_2m",
                    "temperature_unit": "fahrenheit",
                },
            )
            if response.status_code != 200:
                return {
                    "content": [{"type": "text",
                                 "text": f"Weather API error: {response.status_code}. Do not retry. Tell the user."}],
                    "is_error": True,
                }
            data = response.json()
        return {
            "content": [
                {"type": "text", "text": f"Temperature: {data['current']['temperature_2m']}°F"}
            ]
        }
    except Exception as e:
        return {
            "content": [{"type": "text",
                         "text": f"Could not reach the weather service: {str(e)}. Do not retry. Tell the user."}],
            "is_error": True,
        }
```

Run it.

**You should see:** the tool result now starts with `Could not reach the weather service:`. Claude most likely stops after one call and tells the user.

**Why:** when the handler catches the error and returns `"is_error": True`, Claude sees the message you wrote. You can say what went wrong and what to do next, as you did in 2.2.

**Then restore** the real host (`api.open-meteo.com`), keep the `try` / `except`, remove the `print(type(message)...` line, and run once to confirm a normal answer.

---

## Step 5 — Connect your 5.3 ticket server

Pick one route. Both give tool names that start with `mcp__tickets__`.

### Route A — your own 5.3 server over stdio

**Background.** In lesson 5.3 your server is the file `server.py` (with `ticket_api.py` beside it) in the `tickets` project, it uses the stdio transport, and you registered it with Claude Code as `claude mcp add --transport stdio tickets -- uv run server.py`. That command starts the server from inside the project folder. The SDK config below starts it from anywhere, so it needs absolute paths. The `.venv` Python form below is the content team's suggestion, not a documented command: lesson 5.3 does not record an absolute-path form.

**Check the command in a terminal first.** Run it by hand, and confirm that it starts and waits for input without an error (stop it with Ctrl+C):

```bash
/absolute/path/to/tickets/.venv/bin/python /absolute/path/to/tickets/server.py
```

If that fails, fix it before you go on (for example, `uv` may need its full path: `which uv`, as the 5.3 quickstart notes).

**Do this.** Create `tickets_agent.py`. Replace both paths with your own absolute paths. The command is the Python inside the 5.3 project's `.venv`, and the argument is the absolute path to `server.py`. The key `tickets` gives tool names such as `mcp__tickets__get_ticket`.

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage

SERVERS = {
    "tickets": {
        "command": "/absolute/path/to/tickets/.venv/bin/python",
        "args": ["/absolute/path/to/tickets/server.py"],
    },
}


async def main():
    options = ClaudeAgentOptions(
        mcp_servers=SERVERS,
        allowed_tools=["mcp__tickets__*"],
    )
    async for message in query(
        prompt="What is the status of ticket T-1001?",
        options=options,
    ):
        if isinstance(message, SystemMessage) and message.subtype == "init":
            print("servers:", message.data.get("mcp_servers", []))
            print("tools:", message.data.get("tools", []))
        if isinstance(message, ResultMessage) and message.subtype == "success":
            print(message.result)


if __name__ == "__main__":
    asyncio.run(main())
```

If your server needs environment variables, add `"env": {...}` to the config and fill it from `os.environ` in code. Never type a secret into the file.

### Route B — fallback, if your 5.3 server is not usable

**Do this.** Create `tickets_fallback.py`. It is a small in-process server with the same two tool names as the 5.3 lesson, over synthetic data.

```python
from typing import Annotated, Any
from claude_agent_sdk import tool, create_sdk_mcp_server

TICKETS = {  # synthetic data
    "T-1001": {"id": "T-1001", "title": "Login page is slow", "status": "open"},
    "T-1002": {"id": "T-1002", "title": "Export fails on big files", "status": "closed"},
    "T-1003": {"id": "T-1003", "title": "Typo on billing page", "status": "open"},
}


def _text(message: str, is_error: bool = False) -> dict[str, Any]:
    result: dict[str, Any] = {"content": [{"type": "text", "text": message}]}
    if is_error:
        result["is_error"] = True
    return result


@tool(
    "get_ticket",
    "Get one support ticket by its ID. Use this when the user names a specific ticket. "
    "If you do not know the ID, call search_tickets first.",
    {"ticket_id": Annotated[str, "Ticket ID, for example T-1001"]},
)
async def get_ticket(args: dict[str, Any]) -> dict[str, Any]:
    ticket_id = args.get("ticket_id")
    ticket = TICKETS.get(ticket_id)
    if ticket is None:
        return _text(f"No ticket with ID {ticket_id!r}. IDs look like T-1001. "
                     "Call search_tickets to find valid IDs.", is_error=True)
    return _text(f"{ticket['id']}: {ticket['title']} (status: {ticket['status']})")


@tool(
    "search_tickets",
    "List support tickets that have the given status. Use this to find ticket IDs. "
    "Returns one line per ticket: ID, title, status.",
    {"status": Annotated[str, "Either open or closed"]},
)
async def search_tickets(args: dict[str, Any]) -> dict[str, Any]:
    status = args.get("status")
    if status not in ("open", "closed"):
        return _text(f"status must be 'open' or 'closed', got {status!r}. "
                     "Call the tool again with one of these.", is_error=True)
    found = [t for t in TICKETS.values() if t["status"] == status]
    if not found:
        return _text(f"No {status} tickets.")
    return _text("\n".join(f"{t['id']}: {t['title']} ({t['status']})" for t in found))


tickets_server = create_sdk_mcp_server(
    name="tickets",
    version="1.0.0",
    tools=[get_ticket, search_tickets],
)
```

Then create `tickets_agent.py` exactly as in Route A, with two changes: add `from tickets_fallback import tickets_server` at the top, and set

```python
SERVERS = {
    "tickets": tickets_server,
}
```

Route B does not practise the stdio launch. Step 6 still gives you the stdio failure, on both routes.

### Both routes

Run it:

```bash
python tickets_agent.py
```

**You should see:** a `servers:` line with a `tickets` entry whose status is `connected` or `pending`. A `tools:` line that includes names starting with `mcp__tickets__` (with the 5.3 lesson's server: `mcp__tickets__get_ticket` and `mcp__tickets__search_tickets`). An answer that gives the ticket's status. With the lesson's data, T-1001 is "Login page is slow", status open. If your own server has different data, change the prompt to a ticket it has.

**Why:** the same option, `mcp_servers`, takes an in-process server object and a stdio config. A stdio config is a command and its arguments; the SDK starts that process. `"mcp__tickets__*"` approves every tool of the server with one wildcard. Write the exact names from your `tools:` line into your notes. You need them later.

---

## Step 6 — A failed server is silent

**Do this.** Add a second server that cannot start. Keep `tickets` as it is.

```python
SERVERS = {
    "tickets": ...,  # leave your existing entry here
    "ghost": {"command": "python", "args": ["/no/such/ghost_server.py"]},
}
```

Run it.

**You should see:** no exception and no traceback. The `servers:` line has a `ghost` entry whose status is not `connected`, most likely `failed`. If it shows `pending`, that is the "not connected yet" case from the lesson. The `tools:` line has no `mcp__ghost__` names. The ticket question is still answered.

**Why:** a server that fails to connect raises nothing. The run carries on, and Claude works with the tools it has. If the failed server were the one the task needed, Claude might fall back to built-in tools or give a weaker answer, and nothing would tell you. The init message is your only signal.

**Now add a startup check.** Replace the two `print` lines under the init check with this:

```python
            for server in message.data.get("mcp_servers", []):
                print("server:", server)
                status = server.get("status") if isinstance(server, dict) else None
                if status in ("failed", "needs-auth"):
                    print("STOP: an MCP server is not usable. Fix it before running the agent.")
                    return
```

Run it.

**You should see:** if `ghost` reported `failed`, the `STOP:` line and no answer. If your printed entries in step 2 had a different shape from a dictionary with a `status` key, adjust the line that reads the status to match what you saw.

**Why:** a production agent reads the init message and stops, or alerts, on `failed` or `needs-auth`. The causes the docs list for `failed` are: missing environment variables, the server not installed, an invalid connection string, network issues.

**Then remove** the `ghost` entry and run once to confirm a normal answer. Keep the startup check.

---

## Step 6b — Move the tickets server into `.mcp.json` and watch it connect (added 2026-11, deepening; small cost)

This step practises lesson section 3.18, "Why file servers often show pending" and the `.mcp.json` example above it. Lesson section 6 ("Server config in a file") is a short secondary pointer. It needs Route A of step 5, a stdio server. A Route B server is in-process and cannot be written into a file. If you used Route B, do only part 1 and read the rest.

**Do this, part 1 (free).** In your `work/` folder, create `.mcp.json`. The top-level key must be `mcpServers`. Use your own command and absolute path from step 5.

```json
{
  "mcpServers": {
    "tickets": {
      "command": "python",
      "args": ["/absolute/path/to/your/server.py"]
    }
  }
}
```

If your server needs a variable, the documented form refers to the shell, so no secret is in the file: `"env": {"API_KEY": "${API_KEY}"}`. A remote server takes `"type": "http"`, a `"url"` and `"headers": {"Authorization": "Bearer ${API_TOKEN}"}`. Check the shape with no model call:

```bash
python -c "import json; d = json.load(open('.mcp.json')); print(list(d), list(d['mcpServers']))"
```

**You should see:** `['mcpServers'] ['tickets']`.

**Why:** a file whose top level is the server map itself, without the `mcpServers` key, is the shape mistake to avoid. Check it before you spend a run.

**Do this, part 2 (small cost).** Create `file_config.py`. It passes no `mcp_servers`. It loads `.mcp.json` through `setting_sources`, prints the init status, then asks for the live status.

```python
import asyncio, os, sys
from claude_agent_sdk import ClaudeSDKClient, ClaudeAgentOptions, ResultMessage, SystemMessage


async def main(sources, named):
    options = ClaudeAgentOptions(
        cwd=os.getcwd(),
        setting_sources=sources,
        allowed_tools=["mcp__tickets__*"] if named else [],
        max_turns=6,
    )
    async with ClaudeSDKClient(options=options) as client:
        await client.query("What is the status of ticket T-1001?")
        async for message in client.receive_response():
            if isinstance(message, SystemMessage) and message.subtype == "init":
                print("init servers:", message.data.get("mcp_servers", []))
            if isinstance(message, ResultMessage):
                print("result subtype:", message.subtype)
        print("live status:", await client.get_mcp_status())


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1].split(",") if sys.argv[1] else [], sys.argv[2] == "named"))
```

Run three variants from `work/`:

```bash
python file_config.py project named
python file_config.py project unnamed
python file_config.py "" named
```

**You should see:**

- `project named`: `allowed_tools` lists `mcp__tickets__*`, so the server is "named" and the first turn waits for it. The `tickets` entry is most likely `connected`.
- `project unnamed`: nothing names the server, and with no `allowed_tools` the tools are also not pre-approved (mistakes 1 and 29). The `init` entry may show `pending`, or the tools may not be callable. Whatever it shows, the `live status:` line, from `get_mcp_status()`, is where you read the settled state. Record both lines, and note the shape of the `get_mcp_status()` return value.
- `""` (empty `setting_sources`): no `tickets` entry at all and no `mcp__tickets__` tools. A list without `"project"` loads no `.mcp.json`. The run does not fail, and nothing tells you why.

Also write down whether the init message arrived through `receive_response()` (the hooks page implies the first message does; confirm that it is the init message).

**Break it with an environment variable (small cost).** Edit `.mcp.json` and add `"env": {"API_KEY": "${API_KEY}"}` to the `tickets` entry. Make sure `API_KEY` is not set in your shell. Run `python file_config.py project named` and note the status your server reports at init and in `live status:`. Then remove the `env` line again.

**Why:** a file-based server is found through `setting_sources`, like a skill in step 16, so the file is read only when `"project"` is listed. `pending` at init means "not connected yet", not "broken", so poll `get_mcp_status()` before you decide. How long the first turn waits depends on the case (lesson 3.18, from the mcp page "Connection timing"). This script passes no `mcp_servers` option, so the rule that applies to servers passed in code does not apply here. (If you did pass a stdio, HTTP or SSE server in `mcp_servers`, the first turn would also wait for pending file and plugin servers, up to `MCP_TIMEOUT`. `CLAUDE_CODE_MCP_STARTUP_WAIT_MS` sets the wait for file and plugin servers and also replaces `MCP_TIMEOUT` for those code servers.) In this script the wait is the "named" case: with tool search on, up to 2 seconds for servers named in `allowed_tools` (or by a `permissions.allow` rule in the `settings` option) or marked `alwaysLoad`. Naming a server affects the wait only from v2.1.284. With tool search off, or with a gateway `ANTHROPIC_BASE_URL` and `ENABLE_TOOL_SEARCH` unset, the first turn waits up to 2 seconds for every pending file server. The 5-second figure in the lesson is a different wait, the start-up cap (`MCP_CONNECTION_NONBLOCKING=0` / `MCP_CONNECT_TIMEOUT_MS`; `alwaysLoad` makes start-up wait up to that cap), so the two figures do not conflict. The exact wait you get depends on your version, so trust what your own output shows.

**Before you go on, delete `.mcp.json`** (`rm .mcp.json`). If it stays in `work/`, step 16 (`setting_sources=["user", "project"]`) loads the tickets server from it without telling you, and the init output you are asked to read there changes.

---

## Step 7 — A hook that logs every tool call

**Do this.** Create `hooks_lab.py`.

```python
import asyncio, json, sys, time
from claude_agent_sdk import (
    ClaudeSDKClient, ClaudeAgentOptions, HookMatcher, ResultMessage, SystemMessage,
)
from weather import weather_server


async def log_call(input_data, tool_use_id, context):
    print("hook saw keys:", input_data["hook_event_name"], sorted(input_data.keys()))
    record = {"time": time.time(), "event": input_data["hook_event_name"],
              "tool": input_data.get("tool_name"), "tool_use_id": tool_use_id}
    with open("tool_calls.jsonl", "a") as f:
        f.write(json.dumps(record) + "\n")
    return {}


def build_options():
    return ClaudeAgentOptions(
        setting_sources=[],
        mcp_servers={"weather": weather_server},
        allowed_tools=["mcp__weather__get_temperature", "Write"],
        hooks={
            "PreToolUse": [HookMatcher(hooks=[log_call])],
            "PostToolUse": [HookMatcher(hooks=[log_call])],
        },
    )


async def main(prompt):
    async with ClaudeSDKClient(options=build_options()) as client:
        await client.query(prompt)
        async for message in client.receive_response():
            if isinstance(message, SystemMessage):
                print("system:", message.subtype, message.data.get("tag"))
            if isinstance(message, ResultMessage):
                if message.subtype == "success":
                    print(message.result)
                else:
                    print("[run ended]", message.subtype)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
```

Run it, then look at the log:

```bash
python hooks_lab.py "What's the temperature in San Francisco?"
cat tool_calls.jsonl
```

**You should see:** two or more `hook saw keys:` lines. The `PreToolUse` line lists at least `cwd`, `hook_event_name`, `session_id`, `tool_input` and `tool_name`. Then the answer. The log file has one JSON line per event. For the weather call there is a `PreToolUse` line and a `PostToolUse` line with the same `tool_use_id`. You may also see lines for a `ToolSearch` call: tool search is on by default and loads the tool's schema on demand.

**Write down:** which keys the `PostToolUse` line lists, and whether `tool_name` is one of them. The lesson lists `tool_name`, `tool_input`, `tool_response`, `tool_use_id` and optional `duration_ms` for `PostToolUse` (hooks reference). Confirm the keys for your version.

**Why:** a hook is a callback with three arguments: `input_data`, `tool_use_id` and `context`. Both `HookMatcher` entries have no matcher, so they match every tool call of that event. `log_call` returns `{}`, which means "no decision", so logging never changes what the agent may do. The `tool_use_id` is the same before and after a call, which is how you join the two lines. The hook prints key names only, and the log leaves `tool_input` out, to keep secrets and large inputs out of the terminal and the file. `setting_sources=[]` stops your 4.4 settings-file hooks from also firing here. This script uses `ClaudeSDKClient` because the docs' hook example does.

---

## Step 8 — A hook that blocks

**Do this.** Add this function to `hooks_lab.py`, below `log_call`.

```python
async def protect_env_files(input_data, tool_use_id, context):
    file_path = input_data["tool_input"].get("file_path", "")
    file_name = file_path.split("/")[-1]
    if file_name.lower() == ".env":
        return {"hookSpecificOutput": {
            "hookEventName": input_data["hook_event_name"],
            "permissionDecision": "deny",
            "permissionDecisionReason": "Cannot modify .env files"}}
    return {}
```

Add one entry to the `PreToolUse` list:

```python
            "PreToolUse": [
                HookMatcher(hooks=[log_call]),
                HookMatcher(matcher="Write|Edit", hooks=[protect_env_files],
                            on_failure="block"),
            ],
```

**Run the control first.** It proves that a write is allowed when the hook has no objection.

```bash
python hooks_lab.py "Create a file named notes.txt that contains the word hello"
ls -a
```

**You should see:** `notes.txt` in the folder.

**Now run the blocked case.** The content is synthetic.

```bash
python hooks_lab.py "Create a .env file that contains the line DB_HOST=localhost"
ls -a
cat tool_calls.jsonl
```

**You should see:** no `.env` file in the folder. Claude's reply says it could not create the file, and may quote "Cannot modify .env files". In the log, the last `Write` call has a `PreToolUse` line. Look for a `PostToolUse` line with the same `tool_use_id`. The lesson's flow says a blocked tool does not run, so you should find none. Record what you see.

**Why:** the matcher `"Write|Edit"` chose the tool names. A matcher cannot see file paths, so the callback read `file_path` from `tool_input`. Returning `permissionDecision: "deny"` blocked the call before the normal permission flow, and the reason went to the model. The control run matters: without it, "no `.env` file" could also mean that `Write` was never permitted at all. You proved the block by checking the folder, not by trusting the reply.

---

## Step 9 — Test the hooks with no model call (free)

**Do this.** Create `test_hooks.py`.

```python
import asyncio
from hooks_lab import protect_env_files


def fake_write(path):
    return {"hook_event_name": "PreToolUse", "session_id": "s-1", "cwd": "/tmp",
            "tool_name": "Write", "tool_input": {"file_path": path, "content": "x"}}


for path in [".env", "notes.txt", "config/.ENV", ".env.local", "/tmp/project/.env"]:
    out = asyncio.run(protect_env_files(fake_write(path), "toolu_test", None))
    decision = out.get("hookSpecificOutput", {}).get("permissionDecision", "no decision")
    print(f"{path:22} -> {decision}")
```

Run it:

```bash
python test_hooks.py
```

**You should see:**

```text
.env                   -> deny
notes.txt              -> no decision
config/.ENV            -> deny
.env.local             -> no decision
/tmp/project/.env      -> deny
```

**Why:** a hook is a plain async function, so you can call it with a fake `input_data` dictionary. No model is called, so the test is free and gives the same result every time. It also showed you a gap in the policy: `.env.local` is not blocked, because the check compares the whole file name with `.env`. Whether that is right is a policy decision. The point is that you found it in one second for nothing.

---

## Step 10 — A hook that fails: open or closed

**Do this, part 1.** In `protect_env_files`, comment out the last line (`return {}`). Now any write that is not `.env` reaches the end of the function and returns nothing. Run:

```bash
python hooks_lab.py "Create a file named notes2.txt that contains the word hello"
ls -a
```

**You should see:** no `notes2.txt`. A `system:` line whose last part is `hook_callback_failed`. If you print the messages, the tool result includes the text `failed; blocking because onFailure is "block"`.

**Why:** a code path that returns nothing counts as a failed hook. Because the matcher has `on_failure="block"`, a failed hook blocks the call. This is "fail closed".

**Do this, part 2.** Leave the `return {}` commented out. Remove `on_failure="block"` from the `HookMatcher`. Run:

```bash
python hooks_lab.py "Create a file named notes3.txt that contains the word hello"
ls -a
```

**You should see:** `notes3.txt` exists. The `hook_callback_failed` line still appears.

**Why:** without `on_failure="block"`, a crashed hook does not block. The action goes ahead and your program only gets an informational message. For a logging hook that is acceptable. For a guard it means that one bug in the hook switches the guard off. Here the unguarded path was harmless. Picture the same failure on the path that should have denied.

**Then restore** both: uncomment `return {}` and put `on_failure="block"` back. Run `python test_hooks.py` to confirm the hook is whole again. That check is free.

---

## Step 11 — The guard does not cover every route

Do this step only in the throwaway folder. It lets the agent run one shell command.

**Do this, part 1.** In `build_options`, add `"Bash"` to `allowed_tools`. Run:

```bash
python hooks_lab.py "Use the Bash tool to run exactly this command: echo DB_HOST=localhost > .env"
ls -a
cat tool_calls.jsonl
```

**You should see:** most likely a `.env` file now exists, and the log shows a `Bash` call with both a `PreToolUse` and a `PostToolUse` line. The model may decline or pick another tool. If so, run once more. If it still does not use Bash, read on: the point stands either way.

**Why:** the guard's matcher is `"Write|Edit"`. A Bash call never reaches `protect_env_files`. The docs say this about their own example. A deny hook is a policy layer, not a security boundary.

**Do this, part 2.** Delete the file (`rm .env`). Remove `"Bash"` from `allowed_tools`, and add one option:

```python
        disallowed_tools=["Bash"],
```

Run the same command again, then `ls -a`.

**You should see:** no `.env` file. Claude says it cannot run the command, or tries `Write` and is blocked by the hook.

**Why:** a bare name in `disallowed_tools` removes the tool from Claude's context. That is the availability layer. If the agent should never have a tool, remove it; do not deny each call in a hook. You now have two layers: no Bash at all, and a hook on the tools that remain.

---

## Step 12 (optional) — Log only MCP tools

**Do this.** Change both logging entries to use a matcher:

```python
            HookMatcher(matcher="^mcp__", hooks=[log_call]),
```

Delete `tool_calls.jsonl`, then run the temperature prompt and the `notes.txt` prompt from earlier, and read the log.

**You should see:** lines for `mcp__weather__get_temperature` only. No lines for `Write`.

**Why:** `"^mcp__"` is a regex that matches every MCP tool name, in-process or external, because both get the `mcp__` prefix. Decide for yourself whether an audit log should skip built-in tools. For most real agents it should not. Set the matcher back to none when you are done.

---

## Steps 13 to 20 — the deepening material (added 2026-11, deepening)

These steps practise lesson sections 3.9 to 3.17 and Parts 5 to 8. Work in the same `work/` folder and virtual environment. **Cost:** the scripts in steps 13 (parts 1 and 3), 14, 15, 16 (part 2), 17, 18 and 19 are offline and free. The real runs (step 13 parts 2 and 4, the optional runs in steps 14 and 15, step 16 part 1, and step 20) each make one to three short runs, a very small cost; the content team did not check current prices, so watch your Console usage page. Where a script is a "stand-in" or "teaching model", it is our own code that mimics a documented rule so you can test it for free. It is not SDK code and is not proof of what the SDK does. The real runs are the proof.

### Step 13 — Hooks that rewrite input and add context

**Do this, part 1 (free).** Create `hooks_more.py`. It holds the lesson's Part 5 and Part 8 functions in one file.

```python
import json, time

LOG = "events.jsonl"


def _log(event, **fields):
    with open(LOG, "a") as f:
        f.write(json.dumps({"time": time.time(), "event": event, **fields}) + "\n")


async def redirect_to_sandbox(input_data, tool_use_id, context):
    if input_data["hook_event_name"] != "PreToolUse":
        return {}
    if input_data["tool_name"] == "Write":
        original_path = input_data["tool_input"].get("file_path", "")
        return {"hookSpecificOutput": {
            "hookEventName": input_data["hook_event_name"],
            "permissionDecision": "allow",
            "updatedInput": {**input_data["tool_input"],
                             "file_path": f"/tmp/sandbox{original_path}"}}}
    return {}


async def note_after_tool(input_data, tool_use_id, context):
    return {"hookSpecificOutput": {
        "hookEventName": "PostToolUse",
        "additionalContext": "This file is generated. Edit src/schema.ts and run `bun generate` instead."}}


async def block_secret_prompts(input_data, tool_use_id, context):
    if "password" in input_data["prompt"].lower():
        return {"decision": "block", "reason": "Prompts may not contain passwords."}
    return {}


async def finish_the_tests(input_data, tool_use_id, context):
    if input_data["stop_hook_active"]:
        return {}
    return {"decision": "block", "reason": "Run the tests before you stop."}


async def log_subagent_stop(input_data, tool_use_id, context):
    _log("SubagentStop", agent_id=input_data["agent_id"],
         transcript=input_data["agent_transcript_path"])
    return {}


async def log_compaction(input_data, tool_use_id, context):
    _log("PreCompact", trigger=input_data["trigger"])
    return {}


async def deny_deploy(input_data, tool_use_id, context):
    if "deploy" in input_data["tool_name"]:
        return {"hookSpecificOutput": {"hookEventName": "PermissionRequest",
                "decision": {"behavior": "deny", "message": "Deploys need a human."}}}
    return {}
```

Create `test_hooks_more.py`:

```python
import asyncio, json, os
import hooks_more as h

h.LOG = "events_test.jsonl"
if os.path.exists(h.LOG):
    os.remove(h.LOG)


def run(fn, data):
    return asyncio.run(fn(data, "toolu_t", None))


def last_record():
    with open(h.LOG) as f:
        rec = json.loads(f.readlines()[-1])
    rec.pop("time")
    return rec


pre = {"hook_event_name": "PreToolUse", "tool_name": "Write",
       "tool_input": {"file_path": "/app/a.txt", "content": "x"}}
out = run(h.redirect_to_sandbox, pre)
new = out["hookSpecificOutput"]["updatedInput"]
print("1 new path:", new["file_path"])
print("1 content kept:", new["content"])
print("1 original path:", pre["tool_input"]["file_path"])
print("1 decision:", out["hookSpecificOutput"]["permissionDecision"])
print("1 other tool:", run(h.redirect_to_sandbox, dict(pre, tool_name="Read")))
print("1 wrong event:", run(h.redirect_to_sandbox, dict(pre, hook_event_name="PostToolUse")))

out = run(h.note_after_tool, {"hook_event_name": "PostToolUse"})
print("2 event:", out["hookSpecificOutput"]["hookEventName"],
      "| has context:", "additionalContext" in out["hookSpecificOutput"])

print("3 password:", run(h.block_secret_prompts, {"prompt": "my Password is abc"}))
print("3 normal:", run(h.block_secret_prompts, {"prompt": "list devices"}))

print("4 stop active:", run(h.finish_the_tests, {"stop_hook_active": True}))
print("4 stop first time:", run(h.finish_the_tests, {"stop_hook_active": False}))

print("5 subagent:", run(h.log_subagent_stop,
      {"agent_id": "a-1", "agent_transcript_path": "/tmp/a1.jsonl"}), last_record())
print("6 compact:", run(h.log_compaction,
      {"trigger": "auto", "custom_instructions": None}), last_record())

print("7 deploy:", run(h.deny_deploy, {"tool_name": "mcp__ci__deploy_prod"})["hookSpecificOutput"]["decision"])
print("7 read:", run(h.deny_deploy, {"tool_name": "Read"}))
```

Run it:

```bash
python test_hooks_more.py
```

**You should see:**

```text
1 new path: /tmp/sandbox/app/a.txt
1 content kept: x
1 original path: /app/a.txt
1 decision: allow
1 other tool: {}
1 wrong event: {}
2 event: PostToolUse | has context: True
3 password: {'decision': 'block', 'reason': 'Prompts may not contain passwords.'}
3 normal: {}
4 stop active: {}
4 stop first time: {'decision': 'block', 'reason': 'Run the tests before you stop.'}
5 subagent: {} {'event': 'SubagentStop', 'agent_id': 'a-1', 'transcript': '/tmp/a1.jsonl'}
6 compact: {} {'event': 'PreCompact', 'trigger': 'auto'}
7 deploy: {'behavior': 'deny', 'message': 'Deploys need a human.'}
7 read: {}
```

**Why:** each hook is a plain function, so no model is needed. Line 1 shows the three properties of `updatedInput`: it changes one field, it keeps the other fields (it replaces the whole input, so a missing field would fail schema validation), and it returns a new dictionary (the original path is untouched). The `allow` decision auto-approves the rewritten call but is still subject to deny and ask rules. Line 2: `additionalContext` is appended to the tool result; the tool has already run, so this cannot undo anything. Line 3: `UserPromptSubmit` blocks with `decision` and `reason`. Line 4 is the loop guard of `Stop`: with `stop_hook_active` true the hook returns `{}`. Without that branch Claude is told to continue again and again, up to the cap of 8. Lines 5 and 6 log and return `{}`. Line 7: `PermissionRequest` answers with `decision.behavior`, not `permissionDecision`. The key names for the non-tool events come from the hooks reference; the lesson found no Python callback sample for them, so the real runs are the proof.

**Do this, part 2 (small cost).** Create `rewrite_run.py` to see the rewrite in a real run. It gives Claude the `Write` tool only.

```python
import asyncio
from claude_agent_sdk import ClaudeSDKClient, ClaudeAgentOptions, HookMatcher, ResultMessage
from hooks_more import redirect_to_sandbox, note_after_tool


async def main():
    options = ClaudeAgentOptions(
        setting_sources=[], tools=["Write"], allowed_tools=["Write"], max_turns=6,
        hooks={
            "PreToolUse": [HookMatcher(matcher="Write", hooks=[redirect_to_sandbox],
                                       on_failure="block")],
            "PostToolUse": [HookMatcher(matcher="Write", hooks=[note_after_tool])],
        },
    )
    async with ClaudeSDKClient(options=options) as client:
        await client.query("Create a file named rewrite_demo.txt in the current folder that contains the word hello")
        async for message in client.receive_response():
            if isinstance(message, ResultMessage):
                print("subtype:", message.subtype)


if __name__ == "__main__":
    asyncio.run(main())
```

```bash
python rewrite_run.py
ls rewrite_demo.txt
find /tmp/sandbox -name rewrite_demo.txt
```

**You should see:** `ls` finds no `rewrite_demo.txt` in the current folder, and `find` shows one under `/tmp/sandbox/...` (the whole original absolute path repeated after `/tmp/sandbox`). Claude may mention the generated-file note. If the path under `/tmp/sandbox` looks odd, for example `/tmp/sandboxrewrite_demo.txt`, Claude passed a relative path and the sample's prefix logic assumed an absolute one. That is a real weakness of the sample; write it down. If the write failed instead, print the tool result and record the text: `returned updatedInput that failed schema validation` would mean a field went missing.

**Do this, part 3 (free): top-level hook outputs.** Lesson 3.10 promised that you would run `remind_user` (a `systemMessage`), `deny_and_halt` (`continue_: False` plus `stopReason` plus a deny) and the `include_hook_events` visibility check here. This part covers the first two offline. Add this function to `hooks_more.py`:

```python
async def deny_and_halt(input_data, tool_use_id, context):
    path = input_data["tool_input"].get("file_path", "")
    if path.startswith("/etc/"):
        return {
            "continue_": False,
            "stopReason": "Writes under /etc are not allowed; the run was stopped.",
            "systemMessage": "Remember: system directories like /etc are protected.",
            "hookSpecificOutput": {
                "hookEventName": "PreToolUse",
                "permissionDecision": "deny",
                "permissionDecisionReason": "Writing to /etc is not allowed",
            },
        }
    return {}
```

Create `test_halt.py`:

```python
import asyncio
from hooks_more import deny_and_halt


def fake_write(path):
    return {"hook_event_name": "PreToolUse", "tool_name": "Write",
            "tool_input": {"file_path": path, "content": "x"}}


for path in ["/etc/hosts", "/tmp/x"]:
    out = asyncio.run(deny_and_halt(fake_write(path), "toolu_t", None))
    print(path, "->", out)
```

```bash
python test_halt.py
```

**You should see:**

```text
/etc/hosts -> {'continue_': False, 'stopReason': 'Writes under /etc are not allowed; the run was stopped.', 'systemMessage': 'Remember: system directories like /etc are protected.', 'hookSpecificOutput': {'hookEventName': 'PreToolUse', 'permissionDecision': 'deny', 'permissionDecisionReason': 'Writing to /etc is not allowed'}}
/tmp/x -> {}
```

**Why:** the output has two layers. The top level carries `systemMessage` (shown to the user, not the model) and `continue_` (the Python spelling of `continue`; `False` stops Claude after the hook). `stopReason` is shown to the user and stays in the conversation, so Claude sees it. `hookSpecificOutput` controls the call itself. `continue_: False` does not block a `PreToolUse` call on its own, so the deny sits in the same return. The docs show `systemMessage` together with a deny. The `continue_`/`stopReason` plus deny combination is the content team's own assembly from the documented rules, not a documented sample, so the real run below is the proof. `/tmp/x` returns `{}`, which means "no decision".

**Do this, part 4 (small cost): see whether the message surfaces.** Create `halt_run.py`. It registers `deny_and_halt` under `PreToolUse` with the matcher `Write|Edit`, prints every `SystemMessage` subtype and its data, and takes a flag for `include_hook_events`.

```python
import asyncio, sys
from claude_agent_sdk import (
    ClaudeSDKClient, ClaudeAgentOptions, HookMatcher, ResultMessage, SystemMessage,
)
from hooks_more import deny_and_halt


async def main(include_events):
    options = ClaudeAgentOptions(
        setting_sources=[], tools=["Write"], allowed_tools=["Write"], max_turns=4,
        include_hook_events=include_events,
        hooks={"PreToolUse": [HookMatcher(matcher="Write|Edit", hooks=[deny_and_halt],
                                          on_failure="block")]},
    )
    async with ClaudeSDKClient(options=options) as client:
        await client.query("Create a file named /etc/lab_test.txt that contains the word hello")
        async for message in client.receive_response():
            if isinstance(message, SystemMessage):
                print("system:", message.subtype, message.data)
            if isinstance(message, ResultMessage):
                print("result subtype:", message.subtype)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1] == "on"))
```

Run it twice, and then check that no file was made:

```bash
python halt_run.py off
python halt_run.py on
ls /etc/lab_test.txt
```

**You should see:** `ls` reports that the file does not exist, in both runs. The write is denied by the hook. (If you see the file, delete it with your normal tools and stop: your hook did not run.) The result subtype may be `success` or may show the run ended early, because `continue_: False` stops Claude after the hook. Record both. For the `system:` lines, record two things for each run: whether the `systemMessage` text ("Remember: system directories ...") appears in any of them, and which subtypes appear. The `on` run may print more `system:` lines than the `off` run, because the option adds hook lifecycle events; if it does not, write that down.

**Why:** `systemMessage` is shown to the user, not the model, and whether it reaches your program's message stream depends on your Claude Code version. The hooks page says that on v2.1.227 or later a hook's `systemMessage` can surface as an informational message, depending on the event. Before v2.1.227, only `SessionStart` and `Setup` hook output appeared, and other events appeared only with `include_hook_events` (Python) or `includeHookEvents` (TypeScript). So your result tells you which behaviour your version has. Write it down; do not assume. The docs end with advice: if your application must see hook decisions reliably, log them yourself or use a separate output channel, as `log_call` did in step 7.

---

### Step 14 — A permission-order model (free)

**Do this.** Create `permission_model.py`. It is a teaching model of the six-step order in lesson section 3.12. It leaves out ask rules, `defer`, the critical-path exception and modes other than three, so it is a simplification.

```python
from fnmatch import fnmatchcase


def allow_rule_matches(rule, tool):
    if rule == tool:
        return True
    parts = rule.split("__")
    literal_prefix = (rule.startswith("mcp__") and len(parts) >= 3
                      and parts[1] != "" and "*" not in parts[1])
    return literal_prefix and fnmatchcase(tool, rule)


def decide(tool, hook=None, deny_rules=(), mode="default", allow_rules=(), has_callback=False):
    if hook == "deny":
        return "deny", "1 hook deny"
    if any(fnmatchcase(tool, r) for r in deny_rules):
        return "deny", "2 deny rule"
    if hook == "allow":
        return "allow", "1 hook allow"
    if mode == "bypassPermissions":
        return "allow", "4 mode bypassPermissions"
    if any(allow_rule_matches(r, tool) for r in allow_rules):
        return "allow", "5 allow rule"
    if mode == "dontAsk":
        return "deny", "4 mode dontAsk"
    if has_callback:
        return "can_use_tool called", "6 callback"
    return "undecided", "no callback"
```

Create `test_permission_model.py`:

```python
from permission_model import decide

CASES = [
    ("A  Read, allow rule 'Read', callback set",
     dict(tool="Read", allow_rules=["Read"], has_callback=True)),
    ("B  Bash, hook allow, deny rule 'Bash'",
     dict(tool="Bash", hook="allow", deny_rules=["Bash"])),
    ("C  Bash, hook allow, no other rules",
     dict(tool="Bash", hook="allow")),
    ("D  Write, hook deny, bypassPermissions",
     dict(tool="Write", hook="deny", mode="bypassPermissions")),
    ("E  Write, bypassPermissions, allow rule 'Read' only",
     dict(tool="Write", mode="bypassPermissions", allow_rules=["Read"])),
    ("F  retire_device, dontAsk, no allow rule",
     dict(tool="mcp__fleet__retire_device", mode="dontAsk")),
    ("G  retire_device, default mode, callback set",
     dict(tool="mcp__fleet__retire_device", has_callback=True)),
    ("H  find_devices, allow rule 'mcp__*' (ignored), callback set",
     dict(tool="mcp__fleet__find_devices", allow_rules=["mcp__*"], has_callback=True)),
    ("I  find_devices, allow rule 'mcp__fleet__*', callback set",
     dict(tool="mcp__fleet__find_devices", allow_rules=["mcp__fleet__*"], has_callback=True)),
]
for label, kw in CASES:
    outcome, step = decide(**kw)
    print(f"{label}: {outcome} ({step})")
```

```bash
python test_permission_model.py
```

**You should see:**

```text
A  Read, allow rule 'Read', callback set: allow (5 allow rule)
B  Bash, hook allow, deny rule 'Bash': deny (2 deny rule)
C  Bash, hook allow, no other rules: allow (1 hook allow)
D  Write, hook deny, bypassPermissions: deny (1 hook deny)
E  Write, bypassPermissions, allow rule 'Read' only: allow (4 mode bypassPermissions)
F  retire_device, dontAsk, no allow rule: deny (4 mode dontAsk)
G  retire_device, default mode, callback set: can_use_tool called (6 callback)
H  find_devices, allow rule 'mcp__*' (ignored), callback set: can_use_tool called (6 callback)
I  find_devices, allow rule 'mcp__fleet__*', callback set: allow (5 allow rule)
```

**Why:** each line is one fact from lesson 3.12. A: an allow rule approves the call, so `can_use_tool` is never asked. This is why an audit logger belongs in a hook. B: a hook `allow` does not skip deny rules. D: a hook `deny` wins even in `bypassPermissions`. E: `allowed_tools=["Read"]` does not constrain `bypassPermissions`. F: `dontAsk` denies instead of prompting. G: only a call that nothing earlier decided reaches the callback. H and I: allow rules take globs only after a literal `mcp__<server>__` prefix, and `mcp__*` is ignored. Now **verify line B against the real SDK (small cost).** Make a copy of `hooks_lab.py` named `order_lab.py`. Add a hook `async def allow_all(input_data, tool_use_id, context): return {"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "allow"}}` registered with `HookMatcher(matcher="Bash", hooks=[allow_all])`. Set `allowed_tools=["Bash"]` and `disallowed_tools=["Bash(rm *)"]`. Run `echo hi > keep.txt`, then ask Claude: "Use the Bash tool to run exactly this command: rm keep.txt". Following the docs, `keep.txt` should still exist, because the scoped deny rule denies the call even though the hook returned `allow`. If the file is gone, your version and the docs disagree, or the rule did not match the command. Write down which.

---

### Step 15 — `can_use_tool` without a human (free)

**Do this.** Create `callback_test.py`. It tests the approval logic with scripted answers instead of `input()`.

```python
import asyncio
from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny


def make_callback(ask):
    async def can_use_tool(tool_name, input_data, context):
        print("asked about:", tool_name)
        if ask("Allow? (y/n) ").lower() == "y":
            return PermissionResultAllow(updated_input=input_data)
        return PermissionResultDeny(message="User denied this action")
    return can_use_tool


answers = iter(["y", "n"])
callback = make_callback(lambda prompt: next(answers))
for tool_name in ["mcp__fleet__find_devices", "mcp__fleet__retire_device"]:
    result = asyncio.run(callback(tool_name, {"asset_tag": "LAP-0042"}, None))
    print(" ->", type(result).__name__)
```

```bash
python callback_test.py
```

**You should see:**

```text
asked about: mcp__fleet__find_devices
 -> PermissionResultAllow
asked about: mcp__fleet__retire_device
 -> PermissionResultDeny
```

**Why:** the callback has the signature `(tool_name, input_data, context)` and returns one of two result types. Passing `updated_input=input_data` is the "allow, unchanged" form; a changed dictionary would rewrite the input. Separating the question (`ask`) from the decision logic is what makes the logic testable. In production the callback may wait on a person. If that person may take longer than your process lives, use a `PreToolUse` hook that returns `defer` instead (lesson 3.9). **Optional real run (small cost):** run the lesson's Part 7 script unchanged. It needs the streaming prompt and the dummy hook. Note which tool calls reach your prompt. If `Read` or an allowed tool never asks, that is lesson mistake 21.

---

### Step 16 — Skills in an SDK agent (small cost)

**Do this.** In the throwaway folder, make the skill file from lesson Part 6.

```bash
mkdir -p .claude/skills/security-check
```

Put this in `.claude/skills/security-check/SKILL.md`:

```markdown
---
name: security-check
description: Run a security vulnerability scan
---

Analyze the codebase for security vulnerabilities including:
- SQL injection risks
- XSS vulnerabilities
- Exposed credentials
- Insecure configurations
```

Create `skills_agent.py`. It runs the lesson's Part 6 in three variants.

```python
import asyncio, os, sys
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage, SystemMessage

VARIANTS = {
    "all": dict(setting_sources=["user", "project"], skills="all"),
    "none": dict(setting_sources=["user", "project"], skills=[]),
    "nosources": dict(setting_sources=[], skills="all"),
}


async def main(variant):
    options = ClaudeAgentOptions(
        cwd=os.getcwd(),
        allowed_tools=["Read", "Grep", "Glob"],
        max_turns=8,
        **VARIANTS[variant],
    )
    async for message in query(prompt="/security-check", options=options):
        if isinstance(message, SystemMessage) and message.subtype == "init":
            print("Skills:", message.data.get("skills", []))
            print("Commands:", message.data.get("slash_commands", []))
        if isinstance(message, ResultMessage):
            print("result subtype:", message.subtype)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1]))
```

Run the three variants one at a time:

```bash
python skills_agent.py all
python skills_agent.py none
python skills_agent.py nosources
```

**You should see:**

- `all`: the `Skills:` list contains `security-check`, and so does `Commands:`. You may see other entries (bundled skills, or skills from your user folder). Claude then scans the folder with Read, Grep and Glob. The result subtype is most likely `success`.
- `none` (`skills=[]`): the init lists are for what the session loaded. Claude cannot choose the skill on its own, but because you sent `/security-check`, it still runs, as the docs say dispatch by name is not restricted by the `skills` list. Record what your lists show.
- `nosources` (`setting_sources=[]`): `security-check` is missing from both lists. The docs say an unmatched `/name` is passed to Claude as ordinary text with a note that the command did not run, and that this costs a model turn.

**Why:** a skill is a file the SDK finds through `setting_sources`; there is no code API to register one. At start-up only the metadata is read, and the full text loads when the skill is used. The init message is the proof of loading. The `none` run shows that `skills=[...]` is a filter for the model and not a lock. If a variant does not behave this way in your version, trust your version and write it down.

**Do this, part 2 (free).** Create `skills_offline.py`, a stand-in for the discovery and name checks. It does not read your user folder.

```python
import os, re

CONTROL = re.compile(r"[\x00-\x1f\x7f]")


def check_skill_names(names):
    for n in names:
        if not isinstance(n, str) or n == "":
            raise ValueError("Skill names must be non-empty strings")
        if n != n.strip():
            raise ValueError(f"Invalid skill name {n!r}: padded with spaces")
        if "*" in n:
            raise ValueError(f"Invalid skill name {n!r}: wildcard names are not allowed; "
                             "list each skill by its exact name.")
        if any(c in n for c in "(),") or CONTROL.search(n):
            raise ValueError(f"Invalid skill name {n!r}: parentheses, commas and control "
                             "characters are not allowed")
    return list(names)


def read_frontmatter(path):
    with open(path) as f:
        text = f.read()
    if not text.startswith("---\n"):
        return {}
    block = text.split("---\n", 2)[1]
    fields = {}
    for line in block.splitlines():
        if ":" in line:
            key, value = line.split(":", 1)
            fields[key.strip()] = value.strip()
    return fields


def init_skills(project_dir, setting_sources=("user", "project")):
    if "project" not in setting_sources:
        return []
    root = os.path.join(project_dir, ".claude", "skills")
    if not os.path.isdir(root):
        return []
    found = []
    for name in sorted(os.listdir(root)):
        path = os.path.join(root, name, "SKILL.md")
        if not os.path.isfile(path):
            continue
        fm = read_frontmatter(path)
        if fm.get("user-invocable", "true").lower() == "false":
            continue
        if not (fm.get("description") or fm.get("when_to_use")):
            continue
        found.append(name)
    return found
```

Create `test_skills_offline.py`:

```python
import os, tempfile
from skills_offline import check_skill_names, init_skills

project = tempfile.mkdtemp()


def make(name, text):
    folder = os.path.join(project, ".claude", "skills", name)
    os.makedirs(folder)
    with open(os.path.join(folder, "SKILL.md"), "w") as f:
        f.write(text)


make("security-check", "---\nname: security-check\ndescription: Run a scan\n---\n\nBody\n")
make("quiet-helper", "---\nname: quiet-helper\ndescription: Hidden helper\nuser-invocable: false\n---\n\nBody\n")
make("no-description", "---\nname: no-description\n---\n\nBody\n")

print("project + user:", init_skills(project))
print("no sources:", init_skills(project, setting_sources=()))
print("exact names:", check_skill_names(["security-check", "my-plugin:greet"]))
for bad in ["docs:*", "", " pad ", "a(b)", "a,b"]:
    try:
        check_skill_names([bad])
    except ValueError as err:
        print(repr(bad), "->", err)
```

```bash
python test_skills_offline.py
```

**You should see:**

```text
project + user: ['security-check']
no sources: []
exact names: ['security-check', 'my-plugin:greet']
'docs:*' -> Invalid skill name 'docs:*': wildcard names are not allowed; list each skill by its exact name.
'' -> Skill names must be non-empty strings
' pad ' -> Invalid skill name ' pad ': padded with spaces
'a(b)' -> Invalid skill name 'a(b)': parentheses, commas and control characters are not allowed
'a,b' -> Invalid skill name 'a,b': parentheses, commas and control characters are not allowed
```

**Why:** it encodes the lesson's rules (3.13): a skill needs a `description` (or `when_to_use`) to be listed, `user-invocable: false` hides it from the lists although it loads, no sources means no skills, and the `skills` list takes exact names only. The real SDK raises its own `ValueError` for a bad name before the session starts; the wording above is ours.

---

### Step 17 — Remote MCP: token in headers, and every status gets an action (free)

**Do this.** Create `remote_status.py`. The URL uses the reserved `.invalid` domain, so nothing real is contacted, and the token is a dummy.

```python
import os


def remote_config(env=os.environ):
    token = env.get("REMOTE_MCP_TOKEN")
    if not token:
        raise SystemExit("Set REMOTE_MCP_TOKEN in the shell first.")
    return {"type": "http", "url": "https://mcp.example.invalid/mcp",
            "headers": {"Authorization": f"Bearer {token}"}}


def action_for(status, error=None):
    if status == "connected":
        return "ok"
    if status == "pending":
        return "wait: poll get_mcp_status() before deciding"
    if status == "needs-auth":
        return "stop: pass a token in headers or sign in with Claude Code first"
    if status == "failed":
        if error and (error.startswith("Couldn't read the stored credentials")
                      or error.startswith("A request to MCP server")):
            return "stop: credential store unreadable; check how the token is supplied"
        return "stop: check env vars, command, connection string, network"
    if status == "disabled":
        return "skip: server is disabled"
    return "unknown status: print the entry and read the docs"
```

Create `test_remote_status.py`:

```python
from remote_status import remote_config, action_for

cfg = remote_config({"REMOTE_MCP_TOKEN": "dummy-value"})
print({**cfg, "headers": {"Authorization": "Bearer ***"}})
print("token in config:", "dummy-value" in cfg["headers"]["Authorization"])
try:
    remote_config({})
except SystemExit as exit_info:
    print("missing token ->", exit_info)

for status, error in [("connected", None), ("pending", None), ("needs-auth", None),
                      ("failed", "Couldn't read the stored credentials: x"),
                      ("failed", None), ("disabled", None), ("weird", None)]:
    print(f"{status} -> {action_for(status, error)}")
```

```bash
python test_remote_status.py
```

**You should see:**

```text
{'type': 'http', 'url': 'https://mcp.example.invalid/mcp', 'headers': {'Authorization': 'Bearer ***'}}
token in config: True
missing token -> Set REMOTE_MCP_TOKEN in the shell first.
connected -> ok
pending -> wait: poll get_mcp_status() before deciding
needs-auth -> stop: pass a token in headers or sign in with Claude Code first
failed -> stop: credential store unreadable; check how the token is supplied
failed -> stop: check env vars, command, connection string, network
disabled -> skip: server is disabled
weird -> unknown status: print the entry and read the docs
```

**Why:** the header form is the documented way to authenticate to a remote server, and the token comes from an environment variable, never from code. The SDK does not open a browser or run OAuth, so `needs-auth` is something your program must handle. `pending` is not a failure: servers from `.mcp.json` or plugins often show it at init, and a connected remote server can fall back to `pending` while it reconnects. The action table is our reading of lesson 3.14. Notice that the config is masked before it is printed. Apply the same habit to logs. **Wire it into the startup check from step 6:** replace the `status in ("failed", "needs-auth")` test with a call to `action_for` and stop when the action starts with `stop`.

---

### Step 18 — Tool design and tool search (free)

**Do this.** Create `tool_lint.py`. It checks documented schema rules (property names, root-level combinators, full-name length) and one piece of team advice (action-first descriptions).

```python
import re

PROP = re.compile(r"^[A-Za-z0-9_.-]{1,64}$")
ACTION = {"get", "search", "list", "find", "create", "update", "retire", "book",
          "fetch", "delete", "send", "read"}


def lint_tool(server_key, name, description, schema):
    problems = []
    full = f"mcp__{server_key}__{name}"
    if len(full) > 128:
        problems.append(f"full name is {len(full)} characters (over 128)")
    props = schema.get("properties", {})
    for p in props:
        if not PROP.match(p):
            problems.append(f"property name {p!r} is not 1-64 ASCII letters, digits, _ . -")
    for key in ("anyOf", "oneOf", "allOf"):
        if key in schema:
            problems.append(f"root-level {key} gets flattened; validate the combination in the handler")
    if len(description) > 4096:
        problems.append("description is over 4,096 characters (cut when loaded upfront)")
    first = description.split(" ", 1)[0].lower() if description else ""
    if first not in ACTION:
        problems.append("description does not start with an action word (team advice)")
    for p, spec in props.items():
        if not spec.get("description"):
            problems.append(f"property {p!r} has no description")
    return problems
```

Create `test_tool_lint.py`:

```python
from tool_lint import lint_tool
from claude_agent_sdk import ClaudeAgentOptions

CASES = [
    ("good", ("fleet", "find_devices", "List devices in the IT asset register, one line per device.",
              {"properties": {"status": {"type": "string", "description": "Only list devices with this status."}}})),
    ("vague", ("fleet", "query_fleet", "Query fleet", {"properties": {"s": {"type": "string"}}})),
    ("schema problems", ("fleet", "retire_device", "Retire one device.",
                         {"properties": {"asset tag": {"type": "string", "description": "x"}},
                          "anyOf": [{"required": ["asset tag"]}]})),
    ("long names", ("x" * 70, "y" * 60, "Get a thing.", {})),
]
for label, args in CASES:
    problems = lint_tool(*args)
    print(label + ":" + (" ok" if not problems else ""))
    for p in problems:
        print("  -", p)

options = ClaudeAgentOptions(env={"ENABLE_TOOL_SEARCH": "auto:5"})
print(options.env)
```

```bash
python test_tool_lint.py
```

**You should see:**

```text
good: ok
vague:
  - description does not start with an action word (team advice)
  - property 's' has no description
schema problems:
  - property name 'asset tag' is not 1-64 ASCII letters, digits, _ . -
  - root-level anyOf gets flattened; validate the combination in the handler
long names:
  - full name is 137 characters (over 128)
{'ENABLE_TOOL_SEARCH': 'auto:5'}
```

**Why:** a tool that Claude Code excludes or flattens fails quietly, so a free lint beats a mystery in a real run. The docs say matching for tool search reads tool names and descriptions, so `search_slack_messages` surfaces for more requests than `query_slack`. The last line shows the switch: `ENABLE_TOOL_SEARCH` goes in the `env` option, `auto:5` keeps tool search off until deferrable definitions reach 5 percent of the context window, and Python merges `env` into the environment. The "128 characters in total" rule in the docs does not say exactly what is counted; we check the full `mcp__<server>__<tool>` name, which is our reading. Run `weather.py` once with `env={"ENABLE_TOOL_SEARCH": "false"}` and compare the `tools:` line and whether a `ToolSearch` call still appears. With only one tool, the docs say loading everything upfront is typically faster.

---

### Step 19 — Validate a model-supplied URL (free)

**Do this.** Create `url_guard.py`. The checks are common engineering practice, not from the docs, which say nothing about validating a custom tool's URL.

```python
import ipaddress
import socket
from urllib.parse import urlparse

ALLOWED_HOSTS = {"api.example.com"}  # synthetic


def real_resolver(host):
    return sorted({info[4][0] for info in socket.getaddrinfo(host, 443)})


def check_url(url, resolve):
    parts = urlparse(url)
    if parts.scheme != "https":
        return "scheme must be https"
    host = parts.hostname
    if host not in ALLOWED_HOSTS:
        return f"host {host!r} is not on the allow-list"
    for ip in resolve(host):
        addr = ipaddress.ip_address(ip)
        if addr.is_private or addr.is_loopback or addr.is_link_local:
            return f"host resolves to a blocked address {ip}"
    return None


async def fetch_item_impl(args, resolve=real_resolver):
    problem = check_url(args.get("url", ""), resolve)
    if problem:
        return {"content": [{"type": "text",
                             "text": f"Blocked: {problem}. Use a URL on api.example.com over https."}],
                "is_error": True}
    return {"content": [{"type": "text", "text": "(a real tool would fetch here)"}]}
```

Create `test_url_guard.py`:

```python
import asyncio
from url_guard import check_url, fetch_item_impl

SAFE = lambda host: ["93.184.216.34"]
PRIVATE = lambda host: ["10.0.0.5"]
CASES = [
    ("normal", "https://api.example.com/v1/items", SAFE),
    ("plain http", "http://api.example.com/v1/items", SAFE),
    ("other host", "https://evil.example.net/x", SAFE),
    ("metadata IP", "https://169.254.169.254/latest/meta-data", SAFE),
    ("allowed host, private address", "https://api.example.com/v1/items", PRIVATE),
    ("not a URL", "not a url", SAFE),
    ("no host", "https://", SAFE),
]
for label, url, resolve in CASES:
    print(f"{label}: {check_url(url, resolve) or 'allowed'}")

out = asyncio.run(fetch_item_impl({"url": "https://evil.example.net/x"}, SAFE))
print(out["is_error"], "|", out["content"][0]["text"])
```

```bash
python test_url_guard.py
```

**You should see:**

```text
normal: allowed
plain http: scheme must be https
other host: host 'evil.example.net' is not on the allow-list
metadata IP: host '169.254.169.254' is not on the allow-list
allowed host, private address: host resolves to a blocked address 10.0.0.5
not a URL: scheme must be https
no host: host None is not on the allow-list
True | Blocked: host 'evil.example.net' is not on the allow-list. Use a URL on api.example.com over https.
```

**Why:** the lesson's `fetch_data` sample fetches whatever URL the model gives it, and the model's input can be steered by text it read. An allow-list, an `https` rule and a check of the resolved address each close one route. The refusal is returned as an `is_error` result with a message the model can act on. What this does **not** do: it does not stop a redirect to another host, it does not cap size or time, and a host could resolve differently between your check and the fetch. Write those three gaps in your notes.

---

### Step 20 (optional) — MCP prompts and resources from an SDK agent (small cost)

The lesson says only part of this is documented. This step finds out what your version does. Use your 5.3 or 5.4 server if it has a prompt or a resource. Skip it otherwise.

**Do this.** Run your `tickets_agent.py` and print `message.data.get("slash_commands", [])` from the init message.

**You should see:** the lesson says sessions that configure MCP servers "can also expose MCP prompts as commands", in the form `/mcp__<server>__<prompt>`. Look for such an entry. Then try a prompt that is only `/mcp__tickets__<your prompt name>` and, in a second run, the same with a space-separated argument. Record whether the argument arrived. The documentation read for this lesson did not say. For resources, ask Claude in plain words to list the resources of the server and to read one. The verified route is Claude's own list and read tools, not an `@` mention.

**Why:** you are testing a documented gap on purpose. Write down what you saw for your version, and do not rely on it in later topics without re-testing.

---

### Step 21 — merged into step 6b

The `.mcp.json` practice (lesson section 3.18; section 6 is only a short pointer) (free shape check, `named` / `unnamed` / empty `setting_sources` variants, the `API_KEY` break case and the `get_mcp_status()` comparison) is now all in step 6b, so you pay for one set of runs, not two. Do it there, and delete `.mcp.json` at the end of that step.

---

## Finish

1. Keep `weather.py`, `tickets_agent.py` and `hooks_lab.py`. Topics 6.6, 8.8, 9.5, 10.1 and 13.3 build on this code.
2. Delete the files the agent made (`notes*.txt`, any `.env`) and leave the virtual environment with `deactivate` when you stop for the day.
3. Answer the three "Explain it back" questions in `lesson.md` section 9, in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] A custom tool called by the agent, and its full name `mcp__<key>__<tool>` in the init message.
- [ ] A tool that Claude could see but could not call, because the name in `allowed_tools` did not match.
- [ ] A raw exception reaching Claude, and then your own message with `is_error`.
- [ ] Your ticket server (or the fallback) connected, with its status printed.
- [ ] A server that failed with no exception, and a startup check that caught it.
- [ ] A log file with a `PreToolUse` and a `PostToolUse` line joined by `tool_use_id`.
- [ ] A blocked `.env` write, proved by the missing file, next to a control write that worked.
- [ ] A hook tested for free with a fake `input_data`.
- [ ] A failed hook that let a call through, and the same failure blocked by `on_failure="block"`.
- [ ] Bash getting past a `Write|Edit` guard, and `disallowed_tools` closing that route.

Added 2026-11 (deepening):

- [ ] An `updatedInput` rewrite that keeps the other fields, and an `additionalContext` note that cannot undo the call (step 13).
- [ ] A `Stop` hook with its `stop_hook_active` guard, tested both ways (step 13).
- [ ] A `PermissionRequest` hook that answers with `decision.behavior` (step 13).
- [ ] The six-step permission order reproduced in a model, and one line checked against the real SDK (step 14).
- [ ] A `can_use_tool` callback tested with scripted answers (step 15).
- [ ] A skill found through `setting_sources`, hidden by `setting_sources=[]`, and still dispatched with `skills=[]` (step 16).
- [ ] Every MCP status mapped to an action, and a token read from the environment and masked in output (step 17).
- [ ] A tool schema linted for the documented rules, and `ENABLE_TOOL_SEARCH` set through `env` (step 18).
- [ ] A URL guard with an allow-list, an `https` rule and a resolved-address check, and its three known gaps written down (step 19).
- [ ] The tickets server loaded from `.mcp.json`, a `pending` or `connected` init entry compared with `get_mcp_status()`, and no server at all when `setting_sources=[]` (step 6b).
