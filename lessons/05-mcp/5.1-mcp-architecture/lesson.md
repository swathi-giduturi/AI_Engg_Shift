# 5.1 MCP architecture: host, client, server, transports, and the three building blocks

**Outcome:** you can explain the message flow of one tool call from agent to server and back, with a sequence diagram.

**Maturity:** the core of this lesson is **Established**. That means host, client and server, JSON-RPC messages, the three building blocks (tools, resources, prompts), and the two transports (stdio and Streamable HTTP, both explained in section 3.6). They are all in the official specification and SDKs. The newest details are **Emerging**: protocol revision `2026-07-28` removed sessions and the `initialize` handshake, and the docs say each SDK adopts new revisions on its own schedule. Treat the exact start-up behaviour as dependent on the version in use. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture), [sdk](https://modelcontextprotocol.io/docs/2026-07-28/sdk.md))

**Cost note:** this topic needs no code to run, no account and no API cost. The outcome is a written explanation and a diagram.

**How to read the labels in this lesson:** a link after a sentence means the claim comes from that official page. "Content team's framing" means it is our own explanation and is not stated on one MCP page.

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools, subagents, skills, slash commands, hooks, and MCP (Model Context Protocol) servers that connect agents to internal systems, APIs, and data sources." You cannot build an MCP server well until you know what a server is, what talks to it, and which messages it must answer. This lesson gives you that map.
- **P1** — "Experience building or deploying MCP servers." Building starts in 5.3 and deploying in 5.6. Both assume the vocabulary and the message flow from this lesson.

**In real systems**

In 2.2 your tools were Python functions inside your own script. That works for one program. It does not help when a second program wants the same tools, or when the tools live on another machine.

MCP (Model Context Protocol) solves that. A **protocol** is an agreed set of message formats and rules, so that two programs written by different people can talk. With MCP, the tools live in a separate program called a server. Any AI application that speaks MCP can connect to it. Claude Code and Claude Desktop are examples of such applications. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

The rest of module 5 builds on this lesson: 5.2 connects existing servers, 5.3 builds one, 5.5 builds a client, 5.6 runs a server over the network.

---

## 2. Prerequisites

You need one earlier topic.

- **2.2 Tool use and the hand-written agent loop.** You must know what a tool definition is (`name`, `description`, `input_schema`), what `tool_use` and `tool_result` blocks are, and how the loop runs a tool and sends the result back to the model.

Topic 2.2 itself rests on 1.3 (JSON and JSON schemas) and, through 2.1, on 1.5 (HTTP requests, headers and status codes). This lesson uses all three ideas. If JSON Schema or HTTP status codes feel unfamiliar, review those topics first.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 The three participants

MCP follows a **client-server architecture**: one side asks, the other side answers. There are three participants. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

| Participant | What it is |
|---|---|
| **MCP host** | The AI application. It coordinates and manages one or many clients. Claude Code and Claude Desktop are hosts. |
| **MCP client** | A component inside the host. It keeps a connection to one server and gets context from that server for the host. |
| **MCP server** | A program that provides context to clients. |

Source for the table: [architecture](https://modelcontextprotocol.io/docs/learn/architecture).

**Context** here means anything the AI application can use or give to the model: tools to call, data to read, prompt templates.

The key rule is **one client per server**. A host that connects to three servers creates three clients. Each client keeps its own dedicated connection to its own server. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

"MCP server" means the program that serves context, wherever it runs. It can be a small program on your laptop or a service on the internet. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

### 3.2 Where the model fits

The model is not one of the three participants. This is the idea that most people get wrong, so read it twice.

- The model talks only to the host. It does so exactly as in 2.2: it returns a `tool_use` block, and it later reads a `tool_result` block.
- The host talks to the server, through a client.
- The model never talks to the server.

MCP does not dictate how the AI application uses the model. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

Content team's framing: the host is your 2.2 loop with one change. In 2.2 the loop ran a local Python function. With MCP, the loop asks a client to send a message to a server, and the server runs the function.

### 3.3 Two layers

MCP has two layers. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

- The **data layer** is the inner layer. It defines the messages: what they say and what they mean. It covers discovery, tools, resources, prompts and notifications.
- The **transport layer** is the outer layer. It defines the channel the messages travel on and how each message is framed (where one message ends and the next begins). It also covers connection setup and authorization.

Think of a letter and an envelope. The data layer is the letter. The transport layer is the envelope and the postal service. The same letter can travel by two different postal services and still say the same thing. (The analogy is ours.)

### 3.4 The message format: JSON-RPC 2.0

The data layer uses **JSON-RPC 2.0**. This is a small standard for calling a named operation on another program by sending JSON. There are three kinds of message. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture) uses JSON-RPC 2.0; the field rules below come from the [JSON-RPC 2.0 specification](https://www.jsonrpc.org/specification))

| Kind | Fields | Answer expected? |
|---|---|---|
| **Request** | `jsonrpc`, `id`, `method`, `params` | Yes |
| **Response** | the same `id` as the request, plus `result` or `error` (never both) | It is the answer |
| **Notification** | no `id` | No |

Sources for the table: the [JSON-RPC 2.0 specification](https://www.jsonrpc.org/specification) for the fields and for `result` or `error`. The architecture page shows requests and `id`-less notifications in its examples. An MCP `error` response, with `code`, `message` and `data`, is shown on the [versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md) page.

- `method` is the name of the operation, for example `tools/call`.
- `params` holds the inputs for that operation.
- `id` is how the sender matches a response to its request. This is the same job that `tool_use_id` did in 2.2.

### 3.5 The three building blocks

A server can offer three kinds of thing. The docs call them **primitives**. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

| Block | What it is | Who decides to use it | Methods |
|---|---|---|---|
| **Tools** | Executable functions the AI application can invoke: file operations, API calls, database queries. | The **model**. The LLM decides when to call. | `tools/list`, `tools/call` |
| **Resources** | Data sources that give context: file contents, database records. | The **application**. The app decides how to fetch and use them. | `resources/list`, `resources/templates/list`, `resources/read` |
| **Prompts** | Reusable templates that structure interactions with the model. | The **user**. Explicit invocation, for example a slash command. | `prompts/list`, `prompts/get` |

Sources for the table: [architecture](https://modelcontextprotocol.io/docs/learn/architecture), [server-concepts](https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md).

The "who decides" column is the fastest way to tell the three apart. Learn it.

Every list is dynamic. So a client **discovers** what a server offers at run time, by asking. It does not need to know in advance. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture) says "This design allows listings to be dynamic"; the method names in the table come from [server-concepts](https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md))

**More on tools.** Each entry returned by `tools/list` is a tool definition. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture), [server-concepts](https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md))

