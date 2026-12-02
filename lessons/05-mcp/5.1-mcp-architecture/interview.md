# 5.1 Interview questions — MCP architecture

Five questions an interviewer may ask for an agent engineering role. They map to JD lines R2 (build MCP servers that connect agents to internal systems) and P1 (experience building or deploying MCP servers).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "when I traced one call through a mock host, client and server, I saw ..." is stronger than a general statement. Be honest that it was a mock.

---

## Question 1 — Draw what happens when an agent calls a tool on an MCP server

*The interviewer hands you a pen.*

**A strong answer contains**

- Five lanes: user, host (with the model call inside it), MCP client, MCP server, backing API.
- Discovery first: the client sends `tools/list`, and the server returns tool definitions with `name`, `description` and `inputSchema`. The host passes them to the model.
- The model returns a `tool_use` block to the host. The host routes it to the client whose server owns the tool.
- The client sends a `tools/call` request with an `id` and `params` holding `name`, `arguments` and `_meta`.
- The server runs the tool, which may call a backing system, and returns a response with the same `id` and a `result` holding `resultType` and a `content` array.
- The host builds a `tool_result` block from `content` and calls the model again.
- A clear statement that the model never talks to the server.
- A note that the mapping to `tool_use` and `tool_result` is how a host is commonly built, and that MCP itself does not dictate how the application uses the model.

**A common weak answer**

"Claude calls the MCP server and gets the result." Two boxes and one arrow. It leaves out the host and the client, skips discovery, and names no message. The interviewer hears someone who has configured a server and has not looked at what travels between the parts.

---

## Question 2 — What is the difference between a host, a client and a server? Why does a host need more than one client?

**A strong answer contains**

- Host: the AI application, such as Claude Code or Claude Desktop. It coordinates and manages the clients.
- Client: a component inside the host that keeps one dedicated connection to one server.
- Server: a program that provides context, wherever it runs, local or remote.
- One client per server. A host with three servers has three clients.
- What follows from that: the host gathers tools from all its clients and must route each call to the right one. Tool names are unique only within one server.
- The link to a hand-written loop: the host is the loop, and the change is that it sends a message through a client where it used to run a local function.

**A common weak answer**

"The client is the app, like Claude Desktop, and it connects to the servers." This merges host and client. It then cannot explain routing, or why each server has its own connection. Follow-up questions about two servers with the same tool name usually expose it.

---

## Question 3 — You have something to expose from an internal system. How do you decide whether it is a tool, a resource or a prompt?

**A strong answer contains**

- The deciding question is who should be in control.
- Tool: the model decides when to call it. It is an executable function, such as an API call or a database query. Methods: `tools/list`, `tools/call`.
- Resource: the application decides how to fetch and use it. It is data with a URI, such as a file or a record. Methods: `resources/list`, `resources/templates/list`, `resources/read`.
- Prompt: the user invokes it explicitly, for example as a slash command. It is a reusable template. Methods: `prompts/list`, `prompts/get`.
- One concrete example of each from a system you know, with the reason.
- The oversight point: because tools are model-controlled, the host is where approval dialogs, permission settings, tool visibility controls and activity logs keep a person in control.
- Honesty about depth: "I have traced a tool call end to end. Resources and prompts I know at the level of what they are and who controls them."

**A common weak answer**

"Tools are for actions, resources are for data, prompts are for prompts." It restates the names. It misses the control question, so the candidate ends up making everything a tool, including fixed reference data and templates a user should trigger.

---

## Question 4 — stdio or Streamable HTTP: how do you choose, and what must a server author get right on each?

**A strong answer contains**

- What stays the same: the JSON-RPC messages. Only the transport changes.
- stdio: the client launches the server as a subprocess and talks over stdin and stdout. It typically serves one client. Messages are newline-delimited, one per line.
- stdio rule: nothing on stdout that is not a valid MCP message. Logs go to stderr, and a client should not treat stderr as errors. The server should exit when stdin closes.
- Streamable HTTP: each message is a POST to one MCP endpoint. The reply is one JSON object or an SSE stream. It typically serves many clients.
- HTTP rules for the client: `Accept` lists both types. `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name` must agree with the body, or the server answers 400 with error `-32020`.
- HTTP rules for the server: validate `Origin`, bind a local server to `127.0.0.1`, and implement authentication.
- The choice: a local tool for one application fits stdio. Tools shared by many clients, or tools that must run elsewhere, fit Streamable HTTP.
- No claim about speed. State that you have no measurements.

**A common weak answer**

"stdio is for local and HTTP is for remote." True, and it stops there. It gives no rule for either transport, so it cannot explain the most common stdio failure (a stray `print`) or what the extra HTTP headers are for.

---

## Question 5 — A teammate shows you a debug log with `initialize` and `notifications/initialized` in it and says the integration is broken. What do you say? And how does the newest revision differ?

**A strong answer contains**

- Those messages are the handshake of a legacy revision, `2025-11-25` or earlier. Seeing them means an older client or server, not a fault.
- The legacy flow: the client sends `initialize` with its protocol version, capabilities and client info. The server replies with its own. The client sends `notifications/initialized`. Then normal work begins.
- The current revision, `2026-07-28`, is stateless. There is no handshake and there are no protocol-level sessions. Every request carries the version and the client capabilities in `_meta`.
- `server/discover` exists for finding out what a server supports. Servers must implement it, and clients may call it.
- A version the server does not support gets error `-32022` with `data.supported`, and the client retries with one of those.
- The practical point: SDKs adopt revisions on their own schedules, so both eras are in use. Check which revision each side speaks before calling anything a bug.
- Then look for the real cause of the failure elsewhere in the log: a name that does not match `tools/list`, a request with no response, text on stdout.

**A common weak answer**

Either "yes, `initialize` should not be there, remove it" (treating a legacy flow as a bug), or "MCP always starts with an `initialize` handshake" (describing only the legacy flow as if it were current). Both show knowledge of one era. The strong signal is knowing that two eras exist and how to tell which one a log shows.
