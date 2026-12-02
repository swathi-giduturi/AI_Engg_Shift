# Resource brief: 5.1 MCP architecture

Outcome: explain the message flow of one tool call from agent to server and back, with a sequence diagram. Prerequisite: 2.2. JD: R2, P1. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed version. All pages used were read in full unless marked. IMPORTANT for the lesson writer: the official docs now describe protocol revision `2026-07-28`, which is STATELESS (no `initialize` handshake, no sessions). Earlier revisions (`2025-11-25` and before) use an `initialize` handshake. Servers and clients in the wild may speak either era. Teach the current flow and show the legacy handshake as "what older servers do".

## 1. Key facts

1. MCP follows a client-server architecture. An MCP host (an AI application such as Claude Code or Claude Desktop) connects to one or more MCP servers by creating one MCP client for each server. Each client keeps a dedicated connection to its server. https://modelcontextprotocol.io/docs/learn/architecture
2. The three participants: MCP Host = the AI application that coordinates and manages one or many clients. MCP Client = a component that keeps a connection to one server and gets context from it for the host. MCP Server = a program that provides context to clients. https://modelcontextprotocol.io/docs/learn/architecture
3. "MCP server" means the program that serves context, wherever it runs. A local server using stdio typically serves one client. A remote server using Streamable HTTP typically serves many clients. https://modelcontextprotocol.io/docs/learn/architecture
4. MCP has two layers. Data layer = a JSON-RPC 2.0 based protocol (discovery, tools, resources, prompts, notifications). Transport layer = the channel and message framing, plus connection setup and authorization. The data layer is the inner layer, the transport the outer. https://modelcontextprotocol.io/docs/learn/architecture
5. MCP's data layer uses JSON-RPC 2.0 (architecture page). The JSON-RPC 2.0 specification says a request object has `jsonrpc` ("2.0"), `method`, optional `params` and optional `id`; a request without `id` is a notification and the server must not reply. A response has `jsonrpc`, an `id` matching the request, and either `result` (success) or `error` (failure), never both: "Either the result member or error member MUST be included, but both members MUST NOT be included." https://www.jsonrpc.org/specification . The architecture page shows requests with `jsonrpc`, `id`, `method`, `params`, and notifications without `id`, only in examples. An MCP `error` response with `code`, `message` and `data` is shown on https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md
6. Server building blocks (primitives): Tools = executable functions the AI app can invoke (file operations, API calls, database queries). Resources = data sources that give context (file contents, database records). Prompts = reusable templates that structure interactions with the model. https://modelcontextprotocol.io/docs/learn/architecture
7. Who controls each block: Tools = Model (the LLM decides when to call). Resources = Application (the app decides how to fetch and use them). Prompts = User (explicit invocation, for example a slash command). https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md
8. Methods per block: `tools/list` and `tools/call`. `resources/list`, `resources/templates/list`, `resources/read`. `prompts/list` and `prompts/get`. The method lists come from https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md . The sentence "This design allows listings to be dynamic" is on https://modelcontextprotocol.io/docs/learn/architecture (so a client discovers at run time).
9. A tool definition from `tools/list` has `name` (unique within the server, used for `tools/call`), `title` (display name), `description`, `inputSchema` (JSON Schema for the arguments) and optionally `outputSchema`. https://modelcontextprotocol.io/docs/learn/architecture and https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md
10. Resources have a unique URI (for example `file:///path/to/document.md`) and can declare a MIME type. Direct resources have fixed URIs. Resource templates use parameterised URIs such as `weather://forecast/{city}/{date}`. https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md
11. Prompt arguments have no types: every value is sent as a string, and arguments are optional unless `required` is `true`. `prompts/get` returns an array of prompt messages. https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md
12. Current revision (2026-07-28) is stateless: every request carries the protocol version and the client capabilities in `_meta` (keys `io.modelcontextprotocol/protocolVersion`, `io.modelcontextprotocol/clientCapabilities`; clients should also send `io.modelcontextprotocol/clientInfo`). There is no negotiation handshake. https://modelcontextprotocol.io/docs/learn/architecture and https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md
13. `server/discover` is mandatory for servers to implement and optional for clients to call. It returns `supportedVersions`, `capabilities`, `_meta` with `io.modelcontextprotocol/serverInfo`, and caching fields `ttlMs` and `cacheScope`. https://modelcontextprotocol.io/docs/learn/architecture
14. If a server does not support the requested version it replies with `UnsupportedProtocolVersionError` (JSON-RPC code `-32022`, message "Unsupported protocol version", `data.supported` lists versions, `data.requested` the asked version). The client retries with a supported version. https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md
15. Server capabilities seen in the docs: `"tools": {"listChanged": true}` (server can send tool-list change notifications) and `"resources": {}` (server handles `resources/list` and `resources/read`). Client capability example: `"elicitation": {}`. https://modelcontextprotocol.io/docs/learn/architecture
16. One tool call, current revision: client sends `tools/call` with `params.name`, `params.arguments` and `_meta`. Server returns `result` with `resultType: "complete"` and a `content` array. https://modelcontextprotocol.io/docs/learn/architecture . Each `content` item has a `type`; the architecture page lists `text`, `image`, `audio`, `resource_link` and `resource` (the server-concepts page does not list them). https://modelcontextprotocol.io/docs/learn/architecture . Optional `structuredContent` holds JSON that conforms to the tool's `outputSchema`; the result also carries the serialized JSON as text for backwards compatibility. https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md
17. The host's job around a tool call: discover tools from all connected clients with `tools/list`, give them to the model, and when the model decides to call one, route the call to the right client's server with `tools/call` and put the result back into the conversation. The docs label their snippets "Pseudo-code". https://modelcontextprotocol.io/docs/learn/architecture
18. Two standard transports. stdio = the client launches the server as a subprocess and talks over stdin/stdout. Streamable HTTP = each message is an HTTP POST to one MCP endpoint, and the reply is one JSON object or an SSE stream. Protocol meaning is identical on both. https://modelcontextprotocol.io/specification/2026-07-28/basic/transports
19. stdio rules: newline-delimited messages that MUST NOT contain embedded newlines. The server MUST NOT write anything to `stdout` that is not a valid MCP message. The server MAY write logs to `stderr`, and the client SHOULD NOT treat `stderr` as errors. https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio.md
20. stdio shutdown: the client closes the server's input stream, waits, then force-terminates if needed (SIGTERM then SIGKILL on POSIX). Servers should exit when stdin closes. If the server dies, the client should restart it, and in-flight requests are lost and can be retried. https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio.md
21. Streamable HTTP rules: one MCP endpoint (for example `https://example.com/mcp`) accepting POST. The client MUST send `Accept` listing both `application/json` and `text/event-stream`. The server answers with `Content-Type: application/json` or `text/event-stream`. For a notification POST: if the server accepts it, it MUST return `202 Accepted` with no body; if it cannot accept it, it MUST return an HTTP error status (for example `400 Bad Request`). The page also notes that revision 2026-07-28 of the core protocol defines no client-to-server notifications over Streamable HTTP (`notifications/cancelled` is used only on stdio; on HTTP, closing the SSE response stream is the cancellation signal) and that header requirements for notification POSTs are not defined. So the `202` line in the official diagram shows transport mechanics, not a common message. https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md
22. Streamable HTTP headers: `MCP-Protocol-Version` (must match `_meta` version), `Mcp-Method` (all requests), `Mcp-Name` (for `tools/call`, `resources/read`, `prompts/get`). A mismatch gives HTTP 400 and JSON-RPC error `-32020` `HeaderMismatch`. https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md
23. Streamable HTTP security: servers MUST validate the `Origin` header (invalid gives 403 Forbidden) to prevent DNS rebinding. Local servers SHOULD bind to 127.0.0.1, not 0.0.0.0. Servers SHOULD implement authentication. https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md
24. Revision 2026-07-28 removed the GET stream endpoint and protocol-level sessions from Streamable HTTP. Earlier revisions used the `Mcp-Session-Id` header. The old HTTP+SSE transport (2024-11-05) is deprecated. https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md
25. Legacy flow (2025-11-25 and earlier): the client sends `initialize` (with `protocolVersion`, `capabilities`, `clientInfo`), the server replies with its `protocolVersion`, `capabilities`, `serverInfo`, then the client sends the `notifications/initialized` notification. Phases: Initialization, Operation, Shutdown. https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle
26. Change notifications (current revision) are opt-in: the client sends `subscriptions/listen` with a `notifications` filter (for example `"toolsListChanged": true`). The server acknowledges with `notifications/subscriptions/acknowledged`, then sends `notifications/tools/list_changed` on that stream. Delivery is best effort. https://modelcontextprotocol.io/docs/learn/architecture
27. Client-exposed primitive: Elicitation (`elicitation/create`) lets a server ask the user for more input or confirmation. Roots and sampling (client features) and protocol logging (a server feature) are deprecated as of `2026-07-28`. Alternatives, per feature: Roots = pass directories or files through tool parameters, resource URIs, or server configuration. Sampling = integrate directly with LLM provider APIs; the protocol does not define a replacement for requesting completions through the client. Logging = log to `stderr` for stdio servers, or use OpenTelemetry. https://modelcontextprotocol.io/docs/learn/architecture
28. Human oversight: tools are model-controlled, but the docs list approval dialogs, permission settings, tool visibility controls and activity logs as ways to keep users in control. MCP does not dictate how the AI app uses the LLM. https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md and https://modelcontextprotocol.io/docs/learn/architecture

