Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 5.3 Guided lab — the ticket server, one step at a time

**What you build:** the lesson's ticket server. You start with the mock API alone, add one tool, look at it in the MCP Inspector, add the second tool, then connect the server to Claude Code. On the way you break it on purpose several times, so that you recognise each failure when you meet it later.

**Time:** about 90 to 120 minutes for steps 0 to 14, plus about 40 minutes for steps 15 to 19 (added 2026-11: debugging with the MCP Inspector), plus about 90 minutes for steps 20 to 26 (added 2026-11-27, deepening: structured output, non-text results, write tools, lifespan and `Context`, rate limits, tool listing, schema portability), plus about 20 minutes for step 27 (added 2026-12-02: the lesson's pytest test and `require()`, free, no model).

**Quality label:** learning prototype, not production.

**Cost — read this first.** Steps 0 to 9 and steps 12 to 14 run only on your machine and cost nothing. The server needs no API key and no account. Step 11 sends about 5 short prompts inside a Claude Code session. That is normal Claude Code usage, billed as described in topic 3.1, so a very small amount. The content team did not check current prices, so we cannot give a figure. Steps 15 to 19 (added 2026-11) run only on your machine through `npx`, need no account and no API key, and cost nothing. If Claude Code is not working for you, do steps 0 to 9 and 15 to 19 only. Steps 3 to 9 start the Inspector with `mcp dev`. Steps 15 to 19 use the Inspector's own `npx` command. Together they cover validation and errors in full. Step 19 item 3 needs the absolute-path command from step 13, which needs Claude Code. If you skipped step 13, look up the absolute-path form in the official quickstart ("Build an MCP server", listed in `resources.md`) before step 19 item 3.

**Cost of steps 20 to 26 (added 2026-11-27, deepening).** Every step runs on your machine with a small Python script that talks to your server in the same process. No model is called, no key is needed, and the cost is nothing. The only optional paid part is step 25, part 3: about 5 to 10 short prompts in a Claude Code session, billed as in topic 3.1, so a very small amount. Skip it if you like.

**Keep your code.** Topic 6.2 and Project 1 (7.2) reuse this server.

**What the brief did not see.** The layout of the Inspector page, the exact output of `claude mcp list`, the exact text of most error results, and which log levels show by default are not in `resources.md`. Where this lab says "you should see", it gives the text quoted from the docs and describes the rest in general terms. You will record the real text in a notes file as you go.

---

## Step 0 — Setup

**Do this**

1. Check Python. The MCP SDK needs Python 3.11 or higher (the quickstart says 3.10+, the SDK home page says 3.11+; use 3.11+).

   ```bash
   python3 --version
   ```

2. Check `uv`. If the command is not found, install it, then restart the terminal.

   ```bash
   uv --version
   ```

   ```bash
   curl -LsSf https://astral.sh/uv/install.sh | sh
   ```

3. Check Node's `npx`. The Inspector in step 3 is a Node.js app and needs `npx` on your PATH.

   ```bash
   npx --version
   ```

4. Check Claude Code (topic 3.1). You need it from step 10 on.

   ```bash
   claude --version
   ```

5. Make a working folder inside this topic folder, create the project, and install the SDK. First `cd` to this topic folder (`lessons/05-mcp/5.3-build-mcp-server`), so that `work/` is created in the right place. The exercise and debug task use the paths `work/tickets`, `work/builds` and so on.

   ```bash
   cd /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.3-build-mcp-server
   mkdir -p work && cd work
   uv init tickets
   cd tickets
   uv venv
   source .venv/bin/activate
   uv add "mcp[cli]"
   ```

6. Check which version of the SDK you got.

   ```bash
   uv run python -c "from importlib.metadata import version; print(version('mcp'))"
   ```

7. Create an empty file named `notes.txt` in the `tickets` folder. You will write real outputs into it during the lab.

**Environment variables:** none are required. The server reads no secret and no key. Step 14 passes one harmless, made-up variable (`TICKETS_MODE=demo`) on a command line to show a CLI trap. Do not put any real secret in any file of this lab.

**You should see:** Python 3.11 or higher, a `uv` version, an `npx` version, a Claude Code version, an install that ends without errors, and an `mcp` version of 2.0.0 or higher. The version checked for the lesson is 2.3.0. `uv init` creates a few starter files in the folder. Leave them alone.

**Why:** the official quickstart says "You must use the Python MCP SDK 2.0.0 or higher". The `[cli]` extra adds the `mcp` command, which you need for `mcp dev` in step 3. If your version is below 2.0.0, the import lines in this lab will not match (lesson mistake 11).

---

## Step 1 — The mock internal API, on its own

**Do this.** Create `ticket_api.py`.

```python
import asyncio


class TicketNotFound(Exception):
    """Raised when a ticket ID is not in the system."""


class TicketAPI:
    """Mock internal ticket system. The data lives in memory."""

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

Now create `try_api.py`, which uses the class with no MCP at all.

```python
import asyncio

from ticket_api import TicketAPI, TicketNotFound


async def main():
    api = TicketAPI()
    print(await api.get("T-1001"))
    print(await api.search("open", 10))
    try:
        await api.get("T-9999")
    except TicketNotFound as exc:
        print("not found:", exc)


asyncio.run(main())
```

Run it:

```bash
uv run try_api.py
```

**You should see:** three lines. The first is the `T-1001` dictionary. The second is a list with the two open tickets, `T-1001` and `T-1003`. The third is `not found: T-9999`.

**Why:** `ticket_api.py` imports nothing from `mcp`. You just tested the "internal system" with plain Python, with no server and no client. When a tool misbehaves later, you can rule the API in or out in seconds. Note that the API raises its own exception, `TicketNotFound`. It knows nothing about models. Translating that exception into a message for a model is the server's job.

---

## Step 2 — A server with one tool, started by hand

**Do this.** Create `server.py`.

```python
import asyncio
import logging
from typing import Annotated, Literal

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from pydantic import Field

from ticket_api import TicketAPI, TicketNotFound

logger = logging.getLogger(__name__)  # logging writes to stderr, never use print()
mcp = MCPServer("tickets")
api = TicketAPI()


@mcp.tool()
async def get_ticket(
    ticket_id: Annotated[str, Field(description="Ticket ID, for example T-1001.")],
) -> str:
    """Get one support ticket by its ID.

    Use this when the user names a specific ticket. If you do not know
    the ID, call search_tickets first.
    """
    logger.info("get_ticket called with %s", ticket_id)
    try:
        ticket = await asyncio.wait_for(api.get(ticket_id), timeout=5)
    except TicketNotFound:
        raise ToolError(
            f"No ticket with ID {ticket_id!r}. IDs look like T-1001. "
            "Call search_tickets to find valid IDs."
        )
    except asyncio.TimeoutError:
        raise ToolError("The ticket system did not answer within 5 seconds. Try again.")
    return f"{ticket['id']}: {ticket['title']} (status: {ticket['status']})"


if __name__ == "__main__":
    mcp.run(transport="stdio")
```

`Literal` is imported now and used in step 5.

Start the server by hand:

```bash
uv run server.py
```

Wait a few seconds, then press Ctrl+C.

**You should see:** the process stays running and you do not get your shell prompt back. It may or may not print a start-up line. You should not see an `ImportError` or a `ModuleNotFoundError`. After Ctrl+C you may see a traceback that ends in `KeyboardInterrupt`. That is normal.

**Why:** `mcp.run(transport="stdio")` makes the server read messages from its standard input and write replies to its standard output. Nobody is sending messages, so it waits. "Starts and waits" is the healthy result, the same as in the 5.2 lab. If you see an import error here, check the `mcp` version from step 0 against the import lines.

---

## Step 3 — Look at the tool in the Inspector

**Do this**

```bash
uv run mcp dev server.py
```

This starts the server and opens the MCP Inspector in your browser. If the browser does not open, look in the terminal for an address to open. In the Inspector:

1. Connect to the server if it asks you to.
2. Open the list of tools and select `get_ticket`.
3. Find the tool's name, its description, and its input schema.
4. Fill the form with `T-1001` and run the tool.

Copy the description and the input schema into `notes.txt`.

**You should see**

- A tool named `get_ticket`. That is your function name.
- A description that is your docstring.
- An input schema with one property, `ticket_id`, of type `string`, with the description "Ticket ID, for example T-1001.", and `ticket_id` in the `required` list.
- A form with one input field for `ticket_id`.
- For `T-1001`, a result with the text `T-1001: Login page is slow (status: open)`, not marked as an error.

The Inspector's layout was not seen by the content team, so look for these items by name.

**Why:** you wrote no schema. The SDK built the tool definition from three things: the function name, the docstring and the type hints. In topic 2.2 you wrote that dictionary by hand. `ticket_id` has no default value, so it is required. The `-> str` return type is why the result arrives as text.

**Also look for the log line.** `get_ticket` calls `logger.info(...)`. Look in the terminal where `mcp dev` runs, and anywhere the Inspector shows messages from the server. Write in `notes.txt` whether the line `get_ticket called with T-1001` appears. The brief does not say which log levels show by default, so either answer is correct. You need to know which it is on your machine.

Leave the Inspector running for step 4.

---

## Step 4 — Layer 2: a well-formed ID that does not exist

**Do this.** In the Inspector, run `get_ticket` with `T-9999`.

**You should see:** a result marked as an error. Its text contains your message: `No ticket with ID 'T-9999'. IDs look like T-1001. Call search_tickets to find valid IDs.` The docs give the form `Error executing tool <name>: <your message>`, so expect `Error executing tool get_ticket: No ticket with ID 'T-9999'. ...`. Copy the full text into `notes.txt`. Note that the prefix `Error executing tool get_ticket` is the same as the text of a bare crash (an uncaught exception). You tell the two apart by whether a message follows the colon.

**Why:** `T-9999` is a valid string, so Layer 1 (the schema) let it through. Your function ran, the mock API raised `TicketNotFound`, and your code turned it into a `ToolError`. The caller gets a normal result with `isError` set to `true`, and the model can read the message. The message says what was wrong, what a valid ID looks like, and what to do next. A model could fix this failure by using a real ID, which is why `ToolError` is the right choice.

Stop the Inspector with Ctrl+C in its terminal.

---

## Step 5 — Add the second tool and read its schema

**Do this.** In `server.py`, put this between `get_ticket` and the `if __name__ == "__main__":` block.

```python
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
```

Start the Inspector again (`uv run mcp dev server.py`). Select `search_tickets`, copy its input schema into `notes.txt`, then run it with `status` set to `open` and `limit` left empty.

**You should see:** two tools in the list. The schema of `search_tickets` should carry the same information as this, though the layout may differ and there may be more fields:

```json
{
  "type": "object",
  "properties": {
    "status": {"enum": ["open", "closed"]},
    "limit": {"type": "integer", "minimum": 1, "maximum": 50, "default": 10}
  },
  "required": ["status"]
}
```

The result of the call is two lines:

```text
T-1001: Login page is slow (open)
T-1003: Typo on billing page (open)
```

**Why:** `Literal["open", "closed"]` became an enum. `ge=1` and `le=50` became `minimum` and `maximum`. `limit` has a default, so it is optional and is not in `required`. You restarted the Inspector because the server process loads your file once, when it starts. An edit does not reach a server that is already running.

---

## Step 6 — Layer 1: break the rules

**Do this.** In the Inspector, try three bad calls to `search_tickets`. Write what happens for each in `notes.txt`.

1. `status` = `open`, `limit` = `500`.
2. `status` = `open`, `limit` = `0`.
3. `status` = `pending`, if the form lets you type a value. It may only offer `open` and `closed`.

**You should see:** for call 1, a result marked as an error with a message such as "Input should be less than or equal to 50". For call 2, a similar message about being greater than or equal to 1. Its exact wording was not seen by the content team. For call 3, a message that says the value must be one of the allowed ones, or a form that does not let you send it.

If the Inspector form refuses to send a bad value at all, that is the client using your schema before the server sees the call. Write that down. You will get another chance to see the server's own message in step 11.

**Why:** the SDK checks every call against your type hints before your function runs. Your code for `search_tickets` contains no `if limit > 50` line, and still the call was refused. The message is clear enough for a model to read and try again with a valid value. If your notes from step 3 say that `logger.info` lines are visible, you can prove that the function did not run: add a `logger.info("search_tickets called")` line at the top of `search_tickets`, restart, and compare a good call with a bad one.

---

## Step 7 — Break it: return an error where you should raise (mistake 2)

**Do this.** In `get_ticket`, replace the `raise ToolError(...)` in the `except TicketNotFound:` branch with a `return`:

```python
    except TicketNotFound:
        return f"Error: no ticket with ID {ticket_id!r}."
```

Restart the Inspector and run `get_ticket` with `T-9999`.

**You should see:** a result with the text `Error: no ticket with ID 'T-9999'.` that is **not** marked as an error. It looks exactly like a successful lookup.

**Why:** a returned string is a success. The caller cannot tell it from real data. A client that counts failures counts none, and a model may treat the text as the content of a ticket. This is why the docs advise never to `return` an error message from a tool.

**Then restore** the original `raise ToolError(...)` branch from step 2.

---

## Step 8 — Break it: let an ordinary exception escape (mistake 3)

**Do this.** In `get_ticket`, delete the whole `except TicketNotFound:` branch (two statements: the `except` line and the `raise ToolError(...)`). Keep the `except asyncio.TimeoutError:` branch. Restart the Inspector and run `get_ticket` with `T-9999`.

**You should see:** a result marked as an error with only the text `Error executing tool get_ticket`. Nothing about `T-9999`, nothing about what a valid ID looks like. On the server side, a full traceback that ends in `TicketNotFound: T-9999`, logged at ERROR level. Look for it in the terminal where `mcp dev` runs, and anywhere the Inspector shows server messages. Write in `notes.txt` where you found it.

**Why:** the SDK treats any exception that is not a `ToolError` as a crash. It hides the details from the client, which is good for security, and logs them on the server, which is where you debug. A model that receives only "Error executing tool get_ticket" has nothing to act on. Compare this with step 4: the same failure, but there the model was told what to do next.

**Then restore** the `except TicketNotFound:` branch from step 2.

---

## Step 9 — Make the API slow and watch the timeout

**Do this.** In `ticket_api.py`, in `get`, change `await asyncio.sleep(0.1)` to `await asyncio.sleep(10)`. Restart the Inspector and run `get_ticket` with `T-1001`. Count the seconds.

**You should see:** after about 5 seconds, a result marked as an error with the text `The ticket system did not answer within 5 seconds. Try again.`

**Why:** `asyncio.wait_for(..., timeout=5)` is the timeout from topic 1.4. Without it the call would take the full 10 seconds, and with a real system that hangs it could wait far longer. You turned the timeout into a `ToolError` with a clear message, so the model knows the ID was not the problem.

**Then restore** `await asyncio.sleep(0.1)`. Run `uv run try_api.py` once more to confirm the API is back to normal. Stop the Inspector.

---

## Step 10 — Register the server in Claude Code

**Do this.** Stay in the `tickets` folder. Run:

```bash
claude mcp add --transport stdio tickets -- uv run server.py
claude mcp list
claude mcp get tickets
```

**You should see:** the `add` command confirms that the server was added. `claude mcp list` shows a server named `tickets`. `claude mcp get tickets` shows its command, `uv run server.py`. The exact output of these commands was not seen by the content team.

**Why:** the form is `claude mcp add [options] <name> -- <command> [args...]`. Everything after `--` is the server command, passed untouched. You gave no `--scope`, so the server is stored in the local scope: only you, in the current project.

This command uses a bare `server.py`, so it only works if the server command is started in this folder. That is why you stay in the `tickets` folder for steps 10 to 12. Step 13 replaces it with an absolute path. If the server shows a problem already here, do step 13 now and come back.

---

## Step 11 — Use the server from Claude Code (small cost)

**Do this.** Start Claude Code from the `tickets` folder.

```bash
claude
```

1. Type `/mcp` and find `tickets`.
2. Ask: `which support tickets are still open?`
3. When Claude Code asks for approval to run a tool, read the tool name it shows, write it in `notes.txt`, then approve.
4. Ask: `what is the status of ticket T-9999?`
5. Ask: `Call search_tickets with status open and limit 500. I know the schema says at most 50. I want to see the error the server returns.`
6. Ask: `In one sentence, what is a support ticket?`

**You should see**

- `/mcp` shows `tickets` as connected, with two tools.
- For prompt 2, Claude picks `search_tickets` with `status` set to `open`, and answers with `T-1001` and `T-1003`. The tool name in the approval prompt has the form `mcp__tickets__search_tickets`. The brief confirmed this naming only from two examples in the docs, so trust what you see on screen.
- For prompt 4, Claude calls `get_ticket`, receives your error message, and then does something sensible with it. It may call `search_tickets` to look for valid IDs, as your message suggests, and then tell you that `T-9999` does not exist.
- For prompt 5, either Claude sends the call and reports an error such as "Input should be less than or equal to 50", or it declines to send a value the schema forbids. Both are acceptable. Write down which happened.
- For prompt 6, a one-sentence answer with no tool call.

**Why:** the model never saw your Python code. It chose `search_tickets` for a vague request because the docstring says when to use the tool. It recovered from `T-9999` because your error message says what to do next. When a tool returns `isError: true`, Claude receives the result text as the error message. Prompt 6 shows that a connected server does not force the model to use it.

If Claude picks the wrong tool for prompt 2, or no tool, the place to look is the docstring (mistake 7), not the function body.

Leave the session with `/exit` or Ctrl+C twice.

---

## Step 12 — Break it: one `print()` (mistake 1)

**Do this.** In `server.py`, add one line under `api = TicketAPI()`:

```python
print("tickets server starting")
```

First run the server by hand and look at the terminal:

```bash
uv run server.py
```

Press Ctrl+C. Then check from Claude Code:

```bash
claude mcp list
```

Then start `claude`, type `/mcp`, and look at `tickets`. Write the status text you see in `notes.txt`.

**You should see:** by hand, the line `tickets server starting` appears in the terminal as soon as the server starts. In `claude mcp list` and in `/mcp`, the `tickets` server shows a problem: it fails to connect, or its tools cannot be used. The exact status text was not seen by the content team. If your Claude Code version still shows the server as connected, write that down too. The rule does not change: the docs say writing to stdout "will corrupt the JSON-RPC messages and break your server", and a client is free to give up at the first bad line.

**Why:** on a stdio server, standard output is the channel for protocol messages. The client reads every line on it as a JSON-RPC message. `tickets server starting` is not one. `print()` writes to stdout, so it has no place in this file. The `logging` module writes to standard error, a separate channel, which is why `logger.info(...)` is safe.

**Then restore:** delete the `print` line. Check with `claude mcp list` that `tickets` is healthy again. Inside a session you may need to reconnect the server or restart Claude Code, as you learned in 5.2.

---

## Step 13 — Make the command work from any folder (mistake 10)

This is the one step of the lab where the exact command is not given. The brief for this lesson does not record the absolute-path form. Working it out from the official page is the task.

**Do this**

1. Get the two absolute paths you need.

   ```bash
   pwd
   which uv
   ```

2. Open the official quickstart, "Build an MCP server", from `resources.md`. Find the part where it sets up a host to start the server. Look at how the server command there gives `uv` the absolute path of the project folder.
3. Remove the old entry and add the server again in the user scope, with the full path to `uv` and the project path in the form the quickstart shows.

   ```bash
   claude mcp remove tickets
   claude mcp add --transport stdio --scope user tickets -- <full path to uv> <arguments in the form the quickstart shows>
   claude mcp get tickets
   ```

4. Move to a different folder, for example your home folder, start `claude` there, and type `/mcp`.
5. Write the working command in `notes.txt`. You will need it again in the exercise and in topic 6.2.

**You should see:** `tickets` connected with two tools, in a session that was started outside the project folder.

**Why:** a relative path depends on the folder the command is started in. The server "works when you run it by hand in its folder but fails to start from Claude Code" is the classic sign. The user scope makes the server available in all your projects, so it lets you test from another folder. Local scope would not: it belongs to one project.

**Then clean up the scope.** A learning server should not load in all your projects.

```bash
claude mcp remove tickets --scope user
claude mcp list
claude mcp get tickets
```

The `--scope user` flag on `remove` is the likely form, but check it in your CLI (`claude mcp remove --help`). After removing, `claude mcp list` and `claude mcp get tickets` should show no user-scope copy of `tickets`. A leftover user-scope copy would be hidden later, because local scope takes precedence over user scope. If one remains, remove it before you continue.

Go back to the `tickets` folder and add it again in the default local scope, with your absolute-path command and no `--scope` option. Check with `claude mcp list`.

---

## Step 14 — Two CLI traps: `--env` and `--` (mistakes 8 and 9)

No model is called in this step. Run these from the `tickets` folder.

**Do this, part 1.** Put the server name directly after `--env`:

```bash
claude mcp add --env TICKETS_MODE=demo tickets-env -- uv run server.py
```

Then the corrected form, with another option between `--env` and the name:

```bash
claude mcp add --env TICKETS_MODE=demo --transport stdio tickets-env -- uv run server.py
claude mcp get tickets-env
claude mcp remove tickets-env
```

**You should see:** the first command is rejected, because the CLI read `tickets-env` as another `KEY=value` pair. The second is accepted, and `claude mcp get` shows the variable. `TICKETS_MODE` is made up and the server ignores it.

**Do this, part 2.** Leave out the `--`:

```bash
claude mcp add --transport stdio tickets-nodash uv run server.py --port 8080
claude mcp get tickets-nodash
claude mcp remove tickets-nodash
```

**You should see:** either the `add` command is rejected, or it is accepted and `claude mcp get` shows a command that is not what you meant, because `--port` was read as an option for Claude and not for the server. The exact behaviour was not seen by the content team. If `get` and `remove` say the server does not exist, the `add` was rejected, and that is fine. `--port 8080` comes from the docs example. Your server does not use it.

**Why:** `--` separates Claude's own options (`--transport`, `--env`, `--scope`) from the server command. Without it the CLI cannot know where its options end. And `--env` takes several pairs, so it keeps reading until another option stops it.

**Finish this step** by running `claude mcp list`. Only `tickets` should remain from this lab.

---

## Step 15 — The Inspector's own command: web client (added 2026-11)

Steps 3 to 9 used `uv run mcp dev server.py`. This step uses the Inspector's own command, the one the Inspector docs give. Before it, make sure `server.py` has no `print()` line (step 12 removed it) and that `ticket_api.py` has `asyncio.sleep(0.1)` again (step 9).

**Do this**

1. Check Node.js. The Inspector needs 22.23.4+, 24.22.1+ or 26.12.1+.

   ```bash
   node --version
   ```

2. From the `tickets` folder, start the web client. Everything after the command name is the command that starts your server.

   ```bash
   npx @modelcontextprotocol/inspector uv run server.py
   ```

   If you do not want a browser window to open by itself, put `MCP_AUTO_OPEN_ENABLED=false` in front of the command.
3. Read the terminal. Find the URL the command printed. Open **that** URL in your browser. Do not type `localhost:6274` from memory.
4. In the page, connect to the server if it asks you to. Write in `notes.txt` which tabs you see. Look for Servers, Tools, Protocol and Console.

**You should see:** a printed URL that carries a token, a page that connects to a server running `uv run server.py`, and a tab bar. Tools, Protocol and Console should be there. There should be no Network tab: Network is for HTTP/SSE servers, Console is for stdio servers, and the two never appear together. Whether Prompts, Resources and Logs appear depends on what capabilities your server reports; write down what you see. The page layout was not seen by the content team, so look for tabs by name.

**Why:** the Inspector starts your server as a child process and talks to it over stdio, like Claude Code does, but with no model in the way. The token in the URL is there because the Inspector's backend can start processes on your machine. By default it binds `127.0.0.1` only. Do not set `DANGEROUSLY_OMIT_AUTH=true` or `HOST=0.0.0.0`.

Leave it running for step 16.

---

## Step 16 — Read the evidence: Tools, Protocol and Console (added 2026-11)

**Do this**

1. Open the Tools tab and select `search_tickets`. Compare its schema with the one you saved in `notes.txt` in step 5.
2. Pin the monitor group (Protocol, Console) to the right-hand sidebar if the page offers it, so you can watch traffic while you use the Tools tab.
3. Call `search_tickets` with `status` = `open` and `limit` = `2`. Look at the Protocol tab and find the `tools/call` request and its response.
4. Call `search_tickets` with `limit` = `500`. In the Tools tab, note what is shown. In the Protocol tab, find the response and note whether it carries `isError: true` inside a result, or a JSON-RPC `error` object instead. If the form refuses to send 500, write that down and move on.
5. Call `get_ticket` with `T-9999`. Read the result and find the same call in Protocol.
6. Open the Console tab. Look for the line `get_ticket called with T-9999`.

Write what you found for 4 and 6 in `notes.txt`.

**You should see:** for step 3, a request with `params.name` `search_tickets` and `params.arguments` holding your two values, and a response with `content` text lines and `isError` false. For step 4, an error message such as "Input should be less than or equal to 50", or a form that will not send it. The current spec (2025-11-25, 2026-07-28) and the Python SDK both treat this as a tool error: a normal result with isError true. Confirm that the Protocol tab shows a result, not a JSON-RPC error object. If it shows an error object, record it, because it would disagree with the lesson. Compare it with what you wrote in step 6. For step 5, a result marked as an error with your message, and `isError` true in the transcript. In Console you may see your `logger.info` line, because Console shows the server's stderr. Whether you do depends on the default log level, which the brief does not state. Compare with your note from step 3.

**Why:** the Tools tab shows what the SDK built and what a call returned. Protocol shows the raw messages, so you can tell a tool error (a normal result with `isError`) from a protocol error (a JSON-RPC error). Console shows stderr, where `logging` writes. These are the three places to look, in this order, before you suspect Claude Code. The Logs tab is for protocol-level `notifications/message` output and may be empty. The debugging guide describes that kind of logging as deprecated as of 2026-07-28, so do not rely on it.

---

## Step 17 — Break it again, and watch it in the Inspector: `print()` (added 2026-11)

You saw the effect of `print()` in Claude Code in step 12. Now see it with the Inspector. What exactly the Inspector shows is not in the brief, so you record it.

**Do this**

1. Stop the web client with Ctrl+C in its terminal.
2. Add `print("got here")` under `api = TicketAPI()` in `server.py`.
3. Start the web client again, open the printed URL, and try to connect.
4. Look at the Protocol tab, the Console tab, and the session status. If there is an "Active sessions" button, open it.
5. Write in `notes.txt`: did it connect, what did Protocol show, what was the session status (This tab, Attached, Detached, Closed)?
6. Delete the `print` line. Use Terminate on the session in Active sessions if one is left, then stop the client with Ctrl+C.

**You should see:** a failed or unstable connection, or odd lines in the transcript, because `got here` is not a JSON-RPC message and arrived on the channel that carries them. A status of Closed would mean the transport died. If the Inspector connects anyway, write that down too. The rule does not change.

**Why:** the Inspector reads your stdout as protocol, exactly like Claude Code. It is a safer place to meet this fault: no model, no cost, and you can see the transcript. Terminate matters because a session ends the stdio process with it, and when a tab closes the backend keeps the session for 60 seconds before it does so.

---

## Step 18 — The CLI client: one request, one exit code (added 2026-11)

No browser and no model. Run from the `tickets` folder. In every command the mode flag `--cli` comes first. Each run connects, sends one request, prints the result and exits. Because each run starts a new server process, in-memory data is fresh every time.

**Do this**

1. Probe the connection and list the tools.

   ```bash
   npx @modelcontextprotocol/inspector --cli uv run server.py --method initialize
   npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/list
   ```

2. If you have `jq`, list only the names.

   ```bash
   npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/list --format json | jq '.result.tools[].name'
   ```

3. A good call, then a bad ID. Run `echo "exit code: $?"` straight after each one.

   ```bash
   npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/call --tool-name get_ticket --tool-arg ticket_id=T-1001
   echo "exit code: $?"
   npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/call --tool-name get_ticket --tool-arg ticket_id=T-9999
   echo "exit code: $?"
   ```

4. Read the error line. Send stderr to a file and look at the last line.

   ```bash
   npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/call --tool-name get_ticket --tool-arg ticket_id=T-9999 2>err.txt
   echo "exit code: $?"
   tail -1 err.txt
   ```

5. An unknown tool, and a value over the limit.

   ```bash
   npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/call --tool-name get_tickets --tool-arg ticket_id=T-1001
   echo "exit code: $?"
   npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/call --tool-name search_tickets --tool-arg status=open --tool-arg limit=500
   echo "exit code: $?"
   ```

6. Pass the whole argument object as JSON, then try both argument flags together.

   ```bash
   npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/call --tool-name search_tickets --tool-args-json '{"status":"open","limit":2}'
   npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/call --tool-name search_tickets --tool-arg status=open --tool-args-json '{"limit":2}'
   ```

7. The mode-flag trap. Put `--cli` after the server command. Stop it with Ctrl+C if it hangs.

   ```bash
   npx @modelcontextprotocol/inspector uv run server.py --cli --method tools/list
   ```

Write every exit code in `notes.txt`.

**You should see**

- Step 1: `initialize` prints server info, protocol version, capabilities and instructions. `tools/list` prints both tools.
- Step 2: `get_ticket` and `search_tickets`.
- Step 3: exit code `0` for `T-1001` and the ticket line. For `T-9999` the payload is still printed, with your message, and the exit code is `5`.
- Step 4: the last line of `err.txt` is one JSON line of the form `{"error": {"code": ..., "message": ...}}`, with code `tool_is_error`. Server log lines on stderr may sit above it, which is why you take the last line.
- Step 5: the unknown tool gives exit code `5` and error code `tool_not_found`. For `limit=500`, the expected kind is a tool error with exit code `5`, still to be recorded: write down the exit code and the error code you actually get. The docs name `5` for tool errors only. If you get a different code, your step 16 answer tells you whether the server returned a protocol error instead.
- Step 6: the first call returns two lines. The second should be rejected, because `--tool-arg` and `--tool-args-json` are mutually exclusive. Record the exit code.
- Step 7: your server receives `--cli` as one of its own arguments, or the Inspector starts in web mode, or it reports `Specify at most one of --web, --cli, or --tui.` Record which. Mode flags are only recognised at the front.

**Why:** exit codes let a script tell failure classes apart: `0` success, `1` usage or unexpected error, `3` auth, `4` unreachable, `5` tool error (or tool not found), `6` a `--strict` schema problem. Reading only the exit code tells you the class but not the reason, so on any non-zero exit also read the JSON line on stderr. `--tool-arg` parses each value as JSON when it can (so `limit=500` is sent as a number), then converts to the type the schema declares. That is why `limit=500` reaches the schema check as a number, not as the text "500". Your `ToolError` behaviour from steps 4 and 8 is now testable with no browser. The exercise asks you to turn this into a script.

---

## Step 19 — "Works in the Inspector, fails in Claude Code" (added 2026-11)

The debugging guide says a client may start a stdio server with an undefined working directory (for example `/` on macOS), and that a stdio server inherits only a limited set of environment variables. The Inspector starts your server from your own shell, so it can hide this. Here you create the problem on purpose.

**Do this**

1. Get your absolute paths.

   ```bash
   pwd
   which uv
   ```

2. Move out of the project and run the CLI with the bare command, as in step 18.

   ```bash
   cd ~
   npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/list 2>err.txt
   echo "exit code: $?"
   tail -1 err.txt
   rm ~/err.txt
   ```

   (The `rm` removes the `err.txt` that this step wrote into your home folder.)

3. Now give `uv` the project folder, using the server command you wrote in `notes.txt` at step 13. Put that command in place of `uv run server.py`, keep `--cli` first, and keep `--method tools/list` at the end.

   ```bash
   npx @modelcontextprotocol/inspector --cli <the server command from notes.txt> --method tools/list
   echo "exit code: $?"
   ```

4. Go back to the project folder, and make sure no Inspector terminal is still running. If a web session is still open, use Terminate in Active sessions.

**You should see:** in step 2, a failure: the server cannot find `server.py` from your home folder, so the Inspector cannot connect. The exit code and the error line were not in the brief, and exit `4` (unreachable) or `1` are both possible; record what you got. In step 3, the tool list from step 18, with exit code `0`.

**Why:** this is the same fault as lab step 13 and lesson mistake 10, found with a faster tool. The debugging guide says that when you test a server directly from the command line, the working directory is where you run the command, so the Inspector hides a path fault that a client with another working directory will meet ([DEBUG](https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md)). Relative paths depend on the folder the command starts in. The rule from the debugging guide is: absolute paths in config and `.env` files, and any variables the server needs passed through an `env` key. The Inspector is the first stop, not the last: if a server passes there and still fails in Claude Code, check the working directory, the environment variables, and the paths in the registered command. Server code changes need a client restart.

---

## Steps 20 to 26 — deepening (added 2026-11-27, deepening)

These steps need no Inspector, no Node.js and no model. Each one uses a short Python script that opens your server **in the same process** with the SDK's test client, `from mcp import Client`, as shown on the SDK testing page (lesson Part 9). So you can see exactly what a result holds: `content`, `structured_content`, `is_error`. Before you start, make sure `server.py` has no `print()` line and `ticket_api.py` has `asyncio.sleep(0.1)`. Run everything from the `tickets` folder with the virtual environment active.

How to read the "You should see" blocks in these steps. Lines marked "(sure)" follow from facts in the lesson. Lines marked "(record it)" depend on SDK details that the lesson says were not seen, such as the exact attribute names or exact message text. If an attribute name differs on your `mcp` version, `print(result)` and write the real shape in `notes.txt`. Learning prototype.

---

## Step 20 — Structured output, and the failure when a result breaks the schema (lesson 3.8, Part 4)

**Do this**

1. In `server.py`, change the pydantic import line to:

   ```python
   from pydantic import BaseModel, Field, ValidationError
   ```

2. Add this between `search_tickets` and the `if __name__ == "__main__":` block.

   ```python
   class TicketData(BaseModel):
       id: str
       title: str
       status: Literal["open", "closed"]


   @mcp.tool()
   async def get_ticket_data(
       ticket_id: Annotated[str, Field(description="Ticket ID, for example T-1001.")],
   ) -> TicketData:
       """Get one ticket as structured data. Same lookup rules as get_ticket."""
       try:
           ticket = await asyncio.wait_for(api.get(ticket_id), timeout=5)
       except TicketNotFound:
           raise ToolError(f"No ticket with ID {ticket_id!r}. Call search_tickets for valid IDs.")
       except asyncio.TimeoutError:
           raise ToolError("The ticket system did not answer within 5 seconds. Try again.")
       return TicketData(**ticket)
   ```

3. Create `explore_structured.py`.

   ```python
   import asyncio

   from mcp import Client

   from server import api, mcp


   async def main():
       async with Client(mcp) as client:
           tools = await client.list_tools()
           for tool in tools.tools:
               print(tool.name, "| has output_schema:", tool.output_schema is not None)

           result = await client.call_tool("get_ticket", {"ticket_id": "T-1001"})
           print("text tool  :", result.structured_content)

           result = await client.call_tool("get_ticket_data", {"ticket_id": "T-1001"})
           print("model tool :", result.structured_content)
           print("content    :", result.content[0].text)

           # Test-only poke into the mock: data the model class does not allow.
           api._tickets["T-1004"] = {"id": "T-1004", "title": "Odd one", "status": "pending"}
           result = await client.call_tool("get_ticket_data", {"ticket_id": "T-1004"})
           print("is_error:", result.is_error, "| text:", result.content[0].text)


   asyncio.run(main())
   ```

4. Run it: `uv run explore_structured.py`.

**You should see**

```text
get_ticket | has output_schema: True
search_tickets | has output_schema: True
get_ticket_data | has output_schema: True
text tool  : {'result': 'T-1001: Login page is slow (status: open)'}
model tool : {'id': 'T-1001', 'title': 'Login page is slow', 'status': 'open'}
content    : {"id":"T-1001", ...}
is_error: True | text: Error executing tool get_ticket_data
```

(sure) the `text tool` line is wrapped in `{"result": ...}`, and the `model tool` line is the object itself, not wrapped. (sure) the last line has no message after the tool name. (record it) the spacing of the JSON in the `content` line, and whether your tool list shows the same order and output-schema flags.

**Why:** `-> str` is a scalar, so the SDK wraps it as `{"result": ...}`. `-> TicketData` is an object, so it is sent as it is, and the same data also goes to `content` as JSON text for the model. The last call shows the failure mode of lesson 3.8: your own `TicketData(**ticket)` raised a Pydantic `ValidationError`. That is not a `ToolError`, so the SDK treats it as a crash. The client sees only "Error executing tool get_ticket_data", and the real reason is in the server log at ERROR level. A model cannot recover from that.

5. **Fix it.** Replace the last line of `get_ticket_data` with:

   ```python
       try:
           return TicketData(**ticket)
       except ValidationError:
           logger.error("ticket %s breaks the TicketData schema", ticket_id)
           raise ToolError(
               f"Ticket {ticket_id!r} has invalid data in the ticket system. "
               "Do not retry. Tell the user."
           )
   ```

   Run the script again.

**You should see:** the last line is now `is_error: True | text: Error executing tool get_ticket_data: Ticket 'T-1004' has invalid data in the ticket system. Do not retry. Tell the user.` Everything above it is unchanged.

**Why:** you turned a failure you can predict into a message that says what is wrong and what to do. This is lesson mistake 19. Look at your tool list again: `get_ticket` and `get_ticket_data` do nearly the same job. Lesson 3.12 warns that overlapping tools distract the model. Write one sentence in `notes.txt` on which one you would keep in a real server, and why. (Step 25 returns to this.)

---

## Step 21 — Results that are not text (lesson 3.9, Part 5)

**Do this**

1. Create `media_server.py`. It is a separate toy server, so `server.py` stays clean. The bytes are fake on purpose. You only look at the labels. (Lesson Part 5 shows `Image(path=...)` and a tool named `ticket_report`. This lab uses `data=` and a tool named `report`, so that no picture file is needed. The helpers and the labels are the same; with `path=` the file suffix sets the MIME type.)

   ```python
   from mcp.server import MCPServer
   from mcp.server.mcpserver import Audio, Image
   from mcp.types import EmbeddedResource, TextResourceContents

   mcp = MCPServer("media-demo")

   FAKE_PNG = b"\x89PNG\r\n\x1a\n" + b"not a real picture"
   FAKE_MP3 = b"ID3" + b"not real audio"


   @mcp.tool()
   def chart() -> Image:
       """Return a stand-in PNG chart."""
       return Image(data=FAKE_PNG, format="png")


   @mcp.tool()
   def clip_with_format() -> Audio:
       """Return a stand-in MP3 clip, labelled with its format."""
       return Audio(data=FAKE_MP3, format="mp3")


   @mcp.tool()
   def clip_without_format() -> Audio:
       """Return the same MP3 bytes with no format given."""
       return Audio(data=FAKE_MP3)


   @mcp.tool()
   def report() -> EmbeddedResource:
       """Return a small Markdown report as an embedded document."""
       return EmbeddedResource(
           resource=TextResourceContents(
               uri="tickets://report", mime_type="text/markdown", text="# Tickets\n- T-1001 open"
           )
       )


   if __name__ == "__main__":
       mcp.run(transport="stdio")
   ```

2. Create `explore_media.py`.

   ```python
   import asyncio

   from mcp import Client

   from media_server import mcp


   async def main():
       async with Client(mcp) as client:
           for name in ("chart", "clip_with_format", "clip_without_format", "report"):
               result = await client.call_tool(name, {})
               block = result.content[0]
               mime = getattr(block, "mime_type", None) or block.resource.mime_type
               print(name, "| type:", block.type, "| mime:", mime,
                     "| structured_content:", result.structured_content)


   asyncio.run(main())
   ```

3. Run it: `uv run explore_media.py`.

**You should see**

```text
chart | type: image | mime: image/png | structured_content: None
clip_with_format | type: audio | mime: <record it> | structured_content: None
clip_without_format | type: audio | mime: audio/wav | structured_content: None
report | type: resource | mime: text/markdown | structured_content: None
```

(sure) `chart` is an `image` block labelled `image/png`; `clip_without_format` is labelled `audio/wav`, although the bytes are MP3; `structured_content` is `None` for all four. (record it) the MIME string for `clip_with_format`. The lesson says only that it is not the WAV default. Write it in `notes.txt`.

**Why:** `format=` decides the label when you pass `data=`. With no `format`, audio defaults to `audio/wav`, so MP3 bytes get the wrong label and a client may fail to play them. This is lesson mistake 20, and it is silent: nothing raises. With `path=` the file suffix decides instead. These helpers never set `structured_content`, which is why a tool that returns an image cannot also give a typed object this way. How Claude Code shows an image or a resource block to the model was not found in the sources, so this step does not test it.

---

## Step 22 — A write tool that is safe to retry (lesson Part 6)

**Do this**

1. In `ticket_api.py`, add `self._created = {}` as the last line of `__init__`, and add this method to `TicketAPI`:

   ```python
       async def create(self, request_id: str, title: str) -> dict:
           await asyncio.sleep(0.1)
           if request_id in self._created:  # same request_id: return the first result
               return self._created[request_id]
           ticket = {"id": f"T-{1001 + len(self._tickets)}", "title": title, "status": "open"}
           self._tickets[ticket["id"]] = ticket
           self._created[request_id] = ticket
           return ticket
   ```

2. In `server.py`, add the import `from mcp.types import ToolAnnotations` (the lesson says to verify this path; if it fails, look for `ToolAnnotations` in the SDK docs) and this tool above the `if __name__` block:

   ```python
   @mcp.tool(annotations=ToolAnnotations(
       read_only_hint=False, destructive_hint=False, idempotent_hint=True, open_world_hint=False))
   async def create_ticket(
       request_id: Annotated[str, Field(min_length=1, description="Your unique key. Reuse it to retry.")],
       title: Annotated[str, Field(min_length=3, max_length=120)],
   ) -> str:
       """Create a support ticket. Safe to retry with the same request_id."""
       try:
           t = await asyncio.wait_for(api.create(request_id, title), timeout=5)
       except asyncio.TimeoutError:
           raise ToolError("No answer in 5 seconds. Retry with the same request_id.")
       return f"{t['id']}: {t['title']} (status: open)"
   ```

3. Create `explore_write.py`.

   ```python
   import asyncio

   from mcp import Client

   from server import mcp


   async def main():
       async with Client(mcp) as client:
           for key in ("req-1", "req-1", "req-2"):
               r = await client.call_tool("create_ticket", {"request_id": key, "title": "Printer jam"})
               print(key, "->", r.content[0].text)

           r = await client.call_tool("search_tickets", {"status": "open", "limit": 50})
           print(r.content[0].text)

           tools = await client.list_tools()
           for tool in tools.tools:
               print(tool.name, "annotations:", tool.annotations)

           r = await client.call_tool("create_ticket", {"request_id": "", "title": "Printer jam"})
           print("empty key -> is_error:", r.is_error, "|", r.content[0].text)


   asyncio.run(main())
   ```

4. Run it: `uv run explore_write.py`.

**You should see**

```text
req-1 -> T-1004: Printer jam (status: open)
req-1 -> T-1004: Printer jam (status: open)
req-2 -> T-1005: Printer jam (status: open)
T-1001: Login page is slow (open)
T-1003: Typo on billing page (open)
T-1004: Printer jam (open)
T-1005: Printer jam (open)
get_ticket annotations: None
...
create_ticket annotations: <record it: your four hints>
empty key -> is_error: True | <text that mentions at least 1 character>
```

(sure) the same key gives the same ticket `T-1004` and creates no second one; a new key gives `T-1005`; `search_tickets` lists four open tickets, so only two were created. (record it) the printed form of the annotations, and the exact validation text of the last line. A tool with no annotations prints `None` there, so a client falls back on the spec defaults: not read-only, destructive, not idempotent, open-world.

**Why:** a model that sees a timeout will retry. Without a key, the retry makes a second ticket. The key is the design. The `idempotent_hint=True` annotation only tells a client what you promise, and enforces nothing. Also note that `min_length=1` refused the empty key at Layer 1, with no code of yours.

5. **Break it.** In `ticket_api.py`, comment out the two lines `if request_id in self._created:` and `return self._created[request_id]`. Run the script again.

**You should see:** `req-1` now gives `T-1004` and then `T-1005`, and `req-2` gives `T-1006`. The annotation still says idempotent. Restore the two lines and run once more to confirm the first output is back.

**Why:** this is lesson mistake 22 and mistake 13 together: the tool promises safety in its hints and its description, and the code does not deliver it. Nothing in the SDK noticed. Only a test that calls the tool twice finds it. (The debug task has a version of this fault for you to find without being told.)

---

## Step 23 — Lifespan and `Context` (lesson Part 7)

**Do this**

1. Create `ctx_server.py`. It is a second small server, so your `server.py` keeps its module-level `api`.

   ```python
   import logging
   from collections.abc import AsyncIterator
   from contextlib import asynccontextmanager
   from dataclasses import dataclass
   from typing import Literal

   from mcp.server import MCPServer
   from mcp.server.mcpserver import Context

   from ticket_api import TicketAPI

   logger = logging.getLogger(__name__)
   STARTS: list[str] = []  # lab only: counts how often startup code runs


   @dataclass
   class AppContext:
       api: TicketAPI


   @asynccontextmanager
   async def app_lifespan(server: MCPServer) -> AsyncIterator[AppContext]:
       STARTS.append("start")
       try:
           yield AppContext(api=TicketAPI())  # startup: create shared objects here
       finally:
           logger.info("tickets-ctx shutting down")  # shutdown


   mcp = MCPServer("tickets-ctx", lifespan=app_lifespan)


   @mcp.tool()
   async def count_tickets(status: Literal["open", "closed"], ctx: Context[AppContext]) -> str:
       """Count tickets with the given status."""
       logger.info("request %s", ctx.request_id)
       api = ctx.request_context.lifespan_context.api
       return f"{len(await api.search(status, 50))} {status} tickets."


   if __name__ == "__main__":
       mcp.run(transport="stdio")
   ```

2. Create `explore_ctx.py`.

   ```python
   import asyncio

   from mcp import Client

   from ctx_server import STARTS, mcp


   async def main():
       async with Client(mcp) as client:
           tools = await client.list_tools()
           print("schema properties:", list(tools.tools[0].input_schema["properties"]))
           for status in ("open", "closed", "open"):
               r = await client.call_tool("count_tickets", {"status": status})
               print(r.content[0].text)
       print("startup ran", len(STARTS), "time(s)")


   asyncio.run(main())
   ```

3. Run it: `uv run explore_ctx.py`.

**You should see**

```text
schema properties: ['status']
2 open tickets.
1 closed tickets.
2 open tickets.
startup ran 1 time(s)
```

(sure) the schema lists only `status`, so `ctx` is not part of the tool's input; the counts follow the mock data (two open, one closed). (record it) the startup count. The lesson says a lifespan runs once for the server's lifetime, not per request, and one `async with Client` is one server lifetime here, so expect `1`. If you see another number, write it down: the SDK page does not cover this case.

**Why:** the SDK finds the `ctx` parameter by its type annotation, injects a new object for every request, and keeps it out of the schema. The lifespan object is created once, so a database pool or an HTTP client belongs there, not in a per-call function. `Context[AppContext]` gives your editor the type of `.api`. A bare `Context` would type it as `dict[str, Any]`. Note also that `ctx` exists only in the registered function: if you move the lookup into a helper, pass `ctx` or the `api` object to it as an ordinary argument.

---

## Step 24 — A rate limit, and how it differs from a concurrency cap (lesson Part 8)

**Do this**

1. Create `limiter.py` with the class from lesson Part 8.

   ```python
   import time
   from collections import deque

   from mcp.server.mcpserver.exceptions import ToolError


   class RateLimiter:
       """At most max_calls per window seconds, for the whole process (not per user)."""

       def __init__(self, max_calls: int, window: float) -> None:
           self.max_calls, self.window = max_calls, window
           self.calls: deque[float] = deque()

       def check(self) -> None:
           now = time.monotonic()
           while self.calls and now - self.calls[0] > self.window:
               self.calls.popleft()
           if len(self.calls) >= self.max_calls:
               wait = self.window - (now - self.calls[0])
               raise ToolError(f"Rate limit reached. Wait about {wait:.0f} seconds, then retry.")
           self.calls.append(now)
   ```

2. Create `try_limiter.py`.

   ```python
   import asyncio
   import time

   from mcp.server.mcpserver.exceptions import ToolError

   from limiter import RateLimiter

   limiter = RateLimiter(max_calls=3, window=1.0)
   for i in range(1, 5):
       try:
           limiter.check()
           print(i, "ok")
       except ToolError as exc:
           print(i, "refused:", exc)

   time.sleep(1.1)
   limiter.check()
   print("after waiting: ok")


   async def slow(i, semaphore):
       async with semaphore:  # a concurrency cap: how many run at the same time
           await asyncio.sleep(0.2)


   async def main():
       semaphore = asyncio.Semaphore(2)
       start = time.monotonic()
       await asyncio.gather(*(slow(i, semaphore) for i in range(6)))
       print(f"6 calls, 2 at a time: {time.monotonic() - start:.1f} s")


   asyncio.run(main())
   ```

3. Run it: `uv run try_limiter.py`.

**You should see**

```text
1 ok
2 ok
3 ok
4 refused: Rate limit reached. Wait about 1 seconds, then retry.
after waiting: ok
6 calls, 2 at a time: 0.6 s
```

(sure) the first three pass, the fourth is refused with a message that says how long to wait, and the window then clears. (sure, about) the last line is about 0.6 seconds: three rounds of two calls at 0.2 s each.

**Why:** a rate limit counts how many calls **arrive** in a time window. A concurrency cap counts how many are **running now**. They are different controls. The semaphore never refuses a call and never looks at time; it only makes the sixth call wait. The limiter never holds a call; it refuses one. The message is a `ToolError` because the model can fix this by waiting, and the text says how long. Two limits of this prototype, both from the lesson: it is global, not per caller (a per-caller limit needs an identity from your authorization layer, not from `ctx.headers`, which the client supplies), and the official Python docs show no built-in limiter, so this one is the content team's own design. In a real server you would call `limiter.check()` as the first line of each tool, and a middleware is the cleaner home for it, but middleware is provisional and must count only `tools/call`.

4. Write in `notes.txt`: which tool of your ticket server would you limit first, and why? (Hint: lesson Part 6.)

---

## Step 25 — The tool list as a contract: names, order, overlap (lesson 3.10, 3.12 and "Listing, ordering and caching tools")

**Do this**

1. Create `check_listing.py`.

   ```python
   import asyncio
   import re

   from mcp import Client

   from server import mcp


   async def names(client):
       return [t.name for t in (await client.list_tools()).tools]


   async def main():
       async with Client(mcp) as client:
           first = await names(client)
           second = await names(client)
       print("names:", first)
       print("same order twice:", first == second)
       print("all names valid:", all(re.fullmatch(r"[A-Za-z0-9_.-]{1,128}", n) for n in first))
       longest = max(first, key=len)
       print("longest Claude Code name:", len("mcp__tickets__" + longest), "characters")


   asyncio.run(main())
   ```

2. Run it: `uv run check_listing.py`.

**You should see**

```text
names: ['get_ticket', 'search_tickets', 'get_ticket_data', 'create_ticket']
same order twice: True
all names valid: True
longest Claude Code name: 29 characters
```

(sure) the second, third and fourth lines. (record it) the first line: the tools should come in the order you registered them. If not, write what you got.

**Why:** the spec says tool names use only `A-Z a-z 0-9 _ - .`, 1 to 128 characters, and that servers SHOULD return tools in a deterministic order, because clients cache the list and a stable order helps prompt-cache hits. The regex is the spec's name rule. Claude Code adds `mcp__<server>__` in front, so a long name costs more than it looks (the sources list a full name over 128 characters as a cause of missing tools in cloud sessions). A test like this one is a cheap contract check: if a later edit renames a tool or reorders the list, the output changes, and you notice. Lesson Part 9 and topic 5.7 take this further with a snapshot.

3. **Optional, small cost: tool choice.** Register `server.py` in Claude Code as in step 10 if it is not already there. In a session, ask these five vague prompts, one at a time, and write in `notes.txt` which tool Claude chose each time. Do not approve calls that you do not want: you only need the tool name in the approval prompt.

   | # | Prompt |
   |---|---|
   | 1 | `Show me ticket T-1001.` |
   | 2 | `Give me the details of T-1001 as data.` |
   | 3 | `Anything open right now?` |
   | 4 | `Log a ticket: printer jam on floor 2.` |
   | 5 | `How many tickets are closed?` |

   Then rewrite the docstring of `get_ticket_data` so it says when to use it and when not to: "Use this only when another program needs the ticket as typed fields. To show a ticket to the user, call get_ticket." Restart Claude Code (server code changes need a client restart), ask prompts 1 and 2 again, and compare.

**You should see:** not a fixed result. The model's wording and sometimes its choice differ from run to run. What you are looking for is whether prompts 1 and 2 go to the tool you expect before and after the change, and whether prompt 4 picks `create_ticket` and gives it a `request_id`. Prompt 5 has no matching tool: `count_tickets` lives in the toy server of step 23. Record what Claude does with a question no tool can answer.

**Why:** the model chooses by name and description only. Two tools that look alike make the choice random, and the sources say selection gets worse as the number of loaded tools grows, with tool search matching on names and descriptions. Fewer, clearer tools beat many overlapping ones.

---

## Step 26 — Schema portability and a `oneOf` by hand (lesson 3.11)

**Do this**

1. Ask the Inspector CLI to check your tool schemas for portability problems.

   ```bash
   npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/list --strict
   echo "exit code: $?"
   ```

2. In `notes.txt`, write by hand the `inputSchema` (JSON, not Python) for a tool `find_ticket` that accepts a `ticket_id` or a `title`, and must refuse a call with neither. Follow the official advice from lesson 3.11 about where `properties` and `required` go. Then add one sentence on why you did not put `"type": "string"` inside the `oneOf` branches.

**You should see:** for part 1, a tool list and, most likely, exit code `0`. The docs say exit `6` appears only for an error-severity portability problem, and what counts as one is not listed in the sources, so record your code. Part 2 has no output. Compare your answer with the spec example in lesson 3.11 (`find_resource`): `properties` for both arguments at the root, and `"oneOf": [{"required": ["id"]}, {"required": ["name"]}]`, with your names.

**Why:** the root of `inputSchema` must be `type: "object"`, and the default dialect is JSON Schema 2020-12. The official advice is to keep branches to presence checks. The reason, in the spec's words: a subschema that fails on a type error cannot be told from one that does not apply, so type rules inside `oneOf` branches are not enforced for the branch that does not match. Never point a schema at a URL with `$ref`: implementations must not fetch it, and a schema with an unresolved external `$ref` should be rejected.

---

## Step 27 — Run the lesson's pytest test, and see `require()` deny (lesson Parts 8, 8b and 9; added after review 2026-12-02)

No Inspector, no Node.js, no model, no cost. Run from the `tickets` folder with the virtual environment active. `server.py` must have no `print()` line and `ticket_api.py` must have `asyncio.sleep(0.1)`.

**Do this**

1. Install pytest as a development dependency.

   ```bash
   uv add --dev pytest
   ```

2. Create `test_server.py`. This is the lesson's Part 9 test.

   ```python
   import pytest
   from mcp import Client

   from server import mcp


   @pytest.fixture
   def anyio_backend():
       return "asyncio"


   @pytest.mark.anyio
   async def test_missing_ticket_is_a_tool_error():
       async with Client(mcp, raise_exceptions=True) as client:
           result = await client.call_tool("get_ticket", {"ticket_id": "T-9999"})
       assert result.is_error
       assert "No ticket with ID" in result.content[0].text
   ```

3. Run it: `uv run pytest -q`.

4. Create `guarded_server.py`. It is a third small server, so `server.py` stays as it is. It holds the lesson's `require()` and `trim_ticket` helpers, one tool that calls `require()` first, and one tool that calls a rate limiter first (the class from step 24).

   ```python
   import logging

   from mcp.server import MCPServer
   from mcp.server.auth.middleware.auth_context import get_access_token
   from mcp.server.mcpserver.exceptions import ToolError

   from limiter import RateLimiter

   logger = logging.getLogger(__name__)
   mcp = MCPServer("guarded")
   limiter = RateLimiter(max_calls=2, window=60)


   def require(scope: str) -> None:
       """Raise ToolError unless the verified caller holds this scope."""
       token = get_access_token()  # None on stdio and in Client(mcp)
       if token is None or scope not in token.scopes:
           who = token.subject if token else None
           logger.warning("denied %s for %s", scope, who)  # audit trail, stderr
           raise ToolError(f"Not allowed: this action needs the {scope!r} scope.")


   def trim_ticket(ticket: dict) -> dict:
       """Return only the fields the model needs. Drops 'log' and anything unknown."""
       return {k: ticket[k] for k in ("id", "title", "status") if k in ticket}


   @mcp.tool()
   async def close_ticket(ticket_id: str) -> str:
       """Close a ticket. Needs the tickets:write scope."""
       require("tickets:write")  # first line
       return f"Closed {ticket_id}."


   @mcp.tool()
   async def ping() -> str:
       """Answer 'pong'. Allows 2 calls per 60 seconds."""
       limiter.check()  # first line
       return "pong"


   if __name__ == "__main__":
       mcp.run(transport="stdio")
   ```

5. Create `explore_guard.py`.

   ```python
   import asyncio

   from mcp import Client

   from guarded_server import mcp, trim_ticket


   async def main():
       print(trim_ticket({"id": "T-1", "title": "Demo", "status": "open", "log": "internal notes"}))
       async with Client(mcp) as client:
           r = await client.call_tool("close_ticket", {"ticket_id": "T-1001"})
           print("close_ticket -> is_error:", r.is_error, "|", r.content[0].text)
           for i in range(1, 4):
               r = await client.call_tool("ping", {})
               print("ping", i, "-> is_error:", r.is_error, "|", r.content[0].text)


   asyncio.run(main())
   ```

6. Run it: `uv run explore_guard.py`.

**You should see**

For step 3, a last line such as `1 passed`, probably with a warning or two about the asyncio setup. The time varies.

For step 6:

```text
{'id': 'T-1', 'title': 'Demo', 'status': 'open'}
close_ticket -> is_error: True | Error executing tool close_ticket: Not allowed: this action needs the 'tickets:write' scope.
ping 1 -> is_error: False | pong
ping 2 -> is_error: False | pong
ping 3 -> is_error: True | Error executing tool ping: Rate limit reached. Wait about 60 seconds, then retry.
```

(sure) the `log` field is gone from the trimmed ticket; `close_ticket` is always denied, because `get_access_token()` returns `None` in the in-memory `Client(mcp)` and over stdio; the third `ping` is refused. (record it) the exact wait number in the last line, which depends on timing, and any warning text from pytest. If an attribute name differs on your `mcp` version, `print(r)` and write the real shape in `notes.txt`.

**Why:** step 3 is the first time this lab runs a test file: a tool error is a normal result with `is_error=True`, so the test asserts on the result and not on a Python exception, even with `raise_exceptions=True`. In step 6 the stdio server has no caller identity, so `require()` denies every call. That is the safe default, and a successful call needs an HTTP server with a verifier (topic 5.6). The `ping` loop runs in **one process**, so the limiter's in-memory count survives from call to call and the third call trips it. Do not try to trip it by looping the Inspector CLI of step 18: each CLI run is one request and starts a new server process, so the count would restart every time and exit code `5` would never come from the limiter (this consequence is the content team's own reasoning from the CLI's "one request per run" rule). To test a limiter through the Inspector, make the calls one after another in one web-Inspector session.

Not covered by any step, so optional: the lesson's TypeScript server (Part 10) and the `MCPError` snippet in lesson section 3.5 were not run. Exercise Part C and topic 5.6 are the next places to meet them.

---

## Finish

1. Keep the `tickets` folder. Topic 6.2 and Project 1 reuse it.
2. Leave the `tickets` server registered if you want to use it in the exercise checks. Otherwise remove it with `claude mcp remove tickets`.
3. Leave the virtual environment with `deactivate` when you stop for the day.
4. Answer the seven "Explain it back" questions in `lesson.md` section 9 (the fourth was added 2026-11, questions 5 to 7 on 2026-11-27), in writing, before you start `exercise.md`.
5. (added 2026-11-27, deepening) Clean up the lab-only files if you like: `media_server.py`, `ctx_server.py`, `limiter.py` and the `explore_*.py`, `try_limiter.py` and `check_listing.py` scripts. They are not used later. `limiter.py` is the one worth keeping: the exercise Part C uses the same class.

**Checklist — you have seen each of these with your own eyes**

- [ ] The mock API tested with plain Python, with no MCP involved.
- [ ] A tool definition that the SDK built from a function name, a docstring and type hints.
- [ ] A schema with an enum, a `minimum`, a `maximum`, a default and a `required` list.
- [ ] A call refused by Layer 1 before your function ran.
- [ ] A `ToolError` arriving as a result marked as an error, with your message in it.
- [ ] A returned error string arriving as a success.
- [ ] An escaped exception arriving as only "Error executing tool get_ticket", with the traceback on the server side.
- [ ] A slow API call cut off by the timeout.
- [ ] Claude Code choosing your tool from a vague request, and reacting to your error message.
- [ ] One `print()` line on stdout, and what Claude Code made of it.
- [ ] The server working from a folder that is not the project folder.
- [ ] (added 2026-11) The web Inspector started with its own command, from the printed URL, with Tools, Protocol and Console tabs.
- [ ] (added 2026-11) A `tools/call` seen in the Protocol tab, and your `ToolError` seen as `isError` true there.
- [ ] (added 2026-11) Your `logger.info` line found, or not found, in Console.
- [ ] (added 2026-11) CLI exit codes `0` and `5` seen, and the one-line error JSON read from stderr.
- [ ] (added 2026-11) A relative-path failure reproduced with the CLI from another folder, and fixed with an absolute path.
- [ ] (added 2026-11-27) `{"result": ...}` wrapping seen for `-> str`, an unwrapped object for `-> TicketData`, and a schema-breaking value arriving as a bare "Error executing tool get_ticket_data".
- [ ] (added 2026-11-27) An image block, a mislabelled audio block and an embedded resource inspected in a result, with `structured_content` `None`.
- [ ] (added 2026-11-27) A repeated `request_id` returning the first ticket, and the same tool creating duplicates once the check was removed.
- [ ] (added 2026-11-27) `ctx` absent from a tool's schema, and the lifespan startup count recorded.
- [ ] (added 2026-11-27) A rate limiter refusing the fourth call, and the difference from a semaphore explained in your own words.
- [ ] (added 2026-11-27) The tool names checked against the spec's name rule, with a stable order.
- [ ] (added 2026-11-27) A `oneOf` schema written by hand, and the `--strict` exit code recorded.
- [ ] (added 2026-12-02) The lesson's pytest test run with `uv run pytest -q`, `require()` always denying in `Client(mcp)`, and a limiter tripped by a loop of calls in one process.
- [ ] `notes.txt` holding the real schema, the real error texts, the real tool name and your working `claude mcp add` command.
