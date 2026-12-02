# 5.1 Quiz — MCP architecture

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Name the three MCP participants and say in one line what each is. Which of them is Claude Code?

**2. (easy)** A host is connected to four MCP servers. How many MCP clients does it have, and why?

**3. (easy)** Fill in the "who decides" column.

| Block | Who decides to use it |
|---|---|
| Tool | ? |
| Resource | ? |
| Prompt | ? |

**4. (easy)** Classify each message as a request, a response or a notification, and give the reason.

- a) `{"jsonrpc": "2.0", "method": "notifications/progress"}`
- b) `{"jsonrpc": "2.0", "id": 7, "method": "tools/list", "params": {...}}`
- c) `{"jsonrpc": "2.0", "id": 7, "error": {...}}`

**5. (medium)** A `tools/list` response contains a tool with `"name": "crm_find_customer"` and `"title": "Find customer"`. Write the `params.name` value a `tools/call` must send. Then name one spelling difference between an MCP tool definition and the Claude API tool definition from 2.2.

**6. (medium)** True or false: "When Claude calls an MCP tool, Claude sends a `tools/call` message to the MCP server." Explain what really happens, naming the two block types from 2.2.

**7. (medium)** A colleague adds `print("got request")` to a stdio server to debug it, and the client stops working. Explain why, and give the fix. Then say what a client should do with text it sees on the server's stderr.

**8. (medium)** The same `tools/call` is sent once over stdio and once over Streamable HTTP. What is identical? Give three things that differ.

**9. (hard)** You capture traffic between a client and a server and see, in this order: an `initialize` request, a response with `serverInfo`, a `notifications/initialized` message, then `tools/list`. A teammate files a bug: "the client is sending junk before `tools/list`". Is it a bug? What does the capture tell you, and where does the current revision carry the same information?

**10. (hard)** A hand-written HTTP request to an MCP endpoint is shown below. Find every problem, and for each one say what the lesson says will happen.

```http
POST /mcp HTTP/1.1
Host: example.com
Content-Type: application/json
Accept: application/json
MCP-Protocol-Version: 2026-07-28
Mcp-Method: tools/call
Mcp-Name: weather

{"jsonrpc": "2.0", "id": 1, "method": "tools/call",
 "params": {"name": "get_weather", "arguments": {"location": "Seattle, WA"},
            "_meta": {"io.modelcontextprotocol/protocolVersion": "2026-07-28",
                      "io.modelcontextprotocol/clientCapabilities": {}}}}
```

---
---

## Answers

**1.** The **MCP host** is the AI application. It coordinates and manages one or many clients. The **MCP client** is a component inside the host that keeps a connection to one server and gets context from it for the host. The **MCP server** is a program that provides context to clients. Claude Code is a host. (Lesson 3.1)

**2.** Four. The host creates one client per server, and each client keeps its own dedicated connection. (Lesson 3.1)

**3.** Tool: the model. Resource: the application. Prompt: the user, by explicit invocation such as a slash command. (Lesson 3.5)

**4.** (Lesson 3.4)

- a) Notification. It has a `method` and no `id`, so no response is expected.
- b) Request. It has an `id` and a `method`.
- c) Response. It carries an `id` and `error`. A response holds `result` or `error`.

**5.** `"crm_find_customer"`. The call must use the exact `name`. `title` is only a display name. The spelling difference: MCP writes `inputSchema`, and the Claude API definition in 2.2 writes `input_schema`. (Lesson 3.5, common mistake 5)

**6.** False. The model is not an MCP participant and never talks to the server. The model returns a `tool_use` block to the host. The host works out which client's server owns that tool, and that client sends `tools/call`. The response's `content` comes back to the host, which builds a `tool_result` block and calls the model again. (Lesson 3.2, 4.3; common mistake 1)

**7.** On stdio, the server's stdout is the channel for MCP messages. The server must not write anything there that is not a valid MCP message. The client reads the printed text where it expects a JSON message and fails. The fix is to write logs to stderr. A client should not treat stderr output as errors: servers may log there. (Lesson 6, common mistakes 3 and 4)

**8.** Identical: the JSON-RPC message, so the `method`, `params` and `result` and what they mean. Different, any three of these:

- Framing. On stdio a message is one line, with no newlines inside it. On Streamable HTTP it is the body of an HTTP POST to the MCP endpoint.
- Headers. HTTP adds `Accept` listing both `application/json` and `text/event-stream`, plus `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name`. stdio has none.
- Where the server runs. A stdio server is a subprocess the client launches. A Streamable HTTP server sits behind an endpoint.
- Typical number of clients. One for a local stdio server, many for a remote HTTP server.
- The reply. On HTTP it is one JSON object or an SSE stream.
- Server rules. stdio: stdout for MCP messages only. HTTP: validate `Origin`, and authentication is recommended.

(Lesson 3.6, 5 Part 3, 7)

**9.** Not a bug. Those three messages are the handshake of a legacy revision, `2025-11-25` or earlier. The capture tells you that this client and server speak a legacy revision. In the current revision, `2026-07-28`, there is no handshake. The protocol version and the client capabilities travel in `_meta` on every request, and the server's name and version come back in `_meta` on the response. Note the revision and carry on. (Lesson 3.7, 4.4; common mistake 10)

**10.** Two problems.

- `Accept` lists only `application/json`. The client must list both `application/json` and `text/event-stream`, because the server may answer with either. The lesson states the rule and does not give a status code for breaking it. If you named one, you guessed. (Common mistake 8)
- `Mcp-Name` is `weather` and the body's `params.name` is `get_weather`. A header that disagrees with the body gets HTTP 400 with JSON-RPC error `-32020`, `HeaderMismatch`. (Common mistake 7)

Everything else is correct: `MCP-Protocol-Version` equals the version in `_meta`, `Mcp-Method` equals `method`, and the request goes as a POST to the one endpoint. Missing `clientInfo` in `_meta` is not an error. Clients should send it, and the lesson does not say they must. (Lesson 5 Part 3)
