# 5.3 Build an MCP server that offers tools

**Outcome:** you can build a server that wraps a mock internal API, with input validation and clear errors, and use it from Claude Code.

**Maturity:** the protocol idea and local tool servers that talk over stdio are **Established**. There are official SDKs, a written specification, and a first-party client in Claude Code. The details are **Emerging**: the Python SDK moved to version 2.x and renamed its server class to `MCPServer` (older tutorials use `FastMCP`), and the Claude Code MCP docs change often. Check every name in this lesson against the `mcp` version you install. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server), [PYPI](https://pypi.org/project/mcp/))

**Cost note:** the server is free and runs on your machine. It needs no API key. Using it from Claude Code needs a working Claude Code login, and that usage is billed as described in topic 3.1.

**Keep your code.** Topic 6.2 and Project 1 (7.2) reuse the server you build here.

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools, subagents, skills, slash commands, hooks, and MCP (Model Context Protocol) servers that connect agents to internal systems, APIs, and data sources." This lesson builds exactly that: an MCP server that connects an agent to an internal API.
- **P1** — "Experience building or deploying MCP servers." After this topic you have built one. Deploying comes in 5.6 and 13.7.

**In real systems**

In topic 2.2 you wrote tools inside your own agent program. Only that one program could use them. An MCP server puts the tools in a separate program. Any MCP client can then use them, including Claude Code. You write the tool once and many agents can call it.

A company usually has internal systems that no public server covers: a ticket system, an orders database, a deployment service. Someone has to write the server that wraps them. That is this job.

The MCP specification also puts duties on the server author. A server MUST validate all tool inputs, implement access controls, rate limit tool invocations, and sanitize tool outputs. ([SPEC](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)) This lesson covers the first duty, validation, in depth. The others come in 5.6, 5.7 and 10.2.

---

## 2. Prerequisites

You need four earlier topics.

- **5.2 Using existing MCP servers.** You must be able to connect a server to Claude Code, list what it offers, and find the cause when a connection fails. This lesson uses the same commands on a server you wrote. (5.2 builds on 5.1, so you also know the words host, client, server and transport, and the flow of one tool call.)
- **1.2 Type hints and data models.** You must be able to write type hints and a typed data model that rejects bad input. In this lesson, type hints become the tool's input rules.
- **1.3 JSON and JSON schemas.** You must be able to read a JSON schema. The SDK writes one for each tool, and you need to check it.
- **1.4 Async code.** You must be able to write `async def`, use `await`, and put a timeout on a slow call.

Nothing else is assumed beyond basic Python. You do not need topic 1.5: the mock API in this lesson is plain Python data in memory, so there is no HTTP.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What the server offers

An MCP server can offer three kinds of thing. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))

- **Resources** — file-like data that a client can read.
- **Tools** — functions that the model can call, with user approval.
- **Prompts** — pre-written templates.

This lesson is only about tools. Topic 5.4 covers the other two.

### 3.2 A tool is a decorated function

The Python SDK (the official library, installed as the package `mcp`) gives you a class named `MCPServer`. You create one object from it. Then you mark an ordinary Python function with `@mcp.tool()`. A line that starts with `@` above a function is called a **decorator**: it hands your function to other code, here the server, which registers it as a tool. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server), [PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))

The SDK reads three things from your function and builds the tool definition from them. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))

| Part of your function | What it becomes |
|---|---|
| The function name | The tool name. |
| The docstring (the text in triple quotes under the `def` line) | The description the model reads. |
| The type hints on the parameters | The input schema (a JSON Schema, topic 1.3). |

In topic 2.2 you wrote the `name`, `description` and `input_schema` dictionary by hand. Here the SDK writes it for you from the function.

### 3.3 Type hints are the contract

The SDK docs say: "Type hints aren't documentation here. They are the contract." ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/)) This means two things.

1. The hints are sent to the client as the input schema. A parameter with no default goes in the schema's `required` list. A parameter with a default is optional.
2. The SDK checks every call against the hints. Invalid input is rejected before your function runs.

You can tighten the rules. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))

| You write | Effect in the schema |
|---|---|
| `Annotated[str, Field(description="...")]` | Adds a description for that one argument. |
| `Annotated[int, Field(ge=1, le=50)]` | `ge` and `le` become `minimum` and `maximum`. |
| `Literal["open", "closed"]` | Becomes an enum: only the listed values are allowed. |
| A Pydantic model as a parameter | Becomes a nested JSON object. Your function receives a validated instance. |

`Literal` comes from `typing` and limits a value to the listed choices. `Annotated` also comes from Python's `typing` module. It wraps a type together with extra information. `Field` comes from Pydantic, the data-model library from topic 1.2.

When input breaks a rule, the caller gets a tool error such as "Input should be less than or equal to 50". Your function does not run. The model can read that message and try again with a valid value. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))

### 3.4 Two layers of checking

Schema rules catch wrong shapes: a missing argument, a number out of range, a value not in the enum. They cannot catch wrong facts. "T-9999" is a well-formed string, but that ticket may not exist. So a good tool checks twice.

- **Layer 1, the schema:** done by the SDK, before your code runs.
- **Layer 2, business rules:** done by your code, inside the function. Example: "this ticket exists".

The two-layer split is the content team's advice. It is not a statement from the docs.

### 3.5 Three ways a tool can fail

The specification defines two error mechanisms. ([SPEC](https://modelcontextprotocol.io/specification/2025-06-18/server/tools))

- A **tool execution error** is reported inside a normal result, with the field `isError` set to `true`. The spec lists API failures, invalid input data and business logic errors as examples. The model sees the message.
- A **protocol error** is an error at the message level (JSON-RPC, the message format from 5.1). The current spec's examples are malformed requests (requests that fail the `CallToolRequest` schema), an unknown tool and server errors, with example code `-32602` and message "Unknown tool: invalid_tool_name". (Updated 2026-11-27, deepening: the older 2025-06-18 page listed "invalid arguments" here. See the resolved note below.) ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools), [TOOLS1125](https://modelcontextprotocol.io/specification/2025-11-25/server/tools))

In the Python SDK, what you raise decides which one the caller gets. ([PYERR](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/))

| What your code does | What the caller gets | Use it when |
|---|---|---|
| `raise ToolError("...")` | A result with `is_error=True`. Your message is in `content`, in the form `Error executing tool <name>: <your message>`. The server logs it at INFO level with no traceback. | The model could fix the problem or work around it. |
| `raise MCPError(...)` | The whole `tools/call` fails with a JSON-RPC error. The model sees no result. The `code`, `message` and `data` are forwarded unchanged. | A smarter model could not have avoided the failure. |
| Any other exception escapes | A result with `is_error=True` and only the text "Error executing tool <name>". The full traceback is logged at ERROR level. Details stay hidden from the client. | Never on purpose. The SDK treats it as a crash. |

A note on spelling: the SDK docs write `is_error` and the specification writes `isError`. They are the same field, seen from Python and from the wire.

The docs give one question to choose with: "could a smarter model have avoided the failure?" If yes, raise `ToolError`. If no, raise `MCPError`. ([PYERR](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/))

The docs also advise: never `return` an error message from a tool. ([PYERR](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/)) A returned string is a success. The caller cannot tell it from real data.

**Invalid arguments: the spec and the SDK now agree (resolved 2026-11-27, deepening).** An older spec page (2025-06-18) listed "invalid arguments" (code `-32602`) as a protocol error, while the Python SDK returned a readable tool error. That was a real conflict in the sources. The two newer spec pages (2025-11-25 and 2026-07-28) list "Input validation errors (e.g., date in wrong format, value out of range)" under tool execution errors (`isError: true`). They keep malformed requests, unknown tools and server errors as protocol errors. The reason the spec gives: errors from the tool belong inside the result, because otherwise "the LLM would not be able to see that an error occurred and self-correct." The TypeScript SDK v2 does the same: arguments that fail the schema return an ordinary result with `isError: true`, and the handler never runs. So use the current wording: bad arguments are a tool error. Still run lab step 6 to see it with your own eyes. ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools), [TOOLS1125](https://modelcontextprotocol.io/specification/2025-11-25/server/tools), [TSTOOLS](https://ts.sdk.modelcontextprotocol.io/v2/servers/tools), [PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))

This lesson's server uses `ToolError` only. For reference, the errors page shows `MCPError` like this. ([PYERR](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/))

```python
from mcp import MCPError
from mcp.types import INVALID_PARAMS

raise MCPError(code=INVALID_PARAMS, message=f"No book titled {title!r} in the catalog.")
```

Learning prototype. Imports and the `raise` line are from the errors page (a bookshop example, shortened to the lines seen). It sits inside a tool function that has a `title` argument.

Not run by the content team — you will run and verify it in the lab. No lab step runs this snippet, so running it is optional; exercise Part C or topic 5.6 is the place to try it.

### 3.6 stdio and the stdout rule

**stdio** means standard input and output: the two text channels every program has. A stdio server receives messages on its standard input and sends replies on its standard output (stdout). Claude Code starts the server as a command on your machine. (You met transports in 5.1.)

This gives one hard rule. On a stdio server, never write to stdout yourself. The docs say it "will corrupt the JSON-RPC messages and break your server". `print()` writes to stdout, so keep `print()` out of the server. Use Python's standard `logging` module instead, which writes to a third channel, standard error (stderr). ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))

Servers that talk over HTTP may log to stdout. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server)) That is topic 5.6.

### 3.7 Debugging with the MCP Inspector (added 2026-11)

When a server misbehaves, you need a way to look at it without a model in the loop. The **MCP Inspector** is that tool. The docs call it "the reference developer tool for testing and debugging MCP servers". It is one npm package, `@modelcontextprotocol/inspector`, with three clients behind one command. ([INSP](https://modelcontextprotocol.io/docs/tools/inspector))

| Client | Flag | What it is |
|---|---|---|
| Web | none (default), or `--web` | A page in your browser. |
| CLI | `--cli` | Runs one request, prints the result, exits. Good for scripts. |
| TUI | `--tui` | A terminal interface. |

Use at most one mode flag, and put it at the front of the command line. ([INSP](https://modelcontextprotocol.io/docs/tools/inspector))

Run it with no install: `npx @modelcontextprotocol/inspector <server command>`. Everything after the mode flag is the command that starts your server. You need Node.js 22.23.4+, 24.22.1+ or 26.12.1+. ([INSP](https://modelcontextprotocol.io/docs/tools/inspector)) (`npx` runs an npm package without installing it. It comes with Node.js.)

**Debug in this order.** The debugging guide says the Inspector "should be your first stop". The dev cycle is: test with the Inspector first, then test in the target client (Claude Code) and watch the logs. Server code changes need a client restart. ([DEBUG](https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md))

**Two ways to reach the Inspector.** Section 5 already shows `uv run mcp dev server.py`, which comes from the Python SDK home page. The Inspector's own command, `npx @modelcontextprotocol/inspector <server command>`, comes from the Inspector docs. Both are covered below. Whether `mcp dev` still works unchanged on SDK 2.x was not re-checked in the brief.

**Web client: the tabs.** A tab shows only if the server reports that capability. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md))

| Tab | What it shows |
|---|---|
| Servers | Add, edit and connect servers. |
| Tools | Your tools: description, input schema as a form, annotations. Fill the form and call. |
| Prompts, Resources | The other two capability types (topic 5.4). |
| Logs | Server `notifications/message` output (needs the `logging` capability). |
| Protocol | Always shown. The JSON-RPC transcript of requests, responses and notifications. |
| Network | HTTP/SSE servers only: status, headers, bodies. |
| Console | stdio servers only: the server process's `stderr`. |

Network and Console never appear together. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md)) Your server is stdio, so you get Console. The docs call stderr "where most stdio servers put their own diagnostics". So the `logger.info(...)` lines from section 5 show up there. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md)) You can pin the Tasks, Logs, Protocol, Network and Console tabs to a right-hand sidebar. Then you see traffic while you use the Tools tab. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md))

**Security of the Inspector itself.** The Inspector's backend can start processes on your machine. So the web command prints a URL that carries a per-launch API token. Open that printed URL. Do not type `localhost:6274` from memory. By default it binds only `127.0.0.1` and accepts only loopback origins. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md))

**CLI client.** Each CLI run connects, sends one request named by `--method`, prints the result and exits. ([INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md)) Methods include `initialize`, `tools/list` and `tools/call`. `tools/call` needs `--tool-name`. Arguments go in with `--tool-arg key=value` (each value is parsed as JSON if it can be, otherwise sent as a string, then converted to the type the schema declares) or with `--tool-args-json '{...}'`. The two argument flags cannot be used together. ([INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md)) `--format json` prints one JSON object on stdout, so you can pipe it to `jq`. ([INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md))

The CLI gives a different **exit code** for each class of failure. ([INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md))

| Exit code | Meaning |
|---|---|
| 0 | Success. |
| 1 | Usage error or unexpected error. |
| 3 | The server requires authentication. |
| 4 | Server unreachable (DNS, connection refused, timeout). |
| 5 | Tool error: `tools/call` returned `isError: true`, or the tool was not found. |
| 6 | `--strict` found a schema portability problem. |