| Field | Meaning |
|---|---|
| `name` | Unique within the server. This is the value used in `tools/call`. |
| `title` | A display name for people. |
| `description` | What the tool does. |
| `inputSchema` | A JSON Schema (topic 1.3) for the arguments. |
| `outputSchema` | Optional. A JSON Schema for the structured result. |

Compare this with 2.2. The idea is the same. Note one spelling difference: MCP writes `inputSchema`, and the Claude API tool definition in 2.2 wrote `input_schema`.

**More on resources.** Each resource has a unique **URI**, which is an address written as a string, for example `file:///path/to/document.md`. A resource can declare a **MIME type**, a label that says what kind of data it is. A **direct resource** has a fixed URI. A **resource template** has a URI with parameters in it, such as `weather://forecast/{city}/{date}`. ([server-concepts](https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md))

**More on prompts.** Prompt arguments have no types. Every value is sent as a string. An argument is optional unless `required` is `true`. `prompts/get` returns an array of prompt messages. ([server-concepts](https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md))

Topic 5.4 teaches resources and prompts in depth. This lesson follows a tool call.

### 3.6 The two transports

There are two standard transports. The meaning of the messages is identical on both. ([transports](https://modelcontextprotocol.io/specification/latest/basic/transports))

**stdio.** The client launches the server as a subprocess and talks to it over stdin and stdout. ([transports](https://modelcontextprotocol.io/specification/latest/basic/transports))

Three terms, in the content team's plain English (the brief does not define them):

- A **subprocess** is a program started by another program.
- **stdin** (standard input) is the stream a program reads from. **stdout** (standard output) is the stream it writes its normal output to.
- **stderr** (standard error) is a second output stream, kept separate from stdout.

A local server using stdio typically serves one client. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

**Streamable HTTP.** Each message is an HTTP POST to one address, called the **MCP endpoint**, for example `https://example.com/mcp`. The reply is either one JSON object or an SSE stream. ([transports](https://modelcontextprotocol.io/specification/latest/basic/transports), [streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

An **SSE stream** is a reply that stays open so the server can send several messages one after another. The spec's own diagram shows the server sending progress notifications on the stream, then the final response, and then the stream closes. Its content type is `text/event-stream`. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

A remote server using Streamable HTTP typically serves many clients. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

### 3.7 Stateless now, handshake before

This part depends on the protocol revision. A **revision** is a dated version of the protocol, such as `2026-07-28`.

**Current revision (`2026-07-28`): stateless.** **Stateless** means the server does not have to remember anything about earlier requests. Every request carries what the server needs. Each request includes a `_meta` object with the protocol version and the client's capabilities. There is no negotiation handshake. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture), [versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md))

A **capability** is a feature that one side declares it supports. For example, a server that declares `"tools": {"listChanged": true}` can send notifications when its tool list changes. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

**Legacy revisions (`2025-11-25` and earlier): a handshake.** A **handshake** is a fixed exchange of messages at the start of a connection. The client sends `initialize` with its `protocolVersion`, `capabilities` and `clientInfo`. The server replies with its own `protocolVersion`, `capabilities` and `serverInfo`. Then the client sends the `notifications/initialized` notification. Only then does normal work begin. ([lifecycle 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle))

Servers and clients in use today may speak either era. If you see `initialize` in a debug log, that is an older client or server. It is not a bug. (This warning is the content team's advice.)

---

## 4. Architecture and execution flow

### 4.1 Static picture: who connects to whom

```text
+----------------------------- MCP HOST (AI application) ------------------------------+
|                                                                                       |
|   agent loop (as in 2.2)  <----- tool_use / tool_result ----->  model (Claude API)    |
|        |                                                                              |
|        +--> MCP client A ----(stdio: stdin/stdout of a subprocess)----> MCP server A  |
|        |                                                                 (local)      |
|        +--> MCP client B ----(Streamable HTTP: POST to /mcp)----------> MCP server B  |
|                                                                          (remote)     |
+---------------------------------------------------------------------------------------+
```

One host. One client per server. Each client has its own connection. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture)) The left half of the picture, the loop and the model, is the content team's framing from 2.2.

### 4.2 Sequence diagram: one tool call, current revision

This diagram is the outcome of the lesson. You should be able to redraw it from memory. Mermaid is a text format that renders as a diagram in many Markdown viewers.

Two terms first. A **lane** is one vertical column in the diagram, for one participant. The **backing API** is the real system the tool calls, for example a weather service or a ticketing system. (Both glosses are the content team's wording.)

```mermaid
sequenceDiagram
    participant U as User
    participant H as Host (agent loop + model call)
    participant C as MCP client
    participant S as MCP server
    participant A as Backing API

    Note over H,S: Discovery (before the model is asked)
    H->>C: what tools does this server have?
    C->>S: request: tools/list
    S-->>C: response: tool definitions (name, description, inputSchema)
    C-->>H: tool definitions

    U->>H: "What is the weather in San Francisco?"
    Note over H: model call with the tools.<br/>Model returns a tool_use block:<br/>name=weather_current, input={location, units}
    H->>C: call weather_current with these arguments
    C->>S: request id=3, method=tools/call,<br/>params.name, params.arguments, params._meta
    S->>A: fetch the weather
    A-->>S: weather data
    S-->>C: response id=3, result.resultType="complete",<br/>result.content=[{type:"text", text:"..."}]
    C-->>H: content
    Note over H: host builds a tool_result block from content,<br/>calls the model again.<br/>Model returns the final text
    H-->>U: final answer
```

The MCP messages in this diagram come from the docs. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture)) The mapping to `tool_use` and `tool_result` blocks, and the five-lane layout, are the content team's framing. The official diagrams show only client and server.

Notice which arrows cross which lanes. The model call sits inside the Host lane. No arrow goes from the model to the server.

### 4.3 Step by step

1. **The host connects.** It creates one MCP client for each server. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
2. **The host discovers tools.** Each client sends `tools/list` to its server. The server replies with its tool definitions. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
3. **The host gives the tools to the model.** It gathers the tools from all connected clients and passes them to the model. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture)) Content team's framing: this is the `tools` list you sent in 2.2.
4. **The user asks something.** The host sends the conversation and the tools to the model.
5. **The model decides to call a tool.** Tools are model-controlled. ([server-concepts](https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md)) Content team's framing: the host receives a `tool_use` block with a name and an input, as in 2.2.
6. **The host routes the call.** It works out which client's server owns that tool and hands the call to that client. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
7. **The client sends `tools/call`.** The request has an `id`, the method `tools/call`, and `params` with `name`, `arguments` and `_meta`. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
8. **The transport carries it.** On stdio, the message is written as one line to the server's stdin. On Streamable HTTP, it is the body of an HTTP POST to the MCP endpoint. ([stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio.md), [streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))
9. **The server runs the tool.** A tool is an executable function. It may do a file operation, an API call or a database query. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture)) In the diagram, that is the Backing API lane.
10. **The server sends the response.** It carries the same `id`. The `result` has `resultType: "complete"` and a `content` array. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
11. **The client matches the response to the request** by `id` and hands the result to the host. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
12. **The host puts the result back into the conversation.** ([architecture](https://modelcontextprotocol.io/docs/learn/architecture)) Content team's framing: it builds a `tool_result` block from `content` and calls the model again, as the 2.2 loop does.
13. **The model answers**, or asks for another tool. If it asks again, the flow repeats from step 6.

### 4.4 What older servers do: the legacy handshake

On revisions `2025-11-25` and earlier, three messages come before step 2. ([lifecycle 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle))

```mermaid
sequenceDiagram
    participant C as MCP client
    participant S as MCP server

    Note over C,S: Initialization phase (legacy only)
    C->>S: request: initialize (protocolVersion, capabilities, clientInfo)
    S-->>C: response: protocolVersion, capabilities, serverInfo
    C->>S: notification: notifications/initialized
    Note over C,S: Operation phase: tools/list, tools/call, ...
    Note over C,S: Shutdown phase
```

This diagram was drawn by the content team from the description on the legacy lifecycle page. The three phases are named there: Initialization, Operation, Shutdown.

In the current revision these three messages do not exist. The version and capabilities travel inside `_meta` on every request instead. ([versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md))

---

## 5. Small working example

There is no script to write in this topic. The example is the pair of messages for one tool call, then the same kind of call seen as an HTTP request. Read them the way you would read a captured log.

### Part 1 — the `tools/call` request (learning prototype)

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

Message copied unchanged from the docs, not a script. Source: [architecture](https://modelcontextprotocol.io/docs/learn/architecture)

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `"jsonrpc": "2.0"` says which message standard this is. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- `"id": 3` labels this request. The response must carry the same value. Because the message has an `id`, it is a request, not a notification. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- `"method": "tools/call"` names the operation: run a tool. ([server-concepts](https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md))
- `params.name` is the tool to run. It must be the `name` the server gave in `tools/list`. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- `params.arguments` holds the inputs. Their shape is described by that tool's `inputSchema`. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture)) Content team's framing: `name` and `arguments` are the `name` and `input` of the model's `tool_use` block from 2.2.
- `params._meta` is what makes the call stateless. It carries three keys. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture), [versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md))
  - `io.modelcontextprotocol/protocolVersion` — the revision the client is speaking.
  - `io.modelcontextprotocol/clientCapabilities` — what the client supports. Here it is `elicitation`, explained in section 6.
  - `io.modelcontextprotocol/clientInfo` — the client's name and version. Clients should send it.

### Part 2 — the response (learning prototype)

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

Message copied unchanged from the docs, not a script. Source: [architecture](https://modelcontextprotocol.io/docs/learn/architecture)

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `"id": 3` matches the request. That is how the client knows which call this answers. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- `result` is present, so the request was answered. A response carries either `result` or `error`. ([JSON-RPC 2.0 specification](https://www.jsonrpc.org/specification); an `error` example is on the [versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md) page)
- `resultType: "complete"` appears in the result of a finished call. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- `content` is an array. Each item has a `type`. The types are `text`, `image`, `audio`, `resource_link` and `resource`. Here there is one `text` item. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- An optional `structuredContent` field, not shown here, holds JSON that matches the tool's `outputSchema`. ([server-concepts](https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md))
- `_meta` on the response carries `io.modelcontextprotocol/serverInfo`: the server's name and version. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

Content team's framing: the host turns `content` into the `tool_result` block that the model reads.

### Part 3 — a tool call as an HTTP request on Streamable HTTP (learning prototype)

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

Message copied unchanged from the spec, not a script. Source: [streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md)

Not run by the content team — you will run and verify it in the lab.

This example comes from a different page, so the tool name and `id` differ from Parts 1 and 2. The structure is the same.

**What each important part does**

- `POST /mcp` — every message goes as a POST to the one MCP endpoint. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))
- `Accept: application/json, text/event-stream` — the client MUST list both. It is telling the server "you may answer with one JSON object or with a stream". The server picks one and says which in its `Content-Type`. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))
- `MCP-Protocol-Version` — must match the version inside `_meta`. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))
- `Mcp-Method` — sent on all requests. It repeats the `method` from the body. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))
- `Mcp-Name` — sent for `tools/call`, `resources/read` and `prompts/get`. Here it repeats the tool name. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))
- If a header and the body disagree, the server answers HTTP 400 with JSON-RPC error `-32020`, `HeaderMismatch`. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))
- The body is an ordinary JSON-RPC request. Compare it with Part 1: the data layer did not change. Only the envelope did.

