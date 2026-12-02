# 5.5 Interview questions — build an MCP client

Ten questions an interviewer may ask for an agent engineering role. Questions 1 to 5 are the original set. Questions 6 to 10 were added 2026-11 (deepening) and are pitched at senior level. Each of those has notes on what a strong answer contains and a common weak answer. They map to JD line R2 (build custom tools and MCP servers that connect agents to internal systems, APIs and data sources). An engineer who has only built servers knows half of that connection. These questions test the other half.

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my bridge I ..." is stronger than a general statement.

---

## Question 1 — What does a program actually do when it "supports MCP"? Walk me through one tool call.

*The interviewer may hand you a pen and ask you to draw it.*

**A strong answer contains**

- Four jobs: open a connection to a server, ask for its tool list, convert each tool into the shape the model's API expects, and forward the model's tool calls to the server and return the results.
- The connection: for stdio the client launches the server as a subprocess and talks over its stdin and stdout. A URL selects Streamable HTTP.
- The wire messages by name: `tools/list` to list, `tools/call` with `name` and `arguments` to call.
- The conversion: `name`, `description` and `input_schema`, with the schema passed through unchanged.
- The call path: Claude returns a `tool_use` block; the client calls `call_tool(name, input)`; the server answers with `content`, optional structured content and an error flag; the client builds a `tool_result` and sends it back in one user message.
- The model never talks to the server. Your client sits in between and runs the loop.
- A sketch with four participants: loop, Claude API, MCP client, server.

**A common weak answer**

"MCP lets the model call tools on a server." This skips the client entirely. It suggests the model and the server talk to each other, and it does not say who lists the tools, who converts them or who runs the loop. An interviewer hears someone who has added a server to a host and has not seen what the host does.

---

## Question 2 — How does your client handle a tool that fails?

**A strong answer contains**

- There are two kinds of error, and they arrive differently.
- A **tool execution error** (an API failure, bad input, a business rule) comes back as a normal result with `is_error=True` and the message in `content`. It does not raise on the client.
- A **protocol error** (for example a malformed request) comes back as a JSON-RPC error, and the SDK raises `MCPError`.
- So a `try` / `except` alone does not catch tool failures. The client must read `result.is_error` and forward it in the `tool_result`.
- Why forward it: the specification says clients SHOULD give tool execution errors to the model so that it can correct itself. It MAY give protocol errors.
- The loop rule from 2.2 still holds: every `tool_use` gets a `tool_result`, so the `except` branch also builds an error result.
- An example from your own runs: a missing ticket ID, the server's message reaching Claude, and Claude calling the search tool next.

**A common weak answer**

"I wrap the call in try/except and send the exception text back." This assumes a failed tool raises. With that code, a tool failure goes to the model marked as a success. The answer also shows no knowledge that there are two error kinds.

---

## Question 3 — Your client starts a local MCP server that needs an API token. What do you need to know, and how do you pass the token safely?

**A strong answer contains**

- The stdio child process does not inherit the client's environment. It gets a minimal allow-list: on POSIX systems `HOME`, `LOGNAME`, `PATH`, `SHELL`, `TERM` and `USER`.
- Anything else goes through `env=` on `StdioServerParameters`.
- The value is read from the client's own environment, never written in a file or in code.
- Pass only what the server needs. Passing the whole environment hands the server every secret in the shell.
- The typical symptom of getting this wrong: the server works when started by hand and its tools fail when the client launches it.
- A related point: fail clearly at start-up when the variable is missing, and never print the value.
- A trust point: with stdio your client runs the command it is given, so connect only to trusted servers and commands (build-client, Rust section).

**A common weak answer**

"The server reads it from the environment like any other program." This assumes inheritance, which is the exact mistake. A second weak answer is "I'd pass `os.environ` through", which works and leaks every secret to the server.

---

## Question 4 — You are connecting your agent to three MCP servers from different teams. What can go wrong with tool names, and what do you do?

**A strong answer contains**

