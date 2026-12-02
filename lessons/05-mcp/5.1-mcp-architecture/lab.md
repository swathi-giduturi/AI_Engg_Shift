Not run by the content team — if a step fails, check the current official docs listed in resources.md.

# 5.1 Guided lab — one tool call, traced lane by lane

**What you build:** a tiny mock of the three MCP participants in plain Python: a server, a client and a host. You send one tool call through them, read every message, move the same messages onto a stdio pipe, break things on purpose, and finish by drawing the sequence diagram from your own trace.

**Time:** about 75 to 90 minutes.

**Code quality:** learning prototype, not production.

**Cost:** none. Nothing in this lab calls a model or any paid service. The "model" is a scripted function. Step 11 is optional and installs a free package.

**Read this before you start — what the mock is and is not.**

- The code here is a **teaching mock**. It is not the MCP SDK and it is not a real MCP server. It only handles `tools/list` and `tools/call`. A real server must also implement `server/discover` (lesson section 6).
- The message shapes follow the reference messages in `resources.md`. The `tools/list` result holds the definitions under `result.tools`, and an error response nests `code`, `message` and `data` under `error`. Both are documented shapes. One detail is the mock's own invention:
  - an unknown tool name gets an error with code `-1`. That code is made up for this lab. How a real server reports a failed tool call is taught in 5.3.
- So this lab checks your understanding of the flow and the fields. It does not prove how a real server behaves. You meet real servers in 5.2 and 5.3.

---

## Step 0 — Setup

**Do this**

1. Check your Python version.

   ```bash
   python3 --version
   ```

2. Make a working folder inside this topic folder and a virtual environment (topic 1.1).

   ```bash
   mkdir work && cd work
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install nothing. Steps 1 to 8 use only the Python standard library.

4. Set no environment variables. This lab needs no API key. Nothing here reads `ANTHROPIC_API_KEY`.

**You should see:** Python 3.10 or later.

**Why:** the optional `mcp` package in step 11 requires Python 3.10 or later, and so did the `anthropic` package in 2.2. Run every command in this lab from inside `work/`, because step 7 starts a second script by its file name.

---

## Step 1 — Tell the three kinds of message apart

**Do this.** Create `kinds.py`.

```python
"""Classify a JSON-RPC 2.0 message."""


def kind(message):
    if "method" in message:
        return "request" if "id" in message else "notification"
    if "id" in message and ("result" in message or "error" in message):
        return "response"
    raise ValueError("not a JSON-RPC request, response or notification")


if __name__ == "__main__":
    samples = [
        {"jsonrpc": "2.0", "id": 3, "method": "tools/call",
         "params": {"name": "weather_current", "arguments": {"location": "San Francisco"}}},
        {"jsonrpc": "2.0", "id": 3,
         "result": {"resultType": "complete", "content": [{"type": "text", "text": "68 F"}]}},
        {"jsonrpc": "2.0", "method": "notifications/progress"},
    ]
    for sample in samples:
        print(kind(sample), "<-", list(sample.keys()))
```

Run it:

```bash
python kinds.py
```

**You should see:** three lines that start with `request`, `response`, `notification`, in that order.

**Why:** the only test you need is "is there an `id`, and is there a `method`". A request has both. A notification has a `method` and no `id`, so nobody answers it. A response has the request's `id` plus `result` or `error` (lesson section 3.4).

---

## Step 2 — A mock server, and discovery by hand

**Do this.** Create `mock_server.py`. It has no input or output of its own. It is one function that takes a message and returns the reply.

```python
"""A teaching mock of an MCP server's message handling. NOT a real MCP server."""

VERSION_KEY = "io.modelcontextprotocol/protocolVersion"
SUPPORTED_VERSIONS = ["2026-07-28"]
SERVER_INFO = {"name": "lab-mock-server", "version": "0.1.0"}

# The "backing API". Synthetic data.
WEATHER = {
    "San Francisco": {"temp_f": 68, "sky": "partly cloudy"},
    "Seattle": {"temp_f": 55, "sky": "rain"},
}

TOOLS = [
    {
        "name": "weather_current",
        "title": "Current weather",
        "description": "Get the current weather for one city from synthetic lab data.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "location": {"type": "string"},
                "units": {"type": "string", "enum": ["imperial", "metric"]},
            },
            "required": ["location"],
        },
    }
]