**The same call on stdio.** There are no headers. The JSON message is written to the server's stdin as one line. Messages are separated by newlines and MUST NOT contain embedded newlines. So the pretty-printed layout above is for reading only. On the wire it is a single line. ([stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio.md))

### Part 4 — the three reply patterns on Streamable HTTP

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

Diagram copied unchanged from the spec. Source: [streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md)

- **Simple response:** one POST, one JSON reply.
- **Streaming response:** the server opens a stream for this one request, sends progress notifications, then the final response, then the stream closes.
- **Notification:** a notification has no `id` and expects no response. If the server accepts it, it returns `202 Accepted` with no body. If it cannot accept it, it returns an HTTP error such as `400 Bad Request`. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

  Note: the core `2026-07-28` protocol defines no client-sent notifications on Streamable HTTP. So the third part of the diagram shows the transport rule, not a common message. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

This official diagram has only two lanes. Your own diagram for this lesson must also show the user, the host with its model call, and the backing API, as in section 4.2.

---

## 6. Real-world use

**Choosing a transport**

- A local server on stdio typically serves one client. The client launches it as a subprocess. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture), [transports](https://modelcontextprotocol.io/specification/latest/basic/transports))
- A remote server on Streamable HTTP typically serves many clients. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

**Running a stdio server**

- The server MUST NOT write anything to stdout that is not a valid MCP message. Logs go to stderr. The client SHOULD NOT treat stderr output as errors. ([stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio.md))
- Shutdown: the client closes the server's input stream, waits, and force-terminates if needed (SIGTERM, then SIGKILL, on POSIX systems; SIGTERM is a polite request to stop and SIGKILL is a forced kill, and POSIX systems are Linux and macOS). A server should exit when stdin closes. ([stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio.md))
- If the server dies, the client should restart it. Requests that were in flight are lost and can be retried. ([stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio.md))

**Running a Streamable HTTP server**

- Servers MUST validate the `Origin` header. If `Origin` is present and invalid, the server MUST respond with HTTP 403 Forbidden. The `Origin` header is a header the browser sets to say which website sent the request. The spec's reason: "attackers could use DNS rebinding to interact with local MCP servers from remote websites." Topic 5.7 covers server security. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))
- Local servers SHOULD bind to `127.0.0.1`, not `0.0.0.0`. To **bind** is to choose which network address the server listens on. `127.0.0.1` means only programs on the same machine can reach it. `0.0.0.0` means every network interface, so other machines can reach it too (content team's plain-English gloss). ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))
- Servers SHOULD implement authentication. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md)) Topic 5.6 builds this.

