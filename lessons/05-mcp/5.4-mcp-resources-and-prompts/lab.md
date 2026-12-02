Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 5.4 Guided lab — resources and a prompt for the ticketing server

**What you build:** the lesson's ticketing server, one piece at a time: a direct resource, a resource template and two prompts. Along the way you break it on purpose in five ways, so that you recognise each failure when you meet it later.

**Time:** about 60 to 90 minutes.

**Code quality:** learning prototype, not production.

**Cost — read this first.** Steps 0 to 11 make no model call. They need no API key, no account and no environment variable, and they cost nothing. (The brief infers this from the docs showing only local commands. No page states it.) Step 12 is optional. It uses Claude Code, and any message you send there is a model call with a small cost, billed as described in topic 3.1. You can skip step 12 and still finish the lab. Steps 13 to 17 and 17b (added 2026-11, deepening) are also free and offline: they use the Inspector, plain Python files and no key. Step 18 is optional and has the same small cost as step 12.

**What is not verified.** The content team could not run the Inspector. This lab tells you *what* to look for. The names of tabs and buttons in your Inspector version may differ a little from the words used here. The exact wording of error messages is also not recorded in the brief, so the lab gives error **codes** where the docs state them and asks you to write down the rest.

---

## Step 0 — Setup

**Do this**