def _ok(request_id, result):
    result["_meta"] = {"io.modelcontextprotocol/serverInfo": SERVER_INFO}
    return {"jsonrpc": "2.0", "id": request_id, "result": result}


def _error(request_id, code, message, data=None):
    error = {"code": code, "message": message}
    if data is not None:
        error["data"] = data
    return {"jsonrpc": "2.0", "id": request_id, "error": error}


def _call_tool(request_id, params):
    name = params.get("name")
    if name != "weather_current":
        return _error(request_id, -1, f"Mock: no tool named {name!r}")
    arguments = params.get("arguments", {})
    location = arguments.get("location")
    record = WEATHER.get(location)  # the server asks the backing API
    if record is None:
        text = f"No weather data for {location!r}."
    elif arguments.get("units") == "metric":
        celsius = round((record["temp_f"] - 32) * 5 / 9)
        text = f"Current weather in {location}: {celsius} C, {record['sky']}"
    else:
        text = f"Current weather in {location}: {record['temp_f']} F, {record['sky']}"
    return _ok(request_id, {"resultType": "complete",
                            "content": [{"type": "text", "text": text}]})


def handle(message):
    """Take one JSON-RPC message (a dictionary). Return the response, or None."""
    if "id" not in message:
        return None  # a notification: no response
    request_id = message["id"]
    params = message.get("params", {})
    requested = params.get("_meta", {}).get(VERSION_KEY)
    if requested not in SUPPORTED_VERSIONS:
        return _error(request_id, -32022, "Unsupported protocol version",
                      {"supported": SUPPORTED_VERSIONS, "requested": requested})
    method = message.get("method")
    if method == "tools/list":
        return _ok(request_id, {"tools": TOOLS})
    if method == "tools/call":
        return _call_tool(request_id, params)
    return _error(request_id, -1, f"Mock: method {method!r} is not implemented")
```

Now send it one message by hand. Create `step2.py`.

```python
import json

from mock_server import handle

request = {
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/list",
    "params": {"_meta": {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": {},
    }},
}
print(json.dumps(handle(request), indent=2))
```

```bash
python step2.py
```

**You should see:** a response with `"id": 1` and a `result`. Inside it, one tool definition with `name`, `title`, `description` and `inputSchema`, and a `_meta` that names the server.

**Why:** this is discovery. The client did not know the tool existed until it asked. Compare the definition with your 2.2 tool definitions: the idea is the same, but MCP spells the schema field `inputSchema`, and 2.2 spelled it `input_schema`. `title` is for people. `name` is what a later `tools/call` must use.

**Try one more thing.** Delete the `"id": 1,` line from `request` and run again. You should see `null`. A message with no `id` is a notification, and the server sends nothing back. Put the line back.

---

## Step 3 — A mock client, and one tool call

**Do this.** Create `mcp_client.py`.

```python
"""A teaching mock of an MCP client. One client keeps one connection to one server."""
import itertools
import json

VERSION_KEY = "io.modelcontextprotocol/protocolVersion"


class RpcError(Exception):
    """The server answered with `error` where `result` was expected."""

    def __init__(self, error):
        super().__init__(f"JSON-RPC error {error.get('code')}: {error.get('message')}")
        self.code = error.get("code")
        self.data = error.get("data")


class MockClient:
    def __init__(self, send, protocol_version="2026-07-28"):
        self.send = send  # the transport: takes one message, returns the reply
        self.protocol_version = protocol_version
        self._ids = itertools.count(1)

    def request(self, method, params=None):
        params = dict(params or {})
        params["_meta"] = {
            VERSION_KEY: self.protocol_version,
            "io.modelcontextprotocol/clientInfo": {"name": "lab-client", "version": "0.1.0"},
            "io.modelcontextprotocol/clientCapabilities": {},
        }
        message = {"jsonrpc": "2.0", "id": next(self._ids),
                   "method": method, "params": params}
        print("  client -> server:", json.dumps(message))
        reply = self.send(message)
        print("  server -> client:", json.dumps(reply))
        if reply.get("id") != message["id"]:
            raise RuntimeError("response id does not match request id")
        if "error" in reply:
            raise RpcError(reply["error"])
        return reply["result"]

    def list_tools(self):
        return self.request("tools/list")["tools"]

    def call_tool(self, name, arguments):
        return self.request("tools/call", {"name": name, "arguments": arguments})
