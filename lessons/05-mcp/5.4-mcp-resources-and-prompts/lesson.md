# 5.4 Resources and prompts

**Outcome:** you can add resources and prompts to your MCP server and say when each fits better than a tool.

**Maturity:** the core idea is **Established**. Resources and prompts have been part of MCP since the early specification and are in the official spec. The details are **Emerging**: the 2026-07-28 spec and version 2 of the Python SDK (`MCPServer`, `subscriptions/listen`, `resultType`, `_meta` on requests) are recent, so names differ from older tutorials. How well each host application shows resources and prompts also varies. This lesson now verifies one host, Claude Code (section 6, "How a host shows resources and prompts"); other hosts were not verified. (Maturity statement from this topic's `resources.md`; spec pages: [spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources), [spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))

**Cost note:** building and inspecting the server locally makes no model call, so the brief expects no key, account or cost for that part. This is inferred from the docs showing only local commands; no page states it. To watch a model act on a prompt you need a model call, which has a small cost.

**Version note:** the "latest" spec pages resolve to protocol version 2026-07-28. Older versions differ. Check which version your server and client use. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools, subagents, skills, slash commands, hooks, and MCP (Model Context Protocol) servers that connect agents to internal systems, APIs, and data sources." A server that connects an agent to data sources is not only tools. Resources are the building block made for read-only data.
- **P1** — "Experience building or deploying MCP servers." A person with real MCP experience can say which of the three building blocks fits a need, and why. This lesson gives you that answer.

**In real systems**

An MCP server offers three building blocks: tools, resources and prompts. In 5.3 you built tools. If tools are the only block you know, you will turn everything into a tool, including plain data and reusable instructions. That works, but it hands every decision to the model. Resources and prompts let the application and the user make some of those decisions instead. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))

Lab 5 asks for a ticketing server with tools, resources and prompts. This lesson uses the same mock ticketing data, so you can reuse your work there.

---

## 2. Prerequisites

You need one earlier topic.

- **5.3 Build an MCP server that offers tools.** You must have a working server with at least one tool over the mock ticketing data, know how to start it, and know how to open it in the MCP Inspector.

5.3 itself rests on 5.1 (host, client, server, the message flow) and 5.2 (connecting a server). This lesson uses those words without explaining them again.

**Check your SDK version first.** This lesson uses the version 2 import style, `from mcp.server import MCPServer`. Older (version 1) tutorials use `FastMCP`. If your 5.3 server uses `FastMCP`, check which `mcp` version you installed before you copy code from this lesson. ([python-sdk on GitHub](https://github.com/modelcontextprotocol/python-sdk))

The brief could not check which style the 5.3 lesson uses, because that lesson did not exist when this one was written.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Three building blocks, three deciders

The simplest way to tell the three blocks apart is to ask one question: **who decides when it is used?**

| Block | What it is | Who decides when it is used |
|---|---|---|
| Tool | A function the model can call | The **model** |
| Resource | Passive, read-only data for context | The **application** (the host) |
| Prompt | A pre-built instruction template | The **user** |

Source: [server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts)

The Python SDK Resources page puts it in two short lines: "A tool is something the model decides to call. A resource is something the application decides to load." ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))

And for prompts: "Tools are for the model." Prompts are picked by the user. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))

### 3.2 What a resource is

A **resource** is a piece of read-only data that the server offers, so that it can be put into the model's context. Reading a resource does not perform an action. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))

Resources are **application-driven**. That means the host application decides how to bring them into the conversation. It might show a picker, offer a search box, or include a resource automatically using its own rules or the model's choice. The protocol does not demand any one of these. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))

### 3.3 URIs: how a resource is named

Each resource is identified by a **URI**. A URI (Uniform Resource Identifier) is a text address in a standard format, defined by a standard called RFC 3986. A web address is one kind of URI. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources)) An example of a resource URI is `file:///path/to/document.md`. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))

A resource can also declare a **MIME type**. A MIME type is a short label that says what kind of content something is, such as `text/plain` for plain text or `application/json` for JSON. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))

### 3.4 Direct resources and resource templates

There are two ways a server can offer resources. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))

- A **direct resource** has one fixed URI. Example: `calendar://events/2027-06`.
- A **resource template** has a URI with blanks to fill in. Example: `travel://activities/{city}/{category}`. One template stands for many resources. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts)) Templates follow a standard called RFC 6570 (URI templates). ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))

In our ticketing server, "the queue summary" is one thing, so it is a direct resource. "A ticket" is many things, one per ticket ID, so it is a template.

### 3.5 What a prompt is

A **prompt**, in MCP, is a pre-built instruction template that the server offers. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))

Be careful with the word. In topic 1.9 a "prompt" meant any text you send to a model. Here it means one named, reusable template with blanks, stored on the server.

Prompts are **user-controlled**. They are exposed so that the user can pick one on purpose, for example as a slash command or a button in the host's menu. This describes who decides *when* a prompt is used. It does not describe who writes it. The server defines the content. ([spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts), [py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))

When the user picks a prompt, the server fills in the template and returns a list of messages. Those messages enter the conversation. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))

### 3.6 Prompt arguments

A prompt can take **arguments**: the values that fill its blanks. Each argument has a `name`, a `description` and a `required` flag. ([spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))

Two facts differ from tools.

- **Arguments have no types.** Every value is sent as a string. So use the `description` to say what format you expect. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))
- **Arguments are optional unless `required` is `true`.** ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))

### 3.7 Capabilities

A **capability** is a feature that a server announces to the client when they connect. A server that supports resources MUST declare the `resources` capability. A server that supports prompts declares the `prompts` capability. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources), [spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))

The `resources` capability has two optional flags. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))

- `listChanged` — the server sends a notification when its list of resources changes.
- `subscribe` — the server sends notifications when one particular resource is updated.

A server with neither flag may declare just `"resources": {}`. The `prompts` capability has an optional `listChanged` flag too. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources), [spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))

### 3.8 The decision rule

This rule is the **content team's own summary** of the control table in 3.1. It is not a quote from the docs.

1. Does it perform an action or have a side effect? Or must the model decide for itself when to fetch it? Use a **tool**.
2. Is it read-only data that the application or the user should attach as context? Use a **resource**.
3. Is it a reusable workflow that the user starts on purpose? Use a **prompt**.

A **side effect** is any change the function makes outside itself, such as writing a record or sending a message.

Applied to the ticketing server:

| Need | Block | Why |
|---|---|---|
| Close a ticket | Tool | It changes data. |
| The text of ticket T-1001, attached to the conversation | Resource (template) | Read-only data, one per ID. |
| Live counts for the queue | Resource (direct) | Read-only data, one fixed thing. |
| "Triage this ticket" as a menu entry | Prompt | A reusable workflow the user starts. |

### 3.9 Completions: suggestions for arguments (added 2026-11, deepening)

