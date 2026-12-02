Try the exercise and debug task before reading this.
Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 5.1 Solutions — exercise and debug task

These are reference answers, not the only correct ones. Your code and your diagram can look different and still be right. What matters is that the code passes the checks in `exercise.md`, that the diagram passes the checklist in `rubric.md`, and that you can give a reason for each decision below.

Code quality: learning prototype, not production.

---

## Part A — Exercise: `mcp_check.py`

### A.1 Reference code

```python
"""Checker for captured MCP message logs. Learning prototype, not production."""
import json
import sys

VERSION_KEY = "io.modelcontextprotocol/protocolVersion"


def kind(message):
    """Classify one JSON-RPC message. Raise ValueError if it is none of the three."""
    if not isinstance(message, dict):
        raise ValueError("a JSON-RPC message must be an object")
    if "method" in message:
        return "request" if "id" in message else "notification"
    if "id" in message and ("result" in message or "error" in message):
        return "response"
    raise ValueError("no method, and no id with result or error")


def _kinds(log):
    """One kind per entry. None marks an entry that cannot be classified."""
    kinds = []
    for entry in log:
        try:
            kinds.append(kind(entry["message"]))
        except (ValueError, KeyError, TypeError):
            kinds.append(None)
    return kinds


def era(log):
    for entry, entry_kind in zip(log, _kinds(log)):
        if entry_kind == "request" and entry["message"]["method"] == "initialize":
            return "legacy"
    return "modern"


def _as_dict(value):
    return value if isinstance(value, dict) else {}


def check_log(log):
    findings = []
    modern = era(log) == "modern"
    waiting = {}        # request id -> (index of the request, its method)
    known_tools = None  # names from the latest tools/list response. None = never listed

    for index, (entry, entry_kind) in enumerate(zip(log, _kinds(log))):
        if entry_kind is None:
            findings.append(("MALFORMED", index))
            continue
        message = entry["message"]

        if entry_kind == "notification":
            continue  # no id, no answer expected

        if entry_kind == "request":
            waiting[message["id"]] = (index, message["method"])
            params = _as_dict(message.get("params"))
            if modern and VERSION_KEY not in _as_dict(params.get("_meta")):
                findings.append(("MISSING_META_VERSION", index))
            if message["method"] == "tools/call":
                if known_tools is None or params.get("name") not in known_tools:
                    findings.append(("UNKNOWN_TOOL_NAME", index))
            continue

        # A response.
        if message["id"] not in waiting:
            findings.append(("ORPHAN_RESPONSE", index))
            continue
        _, method = waiting.pop(message["id"])
        if method == "tools/list" and "result" in message:
            tools = _as_dict(message["result"]).get("tools", [])
            known_tools = {tool.get("name") for tool in tools if isinstance(tool, dict)}

    for index, _ in waiting.values():
        findings.append(("UNANSWERED_REQUEST", index))
    return findings


def check_http(headers, body):
    findings = []
    accepted = [part.strip() for part in headers.get("Accept", "").split(",")]
    if "application/json" not in accepted or "text/event-stream" not in accepted:
        findings.append("ACCEPT")

    params = _as_dict(body.get("params"))
    version = _as_dict(params.get("_meta")).get(VERSION_KEY)
    if headers.get("MCP-Protocol-Version") != version:
        findings.append("MISMATCH:MCP-Protocol-Version")
    if headers.get("Mcp-Method") != body.get("method"):
        findings.append("MISMATCH:Mcp-Method")
    if body.get("method") == "tools/call" and headers.get("Mcp-Name") != params.get("name"):
        findings.append("MISMATCH:Mcp-Name")
    return findings


def mismatch_reply(findings):
    if any(finding.startswith("MISMATCH:") for finding in findings):
        return {"http_status": 400, "error_code": -32020, "error_name": "HeaderMismatch"}
    return None


if __name__ == "__main__":
    with open(sys.argv[1]) as handle:
        captured = json.load(handle)
    print("era:", era(captured))
    results = check_log(captured)
    if not results:
        print("no faults found")
    for code, index in results:
        print(f"{code} at entry {index}")
```

### A.2 The reasoning behind each decision

**`kind` is the only place that knows the three-way rule.** Request: `method` and `id`. Notification: `method`, no `id`. Response: `id` plus `result` or `error`. Every other function asks `kind`. If the rule lived in three places, one of them would drift.

**`kind` checks the type first.** `"method" in "hello"` is a substring test on a string and does not raise. Without the `isinstance` check, a string could be misread. A log comes from outside your program, so you check its shape before you use it.

**Malformed entries are found once, up front, in `_kinds`.** `check_log` and `era` both walk the log. Both need to survive a bad entry. One helper that returns `None` for a bad entry gives both of them the same answer.

**`era` looks for an `initialize` request and nothing else.** That is the mark of the legacy handshake in the lesson. The checker does not report it, because `initialize` in a log means an older revision, not a bug (common mistake 10). It only uses the era to decide whether the `_meta` rule applies. In the legacy flow, the version travels in the handshake, so a missing `_meta` is normal there.