**Finding out what a server supports**

- `server/discover` is mandatory for servers to implement and optional for clients to call. It returns `supportedVersions`, `capabilities`, a `_meta` with `io.modelcontextprotocol/serverInfo`, and two caching fields, `ttlMs` and `cacheScope`. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- Capabilities seen in the docs: `"tools": {"listChanged": true}` means the server can send tool-list change notifications. `"resources": {}` means the server handles `resources/list` and `resources/read`. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

**Version mismatches**

If the server does not support the version the client asked for, it replies with `UnsupportedProtocolVersionError`: JSON-RPC code `-32022`, message "Unsupported protocol version". `data.supported` lists the versions it does support and `data.requested` repeats the one asked for. The client retries with a supported version. ([versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md)) On Streamable HTTP this arrives as HTTP 400 Bad Request. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

**Keeping the tool list fresh**

Change notifications are opt-in in the current revision. The client sends `subscriptions/listen` with a `notifications` filter, for example `"toolsListChanged": true`. The server acknowledges with `notifications/subscriptions/acknowledged`. Later it sends `notifications/tools/list_changed` on that stream. Delivery is best effort, so a client should not assume every notification arrives. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

**Asking the user a question from the server**

Servers are not the only side that offers something. A client can offer **elicitation** (`elicitation/create`). It lets a server ask the user for more input or for confirmation. That is what `"elicitation": {}` meant in the client capabilities in section 5. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

