Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers the check kit code below (`check_exercise.py`, `captured_log.json`) and the outputs stated for it.

# 5.1 Solo exercise — a message-log checker, and a two-server diagram

Build this from a blank file. Do not copy lab files and rename things. Do not open `solution.md` until you have a version that passes the checks below, or you have been stuck for 30 minutes on one point.

**Time:** about 2 hours. Part A is about 80 minutes, Part B about 40.

**Cost:** none. No model call, no network, no account, no API key. Do not set any environment variable for this exercise.

**Before you start.** Use the lab's virtual environment (`source .venv/bin/activate` in your lab `work/` folder), or any Python 3.10 or later. Only the standard library is needed.

---

## Goal

A team is connecting agents to MCP servers. When a call fails, people paste message logs into chat and guess. You will write a small checker that reads a captured log of MCP messages and reports the faults that the lesson's common mistakes produce. Then you will draw the sequence diagram for a host with two servers.

All data is synthetic. The log format below is made up for this exercise. It is not an MCP format.

---

## Part A — `mcp_check.py`

### The log format

A log is a Python list of entries, oldest first. Each entry is a dictionary with two keys.

| Key | Value |
|---|---|
| `from` | `"client"` or `"server"`: who sent the message |
| `message` | one JSON-RPC message, as a dictionary |

In these logs, a `tools/list` response holds the tool definitions in `result["tools"]`, as in the lesson's reference messages. The error code `-1` in the check kit is made up for the exercise.

### Requirements

**R1. Module layout.** `mcp_check.py` must expose these names, because the check script imports them.

| Name | What it does |
|---|---|
| `kind(message)` | Returns `"request"`, `"response"` or `"notification"`. Raises `ValueError` if `message` is not a dictionary or fits none of the three. |
| `era(log)` | Returns `"legacy"` if the log contains an `initialize` request, otherwise `"modern"`. |
| `check_log(log)` | Returns a list of findings. Each finding is a tuple `(code, index)`, where `index` is the position of the entry in the log, starting at 0. An empty list means no fault was found. |
| `check_http(headers, body)` | Returns a list of strings, one per fault in one Streamable HTTP request. |
| `mismatch_reply(findings)` | Takes the list from `check_http`. Returns what a server sends back for a header mismatch, or `None`. |

**R2. `check_log` reports exactly these five faults.** Each fault is reported once, with the index named in the table.

| Code | When | Index reported |
|---|---|---|
| `MALFORMED` | `kind()` cannot classify the entry's message | that entry |
| `UNANSWERED_REQUEST` | a request has no later response with the same `id` | the request |
| `ORPHAN_RESPONSE` | a response whose `id` matches no earlier request that is still waiting | the response |
| `UNKNOWN_TOOL_NAME` | a `tools/call` request whose `params.name` is not a `name` in the most recent `tools/list` response before it. If there is no earlier `tools/list` response, report it too. | the `tools/call` request |
| `MISSING_META_VERSION` | modern logs only: a request with no `io.modelcontextprotocol/protocolVersion` key in `params._meta` | the request |

**R3. What must not be reported.**

- A notification is never "unanswered".
- A legacy log is not a fault. `initialize` and `notifications/initialized` get no finding. In a legacy log, do not report `MISSING_META_VERSION`.
- A response that carries `error` still answers its request.
- `title` is never compared with `params.name`.

**R4. `check_log` does not crash on bad data.** A log comes from outside your program. A malformed entry gets a `MALFORMED` finding, and the other entries are still checked.

**R5. `check_http(headers, body)`.** `headers` is a dictionary of header name to value, with names spelled as in the lesson's example (`Accept`, `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name`). `body` is the JSON-RPC request as a dictionary. Return these strings, in any order.