## 2. Setup facts

- This topic needs no code to run. The outcome is a written explanation and a sequence diagram (Mermaid is used by the official docs; any diagram tool works). No account and no API cost.
- Optional hands-on: install the Python SDK with `pip install "mcp[cli]"` or `uv add "mcp[cli]"`. Package name `mcp`. The `cli` extra adds the `mcp` command. https://github.com/modelcontextprotocol/python-sdk
- Python SDK requires Python 3.10 or later. https://pypi.org/project/mcp/
- No environment variables are required for MCP itself. A model call (only if the learner also reuses the 2.2 loop) needs `ANTHROPIC_API_KEY`, as in topic 2.2.
- Official SDKs exist for TypeScript, Python, C#, Go, Rust, Ruby (Tier 1), Java (Tier 2), Swift, PHP, Kotlin (Tier 3). The docs say SDKs adopt new protocol revisions on their own schedules, so check each SDK for the revisions it supports. https://modelcontextprotocol.io/docs/2026-07-28/sdk.md

## 3. Reference code

### A. Tool call request and response (current revision)

Source: https://modelcontextprotocol.io/docs/learn/architecture (the `tools/call` example)

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "weather_current",
    "arguments": {
      "location": "San Francisco",
      "units": "imperial"
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientInfo": {
        "name": "example-client",
        "version": "1.0.0"
      },
      "io.modelcontextprotocol/clientCapabilities": {
        "elicitation": {}
      }
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "result": {
    "resultType": "complete",
    "content": [
      {
        "type": "text",
        "text": "Current weather in San Francisco: 68°F, partly cloudy with light winds from the west at 8 mph. Humidity: 65%"
      }
    ],
    "_meta": {
      "io.modelcontextprotocol/serverInfo": {
        "name": "example-server",
        "version": "1.0.0"
      }
    }
  }
}
```

### B. The same call as an HTTP request on Streamable HTTP

Source: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md

```http
POST /mcp HTTP/1.1
Host: example.com
Content-Type: application/json
Accept: application/json, text/event-stream
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: get_weather