**Keeping people in control**

Tools are model-controlled. The docs list four ways to keep users in control: approval dialogs, permission settings, tool visibility controls and activity logs. ([server-concepts](https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md)) These live in the host, because MCP does not dictate how the AI application uses the model. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

**SDKs**

You will rarely write these JSON messages by hand. Official SDKs exist for TypeScript, Python, C#, Go, Rust and Ruby (Tier 1), Java (Tier 2), and Swift, PHP and Kotlin (Tier 3). ([sdk](https://modelcontextprotocol.io/docs/2026-07-28/sdk.md)) The Python package is `mcp`, installed with `pip install "mcp[cli]"` or `uv add "mcp[cli]"`, and needs Python 3.10 or later. ([python-sdk](https://github.com/modelcontextprotocol/python-sdk), [pypi](https://pypi.org/project/mcp/)) You do not need to install it for this topic. It is used from 5.3 onward.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Two eras exist side by side.** "Modern" is `2026-07-28` and later. "Legacy" is `2025-11-25` and earlier. SDKs adopt new revisions on their own schedules, so check each SDK for the revisions it supports. ([versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md), [sdk](https://modelcontextprotocol.io/docs/2026-07-28/sdk.md)) The brief could not confirm which revision Python SDK 2.3.0 or your copy of Claude Code implements. You will check in the lab.
- **Removed and deprecated parts.** Revision `2026-07-28` removed the GET stream endpoint and protocol-level sessions from Streamable HTTP. Earlier revisions used the `Mcp-Session-Id` header. The old HTTP+SSE transport from `2024-11-05` is deprecated. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))
- **Deprecated client features.** Roots, sampling and protocol logging are deprecated as of `2026-07-28`. The docs give alternatives per feature. Roots: pass directories or files through tool parameters, resource URIs, or server configuration. Sampling: integrate directly with LLM provider APIs. The protocol defines no replacement for requesting completions through the client. Logging: log to stderr for stdio servers, or use OpenTelemetry. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture)) If an older tutorial teaches them, treat it as legacy.
- **Notifications are best effort.** ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))
- **Tool names are unique only within one server.** ([architecture](https://modelcontextprotocol.io/docs/learn/architecture)) So two servers can offer a tool with the same name, and the host must route each call to the right client. The brief does not say how hosts tell such tools apart. You will see how Claude Code does it in 5.2.
- **MCP stops at the host.** It does not dictate how the AI application uses the model. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture)) Approval, permissions and the agent loop are the host's job.