| String | When |
|---|---|
| `"ACCEPT"` | `Accept` is missing, or does not list both `application/json` and `text/event-stream` |
| `"MISMATCH:MCP-Protocol-Version"` | the header is missing or differs from the version in the body's `_meta` |
| `"MISMATCH:Mcp-Method"` | the header is missing or differs from the body's `method` |
| `"MISMATCH:Mcp-Name"` | the body's method is `tools/call` and the header is missing or differs from `params.name` |

For a method other than `tools/call`, do not check `Mcp-Name`. The header is also sent for `resources/read` and `prompts/get`, and those are out of scope here.

**R6. `mismatch_reply(findings)`.** If any finding starts with `MISMATCH:`, return `{"http_status": 400, "error_code": -32020, "error_name": "HeaderMismatch"}`. Otherwise return `None`.

**R7. Command line.** `python mcp_check.py captured_log.json` loads a JSON file that holds one log, prints the era on the first line, then one line per finding, or a line that says no faults were found.

### Constraints

- Python standard library only. No `mcp` package, no network, no model call.
- No secrets are involved. Do not read any environment variable.
- Do not change a log you are given. `check_log` only reads.
- Write `kind` once and use it everywhere. Do not repeat the "has `id`, has `method`" test in other functions.

### How to check Part A

**Check kit, part 1 — `check_exercise.py`.** Test scaffolding, not part of your answer. Copy it into the same folder.