**Requests wait in a dictionary keyed by `id`.** A response is matched by popping its `id`. This is the same job the client does in lesson step 11. Whatever is left at the end was never answered. Popping also means a second response with the same `id` is reported as an orphan.

**A response with `error` still pops its request.** The request was answered. Whether the answer was good is a different question (R3).

**Notifications are skipped before any pairing.** They have no `id`, so they can neither wait nor be matched. Counting them as unanswered would be common mistake 6 made by a tool.

**`known_tools` starts as `None`, not as an empty set.** `None` means "nothing was ever listed". The requirement treats both cases as a finding, but keeping them apart lets you word a better message later.

**Tool names are compared with `name` only.** `title` is a display name. The comparison is exact, character by character: `tickets.get` is not `tickets_get` (common mistake 5).

**`check_http` splits `Accept` on commas and strips spaces.** That makes the order of the two types irrelevant, which check 4g tests.

**`.get` everywhere on headers.** A missing header gives `None`, and `None` differs from the body's value, so "missing" and "different" are caught by one comparison.

**`mismatch_reply` ignores `ACCEPT`.** The lesson gives a status and an error code for a header and body mismatch only: HTTP 400 and `-32020`. It gives none for a bad `Accept`, so the function invents none.

### A.3 The captured log

Expected output:

```text
era: modern
UNKNOWN_TOOL_NAME at entry 2
```

The fault is in entry 2. `params.name` is `tickets.get`, with a dot. The `tools/list` response in entry 1 says the name is `tickets_get`, with an underscore. The server's error in entry 3 is the result of that, not a second fault. The fix belongs in whatever built the request: it must send the exact `name` from `tools/list`.

### A.4 Limits of this checker

Say these aloud if someone asks what your checker cannot do.

- It keys waiting requests by `id` alone. It does not check that the response came from the other side.
- A reused `id` overwrites the earlier request silently.
- It does not validate `arguments` against `inputSchema`.
- It does not look inside `error`. It cannot tell a version error (`-32022`) from any other error.
- It cannot detect "the client waited for a reply to a notification", because a log shows messages, not waiting.
- `check_http` treats header names as spelled in the lesson's example and only knows `tools/call` for `Mcp-Name`.
- An `id` that is a list or a dictionary would crash the dictionary lookup.

---

## Part B — Exercise: the two-server diagram

### B.1 Reference diagram

```mermaid
sequenceDiagram
    participant U as User
    participant H as Host (agent loop + model call)
    participant CT as MCP client (tickets)
    participant ST as MCP server: tickets (stdio)
    participant CW as MCP client (weather)
    participant SW as MCP server: weather (Streamable HTTP)
    participant A as Ticketing API

    Note over H,SW: Connect: the host creates one client per server
    Note over H,ST: Host launches the tickets server as a subprocess

    Note over H,SW: Discovery (before the model is asked)
    H->>CT: what tools does this server have?
    CT->>ST: request id=1, tools/list, params._meta (one line on stdin)
    ST-->>CT: response id=1, tool definitions: tickets_get (one line on stdout)
    CT-->>H: tool definitions
    H->>CW: what tools does this server have?
    CW->>SW: POST to the MCP endpoint: request id=1, tools/list, params._meta
    SW-->>CW: response id=1, tool definitions: weather_current
    CW-->>H: tool definitions

    U->>H: "Is ticket T-1 still open?"
    Note over H: model call with both tools.<br/>Model returns a tool_use block:<br/>name=tickets_get, input={ticket_id: "T-1"}
    Note over H: host routes: tickets_get belongs to the tickets client
    H->>CT: call tickets_get with these arguments
    CT->>ST: request id=2, method=tools/call,<br/>params.name, params.arguments, params._meta
    ST->>A: look up ticket T-1
    A-->>ST: ticket record
    ST-->>CT: response id=2, result.resultType="complete",<br/>result.content=[{type:"text", text:"..."}]
    CT-->>H: content
    Note over H: host builds a tool_result block from content,<br/>calls the model again.<br/>Model returns the final text
    H-->>U: final answer
```

Each client numbers its own requests, so both `tools/list` requests can have `id` 1. An `id` only has to pair a request with its response on one connection. If you used different numbers, that is also fine.

The `weather` lanes have no arrows after discovery. Nothing was sent to that server during the call, so nothing is drawn.

### B.2 Reference answers

