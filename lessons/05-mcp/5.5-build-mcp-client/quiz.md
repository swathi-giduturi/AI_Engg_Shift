# 5.5 Quiz — build an MCP client

17 questions, from easy to hard: questions 1 to 10 are the original set, and questions 11 to 17 were added 2026-11 (deepening) for the new lesson sections. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of the first 10, with questions 6 to 10 answered in full sentences, and 5 out of the 7 added questions (11 to 17). For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** The lesson splits a client's work into three small pieces. Name them, and name the one SDK object that does all three.

**2. (easy)** You pass a `StdioServerParameters` object to `Client`. Which transport does that select, and what does the client do to reach the server? What would you pass to select the other transport?

**3. (easy)** `await client.list_tools()` returns an object with a `.tools` list. Name the four fields of each tool that the lesson lists. Which one may be `None`?

**4. (easy)** Write the dictionary that turns one MCP tool into one Anthropic tool definition. What happens to the schema on the way?

**5. (medium)** At which exact moment is a stdio server process launched: when you build `StdioServerParameters`, when you build `Client(server)`, or somewhere else? What happens to the `Client` object when the `async with` block ends?

**6. (medium)** `await client.call_tool(name, arguments)` returns a result with three fields. Name each field and say who it is for. Which of them is `None` when the tool fails?

**7. (medium)** A colleague writes this and says "tool failures are handled".

```python
try:
    result = await client.call_tool(block.name, block.input)
    content, is_error = result.content[0].text, False
except Exception as exc:
    content, is_error = str(exc), True
```

A tool on the server fails because a ticket ID does not exist. What does this code send to Claude, and why is it wrong? Give the fix. Then name a case in which the `except` branch does run.

**8. (medium)** Your client calls `list_tools()` once and converts what it gets. It works with your 5.3 server. With a larger server, some tools are missing and nobody sees an error. What is the cause, and what is the fix?

**9. (hard)** A server offers the tools `report.build` and `search`. A second server also offers a tool named `search`. Your client is to give the tools of both servers to Claude. Name the two separate naming problems, and say what your client must do about each, including what it must remember for later.

**10. (hard)** A server's stock tool works when its owner starts the server by hand. Launched by your client, the same tool returns an error about a missing token. A teammate proposes `env=dict(os.environ)` to fix it. Explain the cause. Then say what is wrong with the proposal, and give the better fix.

### Questions 11 to 17 (added 2026-11, deepening)

**11. (easy)** A tool returns an image, an audio clip and a text line. Which of the three can go into a Claude `tool_result` as its own block, and what do you do with the one that cannot? What must your code guarantee about the `content` it sends, even for a tool that returned nothing?

**12. (medium)** A server answers a `tools/call` with `resultType: "input_required"`, `inputRequests` and a `requestState`. List what the client must send on the retry, what it must never do to `requestState`, and which of the retry's fields must differ from the first request. Then say what you see if you registered no `elicitation_callback`.

**13. (medium)** A tool declares an `outputSchema`. Who MUST do what, who SHOULD do what, and does the Python SDK validate `structured_content` for you according to the pages the lesson read? What do you tell the model when validation fails, and what do you never tell it?

**14. (medium)** With `ClientSessionGroup`, two servers both offer `search`. What error do you get, and when? You add `component_name_hook`. What exactly does the hook change, what does it not change, and why is a dot in the new key still a problem for Claude?

**15. (hard)** A tool call hangs. Name the three different clocks in play, say which one is `read_timeout_seconds`, and say how the cancellation reaches the server over stdio and over Streamable HTTP. Then: a long tool call over Streamable HTTP is cut off after about 5 seconds, and a colleague's fix was `streamable_http_client(url, timeout=60)`. What goes wrong?

**16. (hard)** Your agent shows a human a confirmation prompt before a risky tool. The human says no, and your code skips the tool. The next request fails with HTTP 400 about tool use. Explain the cause, give the fix, and say what the message in the fix should contain and why. Name two other places in a client where the same fault can hide.

**17. (hard)** Your `client.listen` loop prints a heartbeat every second, and it freezes whenever the model call runs. Give the cause and the fix. Then choose between the Messages API connector, the Agent SDK and your own client for this job: a local stdio ticket server, one resource read from it, and a human approval before ticket closes. Give two facts that decide it.

---
---

## Answers