```python
"""Offline checks for mcp_check.py. No network, no cost."""
import mcp_check as mc

V = "io.modelcontextprotocol/protocolVersion"
CAPS = "io.modelcontextprotocol/clientCapabilities"

TOOL = {
    "name": "tickets_get",
    "title": "Get ticket",
    "description": "Look up one synthetic support ticket by its ID.",
    "inputSchema": {"type": "object",
                    "properties": {"ticket_id": {"type": "string"}},
                    "required": ["ticket_id"]},
}


def req(request_id, method, with_meta=True, **params):
    if with_meta:
        params["_meta"] = {V: "2026-07-28", CAPS: {}}
    return {"from": "client", "message": {"jsonrpc": "2.0", "id": request_id,
                                          "method": method, "params": params}}


def res(request_id, **result):
    return {"from": "server",
            "message": {"jsonrpc": "2.0", "id": request_id, "result": result}}


def err(request_id, code, message):
    return {"from": "server", "message": {"jsonrpc": "2.0", "id": request_id,
                                          "error": {"code": code, "message": message}}}


def note(sender, method):
    return {"from": sender, "message": {"jsonrpc": "2.0", "method": method}}


def check(label, condition):
    print(("PASS  " if condition else "FAIL  ") + label)


def found(log):
    findings = mc.check_log(log)
    return sorted((code, index) for code, index in findings), len(findings)


LIST = [req(1, "tools/list"), res(1, tools=[TOOL])]
CALL = req(2, "tools/call", name="tickets_get", arguments={"ticket_id": "T-1"})
DONE = res(2, resultType="complete", content=[{"type": "text", "text": "T-1 is open"}])
GOOD = LIST + [CALL, DONE]

# --- kind ---
check("1a request", mc.kind(CALL["message"]) == "request")
check("1b response with result", mc.kind(DONE["message"]) == "response")
check("1c response with error", mc.kind(err(2, -1, "x")["message"]) == "response")
check("1d notification",
      mc.kind(note("server", "notifications/progress")["message"]) == "notification")
for label, bad in [("1e", {"jsonrpc": "2.0"}), ("1f", "hello"), ("1g", {"id": 4})]:
    try:
        mc.kind(bad)
        check(f"{label} rejects {bad!r}", False)
    except ValueError:
        check(f"{label} rejects {bad!r}", True)

# --- era ---
LEGACY = [
    {"from": "client", "message": {
        "jsonrpc": "2.0", "id": 1, "method": "initialize",
        "params": {"protocolVersion": "2025-11-25", "capabilities": {},
                   "clientInfo": {"name": "old-client", "version": "1.0.0"}}}},
    res(1, protocolVersion="2025-11-25", capabilities={"tools": {}},
        serverInfo={"name": "old-server", "version": "1.0.0"}),
    note("client", "notifications/initialized"),
    req(2, "tools/list", with_meta=False),
    res(2, tools=[TOOL]),
    req(3, "tools/call", with_meta=False, name="tickets_get",
        arguments={"ticket_id": "T-1"}),
    res(3, content=[{"type": "text", "text": "T-1 is open"}]),
]
check("2a modern log", mc.era(GOOD) == "modern")
check("2b legacy log", mc.era(LEGACY) == "legacy")

# --- check_log ---
check("3a a clean modern log has no findings", found(GOOD) == ([], 0))
check("3b a legacy log is not a fault", found(LEGACY) == ([], 0))

PROGRESS = LIST + [CALL, note("server", "notifications/progress"),
                   note("server", "notifications/progress"), DONE]
check("3c notifications are never unanswered", found(PROGRESS) == ([], 0))

TITLE = LIST + [req(2, "tools/call", name="Get ticket", arguments={"ticket_id": "T-1"}),
                err(2, -1, "synthetic: no such tool")]
check("3d title used as name", found(TITLE) == ([("UNKNOWN_TOOL_NAME", 2)], 1))

check("3e request with no response",
      found(LIST + [CALL]) == ([("UNANSWERED_REQUEST", 2)], 1))

WRONG_ID = LIST + [CALL, res(7, resultType="complete", content=[])]
check("3f response with the wrong id",
      found(WRONG_ID) == ([("ORPHAN_RESPONSE", 3), ("UNANSWERED_REQUEST", 2)], 2))

NO_META = LIST + [req(2, "tools/call", with_meta=False, name="tickets_get",
                      arguments={"ticket_id": "T-1"}), DONE]
check("3g modern request without the version in _meta",
      found(NO_META) == ([("MISSING_META_VERSION", 2)], 1))

NO_LIST = [req(1, "tools/call", name="tickets_get", arguments={"ticket_id": "T-1"}),
           res(1, resultType="complete", content=[])]
check("3h tools/call before any tools/list",
      found(NO_LIST) == ([("UNKNOWN_TOOL_NAME", 0)], 1))

BROKEN = GOOD + [{"from": "server", "message": {"jsonrpc": "2.0"}}, "not an entry"]
check("3i malformed entries are reported and the rest is still checked",
      found(BROKEN) == ([("MALFORMED", 4), ("MALFORMED", 5)], 2))

before = repr(GOOD)
mc.check_log(GOOD)
check("3j the log is not changed", repr(GOOD) == before)

# --- check_http ---
BODY = {"jsonrpc": "2.0", "id": 1, "method": "tools/call",
        "params": {"name": "get_weather", "arguments": {"location": "Seattle, WA"},
                   "_meta": {V: "2026-07-28", CAPS: {}}}}
HEADERS = {"Content-Type": "application/json",
           "Accept": "application/json, text/event-stream",
           "MCP-Protocol-Version": "2026-07-28",
           "Mcp-Method": "tools/call",
           "Mcp-Name": "get_weather"}


def http(**changes):
    headers = dict(HEADERS)
    for name, value in changes.items():
        key = name.replace("_", "-")
        if value is None:
            headers.pop(key, None)
        else:
            headers[key] = value
    return sorted(mc.check_http(headers, BODY))


check("4a the reference request is clean", http() == [])
check("4b Accept without text/event-stream", http(Accept="application/json") == ["ACCEPT"])
check("4c Accept missing", http(Accept=None) == ["ACCEPT"])
check("4d Mcp-Name differs", http(Mcp_Name="weather") == ["MISMATCH:Mcp-Name"])
check("4e Mcp-Method missing", http(Mcp_Method=None) == ["MISMATCH:Mcp-Method"])
check("4f version header differs",
      http(MCP_Protocol_Version="2025-11-25") == ["MISMATCH:MCP-Protocol-Version"])

LIST_BODY = {"jsonrpc": "2.0", "id": 2, "method": "tools/list",
             "params": {"_meta": {V: "2026-07-28", CAPS: {}}}}
LIST_HEADERS = {"Accept": "text/event-stream, application/json",
                "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/list"}
check("4g tools/list needs no Mcp-Name", mc.check_http(LIST_HEADERS, LIST_BODY) == [])

check("5a mismatch reply",
      mc.mismatch_reply(["ACCEPT", "MISMATCH:Mcp-Name"])
      == {"http_status": 400, "error_code": -32020, "error_name": "HeaderMismatch"})
check("5b no mismatch, no reply", mc.mismatch_reply(["ACCEPT"]) is None)
check("5c clean request, no reply", mc.mismatch_reply([]) is None)
```