**Trade-off between the transports**

| | stdio | Streamable HTTP |
|---|---|---|
| Where the server runs | A subprocess the client launches | Behind an HTTP endpoint |
| Typical number of clients | One | Many |
| Extra rules | One message per line; stdout is for MCP messages only | Required headers; `Origin` validation; authentication recommended |

Sources: [architecture](https://modelcontextprotocol.io/docs/learn/architecture), [stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio.md), [streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md).

**Trade-off between the three blocks**

Pick the block by who should be in control: the model (tool), the application (resource) or the user (prompt). ([server-concepts](https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md)) Topic 5.4 practises this choice.

**Alternative: plain tools inside your own loop**

This paragraph is the content team's own judgement, not a statement from the docs. The 2.2 approach, tool functions inside your own program, is the alternative to MCP. MCP adds a second program, a transport and a protocol version to manage. That is worth it when several hosts should share the same tools, or when the tools must run somewhere else. For one script with two private functions, MCP is likely more machinery than you need. That is when not to use it.

---

## 8. Common mistakes

**1. Drawing the model talking to the server**

- *How to spot it:* a diagram with an arrow from "Claude" or "LLM" straight to the MCP server.
- *How to fix it:* the host sits in between. The host gives tools to the model, routes the chosen call to the right client's server, and puts the result back into the conversation. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

**2. Treating host and client as the same thing**

- *How to spot it:* a design that says "the client connects to three servers".
- *How to fix it:* the host creates one client per server. Three servers means three clients inside one host. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

**3. A stdio server that prints to stdout**

- *How to spot it:* the server code has a `print(...)` for debugging, or a library prints a banner at start-up. The spec forbids this output on stdout.
- *How to fix it:* write logs to stderr. Only valid MCP messages may go to stdout. ([stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio.md))

**4. Treating everything on stderr as a failure**

- *How to spot it:* a client or a person reads server log lines on stderr and concludes the server is broken.
- *How to fix it:* servers may log to stderr, and clients should not treat stderr as errors. ([stdio](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio.md))

**5. A `tools/call` name that does not match `tools/list`**

- *How to spot it:* compare `params.name` in the request with the `name` field of the tool definition, character by character. Do not compare with `title`, which is only a display name.
- *How to fix it:* send the exact `name` from `tools/list`. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture))