- Tool names are unique only within one server. Two servers can each have a `search` tool.
- The client SHOULD disambiguate, for example with a prefix per server. The prefix is chosen by the client. The server's own `name` should not be relied on.
- A second problem: MCP allows a dot in a name, and Anthropic's rule `^[a-zA-Z0-9_-]{1,128}$` does not. Such a name must be rejected or renamed before it goes to Claude.
- Renaming means keeping a map from the name Claude sees to the real server and the real name, and using it on every call.
- Check the final name, after the prefix is added. A prefix can push a name over the length limit, and renaming can create a new collision.
- Fail at start-up on a collision. Silent replacement would make Claude call one tool while the server runs another.
- A cost point: every listed tool is sent on every request and counts as input tokens, so three servers' worth of tools makes every call more expensive.
- An honest limit: the SDK lists a "Multiple servers" page in its docs. Say if you have not used it.

**A common weak answer**

"I'd just merge the three tool lists." This ignores collisions and invalid names until a request fails or the wrong tool runs. A second weak answer mentions prefixes but forgets the map back, so the server receives a name it does not know.

---

## Question 5 — Claude Code already has an MCP client. Why write your own, and what do you take on when you do?

**A strong answer contains**

- Why: you need your own loop. That means your own logging, approval step, evaluation harness or cost control. An existing host does the client work for you, but you do not control those things.
- What you take on: the specification's duties for clients. A client SHOULD prompt for confirmation on sensitive operations, show tool inputs to the user before calling, validate tool results before passing them to the model, implement timeouts, and log tool usage for audit. There SHOULD be a human in the loop able to deny a call.
- Trust: tool results are untrusted input to the model, and tool annotations MUST be treated as untrusted unless the server is trusted.
- What a simple client does not do: it drops non-text results, ignores structured content, reads the tool list once, and has no timeout unless you add one.
- When not to: when an existing host already does what you need; when the tools are used by one program only, so plain functions are simpler; when you cannot trust the server or the command.
- A maturity note: the pattern is established, but the Python SDK moved to version 2 with a new `Client` API, and older posts use `ClientSession`. You check names against the installed version.
- A concrete decision from your own bridge, such as the timeout or the name map.

**A common weak answer**

"To have more control." This is true and says nothing. It names no specific control and none of the duties that come with it. The opposite weak answer is "I'd never write one, hosts do that", which shows no view on when a custom loop is needed.

---

## Question 6 (senior) — Design the routing layer for an agent that talks to five MCP servers owned by different teams. (added 2026-11, deepening)

**A strong answer contains**

- Three different strings per tool: the name Claude sees, the server key, and the real wire name. A table maps the first to the other two. The model never sees the wire name and the server never sees the Claude name.
- The two collision sources: tool names are unique only within one server, and MCP allows a dot while Claude's rule `^[a-zA-Z0-9_-]{1,128}$` does not. Clean the final string after the prefix is added, then check for collisions after cleaning, and fail at start-up.
- The prefix is a key the client chooses (a config key). `serverInfo.name` is not guaranteed unique, and the specification says not to rely on it.
- The SDK option and its limits: `ClientSessionGroup` merges tools and routes `call_tool` by key, but names must be unique across the group, the `component_name_hook` runs on every name with no prefix-only-on-collision mode, only the key changes, and it gives no Claude-safe name or collision rule by itself. State a view: group for convenience, own table when you need control. `connect_to_server` takes transport parameters, not a URL.
- Trust per server: a separate allowlist, because tool annotations are untrusted unless the server is trusted, and results are untrusted input.
- Cost: every listed tool goes on every request. Consider per-task tool subsets. A changed list invalidates a prompt cache that includes the tools.
- Failure isolation: one server down must not stop the others. Report it in the `tool_result` and keep the session alive.
- The honest limits: servers can change their tool lists mid-run (`subscriptions/listen`, then re-list), and your table must be rebuilt without a turn ever reading a half-built one.

**A common weak answer**

"I'd prefix the tool names with the server name." It names one idea and skips the dot problem, the map back, the collision-after-cleaning check, the reason not to trust `serverInfo.name`, and what happens when a list changes. A second weak answer is "use the SDK group", with no view on where it falls short.