{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "get_weather",
    "arguments": {
      "location": "Seattle, WA"
    },
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientInfo": {
        "name": "ExampleClient",
        "version": "1.0.0"
      },
      "io.modelcontextprotocol/clientCapabilities": {}
    }
  }
}
```

### C. Official sequence diagram of requests on Streamable HTTP (Mermaid)

Source: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md

```mermaid
sequenceDiagram
    participant Client
    participant Server

    note over Client,Server: Simple response
    Client->>Server: POST tools/call (JSON-RPC request)
    Server-->>Client: 200 OK, application/json<br/>JSON-RPC response

    note over Client,Server: Streaming response
    Client->>Server: POST tools/call (JSON-RPC request)
    note over Server: Opens SSE stream<br/>scoped to this request
    Server-->>Client: SSE: notifications/progress
    Server-->>Client: SSE: notifications/progress
    Server-->>Client: SSE: JSON-RPC response
    note over Client,Server: Stream closes

    note over Client,Server: Notification
    Client->>Server: POST (JSON-RPC notification)
    Server-->>Client: 202 Accepted
```

Our diagram adds the user, host/model and backing API; see section 7. Note: the page says the core 2026-07-28 protocol defines no client-sent notifications over Streamable HTTP, so the "Notification" part shows the transport rule (202 only if the server accepts it), not a common message.

### D. `tools/list` request and response (current revision)

Source: https://modelcontextprotocol.io/docs/learn/architecture (the "Tools List Request" and "Tools List Response" examples). The page says the `tools` array holds the tool objects and that `ttlMs` and `cacheScope` are caching fields.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/list",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientInfo": {
        "name": "example-client",
        "version": "1.0.0"
      },
      "io.modelcontextprotocol/clientCapabilities": {
        "elicitation": {}
      }
    }
  }
}
```

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": {
    "resultType": "complete",
    "tools": [
      {
        "name": "calculator_arithmetic",
        "title": "Calculator",
        "description": "Perform mathematical calculations including basic arithmetic, trigonometric functions, and algebraic operations",
        "inputSchema": {
          "type": "object",
          "properties": {
            "expression": {
              "type": "string",
              "description": "Mathematical expression to evaluate (e.g., '2 + 3 * 4', 'sin(30)', 'sqrt(16)')"
            }
          },
          "required": ["expression"]
        }
      },
      {
        "name": "weather_current",
        "title": "Weather Information",
        "description": "Get current weather information for any location worldwide",
        "inputSchema": {
          "type": "object",
          "properties": {
            "location": {
              "type": "string",
              "description": "City name, address, or coordinates (latitude,longitude)"
            },
            "units": {
              "type": "string",
              "enum": ["metric", "imperial", "kelvin"],
              "description": "Temperature units to use in response",
              "default": "metric"
            }
          },
          "required": ["location"]
        }
      }
    ],
    "ttlMs": 300000,
    "cacheScope": "public",
    "_meta": {
      "io.modelcontextprotocol/serverInfo": {
        "name": "example-server",
        "version": "1.0.0"
      }
    }
  }
}
```

### E. A JSON-RPC error response (`UnsupportedProtocolVersionError`)

Source: https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md . This shows the `error` object with `code`, `message` and `data` nested under `error`. A second example on https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md shows `error` with only `code` and `message` (code `-32020`, `HeaderMismatch`).

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "error": {
    "code": -32022,
    "message": "Unsupported protocol version",
    "data": {
      "supported": ["2026-07-28", "2025-11-25"],
      "requested": "1900-01-01"
    }
  }
}
```