1. Check your Python version. Use 3.11 or later. (The SDK's GitHub page says 3.11+ and its PyPI page says 3.10+. The two disagree, so 3.11+ is the safe choice.)

   ```bash
   python3 --version
   ```

2. Check that `npx` is on your PATH. The Inspector is a Node.js app (you used it in 5.3).

   ```bash
   npx --version
   ```

3. Choose a project folder.

   - **Route A — your 5.3 project works.** Go into your 5.3 `tickets` folder. The `mcp` package is already installed there.
   - **Route B — fallback.** Make a new project:

     ```bash
     uv init tickets-54
     cd tickets-54
     uv add "mcp[cli]"
     ```

   Either way, this lab uses a **new file** named `server_rp.py` with its own small ticket data. Your 5.3 `server.py` is not changed until the last step.

4. Check which SDK version you have.

   ```bash
   uv run python -c "import importlib.metadata as m; print(m.version('mcp'))"
   ```

**You should see:** a Python version of 3.11 or higher, an `npx` version number, and an `mcp` version that starts with `2.` (the brief checked 2.3.0).

**Why:** this lab uses the version 2 import, `from mcp.server import MCPServer`. If your version starts with `1.`, that import fails, and older code uses `FastMCP` instead. Do not mix the two styles (lesson section 8, mistake 10).

**Environment variables:** none. Nothing in this lab needs a secret.

---

## Step 1 — A direct resource, and what "listing" shows

**Do this.** Create `server_rp.py` with this content.

```python
from mcp.server import MCPServer

mcp = MCPServer("Ticketing")

TICKETS = {  # synthetic data
    "T-1001": {"title": "Login page times out", "status": "open"},
    "T-1002": {"title": "Invoice total is wrong", "status": "open"},
    "T-1003": {"title": "Typo on help page", "status": "closed"},
}


@mcp.resource("stats://queue")
def queue_stats() -> dict[str, int]:
    """Live counts for the ticket queue."""
    open_count = sum(1 for t in TICKETS.values() if t["status"] == "open")
    return {"open": open_count, "total": len(TICKETS)}


if __name__ == "__main__":
    mcp.run(transport="stdio")
```

The run block at the bottom comes from 5.3 (the build-server page; see `resources.md` section 2). The 5.4 SDK pages do not show it. Keep it as the last lines of the file in every later step.

Start the Inspector:

```bash
uv run mcp dev server_rp.py
```

Connect, open the part of the Inspector that shows **resources**, and list them. Do not read anything yet.

**You should see:** one resource. Its URI is `stats://queue`, its name is `queue_stats` and its description is `Live counts for the ticket queue.` You see no counts yet.

**Why:** `@mcp.resource(uri)` registered the function. The name defaults to the function name and the description to the docstring. A list request (`resources/list`) returns definitions only. The numbers are not there because your function has not run.

**After every edit in this lab:** stop the Inspector with Ctrl+C, start it again with the same command, and reconnect.

---

## Step 2 — Read it, and look at the MIME type

**Do this.** Read `stats://queue` in the Inspector. Look at the whole result, not only the text.

**You should see:** a `contents` array with one item. The item has `uri` set to `stats://queue`, a `text` field holding JSON text with `open` 2 and `total` 3, and `mimeType` set to `text/plain`.

**Why:** your function returned a `dict`, and the SDK turned it into JSON text. But the MIME type did not follow. The default is `text/plain`, and the SDK does **not** work it out from the return value. A client that picks a viewer by MIME type would treat this JSON as plain text (lesson section 8, mistake 2).

**Now fix it.** Change the decorator line to:

```python
@mcp.resource("stats://queue", mime_type="application/json")
```

Restart, reconnect and read again.

**You should see:** the same text, now with `mimeType` set to `application/json`.

---

## Step 3 — Prove the function runs on read, not on list

**Do this.** This step adds a counter for a few minutes. A counter is a side effect, and resource functions should have none. You add it only to see something, and you remove it at the end of the step.

Add one line under the `TICKETS` dictionary:

```python
READS = {"queue": 0}  # temporary, for step 3 only
```

Change the body of `queue_stats` to:

```python
    READS["queue"] += 1  # temporary, for step 3 only
    open_count = sum(1 for t in TICKETS.values() if t["status"] == "open")
    return {"open": open_count, "total": len(TICKETS), "reads": READS["queue"]}
```

Restart and reconnect. List the resources **three times**. Then read `stats://queue` once. Then read it once more.

**You should see:** `reads` is 1 on the first read and 2 on the second. The three list requests did not move the counter.

**Why:** the resource function runs only on a read, for the requested URI. Listing does not call it (lesson section 8, mistake 5). This is also why a list can be cheap even when a read is expensive.

**Then remove** the `READS` line, the `READS["queue"] += 1` line and the `"reads"` entry. The function must look like step 1 again, with the `mime_type` from step 2.

---

## Step 4 — A resource template

**Do this.** Add this above the run block.

```python
@mcp.resource("tickets://{ticket_id}/detail")
def get_ticket_detail(ticket_id: str) -> str:
    """One ticket's title and status."""
    ticket = TICKETS[ticket_id]  # known weakness: you fix it in step 6
    return f"Ticket {ticket_id}: {ticket['title']} (status: {ticket['status']})"
```

Restart and reconnect. List the resources. Then list the resource **templates**. Then read the template with `ticket_id` set to `T-1001`.

**You should see**

- The resource list still has one entry, `stats://queue`.
- The template list has one entry with `uriTemplate` set to `tickets://{ticket_id}/detail` and name `get_ticket_detail`.
- The read returns one item with `uri` `tickets://T-1001/detail`, `mimeType` `text/plain` and the text `Ticket T-1001: Login page times out (status: open)`.

**Why:** the `{ticket_id}` placeholder makes this URI a template. A direct resource has one fixed URI, so it is listed by `resources/list`. A template stands for many resources, so it is listed by `resources/templates/list`. The client fills in the blank and then sends an ordinary `resources/read`. The function returned a `str`, so it is sent as text, and `text/plain` is the correct label this time.

---

## Step 5 — Break the placeholder name

**Do this.** Rename the function parameter, and only the parameter:

```python
def get_ticket_detail(ticket: str) -> str:
```

Leave the URI and the body as they are. Now import the file without starting the Inspector:

```bash
uv run python -c "import server_rp"
```

**You should see:** a traceback that ends with a line like `ValueError: Mismatch between URI parameters {'ticket_id'} and function parameters {'ticket'}`.

**Why:** every `{placeholder}` in the URI must have the same name as a function parameter. The SDK checks this when the decorator runs, which is when the file is imported. So the server does not start at all (lesson section 8, mistake 1). The import command above is a fast way to check a server file for this fault.

**Then restore** the parameter name to `ticket_id` and run the import command again. It should print nothing.

---

## Step 6 — A ticket that does not exist

**Do this, part 1.** Start the Inspector and read the template with `ticket_id` set to `T-9999`.

**You should see:** an error, not contents. The docs say an unexpected exception gives a generic error with code `-32603`. Write down the code and message your Inspector shows.

**Why:** `TICKETS["T-9999"]` raised a plain `KeyError`. The SDK treats any unexpected exception as an internal error. But the spec says a missing resource MUST return `-32602` (Invalid Params), and MUST NOT return an empty `contents` array. So the code is wrong for this case (lesson section 8, mistake 3).

**Do this, part 2.** The SDK has an exception for this case, named `ResourceNotFoundError`. Add this import at the top of your file, under the other imports. It was verified on the "Python SDK: URI templates" page; your installed SDK version may differ, so if the import fails, check that page.

```python
from mcp.server.mcpserver.exceptions import ResourceNotFoundError
```

Then change the function body to:

```python
    ticket = TICKETS.get(ticket_id)
    if ticket is None:
        raise ResourceNotFoundError(f"No ticket with ID {ticket_id}")
    return f"Ticket {ticket_id}: {ticket['title']} (status: {ticket['status']})"
```

The docs checked do not record which arguments `ResourceNotFoundError` takes. One message string is our assumption. If the page shows something different, follow the page.

Restart, reconnect, and read `T-9999` again. Then read `T-1001` again.

**You should see:** for `T-9999`, an error with code `-32602`. For `T-1001`, the same text as in step 4.

**Why:** "this ticket does not exist" is a fact about the request, not a crash in your server. `-32602` tells the client that the URI was the problem. The lookup uses `.get()` on a dictionary of known tickets, so only known IDs ever return data.

---

## Step 7 — Try to climb out with the URI

**Do this.** Try to read these two values. The Inspector's template form is the more reliable way to supply them: type the value into the `ticket_id` field. (That is our advice; no page states it.) If you type the whole URI instead, it may not match the template at all.

1. The value `..` (URI form: `tickets://../detail`)
2. The value `%2Fetc%2Fpasswd` (URI form: `tickets://%2Fetc%2Fpasswd/detail`; it would decode to `/etc/passwd`)

**You should see:** an error with code `-32602` for each. Neither request may return ticket text or file content. Write down the exact message text you get for each (the URI templates page quotes "Unknown resource", but the exact text is not verified here). The code alone cannot tell you whether the SDK's path guard refused the value or the URI simply matched no template, because the page says both reach the client as the same `-32602` error.

**Why:** a template takes text from outside and uses it to find data, so it is an attack surface. The "Python SDK: URI templates" page says the SDK, by default, rejects template values that contain `..` path components, that are absolute paths, or that contain a null byte. It says the checks run on the decoded value, so encoded variants such as `..%2Fetc` are also caught. Your own code adds a second barrier that you can rely on whatever the SDK does: it only looks the value up in a dictionary and never builds a file path from it. If you ever serve files from a folder, the spec says you MUST sanitize file paths, and the SDK's `safe_join` helper is the containment boundary. Its import line, verified on the URI templates page (your SDK version may differ), is:

```python
from mcp.shared.path_security import safe_join
```

You do not need it in this lab, because nothing here touches files. Topic 10.2 returns to this.

If one of these requests returns data, stop and read the URI templates page before going on.

---

## Step 8 — A prompt

**Do this.** Add this import at the top of the file, under the first import:

```python
from mcp.server.mcpserver.prompts.base import AssistantMessage, Message, UserMessage
```

Add this above the run block:

```python
@mcp.prompt()
def triage_ticket(ticket_id: str, focus: str = "priority") -> list[Message]:
    """Start triage of one ticket. ticket_id looks like T-1001."""
    return [
        UserMessage(f"Please triage ticket {ticket_id}."),
        UserMessage(f"Focus on: {focus}. Give a priority and one next step."),
        AssistantMessage("I'll triage that ticket. First, the facts I have:"),
    ]
```

Restart and reconnect. Open the part of the Inspector that shows **prompts** and list them.

**You should see:** one prompt named `triage_ticket` with the description from the docstring. It has two arguments: `ticket_id`, marked required, and `focus`, not required. The Inspector builds a form from these arguments.

**Now get the prompt.** Fill in `ticket_id` with `T-1001`, leave `focus` empty, and get the prompt.

**You should see:** three messages. The first two have role `user` and the third has role `assistant`. The second message says `Focus on: priority.`

Get it once more with `focus` set to `customer impact`. The second message now says `Focus on: customer impact.`

**Why:** `@mcp.prompt()` registered the function. Its parameters became the prompt's arguments: no default means required, a default means optional. `prompts/get` ran your function and returned a list of messages. No model was called. In a real host, those messages would enter the conversation and the model would reply to them. The final assistant message is pre-filled text in the assistant's voice, which steers the next reply.

Notice who did what. You, the server author, wrote the content. The user only decides *when* the prompt is used, by picking it from a menu.

---

## Step 9 — Leave out a required argument

**Do this.** Get `triage_ticket` again with `ticket_id` left empty.

**You should see:** the request fails with error code `-32602`. You get no messages. If your Inspector refuses to send the form while a required field is empty, that is the client protecting you. Note it and move on.

**Why:** a missing required argument fails the request before your function runs. It is a protocol error. There is no tool-style error result here, because no model is in the loop to read one and try again (lesson section 8, mistake 8). Compare this with 5.3, where bad tool input came back as a result the model could read.

---

## Step 10 — Prompt arguments are strings

**Do this, part 1.** Add a second prompt above the run block. It has a fault on purpose.

```python
@mcp.prompt()
def review_queue(max_tickets: int = 2) -> str:
    """List the first open tickets for review."""
    open_ids = [tid for tid, t in TICKETS.items() if t["status"] == "open"]
    return "Rank these open tickets by urgency: " + ", ".join(open_ids[:max_tickets])
```

Restart and reconnect. Get `review_queue` with `max_tickets` left empty. Then get it with `max_tickets` set to `1`.

**You should see:** with the field empty, one message with role `user` that lists `T-1001, T-1002`. With `1`, write down what happens. The docs say every prompt argument value is sent as a string. If the value reaches your function as the text `"1"`, the slice `open_ids[:"1"]` raises a `TypeError` and you see an error. The brief does not record whether the SDK converts prompt arguments, so your result is the evidence.

**Why:** prompt arguments have no types on the wire. A tool's schema can demand an integer. A prompt argument can only be described. Code that trusts the annotation is fragile (lesson section 8, mistake 7). Also note that a function returning a plain `str` became one user message.

**Do this, part 2.** Replace the prompt with a version that accepts a string and checks it:

```python
@mcp.prompt()
def review_queue(max_tickets: str = "2") -> str:
    """List the first open tickets for review. max_tickets is a whole number from 1 to 3, for example 2."""
    if max_tickets not in ("1", "2", "3"):
        raise ValueError("max_tickets must be a whole number from 1 to 3, for example 2.")
    open_ids = [tid for tid, t in TICKETS.items() if t["status"] == "open"]
    return "Rank these open tickets by urgency: " + ", ".join(open_ids[: int(max_tickets)])
```

Restart, reconnect, and get it three times: with `1`, with the field empty, and with `lots`.

**You should see:** with `1`, a message that lists only `T-1001`. With the field empty, `T-1001, T-1002`. With `lots`, record what you observe; the expectation is an error and no messages. The SDK Prompts page does not cover what happens when a prompt function raises, so write down the code and message you see and do not assume a code.

**Why:** the docstring now says the format, because the description is the only place you can say it. The function converts and checks the value itself. The spec says servers SHOULD validate prompt arguments.

---

## Step 11 — Decide: tool, resource or prompt

**Do this.** No code. Copy this table into your notes and fill in the last two columns before you read the answer below it.

| Need | Block | Who decides when it is used |
|---|---|---|
| Close ticket T-1002 | | |
| The text of ticket T-1001, attached to the conversation | | |
| Live counts for the queue | | |
| "Triage this ticket" as a menu entry | | |

**You should have:** tool, model. Resource (template), application. Resource (direct), application. Prompt, user.

**Why:** closing a ticket changes data, and an action belongs in a tool. The ticket text and the counts are read-only data, so they are resources: one per ID is a template, one fixed thing is a direct resource. A reusable workflow that the user starts on purpose is a prompt. The question that separates them is always the same: who decides when it is used?

---

## Step 12 (optional, small cost) — Look at a real host

The content team did not run any host. Step 18 below gives what the Claude Code docs say; this step is for you to find out what you actually see.

**Do this.** Register the server in Claude Code with the absolute-path form from the 5.3 solution (section A.0). The command shapes (`claude mcp add ... -- <command>`, `claude mcp list`, `/mcp`, `claude mcp remove <name>`) are from the Claude Code MCP page, https://code.claude.com/docs/en/mcp, listed in `resources.md` section 5. The `uv --directory` part is the 5.3 form.

```bash
pwd        # the absolute path of the project folder
which uv   # the full path to uv
claude mcp add --transport stdio tickets-rp -- /full/path/to/uv --directory /abs/path/to/your-project run server_rp.py
claude mcp list
```

Replace both paths with your own. A bare `uv run server_rp.py` depends on which folder Claude Code starts in, and may not connect. Your paths will differ from the examples.

Start Claude Code, run `/mcp`, and look for your server. Then look for any way the host offers to attach a resource or to pick a prompt. Sending a message to the model costs a small amount. Looking at menus does not.

**You should see:** we cannot tell you. Write down three things: whether the resources appear anywhere, whether the prompts appear anywhere, and whether the model can reach `stats://queue` without you attaching it.

**Why:** resources are application-driven and the protocol does not mandate how a host surfaces them. If the host does not attach a resource, the model never sees it (lesson section 8, mistake 6). What you write down here tells you whether your server also needs a tool for the same data.

Remove the server when you are done: `claude mcp remove tickets-rp`.

---

## Step 13 — A binary (blob) resource (added 2026-11, deepening)

**Do this.** Add `import base64` at the top of `server_rp.py`. Add this above the run block.

```python
@mcp.resource("screens://placeholder", mime_type="image/gif")
def placeholder_screenshot() -> bytes:
    """A 1x1 transparent GIF, shown when a ticket has no screenshot."""
    return base64.b64decode("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7")
```

The base64 text is the one from the SDK's resources tutorial (lesson section 5, Part 3). First check the function offline:

```bash
uv run python -c "import server_rp as s; print(s.placeholder_screenshot()[:6])"
```

**You should see:** `b'GIF89a'`. Those six bytes are the signature at the start of every GIF file.

Now restart the Inspector, reconnect, list the resources and read `screens://placeholder`.

**You should see:** the list now has two entries, `stats://queue` and `screens://placeholder`. The read returns one item with `mimeType` set to `image/gif` and a `blob` field of base64 text. There is **no** `text` field.

**Break it on purpose.** Delete `mime_type="image/gif"` from the decorator, restart and read again. Write down the `mimeType`. Then put it back.

**You should see:** `text/plain` on a GIF. The function returned `bytes`, so the SDK correctly chose `blob`, but it never works out the MIME type for you (lesson section 8, mistake 18).

**Why:** a `bytes` return becomes a base64 `blob` (the spec's way to carry binary data). A `str` or `dict` becomes `text`. The label is your job.

---

## Step 14 — Completion: suggest ticket IDs (added 2026-11, deepening)

**Do this.** Add these imports at the top of `server_rp.py`:

```python
from mcp.types import (
    Completion,
    CompletionArgument,
    CompletionContext,
    PromptReference,
    ResourceTemplateReference,
)
```

Add this above the run block. `suggest_ticket_ids` is plain Python so you can test it with no server. The handler is the thin MCP layer (lesson section 5, Part 5).

```python
def suggest_ticket_ids(prefix: str, limit: int = 100) -> list[str]:
    """Ticket IDs that start with what the user has typed. At most `limit` (the spec cap is 100)."""
    return sorted(tid for tid in TICKETS if tid.startswith(prefix))[:limit]


@mcp.completion()
async def handle_completion(
    ref: PromptReference | ResourceTemplateReference,
    argument: CompletionArgument,
    context: CompletionContext | None,
) -> Completion | None:
    if argument.name == "ticket_id":  # fits the template and the triage_ticket prompt
        return Completion(values=suggest_ticket_ids(argument.value))
    return None
```

Check the plain function:

```bash
uv run python -c "import server_rp as s; print(s.suggest_ticket_ids('T-100')); print(s.suggest_ticket_ids('T-1002')); print(s.suggest_ticket_ids('x'))"
```

**You should see**

```
['T-1001', 'T-1002', 'T-1003']
['T-1002']
[]
```

Then run `uv run python -c "import server_rp"`. It should print nothing. (A handler that is not `async def`, or has the wrong parameters, is the kind of fault to look for if it does not.)

**Why:** the SDK does not filter by `argument.value`. Your handler must, which is what `startswith` does. A prefix that matches nothing gives an empty list, not an error. Returning `None` for an argument you do not know also gives an empty list, never an error. Registering the handler declares the `completions` capability for you.

**Think, no code.** This handler suggests all three ticket IDs to every caller. The spec says servers MUST control access to sensitive suggestions. Where would you add the caller check, and why is "only suggest what the caller may read" not the same as access control on the read itself? (Answer: in `suggest_ticket_ids`, by filtering on the caller. It is not access control because the resource read must still check the caller on its own; hiding a name from a dropdown does not stop someone typing the URI.)

**Optional, not verified.** Whether your Inspector version has a place to try completions was not checked. If it does, type `T-100` into the `ticket_id` form field and write down what appears. If it does not, the plain-function check above is your evidence.

---

## Step 15 — Pagination, cursors and cache hints (offline stand-in) (added 2026-11, deepening)

The Python SDK pages checked say pagination needs the low-level `Server` and give no way to set `ttlMs` or `cacheScope` from Python. So this step uses a **stand-in**: plain Python that behaves the way the spec describes. It is not the SDK. Create `paging_demo.py` (no `mcp` import, no server, no cost).

```python
"""Stand-in for a paginated, cache-hinted resources/list. Plain Python, no mcp."""
import base64

ITEMS = [f"tickets://T-{1000 + n}/detail" for n in range(1, 8)]  # 7 items, synthetic
PAGE_SIZE = 3


class InvalidCursor(Exception):
    """Stands in for JSON-RPC error -32602."""


def make_cursor(offset):
    return base64.urlsafe_b64encode(f"offset:{offset}".encode()).decode()


def read_cursor(cursor):
    try:
        text = base64.urlsafe_b64decode(cursor.encode()).decode()
        prefix, number = text.split(":")
        offset = int(number)
    except Exception:
        raise InvalidCursor("invalid cursor (-32602)") from None
    if prefix != "offset" or not 0 <= offset < len(ITEMS):
        raise InvalidCursor("invalid cursor (-32602)")
    return offset


def list_resources(cursor=None):
    start = 0 if cursor is None else read_cursor(cursor)
    result = {
        "resources": ITEMS[start:start + PAGE_SIZE],
        "ttlMs": 300000,
        "cacheScope": "public",
    }
    if start + PAGE_SIZE < len(ITEMS):
        result["nextCursor"] = make_cursor(start + PAGE_SIZE)
    return result


def list_all():
    """The client loop: stop only when nextCursor is missing."""
    pages, cursor = [], None
    while True:
        result = list_resources(cursor)
        pages.append(result["resources"])
        cursor = result.get("nextCursor")
        if cursor is None:
            return pages


class PageCache:
    """Client cache keyed by cursor. Fresh while now < received + ttlMs."""

    def __init__(self):
        self.store = {}

    def get(self, cursor, now):
        entry = self.store.get(cursor)
        if entry and now < entry[0]:
            return entry[1]
        return None

    def put(self, cursor, result, now):
        ttl = result.get("ttlMs", 0)
        if ttl > 0:  # absent, zero or negative means immediately stale
            self.store[cursor] = (now + ttl, result)


if __name__ == "__main__":
    pages = list_all()
    print([len(p) for p in pages])
    print(pages[0][0], pages[-1][-1])
    print(list_resources()["nextCursor"])

    for bad in ["", "not-a-cursor", make_cursor(99)]:
        try:
            list_resources(bad)
        except InvalidCursor as exc:
            print(repr(bad), "->", exc)

    cache, upstream = PageCache(), []

    def cached_list(cursor, now):
        hit = cache.get(cursor, now)
        if hit is not None:
            return hit
        upstream.append(cursor)
        result = list_resources(cursor)
        cache.put(cursor, result, now)
        return result

    for now in (0, 1000, 299999, 300000):  # fake clock, in milliseconds
        cached_list(None, now)
    print("upstream calls:", len(upstream))
```

```bash
uv run python paging_demo.py
```

**You should see**

```
[3, 3, 1]
tickets://T-1001/detail tickets://T-1007/detail
b2Zmc2V0OjM=
'' -> invalid cursor (-32602)
'not-a-cursor' -> invalid cursor (-32602)
'b2Zmc2V0Ojk5' -> invalid cursor (-32602)
upstream calls: 2
```

**Why**

- Three pages of 3, 3 and 1 items. The server picked the page size, and the last page has no `nextCursor`. That is the only end signal.
- The cursor is base64 here, but a client must treat it as opaque: never parse it or build one.
- An invalid cursor gives the stand-in for `-32602`. The spec says an invalid cursor SHOULD give `-32602`. The SDK page's own example gives `-32603` instead, so check your real server.
- The cache: calls at 0, 1000 and 299999 ms are served from the cache. At 300000 ms, `now < received + ttlMs` is false, so it asks again. That is 2 upstream calls. `ttlMs` is a hint to the client, not a polling interval.

**Think, no code.** (a) Change `list_all` to `while cursor:` style logic, so that it stops on an empty string. Why does that break the spec? (b) This list is the same for everybody, so `"public"` fits. What would you set on a read of "my open tickets", and why is that setting still not access control? Answers: (a) an empty string is a valid cursor and is NOT the end, so stop only when `nextCursor` is missing. (b) `"private"`, because the result depends on the signed-in user. `cacheScope` is a caching hint; the server MUST still check access on its own.

---

## Step 16 — Change notices: a stand-in bus, then the real call (added 2026-11, deepening)

**Part 1, offline stand-in.** Create `subscription_demo.py`. It mimics three documented behaviours of the Python SDK's subscription stream: exact URI match, a notice that carries no content, and no replay of missed events. It is not the SDK.

```python
"""Stand-in for subscriptions/listen. Plain Python, no mcp."""


class Bus:
    def __init__(self):
        self.streams = []

    def listen(self, uris):
        stream = {"uris": set(uris), "events": []}
        self.streams.append(stream)
        return stream

    def stop(self, stream):
        self.streams.remove(stream)

    def publish_updated(self, uri):
        for stream in self.streams:
            if uri in stream["uris"]:  # exact match only
                stream["events"].append(
                    {"method": "notifications/resources/updated", "params": {"uri": uri}}
                )


BOARD = "board://sprint"
DATA = {BOARD: "sprint 1: 3 tasks"}

bus = Bus()
stream = bus.listen([BOARD])

bus.publish_updated("board://sprint/tasks/1")  # a child URI
print(len(stream["events"]))

bus.publish_updated(BOARD)
event = stream["events"][0]
print(event["params"])
print("content in notice:", "text" in event["params"])

bus.stop(stream)  # the client is disconnected
DATA[BOARD] = "sprint 1: 4 tasks"
bus.publish_updated(BOARD)  # nobody is listening: dropped

stream2 = bus.listen([BOARD])  # the client reconnects
print(len(stream2["events"]))
print(DATA[BOARD])  # so it re-reads
```

```bash
uv run python subscription_demo.py
```

**You should see**

```
0
{'uri': 'board://sprint'}
content in notice: False
0
sprint 1: 4 tasks
```

**Why:** a subscription to `board://sprint` does not match `board://sprint/tasks/1` (lesson section 8, mistake 14). The notice holds only the `uri`; the client must call `resources/read` for the content (mistake 13). The event published while disconnected is gone, and the reconnected stream starts empty, so the client re-reads after every reconnect.

**Part 2, the real call.** In `server_rp.py`, add `Context` and `ToolError` to the imports and add a tool that publishes a change. The two names are from the SDK pages (lesson section 5, Part 6); the surrounding tool is ours.

```python
from mcp.server.mcpserver import Context
from mcp.server.mcpserver.exceptions import ResourceNotFoundError, ToolError
```

(That second line replaces your earlier `ResourceNotFoundError` import line.)

```python
@mcp.tool()
async def close_ticket(ticket_id: str, ctx: Context) -> str:
    """Close one ticket. This changes data. ticket_id looks like T-1001."""
    ticket = TICKETS.get(ticket_id)
    if ticket is None:
        raise ToolError(f"No ticket with ID {ticket_id!r}. IDs look like T-1001.")
    ticket["status"] = "closed"
    await ctx.notify_resource_updated(f"tickets://{ticket_id}/detail")
    return f"Ticket {ticket_id} is now closed."
```

Restart the Inspector. Call `close_ticket` with `T-1002`. Then read `tickets://T-1002/detail` and `stats://queue`.

**You should see:** the tool returns `Ticket T-1002 is now closed.` with no error, even though nobody is subscribed. The detail text now ends `(status: closed)`, and `stats://queue` shows `open` 1. Restarting the server restores the data.

**Why:** the change is an action, so it is a tool (a resource must not do it). `ctx` is injected because the parameter is annotated `Context`. Publishing with no subscribers does nothing and is not an error. The Inspector was not checked for subscription support, so you have not seen a notice arrive. The stand-in above showed the rules. Also remember the limit that matters in production: the default bus lives in one process, so behind a load balancer a publish on one replica does not reach a stream on another, and nothing fails.

---

## Step 17 — Cache scope and who may see what (no code) (added 2026-11, deepening)

**Do this.** For each result, write `public` or `private` and one reason. Then read the answers.

| Result | Your choice |
|---|---|
| `resources/list` that is identical for every user | |
| `resources/read` of `stats://queue` (same numbers for everyone) | |
| `resources/read` of "my assigned tickets" (depends on the signed-in user) | |
| A `resources/list` whose entries depend on the caller's scopes | |

**You should have:** public (no user-specific data); public (same for everyone, short `ttlMs` because the numbers change); private (depends on the user, and a wrong `public` could leak data across users); private, with the list allowed to vary only with the caller's authorization, never per connection (spec). In all four cases `cacheScope` is a hint for caching. The server MUST still do its own access check.

---

## Step 17b — A prompt that carries a resource (added 2026-11, deepening)

**Do this.** Add this import at the top of `server_rp.py`:

```python
from mcp.types import EmbeddedResource, TextResourceContents
```

(`Message` and `UserMessage` are already imported from step 8.) Add this above the run block:

```python
@mcp.prompt()
def triage_with_detail(ticket_id: str) -> list[Message]:
    """Triage one ticket with its detail attached. ticket_id looks like T-1001."""
    attached = TextResourceContents(
        uri=f"tickets://{ticket_id}/detail",
        mime_type="text/plain",
        text=get_ticket_detail(ticket_id),
    )
    return [
        UserMessage(EmbeddedResource(resource=attached)),
        UserMessage("Triage the ticket attached above. Give a priority and one next step."),
    ]
```

The shape is the SDK prompts page sample (lesson section 5, Part 4), with the ticket data swapped in. It calls your step 6 resource function directly, so an unknown ID raises before any message is built. First check offline:

```bash
uv run python -c "import server_rp as s; print(s.get_ticket_detail('T-1001'))"
```

**You should see:** `Ticket T-1001: Login page times out (status: open)`.

Now restart the Inspector, reconnect, get `triage_with_detail` with `ticket_id` `T-1001`, and look at the raw result.

**You should see:** two messages, both role `user`. The first has content of type `resource`, holding the `uri` `tickets://T-1001/detail`, a `mimeType` of `text/plain` and the ticket text inside the message. The second is plain text. Write down how your Inspector shows the first one. Then get it with `T-9999` and write down what happens; the expectation is an error and no messages.

**Why:** an embedded resource carries the contents inside the message, so the model sees the text without any fetch. A `resource_link` would carry only the address, and the client would fetch the text itself. The price of embedding is that the full text travels every time the prompt is used, which is why the exercise names URIs instead. Tool results can return the same two types (lesson section 3.11), and a `resource_link` from a tool is not guaranteed to appear in `resources/list`.

---

## Step 18 (optional, small cost) — Use resources and prompts in Claude Code (added 2026-11, deepening)

This extends step 12. The behaviour below is from the Claude Code MCP page for Claude Code only; the content team did not run it. Skip it if you skipped step 12.

**Do this.** With `tickets-rp` registered as in step 12, start Claude Code and:

1. Type `@` and look for your resources next to files. Reference one with `@tickets-rp:tickets://T-1001/detail`. Ask a short question about it. This is a model call with a small cost.
2. Type `/` and look for `/tickets-rp:triage_ticket (MCP)`. Then run `/mcp__tickets-rp__triage_ticket T-1001 priority`.
3. Try `/mcp__tickets-rp__triage_ticket T-1001 customer impact`. Arguments are split on whitespace, so `customer` and `impact` are two tokens.

**You should see:** we cannot tell you exactly. Write down what appeared in `@`, whether the prompt was listed, and what happened to the second word in item 3. Is `screens://placeholder` offered, and is a binary resource attached usefully? The Claude Code page says its size limits are for tool output, not documented for resource reads.

**Not verified:** whether Claude Code uses `completion/complete` for these prompt arguments or `subscriptions/listen` for resource updates. The page only says that `list_changed` is handled. Test your own client; do not assume.

Remove the server when done: `claude mcp remove tickets-rp`.

---

## Finish

1. Keep `server_rp.py`. Lab 5 asks for a ticketing server with tools, resources and prompts.
2. If your 5.3 `server.py` works, copy the two resources and the two prompts into it, together with the imports. Your 5.3 data sits behind an `async` API class. The brief for this topic does not confirm whether a resource function may be `async`, so check the Python SDK resources page before you call that class from a resource. Until you have checked, keep the small `TICKETS` dictionary for the resources.
3. Answer the six "Explain it back" questions in `lesson.md` section 9 (three original, three added 2026-11), in writing, before you start `exercise.md`.

**Checklist — you have seen each of these with your own eyes**

- [ ] A resource list that shows definitions and no data.
- [ ] A dict resource labelled `text/plain`, then `application/json` after you set `mime_type`.
- [ ] A counter that moves on read and not on list.
- [ ] A template in the template list, and a read of one filled-in URI.
- [ ] The import-time `ValueError` for a placeholder that does not match a parameter.
- [ ] A missing ticket returning `-32603` before your fix and `-32602` after it.
- [ ] A `..` value and an encoded absolute-path value both giving error `-32602`, with a note of the message text.
- [ ] A prompt returning two user messages and one assistant message.
- [ ] A missing required prompt argument failing the whole request.
- [ ] A prompt argument handled as a string, converted and checked inside the function.
- [ ] (added 2026-11, deepening) A `bytes` resource sent as a `blob`, and a GIF mislabelled `text/plain` when `mime_type` is missing.
- [ ] (added) A completion function that filters by prefix, and returns an empty list for no match.
- [ ] (added) `paging_demo.py` printing `[3, 3, 1]`, three invalid-cursor lines, and `upstream calls: 2`.
- [ ] (added) `subscription_demo.py` showing no event for a child URI, a notice with no content, and a missed event after reconnect.
- [ ] (added) A tool that calls `ctx.notify_resource_updated` and succeeds with no subscribers.
- [ ] (added) A prompt whose first message holds an embedded `resource` with the ticket text inside it.