**1.** Connect; list and convert; call and return. The object is `Client`, imported with `from mcp import Client`. Listing tools, calling a tool and reading resources are all methods on it. (The three-piece split is the content team's framing.) — Lesson 3.1.

**2.** It selects the **stdio** transport. The client launches the server as a local subprocess and talks to it over the child's stdin and stdout. A URL string, such as `"http://localhost:8000/mcp"`, selects **Streamable HTTP**. — Lesson 3.2.

**3.** `name`, `title`, `description` and `input_schema`. `title` may be `None`. In Python the schema field is `input_schema`; `inputSchema` is the name on the wire and in the TypeScript client. — Lesson 3.4.

**4.** `{"name": tool.name, "description": tool.description, "input_schema": tool.input_schema}`. The MCP schema is passed through unchanged. — Lesson 3.5.

**5.** Somewhere else: when you **enter `async with`**. Building `StdioServerParameters` only describes the child program. Building `Client(server)` only selects the transport. Entering `async with` opens the connection, and for stdio that launches the process. When the block ends the connection closes, and that `Client` cannot be reused. For a new connection you build a new `Client`. — Lesson 3.2, section 4 steps 1, 2 and 13, and mistake 5.

**6.** — Lesson 3.6.

- `content`: a list of blocks (`TextContent`, `ImageContent`, `AudioContent`, `ResourceLink`, `EmbeddedResource`). It is for the model.
- `structured_content`: JSON that matches the tool's `output_schema`. It is for your application code. It is `None` on error.
- `is_error`: `True` if the tool failed. It is for both.

**7.** It sends the server's error text with `is_error` set to `False`. Claude is told that the error message is a normal, successful answer. The code is wrong because a tool execution error does **not** raise on the client. The call returns normally, with `is_error=True` and the message in `content`, so the `except` branch never runs for it. The fix is to read the flag: `is_error = result.is_error`, and forward it in the `tool_result`. (The line also reads only the first block and assumes it is text. The lesson's code joins every `TextContent` block.) The `except` branch runs for a **protocol error**: the server returns a JSON-RPC error and no result, for example for a malformed request, and the `Client` method raises `MCPError`. — Lesson 3.7 and mistake 4.

**8.** The tool list is paginated. One call to `list_tools()` returns the first page only. A small server fits in one page, which is why the fault stayed hidden. The fix is to loop: call `list_tools(cursor=cursor)`, collect `page.tools`, and continue with `page.next_cursor` until `next_cursor is None`. — Lesson 3.4 and mistake 7.

**9.** — Lesson 3.5, section 6 ("More than one server") and mistake 3.

- **A name Claude does not accept.** `report.build` has a dot. MCP allows it. Anthropic's rule `^[a-zA-Z0-9_-]{1,128}$` does not. The client must check each name during conversion, and reject it or rename it. If it renames, it must remember the real name and map the new name back when it calls the server.
- **A collision.** Tool names are unique only within one server, so two `search` tools can meet in one client. The client SHOULD disambiguate, for example by prefixing each name with a server identifier that the client chooses. The server's own `name` should not be relied on for this. Here too the client must remember, for each name it sends to Claude, which server and which real name it stands for.

**10.** Cause: a stdio child process does not inherit the client's environment. It gets a minimal allow-list (on macOS and Linux: `HOME`, `LOGNAME`, `PATH`, `SHELL`, `TERM`, `USER`). When the owner starts the server by hand, it is a direct child of a shell that has the token, so it works. When the client launches it, the token is not there. The proposal does make the tool work, but it hands the server **every** variable in your shell, including your Anthropic API key and any other secret. The allow-list exists so that a server gets only what you decide to give it. The better fix is to pass the variables the server needs and no others: `env={"NAME": value}` on `StdioServerParameters`, with the value read from your own environment, never typed into the file. — Lesson 3.3 and mistake 2; the "only what it needs" point also draws on topic 1.6.

**Answers to questions 11 to 17 (added 2026-11, deepening)**

**11.** The text line and the image can be their own blocks: a `tool_result` content may be a string or a list of blocks of type `text`, `image`, `document` or `search_result`. The image uses `{"type": "image", "source": {"type": "base64", "media_type": <mimeType>, "data": <data>}}`. Audio has no Claude block, so you describe it in a text block (or drop it and say so). Your code must guarantee that the content is never empty: a tool that returned nothing still gets a short text sentence, and you cap the size yourself because the bare `Client` has no guard. Also: one `tool_result` per `tool_use`, and `tool_result` blocks first in the user message. — Lesson 3.9 and Part 5.