---

## Question 7 (senior) — Walk me through the controls you put around `call_tool` in a production client, and what each one defends against. (added 2026-11, deepening)

**A strong answer contains**

- The specification's SHOULDs, named: a human able to deny calls, confirmation for sensitive operations, show tool inputs before the call to prevent exfiltration, validate results before the model sees them, timeouts, an audit log. The specification gives no log format and no approval API, so that design is the client's.
- An allowlist first, then approval for a list you own. Do not drive approval from `destructiveHint`, because annotations are untrusted unless the server is trusted.
- Every path returns a `tool_result` with `is_error`: denial, decline, timeout, exception. A missing result breaks the next request. Messages are instructive ("do not retry, ask the user"), and the loop caps retries, as Anthropic advises.
- Timeouts at two levels: `read_timeout_seconds` on the call plus an outer `asyncio.timeout`, because the exception on expiry was not documented. Over stdio, cancellation means `notifications/cancelled`. Over HTTP it means closing the stream. The three clocks stay separate.
- Results are untrusted: keep them inside `tool_result` blocks, never in a `system` prompt, and expect indirect prompt injection. Validate `structured_content` against `outputSchema` yourself, because no SDK call for it was found. Send the model a short message, not the invalid payload.
- Audit design: one line per call on every path, with timestamp, server, tool, redacted arguments, duration, `is_error`, denied flag. Redaction must handle nested values. Say how long you keep it and who can read it.
- The environment: pass only the variables a stdio server needs through `env=`, never the whole environment.
- What remains: a human prompt that shows values safely, an async approval channel, a durable log, and rate limits.

**A common weak answer**

"I wrap it in try/except and log errors." It misses that tool failures do not raise, ignores approval and untrusted results, and logs nothing about denials. A second weak answer lists controls with no defence named for each, or trusts the server's `destructiveHint`.

---

## Question 8 (senior) — A tool call needs a confirmation from the user in the middle of the call. How does that work in the current protocol, and what must your client get right? (added 2026-11, deepening)

**A strong answer contains**

- In specification 2026-07-28, server-initiated requests (`roots/list`, `sampling/createMessage`, `elicitation/create`) must use MRTR: the server answers the original request with `resultType: "input_required"`, `inputRequests` (each an elicit, sampling or list-roots request) and/or an opaque `requestState`. The old pattern is a breaking change and is no longer supported. MRTR works only on `tools/call`, `prompts/get` and `resources/read`.
- The client rules: build every input, retry the same request with `inputResponses` using the same keys, echo `requestState` exactly and never inspect it, use a new JSON-RPC `id`, and send `requestState` only if one was received.
- The server rules that shape the design: servers must not ask for capabilities the client did not declare, and must treat `requestState` as attacker-controlled and protect its integrity (HMAC or AEAD). A client-side consequence: never trust that state means anything.
- What the Python `Client` does: in `mode="auto"` it routes to `elicitation_callback`, `sampling_callback` or `list_roots_callback`, retries, and returns only the final result. There is a round cap (`input_required_max_rounds`, default 10) and a manual loop through `client.session.call_tool(..., allow_input_required=True)`. Registering the callback is what declares the capability.
- Elicitation: `accept`, `decline` and `cancel` are three different answers. Form mode passes data through the client. URL mode is for sensitive data, and `accept` means consent to open the URL, not that the step is finished. Client MUSTs: show which server is asking, offer decline and cancel, let the user review form data, show the full URL and get consent in URL mode, never pre-fetch it. Servers must not ask for passwords or API keys in form mode.
- Failure modes by name: "Elicitation not supported", `-32603` on a legacy connection, `-32602` "Invalid or expired requestState" (restart the flow).
- An honest limit: you could not test it against a real server and rely on the documented rules. Bonus: say how you tested the loop (a stand-in session that refuses a changed state).

**A common weak answer**