Note: this is a subset relevant to this topic; the CLI page lists more codes (2, 7-11, 130).

A `tools/call` with `isError: true` still prints its payload, but exits with `5`. On any non-zero exit the CLI also writes one JSON line to stderr, `{"error": {"code": ..., "message": ...}}`. The `code` values include `tool_not_found`, `tool_is_error`, `unreachable`, `auth_required` and `error`. ([INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md)) This makes your `ToolError` behaviour testable in a shell, with no browser. (That use is the content team's advice.)

### 3.8 Structured output and `outputSchema` (added 2026-11, deepening)

Maturity: **Emerging**. The details move with each spec revision.

So far every tool returned text. A tool can also return **structured content**: data in JSON that a program can read without parsing prose. A tool can declare an `outputSchema` (a JSON Schema for its result, optional, 2020-12 by default). Then the spec says servers MUST return results that conform to it and clients SHOULD validate them. ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools))

Three spec facts to keep straight. ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools), [TOOLS1125](https://modelcontextprotocol.io/specification/2025-11-25/server/tools))

- In the 2026-07-28 spec, `structuredContent` "can be any JSON value (object, array, string, number, boolean, or null)". The 2025-11-25 page says "a JSON object".
- For backward compatibility, a tool that returns structured content SHOULD also return the serialized JSON in a `TextContent` block.
- `structuredContent` has nothing to do with LLM "structured outputs" (schema-constrained generation). Same words, different feature.

**How the Python SDK maps your return type.** The return annotation becomes the output schema, published in `tools/list` as `output_schema`. ([PYSTRUCT](https://py.sdk.modelcontextprotocol.io/servers/structured-output/))

| Return annotation | `structured_content` |
|---|---|
| `BaseModel`, `TypedDict`, dataclass | The object itself, not wrapped. |
| `dict[str, ...]` or bare `dict` | An object with `additionalProperties`, not wrapped. Keys must be `str`; `dict[int, float]` falls back to the wrapper. |
| `str`, `int`, `float`, `bool`, `bytes`, `None`, `list[...]`, `tuple[...]`, unions, `Optional[...]` | Wrapped as `{"result": ...}`. For `-> int` you get `{"result": 17}`. |

Every result has two parts: `content` (text for the model; a model is serialised to JSON text, one `TextContent` per list item) and `structured_content` (data for the application). ([PYSTRUCT](https://py.sdk.modelcontextprotocol.io/servers/structured-output/))

**Switches and opt-outs.** `@mcp.tool(structured_output=False)` gives text only: no `output_schema`, and `structured_content` is `None`. `structured_output=True` makes schema generation mandatory and raises at import time if the type cannot produce one. Content-block classes (`TextContent`, `Image`, `Audio`, `EmbeddedResource`), bare `list` and bare `tuple` opt out by default. A class with no type-hinted body opts out silently, and the model then gets the object's `repr`. ([PYSTRUCT](https://py.sdk.modelcontextprotocol.io/servers/structured-output/))

**Failure mode: a bad return value.** The SDK validates what you return against the schema before it leaves the server. If it does not match, the call returns `is_error=True`, the client sees only "Error executing tool <name>", and the detail goes to the server log at ERROR. The check looks at the value, not the Python class: a plain dict that matches passes. ([PYSTRUCT](https://py.sdk.modelcontextprotocol.io/servers/structured-output/)) This is the same "crash" row as in 3.5, so it is Layer 2's job to make your own data fit.

**When to choose it (content team's judgement).** Use structured output when a program, not only a model, reads the result, or when you want the server to guarantee a shape. Keep text-only when only the model reads it. Either way keep the text short, because the model reads `content`.

**What is not known.** The brief found no statement on how Claude Code uses `structuredContent`. Its size rules are written for text results. So make the text `content` useful on its own. ([CCMCP](https://code.claude.com/docs/en/mcp))

### 3.9 Results that are not text (added 2026-11, deepening)

Maturity: **Established** in the spec, **Emerging** in client support.

A tool result's `content` array can hold more than `text`. ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools))

| Block `type` | Fields | Use it for |
|---|---|---|
| `text` | `text` | Normal text. |
| `image` | `data` (base64), `mimeType` | A chart or screenshot. |
| `audio` | `data` (base64), `mimeType` | A sound clip. |
| `resource_link` | `uri`, `name`, `description`, `mimeType` | A pointer the client can read later. |
| `resource` (embedded) | `resource` with `uri`, `mimeType`, `text` | A whole document inside the result. |

All of them accept optional `annotations` (`audience`, `priority`, `lastModified`). A resource link "is not guaranteed to appear in the results of a `resources/list` request". A server that uses embedded resources SHOULD implement the `resources` capability (topic 5.4). ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools))

**Python helpers.** `from mcp.server.mcpserver import Image, Audio`. Pass exactly one of `path=` or `data=`. ([MEDIA](https://py.sdk.modelcontextprotocol.io/servers/media/))

- With `path=`, the MIME type comes from the file suffix. Images: `.png .jpg .jpeg .gif .webp`. Audio: `.wav .mp3 .ogg .flac .aac .m4a`. An unknown suffix falls back to `application/octet-stream`.
- With `data=`, also pass `format=`. The defaults are `image/png` and `audio/wav`. So MP3 bytes with no `format` would be labelled WAV. That is a silent bug.
- `Image` becomes `ImageContent` and `Audio` becomes `AudioContent`. Both leave `structured_content` as `None`.
- For documents: `from mcp.types import EmbeddedResource, TextResourceContents`. `EmbeddedResource(resource=TextResourceContents(uri=..., mime_type=..., text=...))` returns a `resource` block. Use `BlobResourceContents` with a base64 `blob` for binary data. `ResourceLink(name=..., uri=...)` sends only a pointer; the brief did not name its module. Neither has a helper, and neither sets `structured_content`.

**Limits.** Claude Code saves a successful text result over 50,000 characters to a file (section 6). How Claude Code renders `image`, `audio` or `resource_link` blocks was not found on the pages opened. Test with your client before you rely on it. ([CCMCP](https://code.claude.com/docs/en/mcp))

### 3.10 Tool names, titles and icons (added 2026-11, deepening)

Maturity: **Established**.

The spec says a tool name SHOULD be 1 to 128 characters, case-sensitive, use only `A-Z a-z 0-9 _ - .`, have no spaces, commas or other special characters, and be unique within a server. Valid examples: `getUser`, `DATA_EXPORT_v2`, `admin.tools.list`. ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools)) With the Python SDK the function name is the tool name, so a Python function name that fits these rules is already fine. You can override with `@mcp.tool(name="...")`.

Why uniqueness matters beyond one server: a client or proxy that merges several servers may see two tools with the same name. It SHOULD disambiguate, for example by adding a server identifier as a prefix. The `serverInfo` name is not guaranteed to be unique. ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools)) Claude Code does this for you with `mcp__<server>__<tool>`, but caution: the non-plugin form is seen only in examples in the docs (`mcp__workspace__bash`, `mcp__database-tools__.*`). Check your tool name in the lab. Plugin-bundled servers get `mcp__plugin_<plugin-name>_<server-name>__<tool-name>`, with characters outside `A-Z a-z 0-9 _ -` replaced by `_`. The Claude Code page lists "The tool's full name is over 128 characters" as a cause of tools missing in cloud sessions. So keep names short. ([CCMCP](https://code.claude.com/docs/en/mcp))

**Display name order:** `title`, then `annotations.title`, then `name`. The `description` is "like a 'hint' to the model". **Icons:** an `icons` array of `Icon` objects with `src` (required; an HTTP/HTTPS URL or a `data:` URI), and optional `mimeType`, `sizes` (for example `["48x48"]` or `["any"]`) and `theme` (`light` or `dark`). Clients MUST support `image/png` and `image/jpeg`, SHOULD support `image/svg+xml` and `image/webp`, and must treat icon bytes as untrusted. ([SCHEMA](https://modelcontextprotocol.io/specification/2026-07-28/schema), [BASE](https://modelcontextprotocol.io/specification/2026-07-28/basic/index)) In Python: `from mcp.types import Icon`, then `Icon(src=..., mime_type=..., sizes=[...], theme=...)`. `icons=[...]` is accepted by `MCPServer(...)`, `@mcp.tool()`, `@mcp.resource()` and `@mcp.prompt()`. ([MEDIA](https://py.sdk.modelcontextprotocol.io/servers/media/))

### 3.11 JSON Schema rules for `inputSchema` (added 2026-11, deepening)

Maturity: **Established** for the defaults, **Emerging** for portability across clients.

This builds on topic 1.3. ([BASE](https://modelcontextprotocol.io/specification/2026-07-28/basic/index), [SCHEMA](https://modelcontextprotocol.io/specification/2026-07-28/schema))

- **Dialect.** With no `$schema`, the dialect is JSON Schema 2020-12. Implementations MUST support at least 2020-12 and SHOULD document others. An explicit `$schema` (example: draft-07) is allowed. An unsupported dialect must be handled "gracefully by returning an appropriate error".
- **Root.** The root of `inputSchema` must be `type: "object"`, not `null`. For a tool with no parameters, `{ "type": "object", "additionalProperties": false }` is the recommended form. `{ "type": "object" }` accepts any object.
- **Keywords allowed.** Composition (`oneOf`, `anyOf`, `allOf`, `not`), conditional (`if/then/else`), reference (`$ref`, `$defs`, `$anchor`) and annotation keywords.
- **Official advice on `oneOf`:** declare `properties` at the schema root and keep the branches to presence checks such as `required`. The reason: "a subschema that fails on a type error is indistinguishable from one that does not apply, so type constraints placed inside `oneOf` branches are not enforced for whichever branch does not match".

The spec's own example, "give an `id` or a `name`, not neither":

```json
{
  "name": "find_resource",
  "inputSchema": {
    "type": "object",
    "properties": {
      "id": { "type": "string", "description": "Resource ID" },
      "name": { "type": "string", "description": "Resource name" }
    },
    "oneOf": [{ "required": ["id"] }, { "required": ["name"] }]
  }
}
```

Learning prototype. Shortened from the spec's `find_resource` example: the `title` and `description` fields were removed. Source: [SCHEMA](https://modelcontextprotocol.io/specification/2026-07-28/schema)

Not run by the content team — you will run and verify it in the lab.

- **`$ref` safety.** Implementations MUST NOT automatically dereference a `$ref` that resolves to a network address. Any opt-in fetching MUST be off by default and SHOULD use an allowlist or reject loopback, link-local and private addresses, apply timeouts and size limits, and log fetched URIs. A schema with an unresolved external `$ref` SHOULD be rejected, not treated as permissive. So never point a tool schema at a URL.
- **Cost.** Composition keywords and `$defs` can be costly to validate, so implementations SHOULD bound depth, subschema count or validation time. Keep schemas flat and small.
- **From the SDK.** The Python SDK turns `list[...]` return items into `$defs` references in the output schema, so generated schemas can contain `$defs` and `$ref`. ([PYSTRUCT](https://py.sdk.modelcontextprotocol.io/servers/structured-output/))
- **Portability check.** `npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/list --strict` reports schema portability problems on stderr and exits `6` on an error-severity one. ([INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md))
- **Not found in the brief:** what a given model provider or Claude Code does with `$ref` inside tool schemas. If you need `$ref`, test it in your client. (Some providers accept only a subset of JSON Schema; that claim was not sourced here.)

### 3.12 Writing tool descriptions that models choose well (added 2026-11, deepening)

Maturity: **Established** as practice; the numbers below change with the client.

The model picks a tool from its name and description only. These are the verified guidelines from Anthropic's engineering article. ([WRITING](https://www.anthropic.com/engineering/writing-tools-for-agents))

- **Few, well-aimed tools.** Build "a few thoughtful tools targeting specific high-impact workflows". Merge related steps (a `schedule_event` tool rather than separate list and create tools). "Too many tools or overlapping tools can also distract agents".
- **Names.** Group by service (`asana_search`, `jira_search`). Test prefix against suffix, because results vary by model. Name parameters without ambiguity: `user_id`, not `user`.
- **Output.** Return high-signal, readable output. Prefer names to cryptic IDs. Offer a `response_format` enum ("concise" or "detailed") so the agent can still get IDs for follow-up calls. Limit output with pagination, filtering, range selection or truncation, with sensible defaults. Claude Code restricts tool responses to 25,000 tokens by default.
- **Errors.** Say clearly what to change, with a correctly formatted input example, not codes or tracebacks.
- **Descriptions.** Write them "to a new hire". Make implicit context (query formats, terminology) explicit. Test with an evaluation, because "even small refinements to tool descriptions can yield dramatic improvements".

**Claude Code loads tools lazily.** The Agent SDK tool-search page (an Agent SDK page whose version notes refer to Claude Code releases; it does not say in so many words that interactive Claude Code behaves identically, so confirm this in your own session) says tool search is on by default. Definitions are withheld, the agent gets a summary, and it loads up to five relevant tools per search. The search matches names and descriptions. So `search_slack_messages` surfaces for more requests than `query_slack`, and "Search Slack messages by keyword, channel, or date range" matches more than "Query Slack". Page figures: 50 tools can use 10 to 20K tokens, and selection accuracy "degrades with more than 30-50 tools loaded at once". With fewer than about 10 tools, loading everything upfront is typically faster. `ENABLE_TOOL_SEARCH` values: unset (on), `true`, `auto` (load upfront until deferrable definitions reach 10% of context), `auto:N` (custom percent) and `false` (everything loaded every turn). A server can be exempted with `alwaysLoad`; its mechanics were not read. ([TOOLSEARCH](https://code.claude.com/docs/en/agent-sdk/tool-search))

*Caveat on "on by default" (added 2026-11-27, fix).* The page also documents fallbacks. The `(unset)` and `true` settings both say tool search is on but fall back to loading upfront on models earlier than Opus 4 and Sonnet 4, on the earlier Agent Platform models, and on Microsoft Foundry deployments hosted on Azure. Earlier Agent Platform models reject the required beta header, and Azure-hosted Foundry rejects tool search server-side (the SDK detects this and loads upfront). `ENABLE_TOOL_SEARCH` cannot override either. Setting `CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS` keeps tool search off, and `ENABLE_TOOL_SEARCH` cannot override that. In a session that gets the HIPAA configuration, tool search is off, and neither `ENABLE_TOOL_SEARCH` nor managed settings turns it back on. ([TOOLSEARCH](https://code.claude.com/docs/en/agent-sdk/tool-search))

**A template (content team's advice, not from the docs).** First sentence: what the tool does and when to use it or not. Then each argument's format with one example value. Last: side effects. Check it with five vague prompts, before and after a change, and compare which tool Claude picks.

**Not verified:** Claude Code may cut long tool descriptions at about 2,048 characters. User reports exist, but no official page was found. Do not rely on that number. Keep descriptions short anyway.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant CC as Claude Code (host and client)
    participant S as Your server (MCPServer, stdio)
    participant F as Your tool function
    participant A as Mock ticket API

    CC->>S: tools/list
    S-->>CC: name, description, inputSchema for each tool
    Note over CC: The model picks a tool. The user can approve or deny.
    CC->>S: tools/call (name, arguments)
    Note over S: Layer 1: check arguments against the type hints
    alt arguments invalid (a tool execution error in the current spec and the Python SDK, see 3.5)
        S-->>CC: result with isError true, validation message
    else arguments valid
        S->>F: call the function
        F->>A: await api.get(ticket_id)
        A-->>F: ticket, or an exception
        Note over F: Layer 2: business rules. Raise ToolError on failure.
        F-->>S: return value, or ToolError
        S-->>CC: result with content, isError false or true
    end
```

### The pieces

```text
Claude Code  <-- stdio (stdin / stdout) -->  server.py
                                               |- MCPServer("tickets")
                                               |- @mcp.tool() get_ticket
                                               |- @mcp.tool() search_tickets
                                               '- TicketAPI (mock internal API, in memory)
server.py  -- logging --> stderr  (never stdout)
```

### Step by step

1. **Claude Code starts your server.** It runs the command you registered with `claude mcp add`. ([CCMCP](https://code.claude.com/docs/en/mcp))
2. **Your script runs `mcp.run(transport="stdio")`.** From now on the server reads messages from stdin and writes replies to stdout. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))
3. **The client asks `tools/list`.** The server answers with each tool's definition. The spec fields are `name`, `title` (optional), `description`, `inputSchema`, `outputSchema` (optional), `annotations` (optional) and `icons` (optional, current spec; see 3.10). ([SPEC](https://modelcontextprotocol.io/specification/2025-06-18/server/tools), [TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools)) The SDK builds these from your function name, docstring and type hints. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))
4. **The model chooses a tool.** It sees only the definition, as in 2.2. The spec says clients SHOULD keep a human able to deny calls. ([SPEC](https://modelcontextprotocol.io/specification/2025-06-18/server/tools))
5. **The client sends `tools/call`.** Its `params.name` is the tool name and `params.arguments` holds the inputs. ([SPEC](https://modelcontextprotocol.io/specification/2025-06-18/server/tools))
6. **Layer 1: the SDK validates the arguments.** If they break the type hints, the caller gets a tool error and your function never runs. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))
7. **The SDK calls your function.** An `async def` tool is awaited. A plain `def` tool also works: the SDK runs it in a thread so it does not block the server. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))
8. **Layer 2: your code calls the mock API and checks business rules.** On a failure the model could fix, it raises `ToolError`. ([PYERR](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/))
9. **The server sends the result.** It has `content`, for example `{"type": "text", "text": "..."}`, and `isError`. ([SPEC](https://modelcontextprotocol.io/specification/2025-06-18/server/tools))
10. **Claude Code hands the result to the model.** When `isError` is `true`, Claude receives the result text as the error message. ([CCMCP](https://code.claude.com/docs/en/mcp))

### What the messages look like

The parts of a call and its two possible results, shortened to the fields the spec names. The outer JSON-RPC envelope from 5.1 is left out.

```json
{"method": "tools/call",
 "params": {"name": "get_ticket", "arguments": {"ticket_id": "T-9999"}}}

{"content": [{"type": "text", "text": "T-1001: Login page is slow (status: open)"}],
 "isError": false}

{"content": [{"type": "text", "text": "...No ticket with ID 'T-9999'..."}],
 "isError": true}
```

Illustration built by the content team from the field names in the spec, not copied from the docs. Source for the field names: [SPEC](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)

Not run by the content team — you will run and verify it in the lab.

### Debugging flow with the Inspector (added 2026-11)

```mermaid
sequenceDiagram
    participant You as You (browser or shell)
    participant I as MCP Inspector
    participant S as Your server (started by the Inspector, stdio)

    You->>I: npx @modelcontextprotocol/inspector uv run server.py
    I->>S: start the server command
    I->>S: initialize, then tools/list
    S-->>I: capabilities and tool schemas
    You->>I: fill the form, call get_ticket
    I->>S: tools/call
    S-->>I: result (isError true or false)
    S-->>I: stderr lines (your logger output)
    I-->>You: Tools tab result, Protocol transcript, Console (stderr)
```

Illustration built by the content team from the Inspector docs. Sources: [INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md), [INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md)

Step by step:

1. **You run the Inspector command.** Everything after the mode flag is the command that launches your server. ([INSP](https://modelcontextprotocol.io/docs/tools/inspector))
2. **The Inspector starts your server as a child process** and connects to it over stdio. (Content team's reading of the docs: the launch command follows the Inspector's arguments.)
3. **It lists the tools.** The Tools tab shows each description, the input schema as a form, and the annotations. This is the real schema the SDK built from your type hints. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md))
4. **You call a tool with good input, then bad input.** The result renders below the form. In CLI mode a `tools/call` with `isError: true` exits `5`. ([INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md))
5. **You read the evidence.** Protocol shows the JSON-RPC messages. Console shows your server's stderr. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md))
6. **Sessions end.** If you close the tab, the backend keeps the session for 60 seconds, then closes it and ends the stdio server process. Session status can be This tab, Attached, Detached or Closed. Closed means the transport died, for example the server process exited or crashed. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md))

### Inside the SDK: `Context`, lifespan and `Resolve` (added 2026-11, deepening)

Maturity: **Emerging**. This is new SDK surface; check it against your installed `mcp`.

**`Context`: per-request help.** Add a parameter annotated `Context` to a tool. The SDK injects a new object for each request and finds the parameter by its type, so the name is free (`ctx` by convention). The parameter is not part of the tool's input schema. Import: `from mcp.server.mcpserver import Context`. It is injected only into the registered function, so pass `ctx` to helper functions as an ordinary argument. ([CTX](https://py.sdk.modelcontextprotocol.io/handlers/context/))

| Member | What it does |
|---|---|
| `ctx.request_id` | The id of this request. |
| `await ctx.read_resource(uri)` | Reads one of the server's own resources. |
| `await ctx.report_progress(progress, total, message)` | Sends progress. |
| `await ctx.elicit(message, schema)` | Asks the user a question (see Part 6 notes). |
| `ctx.session` | Has `send_tool_list_changed()`, `send_resource_list_changed()`, `send_prompt_list_changed()`, `send_resource_updated(uri)`. On 2026-07-28 `subscriptions/listen` streams: `notify_tools_changed()` and siblings. |
| `ctx.headers` | Request headers from the transport. `None` on stdio. Client-supplied, so use for locale or flags, never for identity. |
| `ctx.request_context.lifespan_context` | The object your startup code yielded. |

The Context page does not describe `ctx.log` or `ctx.info`. The Logging advice stays: use the standard `logging` module. ([CTX](https://py.sdk.modelcontextprotocol.io/handlers/context/))

**Lifespan: set up once, tear down once.** A lifespan is an async context manager that yields exactly one object. Pass it as `MCPServer("Bookshop", lifespan=app_lifespan)`. Code before `yield` is startup. A `finally` after it is shutdown. It runs once for the server's life, not per request. Tools read the object with `ctx.request_context.lifespan_context`. Annotate `Context[AppContext]` to get the type; a bare `Context` types it as `dict[str, Any]`. With no `lifespan=` the value is an empty dict, never `None`. The page does not cover stateless HTTP behaviour. ([LIFE](https://py.sdk.modelcontextprotocol.io/handlers/lifespan/)) Put database pools and HTTP clients here.

**`Resolve`: dependency injection.** `from mcp.server.mcpserver import Resolve`, then declare a parameter like `stock: Annotated[Stock, Resolve(check_stock)]`. A resolver is a plain function whose return value becomes the parameter. Its own parameters can be another `Resolve(...)`, a tool argument matched by name, or the `Context`. Resolvers run before the tool body in dependency order and are left out of the input schema. A value the client sends for one is ignored. The graph is checked at registration: an unclassifiable parameter or a cycle raises `InvalidSignature` at startup. A resolver runs at most once per `tools/call` and again on the next call, so pools and clients belong in lifespan, not in resolvers. ([DEP](https://py.sdk.modelcontextprotocol.io/handlers/dependencies/)) This lesson shows no `Resolve` code, because the brief has only the declaration form.

**Middleware (provisional).** One async function `(ctx, call_next)`, registered with `MCPServer(name, middleware=[...])`, outermost first. Import: `from mcp.server.context import CallNext, HandlerResult, ServerMiddleware`. It can observe, refuse (raise `MCPError`, which fails only that message), rewrite params with `dataclasses.replace`, or answer directly. The page marks it provisional: "its signature and semantics may change in a 2.x minor release". Middleware also sees `server/discover` or `initialize`, notifications (where `ctx.request_id` is `None`) and unknown methods, so a limiter must count only `tools/call`. The page's examples are timing and logging, and a concurrency cap. It has no rate-limit or auth example. ([MW](https://py.sdk.modelcontextprotocol.io/advanced/middleware/)) Maturity: **Experimental**.

### Listing, ordering and caching tools (added 2026-11, deepening)

Maturity: **Emerging**.

- **Pagination.** `tools/list` supports an opaque `cursor`. A `nextCursor` in the reply means more results. The server picks the page size and clients MUST NOT assume one. Clients MUST NOT parse or modify cursors; an empty string is a valid cursor, not the end. Servers SHOULD give stable cursors and handle invalid ones; an invalid cursor SHOULD give `-32602`. ([PAGE](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination))
- **The Python high-level server does not page.** `MCPServer` "answers every `list_*` request with everything it has, in one page, `next_cursor=None`". Paging needs a custom list handler on the low-level `Server` (`Server("Bookshop", on_list_resources=list_books)`). The page's example shows a made-up cursor producing `MCPError(-32603, 'Internal server error', None)` when the handler runs `int("page-2")`. The page does not discuss ordering or `tools/list` itself. ([PAGEPY](https://py.sdk.modelcontextprotocol.io/advanced/pagination/)) For a server with a handful of tools this does not matter.
- **Deterministic order.** Servers "SHOULD return tools in a deterministic order (i.e., the same ordering across requests when the underlying set of tools has not changed)". The stated reason: clients can cache the list, and it "improves LLM prompt cache hit rates when tools are included in model context". The tool set MUST NOT vary per connection or as a side effect of other requests. ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools)) In practice: register tools in one fixed order and do not generate them at random.
- **Cache hints (2026-07-28).** Servers MUST put `ttlMs` (integer milliseconds, `>= 0`, like HTTP `max-age`; `0` means immediately stale) and `cacheScope` (`"public"`: no user-specific data, any client or proxy may reuse; `"private"`: reuse only within the same authorization context) on `tools/list` results. Each page is cached on its own, and all pages of one list MUST share one `cacheScope`. A changed list is signalled with `notifications/tools/list_changed`, sent to clients that opened `subscriptions/listen` with `toolsListChanged: true`. `cacheScope` must not be your only access control. ([CACHE](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching), [TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools))
- **Claude Code and `list_changed`.** In an interactive session it fetches the updated list without reconnecting. With `-p` and in the Agent SDK it refreshes only the tool list. If a refresh fails it keeps the tools it already found. ([CCMCP](https://code.claude.com/docs/en/mcp))

### Spec revisions you may meet (added 2026-11, deepening)

Three tools-spec revisions are in use: 2025-06-18 (the original basis of this lesson), 2025-11-25, and 2026-07-28 (what `/specification/latest/` now serves). The Python SDK pages talk about "2026-07-28 connections" and "legacy" (2025-era) connections. Differences seen on the 2026-07-28 tools page: results carry `resultType` (`"complete"` or `"input_required"`; absent means `"complete"`); every request MUST carry `_meta` fields `io.modelcontextprotocol/protocolVersion` and `io.modelcontextprotocol/clientCapabilities` (missing gives `-32602`); `UnsupportedProtocolVersionError` is `-32022` and `MissingRequiredClientCapabilityError` is `-32021`; `tools/list` results carry `ttlMs` and `cacheScope`. `execution.taskSupport` (`"forbidden"` default, `"optional"`, `"required"`) is on the 2025-11-25 page but not on the 2026-07-28 tools page. Look for these fields in the Inspector's Protocol tab. ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools), [TOOLS1125](https://modelcontextprotocol.io/specification/2025-11-25/server/tools), [BASE](https://modelcontextprotocol.io/specification/2026-07-28/basic/index), [DEBUG](https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md))

---

## 5. Small working example

The example is a ticket server in two files, shown in three parts. `ticket_api.py` is the mock internal API. `server.py` is the MCP server. Then one command registers it in Claude Code.

### Setup

You need Python 3.11 or higher (the quickstart says 3.10+, the SDK home page says 3.11+; use 3.11+) and the Python MCP SDK 2.0.0 or higher. The version checked for this lesson is `mcp` 2.3.0. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server), [SDK home page](https://py.sdk.modelcontextprotocol.io/), [PYPI](https://pypi.org/project/mcp/))

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh   # install uv, then restart the terminal
uv init tickets
cd tickets
uv venv
source .venv/bin/activate
uv add "mcp[cli]"
```

Learning prototype. Adapted from the official quickstart: the project name `weather` is changed to `tickets`. Source: [BUILD](https://modelcontextprotocol.io/docs/develop/build-server)

Not run by the content team — you will run and verify it in the lab.

`uv` is a tool that creates Python projects and installs packages (you set up a Python project in 1.1). The `[cli]` part installs an extra that adds the `mcp` command, used below for `mcp dev`. ([PYPI](https://pypi.org/project/mcp/))

### Part 1 — the mock internal API, `ticket_api.py` (learning prototype)

```python
import asyncio


class TicketNotFound(Exception):
    """Raised when a ticket ID is not in the system."""


class TicketAPI:
    """Mock internal ticket system. The data lives in memory."""

    def __init__(self) -> None:
        self._tickets = {
            "T-1001": {"id": "T-1001", "title": "Login page is slow", "status": "open"},
            "T-1002": {"id": "T-1002", "title": "Export fails on big files", "status": "closed"},
            "T-1003": {"id": "T-1003", "title": "Typo on billing page", "status": "open"},
        }

    async def get(self, ticket_id: str) -> dict:
        await asyncio.sleep(0.1)  # stands in for a network delay
        if ticket_id not in self._tickets:
            raise TicketNotFound(ticket_id)
        return self._tickets[ticket_id]

    async def search(self, status: str, limit: int) -> list[dict]:
        await asyncio.sleep(0.1)
        found = [t for t in self._tickets.values() if t["status"] == status]
        return found[:limit]
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team. It is plain Python with no MCP in it, so it has no reference code in the docs.

**What each important part does**

- `TicketAPI` stands in for a real internal system. A real one would make network calls. This one reads a dictionary.
- This file imports nothing from `mcp`. That is deliberate. The MCP tools will call this class, so you can test the class on its own, without a server. This is the content team's advice.
- `async def` and `await asyncio.sleep(0.1)` make each call behave like slow I/O, as in topic 1.4.
- `TicketNotFound` is the API's own exception. The server will translate it into a message for the model. The API does not know about models.

### Part 2 — the server and the first tool, `server.py` (learning prototype)

```python
import asyncio
import logging
from typing import Annotated, Literal

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from pydantic import Field

from ticket_api import TicketAPI, TicketNotFound

logger = logging.getLogger(__name__)  # logging writes to stderr, so it is safe on stdio
mcp = MCPServer("tickets")
api = TicketAPI()


@mcp.tool()
async def get_ticket(
    ticket_id: Annotated[str, Field(description="Ticket ID, for example T-1001.")],
) -> str:
    """Get one support ticket by its ID.

    Use this when the user names a specific ticket. If you do not know
    the ID, call search_tickets first.
    """
    logger.info("get_ticket called with %s", ticket_id)
    try:
        ticket = await asyncio.wait_for(api.get(ticket_id), timeout=5)
    except TicketNotFound:
        raise ToolError(
            f"No ticket with ID {ticket_id!r}. IDs look like T-1001. "
            "Call search_tickets to find valid IDs."
        )
    except asyncio.TimeoutError:
        raise ToolError("The ticket system did not answer within 5 seconds. Try again.")
    return f"{ticket['id']}: {ticket['title']} (status: {ticket['status']})"
```

Not run by the content team — you will run and verify it in the lab.

Adapted from reference code A (the official quickstart) and B (the SDK tools page). Kept from the docs: the imports of `MCPServer` and `ToolError`, `mcp = MCPServer(...)`, `@mcp.tool()`, the `Annotated[str, Field(description=...)]` pattern, and `raise ToolError(...)`. Changed: the weather tool is replaced by a ticket tool. Added by us: the logger line, the mock API calls, the timeout and the two `except` branches. Sources: [BUILD](https://modelcontextprotocol.io/docs/develop/build-server), [PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/)

**What each important part does**

- `from mcp.server import MCPServer` and `mcp = MCPServer("tickets")` create the server object. The string is the server's name. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))
- `logger = logging.getLogger(__name__)` is the logging setup the quickstart shows. The `logging` module writes to stderr, so it is safe on stdio. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server)) The brief does not say which log levels show by default. Check in the lab whether the `logger.info` line appears.
- `@mcp.tool()` registers the function. The tool name is `get_ticket`, the function name. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))
- The docstring is the description the model reads. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/)) Ours says what the tool does, when to use it, and what to do instead. That last part is the content team's advice: write the description as instructions to a model.
- `ticket_id: Annotated[str, Field(description=...)]` has no default, so it goes in `required`. The `Field` text becomes the argument's own description. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/)) This is Layer 1.
- `async def` with `await` inside is the form the docs give for I/O. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))
- `asyncio.wait_for(..., timeout=5)` is the timeout from topic 1.4. Putting a timeout on the API call is the content team's advice.
- `except TicketNotFound: raise ToolError(...)` is Layer 2. The model could fix this failure by using a real ID, so `ToolError` is the right choice. ([PYERR](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/))
- The message says what was wrong and what to do next. It holds no stack trace, file path or secret. That is the content team's advice.
- The function ends with `return` only on success. It never returns an error string. ([PYERR](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/))
- `-> str` is the return type. The return type becomes the tool's output schema. A scalar such as `str` is wrapped as `{"result": ...}` in the structured content. ([PYSTRUCT](https://py.sdk.modelcontextprotocol.io/servers/structured-output/))

### Part 3 — the second tool and the run block, also in `server.py` (learning prototype)

Put this directly below Part 2 in the same file.

```python
@mcp.tool()
async def search_tickets(
    status: Literal["open", "closed"],
    limit: Annotated[int, Field(ge=1, le=50)] = 10,
) -> str:
    """List support tickets that have the given status.

    Use this to find ticket IDs, or when the user asks which tickets are
    open or closed. Returns one line per ticket: ID, title, status.
    """
    tickets = await api.search(status, limit)
    if not tickets:
        return f"No {status} tickets."
    return "\n".join(f"{t['id']}: {t['title']} ({t['status']})" for t in tickets)


if __name__ == "__main__":
    mcp.run(transport="stdio")
```

Not run by the content team — you will run and verify it in the lab.

Adapted from reference code B (`limit: Annotated[int, Field(ge=1, le=50)] = 10` is unchanged from the docs) and reference code A (the run block is unchanged). The `Literal` parameter and the function body are ours. Sources: [PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/), [BUILD](https://modelcontextprotocol.io/docs/develop/build-server)

**What each important part does**

- `status: Literal["open", "closed"]` becomes an enum in the schema. Any other value is rejected before the function runs. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))
- `limit: Annotated[int, Field(ge=1, le=50)] = 10` sets `minimum` 1 and `maximum` 50. The default `10` makes it optional. A call with `limit` 500 returns an error like "Input should be less than or equal to 50". ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))
- `return f"No {status} tickets."` is a normal result, not an error. An empty list is a true answer. The quickstart does the same with "No active alerts for this state." ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))
- The upper limit of 50 also keeps the output small. See the output limits in section 6.
- `mcp.run(transport="stdio")` inside `if __name__ == "__main__":` starts the server when you run the file. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))

**The schema you should expect for `search_tickets`**

```json
{
  "type": "object",
  "properties": {
    "status": {"enum": ["open", "closed"]},
    "limit": {"type": "integer", "minimum": 1, "maximum": 50, "default": 10}
  },
  "required": ["status"]
}
```

Illustration written by the content team from the rules in section 3.3. The exact output of the SDK may have more fields or a different layout. Source for the rules: [PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/)

Not run by the content team — you will run and verify it in the lab.

### Try it without Claude Code: the Inspector

```bash
uv run mcp dev server.py
```

Learning prototype. Source: [SDK home page](https://py.sdk.modelcontextprotocol.io/)

Not run by the content team — you will run and verify it in the lab.

This starts the server and opens the **MCP Inspector**, an interactive page that builds an input form for each tool from its type hints. It is a Node.js app, so `npx` must be on your PATH. ([SDK home page](https://py.sdk.modelcontextprotocol.io/)) Use it to look at the real schema and to call a tool with good and bad input. It is also your fallback if Claude Code from 5.2 is not working.

### Debug with the MCP Inspector (added 2026-11)

Learning prototype. Adapted from reference code D. The docs show other server commands (`node ...`, `uvx mcp-server-git`). We replaced the command with `uv run server.py` and used the tool `get_ticket` with the argument `ticket_id=T-1234`. Sources: [INSP](https://modelcontextprotocol.io/docs/tools/inspector), [INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md)

```bash
# Web UI against your stdio server (open the URL it prints)
npx @modelcontextprotocol/inspector uv run server.py

# CLI: list the tools, then call one with a bad ID
npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/list
npx @modelcontextprotocol/inspector --cli uv run server.py \
  --method tools/call --tool-name get_ticket --tool-arg ticket_id=T-1234

# Did the call fail as a tool error? Exit code 5 means yes.
echo "exit code: $?"
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `npx @modelcontextprotocol/inspector uv run server.py` starts the web client. It prints a URL with a token. Open that URL. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md))
- `--cli` selects CLI mode. It must come first, before the server command. ([INSP](https://modelcontextprotocol.io/docs/tools/inspector))
- `--method tools/list` sends one request and prints the tool list. ([INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md))
- `--method tools/call --tool-name get_ticket --tool-arg ticket_id=T-1234` calls one tool. `T-1234` is not in our mock data, so your `TicketNotFound` branch should raise `ToolError`. We expect exit code `5`, but verify it in the lab. ([INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md))
- `echo "exit code: $?"` shows the exit code of the previous command in your shell. It must run right after the call you care about. This line is the content team's own.
- If you add `--format json`, the output is one JSON object you can pipe to `jq`. ([INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md))

**A lab routine (added 2026-11).** Do this before you touch Claude Code.

1. Start the web client. Open the Tools tab. Check the `search_tickets` schema: does it show the enum and the `minimum` and `maximum`? Compare it with the illustration above. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md))
2. Call `search_tickets` with `limit` 500. Expect a tool error (section 3.5 says the current spec and the SDK both treat bad arguments that way). Write what you see in `notes.txt`. Then run the same call in CLI mode and note the exit code. The docs name exit code `5` for a tool error (`isError: true`); the exit code for a protocol error is not in the brief, so if you see something else, record it. ([INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md))
3. Call `get_ticket` with `T-9999`. Read the message. Check that Console shows your `logger.info` line. If it does not, the default log level may hide it; the brief does not say. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md))
4. Do the deliberate break. Add one `print("got here")` to `server.py` and reconnect. Watch the Protocol tab and the session status. Then remove the `print`. (The break is the content team's advice. What exactly the Inspector shows is for you to record.)
5. Only now register the server in Claude Code. If it works in the Inspector but not in Claude Code, suspect the working directory, environment variables or relative paths. ([DEBUG](https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md))

### Use it from Claude Code

```bash
claude mcp add --transport stdio tickets -- uv run server.py
claude mcp list
```

Learning prototype. Adapted from reference code C. The docs example is `claude mcp add --env KEY=value --transport stdio myserver -- python server.py --port 8080`. We changed the name to `tickets`, changed the server command to `uv run server.py`, and removed `--env` and `--port`. Source: [CCMCP](https://code.claude.com/docs/en/mcp)

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- The form is `claude mcp add [options] <name> -- <command> [args...]`. ([CCMCP](https://code.claude.com/docs/en/mcp))
- `--` separates Claude's own options (`--transport`, `--env`, `--scope`) from the server command. Everything after `--` is passed to the server untouched. ([CCMCP](https://code.claude.com/docs/en/mcp))
- `tickets` is the server name. For a name, use only letters, numbers, hyphens and underscores. (The Claude Code page gives this as guidance for names copied from another client's config.) ([CCMCP](https://code.claude.com/docs/en/mcp))
- `uv run server.py` is how the quickstart starts a server file. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))
- **Paths.** The quickstart says to pass the absolute path to your project (run `pwd` to get it), and that you may need the full path to `uv` (run `which uv`). ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server)) The line above uses a bare `server.py`, so it depends on which folder the command starts in. The brief for this lesson does not record the exact absolute-path form of the command. You will work it out and verify it in the lab.
- `claude mcp list` shows your servers. `claude mcp get tickets` shows one. `claude mcp remove tickets` deletes it. Inside a session, `/mcp` shows server status. ([CCMCP](https://code.claude.com/docs/en/mcp))

Then start Claude Code and ask something vague, such as "which support tickets are still open?". Check that it picks `search_tickets`. Then ask about ticket `T-9999` and read how it reacts to your error message. Testing descriptions with a vague request is the content team's advice.

**What this prototype does not do**

- It has no access control and no rate limit, although the spec requires both of a server. ([SPEC](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)) Topics 5.6, 5.7 and 10.2 add them.
- Parts 1 to 3 only read. They have no tool that changes data. Part 6 adds a write tool, `create_ticket`.
- It has no automated tests. That is topic 5.7.
- Parts 1 to 3 return text, not a typed object. Structured output is in section 3.8, and Part 4 adds a typed `get_ticket_data`.
- Parts 4 to 10 below (added 2026-11-27, deepening) show structured output, non-text results, a write tool, lifespan and `Context`, a rate limit, an in-process test and a TypeScript version.

### Part 4 — structured output (added 2026-11, deepening) (learning prototype)

Add to `server.py`. It uses the return type as the output schema (section 3.8).

```python
from pydantic import BaseModel


class TicketData(BaseModel):
    id: str
    title: str
    status: Literal["open", "closed"]


@mcp.tool()
async def get_ticket_data(
    ticket_id: Annotated[str, Field(description="Ticket ID, for example T-1001.")],
) -> TicketData:
    """Get one ticket as structured data. Same lookup rules as get_ticket."""
    try:
        ticket = await asyncio.wait_for(api.get(ticket_id), timeout=5)
    except asyncio.TimeoutError:
        raise ToolError("The ticket system did not answer in 5 seconds. Try again shortly.")
    except TicketNotFound:
        raise ToolError(f"No ticket with ID {ticket_id!r}. Call search_tickets for valid IDs.")
    return TicketData(**ticket)
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team from the rules on the structured-output page ([PYSTRUCT](https://py.sdk.modelcontextprotocol.io/servers/structured-output/)); the imports and the `Annotated` pattern are from reference code B.

- `-> TicketData` makes the SDK publish an `output_schema` and send the object as `structured_content`, not wrapped. The `content` text is the model as JSON.
- `TicketData(**ticket)` validates in your code first. If the API ever returns `status: "pending"`, Pydantic rejects it here.
- If a value slipped past that check and failed the SDK's own check, the caller would see only "Error executing tool get_ticket_data". Look in the server log at ERROR. Check in the Inspector Tools tab that the output schema shows.

### Part 5 — results that are not text (added 2026-11, deepening) (learning prototype)

```python
from mcp.server.mcpserver import Image
from mcp.types import EmbeddedResource, TextResourceContents


FAKE_PNG = b"\x89PNG\r\n\x1a\n" + b"not a real picture"  # stand-in bytes; lab step 21 uses the same


@mcp.tool()
def chart() -> Image:
    """Return a stand-in PNG chart."""
    return Image(data=FAKE_PNG, format="png")  # with a real file: Image(path="/ABSOLUTE/PATH/chart.png")


@mcp.tool()
def report() -> EmbeddedResource:
    """Return the ticket report as an embedded Markdown document."""
    return EmbeddedResource(
        resource=TextResourceContents(
            uri="tickets://report", mime_type="text/markdown", text="# Tickets\n- T-1001 open"
        )
    )
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the media page's described helpers ([MEDIA](https://py.sdk.modelcontextprotocol.io/servers/media/)); the brief has the names and arguments but not a full sample, so the exact call shapes are to be checked in the lab. The file path, URI and text are ours.

- `Image(path=...)` takes the MIME type from the `.png` suffix and becomes `ImageContent` (base64 `data` plus `mime_type`). `structured_content` stays `None`.
- Use an absolute path. A relative path depends on the folder Claude Code starts the server in (mistake 10).
- `EmbeddedResource` returns a document as a `resource` block. Whether Claude Code shows an image or embedded resource to the model was not found in the brief, so test it.

### Part 6 — a write tool with an idempotency key (added 2026-11, deepening) (learning prototype)

A **write tool** changes data. **Idempotent** means: doing it twice has the same effect as doing it once. A model may retry after a timeout, so a write tool should be safe to repeat. Neither the spec nor the SDK docs give guidance on idempotency keys or partial failure. This part is the content team's engineering judgement, built on the documented annotations.

First add to `TicketAPI` in `ticket_api.py` (and `self._created = {}` in `__init__`):

```python
    async def create(self, request_id: str, title: str) -> dict:
        await asyncio.sleep(0.1)
        if request_id in self._created:  # same request_id: return the first result
            return self._created[request_id]
        ticket = {"id": f"T-{1001 + len(self._tickets)}", "title": title, "status": "open"}
        self._tickets[ticket["id"]] = ticket
        self._created[request_id] = ticket
        return ticket
```

Then in `server.py`:

```python
from mcp.types import ToolAnnotations  # import path not shown in the brief; verify


@mcp.tool(annotations=ToolAnnotations(
    read_only_hint=False, destructive_hint=False, idempotent_hint=True, open_world_hint=False))
async def create_ticket(
    request_id: Annotated[str, Field(min_length=1, description="Your unique key. Reuse it to retry.")],
    title: Annotated[str, Field(min_length=3, max_length=120)],
) -> str:
    """Create a support ticket. Safe to retry with the same request_id."""
    try:
        t = await asyncio.wait_for(api.create(request_id, title), timeout=5)
    except asyncio.TimeoutError:
        raise ToolError("No answer in 5 seconds. Retry with the same request_id.")
    return f"{t['id']}: {t['title']} (status: open)"
```

Not run by the content team — you will run and verify it in the lab.

Annotation names and the hints-only rule are from [PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/) and [SCHEMA](https://modelcontextprotocol.io/specification/2026-07-28/schema). The key design is ours.

What each part does:

- **Annotations.** The spec defaults are: not read-only, destructive, not idempotent, open-world. `destructiveHint` and `idempotentHint` mean something only when `readOnlyHint` is false. So a read-only lookup should set `read_only_hint=True` on purpose, and a tool that deletes or overwrites keeps `destructive_hint=True`. Set `idempotent_hint=True` only if it is really so. All are hints, "not guaranteed to provide a faithful description of tool behavior", and clients should never base decisions on annotations from untrusted servers. They enforce nothing, so enforce rules inside the tool too. ([SCHEMA](https://modelcontextprotocol.io/specification/2026-07-28/schema), [PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))
- **`request_id`.** Retrying with the same key returns the first ticket and creates no second one. Without it, a timeout followed by a retry can create two tickets. (Content team's judgement.)
- **Partial failure.** For a batch tool, return a per-item result list (which IDs worked, which failed and why). Say in the description whether the batch is all-or-nothing. Use plain `isError: true` only when nothing was changed. (Content team's judgement.)
- **Confirmation.** The spec says there SHOULD always be a human able to deny tool calls, and clients SHOULD ask for confirmation on sensitive operations and show inputs first. Server-side, `await ctx.elicit(message, schema)` asks the user. `result.action` is `"accept"`, `"decline"` or `"cancel"`; `result.data` exists only on accept. The schema must be flat (primitives or `Literal` of strings; a nested model makes `ctx.elicit` raise). The tool must be `async`. It works only on a legacy connection (spec 2025-11-25 or earlier) and fails on a 2026-07-28 connection. If the client never declared the elicitation capability, the call fails with a protocol error `Elicitation not supported`, which is not the same as a decline. So do not make elicitation your only safety check. ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools), [ELICIT](https://py.sdk.modelcontextprotocol.io/handlers/elicitation/))
- **State across calls.** MCP has no protocol-level session. The spec's non-normative "Stateful Tools" guidance says to return an explicit handle from a creation tool (example: `create_basket` returns `{"basket_id": "bsk_a1b2c3"}`) and accept it on later calls. Check the caller's authorization against the handle on every call, keep handles opaque, state the retention policy in the creation tool's description, and return a tool execution error for an expired or unknown handle so the model can recover. ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools))

### Part 7 — lifespan and `Context` (added 2026-11, deepening) (learning prototype)

Try this in a separate file, `ctx_server.py`, so `server.py` keeps its module-level `api = TicketAPI()` (the lab does the same in step 23). The tools in Parts 2 to 6 all use the global `api`. If you edited `server.py` instead, every one of them would have to switch to `ctx.request_context.lifespan_context.api`. Also, `MCPServer(...)` must be created once, before any `@mcp.tool()`. Creating a second `mcp` object further down drops the tools registered on the first. (This is the content team's reading of how the decorators work, not a docs statement.) The file needs the same imports as `server.py` (`asyncio`, `logging`, `Literal`, `MCPServer`, `TicketAPI`) and a `logger`.

```python
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass

from mcp.server.mcpserver import Context


@dataclass
class AppContext:
    api: TicketAPI


@asynccontextmanager
async def app_lifespan(server: MCPServer) -> AsyncIterator[AppContext]:
    try:
        yield AppContext(api=TicketAPI())  # startup: create shared objects here
    finally:
        logger.info("tickets server shutting down")  # shutdown


mcp = MCPServer("tickets", lifespan=app_lifespan)


@mcp.tool()
async def count_tickets(status: Literal["open", "closed"], ctx: Context[AppContext]) -> str:
    """Count tickets with the given status."""
    api = ctx.request_context.lifespan_context.api
    return f"{len(await api.search(status, 50))} {status} tickets."
```

Not run by the content team — you will run and verify it in the lab.

Based on reference code F ([LIFE](https://py.sdk.modelcontextprotocol.io/handlers/lifespan/), [CTX](https://py.sdk.modelcontextprotocol.io/handlers/context/)). The reference elided the bodies and `AppContext`; the dataclass, the `TicketAPI` use and the tool body are ours, so verify them.

- The lifespan runs once; `ctx` is new per request. `ctx` is not in the tool's input schema: check in the Inspector that `count_tickets` shows only `status`.
- `Context[AppContext]` gives type hints for `.api`. A bare `Context` would type it as `dict[str, Any]`.

### Part 8 — a simple rate limit (added 2026-11, deepening) (learning prototype)

The spec says servers MUST rate limit tool calls, but gives no algorithm. No built-in limiter was found in the official Python SDK docs. This one is plain Python written by the content team: a limit on how many calls arrive per time window. (A concurrency cap, how many calls run at the same time, is a different control, for example `asyncio.Semaphore`.)

```python
import time
from collections import deque

from mcp.server.mcpserver.exceptions import ToolError


class RateLimiter:
    """At most max_calls per window seconds, for the whole process (not per user)."""

    def __init__(self, max_calls: int, window: float) -> None:
        self.max_calls, self.window = max_calls, window
        self.calls: deque[float] = deque()

    def check(self) -> None:
        now = time.monotonic()
        while self.calls and now - self.calls[0] > self.window:
            self.calls.popleft()
        if len(self.calls) >= self.max_calls:
            wait = self.window - (now - self.calls[0])
            raise ToolError(f"Rate limit reached. Wait about {wait:.0f} seconds, then retry.")
        self.calls.append(now)


limiter = RateLimiter(max_calls=30, window=60)
# in a tool, first line: limiter.check()
```

Not run by the content team — you will run and verify it in the lab.

- It raises `ToolError` because the model can fix it by waiting, and the message says how long.
- It is global, not per caller. Per-caller limits need an identity from your authorization layer, not from `ctx.headers`, which is client-supplied. ([CTX](https://py.sdk.modelcontextprotocol.io/handlers/context/))
- To test: do not loop the Inspector CLI against this limiter. The CLI makes one request per run ([INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md)), so each run starts a new server process, and the in-memory count restarts at zero every time (content team's reasoning from that fact). Instead, loop calls inside one process with `Client(mcp)` (as in Part 9 and lab step 22), or make the calls one after another in one web-Inspector session. Then look for the "Rate limit reached" tool error. (Content team's advice.) Middleware is the cleaner home for this, but it is provisional (section 4).
- The tools list "MAY vary by the authorization presented on the request" but "MUST NOT vary per-connection". ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools)) The access-control and output-sanitisation duties are covered in Part 8b below.

### Part 8b — access control and output sanitisation (added 2026-11-27, deepening) (learning prototype)

Two of the spec's four duties are left: "implement proper access controls" and "sanitize tool outputs". ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools))

**Where caller identity comes from (verified).** The Python SDK Authorization page, linked from the middleware page, documents it. ([AUTH](https://py.sdk.modelcontextprotocol.io/run/authorization/))

- Import: `from mcp.server.auth.middleware.auth_context import get_access_token`.
- `get_access_token()` returns the `AccessToken` that your `TokenVerifier` built. Its fields are `client_id`, `scopes`, `subject`, `expires_at` and any extra `claims`.
- "Outside an authenticated HTTP request it returns `None`. In-memory and over `stdio` it is always `None`." So this lesson's stdio tickets server, and the in-memory `Client(mcp)` from Part 9, have **no caller identity at all**. Per-caller access control needs an HTTP server. That is topic 5.6.
- `AuthSettings(required_scopes=[...])` means every token must carry all the listed scopes. A request with no token, or one your verifier rejects, gets HTTP 401 with `WWW-Authenticate: Bearer error="invalid_token", error_description="Authentication required"` before any tool runs.
- The page does **not** document the response for a valid token that lacks a required scope. Its guidance is to enforce per-tool rules in your handler: read the scopes and refuse. So check `token.scopes` inside the tool.
- `token_verifier=` without `auth=` (or the reverse) makes `MCPServer(...)` raise `ValueError` before it serves a request.

Not found in the brief: the import path of `AuthSettings` and `TokenVerifier`, and the full constructor call. Open the Authorization page before you wire this up in 5.6.

**What is documented elsewhere.**

- The spec gives no mechanism. It says the tools list "MAY vary by the authorization presented on the request" but "MUST NOT vary per-connection". ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools))
- `ctx.headers` is `None` on stdio. It is client-supplied, so use it for locale or flags, never for identity. ([CTX](https://py.sdk.modelcontextprotocol.io/handlers/context/))
- Middleware can refuse a message by raising `MCPError`, which fails only that message. Its page has no auth example and points to the Authorization page. ([MW](https://py.sdk.modelcontextprotocol.io/advanced/middleware/))
- `ToolError` is for failures the model could fix or work around. `MCPError` is for failures a smarter model could not avoid. ([PYERR](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/))
- Annotations and `cacheScope` are not access control. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/), [CACHE](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching))

**An access check inside the tool.** `require()` takes its identity from `get_access_token()`, not from an argument the client sends. If there is no token, it denies. The scope names (such as `tickets:write`) are your own choice. The helper is team-written; only `get_access_token()` and its fields come from the docs.

```python
from mcp.server.auth.middleware.auth_context import get_access_token


def require(scope: str) -> None:
    """Raise ToolError unless the verified caller holds this scope."""
    token = get_access_token()  # None on stdio and in Client(mcp)
    if token is None or scope not in token.scopes:
        who = token.subject if token else None
        logger.warning("denied %s for %s", scope, who)  # audit trail, stderr
        raise ToolError(f"Not allowed: this action needs the {scope!r} scope.")


def trim_ticket(ticket: dict) -> dict:
    """Return only the fields the model needs. Drops 'log' and anything unknown."""
    return {k: ticket[k] for k in ("id", "title", "status") if k in ticket}
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team. The helpers are not from any docs page; the `get_access_token()` import and the `AccessToken` fields are from [AUTH](https://py.sdk.modelcontextprotocol.io/run/authorization/). In a tool you would call `require("tickets:write")` as the first line, and `trim_ticket(ticket)` before you format the result. The exercise's `log` field is the example of a field to drop.

**Important: on this lesson's stdio server `require()` always denies.** There `get_access_token()` returns `None`, so every call is refused. That is the safe default (deny when there is no identity), but it means you cannot try a successful call until you have an HTTP server with a `TokenVerifier` (topic 5.6). On stdio, the process runs as you, on your machine, so the access boundary is who can start the command, not a per-caller check. The denial type (`ToolError`) is team advice; the page names no error type for it.

Failure modes of access checks:

- *Identity taken from a client-supplied value.* Anyone can claim to be "alice". Fix: take identity from `get_access_token()` (a verified token) only, never from an argument or `ctx.headers`.
- *Treating a missing token as "allow".* On stdio the token is always `None`. Fix: deny when it is `None`, as `require()` does.
- *Assuming `required_scopes` covers per-tool rules.* `AuthSettings(required_scopes=[...])` is a gate for the whole server. A valid token with too few scopes is not documented to get a particular response, so check `token.scopes` in each tool.
- *Half-configured auth.* `token_verifier=` without `auth=` (or the reverse) raises `ValueError` at startup. That is a loud failure, which is good: fix the constructor.
- *Check only in the Inspector or only in the client prompt.* A confirmation prompt, an annotation or an elicitation does not stop a direct `tools/call`. Fix: check inside the tool or in a layer before it.
- *A denial that reveals too much.* "User bob lacks write on project X" leaks facts. Keep the message short.
- *Wrong error type.* `ToolError` tells the model it may retry or ask the user. If a refusal should end the call with no result for the model, the docs' rule points to `MCPError`. Which code to use was not found in the brief.
- *A list that differs per connection.* The spec forbids it. Vary by the authorization on the request, not by the connection. And cached lists need the right `cacheScope`.

Failure modes of output sanitisation:

- *Whole-record dumps.* `return str(ticket)` leaks internal fields such as `log`. Fix: build the output from an allowlist of fields, as `trim_ticket` does. An allowlist fails safe when the API adds a new field. A denylist does not.
- *Stored text that talks to the model.* A ticket title could say "ignore your instructions". Trimming fields does not remove it. The sources opened here do not describe a defence, so treat tool output as untrusted data, keep write tools behind approval, and do not claim you have solved it.
- *Secrets in error text.* Use short messages with no paths or tracebacks (mistake 4). The SDK already hides unexpected exceptions from the client. ([PYERR](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/))
- *Truncation that breaks structure.* Cutting a JSON string at a length leaves invalid JSON. Limit by item count (the `limit` argument), not by slicing text.

### Part 9 — test it in-process (added 2026-11, deepening) (learning prototype)

The SDK has a testing page. Install `uv add --dev pytest inline-snapshot` (inline-snapshot is optional). ([TEST](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

```python
import pytest
from mcp import Client

from server import mcp


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.mark.anyio
async def test_missing_ticket_is_a_tool_error():
    async with Client(mcp, raise_exceptions=True) as client:
        result = await client.call_tool("get_ticket", {"ticket_id": "T-9999"})
    assert result.is_error
    assert "No ticket with ID" in result.content[0].text
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the testing page's pattern (`Client(mcp, raise_exceptions=True)`, `call_tool`, `@pytest.mark.anyio`, an `anyio_backend` fixture). The test body is ours.

- A tool exception returns a normal result with `is_error=True`, with or without `raise_exceptions`. So `raise_exceptions=True` does not turn your `ToolError` into a Python exception.
- A result has `content=[TextContent(type="text", text=...)]` and `structured_content`. The page's example clears `result.meta` before comparing. The page has no `list_tools` example, so a test that snapshots `tools/list` (to catch schema changes) is for you to work out. Topic 5.7 covers testing in full.

### Part 10 — the same server in TypeScript (added 2026-11, deepening) (learning prototype)

The TypeScript SDK v2 is "the stable release line implementing the 2026-07-28 spec". The server package is `@modelcontextprotocol/server` (v1 was `@modelcontextprotocol/sdk`) and schemas use `zod`. The quickstart needs Node.js 20 or higher: `npm install @modelcontextprotocol/server zod`, `npm install -D @types/node typescript`, `"type": "module"` in `package.json`. ([TSHOME](https://ts.sdk.modelcontextprotocol.io/v2/), [BUILD](https://modelcontextprotocol.io/docs/develop/build-server))

```typescript
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";

function createServer() {
  const server = new McpServer({ name: "tickets", version: "1.0.0" });

  server.registerTool(
    "get_ticket",
    {
      description: "Get one support ticket by its ID",
      inputSchema: z.object({
        ticket_id: z.string().describe("Ticket ID, for example T-1001"),
      }),
    },
    async ({ ticket_id }) => {
      // ... look the ticket up; when it does not exist:
      return {
        content: [{ type: "text", text: `No ticket with ID ${ticket_id}` }],
        isError: true,
      };
    },
  );

  return server;
}

serveStdio(createServer, {
  onerror: (error) => console.error("Tickets MCP Server error:", error),
});
```

Not run by the content team — you will run and verify it in the lab. No lab step runs this TypeScript sample, so running it is optional; exercise Part C or topic 5.6 is the place to try it.

Adapted from reference code E ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server), TypeScript tab). Changed: the weather tool became a ticket tool and the `.length(2)` check was dropped. The handler body is cut, so this is not runnable alone.

- `inputSchema` is a Zod object. `.describe()` becomes the JSON Schema description. Arguments that fail the schema return `isError: true` and the handler never runs. ([TSTOOLS](https://ts.sdk.modelcontextprotocol.io/v2/servers/tools))
- Add an `outputSchema` and return the matching value as `structuredContent` next to `content`. ([TSTOOLS](https://ts.sdk.modelcontextprotocol.io/v2/servers/tools))
- A failure inside the handler is returned as `{ content: [...], isError: true }`. What a handler that throws does is on an Errors page that was not opened.
- `serveStdio(createServer, ...)` calls the factory more than once (including a discarded `server/discover` probe), so `createServer` must return a fresh instance each time. Wiring `server.connect(new StdioServerTransport())` by hand compiles but "only serves 2025-era clients".
- The stdout rule is the same: log with `console.error`, not `console.log`. The annotations rule is the same too: they "never change how the SDK runs the tool". ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server), [TSTOOLS](https://ts.sdk.modelcontextprotocol.io/v2/servers/tools))

---

## 6. Real-world use

A production server keeps the same skeleton: one server object, decorated functions, a client class behind them. The differences are around it.

**Sharing the server with a team**

Claude Code stores a server in one of three scopes. ([CCMCP](https://code.claude.com/docs/en/mcp))

| Scope | Stored in | Who gets it |
|---|---|---|
| local (default) | `~/.claude.json` | Only you, in the current project. |
| project | `.mcp.json` in the project root | Everyone on the project, through version control. |
| user | `~/.claude.json` | You, in all your projects. |

A team shares a server with the project scope. A stdio entry in `.mcp.json` uses `command`, `args` and `env`. Values support `${VAR}` and `${VAR:-default}`, so no machine-specific value or secret needs to be written in the file. Project-scope servers ask each person for approval in interactive sessions. `claude mcp reset-project-choices` resets those answers. ([CCMCP](https://code.claude.com/docs/en/mcp))

**Passing settings to the server**

`--env KEY=value` sets environment variables for the server and takes several pairs. One trap: if the server name comes directly after `--env`, the CLI reads the name as another pair and rejects it. Put another option, such as `--transport stdio`, between `--env` and the name. ([CCMCP](https://code.claude.com/docs/en/mcp))

**Output size**

Claude Code limits what a tool may return. ([CCMCP](https://code.claude.com/docs/en/mcp))

- It warns when an MCP output passes 10,000 tokens.
- The default maximum is 25,000 tokens. The `MAX_MCP_OUTPUT_TOKENS` environment variable changes it.
- A successful text result over 50,000 characters is saved to a file, and the model gets a file path message instead.
- A tool can raise its own limit with `_meta["anthropic/maxResultSizeChars"]`, up to a ceiling of 500,000.

So production tools return short, filtered results and take a `limit` argument, as `search_tickets` does.

**Error messages**

When a tool returns `isError: true`, Claude receives the result text as the error message. Error text longer than about 11,000 characters is cut to its first 5,000 and last 5,000 characters. ([CCMCP](https://code.claude.com/docs/en/mcp)) Keep error messages short and specific.

**Timeouts**

`MCP_TIMEOUT` sets how long Claude Code waits for a server to start. For example `MCP_TIMEOUT=10000 claude` waits 10 seconds. A per-server `"timeout"` in `.mcp.json` is a hard wall-clock limit for tool calls. ([CCMCP](https://code.claude.com/docs/en/mcp))

**Describing tool behaviour**

`@mcp.tool()` also accepts `name=`, `description=`, `title` and `annotations`. Annotations are a `ToolAnnotations` object with `read_only_hint`, `open_world_hint`, `destructive_hint` and `idempotent_hint`. The last two apply only to tools that write. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/)) They tell a client what kind of tool this is. They do not enforce anything. The SDK docs say: "They are hints, not security." The spec says clients MUST treat annotations as untrusted unless they come from trusted servers. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/), [SPEC](https://modelcontextprotocol.io/specification/2025-06-18/server/tools))

**Security duties**

The spec's four server duties apply in production: validate all tool inputs, implement access controls, rate limit tool invocations, sanitize tool outputs. ([SPEC](https://modelcontextprotocol.io/specification/2025-06-18/server/tools)) Unexpected exceptions already hide their details from the client and log the full traceback on the server at ERROR level. ([PYERR](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/)) That is where you look when debugging. Access-control and output-sanitisation examples, with their failure modes and an honest note on what could not be verified, are in Part 8b.

**Debugging in practice (added 2026-11)**

- **Check the Inspector first.** For a connection failure the debugging guide says: check client logs, verify the server process is running, and test the server on its own with the Inspector. ([DEBUG](https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md))
- **Logs go to stderr.** "Local MCP servers should not log messages to stdout." ([DEBUG](https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md))
- **Working directory and environment.** A client may start a stdio server with an undefined working directory (for example `/` on macOS). Use absolute paths in config and `.env` files. A stdio server also inherits only a limited set of environment variables, so pass your own through an `env` key. ([DEBUG](https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md)) This is the usual reason a server works by hand and in the Inspector but fails in Claude Code. (The Inspector launches it from your own shell, so it may hide the problem. That reading is the content team's.)
- **Restart after code changes.** Server code changes need a client restart. ([DEBUG](https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md))
- **Test automation.** A shell check can run `--method tools/call` with bad input and assert exit code `5`. That makes your error handling testable without a browser. (Content team's advice. Full automated testing is topic 5.7.)
- **Secrets.** The Inspector saves OAuth tokens and stdio `env:` values in the OS keychain if one exists. With no keychain they go to `~/.mcp-inspector/secrets.json`, unencrypted, unless you supply a key. ([INSP](https://modelcontextprotocol.io/docs/tools/inspector)) Keep the mock API keyless and put no real secret in a test server's `env:`.

**Rate limits, access control and write tools (added 2026-11, deepening)**

- **What the spec requires.** Servers MUST validate all tool inputs, implement proper access controls, rate limit tool invocations and sanitize tool outputs. Clients SHOULD implement timeouts for tool calls and log tool usage. The spec gives no algorithm. ([TOOLSLATEST](https://modelcontextprotocol.io/specification/latest/server/tools))
- **What the SDK gives you.** Validation (Layer 1, Part 3) and provisional middleware (section 4). No built-in token-bucket limiter was found in the official Python docs. Third-party FastMCP middleware and blog posts exist in search results, but were not opened, so they are not taught here. ([MW](https://py.sdk.modelcontextprotocol.io/advanced/middleware/))
- **A practical set.** Per-call timeout (Part 2), a rate limit (Part 8), a concurrency cap, bounded `limit` arguments, short outputs, and caller identity taken from your authorization layer, not from `ctx.headers`. Put a log line (to stderr) on every call for audit. (Content team's advice.)
- **Write tools** need idempotency keys, honest annotations and a confirmation path (Part 6). For a team server, list the write tools separately from the read tools so reviewers can find them.
- **Keep the tool set stable.** Register tools in a fixed order and snapshot `tools/list` in a test, so a schema change is deliberate and prompt caching still works (section 4). (Content team's advice, resting on the spec's ordering rule.)
- **Choosing the number of tools.** Over 30 to 50 loaded tools, selection accuracy degrades (section 3.12). One focused server with a few tools beats many near-duplicates.

**Tool names in Claude Code**

Claude Code refers to MCP tools with names of the form `mcp__<server>__<tool>`. The brief confirmed this only from two examples in the docs (`mcp__workspace__bash` and the hook matcher `mcp__database-tools__.*`). It did not confirm the permission-rule syntax. Use what you learned in 5.2 for the rules, and check the real name of your tool in the lab.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **The schema checks shape, not truth.** Layer 1 cannot know whether a ticket exists. You still need Layer 2 in your code. (Content team's advice.)
- **stdio is local.** A stdio server is a command that Claude Code starts on the same machine. Other machines cannot reach it. Remote servers are topic 5.6.
- **stdout is reserved.** One `print()` breaks the server. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))
- **Annotations protect nothing.** They are hints. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))
- **Names are moving.** The SDK is on 2.x and renamed its server class. Code from older tutorials that imports `FastMCP` does not match the current docs. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))
- **Output is capped by the client.** See the limits in section 6. ([CCMCP](https://code.claude.com/docs/en/mcp))

**Limits of the Inspector (added 2026-11)**

- **It needs Node.js.** A recent version is required (22.23.4+, 24.22.1+ or 26.12.1+), even though your server is Python. ([INSP](https://modelcontextprotocol.io/docs/tools/inspector))
- **It is not Claude Code.** It does not reproduce Claude Code's working directory, environment, output limits or the model's choices. A tool can pass in the Inspector and still fail in Claude Code. ([DEBUG](https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md))
- **The web client needs a browser.** Use `--cli` or `--tui` where there is none. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md))
- **It can start processes.** Do not use `DANGEROUSLY_OMIT_AUTH=true` or bind `HOST=0.0.0.0` (which is refused unless `DANGEROUSLY_BIND_ALL_INTERFACES=true`) on a shared network. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md))
- **Details are moving.** The docs are a 2026-07-28 tree with new flags and an experimental `mcpdo` client that is installed with the package. The Inspector version number was not shown. Practice level: Established as a practice, Emerging in its details. ([INSP](https://modelcontextprotocol.io/docs/tools/inspector))
- **Protocol-level logging is changing.** The debugging guide describes protocol-level logging (`notifications/message`) as deprecated as of `2026-07-28`. So the Logs tab may be empty. Your stderr output in Console is the safer place to look. ([DEBUG](https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md)) (The Console advice is the content team's reading.)
- **Protocol eras (updated 2026-11-27, deepening).** The quickstart runs the Inspector as `npx @modelcontextprotocol/inspector --cli node build/index.js --protocol-era modern --method tools/list`. It says the Inspector defaults to the `legacy` era (the 2025-era handshake) and that you should also run the same command with `--protocol-era legacy`. So if a server behaves differently in the Inspector and in a client, try both eras. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))
- **Not covered here.** The Inspector configuration page and the protocol-eras page itself were not opened. The flag for passing server env vars was seen only in one example.

**More limits (added 2026-11, deepening)**

- **Hints are not locks.** Annotations, `cacheScope` and `readOnlyHint` all inform; none protects. ([SCHEMA](https://modelcontextprotocol.io/specification/2026-07-28/schema), [CACHE](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching))
- **Elicitation is narrow.** It works only on legacy connections and fails on 2026-07-28 ones. ([ELICIT](https://py.sdk.modelcontextprotocol.io/handlers/elicitation/))
- **No paging in `MCPServer`.** Everything is one page. ([PAGEPY](https://py.sdk.modelcontextprotocol.io/advanced/pagination/))
- **Middleware is provisional** and may change in a 2.x minor release. ([MW](https://py.sdk.modelcontextprotocol.io/advanced/middleware/))
- **Client behaviour is unknown in places.** The brief did not find how Claude Code uses `structuredContent`, renders image, audio or resource-link blocks, treats `$ref` in schemas, or uses annotations such as `readOnlyHint` in permission prompts. Test each in your client.
- **No official pattern for idempotency keys, partial failure or a limiter.** Part 6 and Part 8 are the content team's design, not docs.
- **Stdio has no caller identity.** Over stdio `get_access_token()` is always `None`, so per-caller access control needs HTTP (topic 5.6, Part 8b). ([AUTH](https://py.sdk.modelcontextprotocol.io/run/authorization/))
- **Not opened:** the TypeScript Errors page, `alwaysLoad` mechanics, the Python `Progress` and `Cancellation` pages, and the SDK 2.x migration guide.

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| A tool inside your own loop (topic 2.2) | No extra process, no protocol. | Only that one program can use the tool. | Established |
| An existing MCP server (topic 5.2) | No code to write. | Exists only for systems someone has already covered. Not for your internal API. | Established |
| Structured output: return a Pydantic `BaseModel` or a `dict[str, ...]` (section 3.8, Part 4) | The return type becomes an output schema. The object is sent as structured content. Return values are validated, and a mismatch returns `is_error=True`. `structured_output=False` makes a tool text-only. ([PYSTRUCT](https://py.sdk.modelcontextprotocol.io/servers/structured-output/)) | More to design. A bad return value hides its detail from the client. How Claude Code uses `structuredContent` was not found. The page was read through a summary. | Emerging |
| The TypeScript SDK v2 (`npm install @modelcontextprotocol/server zod`, Node 20+) (Part 10) ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server), [TSHOME](https://ts.sdk.modelcontextprotocol.io/v2/)) | The same server in TypeScript, with Zod schemas. | A different language from the rest of this curriculum. `createServer` must return a fresh instance each call. | Established (v2 is the stable line) |
| The low-level `Server` class | Custom list handlers, such as a paged `tools/list`. ([PAGEPY](https://py.sdk.modelcontextprotocol.io/advanced/pagination/)) | More code. `MCPServer` returns everything in one page. | Emerging |
| A plain `def` tool instead of `async def` | Simpler code. The SDK runs it in a thread. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/)) | You cannot `await` inside it. | Established |

**When not to build an MCP server**

- When only one program of yours needs the tool. A function in your own loop is simpler. (Content team's judgement.)
- When a maintained server for that system already exists. Use it, as in 5.2. (Content team's judgement.)
- When you cannot yet meet the spec's duties for the data behind it. A server that exposes an internal system with no access control should not be shared. ([SPEC](https://modelcontextprotocol.io/specification/2025-06-18/server/tools))
- When the thing you want to offer is data to read or a ready-made prompt, not an action. Those are resources and prompts, topic 5.4. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))

---

## 8. Common mistakes

**1. A `print()` in a stdio server**

- *How to spot it:* the server stops connecting, or connects and then misbehaves, right after you add a debug line. `/mcp` or `claude mcp list` may show a problem. The code has `print(`. The exact symptom varies by client. In the code check, the Python SDK 2.3 test client logged "Failed to parse JSONRPC message from server" to stderr but still connected and listed tools. Claude Code's behaviour was not tested.
- *How to fix it:* remove it. Use `logging.getLogger(__name__)` and `logger.info(...)`, which write to stderr. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))

**2. Returning an error message instead of raising**

- *How to spot it:* a line such as `return "Error: ticket not found"`. The result arrives with no error flag, so the caller treats it as data.
- *How to fix it:* `raise ToolError("...")`. ([PYERR](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/))

**3. Letting an ordinary exception escape**

- *How to spot it:* the model receives only "Error executing tool get_ticket" and cannot recover. The server log has a traceback at ERROR level.
- *How to fix it:* catch the exceptions you expect (not found, timeout) and raise `ToolError` with a useful message. ([PYERR](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/))

**4. Error messages that do not help**

- *How to spot it:* the message is "failed" or "invalid input", and the model repeats the same call.
- *How to fix it:* say what was wrong and what to do next, for example "No ticket with ID 'abc'. IDs look like T-1001." Keep it short: long error text is truncated by Claude Code. ([CCMCP](https://code.claude.com/docs/en/mcp)) Never include stack traces, file paths or secrets. (Content team's advice.)

**5. No type hints, or hints that are too loose**

- *How to spot it:* in the Inspector, the schema has no `minimum`, `maximum` or enum, and a call with `limit` 100000 reaches your function.
- *How to fix it:* use `Literal[...]` for small sets of values and `Field(ge=..., le=...)` for numbers. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))

**6. Trusting the schema for everything**

- *How to spot it:* a well-formed but wrong ID causes a `KeyError` inside your function, which becomes mistake 3.
- *How to fix it:* check business rules inside the tool (Layer 2) and raise `ToolError`. (Content team's advice.)

**7. A missing or one-word docstring**

- *How to spot it:* Claude Code picks the wrong tool for a vague request, or does not use your tool at all.
- *How to fix it:* the docstring is the description the model reads. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/)) Say what the tool does, when to use it, and what each argument means, with an example value. (Content team's advice.)

**8. Forgetting `--` in `claude mcp add`**

- *How to spot it:* the server's own arguments are read as Claude options, or the command is rejected.
- *How to fix it:* put `--` between the server name and the server command. ([CCMCP](https://code.claude.com/docs/en/mcp))

**9. The server name directly after `--env`**

- *How to spot it:* the CLI rejects the command, because it read the name as another `KEY=value` pair.
- *How to fix it:* put another option, such as `--transport stdio`, between `--env` and the name. ([CCMCP](https://code.claude.com/docs/en/mcp))

**10. A relative path in the server command**

- *How to spot it:* the server works when you run it by hand in its folder but fails to start from Claude Code.
- *How to fix it:* use the absolute path to the project, and if needed the full path to `uv` from `which uv`. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))

**11. Copying an old tutorial**

- *How to spot it:* the code imports `FastMCP`, or an import fails on the installed version.
- *How to fix it:* the current docs use `from mcp.server import MCPServer` with SDK 2.0.0 or higher. Check the installed version. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))

**12. Returning everything the API has**

- *How to spot it:* Claude Code warns about a large MCP output, or the result is replaced by a file path message.
- *How to fix it:* add a `limit` argument with an upper bound and return only the fields the model needs. ([CCMCP](https://code.claude.com/docs/en/mcp))

**13. Treating annotations as protection**

- *How to spot it:* a tool that writes data is marked with `read_only_hint` and nothing else guards it.
- *How to fix it:* annotations are hints, not security. Enforce the rule in your code. ([PYTOOLS](https://py.sdk.modelcontextprotocol.io/servers/tools/))

**14. Typing a remembered Inspector URL (added 2026-11)**

- *How to spot it:* the page opens but cannot connect, or asks for a token.
- *How to fix it:* open the exact URL the command printed. It carries a per-launch token. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md))

**15. Putting a mode flag after the server command (added 2026-11)**

- *How to spot it:* `--cli` is passed to your server as an argument, or the Inspector starts in web mode. Or you see `Specify at most one of --web, --cli, or --tui.`
- *How to fix it:* put one mode flag at the front: `npx @modelcontextprotocol/inspector --cli uv run server.py --method tools/list`. ([INSP](https://modelcontextprotocol.io/docs/tools/inspector))

**16. Reading only the exit code (added 2026-11)**

- *How to spot it:* a script says "failed" and you do not know why.
- *How to fix it:* exit `4` is unreachable, `5` is a tool error, `3` is auth. On any non-zero exit read the JSON line on stderr: `2>&1 | tail -1 | jq .error`. ([INSPCLI](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md))

**17. Trusting "works in the Inspector" (added 2026-11)**

- *How to spot it:* the tools list fine in the Inspector, but Claude Code shows the server as failed.
- *How to fix it:* use absolute paths in the command and in any `.env` file, pass needed variables through `env`, and restart the client after code changes. ([DEBUG](https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md))

**18. Leaving a stale session or an unsafe setting (added 2026-11)**

- *How to spot it:* an old server process is still running, or the Inspector is reachable from other machines.
- *How to fix it:* use Terminate in Active sessions to end a session and its stdio process. Keep the default `127.0.0.1` binding and the token check. ([INSPWEB](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md))

**19. Returning a value that does not match the output schema (added 2026-11, deepening)**

- *How to spot it:* the model sees only "Error executing tool <name>" and the server log has an ERROR line about validation.
- *How to fix it:* validate in your own code first (build a Pydantic model from the data) and raise `ToolError` for data you can explain. Remember the SDK checks the value, not the class. ([PYSTRUCT](https://py.sdk.modelcontextprotocol.io/servers/structured-output/))

**20. MP3 bytes labelled as WAV (added 2026-11, deepening)**

- *How to spot it:* `Audio(data=...)` with no `format=`; the client cannot play it.
- *How to fix it:* pass `format=`. The default is `audio/wav` (images default to `image/png`). With `path=` the suffix decides. ([MEDIA](https://py.sdk.modelcontextprotocol.io/servers/media/))

**21. A `$ref` to a URL, or type rules inside `oneOf` branches (added 2026-11, deepening)**

- *How to spot it:* the schema is rejected, or a type rule is not enforced for the branch that does not match. `tools/list --strict` exits `6`.
- *How to fix it:* never use a network `$ref`. Put `properties` at the root and keep `oneOf` branches to `required`. ([BASE](https://modelcontextprotocol.io/specification/2026-07-28/basic/index), [SCHEMA](https://modelcontextprotocol.io/specification/2026-07-28/schema))

**22. A write tool that is not safe to retry (added 2026-11, deepening)**

- *How to spot it:* after a timeout, two identical tickets exist.
- *How to fix it:* take a `request_id`, return the first result for a repeated key, and say so in the description (Part 6). Do not rely on `idempotent_hint`; it enforces nothing.

**23. Relying on elicitation or `cacheScope` as the only guard (added 2026-11, deepening)**

- *How to spot it:* a sensitive tool works if the client has no elicitation support, or a `private` list was served to the wrong user.
- *How to fix it:* enforce authorization in the tool or in a layer before it. Elicitation fails with a protocol error on a client without the capability, and `cacheScope` "must not be the only access control". ([ELICIT](https://py.sdk.modelcontextprotocol.io/handlers/elicitation/), [CACHE](https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching))

**24. Many overlapping tools with vague names (added 2026-11, deepening)**

- *How to spot it:* Claude picks the wrong tool, or tool search surfaces your tool for few requests.
- *How to fix it:* merge overlapping tools, use service-prefixed names and write descriptions that name the data and the filters. Test on vague prompts. ([WRITING](https://www.anthropic.com/engineering/writing-tools-for-agents), [TOOLSEARCH](https://code.claude.com/docs/en/agent-sdk/tool-search))

**25. A fresh server instance not returned from a TypeScript factory (added 2026-11, deepening)**

- *How to spot it:* you return one shared instance from the factory. The docs say `serveStdio` calls the factory more than once (including a discarded `server/discover` probe); the exact failure is not described.
- *How to fix it:* have `createServer()` build a new `McpServer` every time. ([BUILD](https://modelcontextprotocol.io/docs/develop/build-server))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. You write a Python function and put `@mcp.tool()` above it. What three things does the SDK take from the function, and what does each one become in the tool definition? Then say what happens, step by step, when the model calls `search_tickets` with `limit` set to 500. Does your function run?
2. A tool can fail in three ways in the Python SDK. For each one, say what your code did, what the model sees, and what the server log shows. Which one do you choose when the ticket ID does not exist, and why? Why is `return "Error: not found"` worse than all three?
3. You add `print("got here")` to `server.py` and Claude Code can no longer use the server. Explain why, using the words stdin, stdout and stderr. What do you use instead, and why is that safe?

4. (added 2026-11) Your server works in Claude Code for a colleague but you see a failed connection on your machine. Describe, in order, how you would use the Inspector (web and CLI) to find the cause. Which tabs and exit codes would you look at? What would you check next if the Inspector shows everything fine?

5. (added 2026-11, deepening) A tool returns a Pydantic model. Say what the model sees in `content`, what an application sees in `structured_content`, and what happens if your code returns a value that breaks the output schema. When would you pick `structured_output=False`?
6. (added 2026-11, deepening) Design a `create_ticket` tool that is safe when the model retries after a timeout. Which argument do you add, which annotations do you set and why, and why are the annotations not enough? Why is `ctx.elicit` not enough on its own either?
7. (added 2026-11, deepening) A teammate says "bad arguments are a protocol error". What do the current spec and the SDK say, why did the older spec page seem to disagree, and how would you show the answer with the Inspector CLI?

---

## 10. Sources

All taken from this topic's `resources.md`.

- Build an MCP server (official quickstart) — https://modelcontextprotocol.io/docs/develop/build-server
- Python SDK: Tools — https://py.sdk.modelcontextprotocol.io/servers/tools/
- Python SDK: Handling errors — https://py.sdk.modelcontextprotocol.io/servers/handling-errors/ (the brief read this through a summarising tool, not word for word)
- Python SDK: Structured output — https://py.sdk.modelcontextprotocol.io/servers/structured-output/ (same caveat)
- Python SDK home page (the `mcp dev` Inspector command) — https://py.sdk.modelcontextprotocol.io/
- MCP specification: Tools — https://modelcontextprotocol.io/specification/2025-06-18/server/tools
- Claude Code: Connect to tools via MCP — https://code.claude.com/docs/en/mcp
- `mcp` package on PyPI — https://pypi.org/project/mcp/
- (added 2026-11) MCP Inspector overview (INSP) — https://modelcontextprotocol.io/docs/tools/inspector
- (added 2026-11) Inspector web client (INSPWEB) — https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/web.md
- (added 2026-11) Inspector CLI client (INSPCLI) — https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/cli.md
- (added 2026-11) MCP debugging guide (DEBUG) — https://modelcontextprotocol.io/docs/2026-07-28/tools/debugging.md
- The four Inspector pages were read in the brief through a summarising tool, so wording is close paraphrase.
- (added 2026-11, deepening) Spec: Tools, current revision (TOOLSLATEST) — https://modelcontextprotocol.io/specification/latest/server/tools
- (added 2026-11, deepening) Spec: Tools, 2025-11-25 (TOOLS1125) — https://modelcontextprotocol.io/specification/2025-11-25/server/tools
- (added 2026-11, deepening) Spec: base overview, JSON Schema usage (BASE) — https://modelcontextprotocol.io/specification/2026-07-28/basic/index
- (added 2026-11, deepening) Spec: schema reference (SCHEMA) — https://modelcontextprotocol.io/specification/2026-07-28/schema
- (added 2026-11, deepening) Spec: pagination (PAGE) — https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/pagination
- (added 2026-11, deepening) Spec: caching (CACHE) — https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching
- (added 2026-11, deepening) Python SDK: Context (CTX) — https://py.sdk.modelcontextprotocol.io/handlers/context/
- (added 2026-11, deepening) Python SDK: Lifespan (LIFE) — https://py.sdk.modelcontextprotocol.io/handlers/lifespan/
- (added 2026-11, deepening) Python SDK: Dependencies (DEP) — https://py.sdk.modelcontextprotocol.io/handlers/dependencies/
- (added 2026-11, deepening) Python SDK: Elicitation (ELICIT) — https://py.sdk.modelcontextprotocol.io/handlers/elicitation/
- (added 2026-11, deepening) Python SDK: Media and icons (MEDIA) — https://py.sdk.modelcontextprotocol.io/servers/media/
- (added 2026-11, deepening) Python SDK: Middleware (MW) — https://py.sdk.modelcontextprotocol.io/advanced/middleware/
- (added 2026-11, deepening) Python SDK: Pagination (PAGEPY) — https://py.sdk.modelcontextprotocol.io/advanced/pagination/
- (added 2026-11, deepening) Python SDK: Testing (TEST) — https://py.sdk.modelcontextprotocol.io/get-started/testing/
- (added 2026-11, deepening) TypeScript SDK v2 home (TSHOME) — https://ts.sdk.modelcontextprotocol.io/v2/
- (added 2026-11, deepening) TypeScript SDK v2: Tools (TSTOOLS) — https://ts.sdk.modelcontextprotocol.io/v2/servers/tools
- (added 2026-11-27, deepening) Python SDK: Authorization (AUTH) — https://py.sdk.modelcontextprotocol.io/run/authorization/ (read through a summarising fetch; resources.md fact 99)
- (added 2026-11, deepening) Writing tools for agents, Anthropic engineering (WRITING) — https://www.anthropic.com/engineering/writing-tools-for-agents
- (added 2026-11, deepening) Claude Code tool search (TOOLSEARCH) — https://code.claude.com/docs/en/agent-sdk/tool-search
- All the deepening pages were read through a summarising tool, so wording is close paraphrase unless quoted.

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson was run.
- The exact `claude mcp add` line for this server, with an absolute path, is not in the brief. The line in section 5 is adapted from the docs example.
- The JSON schema shown for `search_tickets` and the message shapes in section 4 are illustrations built from the documented rules. The SDK's real output may differ in layout.
- Exact error strings, other than "Error executing tool <name>: <your message>" (the `ToolError` form), the bare "Error executing tool <name>" (a crash) and "Input should be less than or equal to 50", are not confirmed. The `ToolError` prefix is the same as the bare crash text, so tell them apart by whether a message follows the colon.
- Only the `MCPError` imports and one `raise` sample from the errors page were seen (on re-check). Other samples on that page were not seen.
- The default log level of the server, and so whether `logger.info` output is visible, is not in the brief.
- The `asyncio.wait_for` timeout and the `TicketAPI` class are the content team's own code. They follow team advice, not reference code from the docs.
- In-process testing is now sourced from the SDK testing page (Part 9), but the test in this lesson was not run. Topic 5.7 covers testing in full.
- The `mcp__<server>__<tool>` naming and the permission-rule syntax for MCP tools are only partly confirmed. Use topic 5.2.
- The 2025-06-18 tools page was used for the wire-format field names (tool definition fields, `tools/call` params, result shape), the four security MUSTs and annotation trust. The reviewer confirmed the same items appear unchanged on the 2026-07-28 page. The current pages (2025-11-25, 2026-07-28) were opened in the deepening run and the invalid-arguments conflict is resolved (section 3.5).
- (added 2026-11-27, deepening) Code check (2026-11-27, mcp 2.3.0): the Part 1 to 3 samples ran and behaved as described: `T-9999` gives `is_error` True with the "Error executing tool get_ticket: ..." text, and `limit` 500 gives "Input should be less than or equal to 50". Parts 4 to 10 were not in that check and have not been run.
- (added 2026-11-27, deepening) Not verified in the brief: the import path of `ToolAnnotations` (Part 6), the module of `ResourceLink`, the exact call shapes in Part 5, how Claude Code uses `structuredContent`, renders image, audio and resource-link blocks, treats `$ref`, or uses annotations; the response for a valid token that lacks a required scope (the Authorization page does not document it); Claude Code's 2,048-character description cut (reports only); a built-in rate limiter (none found).
- (added 2026-11-27, deepening) Part 4 to 10 code is based on the described rules, not on full reference samples (only reference code E, F and G, shortened, were seen). Treat each as a learning prototype to verify in the lab.
- The current Claude Code version number was not found.
- (added 2026-11) No Inspector command in this lesson was run. `npx @modelcontextprotocol/inspector uv run server.py` is adapted from the docs' rule that the launch command follows the Inspector's arguments. No Inspector version number was shown.
- (added 2026-11) Whether `uv run mcp dev server.py` still works unchanged on Python SDK 2.x was not re-checked.
- (added 2026-11) The exit code for a protocol error, and what the Inspector shows after a `print()` in a stdio server, are not in the brief. Record what you see.
- (added 2026-11) The flag for passing env vars to the server through the Inspector, the Inspector Configuration page, the protocol-eras page and Claude Code's own debug output (`claude --mcp-debug`, `/mcp`) were not opened or re-checked.
