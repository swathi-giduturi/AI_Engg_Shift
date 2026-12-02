Not run by the content team — if a step fails, check the current official docs listed in resources.md. This covers `buggy_server.py`, `buggy_host.py` and the outputs stated for them.

# 5.1 Debug task — the help-desk host that never answers

A colleague wrote a small host and a ticket server that talk over stdio. They say it is finished. It has **3 planted faults**. Each one matches a common mistake from the lesson. You map them to the mistake numbers as the last step of the task.

Your job: find the three faults, fix them, and prove each fix. This file gives symptoms only. The answers are in `solution.md`. Do not open it until you have fixed all three, or have spent 30 minutes on one.

**Time:** about 45 minutes.

**Cost:** none. The model is a scripted function. No API key, no network, no environment variables.

**Before you start.** Use Python 3.10 or later. Only the standard library is needed. Save both files in the same folder and run every command from that folder.

Both programs are teaching mocks in the style of the lab. They are not the MCP SDK. As in the lab, the error code `-1` is the mock's own invention. All data is synthetic.

---

## The code

Save this as `buggy_server.py`.

```python
"""Ticket server on stdio. Teaching mock, not a real MCP server. Synthetic data."""
import json
import sys

VERSION_KEY = "io.modelcontextprotocol/protocolVersion"
SUPPORTED_VERSIONS = ["2026-07-28"]
SERVER_INFO = {"name": "ticket-mock-server", "version": "0.1.0"}

TICKETS = {
    "T-1": {"status": "open", "title": "Login page times out"},
    "T-2": {"status": "closed", "title": "Typo on invoice"},
}

TOOLS = [
    {
        "name": "tickets_get",
        "title": "Ticket lookup",
        "description": "Look up one support ticket by its ID and return its status and title.",
        "inputSchema": {
            "type": "object",
            "properties": {"ticket_id": {"type": "string"}},
            "required": ["ticket_id"],
        },
    }
]


def log(text):
    print("server log: " + text, file=sys.stderr)


def ok(request_id, result):
    result["_meta"] = {"io.modelcontextprotocol/serverInfo": SERVER_INFO}
    return {"jsonrpc": "2.0", "id": request_id, "result": result}


def error(request_id, code, message, data=None):
    body = {"code": code, "message": message}
    if data is not None:
        body["data"] = data
    return {"jsonrpc": "2.0", "id": request_id, "error": body}


def get_ticket(arguments):
    ticket_id = arguments.get("ticket_id")
    print("looking up ticket", ticket_id)
    ticket = TICKETS.get(ticket_id)
    if ticket is None:
        return f"No ticket with ID {ticket_id!r}."
    return f"{ticket_id} is {ticket['status']}: {ticket['title']}"


def handle(message):
    if "id" not in message:
        return None
    request_id = message["id"]
    params = message.get("params", {})
    requested = params.get("_meta", {}).get(VERSION_KEY)
    if requested not in SUPPORTED_VERSIONS:
        return error(request_id, -32022, "Unsupported protocol version",
                     {"supported": SUPPORTED_VERSIONS, "requested": requested})
    method = message.get("method")
    if method == "tools/list":
        return ok(request_id, {"tools": TOOLS})
    if method == "tools/call":
        if params.get("name") != "tickets_get":
            return error(request_id, -1, f"Mock: no tool named {params.get('name')!r}")
        text = get_ticket(params.get("arguments", {}))
        return ok(request_id, {"resultType": "complete",
                               "content": [{"type": "text", "text": text}]})
    return error(request_id, -1, f"Mock: method {method!r} is not implemented")


def main():
    log("WARNING: serving synthetic data only")
    for line in sys.stdin:
        if not line.strip():
            continue
        message = json.loads(line)
        log(f"received method={message.get('method')} id={message.get('id')}")
        reply = handle(message)
        if reply is not None:
            sys.stdout.write(json.dumps(reply) + "\n")
            sys.stdout.flush()
    log("stdin closed, exiting")


if __name__ == "__main__":
    main()
```

Save this as `buggy_host.py`.