```

Create `step3.py`.

```python
from mcp_client import MockClient
from mock_server import handle

client = MockClient(handle)  # for now the "transport" is a plain function call

tools = client.list_tools()
print("tool names:", [tool["name"] for tool in tools])

result = client.call_tool("weather_current",
                          {"location": "San Francisco", "units": "imperial"})
print("resultType:", result["resultType"])
print("text:", result["content"][0]["text"])
```

```bash
python step3.py
```

**You should see:**

- two `client -> server` lines and two `server -> client` lines;
- the first pair has `"id": 1` and `"method": "tools/list"`, the second pair has `"id": 2` and `"method": "tools/call"`;
- every request carries `_meta` with the protocol version, the client info and the client capabilities;
- `tool names: ['weather_current']`, `resultType: complete`, and `text: Current weather in San Francisco: 68 F, partly cloudy`.

**Why:**

- The client matches each response to its request by `id`. That is the job `tool_use_id` did in 2.2.
- `_meta` rides on every request, the `tools/list` as well as the `tools/call`. That is what "stateless" means in the current revision: the server did not have to remember anything from request 1 to answer request 2. There was no handshake.
- `params.name` and `params.arguments` in the request, and `resultType` and `content` in the result, are the fields from the reference messages in the lesson, section 5.

---

## Step 4 — Break it: send the title where the name belongs

**Do this.** In `step3.py`, change `"weather_current"` to `"Current weather"`. Run it.

**You should see:** the `tools/list` pair as before. Then the `tools/call` pair, where the server's reply has `error` and no `result`. Then a traceback that ends with `mcp_client.RpcError: JSON-RPC error -1: Mock: no tool named 'Current weather'`.

**Why:** `title` is a display name for people. `tools/call` must carry the exact `name` from `tools/list`. This is common mistake 5 in the lesson. Note what a response can hold: `result` or `error`, never a tool result hidden inside an error. The code `-1` is the mock's own. Do not memorise it.

**Put it back:** restore `"weather_current"` and check the script works again.

---

## Step 5 — Break it: ask for a version the server does not support

**Do this.** Create `step5.py`. The version `2099-01-01` is made up for this step.

```python
from mcp_client import MockClient, RpcError
from mock_server import handle

client = MockClient(handle, protocol_version="2099-01-01")
try:
    client.list_tools()
except RpcError as exc:
    print("code:", exc.code)
    print("data:", exc.data)
    retry = MockClient(handle, protocol_version=exc.data["supported"][0])
    print("after retry:", [tool["name"] for tool in retry.list_tools()])
```

```bash
python step5.py
```

**You should see:** `code: -32022`, then `data: {'supported': ['2026-07-28'], 'requested': '2099-01-01'}`, then a second request pair that works, then `after retry: ['weather_current']`.

**Why:** in the current revision the client states its version on every request. A server that does not support it replies with `UnsupportedProtocolVersionError`, code `-32022`. `data.supported` tells the client what to try, and `data.requested` repeats what it asked for. The client retries with a supported version. Giving up here is common mistake 9.

---

## Step 6 — Add the host: the 2.2 loop, with the tool on a server

**Do this.** Create `host.py`. The model is a scripted function, so this costs nothing. The blocks are plain dictionaries here. In 2.2 the SDK gave you objects (`block.type`). The fields are the same.

```python
"""A teaching mock of an MCP host: the 2.2 loop, with tools that live on a server."""
from mcp_client import MockClient
from mock_server import handle

MAX_TURNS = 5


def fake_model(messages, tools):
    """Scripted stand-in for the Claude API. Costs nothing.

    First call: asks for the first tool. Second call: answers from the tool_result.
    """
    last = messages[-1]["content"]
    if isinstance(last, str):
        return {"stop_reason": "tool_use", "content": [
            {"type": "tool_use", "id": "toolu_lab_1", "name": tools[0]["name"],
             "input": {"location": "San Francisco", "units": "imperial"}},
        ]}
    return {"stop_reason": "end_turn", "content": [
        {"type": "text", "text": "The server says: " + last[0]["content"]},
    ]}


