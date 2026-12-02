# 5.6 Remote servers and authentication

**Outcome:** you can run the server over the network, require authentication, and show an unauthenticated call being refused.

**Maturity:** two labels apply.

- **Established:** running a server over HTTP and sending a bearer token. These are standard HTTP and OAuth concepts.
- **Emerging:** the MCP-specific parts. Spec revision 2026-07-28 changed the HTTP transport (no sessions). Python SDK v2 is only months old (2.0.0 came out on 2026-07-28), with renamed classes and a new `httpx2` dependency. Dynamic Client Registration is marked deprecated in the spec. The OAuth 2.1 document the spec cites is an IETF draft, not a final standard. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization), [PyPI](https://pypi.org/project/mcp/))

Check every class name and option against the `mcp` version you have installed.

**Maturity of the additions (added 2026-11, deepening):** checking JWT signatures with a published key set, token introspection, scope checks and a TLS-terminating reverse proxy are Established web practice. Keycloak's own MCP support is labelled **Experimental** by Keycloak. The two authorization extensions (client credentials and enterprise-managed authorization) are **Emerging**: official, opt-in, and client support varies. Using RFC 8693 token exchange for the server-to-downstream hop is Established as an RFC, but MCP does not document it for this use, so treat it as **Experimental** as an MCP pattern. ([Keycloak MCP page](https://www.keycloak.org/securing-apps/mcp-authz-server), [auth extensions](https://modelcontextprotocol.io/extensions/auth/overview.md), [RFC 8693](https://www.rfc-editor.org/rfc/rfc8693.html))

**Cost note:** the core demo (sections 1 to 5, Parts 1 to 3) needs no model call and no cloud account. The server runs on your own machine at `127.0.0.1`, and the token is a made-up string. The optional real authorization server lab (Part 10) needs Docker and is free and local.

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools, subagents, skills, slash commands, hooks, and MCP (Model Context Protocol) servers that connect agents to internal systems, APIs, and data sources." A server that connects to an internal system must be reachable by more than one laptop. That means running it over the network.
- **R5** — "Implement guardrails: permission models, sandboxing, human-in-the-loop approvals, audit logging, and least-privilege tool access." A server on the network with no authentication lets anyone who can reach it run its tools. Requiring a token is the first guardrail on a remote server.
- **P1** — "Experience building or deploying MCP servers." Deploying means running the server remotely and protecting it. This lesson is the first step. Topic 13.7 deploys it to a hosted environment.

**In real systems**

In 5.3 your server ran over stdio. Claude Code started it as a local process, and only you could use it. A **remote server** is reached by a URL instead, and typically serves many clients.

The MCP spec says authorization is optional. But it also says servers SHOULD implement proper authentication for all connections over HTTP. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization), [transport spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

Later topics build on this one: 5.7 (you turn the refusal into an automated test), Lab 5 (the ticketing server runs remotely with authentication) and 13.7 (deployment).

---

## 2. Prerequisites

You need three required topics and one helpful one.

- **5.8 Advanced MCP: sampling, roots, notifications, transports and state (helpful, not required).** Sections 3.1 to 3.3 re-teach what this topic needs from 5.8: a server can run over stdio or Streamable HTTP, and the 2026-07-28 revision holds no session state between requests. So 5.8 helps, but it is not required for this topic. You do not need sampling or roots here, and the lesson does not teach them. (This is a summary of 5.8 taken from its title and outcome, not from a docs page.)
- **5.3 Build an MCP server that offers tools.** You must be able to create an `MCPServer`, add a tool with `@mcp.tool()`, and run it over stdio with `mcp.run(transport="stdio")`. Through 5.3 you also know what 5.1 and 5.2 teach: host, client, server, transport, the JSON-RPC message shape (`jsonrpc`, `id`, `method`, `params`), and `claude mcp add`.
- **1.5 Calling HTTP APIs.** You must know what a method, a URL, a header, a body and a status code are. You must know that `401` means "unauthenticated" and `403` means "forbidden", and how to send a request with `httpx` and a timeout.
- **1.6 Environment variables and secrets.** You must be able to read a secret from an environment variable, fail clearly when it is missing, and keep it out of code, logs and error text.

This lesson also uses `async def` once in the server and once in the client. Topic 1.4 taught that, and it is a prerequisite of 5.3.

**Setup**

- Python 3.11 or later. The SDK installation page says 3.11+. The PyPI page says "Requires Python >=3.10". The two pages differ. Use 3.11+ as the advice. ([install](https://py.sdk.modelcontextprotocol.io/get-started/installation/), [PyPI](https://pypi.org/project/mcp/))
- The Python MCP SDK, version 2: `uv add "mcp[cli]"` or `pip install "mcp[cli]"`. The latest version when this was written is 2.3.0 (2026-10-02). ([install](https://py.sdk.modelcontextprotocol.io/get-started/installation/), [PyPI](https://pypi.org/project/mcp/))
- This lesson uses the v2 name `MCPServer`, the same as 5.3. In v1 the class was called `FastMCP`. If you are on v1, the names in this lesson will not match. The v1 documentation was not checked when this lesson was written. ([migration](https://py.sdk.modelcontextprotocol.io/migration/))
- `httpx`, the library from topic 1.5, for the refusal demo.
- (added 2026-11, deepening) For the JWT verifier in Part 6: `pip install "mcp>=2.2" "httpx2>=2.5" "pyjwt[crypto]>=2.14"`. The tutorial says the `crypto` extra is what RS256 needs. `pyjwt` is a dependency of that example, not of the `mcp` package. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- (added 2026-11, deepening) For the optional real authorization server lab in Part 10: Docker. Keycloak runs free and local, with no account. ([Keycloak Docker guide](https://www.keycloak.org/getting-started/getting-started-docker))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 From stdio to HTTP

A **transport** is the channel MCP messages travel over (5.1). The Python SDK has three transport names: `stdio` (the default), `streamable-http`, and `sse` (superseded). ([py-run](https://py.sdk.modelcontextprotocol.io/run/))

**Streamable HTTP** is the transport for remote servers. Its rules in spec revision 2026-07-28 are short. ([transport spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

- The server exposes one URL, called the **MCP endpoint**. An example is `https://example.com/mcp`. It accepts `POST`.
- Each JSON-RPC request or notification is its own HTTP `POST`.
- The server answers a request in one of two ways. Either `Content-Type: application/json`, which is one JSON object. Or `Content-Type: text/event-stream`, which is a stream of events (the spec calls it an SSE stream) that belongs to that one request.

So one MCP message is one HTTP request. Everything you learned in 1.5 about requests, headers and status codes applies directly.

### 3.2 The headers every request must carry

The client must send these headers on a `POST` to the MCP endpoint. ([transport spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

| Header | Value | When |
|---|---|---|
| `Accept` | Must list both `application/json` and `text/event-stream` | Every POST |
| `MCP-Protocol-Version` | The spec revision, for example `2026-07-28` | Every POST |
| `Mcp-Method` | The same value as `method` in the body, for example `tools/list` | Every POST |
| `Mcp-Name` | The name of the tool, resource or prompt | Only for `tools/call`, `resources/read`, `prompts/get` |

If a header and the body disagree, or a required header is missing, the server answers `400 Bad Request` with JSON-RPC error code `-32020` (`HeaderMismatch`). ([transport spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

An SDK client sends these headers for you. You only write them by hand when you make a raw HTTP call, as we do in section 5 to show the refusal.

### 3.3 Legacy shapes you may still meet

- Revisions from 2025-03-26 to 2025-11-25 used **sessions**, tracked with an `Mcp-Session-Id` header, and a `GET` stream. Revision 2026-07-28 removed both. A server that supports only this revision SHOULD answer `GET` or `DELETE` on the MCP endpoint with `405 Method Not Allowed` and ignore `Mcp-Session-Id`.
- The older "HTTP+SSE" transport (2024-11-05) is deprecated. New work SHOULD NOT adopt it.

Source: [transport spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md). This lesson teaches the 2026-07-28 shape.

### 3.4 Authentication, tokens and the bearer header

**Authentication** means proving who is calling. **Authorization** means deciding what that caller may do. The MCP spec uses the word "authorization" for the whole subject.

An **access token** is a secret string that a client presents to prove it is allowed to call. A **bearer token** is an access token sent in this header:

```text
Authorization: Bearer <access-token>
```

You met this header in 1.6, carrying an API key. The MCP rules for it are strict. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

- The client MUST send it on **every** HTTP request to the server. There is no "log in once".
- The token MUST NOT be put in the URL's query string.

Whoever holds a bearer token can use it. Treat it as a password in transit. (Content team's wording, not from the docs.)

### 3.5 The three roles

MCP authorization follows OAuth 2.1, a standard for handing out and checking access tokens. It names three roles. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

| Role | Who plays it | What it does |
|---|---|---|
| **Resource server** | Your protected MCP server | Accepts access tokens and validates them |
| **Client** | The MCP client (for example Claude Code) | Gets a token and sends it with each request |
| **Authorization server** | A separate service | Signs users in and issues tokens. How it is built is outside the MCP spec |

The key idea: **your MCP server checks tokens. It never issues them.** The Python SDK is built the same way. Over Streamable HTTP the server is a resource server that verifies tokens but never issues them. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))

In this lesson there is no real authorization server. We use one fixed token read from an environment variable. That is a learning shortcut, explained in section 5.

### 3.6 How the server refuses

The refusal is an ordinary HTTP status code. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

| Status | Meaning in MCP authorization |
|---|---|
| `401 Unauthorized` | Authorization is required, or the token is invalid or expired |
| `403 Forbidden` | Invalid scopes or insufficient permissions |
| `400 Bad Request` | Malformed authorization request |

A **scope** is a named permission carried by a token, such as `files:read` or `notes:read`. A token can be valid (so not `401`) and still lack the scope a call needs (so `403`).

A `401` also carries a header that tells the client where to go next. The spec's example is: ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

```text
WWW-Authenticate: Bearer resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource", scope="files:read"
```

- `resource_metadata` is a URL. At that URL the server publishes a small document called **Protected Resource Metadata**. MCP servers MUST implement it (the standard is RFC 9728). Clients read it to discover which authorization server to use.
- `scope` says which scope is needed. Including it is a SHOULD, not a MUST.

For a valid token with too little permission, the server SHOULD return `403` with `WWW-Authenticate: Bearer error="insufficient_scope", scope="files:write", resource_metadata="..."`. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

### 3.7 A token must be meant for this server

A token issued for one service must not work on another. The spec makes this a rule. MCP servers MUST validate that an access token was issued specifically for them, MUST only accept tokens valid for their own resources, and "MUST NOT accept or transit any other tokens". ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

This is called the **audience check**. To make it possible, clients MUST send a `resource` parameter when they ask for a token. Its value is the MCP server's own URL, such as `https://mcp.example.com/mcp`. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

A related rule is **no token passthrough**. If your server calls another API on the user's behalf, that call uses a separate token. The MCP server "MUST NOT pass through the token it received from the MCP client". ([security](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations.md))

### 3.8 stdio is different

stdio servers SHOULD NOT follow the HTTP authorization rules. They "instead retrieve credentials from the environment". ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization)) In the Python SDK, stdio and the in-memory `Client(mcp)` skip authorization entirely. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))

So authentication is something you add when the server goes onto the network.

### 3.9 How a client finds the authorization server (added 2026-11)

A real client starts with only your MCP URL. It must find the authorization server (AS) on its own. The spec sets these rules. ([discovery](https://modelcontextprotocol.io/specification/latest/basic/authorization/authorization-server-discovery.md))

- Your server MUST publish Protected Resource Metadata (RFC 9728). The document MUST include `authorization_servers` with at least one entry.
- Your server MUST do at least one of two things: put `resource_metadata` in the `WWW-Authenticate` header of the `401`, or serve a well-known URI. Clients MUST support both. They use the header URL when it is present.
- Well-known URI, first try: the endpoint path. For `https://example.com/public/mcp` that is `https://example.com/.well-known/oauth-protected-resource/public/mcp`. Second try: the root, `https://example.com/.well-known/oauth-protected-resource`.
- Next the client reads the AS's own metadata. For an issuer with no path it tries `/.well-known/oauth-authorization-server`, then `/.well-known/openid-configuration`. For an issuer with a path (such as `/tenant1`) it makes three tries. The `issuer` inside the document MUST equal the issuer used to build the URL. If not, the client MUST NOT use it.

An **issuer** is the identifying URL of an authorization server. (Plain-English definition by the content team.)

### 3.10 How a client gets a client ID (added 2026-11)

The AS needs to know which client is asking. Before authorizing, a client MUST get a **client ID**. The spec names three ways. ([client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md))

| Mechanism | Use it when | Status |
|---|---|---|
| **Client ID Metadata Documents (CIMD)** | The client and AS have no prior relationship. The spec calls this the most common case | Preferred. Authorization servers and clients SHOULD support it |
| **Pre-registration** | The client and AS already have a relationship | Current |
| **Dynamic Client Registration (DCR)** | For backwards compatibility or specific requirements | **Deprecated** |

**CIMD in plain words.** The client uses an HTTPS URL as its `client_id`. That URL points to a JSON document the client hosts. The AS fetches the document and reads the client's details from it. Rules for the client: ([client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md))

- `client_id` MUST use the `https` scheme and contain a path, for example `https://example.com/client.json`.
- The document MUST include `client_id`, `client_name` and `redirect_uris`.
- The `client_id` inside the document MUST match the URL exactly.
- A client MAY use `private_key_jwt`. (Explained in section 3.17, with what could not be verified.)

A **redirect URI** is the address the AS sends the user's browser back to after sign-in. (Plain-English definition by the content team.)

**What the AS does with CIMD.** It SHOULD fetch the document when it sees a URL-shaped `client_id`. It MUST check that `client_id` matches the URL, that the document is valid JSON with the required fields, and that the request's redirect URI is listed in the document. It SHOULD cache the document using the HTTP cache headers. It says it supports CIMD by setting `"client_id_metadata_document_supported": true` in its metadata. ([client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md))

**Which one a client picks.** The spec says clients SHOULD try, in order: ([client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md))

1. Pre-registered client information.
2. CIMD, if the AS advertises `client_id_metadata_document_supported`.
3. DCR, if the AS has a `registration_endpoint`.
4. Ask the user to type in client information.

**Authorization Server Binding.** Stored credentials (pre-registered or from DCR) MUST be keyed by the AS `issuer`. A client MUST NOT reuse them with a different AS, and MUST register again when the AS changes. CIMD client IDs are portable across authorization servers. ([client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md))

**Your server's part.** None of this is done by your resource server. The Python SDK authorization page does not mention CIMD or DCR, because the SDK server only verifies tokens. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))

### 3.11 Dynamic Client Registration is deprecated (added 2026-11)

- DCR is deprecated as of protocol version `2026-07-28`. It stays in the spec for at least twelve months after that revision's release. The registry gives the earliest removal as "First revision released on or after 2027-07-28". ([client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md), [deprecated](https://modelcontextprotocol.io/specification/2026-07-28/deprecated.md))
- Deprecated is not removed. New work should use CIMD. DCR stays for authorization servers that lack CIMD. (same sources)
- A client that does DCR MUST specify an appropriate `application_type`; `native` SHOULD be used for desktop, CLI or localhost apps and `web` SHOULD be used for remote browser apps. If you leave it out, OIDC treats it as `web`. (same sources)
- If you meet DCR in an older server, treat it as legacy. First check the AS metadata for `client_id_metadata_document_supported`. (Content team's advice.)

### 3.12 Other auth changes in revision 2026-07-28 (added 2026-11)

From the changelog: ([changelog](https://modelcontextprotocol.io/specification/latest/changelog.md))

- The AS SHOULD include `iss` (RFC 9207) in authorization responses. A client MUST check a present `iss` against the issuer it recorded before it redeems the code (SEP-2468). ([changelog](https://modelcontextprotocol.io/specification/latest/changelog.md))
- The auth spec page, "Authorization Response Validation", adds detail: an AS that includes `iss` MUST set `authorization_response_iss_parameter_supported` to `true` in its metadata. On a mismatch the client MUST NOT act on or display `error` fields. It also says a future revision is expected to upgrade AS inclusion of `iss` from SHOULD to MUST. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))
- DCR clients MUST specify `application_type` (SEP-837).
- Credentials are bound to the issuing AS (SEP-2352).
- DCR is deprecated in favour of CIMD (PR #2858).
- Transport changes (no sessions, no `initialize` handshake, `Mcp-Method` and `Mcp-Name` headers) are in sections 3.2 and 3.3. The changelog also lists `server/discover`, `subscriptions/listen` in place of the GET stream, no `Last-Event-ID` resumability, and renumbered error codes. Roots, Sampling, Logging and the HTTP+SSE transport are deprecated.

### 3.13 PKCE and the `resource` parameter (added 2026-11)

**PKCE** "helps prevent authorization code interception and injection attacks by requiring clients to create a secret verifier-challenge pair, ensuring that only the original requestor can exchange an authorization code for tokens." ([security](https://modelcontextprotocol.io/specification/latest/basic/authorization/security-considerations.md)) In the flow, the client sends a `code_challenge` in the authorization URL and the matching `code_verifier` in the token request ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization)). `S256` is the name of the challenge method the spec requires. The page does not define `code_verifier` or `S256` further. What the spec requires: ([security](https://modelcontextprotocol.io/specification/latest/basic/authorization/security-considerations.md))

- Clients MUST implement PKCE and MUST use the `S256` method when capable.
- A client MUST refuse to proceed if the AS metadata lacks `code_challenge_methods_supported`.
- Redirect URIs MUST be `localhost` or HTTPS. All AS endpoints MUST be HTTPS. The AS MUST validate redirect URIs by exact match.

The `resource` parameter (RFC 8707) MUST be in both the authorization request and the token request. It MUST be the canonical MCP server URI, such as `https://mcp.example.com/mcp`: scheme required, no fragment, and no trailing slash preferred. Clients MUST send it even if the AS does not support it. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

Public-client refresh tokens MUST be rotated. ([security](https://modelcontextprotocol.io/specification/latest/basic/authorization/security-considerations.md))

### 3.14 Scopes in depth: selection, 403 and step-up (added 2026-11, deepening)

A **scope** is a named permission on a token (section 3.6). Real servers use scopes to give a token only what it needs. Four rules matter.

**How a client picks scopes the first time.** The spec says clients SHOULD choose in this order: ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

1. The `scope` in the first `WWW-Authenticate` header.
2. If there is none, all of `scopes_supported` from the Protected Resource Metadata.
3. If neither exists, leave `scope` out.

Clients MUST treat the scopes in a challenge as authoritative for the current operation. They "MUST NOT assume any particular set relationship" to `scopes_supported`. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

**Insufficient scope at run time.** A token can pass the first check and still lack a scope for one call. The server SHOULD answer `403 Forbidden` with a header like this one: ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

```http
HTTP/1.1 403 Forbidden
WWW-Authenticate: Bearer error="insufficient_scope",
                         scope="files:write",
                         resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource",
                         error_description="File write permission required for this operation"
```

`error_description` is optional. Servers SHOULD list every scope the operation needs in one challenge, because "Challenging incrementally ... forces multiple authorization round-trips". Servers may work the scopes out from the request arguments. Servers "MUST account for scope hierarchies", which means a broader scope implies the narrower ones. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

**Step-up authorization** is the client's answer to that `403`. The spec's steps for the client: ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

1. Read the error from the response or from `WWW-Authenticate`.
2. Work out the union of the scopes it asked for before and the scopes in the challenge.
3. Authorize again with that set.
4. Retry the original request "no more than a few times", then treat the failure as permanent.

Clients SHOULD cap retries and track upgrade attempts. Clients acting for a user SHOULD attempt step-up. `client_credentials` clients MAY attempt it or abort. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

**Scope minimization.** The security best practices page advises starting with a small set (its example is `mcp:tools-basic`) and raising it through targeted `WWW-Authenticate` `scope="..."` challenges. Accept down-scoped tokens. Log each elevation with a correlation ID. It names three server strategies: *minimum* (only the failing operation's scopes), *recommended* (those plus commonly paired scopes) and *extended* (plus anticipated scopes). Its listed mistakes are: publishing every scope in `scopes_supported`, wildcard scopes (`*`, `all`, `full-access`), and "Treating claimed scopes in token as sufficient without server-side authorization logic". ([best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md))

**Scopes may change what `tools/list` shows.** The tool list "MAY vary by the authorization presented on the request", returning only the tools the caller's granted scopes permit. It MUST NOT vary per connection. Servers SHOULD return tools in a deterministic order. ([tools spec](https://modelcontextprotocol.io/specification/latest/server/tools))

**What the Python SDK does.**

- `required_scopes` is checked on every request. A token missing one gets a `403` challenge. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- For a rule on one tool, call `get_access_token()` inside the tool. It returns the same `AccessToken` the verifier built. The SDK page calls reading `scopes` and refusing "the hook for per-tool rules". It does not show a per-tool `403` or step-up. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
- **Warning from the tutorial:** "The SDK doesn't put `scope` in its challenges. After a `401`, clients find the scopes in `scopes_supported` instead. After a `403`, some clients request only the scopes they already have, so step-up authorization might not get the missing scope." ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- **Not verified:** the docs show no way to send a `403` `insufficient_scope` challenge from inside a Python tool. Part 8 therefore teaches a per-tool check as "least privilege with a clear error", not as step-up. (Content team's reading.)

### 3.15 Checking real tokens: JWT with JWKS, or introspection (added 2026-11, deepening)

Your static-token verifier compares one string. A real verifier must decide whether a token from an authorization server is genuine. Terms first (plain-English definitions by the content team):

- A **JWT** is a token string whose contents (called **claims**, such as `iss`, `aud`, `exp`, `scope`) can be read and whose signature can be checked.
- A **JWKS** is the set of public keys the AS publishes so that anyone can check its signatures. The AS metadata points to it with `jwks_uri`.
- An **opaque token** is a token string with no readable contents. Only the AS can say what it means.

**Rule 1: never write your own token validation.** Use a library. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

**Route A, signed JWTs.** The tutorial's Python example works like this. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

- At startup it fetches the AS metadata, checks that `metadata["issuer"]` equals the `ISSUER` you configured, and builds `jwt.PyJWKClient(metadata["jwks_uri"], timeout=5)`.
- For each token it calls `jwt.decode(token, signing_key, algorithms=["RS256"], issuer=ISSUER, audience=MCP_SERVER_URL, leeway=30, options={"require": ["exp"]})`. That one call checks the signature, the issuer, the audience and the expiry.
- `PyJWKClient` blocks, so the example wraps `get_signing_key_from_jwt` in `asyncio.to_thread`.
- `jwt.PyJWKClientConnectionError` is re-raised. An unreachable JWKS endpoint is an outage, not a bad token. Any other `jwt.PyJWTError` returns `None`, which gives a `401`.
- Keep the `audience` argument. The SDK's `validate_token_resource` "doesn't look at the token". It only refuses a token whose `AccessToken.resource` is not `resource_server_url` (needs SDK 2.2+).

**Route B, opaque tokens, with introspection (RFC 7662).** The AS metadata names an `introspection_endpoint`. Your server sends it the token and reads the answer. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

- The endpoint needs credentials for your MCP server. With HTTP Basic, form-encode the client ID and secret first.
- If those credentials may not introspect tokens for this server, a valid token comes back `active: false`.
- Reject if `active` is `false`. If `true`, check that `aud` contains the expected audience (reject if `aud` is missing), then check `scope` and `exp`.
- Treat an unreachable endpoint or any error status, even `401`, as an outage.
- Encrypt cached tokens and expire cache entries no later than the token.
- The SDK page points to `examples/servers/simple-auth/` with an `IntrospectionTokenVerifier`, "the shape most production verifiers take". That file was not opened for this lesson. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))

**Pitfalls the tutorial lists.** ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

- Validate the audience as an exact match with your server URL, not a shared value like `api`.
- Accept only access tokens, never ID tokens. If the AS follows RFC 9068, also check that the header `typ` is `at+jwt` or `application/at+jwt`. The examples do not, because many authorization servers use another value.
- Accept one issuer.
- If your server cannot reach the JWKS or introspection endpoint, return a `5xx`. A `401` would make users log in again for no reason.
- Return complete challenges with `resource_metadata` and `scope`. List every needed scope at once, and leave out `offline_access`.
- Keep the MCP server's introspection credentials out of end-user flows.
- Do not log `Authorization` headers, tokens, codes or secrets.

**Build `AuthSettings` from a dict.** Use `AuthSettings.model_validate({...})`, not `AnyHttpUrl(ISSUER)`. The page says `AnyHttpUrl` "would add a trailing slash, and the issuer is compared character by character". The `AccessToken` fields seen in the example are `token`, `client_id`, `scopes`, `expires_at`, `resource`, `subject` and `claims`. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

### 3.16 The downstream hop: separate tokens and token exchange (added 2026-11, deepening)

If your tool calls another API, section 3.7 already says you may not forward the client's token. The tutorial puts it as: get "a separate token for each of them". The best practices page says "MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server." The best practices page names four risks of passthrough: security controls are bypassed (rate limits and monitoring depend on the audience), the audit trail is lost, trust boundaries break, and future compatibility suffers. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md), [best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md))

**What MCP does not say.** The MCP pages opened for this lesson do not tell you how to get the downstream token. They do not prescribe RFC 8693 for that hop. The only MCP use of RFC 8693 found is in the enterprise-managed extension (section 3.18). ([RFC 8693](https://www.rfc-editor.org/rfc/rfc8693.html))

**What RFC 8693 (OAuth token exchange) is.** It lets a client swap one token for another at the AS. ([RFC 8693](https://www.rfc-editor.org/rfc/rfc8693.html))

- `grant_type=urn:ietf:params:oauth:grant-type:token-exchange`.
- Request: `subject_token` and `subject_token_type` are required. `actor_token` and `actor_token_type` are optional (the type is required only when an actor token is present). Also `requested_token_type`, `audience`, `resource` and `scope`.
- Response: `access_token`, `issued_token_type` (required), `token_type`, `expires_in`.
- Error: `invalid_target` when the AS cannot serve the target.
- **Delegation** keeps both identities visible: the `act` claim names the actor, and a nested `act` records history. **Impersonation** treats A as B. The `may_act` claim says who may become the actor.

**Content team's reading, not an MCP recipe:** if the downstream AS supports RFC 8693, exchange the validated inbound token for a downstream token, setting `audience` or `resource`. If it does not, use a separate credential for each API. Label this Experimental as an MCP pattern.

**Two more threats the best practices page names.**

- *Confused deputy in OAuth-proxy servers.* The attack needs a static client ID at a third-party AS, DCR for MCP clients, a consent cookie and no per-client consent. Protections include a per-user registry of approved `client_id`s checked before the third-party flow, a consent page that names the client and shows its scopes and `redirect_uri`, CSRF protection (CSRF, cross-site request forgery, is an attack where another website makes your browser send a request you did not intend; content team's definition), anti-framing (`frame-ancestors` or `X-Frame-Options: DENY`), cookies with the `__Host-` prefix plus `Secure`, `HttpOnly` and `SameSite=Lax`, exact `redirect_uri` matching, and a single-use, short-lived `state` that is set only after consent.
- *State handle hijacking* (2026-07-28 has no sessions). Servers MUST NOT treat possession of a state handle as authentication. They SHOULD use secure random handles and bind them server-side to the verified-token user, for example with the key `<user_id>:<handle>`.

([best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md))

### 3.17 `token_endpoint_auth_method` and `private_key_jwt` (added 2026-11, deepening)

The **token endpoint** is the AS address where a client swaps a code for a token. `token_endpoint_auth_method` is the client-metadata field that says how the client proves who it is there. ([client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md))

- `"none"` means a public client with no secret, which relies on PKCE. The MCP CIMD example (Part 4) uses it. The tutorial's example AS metadata has `"token_endpoint_auth_methods_supported": ["none"]`, and it says the AS "must accept" public clients, since many MCP clients have no secret. ([client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md), [auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- `private_key_jwt` means the client signs a short JWT with its private key instead of sending a secret. MCP says: "Clients MAY use `private_key_jwt` for client authentication (e.g., for requests to the token endpoint) with appropriate JWKS configuration as described in Section 6.2 of Client ID Metadata Document". ([client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md))
- **Could not be verified:** the registration page gives no more detail on `private_key_jwt` or on `jwks` / `jwks_uri`, and the CIMD draft's section 6.2 was not opened. The place where signed assertions are shown in practice is the client credentials extension (section 3.18).

### 3.18 Two authorization extensions (added 2026-11, deepening)

Extensions are Optional, Additive, Composable and Versioned independently. The list lives in the `modelcontextprotocol/ext-auth` repository. Two exist. Both "are never active by default" and need client support. Clients declare them in `extensions` inside `io.modelcontextprotocol/clientCapabilities` in each request's `_meta`. Servers advertise them in their `server/discover` capabilities. ([extensions overview](https://modelcontextprotocol.io/extensions/auth/overview.md), [auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

**OAuth Client Credentials** (`io.modelcontextprotocol/oauth-client-credentials`). For machine-to-machine use: daemons, CI/CD, server-to-server, with no browser. ([client credentials](https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials.md))

- Two credential forms. Recommended: a signed JWT assertion (RFC 7523) sent as `client_assertion_type=urn:ietf:params:oauth:client-assertion-type:jwt-bearer` and `client_assertion=<signed JWT>`. Or a `client_id` plus `client_secret`.
- The token request has `grant_type=client_credentials` and `resource=<MCP server URI>`.
- Assertion claims: the page says the assertion "typically includes" `iss` and `sub` (the client ID), `aud` (the AS `issuer` as the only value; RFC 10070 disallows the token endpoint URL that RFC 7523 allowed), plus `exp` and `iat`. The page lists these claims as typical; the `aud` rule is stated firmly. The normative list is in the ext-auth spec, which was not opened. Treat any check that rejects a missing `iss`, `sub`, `exp` or `iat` as the course's strict reading (the lab does this).
- Client secrets are "long-lived credentials". Use a secrets manager, rotate them, scope minimally and prefer JWT assertions.
- Your server's duties: validate the JWT signature and claims with the JWKS, check scopes, and optionally advertise the extension in `server/discover`. That is the same verifier as Route A in section 3.15.

**Enterprise-Managed Authorization** (`io.modelcontextprotocol/enterprise-managed-authorization`, SEP-990). The company's identity provider (IdP) decides who may use which server. ([enterprise-managed](https://modelcontextprotocol.io/extensions/auth/enterprise-managed-authorization.md))

1. The client signs the user in at the IdP and keeps the identity assertion (an OIDC ID token or SAML). OIDC, OpenID Connect, is a sign-in layer on top of OAuth whose ID token says who the user is. SAML is an older XML-based sign-in standard that companies use for single sign-on. (Content team's definitions.)
2. The client exchanges it at the IdP using RFC 8693 (`requested_token_type=urn:ietf:params:oauth:token-type:id-jag`, `subject_token`, `subject_token_type`, `audience` set to the MCP AS issuer, optional `resource`). It gets an **Identity Assertion JWT Authorization Grant (ID-JAG)**.
3. The client presents the ID-JAG to the MCP AS with grant `urn:ietf:params:oauth:grant-type:jwt-bearer`. The page says: "Do not redirect the user to the MCP Authorization Server's authorization endpoint".
4. The MCP AS validates the ID-JAG (JWKS signature, audience, issuer, expiry), maps the claims, and links accounts by subject claim first, email second.

ID-JAG is an IETF draft (`draft-ietf-oauth-identity-assertion-authz-grant`) and vendors track different revisions. Keycloak accepts ID-JAGs only experimentally (26.7.0+, feature `identity-assertion-jwt`, draft revision 01). Not verified: the ext-auth repository specs themselves, and whether enterprise-managed authorization is generally available from any vendor. ([enterprise-managed](https://modelcontextprotocol.io/extensions/auth/enterprise-managed-authorization.md))

### 3.19 Picking a real authorization server (added 2026-11, deepening)

Your resource server never issues tokens, so for a real deployment you need an AS. The official tutorial's "Choosing an Authorization Server" checklist: ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

- **Audience:** the `resource` a client sends should become `aud` in the token.
- **Metadata** with `code_challenge_methods_supported`. "Some products support PKCE but leave this value out, and clients that follow the specification then refuse to connect."
- **CIMD support.**
- **Signed JWT tokens or an introspection endpoint.**
- **Public-client support** (`none` in `token_endpoint_auth_methods_supported`).
- **Scope definition.**
- **Short-lived tokens and rotated refresh tokens.**
- **`iss` in authorization responses.**

**Keycloak** is the AS the tutorial names for running locally. Keycloak's own MCP page labels these features **Experimental**: CIMD, Resource Indicators (RFC 8707), and conformance to MCP 2025-06-18, 2025-11-25 and 2026-07-28. (2025-03-26 is listed as Supported.) The page names no minimum Keycloak version. Start flags: `bin/kc.[sh|bat] start --features=resource-indicators`, `--features=cimd`, or `--features=cimd,resource-indicators`. ([Keycloak MCP page](https://www.keycloak.org/securing-apps/mcp-authz-server))

Keycloak setup, as the page describes it: ([Keycloak MCP page](https://www.keycloak.org/securing-apps/mcp-authz-server))

- *Without resource indicators:* create client scopes `mcp:tools`, `mcp:prompts`, `mcp:resources` (type `Optional`). Give each an `Audience` mapper whose `Included Custom Audience` is the MCP server URL (for example `https://example.com/mcp`).
- *With resource indicators:* set the MCP server client's `resource_url` attribute to the server URL (Admin REST API or realm import).
- *CIMD:* in Realm Settings > Client Policies > Profiles, create a profile with the `client-id-metadata-document` executor. Options: Allow http scheme, Trusted domains, Restrict same domain, Required properties, Only Allow Confidential Client, Accept Public Client with Confidential-only Grant Types, Resource indicator allow list. Then under Policies add a policy with the `client-id-uri` condition (URI scheme, Trusted domains) that points at the profile.
- *For MCP Inspector:* set the anonymous registration policies Allowed Client Scopes, Allowed Registration Web Origins and Trusted Hosts.
- *Discovery:* the page says RFC 9728 "is for an MCP server and not for an authorization server like Keycloak". So Keycloak does not serve Protected Resource Metadata. Your MCP server does.

### 3.20 Rate limiting the endpoint (added 2026-11, deepening)

The spec's tools page says servers "MUST" validate all tool inputs, implement proper access controls, "Rate limit tool invocations" and sanitize tool outputs. Clients SHOULD implement timeouts and log tool usage. The page gives **no mechanism, header or status code** for rate limiting. ([tools spec](https://modelcontextprotocol.io/specification/latest/server/tools)) The auth tutorial lists "You want to rate-limit or track usage per user" as a reason to use authorization. It also says to restrict open DCR "with controls such as trusted hosts and rate limits". The Python SDK pages opened (authorization, deploy, ASGI) have no rate-limiting feature. Production settings such as timeouts and connection limits belong to your ASGI server. (ASGI is the Python standard interface between an async web server such as uvicorn and a web app; content team's definition.) ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md), [py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

So any limiter is your own code or a proxy. Content team's advice (not documented): use two layers. A reverse proxy or API gateway limits per client IP or per token. An in-app counter is keyed on `AccessToken.client_id` or `subject`, taken from the verified token, never from a header the caller can set. Return HTTP `429` with `Retry-After`. The `429` choice is ours, since MCP does not specify one.

---

## 4. Architecture and execution flow

### Diagram: the three calls you will make

```mermaid
sequenceDiagram
    participant C as Client (your script)
    participant S as MCP server (resource server)
    participant V as Your TokenVerifier
    participant T as Tool function

    C->>S: POST /mcp, no Authorization header
    S-->>C: 401 + WWW-Authenticate (no tool runs)

    C->>S: POST /mcp, Authorization: Bearer wrong-token
    S->>V: verify_token("wrong-token")
    V-->>S: None
    S-->>C: 401 + WWW-Authenticate (no tool runs)

    C->>S: POST /mcp, Authorization: Bearer good-token
    S->>V: verify_token("good-token")
    V-->>S: AccessToken (client_id, scopes, resource)
    S->>T: run the requested method
    T-->>S: result
    S-->>C: 200 + JSON-RPC result
```

### Step by step: one request to a protected server

1. **The client sends an HTTP `POST` to the MCP endpoint.** The body is one JSON-RPC message. The headers include `Accept`, `MCP-Protocol-Version` and `Mcp-Method`. ([transport spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))
2. **The server checks where the request came from.** Servers MUST validate the `Origin` header. An invalid `Origin` gets `403`. The spec says this is to prevent an attack called **DNS rebinding**. In plain words: without these checks, "attackers could use DNS rebinding to interact with local MCP servers from remote websites", so a web page you visit could reach a server running on your own machine. ([transport spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md)) The Python SDK also checks the `Host` header. A bad `Host` gets `421 Misdirected Request`. ([py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))
3. **The server looks for `Authorization: Bearer <token>`.** If the header is missing, the answer is `401`. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))
4. **The server hands the token to your verifier.** In the Python SDK this is a `TokenVerifier`: an object with one async method, `verify_token(token: str)`. It returns an `AccessToken` if the token is good, or `None` if it is not. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
5. **If the verifier returns `None`, the server refuses.** The SDK sends `401` with `WWW-Authenticate: Bearer error="invalid_token"` and a `resource_metadata` URL. In the SDK page's example, the body is `{"error": "invalid_token", "error_description": "Authentication required"}`. That is an example on the page, not a rule. No tool runs. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
6. **If the verifier returns an `AccessToken`, the server applies its settings.** `required_scopes` lists scopes every token must include. `validate_token_resource=True` rejects a token whose `resource` differs from the server's own URL. This is the audience check from section 3.7. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
7. **The request reaches your tool.** Inside the tool, `get_access_token()` returns the same `AccessToken`, so the tool knows who is calling. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
8. **The server replies** with `Content-Type: application/json` or `text/event-stream`. ([transport spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))
9. **The next request starts again from step 1.** The token must be on every request. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

The docs do not state the exact order in which the SDK runs steps 2 to 6. Treat the numbering as a reading order, not a guarantee.

### The full OAuth flow, for when a real authorization server exists

In this lesson you paste a token into the client by hand. A real client gets its token like this. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

1. The client sends a request with no token.
2. The server answers `401` with `WWW-Authenticate`.
3. The client fetches the Protected Resource Metadata from the `resource_metadata` URL.
4. The client discovers the authorization server from that document. The authorization server must publish its own discovery metadata (RFC 8414 or OpenID Connect discovery).
5. The client registers itself, meaning it gets a client ID. The spec lists three ways: Client ID Metadata Documents (CIMD, preferred, no prior relationship needed), pre-registration (you already have a relationship with the AS), or Dynamic Client Registration (DCR, deprecated, kept for backwards compatibility with authorization servers that lack CIMD). See sections 3.10 and 3.11.
6. The user signs in. The client creates its PKCE values, includes `resource`, picks its scopes and records the issuer it expects. **PKCE** makes the client create a secret verifier-challenge pair, so only the original requester can exchange an authorization code (section 3.13). The user signs in in a browser. The AS redirects back with an **authorization code**, a short-lived one-time value that the client swaps for a token in the next step (and `iss`). The client checks `iss` (section 3.12).
7. The client asks for a token, sending the `code_verifier` and the `resource` parameter.
8. The client repeats its MCP request, now with the token.

(Steps 6 and 7 were expanded 2026-11 from the spec diagram: [auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization).)

### The same flow with names, per the 2026-07-28 spec (added 2026-11)

```mermaid
sequenceDiagram
    participant C as Client
    participant S as MCP server (resource server)
    participant A as Authorization server
    C->>S: request, no token
    S-->>C: 401 + WWW-Authenticate (resource_metadata)
    C->>S: GET Protected Resource Metadata
    S-->>C: authorization_servers
    C->>A: GET AS metadata
    C->>A: identify: CIMD URL, DCR or pre-registered
    C->>A: authorization request (PKCE, resource) via browser
    A-->>C: redirect with code + iss
    C->>C: validate iss
    C->>A: token request (code_verifier, resource)
    A-->>C: access token
    C->>S: request + Authorization: Bearer token
```

Source: spec diagram order in [auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization). Your resource server only does the first two lines of the diagram and the final token check.

You will not build the client side of this flow in this topic. You need to recognise it, and to know that your server's part is: refuse with the right header, publish the metadata, and verify the token (Part 6 builds a real verifier). The Python SDK publishes the metadata for you at `/.well-known/oauth-protected-resource/mcp`. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))

### The same flow with real messages (added 2026-11, deepening)

The authorization tutorial walks the flow with sample payloads. Read each one; they are examples from the page. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

1. **No token.** The server answers:
   ```http
   HTTP/1.1 401 Unauthorized
   WWW-Authenticate: Bearer resource_metadata="https://your-server.com/.well-known/oauth-protected-resource/mcp", scope="mcp:tools"
   ```
2. **Protected Resource Metadata (PRM).** The client fetches that URL and gets:
   ```json
   {"resource": "https://your-server.com/mcp", "authorization_servers": ["https://auth.your-server.com"], "scopes_supported": ["mcp:tools"]}
   ```
   The client must not use a document whose `resource` does not match the server URL (RFC 9728 section 3.3).
3. **AS metadata.** Fields the page lists: `issuer`, `authorization_endpoint`, `token_endpoint`, `jwks_uri`, `response_types_supported`, `grant_types_supported`, `token_endpoint_auth_methods_supported`, `code_challenge_methods_supported`, `client_id_metadata_document_supported`, `authorization_response_iss_parameter_supported`. The client checks that `issuer` equals the issuer used to build the URL, and that `code_challenge_methods_supported` exists.
4. **Authorization request** (the page shows it URL-encoded; here it is split for reading):
   ```text
   GET /authorize?response_type=code
     &client_id=<CIMD URL>
     &redirect_uri=http://127.0.0.1:8090/callback
     &scope=mcp:tools
     &resource=https://your-server.com/mcp
     &code_challenge=...&code_challenge_method=S256&state=...
   ```
5. **Token response:** `{"access_token": "...", "token_type": "Bearer", "expires_in": 3600, "scope": "mcp:tools"}`. The client discards a response whose `state` is missing or different.
6. **Every MCP request** carries `Authorization: Bearer ...`. A valid token with a missing scope gets `403` with `insufficient_scope`.

**Where your verifier fits.** In the step list above (steps 3 to 6 of "Step by step"), `verify_token` is where a JWT's signature, `iss`, `aud` and `exp` are checked (section 3.15). If it cannot reach the JWKS, it must raise, so the server answers `5xx` and not `401`.

**Failure modes to expect.** From the tutorial's troubleshooting list: if every token gets `401`, check that `iss` equals `ISSUER` exactly, that `aud` equals the expected audience, and that the clocks agree. If every token gets `403`, the `scope` claim lacks `mcp:tools` (some authorization servers use `scp` or an array instead). A refused `Host` gives `421` in the Python SDK. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

---

## 5. Small working example

The example has three short files. Part 1 is the server. Part 2 shows the refusal with raw HTTP calls. Part 3 connects properly with the SDK client.

First set the demo token in the terminal, as in 1.6. Use the same value in every terminal you open for this lesson.

```bash
export NOTES_DEMO_TOKEN="any-long-random-string-you-make-up"
```

Not run by the content team — you will run and verify it in the lab.

### Part 1 — the protected server, `server.py` (learning prototype)

```python
import hmac
import os

from pydantic import AnyHttpUrl

from mcp.server import MCPServer
from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.auth.provider import AccessToken, TokenVerifier
from mcp.server.auth.settings import AuthSettings

RESOURCE = "http://127.0.0.1:8000/mcp"
DEMO_TOKEN = os.getenv("NOTES_DEMO_TOKEN")
if not DEMO_TOKEN:
    raise RuntimeError("NOTES_DEMO_TOKEN is not set. Set it, then start the server.")

class StaticTokenVerifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        if not hmac.compare_digest(token.encode(), DEMO_TOKEN.encode()):
            return None
        return AccessToken(token=token, client_id="alice",
                           scopes=["notes:read"], resource=RESOURCE)

mcp = MCPServer(
    "Notes",
    token_verifier=StaticTokenVerifier(),
    auth=AuthSettings(
        issuer_url=AnyHttpUrl("https://auth.example.com"),
        resource_server_url=AnyHttpUrl(RESOURCE),
        required_scopes=["notes:read"],
        validate_token_resource=True,
    ),
)

@mcp.tool()
def whoami() -> str:
    """Report which OAuth client is calling."""
    token = get_access_token()
    if token is None:
        return "anonymous"
    return f"{token.client_id} (scopes: {', '.join(token.scopes)})"

if __name__ == "__main__":
    mcp.run(transport="streamable-http")
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the SDK authorization page. What we changed: the original keeps tokens in a `KNOWN_TOKENS` dictionary written in the code. Ours reads one token from the `NOTES_DEMO_TOKEN` environment variable, fails clearly if it is missing, and compares with `hmac.compare_digest`. Those three changes are the content team's advice (topic 1.6), not from the docs. We also added the last two lines. The page says to run the server with `mcp.run(transport="streamable-http")`, but that line is not in its code block. Source: [py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/)

**What each important part does**

- `RESOURCE` is this server's own public URL. It is used twice: as the server's identity in `AuthSettings`, and as the `resource` stamped on the token. They must match for the audience check to pass.
- `os.getenv` and the `raise` are the "fail clearly" pattern from 1.6. The error names the variable, never its value. The token is not in the code.
- `StaticTokenVerifier` is your `TokenVerifier`. Its one method, `verify_token`, receives the string after `Bearer`. It returns an `AccessToken` for a good token and `None` for anything else. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
- `hmac.compare_digest` compares the two values in a way designed to prevent timing analysis, by avoiding content-based short circuiting. Caveat from the docs: if the two values differ in length, a timing attack could theoretically reveal the lengths, but not the values. Using it here is the content team's advice. ([hmac docs](https://docs.python.org/3/library/hmac.html))
- `AccessToken(...)` describes the caller. Its fields include `token`, `client_id`, `scopes` and `resource` (plus `subject`, `expires_at` and `claims`, which we do not use). ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
- `token_verifier=` and `auth=` must be passed together. Passing only one raises `ValueError` when the server object is built. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
- `issuer_url` is the authorization server's address. Here it is a placeholder, because this prototype has no authorization server.
- `resource_server_url` is this MCP endpoint's public URL. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
- `required_scopes=["notes:read"]` means every token must include that scope. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
- `validate_token_resource=True` turns on the audience check. Set it explicitly. If you leave it out while `resource_server_url` is set, the SDK emits an `MCPDeprecationWarning` and behaves as `False`. The page says the default becomes `True` in version 3.0. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
- `get_access_token()` gives the tool the caller's `AccessToken`. It returns `None` outside an authenticated HTTP request, which is why the `"anonymous"` branch exists. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
- `mcp.run(transport="streamable-http")` serves over HTTP. The defaults are `host` `127.0.0.1`, `port` `8000` and path `/mcp`, so the endpoint is `http://127.0.0.1:8000/mcp`. In v2 these settings go on `run()`, not on the constructor. ([py-run](https://py.sdk.modelcontextprotocol.io/run/), [migration](https://py.sdk.modelcontextprotocol.io/migration/))

Start it with `python server.py` (or `uv run server.py`) and leave it running.

### Part 2 — show the refusal, `refusal_demo.py` (learning prototype)

Run this in a second terminal while the server is running.

```python
import os

import httpx

URL = "http://127.0.0.1:8000/mcp"
BODY = {"jsonrpc": "2.0", "id": 1, "method": "tools/list", "params": {"_meta": {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {}}}}
BASE_HEADERS = {
    "Accept": "application/json, text/event-stream",
    "MCP-Protocol-Version": "2026-07-28",
    "Mcp-Method": "tools/list",
}

def call(label, token=None):
    headers = dict(BASE_HEADERS)
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"
    r = httpx.post(URL, json=BODY, headers=headers, timeout=10.0)
    print(label, r.status_code, r.headers.get("www-authenticate"))

call("no token:   ")
call("wrong token:", "not-the-real-token")
call("good token: ", os.environ["NOTES_DEMO_TOKEN"])
```

Not run by the content team — you will run and verify it in the lab.

Written by the content team. It is not copied from a docs sample. The header names and values come from the [transport spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md). The `httpx` calls are the ones from topic 1.5. The body follows the 2026-07-28 shape: every request carries `params._meta` with `io.modelcontextprotocol/protocolVersion` and `io.modelcontextprotocol/clientCapabilities` (both required), and a `tools/list` body needs no other params. (Docs also normally add a `clientInfo` key, which we leave out; if the server rejects the body, add it.) A `tools/call` body adds `params.name` and `params.arguments` next to `_meta`. A server that does not support the requested version returns JSON-RPC error `-32022`. Sources: [architecture](https://modelcontextprotocol.io/docs/learn/architecture), [versioning](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md). Check it against your 5.1 notes too.

**What each important part does**

- `BODY` is one JSON-RPC request asking for the tool list.
- `BASE_HEADERS` holds the three headers every POST needs (section 3.2). `Mcp-Method` matches `method` in the body.
- `call` adds the `Authorization` header only when a token is given. The first call sends none.
- `timeout=10.0` is the habit from 1.5: never wait forever.
- The `print` shows the status code and the `WWW-Authenticate` header. It never prints the token.
- `os.environ["NOTES_DEMO_TOKEN"]` reads the good token from the environment, so it is not in this file either.

**What you should see**

| Call | Expected status | Expected `WWW-Authenticate` | Source |
|---|---|---|---|
| No token | `401` | `Bearer error="invalid_token"` plus a `resource_metadata` URL | [py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/) |
| Wrong token | `401` | The same | [py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/) |
| Good token | `200`, no such header | — | Content team's expectation |

The two `401` lines are your proof for this topic's outcome. The docs state that behaviour directly: no token, or a token the verifier rejects, gets `401`, and no tool runs.

The `200` on the third line is the content team's expectation, not a documented result for a hand-written request. If you get `400` there instead, authentication has still passed, because the answer is not `401`. The cause is then in the hand-written headers or body. Part 3 is the reliable way to make an authenticated call.

### Part 3 — connect with the SDK client, `client.py` (learning prototype)

```python
import asyncio
import os

import httpx2

from mcp import Client
from mcp.client.streamable_http import streamable_http_client

async def main() -> None:
    token = os.environ["NOTES_DEMO_TOKEN"]
    async with httpx2.AsyncClient(
        headers={"Authorization": f"Bearer {token}"},
        timeout=httpx2.Timeout(30.0, read=300.0),
    ) as http_client:
        transport = streamable_http_client("http://localhost:8000/mcp", http_client=http_client)
        async with Client(transport) as client:
            result = await client.list_tools()
            print([tool.name for tool in result.tools])

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the SDK client transports page. What we changed: the original header is the placeholder `"Bearer ..."`. Ours reads the token from the environment. We also added the two imports it needs and the `asyncio.run(main())` line. Source: [py-client](https://py.sdk.modelcontextprotocol.io/client/transports/)

**What each important part does**

- `httpx2.AsyncClient(headers=...)` is where the token goes. You put headers on the HTTP client. `streamable_http_client` no longer accepts a `headers=` argument. ([py-client](https://py.sdk.modelcontextprotocol.io/client/transports/))
- Because the header sits on the HTTP client, it is sent on every request. That satisfies the "token on every request" rule. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))
- `timeout=httpx2.Timeout(30.0, read=300.0)` matters. Without a `timeout`, `httpx2` defaults to 5 seconds. ([py-client](https://py.sdk.modelcontextprotocol.io/client/transports/))
- `Client(transport)` is the MCP client. It sends the MCP headers from section 3.2 for you.
- `client.list_tools()` should print `['whoami']`, the one tool from Part 1.

`httpx2` is installed with `mcp`, so you do not install it separately. ([migration](https://py.sdk.modelcontextprotocol.io/migration/))

**What this prototype does not do**

- It has no authorization server. One static token is a learning shortcut. (Content team's advice.)
- The token never expires and cannot be revoked without restarting the server.
- It uses plain HTTP. That is acceptable only on `127.0.0.1`. (Content team's advice.)
- Every caller is "alice". There is no real identity behind the token.

### Part 4 — a Client ID Metadata Document (added 2026-11) (learning prototype)

This is the JSON a client hosts at its `client_id` URL. You read it; you do not run it. It is the spec's own example. ([client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md))

```json
{
  "client_id": "https://app.example.com/oauth/client-metadata.json",
  "client_name": "Example MCP Client",
  "client_uri": "https://app.example.com",
  "logo_uri": "https://app.example.com/logo.png",
  "redirect_uris": [
    "http://127.0.0.1:3000/callback",
    "http://localhost:3000/callback"
  ],
  "grant_types": ["authorization_code"],
  "response_types": ["code"],
  "token_endpoint_auth_method": "none"
}
```

Not run by the content team. You check it with cimd_check.py in lab step 13.

- `client_id` is the document's own URL. It must match the URL it is served from, exactly.
- `client_name` and `redirect_uris` are required. The AS checks that its request's redirect URI is in this list.
- The other fields are descriptive or set the grant type. `"token_endpoint_auth_method": "none"` marks a public client that relies on PKCE (section 3.17).
- The AS metadata would carry `"client_id_metadata_document_supported": true` to say it accepts this.

### Part 5 — test with MCP Inspector (added 2026-11) (learning prototype)

**MCP Inspector** is a tool for testing MCP servers. Package `@modelcontextprotocol/inspector`. It has a web client, a CLI (`--cli`) and a TUI (`--tui`). It needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+ and runs with `npx`. ([inspector](https://modelcontextprotocol.io/docs/tools/inspector))

```bash
npx @modelcontextprotocol/inspector --server-url https://api.example.com/mcp --transport http
# CI, no browser:
mcp-inspector --cli "$URL" --transport http --stored-auth-only --method tools/list
```

Not run by the content team — you will run and verify it in the lab.

Source: [inspector](https://modelcontextprotocol.io/docs/tools/inspector), [inspector auth](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/authorization.md). The two snippets are joined, and the `# CI` comment is added by the content team. Replace the URL with your own.

- **The refusal.** Connect without credentials and Inspector shows the `401`. With `--stored-auth-only` it never starts OAuth and fails immediately if no token is stored. Without a terminal the CLI fails with `auth_required`. That makes it usable as your refusal check in CI.
- **The OAuth flow it runs.** Connect, get `401`, read `WWW-Authenticate` / `resource_metadata`, discover metadata, identify the client, sign in through the browser, callback, token exchange, retry. It can identify the client by DCR, a pre-registered client (`--client-id`, `--client-secret`), CIMD (`--client-metadata-url`) or an enterprise IdP.
- **Callbacks.** Web default `http://127.0.0.1:6274/oauth/callback`. CLI and TUI default `http://127.0.0.1:6276/oauth/callback`. Override with `--callback-url` or `MCP_OAUTH_CALLBACK_URL`. The override must be loopback. Redirect URIs must match the registration exactly. `EADDRINUSE` means the port is busy.
- **Other flags:** `--use-stored-auth`, `--list-stored-auth`, `--relogin`. Secrets go to a "secret store", which is the OS keychain when one is reachable ([inspector auth](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/authorization.md)). The Inspector overview page adds that with no keychain they are saved to `~/.mcp-inspector/secrets.json`, "unencrypted unless you supply a key" ([inspector](https://modelcontextprotocol.io/docs/tools/inspector)). Use `--list-stored-auth` together with `--cli`. `MCP_AUTO_OPEN_ENABLED=false` stops the browser opening.

A real OAuth demo needs an authorization server. Your static-token server cannot show the full flow. Part 10 below uses a local Keycloak (Experimental) for that. Or watch Inspector do the flow against a real remote server. (Sources: [inspector auth](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/authorization.md), [Keycloak MCP page](https://www.keycloak.org/securing-apps/mcp-authz-server).)

### Part 6 — a real JWT verifier, `verifier.py` (added 2026-11, deepening) (learning prototype)

This replaces `StaticTokenVerifier`. It checks a signed token against the AS's published keys (section 3.15). Edit the three constants for your AS first. The tutorial says the Python example exits at startup if the AS is unreachable. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

```python
import asyncio

import httpx2
import jwt

from mcp.server.auth.provider import AccessToken, TokenVerifier

ISSUER = "https://auth.example.com"
METADATA_URL = "https://auth.example.com/.well-known/oauth-authorization-server"
MCP_SERVER_URL = "http://localhost:3000/mcp"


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
                token, signing_key, algorithms=["RS256"],
                issuer=ISSUER, audience=MCP_SERVER_URL,
                leeway=30, options={"require": ["exp"]},
            )
        except jwt.PyJWKClientConnectionError:
            raise
        except jwt.PyJWTError:
            return None

        scope = claims.get("scope")
        return AccessToken(
            token=token,
            client_id=claims.get("client_id") or claims.get("azp") or "",
            scopes=scope.split() if isinstance(scope, str) else [],
            expires_at=int(claims["exp"]),
            resource=MCP_SERVER_URL,
            subject=claims.get("sub"),
            claims=claims,
        )
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the tutorial's Python tab. What we changed: the `jwt.decode` arguments are wrapped over fewer lines, and the server wiring moved to Part 7. Logic and names are unchanged. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

**What each important part does**

- The constructor reads the AS metadata once and refuses to start if the `issuer` is not the one you configured. This pins one issuer.
- `PyJWKClient(..., timeout=5)` fetches the public keys. `asyncio.to_thread` keeps its blocking call off the event loop.
- `algorithms=["RS256"]` lists the only algorithm you accept. `issuer=` and `audience=` make the library reject a token from another issuer or meant for another server. `options={"require": ["exp"]}` rejects a token with no expiry. `leeway=30` allows 30 seconds of clock difference.
- `except jwt.PyJWKClientConnectionError: raise` is the "outage, not a bad token" rule: the server answers `5xx`.
- `except jwt.PyJWTError: return None` turns every other failure (bad signature, wrong audience, expired) into a `401`.
- `scope.split()` turns the space-separated `scope` claim into the list `AccessToken.scopes` wants. If your AS uses `scp` or an array, the `scopes` list will be empty and every call gets `403` (the troubleshooting hint above).

### Part 7 — wire it in, `server_jwt.py` (added 2026-11, deepening) (learning prototype)

Continue the same file, or import `JWTTokenVerifier`. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

```python
from mcp.server import MCPServer
from mcp.server.auth.settings import AuthSettings

mcp = MCPServer(
    "Math",
    token_verifier=JWTTokenVerifier(),
    auth=AuthSettings.model_validate(
        {
            "issuer_url": ISSUER,
            "resource_server_url": MCP_SERVER_URL,
            "required_scopes": ["mcp:tools"],
            "validate_token_resource": True,
        }
    ),
)


@mcp.tool()
def add(a: float, b: float) -> float:
    """Add two numbers together."""
    return a + b


if __name__ == "__main__":
    mcp.run(transport="streamable-http", port=3000)
```

Not run by the content team — you will run and verify it in the lab.

- `AuthSettings.model_validate({...})` keeps `ISSUER` as the exact string. `AnyHttpUrl(ISSUER)` would add a trailing slash and the issuer is compared character by character.
- `port=3000` matches `MCP_SERVER_URL`. If you change one, change the other.
- Test it as the tutorial does: `curl -i -X POST http://localhost:3000/mcp` should print a `401` with `WWW-Authenticate`. `curl http://localhost:3000/.well-known/oauth-protected-resource/mcp` should print the PRM document. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

### Part 8 — a per-tool scope check (added 2026-11, deepening) (learning prototype)

This is the content team's sketch, not a docs sample. It uses the hook the SDK page names: `get_access_token()` and `scopes`. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))

```python
from mcp.server.auth.middleware.auth_context import get_access_token


@mcp.tool()
def delete_note(note_id: str) -> str:
    """Delete a note. Needs the notes:write scope."""
    token = get_access_token()
    if token is None or "notes:write" not in token.scopes:
        raise ValueError("This tool needs the notes:write scope.")
    return f"deleted {note_id}"
```

Not run by the content team — you will run and verify it in the lab.

- Put `notes:write` in a different scope from the `required_scopes` of the whole server, so a read-only token can list and read but not delete.
- This refuses with a tool error, not an HTTP `403` challenge. The docs show no way to send a `403` `insufficient_scope` from inside a tool. The tutorial says a failed per-tool check in the C# SDK returns a JSON-RPC error and no `403`, so clients cannot start step-up from it. A Python tool error is the same kind of result (content team's reading; the tutorial does not say this about Python). The Python warning on that page is a different point: the SDK puts no `scope` in its challenges (section 3.14). Real step-up needs the `required_scopes` check or custom middleware. (Content team's reading.) ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- Never trust a scope that a token merely claims without checking it server-side (best practices page, section 3.14).
- **What the caller sees (content team's offline run on 2026-11-27, mcp 2.3.0, recorded in `code-check.md`; not a docs statement):** the HTTP status is still `200`, because a tool error is a tool result, not an HTTP refusal. The read-only token's reply was a generic message ("Error executing tool delete_note") that did not include your `ValueError` text. The text appeared only in the server log. So do not rely on your message reaching the client. Check the server log to see why it refused, and check the write-token call to prove the tool still works. The docs pages used do not describe this masking, so confirm it on your installed version.

### Part 9 — a machine client with a signed assertion (added 2026-11, deepening) (learning prototype)

For a daemon or a CI job that has no browser. This is an excerpt of the extension's Python sample. ([client credentials](https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials.md))

```python
jwt_params = SignedJWTParameters(
    issuer="my-service",
    subject="my-service",
    signing_key=Path("private_key.pem").read_text(),
    signing_algorithm="RS256",
    lifetime_seconds=300,
)

provider = PrivateKeyJWTOAuthProvider(
    server_url="https://mcp.example.com/mcp",
    storage=InMemoryTokenStorage(),
    client_id="my-service",
    assertion_provider=jwt_params.create_assertion_provider(),
    scope="read write",
    issuer="https://auth.example.com",
)

async with httpx2.AsyncClient(auth=provider) as http_client:
    transport = streamable_http_client("https://mcp.example.com/mcp", http_client=http_client)
    async with Client(transport) as client:
        tools = await client.list_tools()
```

Not run by the content team — you will run and verify it in the lab.

This is an excerpt, so it cannot run as printed. Left out: `main()` and `asyncio.run`, and the imports (`asyncio`, `Path`, `httpx2`, `Client`, `streamable_http_client`, and `PrivateKeyJWTOAuthProvider` and `SignedJWTParameters` from `mcp.client.auth.extensions.client_credentials`). `InMemoryTokenStorage` is a class you write: it implements `get_tokens`, `set_tokens`, `get_client_info` and `set_client_info` (types from `mcp.shared.auth`). The sample needs a PEM private key, `private_key.pem`. ([client credentials](https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials.md))

- `SignedJWTParameters` describes the assertion. It lives 300 seconds. The provider signs a fresh one when it needs a token.
- `issuer="https://auth.example.com"` on the provider pins the AS. The client then refuses to send credentials to any other AS.
- The provider goes on the HTTP client as `auth=`, the same place the bearer header went in Part 3.
- A `client_id` plus `client_secret` form exists as `ClientCredentialsOAuthProvider(...)`. Secrets are long-lived, so prefer the signed form.
- Your server needs nothing new: the Route A verifier from Part 6 checks the resulting token.

### Part 10 — optional lab: a real authorization server with Keycloak (added 2026-11, deepening) (learning prototype)

Keycloak's MCP features are Experimental (section 3.19). Budget a full session. The static-token demo in Parts 1 to 3 already satisfies this topic's outcome, so treat Part 10 as a stretch. (Content team's advice.)

```bash
docker run -p 127.0.0.1:8080:8080 \
  -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin \
  quay.io/keycloak/keycloak:26.8.2 start-dev
# admin console: http://localhost:8080/admin
```

Not run by the content team — you will run and verify it in the lab.

This is the Keycloak Docker guide's dev command. ([Keycloak Docker guide](https://www.keycloak.org/getting-started/getting-started-docker)) **Not verified:** how to add `--features=cimd,resource-indicators` to `start-dev`. The MCP page shows the flags only with `start`, and the Docker guide shows only `start-dev`. Appending the flags after `start-dev` is the content team's guess. Test it. ([Keycloak MCP page](https://www.keycloak.org/securing-apps/mcp-authz-server))

**Keep the container running** in its own terminal for the whole of Part 10. Do the next steps in a second terminal and in the browser.

**Step 0. Create a realm, a user and a client in the admin console** (the Keycloak Docker guide's steps, with the container still running). ([Keycloak Docker guide](https://www.keycloak.org/getting-started/getting-started-docker))

- *Realm.* Open `http://localhost:8080/admin`, sign in as `admin` / `admin`. Choose "Manage realms", then "Create realm". Set "Realm name" to `myrealm` and press "Create".
- *User.* With `myrealm` as the current realm, choose "Users", then "Create new user". Set Username `myuser` (any first and last name), press "Create". Open "Credentials", press "Set password", and set the "Temporary" toggle to "Off".
- *Client for Inspector.* With `myrealm` current, choose "Clients", then "Create client". Set Client type `OpenID Connect` and Client ID `myclient`, press "Next". Confirm "Standard flow" is enabled, press "Next". Under "Login settings", set **Valid redirect URIs** to `http://127.0.0.1:6276/oauth/callback` (Inspector's default CLI callback), then press "Save". The tutorial says to register the redirect URI and use `--client-id` for a pre-registered client. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- **Not verified:** the Keycloak guide says nothing about MCP, public clients, PKCE or loopback redirects. Whether to turn "Client authentication" off (a public client, matching `none` in section 3.17) is the content team's guess. If Keycloak gives your client a secret, pass it with `--client-secret`.

**Then:**

1. Create the client scope `mcp:tools` and its `Audience` mapper (section 3.19). How to attach the scope to `myclient` is not covered by the pages opened.
2. Set `ISSUER` and `METADATA_URL` in Part 6 to your realm's values. `ISSUER` must be the exact `issuer` string from the AS metadata. The Keycloak guide shows no issuer URL. It gives only the realm path `/realms/myrealm`, so `http://localhost:8080/realms/myrealm` is an inference, not a documented value. Fetch the metadata and copy the `issuer` it reports. The tutorial's rule for an issuer with a path: the RFC 8414 URL puts the well-known part first, as in `https://auth.example.com/.well-known/oauth-authorization-server/tenant1`. For this realm that would be `http://localhost:8080/.well-known/oauth-authorization-server/realms/myrealm`. **Not verified:** that Keycloak serves that exact URL. For a path issuer the spec lists three tries (section 3.9), the other two being OIDC forms, for example `.../realms/myrealm/.well-known/openid-configuration`. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md), [discovery](https://modelcontextprotocol.io/specification/latest/basic/authorization/authorization-server-discovery.md))
3. Run the Part 7 server on `http://localhost:3000/mcp`.
4. Run the full flow with Inspector, using the pre-registered client. `--protocol-era modern` means revision 2026-07-28. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

```bash
npx @modelcontextprotocol/inspector --cli http://localhost:3000/mcp --transport http \
  --protocol-era modern \
  --client-id myclient \
  --method tools/call --tool-name add --tool-arg a=2 b=3
```

Not run by the content team — you will run and verify it in the lab.

- `--client-id` (and `--client-secret` if your client has one) is the main route for a local learner. It needs no public host. The redirect URI you registered must match Inspector's callback exactly; the default is `http://127.0.0.1:6276/oauth/callback`. `--relogin` discards stored tokens. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md), [inspector auth](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/authorization.md))
- **Optional, CIMD route.** `--client-metadata-url <your https URL>` needs a client document that you host (Part 4) and that the AS "must be able to fetch". A learner on a laptop has no public HTTPS host, so this route is not for the local lab. The tutorial's sample URL `https://app.example.com/...` is a placeholder. It also needs Keycloak's CIMD feature and policy (section 3.19). ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- **Plain HTTP warning, not verified.** Dev-mode Keycloak serves plain HTTP, but the spec says all authorization server endpoints MUST be HTTPS. A client that follows the spec may refuse an `http://localhost` issuer. No page opened says whether Inspector or the Python SDK accept one. If the flow fails at discovery, this is a likely cause. ([security](https://modelcontextprotocol.io/specification/latest/basic/authorization/security-considerations.md))
- **Common issue:** Inspector prints `auth_required` after a successful login when the server refused the new token. The message is the same for `401` and `403`. Re-test with `curl -i -X POST http://localhost:3000/mcp -H "Content-Type: application/json" -H "Authorization: Bearer <token>"` to see the real status. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

---

## 6. Real-world use

A production remote server keeps the same skeleton: an HTTP endpoint, a verifier, and a `401` for bad callers. The differences are below.

**A real authorization server and real token checks**

- Tokens are issued by an authorization server, not typed into an environment variable. The verifier checks each token properly, either by checking a signature against the AS's published keys (Part 6) or by asking the AS's introspection endpoint (section 3.15). ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- If the verifier cannot reach the JWKS or introspection endpoint, the server returns a `5xx`, never "allow" and never `401`. Cache the keys: `PyJWKClient` caches. (The caching remark is the content team's advice.) ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- Access tokens are short-lived. Authorization servers SHOULD issue short-lived tokens, because a stolen token can be used by an attacker. ([security](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations.md))
- The audience check is on, and the server never forwards the client's token to another API. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization), [security](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations.md))
- Tokens are never cached carelessly or written to logs on the server. The spec names both as ways tokens get stolen. ([security](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations.md))

**Registration and discovery in production (added 2026-11)**

- Your server publishes Protected Resource Metadata with `authorization_servers`, and sends `resource_metadata` in its `401`. The SDK serves the metadata at `/.well-known/oauth-protected-resource/mcp`. ([discovery](https://modelcontextprotocol.io/specification/latest/basic/authorization/authorization-server-discovery.md), [py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
- Choose an AS that supports CIMD. New clients then need no registration step with it. If you meet DCR, treat it as legacy. (Author's advice.)
- Registration is the client's and the AS's work. Your resource server only verifies tokens. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
- An AS that fetches CIMD documents SHOULD consider SSRF risk. SSRF, server-side request forgery, is an attack where a stranger supplies a URL so that your server fetches it, possibly reaching internal addresses it should not (content team's definition). CIMD cannot stop impersonation through `localhost` redirects, so the AS SHOULD show extra warnings for localhost-only redirect URIs and MUST clearly display the redirect URI hostname. It MAY apply domain trust policies. ([security](https://modelcontextprotocol.io/specification/latest/basic/authorization/security-considerations.md))

**HTTPS**

All authorization server endpoints MUST be HTTPS. Redirect URIs MUST be localhost or HTTPS. ([security](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations.md)) Any use of your MCP server beyond your own laptop also needs HTTPS in front, because a bearer token on plain HTTP can be read in transit. (Content team's advice.)

**Host and Origin protection**

With no `transport_security=` setting, the SDK accepts only these `Host` values: `127.0.0.1:<port>`, `localhost:<port>` and `[::1]:<port>`. ([py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

To serve under a real name, do not just change `host=`. A non-localhost `host=` does not add that name to an allow-list. It leaves every `Host` and `Origin` accepted. Instead, state the allowed names with `TransportSecuritySettings(allowed_hosts=..., allowed_origins=...)` and pass it to `mcp.streamable_http_app(transport_security=...)`. ([py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

**More than one worker, and proxies**

`mcp.run("streamable-http")` starts exactly one server process. (ASGI, used in the next bullet and below, is the Python interface between an async web server such as uvicorn and a web app; content team's definition.) For several workers, create `app = mcp.streamable_http_app(...)` and run `uvicorn server:app --workers 4`. Behind a proxy, add `--proxy-headers --forwarded-allow-ips='<proxy address>'`. ([py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

**Connecting from Claude Code**

With a fixed token, add the server with a header. ([cc-mcp](https://code.claude.com/docs/en/mcp))

```text
claude mcp add --transport http notes http://127.0.0.1:8000/mcp --header "Authorization: Bearer <your token>"
```

Command form from the docs, with this lesson's name and URL filled in. Source: [cc-mcp](https://code.claude.com/docs/en/mcp)

Not run by the content team — you will run and verify it in the lab.

Three things to know: ([cc-mcp](https://code.claude.com/docs/en/mcp))

- `add` does not check the credentials. Run `/mcp` inside Claude Code to see the server's status. A bad token shows a failure such as `401`.
- If the `Authorization` header is rejected, Claude Code does not fall back to OAuth.
- For a team, use a project-scope entry in `.mcp.json` (5.2) with `"type": "http"`, `"url"`, and `"headers": {"Authorization": "Bearer ${NOTES_DEMO_TOKEN}"}`. The `${VAR}` form is filled in from the environment, so the token stays out of the shared file.

For a server with a real OAuth flow, add it without `--header`. Then run `/mcp` in Claude Code, or `claude mcp login <name>`. The `--no-browser` option prints the sign-in URL instead of opening a browser. `claude mcp logout <name>` signs out. ([cc-mcp](https://code.claude.com/docs/en/mcp))

**Real-world: TLS, proxy, Host and CORS (added 2026-11, deepening)**

- *Host and Origin.* Behind a real hostname every request fails until you pass `transport_security=`. A bad `Host` gives `421 Misdirected Request` ("Invalid Host header"). A bad `Origin` gives `403 Forbidden` ("Invalid Origin header"). The `421` is a plain-text HTTP response, not a JSON-RPC error, and the rejected host appears only in the server log. ([py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))
  ```python
  from mcp.server.transport_security import TransportSecuritySettings

  security = TransportSecuritySettings(
      allowed_hosts=["mcp.example.com", "mcp.example.com:*"],
      allowed_origins=["https://app.example.com"],
  )
  app = mcp.streamable_http_app(transport_security=security)
  ```
  Not run by the content team — you will run and verify it in the lab. (Learning prototype.)

  Entries are exact strings, and `:*` matches any port. Behind a proxy that controls `Host`, you can use `TransportSecuritySettings(enable_dns_rebinding_protection=False)`. A non-localhost `host=` "only stops the localhost default from arming the protection". It does not allow-list the host. The tutorial passes the same object to `mcp.run(..., host=..., transport_security=...)`; the deploy page passes it to `streamable_http_app`. Use whichever route matches how you start the server. The snippet is a fragment: `mcp` is your server object from earlier parts. The tutorial says "Import the class from `mcp.server.transport_security`". ([py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/), [auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- *TLS-terminating proxy.* Clients must reach the server over HTTPS, so put the plain-HTTP app behind a reverse proxy or load balancer "that terminates TLS and keeps the original `Host` header". Run `uvicorn server:app --proxy-headers --forwarded-allow-ips='<proxy address>'` (env form `FORWARDED_ALLOW_IPS`; `*` trusts every hop). Without it, redirects such as `/mcp` to `/mcp/` point at `http://`, and the Python client refuses: "MCPError: Redirect to http://mcp.example.com/mcp/ not followed: it would downgrade this HTTPS endpoint to plain HTTP." ([py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/), [auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- *Use the exact `https` URL* clients connect to as the PRM `resource` and as the expected audience. The SDK serves `/.well-known/oauth-protected-resource/mcp`, and `streamable_http_path` sets the route. The SDK checks neither header if you change `host` and leave out `TransportSecuritySettings`. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- *Scaling and health checks.* `mcp.run("streamable-http")` starts one uvicorn process, with no `workers=`. Use `streamable_http_app()` with `uvicorn server:app --workers 4`. 2026-07-28 clients have no session, so any worker works. For 2025-11-25 and earlier, sessions live in one worker's memory and need sticky sessions, or you get `404` "Session not found". TLS, timeouts, graceful shutdown and connection limits belong to your ASGI server. **`@mcp.custom_route("/health", methods=["GET"])` is never authenticated**, so put nothing secret in it. ([py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))
- *Mounting in another app.* The built-in lifespan of the returned app does not run when mounted. The host app must enter `mcp.session_manager.run()` in its lifespan, or the first request fails with `RuntimeError: Task group is not initialized. Make sure to use run().` `Mount("/", ...)` with the default path keeps the endpoint at `/mcp`. Routes of your own must come first. ([py-asgi](https://py.sdk.modelcontextprotocol.io/run/asgi/))
- *CORS* matters only if a browser client connects. CLI clients, Inspector CLI and Claude Code do not use it. (Content team's advice: cover it as a reading item.) CORS is the browser's rule for letting a web page call another origin (plain-English definition by the content team). Add Starlette `CORSMiddleware` with `middleware=[Middleware(CORSMiddleware, ...)]`. `allow_origins` is your decision, and you must mirror it in `allowed_origins=` of the transport security settings: "an origin the transport doesn't trust gets a `403`" even after a clean preflight. `allow_methods` is `"GET", "POST", "DELETE"`. `allow_headers` is "the half everyone forgets": `Content-Type` and `Mcp-*` headers trigger a preflight (`["*"]` also works). `expose_headers=["Mcp-Session-Id"]` is the read half for legacy sessions. The 2026-07-28 tutorial adds: "Accepting an origin doesn't enable CORS. Clients that run in a browser also need CORS middleware that answers preflight requests before authentication and exposes the `WWW-Authenticate` header." The SDK page does not mention exposing `WWW-Authenticate`; that is from the tutorial only. ([py-asgi](https://py.sdk.modelcontextprotocol.io/run/asgi/), [auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

**CORS fragment (added 2026-12, deepening)** (learning prototype). Built from the names in the bullet above. ([py-asgi](https://py.sdk.modelcontextprotocol.io/run/asgi/), [auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

```python
from starlette.middleware import Middleware
from starlette.middleware.cors import CORSMiddleware

ORIGINS = ["https://app.example.com"]   # also pass this to allowed_origins=

middleware = [
    Middleware(
        CORSMiddleware,
        allow_origins=ORIGINS,
        allow_methods=["GET", "POST", "DELETE"],
        allow_headers=["Content-Type", "Authorization", "Accept",
                       "MCP-Protocol-Version", "Mcp-Method", "Mcp-Name"],
        expose_headers=["WWW-Authenticate"],
    )
]
```

Not run by the content team — you will run and verify it in the lab.

- `allow_origins` must match `allowed_origins=` in your `TransportSecuritySettings`, or the transport answers `403` even after a clean preflight.
- `allow_headers` lists what the browser may send. `Authorization` is added because the bearer token travels in it. `["*"]` also works, per the SDK page.
- `expose_headers=["WWW-Authenticate"]` lets browser code read the `401` challenge. This comes from the tutorial only. The SDK page's own example exposes `Mcp-Session-Id` (legacy sessions) and does not show `WWW-Authenticate`.
- **Not verified:** exactly where to pass `middleware` (the SDK page says "add to an existing app"), and how to make the preflight answer come before authentication. Check both on your installed `mcp`.

**Real-world: rate limiting and per-user limits (added 2026-11, deepening)**

Add the two layers from section 3.20: a limit at the proxy or gateway, and a counter keyed on the verified `client_id` or `subject`. Return `429` with `Retry-After`. Restrict open DCR on your AS with trusted hosts and rate limits. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

**Real-world: the downstream API and machine clients (added 2026-11, deepening)**

- A tool that calls another API uses its own token for that API (section 3.16). With RFC 8693 support at the downstream AS, exchange the validated inbound token and set `audience` or `resource`. That is the content team's reading, not an MCP recipe.
- A nightly job or CI client uses the client credentials extension (Part 9). A company that wants its IdP to decide access uses enterprise-managed authorization (section 3.18). Both are opt-in and need client support.
- Log elevation events and per-user calls with correlation IDs, but never the tokens. ([best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md))

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A static token is not production authentication.** It does not expire, it is shared by every caller, and it identifies no one. (Content team's advice.)
- **A bearer token is only as safe as the channel.** Without HTTPS it can be read in transit. (Content team's advice.)
- **Authentication is not the whole of security.** A valid caller can still send bad input. Input validation (5.3) and the risks in 5.7 still apply.
- **The ground is moving.** The transport changed in revision 2026-07-28, the SDK changed names in v2, and one `AuthSettings` default will change in 3.0. Clients and servers you meet may still speak an older revision. ([transport spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md), [py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))
- **The SDK's `run()` gives you one process.** Scaling needs the `uvicorn` route. ([py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

**Limits added 2026-11**

- **Deprecated is not removed.** DCR stays in the spec until at least the first revision released on or after 2027-07-28. Old servers and clients will use it for a while. ([deprecated](https://modelcontextprotocol.io/specification/2026-07-28/deprecated.md))
- **The standards are drafts.** The spec cites OAuth 2.1 `draft-ietf-oauth-v2-1-13`. The CIMD draft is cited as `-00` on the "latest" pages and `-03` on the "draft" authorization page. The CIMD draft itself was not opened when this lesson was written, so which is current is unverified. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))
- **CIMD has a known gap.** It cannot stop `localhost` redirect impersonation. ([security](https://modelcontextprotocol.io/specification/latest/basic/authorization/security-considerations.md))
- **Unknown SDK client support.** The docs do not say whether the Python SDK v2 client supports CIMD or DCR. The SDK server page does not mention them.
- **A free local authorization server exists, but it is Experimental for MCP.** Keycloak runs free in Docker. Its own page labels CIMD, resource indicators and conformance to the newer MCP revisions as Experimental, and the combination of `start-dev` with the feature flags is not shown on any page opened. Expect fiddly setup (section 3.19, Part 10). ([Keycloak MCP page](https://www.keycloak.org/securing-apps/mcp-authz-server))

**Limits added 2026-11 (deepening)**

- **The SDK does not put `scope` in its challenges.** After a `401` clients fall back to `scopes_supported`. After a `403` some clients ask only for scopes they already hold, so step-up may fail. There is no documented way to send a `403` `insufficient_scope` from inside a Python tool. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- **Introspection and JWKS add a dependency.** If the AS is down you return `5xx` and users are locked out, but you do not fail open. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- **Per-tool checks inside a tool are tool errors**, not HTTP challenges (Part 8).
- **Rate limiting is not in MCP or the SDK.** The spec says "MUST", but gives no mechanism or status code. You build it. ([tools spec](https://modelcontextprotocol.io/specification/latest/server/tools))
- **Downstream token exchange is not documented by MCP.** RFC 8693 is a standard, but its use for the server-to-downstream hop is the content team's reading.
- **`private_key_jwt` detail is not verified.** The CIMD draft section 6.2 was not opened. The client credentials extension is the practical example.
- **The authorization extensions are opt-in.** They are never active by default and need client support. ([extensions overview](https://modelcontextprotocol.io/extensions/auth/overview.md))
- **ID-JAG is a draft.** Vendors track different revisions. ([enterprise-managed](https://modelcontextprotocol.io/extensions/auth/enterprise-managed-authorization.md))
- **Not verified in this round:** the `simple-auth` introspection verifier file; RFC 10070; the ext-auth specs; any documented rate-limit status for MCP over HTTP (none found); `start-dev` with feature flags.
- **`iss` checking** is SHOULD for the AS today. The auth spec page says a future revision is expected to make it MUST; until then, client rejection on a missing `iss` is keyed on `authorization_response_iss_parameter_supported`. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization)) The changelog only summarises SEP-2468 (AS SHOULD include `iss`; client MUST validate a present one). ([changelog](https://modelcontextprotocol.io/specification/latest/changelog.md))

**Alternatives**

| Alternative | When it fits | Trade-off | Maturity |
|---|---|---|---|
| stdio, with credentials from the environment ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization)) | One user, one machine | No network exposure and no HTTP auth to build, but nobody else can use the server | Established |
| Static bearer token (this lesson) | Local learning and demos | Very little code, but none of the protections a real authorization server gives | Learning prototype only |
| Full OAuth 2.1 flow with an authorization server ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization)) | Many users, real data | Per-user identity, scopes, short-lived tokens; much more to set up and operate | Emerging in MCP (the cited OAuth 2.1 text is a draft; Dynamic Client Registration is deprecated) |
| The `sse` transport ([py-run](https://py.sdk.modelcontextprotocol.io/run/)) | Only to talk to an old server | Superseded; do not choose it for new work | Deprecated |
| JWT verification with JWKS (Part 6) ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md)) | AS issues signed JWTs | No call to the AS per request, but a dependency on the key endpoint and the claim names | Established |
| Token introspection (RFC 7662) ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md)) | Opaque tokens | One call per token (cache carefully, encrypted, expiring no later than the token); outage if endpoint is down | Established |
| Client credentials extension ([client credentials](https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials.md)) | Daemons, CI/CD, no browser | Prefer signed JWT assertions over long-lived secrets; client support varies | Emerging |
| Enterprise-managed authorization ([enterprise-managed](https://modelcontextprotocol.io/extensions/auth/enterprise-managed-authorization.md)) | Company IdP decides access | Rests on the ID-JAG IETF draft; no browser redirect | Emerging |
| Keycloak as local AS ([Keycloak MCP page](https://www.keycloak.org/securing-apps/mcp-authz-server)) | Lab or self-hosted AS | Free, but MCP features are Experimental and setup is fiddly | Experimental |

**When not to run a remote server**

- When only you use the server, on your own machine. stdio is simpler and has no network door to guard. This follows from the spec's separate treatment of stdio. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))
- When you cannot put HTTPS and real token checks in front of it, and the tools touch real data. (Content team's advice.)

**When not to use `host="0.0.0.0"`**

Do not set it just to "make the server remote". The spec says a locally running server SHOULD bind to `127.0.0.1`, not `0.0.0.0`. And in the SDK, a non-localhost host turns off the `Host` and `Origin` checks unless you also set `transport_security`. ([transport spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md), [py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

---

## 8. Common mistakes

**1. Passing only one of `token_verifier=` and `auth=`**

- *How to spot it:* a `ValueError` the moment the server object is created.
- *How to fix it:* pass both together. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))

**2. Testing authentication over stdio or the in-memory client**

- *How to spot it:* the "unauthenticated" test passes with no token at all, and `whoami` returns `"anonymous"`.
- *How to fix it:* stdio and `Client(mcp)` skip authorization entirely. Test refusal over real HTTP, as in Part 2. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))

**3. Hardcoding the token**

- *How to spot it:* the token string appears in `server.py`, in the client, or in a committed `.mcp.json`.
- *How to fix it:* read it from an environment variable (1.6). In `.mcp.json`, use `"Bearer ${NOTES_DEMO_TOKEN}"`. ([cc-mcp](https://code.claude.com/docs/en/mcp))

**4. Printing or logging the token**

- *How to spot it:* a `print` or log line that includes the `Authorization` header, the request headers, or the `AccessToken` object.
- *How to fix it:* log the status code and the `client_id` at most. Tokens that are logged on the server can be used by attackers. ([security](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations.md))

**5. Putting the token in the URL**

- *How to spot it:* a URL such as `.../mcp?token=...`.
- *How to fix it:* access tokens MUST NOT be in the query string. Use the `Authorization` header. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

**6. Passing `headers=` to `streamable_http_client`**

- *How to spot it:* an error about an unexpected argument, or code copied from an older tutorial.
- *How to fix it:* put the headers on the `httpx2.AsyncClient` and pass that as `http_client=`. ([py-client](https://py.sdk.modelcontextprotocol.io/client/transports/))

**7. No timeout on the client**

- *How to spot it:* a slow tool call fails after about 5 seconds.
- *How to fix it:* set `timeout=httpx2.Timeout(30.0, read=300.0)` or values that suit your tools. The `httpx2` default is 5 seconds. ([py-client](https://py.sdk.modelcontextprotocol.io/client/transports/))

**8. Leaving out `validate_token_resource`**

- *How to spot it:* an `MCPDeprecationWarning` at startup. Tokens stamped for a different `resource` are accepted.
- *How to fix it:* set `validate_token_resource=True`. ([py-auth](https://py.sdk.modelcontextprotocol.io/run/authorization/))

**9. Confusing `401` and `403`**

- *How to spot it:* your test expects `403` for a missing token, or your client asks the user to sign in again after a `403`.
- *How to fix it:* `401` means no valid token. `403` means a valid token without enough permission, or an invalid `Origin`. ([auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization), [transport spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

**10. A raw request without the MCP headers**

- *How to spot it:* a `400` with JSON-RPC code `-32020` (`HeaderMismatch`), even with a good token. It appears when a header disagrees with the body or a required header (`MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name`) is missing.
- *How to fix it:* send `Accept` (both types), `MCP-Protocol-Version` and `Mcp-Method`, and make `Mcp-Method` equal the body's `method`. Add `Mcp-Name` for `tools/call`. ([transport spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md))

**11. Setting `host="0.0.0.0"` to go remote**

- *How to spot it:* `host="0.0.0.0"` (or any non-localhost host) with no `transport_security` setting.
- *How to fix it:* keep `127.0.0.1` for local work. For a real name, set `TransportSecuritySettings(allowed_hosts=..., allowed_origins=...)`. A `421` means a bad `Host`; a `403` can mean a bad `Origin`. ([py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

**12. Trusting `claude mcp add` as proof the token works**

- *How to spot it:* the add command succeeds but no tools appear.
- *How to fix it:* `add` does not validate credentials. Run `/mcp` and read the status. ([cc-mcp](https://code.claude.com/docs/en/mcp))

**13. An unset or badly named variable in `.mcp.json`**

- *How to spot it:* a warning when the configuration loads, then a `401`. An unset variable with no default is sent as the literal text `${VAR}`. Some names are read as empty inside `url` and `headers`, including `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `AWS_BEARER_TOKEN_BEDROCK`, `HTTPS_PROXY` and `NPM_TOKEN`.
- *How to fix it:* set the variable before starting Claude Code, and give it its own name, such as `NOTES_DEMO_TOKEN`. ([cc-mcp](https://code.claude.com/docs/en/mcp))

**14. Forwarding the client's token to another API**

- *How to spot it:* a tool reads the incoming token and puts it on an outgoing request.
- *How to fix it:* use a separate token for the upstream API. Token passthrough is forbidden. ([security](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations.md))

**15. Building new features on DCR (added 2026-11)**

- *How to spot it:* new client code that posts to a `registration_endpoint` without first checking for CIMD.
- *How to fix it:* check the AS metadata for `client_id_metadata_document_supported` and use CIMD. Use DCR only when the AS lacks it. ([client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md))

**16. A CIMD `client_id` that does not match its URL (added 2026-11)**

- *How to spot it:* the AS rejects the client, or the URL has no path or uses `http`.
- *How to fix it:* use an `https` URL with a path, and make the document's `client_id` identical to the URL it is served from. Include `client_id`, `client_name` and `redirect_uris`. ([client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md))

**17. Reusing registration across authorization servers (added 2026-11)**

- *How to spot it:* a stored client ID or secret from DCR or pre-registration is sent to a different AS.
- *How to fix it:* key stored credentials by `issuer` and register again when the AS changes. CIMD IDs are portable. ([client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md))

**18. Omitting `application_type` in DCR, or skipping the `iss` check (added 2026-11)**

- *How to spot it:* a DCR request with no `application_type` (OIDC treats it as `web`, wrong for a CLI), or code that redeems the code without comparing `iss` to the recorded issuer.
- *How to fix it:* specify an appropriate `application_type` explicitly (MUST); `native` SHOULD be used for desktop, CLI or localhost apps and `web` SHOULD be used for remote browser apps. Validate a present `iss` before the token request. ([changelog](https://modelcontextprotocol.io/specification/latest/changelog.md), [client registration](https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md))

**19. Inspector callback problems (added 2026-11)**

- *How to spot it:* `EADDRINUSE`, or the AS rejects the redirect.
- *How to fix it:* free the port or pass a loopback `--callback-url`. The redirect URI must match the registration exactly. ([inspector auth](https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/authorization.md))

**20. Skipping the `audience` argument in `jwt.decode` (added 2026-11, deepening)**

- *How to spot it:* a token issued for another service is accepted. The verifier calls `jwt.decode` with no `audience=`.
- *How to fix it:* keep `audience=MCP_SERVER_URL`. `validate_token_resource` does not look at the token. It only checks `AccessToken.resource`, which your own code sets. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

**21. Returning `None` when the JWKS endpoint is down (added 2026-11, deepening)**

- *How to spot it:* every user is asked to sign in again during an AS outage.
- *How to fix it:* re-raise `jwt.PyJWKClientConnectionError` so the server answers `5xx`. For introspection, treat an unreachable endpoint or any error status, even `401`, as an outage. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

**22. Building `AuthSettings` with `AnyHttpUrl(ISSUER)` (added 2026-11, deepening)**

- *How to spot it:* every token gets `401` though the AS looks right. A trailing slash was added to the issuer.
- *How to fix it:* use `AuthSettings.model_validate({...})`. Check that `iss` equals `ISSUER` exactly, `aud` equals the expected audience, and the clocks agree. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

**23. Accepting ID tokens, or a shared audience (added 2026-11, deepening)**

- *How to spot it:* a login token for a web app opens your tools, or the audience is a value like `api`.
- *How to fix it:* accept only access tokens (check `typ` if the AS follows RFC 9068) and require the exact MCP server URL as audience. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

**24. Every token gets `403` (added 2026-11, deepening)**

- *How to spot it:* valid logins, but every call is refused with `403`.
- *How to fix it:* the `scope` claim probably lacks `mcp:tools`. Some authorization servers use `scp` or an array, so your `scopes` list is empty. Adjust the claim parsing in the verifier. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

**25. Expecting step-up from a per-tool check (added 2026-11, deepening)**

- *How to spot it:* a tool refuses for a missing scope, but the client never asks the user for more access.
- *How to fix it:* a tool error is not a `403` challenge, and after a `403` some clients request only the scopes they already hold. List all needed scopes in one challenge, and use `required_scopes` or custom middleware for real step-up. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md), [auth spec](https://modelcontextprotocol.io/specification/latest/basic/authorization))

**26. Publishing every scope, or using wildcards (added 2026-11, deepening)**

- *How to spot it:* `scopes_supported` lists everything, or scopes such as `*`, `all`, `full-access` exist.
- *How to fix it:* start small, raise with targeted challenges, and do your own server-side authorization. A claimed scope is not proof. ([best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md))

**27. Behind a proxy: every request gets `421`, or a redirect to `http://` fails (added 2026-11, deepening)**

- *How to spot it:* plain-text `421` ("Invalid Host header"), `403` ("Invalid Origin header"), or `MCPError: Redirect to http://... not followed`.
- *How to fix it:* pass `TransportSecuritySettings(allowed_hosts=..., allowed_origins=...)` and start uvicorn with `--proxy-headers --forwarded-allow-ips='<proxy address>'`. The rejected host shows only in the server log. ([py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/))

**28. A mounted app fails with `Task group is not initialized` (added 2026-11, deepening)**

- *How to spot it:* the first request fails with `RuntimeError: Task group is not initialized. Make sure to use run().`
- *How to fix it:* enter `mcp.session_manager.run()` in the host app's lifespan. ([py-asgi](https://py.sdk.modelcontextprotocol.io/run/asgi/))

**29. Browser client works for POST but cannot read the `401` (added 2026-11, deepening)**

- *How to spot it:* a browser client gets a `403` after a clean preflight, or cannot see `WWW-Authenticate`.
- *How to fix it:* mirror `allow_origins` in `allowed_origins=`, set `allow_headers`, and make CORS middleware answer preflight before authentication and expose `WWW-Authenticate`. ([py-asgi](https://py.sdk.modelcontextprotocol.io/run/asgi/), [auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

**30. Putting secrets behind `/health` or logging tokens in the limiter (added 2026-11, deepening)**

- *How to spot it:* a `custom_route` returns data, or log lines carry `Authorization` headers.
- *How to fix it:* custom routes are never authenticated, so keep them empty of secrets. Log `client_id` and correlation IDs only. ([py-deploy](https://py.sdk.modelcontextprotocol.io/run/deploy/), [auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

**31. Inspector shows `auth_required` after a good login (added 2026-11, deepening)**

- *How to spot it:* login succeeded but Inspector still prints `auth_required`.
- *How to fix it:* the server refused the new token, and the message is the same for `401` and `403`. Re-test with `curl -i` and the token to read the real status. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A request with no token arrives at your server. Describe everything that happens until the client reads the reply: the status code, the header that comes back and what it is for, and whether any tool ran. Then say what changes when the token is present but wrong.
2. Name the three OAuth roles and say which one your MCP server plays. Why must your server check that a token was issued for *it*, and why must it never forward that token to another API?
3. Your teammate changes `mcp.run(transport="streamable-http")` to add `host="0.0.0.0"` "so others can reach it", keeps the static token, and serves over plain HTTP. List what is now wrong, and say what a production setup would use instead for each point.

4. (added 2026-11) A client knows only your MCP URL. Walk through how it finds the authorization server and gets a token. Name where discovery documents come from, what `resource` is for, and what the AS checks.
5. (added 2026-11) Compare CIMD, pre-registration and DCR. Which is preferred, why is DCR marked deprecated, what does "deprecated" mean here, and which of the three is portable across authorization servers?
6. (added 2026-11) How would you use Inspector to show that your server refuses an unauthenticated call, both by hand and in CI?
7. (added 2026-11, deepening) Your verifier checks a signed token. Name what `jwt.decode` checks in Part 6, which two failures give a `401` and which gives a `5xx`, and why that difference matters to users.
8. (added 2026-11, deepening) A token is valid but lacks `notes:write` for one tool. Say what the spec says the server SHOULD send, what the Python SDK lets you do inside a tool, why step-up may not happen, and what you would do about it.
9. (added 2026-11, deepening) Your tool must call another company's API for the user. Explain why you cannot forward the incoming token, what you would use instead, and which parts of your answer MCP documents and which are your own reading.
10. (added 2026-11, deepening) A nightly CI job needs to call your server with no browser. Name the extension, the credential form you would prefer and why, and the claims in the signed assertion.

---

## 10. Sources

All taken from this topic's `resources.md`. If this lesson and a docs page disagree, trust the page and check the version you have installed.

- MCP spec: Authorization — https://modelcontextprotocol.io/specification/latest/basic/authorization
- MCP spec: Streamable HTTP (revision 2026-07-28) — https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md
- MCP spec: Authorization security considerations — https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations.md
- Python SDK: Protecting a server with bearer tokens — https://py.sdk.modelcontextprotocol.io/run/authorization/
- Python SDK: Running a server — https://py.sdk.modelcontextprotocol.io/run/
- Python SDK: Running over streamable HTTP (deploy) — https://py.sdk.modelcontextprotocol.io/run/deploy/
- Python SDK: Client transports — https://py.sdk.modelcontextprotocol.io/client/transports/
- Python SDK: Installation — https://py.sdk.modelcontextprotocol.io/get-started/installation/
- Python SDK: Migration guide — https://py.sdk.modelcontextprotocol.io/migration/
- `mcp` on PyPI — https://pypi.org/project/mcp/
- MCP docs: Architecture overview — https://modelcontextprotocol.io/docs/learn/architecture
- MCP spec: Versioning (revision 2026-07-28) — https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md
- Python docs: `hmac.compare_digest` — https://docs.python.org/3/library/hmac.html (Optional, about 5 min)
- Claude Code: Connect to MCP servers — https://code.claude.com/docs/en/mcp
- (added 2026-11) MCP spec: Client Registration — https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md
- (added 2026-11) MCP spec: Authorization Server Discovery — https://modelcontextprotocol.io/specification/latest/basic/authorization/authorization-server-discovery.md
- (added 2026-11) MCP spec: Authorization security considerations (latest) — https://modelcontextprotocol.io/specification/latest/basic/authorization/security-considerations.md
- (added 2026-11) MCP spec: Changelog — https://modelcontextprotocol.io/specification/latest/changelog.md
- (added 2026-11) MCP spec: Deprecated registry — https://modelcontextprotocol.io/specification/2026-07-28/deprecated.md
- (added 2026-11) MCP docs: Inspector — https://modelcontextprotocol.io/docs/tools/inspector
- (added 2026-11) MCP docs: Inspector authorization — https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/authorization.md
- (added 2026-11, deepening) MCP docs: Understanding Authorization in MCP (tutorial) — https://modelcontextprotocol.io/docs/tutorials/security/authorization.md
- (added 2026-11, deepening) MCP docs: Security Best Practices — https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md
- (added 2026-11, deepening) MCP spec: Tools (rate limiting, `tools/list` and authorization) — https://modelcontextprotocol.io/specification/latest/server/tools
- (added 2026-11, deepening) MCP authorization extensions overview — https://modelcontextprotocol.io/extensions/auth/overview.md
- (added 2026-11, deepening) MCP extension: OAuth Client Credentials — https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials.md
- (added 2026-11, deepening) MCP extension: Enterprise-Managed Authorization — https://modelcontextprotocol.io/extensions/auth/enterprise-managed-authorization.md
- (added 2026-11, deepening) Keycloak: Integrating with MCP — https://www.keycloak.org/securing-apps/mcp-authz-server
- (added 2026-11, deepening) Keycloak: Getting started with Docker — https://www.keycloak.org/getting-started/getting-started-docker
- (added 2026-11, deepening) Python SDK: Add to an existing app (ASGI, CORS, mounting) — https://py.sdk.modelcontextprotocol.io/run/asgi/
- (added 2026-11, deepening) RFC 8693 OAuth 2.0 Token Exchange — https://www.rfc-editor.org/rfc/rfc8693.html

**Not verified when this lesson was written — check in the lab before relying on it**

- The content team ran an offline code check on 2026-11-27 (mcp 2.3.0, Python 3.12.13, pyjwt 2.15.1; details in `code-check.md`). Of 17 Python blocks, 12 ran as written (11 passed; the Part 8 read-token probe produced the generic tool-error text described there), 1 ran joined with a companion block and passed, and 4 were only syntax-checked (the live-authorization-server block, fragments and the Part 9 excerpt). Nothing was run against a real authorization server or Keycloak. The bash, curl, Inspector, Claude Code and Docker commands were not run. Run everything yourself in the lab.
- The raw request in Part 2 is the author's own. The body shape is sourced (architecture and versioning pages), but the docs read do not say whether SDK 2.3.0 enforces the 2026-07-28 header rules, or what a hand-written `tools/list` returns with a good token. The two `401` results are documented; the `200` is an expectation.
- The docs do not state the order in which the SDK applies the Host/Origin check, the token check and the scope check.
- The tutorial says a token without one of `required_scopes` gets a `403` challenge in the Python SDK (section 3.14), so that case is documented; record the exact `WWW-Authenticate` header in the lab. The docs do not state what the SDK returns when a token passes the verifier but has the wrong `resource`. ([auth tutorial](https://modelcontextprotocol.io/docs/tutorials/security/authorization.md))
- The docs do not state what exception the SDK client raises when the server answers `401`.
- `code_verifier` and `S256` are named but not defined further by the pages used. `token_endpoint_auth_method` is now explained (section 3.17). `private_key_jwt` is still only the one MCP sentence plus the client credentials extension sample: the CIMD draft section 6.2 was not opened.
- Which CIMD draft is current (`-00` vs `-03`); whether the Python SDK v2 client supports CIMD or DCR; Inspector flags beyond the authorization page, and the Inspector version. The SDK run, deploy and installation pages and the hmac page were not re-checked in the latest pass. The Claude Code page was read in full only for the parts used here. The CIMD JSON and Inspector commands are copied from the spec and docs and not run.
- The minimum Python version differs by page: 3.11+ on the installation page, >=3.10 on PyPI. Use 3.11+.
- The SDK v1 (`FastMCP`) authentication documentation was not checked.
- (Deepening 2026-11) The JWT verifier in Part 6 is the tutorial's example, not run. The `simple-auth` introspection verifier file was not opened. The tutorial's wording is the only source for the introspection rules.
- (Deepening 2026-11) Keycloak: `start-dev` combined with `--features=...` is untested; the Keycloak setup steps are from its page, not run; no minimum Keycloak version is named.
- (Deepening 2026-11) No documented way to send a `403` `insufficient_scope` from a Python SDK tool; Part 8 is the content team's sketch. No MCP-documented use of RFC 8693 for the downstream hop. No documented rate-limit mechanism or status for MCP over HTTP. RFC 10070 and the ext-auth specs were not opened. The `TransportSecuritySettings` import path is recorded from the tutorial: `from mcp.server.transport_security import TransportSecuritySettings`.
- The surrounding shape of `.mcp.json` is not in the sources used. Use the file shape from topic 5.2.