Run it:

```bash
python check_exercise.py
```

**Pass mark:** every line starts with `PASS`. A traceback from inside `mcp_check.py` on check 3i means bad data crashed your checker (R4).

**Check kit, part 2 — `captured_log.json`.** A made-up bug report: "The ticket tool is listed, but every call fails." Save this file, then run your checker on it.

```json
[
  {"from": "client", "message": {"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {"_meta": {"io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {}}}}},
  {"from": "server", "message": {"jsonrpc": "2.0", "id": 1, "result": {"tools": [{"name": "tickets_get", "title": "Get ticket", "description": "Look up one synthetic support ticket by its ID.", "inputSchema": {"type": "object", "properties": {"ticket_id": {"type": "string"}}, "required": ["ticket_id"]}}]}}},
  {"from": "client", "message": {"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": "tickets.get", "arguments": {"ticket_id": "T-1"}, "_meta": {"io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {}}}}},
  {"from": "server", "message": {"jsonrpc": "2.0", "id": 2, "error": {"code": -1, "message": "synthetic: no such tool"}}}
]
```

```bash
python mcp_check.py captured_log.json
```

**Expected:** the era is `modern`, and there is exactly one finding. Before you read the output, look at the file yourself and write down which field is wrong and in which entry. Then see whether your checker agrees.

---

## Part B — the diagram for a host with two servers

No code. Create `diagram.md`.

### Scenario

A help-desk host is connected to two servers.

| Server | Transport | Tool it offers |
|---|---|---|
| `tickets` | stdio, launched by the host | `tickets_get` — looks a ticket up in the ticketing system's API |
| `weather` | Streamable HTTP, at a remote MCP endpoint | `weather_current` |

Both speak the current revision. The user asks: "Is ticket T-1 still open?" The model decides to call `tickets_get` once, and then answers.

### Requirements

**B1. A Mermaid sequence diagram** (or a clear photo of a paper one) that shows the whole flow, from the host connecting to the final answer. It must show:

- the user, the host, every MCP client, every MCP server, and the ticketing API;
- discovery for both servers, before the model sees the question;
- the one tool call, with the `id`, the method, and the `params` fields on the request arrow, and the `id` and the `result` fields on the response arrow;
- where the model's `tool_use` block appears and where the `tool_result` block is built.

**B2. Under the diagram, answer in writing** (150 to 250 words in total):

1. How many clients does the host create, and why?
2. How does the host know which client gets the `tools/call`?
3. What would change on the wire if `tickets` moved from stdio to Streamable HTTP, and what would stay the same?
4. Why is there no arrow from the model to a server?

### Constraints

- Do not copy the diagram in the lesson. This one has two servers.
- Use only message names and fields that are in the lesson.
- Do not invent what the `weather` server does during the call. If it does nothing, show nothing.

### How to check Part B

Use the Part B checklist in `rubric.md`. Then compare with the reference diagram in `solution.md`.

---

## Then grade yourself

Open `rubric.md` and grade both parts. After that, read `solution.md` and compare.

Keep `mcp_check.py`. In 5.2 you will read real debug logs, and the same questions apply to them.