def run_host(question, send=handle):
    clients = {"weather": MockClient(send)}  # one client per server

    # Discovery, before the model is asked anything.
    routes = {}           # tool name -> the client whose server owns that tool
    tools_for_model = []  # the `tools` list from 2.2
    for server_name, client in clients.items():
        print(f"host -> client[{server_name}]: what tools does your server have?")
        for tool in client.list_tools():
            routes[tool["name"]] = client
            tools_for_model.append({
                "name": tool["name"],
                "description": tool["description"],
                "input_schema": tool["inputSchema"],
            })
        print(f"client[{server_name}] -> host: tool definitions")

    print("user -> host:", question)
    messages = [{"role": "user", "content": question}]
    for turn in range(1, MAX_TURNS + 1):
        response = fake_model(messages, tools_for_model)
        print(f"host: model call {turn} returned stop_reason={response['stop_reason']}")
        if response["stop_reason"] != "tool_use":
            return next((b["text"] for b in response["content"] if b["type"] == "text"), "")
        messages.append({"role": "assistant", "content": response["content"]})
        results = []
        for block in response["content"]:
            if block["type"] != "tool_use":
                continue
            print(f"host -> client: call {block['name']} with {block['input']}")
            result = routes[block["name"]].call_tool(block["name"], block["input"])
            text = "\n".join(item["text"] for item in result["content"]
                             if item["type"] == "text")
            print("client -> host: content")
            results.append({"type": "tool_result", "tool_use_id": block["id"],
                            "content": text})
        messages.append({"role": "user", "content": results})
    return "[stopped: turn limit reached]"


if __name__ == "__main__":
    answer = run_host("What is the weather in San Francisco?")
    print("host -> user:", answer)
```

```bash
python host.py
```

**You should see**, in this order:

1. `host -> client[weather]: what tools does your server have?`
2. the `tools/list` request and response (`id` 1)
3. `client[weather] -> host: tool definitions`
4. `user -> host: What is the weather in San Francisco?`
5. `host: model call 1 returned stop_reason=tool_use`
6. `host -> client: call weather_current with {...}`
7. the `tools/call` request and response (`id` 2)
8. `client -> host: content`
9. `host: model call 2 returned stop_reason=end_turn`
10. `host -> user: The server says: Current weather in San Francisco: 68 F, partly cloudy`

**Why:** read the trace as lanes.

- The model is called from inside the host, twice. It never appears on a line with the server. The model produced a `tool_use` block. The host turned its `name` and `input` into `params.name` and `params.arguments`. The host turned `content` back into a `tool_result` block. This mapping is the content team's framing of how 2.2 and MCP fit together.
- `routes` is how the host knows which client to hand a call to. With one server it looks trivial. With three servers there would be three clients in `clients`, and `routes` would send each call to the right one.
- Compared with your 2.2 loop, one line changed in spirit: the 2.2 loop ran a local Python function, and this loop asks a client to send a message.
- The mock host treats every stop reason other than `tool_use` as the end. Your 2.2 loop handled the other stop reasons properly. That part is left out here to keep the trace short.

Keep this output. You draw from it in step 10.

---

## Step 7 — Same messages, different envelope: stdio

**Do this.** Create `server_stdio.py`. It wraps the same `handle` function in the stdio rules: read one line, write one line.

```python
"""Run the mock server on stdio: one JSON message per line."""
import json
import sys

from mock_server import handle

for line in sys.stdin:
    if not line.strip():
        continue
    message = json.loads(line)
    print("server log: received", message.get("method"), file=sys.stderr)
    reply = handle(message)
    if reply is not None:
        sys.stdout.write(json.dumps(reply) + "\n")
        sys.stdout.flush()
print("server log: stdin closed, exiting", file=sys.stderr)
```

Create `stdio_transport.py`.

```python
"""stdio transport for the lab: launch the server as a subprocess."""
import json
import subprocess
import sys


class StdioTransport:
    def __init__(self, server_script):
        self.proc = subprocess.Popen(
            [sys.executable, server_script],
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True,
        )

    def send(self, message):
        self.proc.stdin.write(json.dumps(message) + "\n")  # one message, one line
        self.proc.stdin.flush()
        line = self.proc.stdout.readline()
        if not line:
            raise RuntimeError("the server closed its stdout")
        return json.loads(line)

    def close(self):
        self.proc.stdin.close()      # closing stdin tells the server to stop
        self.proc.wait(timeout=5)