**12.** On the retry the client sends the same request (same tool name and arguments) with a **new JSON-RPC `id`**, `inputResponses` with the **same keys** as `inputRequests`, and the `requestState` echoed **exactly**. It must never inspect, parse or modify `requestState`, and if the result had none, it must not send one. The `id` must differ from the first request. With no `elicitation_callback`, the stand-in callback rejects and `call_tool` raises `MCPError` "Elicitation not supported". (On a `mode="legacy"` connection you would see `-32603` "Handler returned an invalid result". A failed state check gives `-32602` "Invalid or expired requestState".) — Lesson 3.11 and mistakes 19, 20.

**13.** The server MUST return `structuredContent` that conforms to the `outputSchema`. The client SHOULD validate it. The schema is JSON Schema 2020-12 when it has no `$schema`. The pages the lesson read describe no client-side validation in the Python SDK, so it is code you write (for example `jsonschema` with `Draft202012Validator`). On failure, decide in advance between setting `is_error` and logging while passing the text. Tell the model something short ("does not match the output schema, N problems"). Never send the raw invalid payload, which may hold user data or injected instructions. — Lesson 3.10, Part 5, mistake 18.

**14.** `MCPError: {'search'} already exist in group tools.`, raised when the second server is connected, before that server's components are registered. The hook `fn(name, server_info) -> str` runs on every name from every server (there is no prefix-only-on-collision mode, and it applies to resources and prompts too), and the string it returns becomes the dictionary key. It changes only the key. `group.tools["Web.search"].name` is still `"search"`, which is the name sent to the server. The docs example key `Web.search` contains a dot, and Claude's name rule `^[a-zA-Z0-9_-]{1,128}$` has no dot, so you still need a Claude-safe separator such as `__`. Also, the docs example builds the prefix from `server_info.name`, which the specification says is not guaranteed unique. — Lesson 3.8, mistakes 13, 14.

**15.** The three clocks: (1) the call timeout, `read_timeout_seconds`, which is how long you wait for one MCP result and is `None` by default; (2) the HTTP transport timeout on the `httpx2` client, for Streamable HTTP only; (3) the Anthropic client timeout (default 10 minutes, `APITimeoutError`). Cancellation: over Streamable HTTP you close the SSE response stream and no `notifications/cancelled` is needed; over stdio the client MUST send `notifications/cancelled` with `requestId` and an optional `reason`. The client SHOULD ignore a late response, and the server MAY ignore a cancel for an unknown or finished request. The colleague's fix raises `TypeError`: `streamable_http_client` does not accept `timeout=` (or `headers=`). Build your own `httpx2.AsyncClient` with `timeout=httpx2.Timeout(30.0, read=300.0)` or similar, pass it as `http_client=`, and close it yourself. A client with no timeout falls back to httpx2's 5-second default, which is the cause of the cut-off. — Lesson 3.14, Part 10, mistake 15.

**16.** The cause: the declined `tool_use` got no `tool_result`. The assistant message still carried the `tool_use`, so the next request had a `tool_use` with no `tool_result` straight after it, and the API refuses that ("tool_use ids were found without tool_result blocks immediately after"). The fix: a denial is an outcome, so return a normal `tool_result` for it with `is_error: True`. The message should say what happened and what to do next, for example "The user declined this call. Do not retry. Ask the user what to do." That follows Anthropic's advice for instructive errors and stops the model from re-calling the tool. Other places the same fault hides: an allowlist rejection that returns nothing, an unknown tool name that raises with no `except`, a timeout or exception branch that prints and returns nothing, and text placed before the `tool_result` blocks. — Lesson 3.9 and 3.16, mistake 16, debug fault 4.

**17.** The cause: the synchronous `Anthropic()` client blocks the event loop during `messages.create`, so every other task, including your `listen` loop or heartbeat, stalls. The fix is `AsyncAnthropic` with `await claude.messages.create(...)`, the same interface with `await`. For the choice: your own client. Facts that decide it: the connector supports only tools, not resources or prompts, and the server must be publicly reachable over `https://`, so a local stdio server cannot use it ("Local STDIO servers cannot be connected directly"); and the Agent SDK gives you Claude Code's loop and permissions but gives up your own loop, while this job needs your own approval step and a resource read. — Lesson 3.15 and section 7 decision guide, mistake 21.