**Completion** is autocomplete for the arguments of **prompts** and **resource templates**. It is not offered for tool arguments. The spec compares it to code completion in an editor: a dropdown that narrows as you type. ([spec-completion](https://modelcontextprotocol.io/specification/latest/server/utilities/completion))

- A server that supports it MUST declare `"capabilities": {"completions": {}}`. ([spec-completion](https://modelcontextprotocol.io/specification/latest/server/utilities/completion))
- The client sends `completion/complete`. Its `params` hold three things. `ref` says what is being completed. `argument` has the `name` and the `value` typed so far. Optional `context.arguments` holds the arguments already filled in, so a later argument can depend on an earlier one. ([spec-completion](https://modelcontextprotocol.io/specification/latest/server/utilities/completion))
- `ref` has two forms: `{"type": "ref/prompt", "name": "code_review"}` and `{"type": "ref/resource", "uri": "file:///{path}"}` (a URI or a URI template). ([spec-completion](https://modelcontextprotocol.io/specification/latest/server/utilities/completion))
- The reply is `result.completion` = `{"values": [...], "total": 10, "hasMore": true}`. At most **100** values per response. `total` and `hasMore` are optional. Rank values by relevance. ([spec-completion](https://modelcontextprotocol.io/specification/latest/server/utilities/completion))

Spec example: argument `language` with value `py` returns `["python", "pytorch", "pyside"]`. A second request for `framework` with value `fla` and `context.arguments = {"language": "python"}` returns `["flask"]`. ([spec-completion](https://modelcontextprotocol.io/specification/latest/server/utilities/completion))

Errors (SHOULD): `-32601` method not found (capability not supported); `-32602` invalid prompt name or missing required arguments; `-32603` internal error. ([spec-completion](https://modelcontextprotocol.io/specification/latest/server/utilities/completion))

Duties. Servers MUST validate all completion inputs, rate limit, control access to sensitive suggestions, and prevent information disclosure through completions. Servers SHOULD sort by relevance and use fuzzy matching where it fits. Clients SHOULD debounce rapid requests and cache results. ([spec-completion](https://modelcontextprotocol.io/specification/latest/server/utilities/completion)) Our reading, not a quote: suggestions are a data-disclosure surface. A ticket-ID dropdown can leak IDs the caller may not read, so filter by the caller, not only by prefix.

### 3.10 Change notifications and subscriptions (added 2026-11, deepening)

Resource data changes over time. This section covers spec 2026-07-28 only. Older spec versions used a `resources/subscribe` request instead. Check your client's protocol version before you debug "no notifications". ([spec-subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions))

- `subscriptions/listen` opens a long-lived stream of notifications from server to client. It "replaces the former `resources/subscribe` RPC and the HTTP GET endpoint". The request carries a `notifications` filter. The server MUST NOT send types the client did not ask for. ([spec-subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions))
- Filter fields, all optional (omitted means not subscribed): `toolsListChanged` (bool), `promptsListChanged` (bool), `resourcesListChanged` (bool) and `resourceSubscriptions` (array of URI strings, for `notifications/resources/updated`). ([spec-subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions))
- The capability flags tie in. `subscribe` means the server supports per-resource updates requested through `resourceSubscriptions`. `listChanged` means the server sends list-change notifications to clients whose stream set `resourcesListChanged: true`. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))
- `notifications/resources/updated` carries only `params.uri`. It is a cue, not the content. The client then calls `resources/read`. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))

### 3.11 Binary resources and embedded content (added 2026-11, deepening)

- **Blob.** Binary data goes in `blob` as base64 text, in place of `text`: `{"uri":"file:///example.png","mimeType":"image/png","blob":"base64-encoded-data"}`. Binary data MUST be properly encoded. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))
- **Prompt content types.** `text`, `image` (base64 `data` plus `mimeType`), `audio` (same shape), `resource_link` and embedded `resource`. All accept optional annotations. ([spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))
- **`resource_link` vs embedded `resource`.** A `resource_link` (`type`, `uri`, `name`, `description`, `mimeType`) is only an address. The client fetches the contents itself. An embedded resource is `{"type":"resource","resource":{"uri":...,"mimeType":...,"text" or "blob"}}`. It carries the contents inside the message, and MUST include a valid URI, the MIME type, and text or a base64 blob. ([spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))
- **Tool results can return the same two types.** A `resource_link` from a tool is "a URI that can be subscribed to or fetched by the client". It is NOT guaranteed to appear in `resources/list`. Servers that return embedded resources SHOULD implement the `resources` capability. ([spec-tools](https://modelcontextprotocol.io/specification/latest/server/tools))

### 3.12 Pagination, caching hints and size (added 2026-11, deepening)

- **Pagination.** `resources/list`, `resources/templates/list`, `prompts/list` and `tools/list` are paginated with an opaque cursor. A result may include `nextCursor`. The next request passes `params.cursor`. The server picks the page size, and clients MUST NOT assume a fixed size. Clients MUST treat cursors as opaque. A missing `nextCursor` means the end. An empty string is a valid cursor and is NOT the end. An invalid cursor SHOULD give `-32602`. ([spec-pagination](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination))
- **Cache hints (spec 2026-07-28).** Servers MUST put `ttlMs` and `cacheScope` on complete results of `server/discover`, `tools/list`, `prompts/list`, `resources/list`, `resources/templates/list` and `resources/read`. ([spec-caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching))
  - `ttlMs`: integer milliseconds the client MAY treat the result as fresh, like HTTP `max-age`. It must be `>= 0`. `0` means immediately stale. Absent or negative is treated as `0`. It is a hint, not a guarantee, and not a polling interval.
  - `cacheScope`: `"public"` means no user-specific data, so any client or shared proxy may cache it for any user. `"private"` means reuse only within the same authorization context. The spec suggests `public` for lists that are the same for everyone and `private` for `resources/read` results that depend on the signed-in user. Servers MUST NOT rely on `cacheScope` alone for access control.
  - The cache key is the method plus the parameters that change the result (`uri` for a read, `cursor` for a list). Each page is cached on its own. All pages of one list MUST share one `cacheScope`. A `notifications/resources/updated` for a cached resource invalidates it at once.
  - Spec examples: `resources/list` with `"ttlMs": 300000, "cacheScope": "public"`; `resources/read` with `"ttlMs": 60000, "cacheScope": "private"`. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))
- **Size.** A resource definition has an optional `size` field in bytes. No spec page or Python SDK page that was opened states a maximum resource size. Pagination is the documented way to bound a list. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources)) Could not verify: any server-side size limit, and how to set `ttlMs` or `cacheScope` from the Python SDK (the pagination page does not mention them).

### 3.13 Who may see what (added 2026-11, deepening)

The resource list MAY vary with the authorization on the request, for example only what the caller's scopes allow. It MUST NOT vary per connection or as a side effect of other requests. The same wording applies to prompts and tools. Servers SHOULD check resource permissions before operations. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant P as User
    participant H as Host and its MCP client
    participant S as Your MCP server
    participant M as Model

    Note over H,S: Resource flow (the application decides)
    H->>S: resources/list and resources/templates/list
    S-->>H: definitions only (no function runs)
    H->>S: resources/read with a URI
    Note over S: your resource function runs now
    S-->>H: contents (text or blob)
    H->>M: contents added to the context

    Note over P,S: Prompt flow (the user decides)
    H->>S: prompts/list
    S-->>H: prompt names and their arguments
    P->>H: picks a prompt, fills in the arguments
    H->>S: prompts/get with name and arguments
    Note over S: your prompt function runs now
    S-->>H: an array of messages
    H->>M: messages enter the conversation
    M-->>P: reply
```

The messages are **JSON-RPC** messages, the request-and-reply format MCP uses on the wire. Each request names a `method`, such as `resources/read`.

### The resource methods

| Method | What it does |
|---|---|
| `resources/list` | Lists direct resources. |
| `resources/templates/list` | Lists resource templates. |
| `resources/read` | Returns the contents of one resource. |
| `completion/complete` | Suggests values for a template's parameters. |
| `subscriptions/listen` | Watches for changes. |

Source: [server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts)

### The prompt methods

| Method | What it does |
|---|---|
| `prompts/list` | Lets the client discover prompts and their arguments. |
| `prompts/get` | Returns an array of prompt messages. |

Source: [spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts)

### Resource flow, step by step

1. **The server declares the `resources` capability** when the client connects. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))
2. **The client lists what exists.** `resources/list` returns direct resources. `resources/templates/list` returns templates. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))
3. **The server answers with definitions only.** A resource definition has `uri` and `name`, plus optional `title`, `description`, `icons`, `mimeType`, `annotations` and `size`. A template definition has `uriTemplate` and `name`, plus optional `title`, `description`, `icons`, `mimeType` and `annotations`. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))
4. **Your function has not run yet.** In the Python SDK, the resource function runs only on a read, for the requested URI. Listing does not call it. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))
5. **The application chooses a resource.** How it chooses is up to the host: a picker, a search, or automatic inclusion. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))
6. **The client sends `resources/read`** with the URI. For a template, the blanks are filled in first.
7. **Your function runs and the server replies with `contents`.** This is an array. Each item has `uri`, `mimeType`, and either `text` (text content) or `blob` (binary data encoded as base64 text). A server MAY return several items for one read. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))
8. **If the resource does not exist, the server returns an error.** It MUST return JSON-RPC error `-32602` (Invalid Params), for example with the message "Resource not found" and the URI in `data.uri`. It MUST NOT return an empty `contents` array for a resource that does not exist. Internal errors SHOULD be `-32603`. Clients SHOULD also accept the older code `-32002`. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))

### Prompt flow, step by step

1. **The server declares the `prompts` capability.** ([spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))
2. **The client sends `prompts/list`.** Each prompt definition has `name`, plus optional `title`, `description`, `icons` and `arguments`. ([spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))
3. **The user picks a prompt** from a client menu, such as a slash command or a button, and supplies the arguments. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))
4. **The client sends `prompts/get`** with the prompt `name` and the `arguments`. The request looks like this, from the spec:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "prompts/get",
  "params": {
    "name": "code_review",
    "arguments": {
      "code": "def hello():\n    print('world')"
    }
  }
}
```

Learning prototype. Message shape copied unchanged from the spec, not a script. The spec page notes that it leaves out the required `_meta` fields to keep the example short. Source: [spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts)

Not run by the content team — you will run and verify it in the lab.

5. **The server checks the request.** An invalid prompt name gives error `-32602`. Missing required arguments give `-32602`. Internal errors give `-32603`. Servers SHOULD validate prompt arguments. ([spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))
6. **Your prompt function runs and returns messages.** Each message, called a `PromptMessage`, has a `role` (`"user"` or `"assistant"`) and a `content`. ([spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))
7. **The messages enter the conversation**, and the model replies to them. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))

### What a prompt message can contain

The `content` of a `PromptMessage` is one of five types. ([spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))

- `text` — ordinary text.
- `image` — an image.
- `audio` — audio.
- `resource_link` — a URI that the client can fetch.
- `resource` — an **embedded resource**: the content of a resource placed inside the message. It has `type: "resource"` and a `resource` holding `uri`, `mimeType`, and `text` or `blob`.

The last two are where prompts and resources meet. A prompt can point at a resource, or carry one.

### Completion flow, step by step (added 2026-11, deepening)

1. The server declares `completions`. (Python SDK: registering a handler does this for you. ([py-completions](https://py.sdk.modelcontextprotocol.io/servers/completions/)))
2. The user starts typing an argument in the host's form.
3. The client sends `completion/complete` with `ref`, `argument` (`name`, `value`) and, if known, `context.arguments`. The client SHOULD debounce, so it does not send one request per keystroke. ([spec-completion](https://modelcontextprotocol.io/specification/latest/server/utilities/completion))
4. The server validates the input, filters and ranks, and returns at most 100 `values`.
5. If the capability is missing, the server returns `-32601`. ([spec-completion](https://modelcontextprotocol.io/specification/latest/server/utilities/completion)) The Python SDK page says that with no handler registered the request fails with "Method not found". ([py-completions](https://py.sdk.modelcontextprotocol.io/servers/completions/))

### Subscription flow, step by step (added 2026-11, deepening)

Source for all steps: [spec-subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions) unless noted.

1. The client sends `subscriptions/listen` with a `notifications` filter. The JSON below is a compact version of the spec's three messages. The spec's real request also carries required `_meta` fields (`protocolVersion`, `clientInfo`, `clientCapabilities`), left out here.

```json
{"jsonrpc":"2.0","id":1,"method":"subscriptions/listen","params":{"notifications":{"toolsListChanged":true,"resourceSubscriptions":["file:///project/config.json"]}}}
```

```json
{"jsonrpc":"2.0","method":"notifications/subscriptions/acknowledged","params":{"_meta":{"io.modelcontextprotocol/subscriptionId":1},"notifications":{"toolsListChanged":true,"resourceSubscriptions":["file:///project/config.json"]}}}
```

```json
{"jsonrpc":"2.0","method":"notifications/resources/updated","params":{"_meta":{"io.modelcontextprotocol/subscriptionId":1},"uri":"file:///project/config.json"}}
```

Learning prototype. Wire messages from the spec, whitespace compacted, `_meta` block dropped from the request.

Not run by the content team — you will run and verify it in the lab.

2. The server MUST send `notifications/subscriptions/acknowledged` first, with the subscription id in `_meta`. It MUST NOT send any notification before it. Its `notifications` field lists the subset the server will honour. Unsupported types are left out, and the client SHOULD compare this with what it asked for.
3. Every notification on the stream carries `io.modelcontextprotocol/subscriptionId` in `_meta`. The value is the JSON-RPC id of the listen request (here `1`). A client MAY hold several subscriptions. On stdio it MUST use this field to tell them apart.
4. When the data changes, the server sends `notifications/resources/updated` with the `uri`. The client re-reads with `resources/read`.
5. The client ends the subscription by closing the SSE stream (HTTP) or sending `notifications/cancelled` with the listen request id (stdio). The server SHOULD finish with a successful response (`"resultType":"complete"`). A transport that closes without it signals an unexpected disconnect, and the client MAY reconnect. On stdio the client MUST send `subscriptions/listen` again after reconnecting, because the server keeps no subscription state.

### Paging and caching, step by step (added 2026-11, deepening)

1. The client calls `resources/list`. The server returns one page and maybe `nextCursor`.
2. The client repeats with `params.cursor` set to that value, until `nextCursor` is missing. An empty-string cursor is not the end. ([spec-pagination](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination))
3. Each page has its own `ttlMs` and a shared `cacheScope`. There is no consistency across pages, so duplicates or gaps are possible. On an invalid cursor the client SHOULD discard cached pages and start again. ([spec-caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching))

---

## 5. Small working example

The example adds two resources and one prompt to the ticketing server. It is one file, shown in two parts. Put Part 2 directly below Part 1.

**If your 5.3 server works**, add the decorated functions to it and use your own ticket data instead of the `TICKETS` dictionary below. **If it does not**, Part 1 is a fallback starter: it holds its own tiny in-memory ticket data. Add this run block at the bottom of the file. It is carried over from the 5.3 sources (the build-server page), not from the 5.4 SDK pages. ([build-server](https://modelcontextprotocol.io/docs/develop/build-server))

```python
if __name__ == "__main__":
    mcp.run(transport="stdio")
```

Not run by the content team — you will run and verify it in the lab.

### Part 1 — resources (learning prototype)

```python
from mcp.server import MCPServer

mcp = MCPServer("Ticketing")

TICKETS = {
    "T-1001": {"title": "Login page times out", "status": "open"},
    "T-1002": {"title": "Invoice total is wrong", "status": "open"},
    "T-1003": {"title": "Typo on help page", "status": "closed"},
}

@mcp.resource("tickets://{ticket_id}/detail")
def get_ticket_detail(ticket_id: str) -> str:
    """One ticket's title and status."""
    ticket = TICKETS[ticket_id]  # known weakness: see below
    return f"Ticket {ticket_id}: {ticket['title']} (status: {ticket['status']})"

@mcp.resource("stats://queue", mime_type="application/json")
def queue_stats() -> dict[str, int]:
    """Live counts for the ticket queue."""
    open_count = sum(1 for t in TICKETS.values() if t["status"] == "open")
    return {"open": open_count, "total": len(TICKETS)}
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the reference sample on the Python SDK resources page. That sample has a bookshop server with `users://{user_id}/profile` (a template) and `stats://catalog` (a direct JSON resource). What we changed: the server name, the URIs, the function names and the returned data, to match the ticketing data. We added the `TICKETS` dictionary and the lookup. We left out the sample's `config://app` resource. Source: [py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/)

**What each important part does**

- `MCPServer("Ticketing")` creates the server object, as in 5.3. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))
- `@mcp.resource(uri, ...)` registers a resource. The URI is the first argument. The resource's name defaults to the function name, and its description defaults to the docstring. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))
- `"tickets://{ticket_id}/detail"` has a `{placeholder}` segment, so it is a **template**. A URI with no placeholder, like `"stats://queue"`, is a direct resource. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))
- The placeholder name `ticket_id` matches the function parameter `ticket_id`. It must. If they differ, the server fails when the file is imported, with an error like `ValueError: Mismatch between URI parameters {'user_id'} and function parameters {'user'}`. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))
- `{ticket_id}` matches one segment and stops at a `/`. Other forms exist: `{+name}` keeps slashes, `{?a,b}` reads query values, `{/name*}` gives a list of segments, and `{.ext}` matches an extension. A type annotation converts the value, for example `order_id: int`. ([py-uri-templates](https://py.sdk.modelcontextprotocol.io/servers/uri-templates/))
- `get_ticket_detail` returns a `str`, so it is sent as text. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))
- `queue_stats` returns a `dict`. Lists, dicts, Pydantic models and dataclasses are turned into JSON text. (A Pydantic model is a Python class that validates data against type hints. A dataclass is a Python class that stores fields, made with `@dataclass`.) A `bytes` value becomes a base64 blob. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))
- `mime_type="application/json"` is set by hand. The default is `text/plain`, and the SDK does NOT work it out from the return value. Without this argument, the JSON text would be labelled as plain text. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))
- Neither function changes anything. That is deliberate. Content team's advice, not from the docs: keep resource functions free of side effects, because a read may be repeated or cached.

**Known weakness, left in on purpose.** `TICKETS[ticket_id]` raises a plain `KeyError` for an unknown ID. In the SDK, an unexpected exception returns a generic `-32603` error. But the spec says a missing resource MUST return `-32602`. The SDK has an exception for this, `ResourceNotFoundError`, which returns `-32602`. Its import is `from mcp.server.mcpserver.exceptions import ResourceNotFoundError` (verified on the URI templates page; your SDK version may differ). It is not used in this example. Fixing this is part of the lab. ([py-uri-templates](https://py.sdk.modelcontextprotocol.io/servers/uri-templates/), [spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))

### Part 2 — a prompt (learning prototype)

```python
from mcp.server.mcpserver.prompts.base import AssistantMessage, Message, UserMessage

@mcp.prompt()
def triage_ticket(ticket_id: str, focus: str = "priority") -> list[Message]:
    """Start triage of one ticket. ticket_id looks like T-1001."""
    return [
        UserMessage(f"Please triage ticket {ticket_id}."),
        UserMessage(f"Focus on: {focus}. Give a priority and one next step."),
        AssistantMessage("I'll triage that ticket. First, the facts I have:"),
    ]
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the `debug_error` prompt in the SDK's prompt tutorial file. What we changed: the function name, the arguments (we added a second one with a default) and the message text. The import line and the three-message shape are from the original. The import is placed in the middle of the file here only because the example is shown in two parts; move it to the top in your own file. Source: [tutorial002.py](https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/docs_src/prompts/tutorial002.py), the file the [py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/) page includes.

**What each important part does**

- `@mcp.prompt()` registers the function as a prompt. The prompt's name is the function name, and its description is the docstring. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))
- The function's parameters become the prompt's arguments. `ticket_id` has no default, so it is **required**. `focus` has a default, so it is **optional**. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))
- Both arguments are `str`. Prompt argument values are always sent as strings, so the docstring says what a ticket ID looks like. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))
- The return type is `list[Message]`, built from `UserMessage` and `AssistantMessage`. A simpler prompt can return a plain `str`, which becomes one user message. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))
- The final `AssistantMessage` is pre-filled text in the assistant's voice. It steers the next reply. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))
- Two more options exist that the example does not use. `title=` on the decorator sets a display name for the user interface. `Annotated[str, Field(description=...)]` gives one argument its own description. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))
- To attach a document to a prompt, wrap an `EmbeddedResource` around `TextResourceContents`, both from `mcp.types`. Part 4 below shows the code. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))
- Import note (added 2026-11, deepening): this part imports the message classes from `mcp.server.mcpserver.prompts.base`. The SDK prompts page also shows `from mcp.server.mcpserver import Message, UserMessage`. Both appear in official docs. Check against your installed version. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))

**What happens when an argument is missing.** If a required argument is absent, the request fails before your function runs. It fails as JSON-RPC error `-32602`, raised as `MCPError`. There is no tool-style error result, because no model is in the loop to read one. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))

### Part 3 — a binary (blob) resource (added 2026-11, deepening; learning prototype)

```python
import base64

from mcp.server import MCPServer

mcp = MCPServer("Bookshop")


@mcp.resource("covers://placeholder", mime_type="image/gif")
def placeholder_cover() -> bytes:
    """A 1x1 transparent GIF, shown when a book has no cover."""
    return base64.b64decode("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7")
```

Not run by the content team — you will run and verify it in the lab.

Taken unchanged from the SDK's resources tutorial file, trimmed to the one blob resource ([tutorial003.py](https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/docs_src/resources/tutorial003.py)). Notes:

- The function returns `bytes`, so the SDK sends a base64 `blob` (`BlobResourceContents`) instead of `text`. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))
- You set `mime_type` yourself. It defaults to `text/plain` and is never inferred. A GIF labelled `text/plain` is a bug. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))
- For the ticketing server, a ticket screenshot is the same shape: return the image bytes and set `image/png`.

### Part 4 — a prompt that carries a resource (added 2026-11, deepening; learning prototype)

```python
from pathlib import Path

from mcp.server import MCPServer
from mcp.server.mcpserver import Message, UserMessage
from mcp.types import EmbeddedResource, TextResourceContents

mcp = MCPServer("Code Helper")

STYLE_GUIDE_FILE = Path(__file__).parent / "style-guide.md"

@mcp.resource("style://python", mime_type="text/markdown")
def style_guide() -> str:
    """The team's Python style guide."""
    return STYLE_GUIDE_FILE.read_text(encoding="utf-8")

@mcp.prompt()
def review_code(code: str) -> list[Message]:
    """Review a piece of code against the team style guide."""
    guide = TextResourceContents(uri="style://python", mime_type="text/markdown", text=style_guide())
    return [
        UserMessage(EmbeddedResource(resource=guide)),
        UserMessage(f"Review this code against the style guide above:\n\n{code}"),
    ]
```

Not run by the content team — you will run and verify it in the lab.

From the SDK prompts page, with the comment on `STYLE_GUIDE_FILE` removed ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/)). You need a `style-guide.md` file next to the script. Notes:

- The same text is both a resource (the user or app can attach it alone) and the content of a prompt message (it travels with the prompt). The prompt calls the resource function directly to get the text.
- `EmbeddedResource` puts the contents in the message. Compare a `resource_link`, which only gives the address.
- For binary content, use `BlobResourceContents` with a base64 `blob`. `UserMessage` and `AssistantMessage` also accept `Image` or `Audio` helpers, with the MIME type guessed from the file extension. Prompt arguments are strings, so an image must come from the server, not from the user. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))

### Part 5 — completions (added 2026-11, deepening; learning prototype)

```python
from mcp.server import MCPServer
from mcp.types import Completion, CompletionArgument, CompletionContext, PromptReference, ResourceTemplateReference

mcp = MCPServer("GitHub Explorer")

LANGUAGES = ["go", "javascript", "python", "rust", "typescript"]
REPOS_BY_OWNER = {
    "modelcontextprotocol": ["python-sdk", "typescript-sdk", "inspector"],
    "pydantic": ["pydantic", "pydantic-ai", "logfire"],
}

@mcp.resource("github://repos/{owner}/{repo}")
def github_repo(owner: str, repo: str) -> str:
    """A GitHub repository."""
    return f"Repository: {owner}/{repo}"

@mcp.prompt()
def review_code(language: str, code: str) -> str:
    """Review a snippet of code."""
    return f"Review this {language} code:\n{code}"

@mcp.completion()
async def handle_completion(
    ref: PromptReference | ResourceTemplateReference,
    argument: CompletionArgument,
    context: CompletionContext | None,
) -> Completion | None:
    if isinstance(ref, PromptReference) and argument.name == "language":
        return Completion(values=[l for l in LANGUAGES if l.startswith(argument.value)])
    if isinstance(ref, ResourceTemplateReference) and argument.name == "repo":
        if context is None or context.arguments is None:
            return None
        repos = REPOS_BY_OWNER.get(context.arguments.get("owner", ""), [])
        return Completion(values=[r for r in repos if r.startswith(argument.value)])
    return None
```

Not run by the content team — you will run and verify it in the lab.

From the SDK completions page; only the loop variable names were shortened (`lang` to `l`, `repo` to `r`) ([py-completions](https://py.sdk.modelcontextprotocol.io/servers/completions/)). Notes:

- There is one handler per server, set with `@mcp.completion()`. It MUST be `async def` with the signature `(ref, argument, context) -> Completion | None`.
- `ref` is a `PromptReference` or a `ResourceTemplateReference`. Tell them apart with `isinstance`.
- **The SDK does not filter by `argument.value`. Your handler must.** That is what `startswith(argument.value)` does here.
- Returning `None` becomes an empty list, never an error. An argument the handler does not know also gives an empty list.
- `context.arguments` is a dict of already-filled arguments (or `None`). Here the `repo` list depends on the `owner` the user already chose.
- `Completion(values=[...])` also takes `total=` and `has_more=`. The page states no limit on the number of values. The spec says 100.
- Registering the handler declares the `completions` capability automatically.
- To test in memory, call `client.complete(ref=PromptReference(name=...), argument={"name": ..., "value": ...})`. For templates use `ref=ResourceTemplateReference(uri=...)`. Pass `context_arguments=` for resolved values and read `result.completion.values`.

(All from [py-completions](https://py.sdk.modelcontextprotocol.io/servers/completions/).)

### Part 6 — telling clients about changes (added 2026-11, deepening)

On the Python server side, `MCPServer` serves `subscriptions/listen` for you. Inside a handler (a tool, for example) you publish a change. The two lines below are the API names from the SDK page. They are fragments, not a full file, and not copied from a complete sample. ([py-subscriptions](https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/))

```python
# inside a handler that has a Context parameter named ctx
await ctx.notify_resource_updated("board://sprint")
# siblings: ctx.notify_tools_changed(), ctx.notify_prompts_changed(), ctx.notify_resources_changed()
```

Learning prototype (fragment).

Not run by the content team — you will run and verify it in the lab.

- Annotate a handler parameter with `Context` and the SDK injects it. The parameter name does not matter. ([py-context](https://py.sdk.modelcontextprotocol.io/handlers/context/))
- Publishing with no subscribers does nothing. It is not an error.
- On the client, `async with client.listen(tools_list_changed=True, resource_subscriptions=[BOARD]) as sub:` yields events such as `ResourceUpdated` and `ToolsListChanged` (from `mcp.client.subscriptions`). For prompts, `client.listen(prompts_list_changed=True)` yields `PromptsListChanged`. ([py-subscriptions](https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/), [py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))
- **Prompts that change at run time.** Use `mcp.add_prompt(...)` and `mcp.remove_prompt(...)`. Adding a name that exists does not replace it, so remove first. Then call both `await ctx.notify_prompts_changed()` (for clients on 2026-07-28 listening on a stream) and `await ctx.session.send_prompt_list_changed()` (for a calling client on an older protocol version). Each does nothing if no one listens. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))

Limits of the Python implementation ([py-subscriptions](https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/)):

- URI matching is exact. A subscription to `board://sprint` does not match `board://sprint/tasks/1`.
- A stream is not a replay log. Events published while the client was disconnected are dropped. Re-listen, then re-read.
- The default `InMemorySubscriptionBus` lives in one process. Behind a load balancer, a publish on one replica does not reach a stream on another, and nothing fails. Implement `SubscriptionBus` (`publish`, `subscribe`) and pass `MCPServer("...", subscriptions=bus)`.
- `subscriptions=False` advertises no change notifications, and `subscriptions/listen` returns "Method not found".

**Pagination in Python needs the low-level `Server`, not `MCPServer`.** Handlers go to the constructor, for example `Server("Bookshop", on_list_resources=list_books)`. The handler gets `PaginatedRequestParams | None` and returns `ListResourcesResult(resources=page, next_cursor=...)`. Matching hooks: `on_list_tools`, `on_list_prompts`, `on_list_resource_templates`. The client loops with `client.list_resources(cursor=cursor)` until `next_cursor is None`. In the page's example, an invented cursor makes the handler fail and the client sees `MCPError(-32603, 'Internal server error', None)`. The spec says an invalid cursor SHOULD be `-32602`, so check this in your own server. Serve with `uvicorn server:app --port 8000`; connect at `http://localhost:8000/mcp`. ([py-pagination](https://py.sdk.modelcontextprotocol.io/advanced/pagination/)) That page has no content on `ttlMs` or `cacheScope`.

### Try it in the Inspector

`uv` is the Python package and project tool used for `uv add` and `uv run`. Run `uv run mcp dev server.py`. This opens the MCP Inspector. The Prompts tab builds a form from the prompt's arguments. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))

Setup, if you start from an empty folder: install with `uv add "mcp[cli]"` or `pip install "mcp[cli]"`. The `cli` extra adds the `mcp` command. Use Python 3.11 or later. The GitHub README says 3.11+ and the PyPI page says 3.10+; the two disagree, so 3.11+ is the safe choice. ([python-sdk on GitHub](https://github.com/modelcontextprotocol/python-sdk), [PyPI](https://pypi.org/project/mcp/))

---

## 6. Real-world use

A production server keeps the same decorators. The differences are in what surrounds them.

**Security of resource URIs**

A template takes text from outside and uses it to find data. That is an attack surface. The spec is firm here. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))

- Servers MUST validate all resource URIs.
- Servers MUST sanitize file paths to prevent **directory traversal** when serving `file://` resources. Directory traversal is a request that uses path parts such as `..` to climb out of the allowed folder and read some other file.
- Access controls SHOULD be implemented for sensitive resources.

The Python SDK helps in two ways. ([py-uri-templates](https://py.sdk.modelcontextprotocol.io/servers/uri-templates/))

- By default it rejects decoded template values that contain `..` path components, that are absolute paths (including Windows UNC and drive-relative paths), or that contain a null byte.
- These checks run on the decoded value, so encoded variants such as `..%2Fetc` are also caught. The client sees `-32602` both for a rejected value and for a URI that matches no template. ([py-uri-templates](https://py.sdk.modelcontextprotocol.io/servers/uri-templates/))
- `safe_join(DOCS_ROOT, path)` is the containment boundary when you serve files from a folder. It also catches escapes through symlinks. (A symlink is a file that points to another path.) Its import is `from mcp.shared.path_security import safe_join`, verified on the URI templates page; your SDK version may differ.

Content team's advice: test this yourself. Request a template with `..` and with an absolute path, and confirm both are refused with `-32602`. Write down the exact message text you see. Topic 10.2 returns to this.

**Errors**

- A missing resource returns `-32602`, never an empty `contents` array. In the SDK, raise `ResourceNotFoundError` for this. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources), [py-uri-templates](https://py.sdk.modelcontextprotocol.io/servers/uri-templates/))
- Other unexpected exceptions return a generic `-32603`. ([py-uri-templates](https://py.sdk.modelcontextprotocol.io/servers/uri-templates/))
- Prompt arguments are validated by the server. ([spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))

**Annotations: hints for the host**

A resource can carry **annotations**, which are hints that help the host decide what to do with it. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))

- `audience` — an array of `"user"` and/or `"assistant"`: who the content is meant for.
- `priority` — a number from 0.0 to 1.0, where 1 is most important.
- `lastModified` — a timestamp in ISO 8601 format.

**Keeping the client up to date**

If the set of resources changes while the server runs, declare `listChanged` so the client can be told. If single resources change and clients care, declare `subscribe`. In the 2026-07-28 spec, change notifications travel over `subscriptions/listen`. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources), [server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts)) (Added 2026-11, deepening: the message shapes are in section 4, "Subscription flow", and the Python calls in section 5, Part 6.)

Production habits, from the sources above and our own advice:

- Treat `notifications/resources/updated` as "re-read now". Always pair it with a re-read. (Team advice.)
- Plan for dropped events. A stream is not a replay log, so re-read after every reconnect. (The drop is in [py-subscriptions](https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/); the re-read habit is ours.)
- Behind a load balancer, use a shared `SubscriptionBus`. The default bus is per process, and a miss fails silently. ([py-subscriptions](https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/))

**Helping users fill in templates**

`completion/complete` lets the server suggest values for a template's parameters, so a user does not have to guess a valid ticket ID or city name. A server must declare the `completions` capability to offer these suggestions. Suggestions work for prompt arguments too. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts)) (Added 2026-11, deepening: the handler code is in section 5, Part 5. Remember the MUSTs in 3.9: validate inputs, rate limit, and do not leak through suggestions.)

**Who can see and watch what (added 2026-11, deepening)**

- The resource list may differ per caller's authorization, but not per connection ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources)).
- In the Python SDK, by default any caller can watch any published URI, and your read handlers are not consulted. To gate this, register middleware: `MCPServer(..., middleware=[gate_subscriptions])`. It validates `ctx.params` into `SubscriptionsListenRequestParams`, checks each URI against the caller, and raises `MCPError(INVALID_REQUEST, ...)` before `call_next(ctx)`. Use one uniform message that names no URI. The decision holds for the life of the stream, with no per-event recheck, so close the connection if access ends. The access token comes from `from mcp.server.auth.middleware.auth_context import get_access_token`. ([py-subscriptions](https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/)) The full middleware sample was only summarised in the brief, so write it yourself from this description and test it.
- `ctx.headers` are supplied by the client and are "never an identity". Other handles: `ctx.read_resource(uri)`, `ctx.session`, `ctx.request_context.lifespan_context`. ([py-context](https://py.sdk.modelcontextprotocol.io/handlers/context/))
- Caching and identity meet here. If you set `ttlMs` on a user-specific `resources/read` result, use `"private"`. A wrong `"public"` could leak data across users. (The caching page's security section supports this; the rule of thumb is ours.)

**How a host shows resources and prompts (added 2026-11, deepening)**

Verified for Claude Code only, from its MCP page. Other hosts (Claude Desktop, Cursor, VS Code, the Inspector) were not verified. ([claude-code-mcp](https://code.claude.com/docs/en/mcp))

- **Resources.** Type `@` to list resources from all connected servers next to files, with fuzzy search. Reference one with `@server:protocol://resource/path`, for example `Can you analyze @github:issue://123 and suggest a fix?`. Referenced resources are fetched and attached. Claude Code also has tools to list and read MCP resources. With `claude -p`, a resource mention stays plain text.
- MCP Apps UI resources (`ui://` URI or `text/html;profile=mcp-app`) are hidden from `@` suggestions and the list tool. Reading one by URI still works. A `deny` rule on `ReadMcpResourceTool` stops Claude reading any server's resources.
- **Prompts.** Type `/`. Each MCP prompt is listed as `/servername:promptname (MCP)`. `/mcp__servername__promptname` also runs it. Arguments follow the command, split on whitespace, so each argument is one token, for example `/mcp__jira__create_issue login-bug high`. Characters in the server name outside `A-Z a-z 0-9 _ -` become `_`. The result goes straight into the conversation. A server named `anthropic-skills` has its prompts hidden.
- **List changes.** On `list_changed`, an interactive session fetches the updated list. In `-p` mode and the Agent SDK, only the tool list is refreshed. A failed refresh keeps the earlier tools, prompts and resources.
- **Size limits** on that page are for MCP tool output, not documented for resource reads: a warning at 10,000 tokens, a default maximum of 25,000 (`MAX_MCP_OUTPUT_TOKENS`), text over 50,000 characters saved to a file (raise per tool with `_meta["anthropic/maxResultSizeChars"]`, ceiling 500,000), and a single HTTP or SSE response or event over 16 MiB fails. The page's advice is to paginate.
- **Not verified:** whether Claude Code uses `completion/complete` for prompt arguments, or `subscriptions/listen` for resource updates. The page only says that `list_changed` is handled.

**Running over the network**

The same server can run over streamable HTTP with `uv run mcp run server.py --transport streamable-http`. A client then connects with `Client("http://localhost:8000/mcp")`. Topic 5.6 covers remote servers. ([python-sdk on GitHub](https://github.com/modelcontextprotocol/python-sdk))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **The model may never see a resource.** Resources are application-driven. If the host does not attach a resource, the model does not get it. The protocol does not mandate how hosts surface resources. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))
- **Host support varies.** Claude Code's behaviour is now verified (section 6). For other hosts, content team's advice, not from the docs: many hosts surface tools well and resources and prompts less well. Check your own client in the lab before you rely on either.
- **Old clients (added 2026-11, deepening).** Older clients use `resources/subscribe`, and SDK v2 servers speak the 2026-07-28 shape. "No notifications" may simply be a version mismatch. Check the client's protocol version first. (Team advice from the spec note in [spec-subscriptions](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions).)
- **No documented resource size limit (added 2026-11, deepening).** No opened page states a maximum for one read. The only bound on lists is pagination. A large read can still hit the host's limits, such as Claude Code's tool-output limits in section 6. Keep resources small or split them with a template.
- **Cache hints are hints (added 2026-11, deepening).** `ttlMs` is not a guarantee, and `cacheScope` is not access control. ([spec-caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching))
- **Pagination has no cross-page consistency (added 2026-11, deepening).** Duplicates or gaps are possible between pages. ([spec-caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching))
- **Completions leak if unguarded (added 2026-11, deepening).** The SDK does not filter for you, and the spec says to control access to sensitive suggestions. ([spec-completion](https://modelcontextprotocol.io/specification/latest/server/utilities/completion))
- **Prompt arguments are untyped strings.** You cannot ask for an integer or an enum the way a tool's schema can. You can only describe the format. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))
- **Prompt errors have no reader.** A bad prompt request fails as a protocol error. No model is in the loop to read the error and retry, unlike a tool error. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))
- **The MIME type is not inferred.** Forget `mime_type` and your JSON is labelled `text/plain`. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))
- **Recent names.** `MCPServer`, `subscriptions/listen`, `resultType` and `_meta` on requests are new in the 2026-07-28 spec and SDK version 2. Older tutorials will not match. (This topic's `resources.md`; [spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))

**Alternatives and trade-offs**

| Choice | What you gain | What you give up |
|---|---|---|
| Resource instead of a read-only tool | The application or user controls what enters context. The data has a stable address (a URI). | The model cannot fetch it on its own unless the host lets it. |
| Read-only tool instead of a resource | The model decides when to fetch, in any host that supports tools. | The model spends a turn deciding and calling. The user and application have less say. |
| Prompt instead of telling users what to type | One tested wording, picked from a menu, with arguments. | Works only in hosts that show prompts. Untyped arguments. |
| Both a resource and a tool for the same data | Works whether the host or the model does the fetching. | Two things to maintain and keep consistent. |

The left-hand reasoning in this table is the content team's synthesis of the control table in section 3.1 ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts)). The last row follows the team advice that a tool may still be needed when the model must reach data on its own.

**When not to use a resource**

- When reading it would change something. Resources are passive and read-only; an action belongs in a tool. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))
- When the model must decide, mid-task, whether and when to fetch the data. That decision belongs to the model, so it is a tool. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))

**When not to use a prompt**

- When no user is present to pick it. Content team's inference from "user-controlled", not a documented statement: an unattended agent has no one to choose from the menu. (Premise: prompts are user-controlled, [spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))
- When you need the model to trigger the behaviour itself. "Tools are for the model." ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))

---

## 8. Common mistakes

**1. Placeholder name and parameter name do not match**

- *How to spot it:* the server will not start. The import fails with `ValueError: Mismatch between URI parameters {...} and function parameters {...}`.
- *How to fix it:* make every `{placeholder}` in the URI the same as a function parameter name. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))

**2. Expecting the MIME type to follow the return type**

- *How to spot it:* a resource that returns a dict shows as `text/plain` in the Inspector.
- *How to fix it:* pass `mime_type="application/json"` to the decorator. The default is `text/plain` and is not inferred. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))

**3. Returning nothing, or a generic error, for a missing resource**

- *How to spot it:* reading an unknown ticket gives an empty result, or error code `-32603`.
- *How to fix it:* a missing resource MUST give `-32602`, and MUST NOT give an empty `contents` array. In the SDK, raise `ResourceNotFoundError`. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources), [py-uri-templates](https://py.sdk.modelcontextprotocol.io/servers/uri-templates/))

**4. Putting an action in a resource**

- *How to spot it:* a resource function writes, deletes or sends something. Data changes when someone only browsed.
- *How to fix it:* move the action to a tool. Resources are read-only. Keep resource functions free of side effects (team advice), since reads may be repeated or cached. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts))

**5. Thinking the function runs when resources are listed**

- *How to spot it:* you expect a log line or fresh data at list time and see none.
- *How to fix it:* nothing to fix. The function runs only on read, for the requested URI. Listing does not call it. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))

**6. Assuming the model will find a resource by itself**

- *How to spot it:* the resource appears in the Inspector, but in your host the model answers as if the data did not exist.
- *How to fix it:* remember that the application decides. Attach the resource in the host. If the model must fetch the data on its own, offer a tool as well. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources); the tool fallback is team advice)