```

What the new parts do: `subprocess.Popen` starts another program from this one. `stdin=subprocess.PIPE` and `stdout=subprocess.PIPE` give this program the two ends it writes to and reads from. The server's stderr is not captured, so it goes straight to your terminal.

Create `step7.py`.

```python
from host import run_host
from stdio_transport import StdioTransport

transport = StdioTransport("server_stdio.py")
try:
    print("host -> user:", run_host("What is the weather in San Francisco?",
                                    send=transport.send))
finally:
    transport.close()
```

```bash
python step7.py
```

**You should see:** the same trace as step 6, with the same two request and response pairs and the same final answer. Mixed in are three new lines that start with `server log:` (two `received`, one `stdin closed, exiting`). Their exact position among the other lines can vary, because they arrive on a different stream.

**Why:**

- Nothing in `host.py`, `mcp_client.py` or `mock_server.py` changed. The data layer is the letter. Only the envelope changed. That is the two-layer idea from lesson section 3.3.
- `json.dumps(message)` with no `indent` gives one line. On stdio, messages are separated by newlines and must not contain newlines inside them.
- The server logs to stderr. Those lines are not errors. A client should not treat stderr output as failure (common mistake 4).
- `close()` closes the server's stdin, and the server's `for line in sys.stdin` loop ends. A stdio server should exit when stdin closes.

---

## Step 8 — Break stdio in two ways

**8a. Print to stdout.** In `server_stdio.py`, add this line directly above `reply = handle(message)`:

```python
    print("DEBUG handling", message.get("method"))