```python
"""Help-desk host. Teaching mock. The model is scripted, so a run costs nothing."""
import json
import subprocess
import sys

VERSION = "2026-07-28"
MAX_TURNS = 5


class StdioClient:
    """One MCP client: one connection to one server, over stdio."""

    def __init__(self, server_script):
        self.proc = subprocess.Popen(
            [sys.executable, server_script],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
        )
        self._id = 0

    def request(self, method, params=None):
        params = dict(params or {})
        params["_meta"] = {
            "io.modelcontextprotocol/protocolVersion": VERSION,
            "io.modelcontextprotocol/clientInfo": {"name": "helpdesk-host", "version": "0.1.0"},
            "io.modelcontextprotocol/clientCapabilities": {},
        }
        message = {"jsonrpc": "2.0", "method": method, "params": params}
        if self._id:
            message["id"] = self._id
        self._id += 1
        self.proc.stdin.write(json.dumps(message) + "\n")
        self.proc.stdin.flush()
        reply = json.loads(self.proc.stdout.readline())
        if reply.get("id") != message.get("id"):
            raise RuntimeError("response id does not match request id")
        if "error" in reply:
            raise RuntimeError(
                f"server error {reply['error']['code']}: {reply['error']['message']}")
        return reply["result"]

    def close(self):
        self.proc.stdin.close()
        self.proc.wait(timeout=5)


def scripted_model(messages, tools):
    """Stand-in for the Claude API. First call: use the first tool. Second: answer."""
    last = messages[-1]["content"]
    if isinstance(last, str):
        return {"stop_reason": "tool_use", "content": [
            {"type": "tool_use", "id": "toolu_debug_1", "name": tools[0]["name"],
             "input": {"ticket_id": "T-1"}},
        ]}
    return {"stop_reason": "end_turn", "content": [
        {"type": "text", "text": "Answer from the tool: " + last[0]["content"]},
    ]}


def to_model_tool(tool):
    """Turn an MCP tool definition into the shape the model expects (topic 2.2)."""
    return {
        "name": tool["title"],
        "description": tool["description"],
        "input_schema": tool["inputSchema"],
    }


def run_host(question, client):
    routes = {}
    tools_for_model = []
    for tool in client.request("tools/list")["tools"]:
        model_tool = to_model_tool(tool)
        routes[model_tool["name"]] = client
        tools_for_model.append(model_tool)
    print("host: discovered", [t["name"] for t in tools_for_model])

    messages = [{"role": "user", "content": question}]
    for _ in range(MAX_TURNS):
        response = scripted_model(messages, tools_for_model)
        if response["stop_reason"] != "tool_use":
            return next((b["text"] for b in response["content"] if b["type"] == "text"), "")
        messages.append({"role": "assistant", "content": response["content"]})
        results = []
        for block in response["content"]:
            if block["type"] != "tool_use":
                continue
            result = routes[block["name"]].request(
                "tools/call", {"name": block["name"], "arguments": block["input"]})
            text = "\n".join(item["text"] for item in result["content"]
                             if item["type"] == "text")
            results.append({"type": "tool_result", "tool_use_id": block["id"],
                            "content": text})
        messages.append({"role": "user", "content": results})
    return "[stopped: turn limit reached]"


if __name__ == "__main__":
    client = StdioClient("buggy_server.py")
    try:
        print("host -> user:", run_host("Is ticket T-1 still open?", client))
    finally:
        client.close()
```

Run it:

```bash
python buggy_host.py
```

---

## The symptoms

These are written as bug reports from made-up users. They describe what was seen, not the cause. You will meet them one at a time: each one shows only after the one before it is fixed.

**Symptom 1.** "I run the host and nothing happens. I see two `server log:` lines and then it just sits there. I waited five minutes. I had to press Ctrl+C." After Ctrl+C there may be two tracebacks, one from each program. That is normal for Ctrl+C and is not a clue.

**Symptom 2.** "Now it starts, and the host prints what it discovered. Then it dies with `RuntimeError: server error -1: Mock: no tool named ...`. But the server does have a ticket tool. The host just listed it."

**Symptom 3.** "Now the call reaches the tool, and the host dies with a `json.decoder.JSONDecodeError`. The server did not crash. It logs that it received `tools/call`, and it logs `stdin closed, exiting` at the end."

---

## Your task

1. For each symptom, write one sentence that names the cause and the line or lines responsible. Do this before you change any code. Use the `server log:` lines as evidence: read what the server says it received.
2. Fix the three faults. Change as little as you can. Each fix is one to three lines. Do not rewrite the host or the server.
3. Prove each fix by running `python buggy_host.py` again.
4. One thing in the output looks like a problem and is not one. Name it, and say which common mistake you would be making if you "fixed" it.
5. Write down which numbered common mistake from `lesson.md` section 8 each fault matches.

**When all three are fixed, you should see** these lines. The `server log:` lines may appear in a slightly different position, because they arrive on a different stream.

```text
server log: WARNING: serving synthetic data only
server log: received method=tools/list id=1
host: discovered ['tickets_get']
server log: received method=tools/call id=2
host -> user: Answer from the tool: T-1 is open: Login page times out
server log: stdin closed, exiting
```

Then compare your work with `solution.md`.