1. **Two clients.** The host creates one client for each server, and each client keeps its own dedicated connection. Two servers means two clients inside one host.
2. **By the tool name.** During discovery the host records which client's server offered each tool. The model's `tool_use` block names `tickets_get`, and the host hands the call to the client that listed it. Tool names are unique only within one server, so the host must keep this record. The lesson does not say how hosts tell apart two servers that offer the same name. That comes in 5.2.
3. **What changes:** the envelope. On stdio the message is one line on the server's stdin. On Streamable HTTP it is the body of a POST to the MCP endpoint, with `Accept` listing both types and the `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name` headers. The server would no longer be a subprocess of the host, and it would need `Origin` validation and should have authentication. **What stays the same:** the JSON-RPC message itself. Same `method`, same `params`, same `result`.
4. **The model is not an MCP participant.** It talks only to the host, through `tool_use` and `tool_result` blocks, as in 2.2. The host talks to the server through a client. MCP does not dictate how the application uses the model.

### B.3 Decisions in the diagram

- **Seven lanes, not five.** The lesson's diagram has five because it has one server. One client per server means each new server adds two lanes.
- **The model call is a note inside the Host lane.** A separate "Claude" lane is acceptable only if its arrows go to the host alone. Keeping it inside the host makes the wrong arrow impossible to draw.
- **Discovery is drawn for both servers.** The model can only choose `tickets_get` over `weather_current` because it was given both.
- **The transport is written on the arrows where it matters** (one line on stdin, POST to the endpoint). The message text on both is the same on purpose.
- **No handshake.** The scenario says both servers speak the current revision. If you drew `initialize`, you drew the legacy flow.

---

## Part C — Debug task

### C.1 The three faults

**Fault 1 (symptom 1: the host hangs).** In `buggy_host.py`, `StdioClient.request`:

```python
message = {"jsonrpc": "2.0", "method": method, "params": params}
if self._id:
    message["id"] = self._id
self._id += 1
```

`self._id` starts at 0. `if self._id:` is false for 0, so the first message goes out with no `id`. A message with a `method` and no `id` is a notification. The server correctly sends no response to it. The host then waits on `readline()` for a reply that will never come.

The evidence is in the server log: `received method=tools/list id=None`.

Fix:

```python
self._id += 1
message = {"jsonrpc": "2.0", "id": self._id, "method": method, "params": params}
```

Why this fix: every request must carry an `id`, with no condition. Counting first makes the first `id` 1. The fault is not in the server. Do not "fix" it by making the server answer messages that have no `id`.

Matches **common mistake 6**: confusing a notification with a request. Here a message that needs an answer was sent without an `id`.

**Fault 2 (symptom 2: `no tool named 'Ticket lookup'`).** In `buggy_host.py`, `to_model_tool`:

```python
"name": tool["title"],
```

The host gives the model the display name. The model's `tool_use` block then carries `Ticket lookup`, and the host puts that into `params.name`. The server only knows `tickets_get`.

The evidence: `host: discovered ['Ticket lookup']`, where a tool name should be.

Fix:

```python
"name": tool["name"],
```

Why this fix: `name` is the value `tools/call` must use. `title` is for people. One change is enough, because `routes` is keyed by `model_tool["name"]` and follows it. Keeping a separate title-to-name lookup table in the host would also work, but it is extra code for no gain.

Matches **common mistake 5**: a `tools/call` name that does not match `tools/list`.

**Fault 3 (symptom 3: `JSONDecodeError` in the host).** In `buggy_server.py`, `get_ticket`:

```python
print("looking up ticket", ticket_id)
```

`print` writes to stdout. On stdio, stdout is the channel for MCP messages. The host reads the next line, gets `looking up ticket T-1`, and cannot parse it as JSON. The server did nothing else wrong, which is why it keeps logging normally.

It only showed up third because this line runs only when a call reaches the tool function.

Fix:

```python
log(f"looking up ticket {ticket_id}")
```

Why this fix: the server already has a `log` helper that writes to stderr. Logs go to stderr. Deleting the line also fixes the symptom, but you lose a useful message. With this fix, one more line appears in the output: `server log: looking up ticket T-1`. If you wanted to keep the original message, stderr is where it belongs.

Matches **common mistake 3**: a stdio server that prints to stdout.

### C.2 The thing that is not a fault

`server log: WARNING: serving synthetic data only`, and every other `server log:` line. They are on stderr. A server may log there, and a client or a person should not read stderr output as failure. Removing those lines, or making the host fail when it sees them, would be **common mistake 4**.

### C.3 How to have found them faster

- **Symptom 1:** a hang with no error on a request and response protocol means one side is waiting. Ask "what was the last message, and did it have an `id`?" The server log answers that in one line.
- **Symptom 2:** compare `params.name` with the `name` field from `tools/list`, character by character. The host printed the value it discovered, and it had a space in it. In 2.2, tool names could not contain spaces at all.
- **Symptom 3:** `JSONDecodeError` on the client side of a stdio pipe means something that is not JSON was on stdout. Search the server for `print(` without `file=sys.stderr`.

### C.4 What the fixed run shows about the architecture

Read the fixed output as lanes once more. Discovery happens first (`id` 1). The scripted model picks a tool from what the host gave it. The host turns the `tool_use` block into a `tools/call` (`id` 2). The server alone touches `TICKETS`. The host builds the `tool_result`, and the model answers. The model never held a connection to the server.