**7. Treating prompt arguments as typed**

- *How to spot it:* the prompt function does arithmetic or comparisons on an argument and fails, or silently treats `"5"` as text.
- *How to fix it:* every prompt argument arrives as a string. Say the expected format in the description, and convert and check the value inside the function. ([server-concepts](https://modelcontextprotocol.io/docs/learn/server-concepts), [spec-prompts](https://modelcontextprotocol.io/specification/latest/server/prompts))

**8. Expecting a tool-style error from a prompt**

- *How to spot it:* you leave out a required argument and look for an error result the model can read. Instead the whole request fails with `-32602`.
- *How to fix it:* this is correct behaviour. The request fails before your function runs. Give optional arguments a default, and describe required ones clearly. ([py-prompts](https://py.sdk.modelcontextprotocol.io/servers/prompts/))

**9. Trusting a path taken from a URI**

- *How to spot it:* a template value is joined straight onto a folder path and opened.
- *How to fix it:* validate every URI and sanitize file paths. Use `safe_join` as the containment boundary, and test with `..` and an absolute path. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources), [py-uri-templates](https://py.sdk.modelcontextprotocol.io/servers/uri-templates/))

**10. Mixing version 1 and version 2 code**

- *How to spot it:* an import error on `MCPServer`, or a tutorial that uses `FastMCP` while this lesson does not.
- *How to fix it:* check your installed `mcp` version and use one style throughout. The version 2 docs use `MCPServer`. ([python-sdk on GitHub](https://github.com/modelcontextprotocol/python-sdk))

**11. Completion handler that does not filter (added 2026-11, deepening)**

- *How to spot it:* the dropdown shows every value whatever the user types.
- *How to fix it:* the SDK does not filter by `argument.value`. Filter it in your handler, and rank the best matches first. ([py-completions](https://py.sdk.modelcontextprotocol.io/servers/completions/))

**12. Expecting an error from a bad completion request (added 2026-11, deepening)**

- *How to spot it:* a handler returns `None` or an unknown argument and you wait for an error.
- *How to fix it:* in the Python SDK both give an empty list, not an error. With no handler registered, the request fails with "Method not found". ([py-completions](https://py.sdk.modelcontextprotocol.io/servers/completions/))

**13. Treating `notifications/resources/updated` as the new data (added 2026-11, deepening)**

- *How to spot it:* the client shows stale content after an update notice.
- *How to fix it:* the notice carries only the `uri`. Call `resources/read` again. ([spec-resources](https://modelcontextprotocol.io/specification/latest/server/resources))

**14. Subscribing to a parent URI (added 2026-11, deepening)**

- *How to spot it:* you subscribe to `board://sprint` and never hear about `board://sprint/tasks/1`.
- *How to fix it:* URI matching is exact in the Python SDK. Subscribe to each URI you need. ([py-subscriptions](https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/))

**15. Silent loss with several replicas (added 2026-11, deepening)**

- *How to spot it:* updates arrive in testing with one process and vanish behind a load balancer. Nothing errors.
- *How to fix it:* the default `InMemorySubscriptionBus` is per process. Implement a shared `SubscriptionBus` and pass it as `subscriptions=`. ([py-subscriptions](https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/))

**16. Stopping at an empty cursor, or assuming a page size (added 2026-11, deepening)**

- *How to spot it:* a client stops paging early or misses items.
- *How to fix it:* an empty string is a valid cursor, so stop only when `nextCursor` is missing. Never parse or build cursors. ([spec-pagination](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination))

**17. Marking user-specific reads `public` (added 2026-11, deepening)**

- *How to spot it:* a cached `resources/read` result for one user could be served to another.
- *How to fix it:* use `"private"` for results that depend on the user, and do not use `cacheScope` as your access control. ([spec-caching](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching))

**18. Wrong MIME type on a blob (added 2026-11, deepening)**

- *How to spot it:* an image resource is labelled `text/plain`.
- *How to fix it:* set `mime_type` yourself, for example `image/gif`. It is never inferred. ([py-resources](https://py.sdk.modelcontextprotocol.io/servers/resources/))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. For each of the three building blocks, say who decides when it is used. Then take these three needs from a ticketing system and choose a block for each, with your reason: "reopen a ticket", "the text of one ticket, attached to the chat", "a standard way to start triage".
2. A client lists your resources and later reads `tickets://T-9999/detail`, a ticket that does not exist. Walk through what happens: which methods are called, when your function runs and when it does not, and exactly what the server must and must not return.
3. A colleague says: "Prompts are user-controlled, so the user writes them, and a missing argument comes back as an error the model can fix." Find the two mistakes in that sentence and correct each one.

Added 2026-11 (deepening):

4. A client subscribed to `board://sprint` and was disconnected for a minute. Explain what it missed, why, and what it must do after reconnecting. Then say what changes when your server runs on three replicas.
5. Your `completion/complete` handler returns every repo name whatever the user types. Say what the SDK does and does not do for you, and name two duties the spec puts on the server.
6. You set `ttlMs: 60000, cacheScope: "public"` on a `resources/read` result that depends on the signed-in user. Say what can go wrong and what you set instead. Add one thing `cacheScope` cannot do.

When you can answer all of them, go on to this topic's lab, where you build and test the resources and the prompt.

---

## 10. Sources

All taken from this topic's `resources.md`.

Added 2026-11 (deepening):

- MCP spec: Completion — https://modelcontextprotocol.io/specification/latest/server/utilities/completion
- MCP spec: Subscriptions (2026-07-28) — https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions
- MCP spec: Caching (2026-07-28) — https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching
- MCP spec: Pagination (2026-07-28) — https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination
- MCP spec: Tools (resource_link and embedded resource in results) — https://modelcontextprotocol.io/specification/latest/server/tools
- Python SDK: Completions — https://py.sdk.modelcontextprotocol.io/servers/completions/
- Python SDK: Subscriptions — https://py.sdk.modelcontextprotocol.io/handlers/subscriptions/
- Python SDK: Context — https://py.sdk.modelcontextprotocol.io/handlers/context/
- Python SDK: Pagination — https://py.sdk.modelcontextprotocol.io/advanced/pagination/
- Resources tutorial file (blob sample) — https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/docs_src/resources/tutorial003.py
- Claude Code: Connect to MCP servers (resources, prompts, output limits) — https://code.claude.com/docs/en/mcp

- MCP spec: Resources — https://modelcontextprotocol.io/specification/latest/server/resources
- MCP spec: Prompts — https://modelcontextprotocol.io/specification/latest/server/prompts
- Understanding MCP servers — https://modelcontextprotocol.io/docs/learn/server-concepts
- Python SDK: Resources — https://py.sdk.modelcontextprotocol.io/servers/resources/
- Python SDK: Prompts — https://py.sdk.modelcontextprotocol.io/servers/prompts/
- Python SDK: URI templates — https://py.sdk.modelcontextprotocol.io/servers/uri-templates/
- Prompt tutorial file (reference code) — https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/docs_src/prompts/tutorial002.py
- Python SDK on GitHub (setup) — https://github.com/modelcontextprotocol/python-sdk
- `mcp` on PyPI (version 2.3.0, released October 2, 2026) — https://pypi.org/project/mcp/
- Build a server (run block, carried over from 5.3) — https://modelcontextprotocol.io/docs/develop/build-server

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson was run.
- Whether the 5.3 server uses `MCPServer` or `FastMCP`. The 5.3 lesson did not exist when the brief was written.
- The Python version floor: the README says 3.11+, PyPI says 3.10+.
- How Claude Desktop, Cursor, VS Code or the Inspector show resources, prompts, completions and subscriptions. Not opened. (Claude Code is now verified.)
- Whether Claude Code uses `completion/complete` or `subscriptions/listen` for resource updates. Its page does not say.
- A maximum size for one resource read. No opened page states one.
- How to set `ttlMs` and `cacheScope` from the Python SDK. Not found.
- The completion and subscription samples were fetched through a summarising tool and not run. The subscriptions middleware sample was summarised, not copied.
- The import lines for `ResourceNotFoundError` and `safe_join` are verified on the URI templates page, but your installed SDK version may differ.
- What happens when a prompt function itself raises an error. The Python prompts page does not cover it. Record what you observe; the expectation is an error and no messages.
- The `Annotated` / `Field` prompt sample and the JSON outputs on the Python prompts page were only summarised in the brief, not copied.
- The Python client calls for reading a resource or getting a prompt in a test. Not opened.
- The run block for the server. It comes from the 5.3 sources (build-server page), not the 5.4 SDK pages.
- That local building needs no key, account or cost. This is inferred, not stated on any page.