```

Run `python step7.py`.

**You should see:** a traceback that ends with `json.decoder.JSONDecodeError`. The message is likely `Expecting value: line 1 column 1 (char 0)`.

**Why:** the client read the next line from the server's stdout and expected a JSON message. It got `DEBUG handling tools/list`. The server must not write anything to stdout that is not a valid MCP message. This is common mistake 3.

**Fix it the right way:** change the line to `print("DEBUG handling", message.get("method"), file=sys.stderr)`. Run again. The run works, and the debug text shows up beside the other `server log:` lines.

**8b. Pretty-print the reply.** In `server_stdio.py`, change `json.dumps(reply)` to `json.dumps(reply, indent=2)`. Run `python step7.py`.

**You should see:** a `json.decoder.JSONDecodeError` again.

**Why:** the reply now spans many lines. The client reads one line, gets only `{`, and cannot parse it. The pretty layout in the lesson is for reading. On the wire it is a single line.

**Put it back:** remove `indent=2` and check `python step7.py` works.

---

## Step 9 — The HTTP envelope, on paper

There is no HTTP server in this lab. Running a real one is topic 5.6. Here you only build the text of the request and compare it with the reference.

**Do this.** Create `http_view.py`.

```python
"""Show a JSON-RPC request as the HTTP request a Streamable HTTP client would send.

Prints text only. No network.
"""
import json

VERSION_KEY = "io.modelcontextprotocol/protocolVersion"


def as_http(message, host="example.com", path="/mcp"):
    params = message["params"]
    lines = [
        f"POST {path} HTTP/1.1",
        f"Host: {host}",
        "Content-Type: application/json",
        "Accept: application/json, text/event-stream",
        f"MCP-Protocol-Version: {params['_meta'][VERSION_KEY]}",
        f"Mcp-Method: {message['method']}",
    ]
    if message["method"] == "tools/call":
        lines.append(f"Mcp-Name: {params['name']}")
    return "\n".join(lines) + "\n\n" + json.dumps(message, indent=2)


if __name__ == "__main__":
    message = {
        "jsonrpc": "2.0",
        "id": 1,
        "method": "tools/call",
        "params": {
            "name": "get_weather",
            "arguments": {"location": "Seattle, WA"},
            "_meta": {
                VERSION_KEY: "2026-07-28",
                "io.modelcontextprotocol/clientInfo": {"name": "ExampleClient",
                                                       "version": "1.0.0"},
                "io.modelcontextprotocol/clientCapabilities": {},
            },
        },
    }
    print(as_http(message))
    print()
    print("--- the same message on stdio (one line, no headers) ---")
    print(json.dumps(message))
```

```bash
python http_view.py
```

**You should see:** seven lines (the request line and six headers) that match Part 3 of the lesson's example line for line, a blank line, the JSON body, and then the same message as a single line.

**Why:**

- On Streamable HTTP every message is a POST to the one MCP endpoint.
- `Accept` lists both types, because the server may answer with one JSON object or with an SSE stream. The client must list both.
- Three headers repeat facts from the body: the version, the method and the tool name. `as_http` builds them from the body, so they cannot disagree. A hand-written request can disagree, and then the server answers HTTP 400 with JSON-RPC error `-32020`, `HeaderMismatch`.

**Predict, then check against the lesson (no code):** for each change below, write down what a server would do.

1. You change `Mcp-Name` to `weather`.
2. You change the `Accept` line to `Accept: application/json`.
3. You POST a notification.

Answers: (1) HTTP 400 with error `-32020`, because the header and the body disagree. (2) The request breaks a MUST rule: the client must list both types. The lesson does not say which status code comes back, so do not guess one. (3) If the server accepts it, it returns `202 Accepted` with no body and no JSON-RPC response, because a notification expects none. If it does not accept it, it returns an HTTP error such as 400. Note that the core 2026-07-28 protocol defines no client-sent notifications on Streamable HTTP, and header rules for notification POSTs are not defined. So this answer shows the transport rule, not a message you will see often.

The simplification in `as_http`: it adds `Mcp-Name` only for `tools/call`. The header is also sent for `resources/read` and `prompts/get`. Those are topic 5.4.

---

## Step 10 — Draw the diagram from your own trace

**Do this.** Close the lesson. Open your step 6 output. Create `my_tool_call.md` and write a Mermaid sequence diagram of that run. Any diagram tool or paper also works.

Rules:

- Five lanes: User, Host (with the model call inside it), MCP client, MCP server, Backing API.
- One arrow per line of your trace, plus the server's lookup in `WEATHER` as the Backing API arrows.
- On the `tools/call` arrow, write the `id`, the method and the three `params` fields. On the reply arrow, write the `id` and the two `result` fields.
- Mark with notes where the `tool_use` block appears and where the `tool_result` block is built.

**Check your diagram against this list:**

- [ ] Discovery (`tools/list`) happens before the user's question reaches the model.
- [ ] No arrow starts or ends at a "model" or "Claude" lane that touches the client or the server. The model call is a note inside the Host lane.
- [ ] Host and client are separate lanes.
- [ ] The request and its response carry the same `id`.
- [ ] The Backing API is touched by the server only.
- [ ] The last arrow goes from the host to the user.

Then open lesson section 4.2 and compare. Differences in wording are fine. A missing lane or a wrong arrow is not.

**Why:** this diagram is the outcome of the topic. If you can draw it from a trace, you can explain it in an interview.

---

## Step 11 (optional, free) — See which SDK version you would get

The lesson says the brief could not confirm which protocol revision the Python SDK implements. You can record what you find. Nothing later in this topic depends on this step.

**Do this**

```bash
pip install "mcp[cli]"
pip show mcp
```

**You should see:** a `Version:` line. The brief recorded 2.3.0, released on October 2, 2026. Yours may be newer.

**Then:** open the Python SDK repository listed in `resources.md` and look for a statement of which protocol revisions that version supports. The content team did not find one in the README, so you may not find one either. Write down what you find, with the date, in your notes. The content team does not know a command that prints the revision, so none is given here.

**Why:** SDKs adopt new revisions on their own schedules. If your SDK or your copy of Claude Code speaks a legacy revision, a debug log will show `initialize` and `notifications/initialized` before the first `tools/list`. That is an older revision at work. It is not a bug (common mistake 10).

---

## What you should now be able to do

- Classify any JSON-RPC message as a request, a response or a notification.
- Name the fields of a `tools/call` request and its response, and say what each is for.
- Point at the line in a host where a `tool_use` block becomes a `tools/call`, and where `content` becomes a `tool_result`.
- Explain why a `print` in a stdio server breaks the client.
- Draw the five-lane diagram without the lesson open.

Keep the `work/` folder. The exercise and the debug task reuse the virtual environment.