**6. Confusing a notification with a request**

- *How to spot it:* code waits for a reply to a message that has no `id`, and hangs. Or a message that needs an answer was sent without an `id`.
- *How to fix it:* requests have an `id` and get a response with the same `id`. Notifications have no `id` and expect no response. On Streamable HTTP, if the server accepts a notification POST, it returns `202 Accepted` with no body; otherwise it returns an HTTP error such as 400. The core `2026-07-28` protocol defines no client-sent notifications on Streamable HTTP, so you will rarely see this. ([architecture](https://modelcontextprotocol.io/docs/learn/architecture), [streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

**7. HTTP headers that disagree with the body**

- *How to spot it:* HTTP 400 with JSON-RPC error `-32020`, `HeaderMismatch`.
- *How to fix it:* make `MCP-Protocol-Version` equal the version in `_meta`, `Mcp-Method` equal `method`, and `Mcp-Name` equal the tool, resource or prompt being asked for. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

**8. Leaving `text/event-stream` out of `Accept`**

- *How to spot it:* a hand-written HTTP request with `Accept: application/json` only.
- *How to fix it:* list both `application/json` and `text/event-stream`. The client MUST send both. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

**9. Giving up on a version error**

- *How to spot it:* error code `-32022`, "Unsupported protocol version".
- *How to fix it:* read `data.supported` and retry with one of those versions. ([versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md))

**10. Reporting `initialize` in a log as a bug**

- *How to spot it:* a captured log shows `initialize` and `notifications/initialized` before the first `tools/list`.
- *How to fix it:* nothing is broken. That client or server speaks a legacy revision (`2025-11-25` or earlier). ([lifecycle 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle)) Note the revision and carry on.

**11. Binding a local HTTP server to `0.0.0.0`**

- *How to spot it:* the server's start-up line or configuration shows host `0.0.0.0`.
- *How to fix it:* bind local servers to `127.0.0.1`, and validate the `Origin` header. ([streamable-http](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

**12. Making everything a tool**

- *How to spot it:* a server design where fixed reference data and user-triggered templates are all exposed as tools.
- *How to fix it:* ask who should decide. Model decides: tool. Application decides: resource. User decides: prompt. ([server-concepts](https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md))

**Not covered here on purpose:** how a server reports that a tool ran but failed, as opposed to a protocol error. The brief did not verify that part of the spec. Topic 5.3 teaches it.

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down and draw where asked. Vague answers will be challenged.

1. The user asks for the weather and gets an answer that came from an MCP server. Draw the sequence diagram with five lanes: user, host, MCP client, MCP server, backing API. Name every message, say which fields it carries, and mark where the model's `tool_use` and `tool_result` blocks from 2.2 appear. Then say why there is no arrow from the model to the server.
2. Tools, resources and prompts: for each, say what it is, who decides to use it, and which methods a client calls. Then give one example of something you would expose as each, and defend the choice.
3. The same `tools/call` can travel over stdio or over Streamable HTTP. What stays identical, and what differs? Include how a message is framed on each, the headers HTTP adds, and one rule on each transport that a server author must not break. Finally: a debug log shows `initialize` before `tools/list`. What does that tell you, and how does the current revision carry the same information instead?

---

## 10. Sources

All taken from this topic's `resources.md`.

- Architecture overview — https://modelcontextprotocol.io/docs/learn/architecture
- Understanding MCP servers — https://modelcontextprotocol.io/docs/2026-07-28/learn/server-concepts.md
- Transports overview — https://modelcontextprotocol.io/specification/latest/basic/transports
- stdio transport — https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio.md
- Streamable HTTP transport — https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md
- Versioning and compatibility — https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md
- JSON-RPC 2.0 specification (quoted in resources.md fact 5) — https://www.jsonrpc.org/specification
- Lifecycle, revision 2025-11-25 (legacy) — https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle
- SDKs — https://modelcontextprotocol.io/docs/2026-07-28/sdk.md
- Python SDK repository — https://github.com/modelcontextprotocol/python-sdk
- Python SDK on PyPI — https://pypi.org/project/mcp/

**Not verified in the brief — check in the lab before relying on it**

- The JSON and HTTP messages were copied from the docs and have not been sent to a real server.
- Which protocol revision Python SDK 2.3.0 and your version of Claude Code implement. You may see the legacy handshake.
- How the spec reports a tool that ran but failed. The tools specification page was not opened. Topic 5.3 covers it.
- MCP Inspector (https://github.com/modelcontextprotocol/inspector) is linked from the architecture page but was not opened, so this lesson does not use it.
- The plain-English definitions of subprocess, stdin, stdout, stderr and SSE stream in section 3.6 are the content team's wording. The docs use these terms without defining them. DNS rebinding is named in the spec but not explained in the brief.
- The link between MCP messages and the `tool_use` / `tool_result` blocks of 2.2 is the content team's framing. No single MCP page states it.