Reference code D and E: Unchanged from the sources (the spec shows no code `-1`; any `-1` in a lab is the lab's own choice).

## 4. Versions (checked 2026-11-25)

- Protocol revision shown as current in the docs: `2026-07-28` (architecture page examples; transports page "specification/2026-07-28"). https://modelcontextprotocol.io/docs/learn/architecture
- Earlier revisions named in the docs: `2025-11-25`, `2025-06-18`, `2025-03-26`, `2024-11-05`. "Legacy" = `2025-11-25` and earlier; "Modern" = `2026-07-28` and later. https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md
- Python SDK package `mcp`: 2.3.0, released October 2, 2026, Python 3.10+. https://pypi.org/project/mcp/ (the GitHub README does not state a version or the protocol revisions it supports).
- The Python README example imports `from mcp.server import MCPServer` and `from mcp import Client`. https://github.com/modelcontextprotocol/python-sdk

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| Architecture overview | https://modelcontextprotocol.io/docs/learn/architecture | Host, client, server, layers, primitives, JSON examples for discover, `tools/list`, `tools/call`, notifications | 2.2 | 40 min | Essential |
| Understanding MCP servers | https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md | Tools, resources, prompts, who controls each, example messages | Architecture overview | 30 min | Essential |
| Transports (overview) | https://modelcontextprotocol.io/specification/2026-07-28/basic/transports | Overview only: names the two standard transports (stdio, Streamable HTTP); says protocol semantics are identical on every transport; covers messages (UTF-8 JSON-RPC, which direction each message goes), request metadata, cancellation, custom transports, backward compatibility. No framing details, headers, status codes or diagrams (those are on the next two rows). | Architecture overview | 10 min | Essential |
| Transports: stdio | https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio.md | Newline-delimited framing, stdout/stderr rules, sending and receiving messages, no header layer, cancellation with `notifications/cancelled`, shutdown, unexpected termination, `server/discover` probe for legacy servers | Transports overview | 15 min | Essential |
| Transports: Streamable HTTP | https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md | Single MCP endpoint, security (`Origin`, 403, localhost binding), POST rules (`Accept`, notification 202), SSE responses, Mermaid message-flow diagrams, request headers (`MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name`), `HeaderMismatch` `-32020`, backward compatibility and earlier revisions | Transports overview | 30 min | Essential |
| MCP SDKs | https://modelcontextprotocol.io/docs/2026-07-28/sdk.md | Table of official SDKs with repositories and tiers; says SDKs adopt new protocol revisions on their own schedules | None | 5 min | Optional |
| `mcp` package on PyPI | https://pypi.org/project/mcp/ | Python SDK `mcp` 2.3.0 (released October 2, 2026), Python >=3.10, install with `pip install "mcp[cli]"` or `uv add "mcp[cli]"` | Python | 5 min | Optional |
| Versioning and compatibility | https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md | Per-request version, `UnsupportedProtocolVersionError`, legacy vs modern compatibility matrix | Transports | 20 min | Optional |
| Lifecycle (2025-11-25, legacy) | https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle | The `initialize` handshake that older servers still use | Architecture overview | 20 min | Optional |
| Python SDK repository | https://github.com/modelcontextprotocol/python-sdk | Install, minimal server and client (used from 5.3 onward) | 1.4 | 15 min | Optional |

## 6. Maturity

Established for the core idea (host, client, server, JSON-RPC, tools, resources, prompts, stdio and Streamable HTTP are all in the official spec and SDKs). Emerging for the newest details: the `2026-07-28` revision removed sessions and the `initialize` handshake, and the docs say SDKs adopt revisions on their own schedules. Treat exact handshake behaviour as version-dependent. Basis: official docs pages above.

## 7. Team advice, not from the docs

- Teach the stateless flow as the main path and the `initialize` handshake as a side note. Warn the learner that traffic captured from an older server or client (for example in a debug log) may show `initialize` and `notifications/initialized`, which is not a bug.
- The sequence diagram for the outcome should have five lanes: User, Host (with the model call), MCP client, MCP server, and the backing API. The official diagram omits the model. Show that the model never talks to the server: the host turns a model `tool_use` block (from 2.2) into a `tools/call`, and turns the `content` back into a `tool_result` block. This link to 2.2 is our own framing, not stated in one MCP page.
- Suggested exercise: give the learner a captured pair of JSON messages with one field wrong (for example `name` not matching the `tools/list` entry) and have them find it.
- A tool error versus a protocol error is a likely confusion point; this brief did not verify how the spec reports tool execution failures, so do not teach it from here. Leave it to 5.3, after reading the tools spec page.

## 8. Could not verify

- Which MCP protocol revision the Python SDK 2.3.0 and the version of Claude Code the learner has actually implement. The README did not say.
- The Python SDK stdio client code. The README shows only an HTTP client.
- MCP Inspector (https://github.com/modelcontextprotocol/inspector) was linked from the architecture page but not opened.
- The tools specification page (error reporting with `isError`) was not opened.
- Package version of the mcp command line tool and TypeScript SDK versions were not checked.