"The server sends a request to the client and waits for the reply." That describes the pre-2026 pattern the specification says is no longer supported. It also omits the retry, the state echo, the round cap, and the security duties on the URL path. A second weak answer is to treat `requestState` as data the client may read or tidy up.

---

## Question 9 (senior) — Your agent hangs on a slow tool and its tool list goes stale. How do you find and fix both? (added 2026-11, deepening)

**A strong answer contains**

- Hangs: no timeout by default (`read_timeout_seconds` is `None`). Set one per call, and an outer cap as a second line. Do not mix up the three clocks: call timeout, HTTP transport timeout (httpx2 defaults to 5 seconds when you pass a client with none, and the SDK's own client uses 30 s connect and 300 s read), and the Anthropic client timeout (default 10 minutes).
- Cancellation: over stdio the client MUST send `notifications/cancelled`. Over Streamable HTTP closing the SSE stream cancels. Servers may ignore it, and a handler may not learn of it in some configurations (`json_response=True` on a 2026-07-28 connection, or `stateless_http=True` on a legacy one). A progress notification may reset the clock, but a maximum should still apply.
- A hidden cause: the synchronous Anthropic client blocks the event loop, which freezes any watcher and any timeout task. Use `AsyncAnthropic`.
- Staleness: the client reads the list once. Open `client.listen(tools_list_changed=True)`, wait for the acknowledgment, compare `sub.honored` with what you asked, re-list on `ToolsListChanged` (events say that something changed, never what), and build the new list outside a lock and swap it in, so a turn takes one snapshot.
- Failure modes by name: `SubscriptionLost`, `ListenNotSupportedError`, `MCPError`, `TimeoutError`. On stdio after a reconnect, the client must re-send `subscriptions/listen`, because the server keeps no state.
- The cache: `cache_mode` of `use`, `refresh` or `bypass`, `default_ttl_ms` of 0 by default, a 24-hour TTL cap, no caching of continuation pages, and the point that a `list_changed` notification evicts the entry only eventually. A changed tool list also invalidates a prompt cache that includes the tools.
- What to say honestly: the exception raised on expiry was not documented, so you test it and catch broadly.

**A common weak answer**

"I'd add a timeout and poll the tool list every few seconds." It misses that clocks differ, ignores cancellation, ignores the blocking client, and polls where the protocol gives you a subscription. It also never mentions how a half-updated list is avoided.

---

## Question 10 (senior) — A team asks whether to use the Messages API MCP connector, the Agent SDK, or your own client. How do you decide? (added 2026-11, deepening)

**A strong answer contains**

- The connector (beta, `mcp_servers` plus an `mcp_toolset`, with beta header `mcp-client-2025-11-20`): it moves the client to Anthropic's side. Only tool calls are supported, not resources or prompts. The server must be reachable over `https://` (Streamable HTTP or SSE). Local stdio servers cannot be connected directly. Auth is a bearer-style `authorization_token`. It is not eligible for ZDR. Allowlists and denylists are done with `default_config` and per-tool `configs`. It is Emerging.
- The Agent SDK: `ClaudeAgentOptions(mcp_servers=..., allowed_tools=...)`. Claude Code's loop, permissions and tool search, in exchange for your own loop. Names are `mcp__<server>__<tool>`. MCP tools need explicit permission, and `bypassPermissions` approves them but disables most other prompts. A server that fails to connect does not raise: check the `init` message status. It does not run an interactive OAuth flow.
- Your own client: stdio, resources, prompts, elicitation, your own approval, evaluation harness, cost control, or routing across providers. You then own the specification's duties: confirmation, timeouts, validation, audit.
- A decision by facts: where does the server run, which features are needed, who owns the loop, what data may leave your network (ZDR), how much operations load you accept.
- Named trade-offs and a bias to the least code that meets the requirements.
- Honesty about what was not verified: the Agent SDK install command and some SDK exception paths.

**A common weak answer**

"Use the connector because it's the least code." It ignores the two limits that usually decide the question (public `https://` only, tools only), ZDR, and the case where approvals or resources are needed. The opposite weak answer is "always write your own client", which signals no cost-benefit thinking.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
