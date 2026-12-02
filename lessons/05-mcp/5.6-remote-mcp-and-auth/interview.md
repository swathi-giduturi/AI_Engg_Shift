# 5.6 Interview questions — remote servers and authentication

Eleven questions (questions 6 and 7 added 2026-11, questions 8 to 11 added 2026-11 as part of the deepening, at senior level) an interviewer may ask for an agent engineering role. They map to JD lines R2 (build MCP servers that connect agents to internal systems), R5 (guardrails and least-privilege access) and P1 (experience building or deploying MCP servers).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise as the example: "in my freeze-board server I ..." is stronger than a general statement.

---

## Question 1 — A request with no token reaches your remote MCP server. Walk me through what happens

*The interviewer may hand you a pen and ask you to draw it.*

**A strong answer contains**

- The transport: Streamable HTTP. One endpoint that accepts `POST`, and each JSON-RPC message is its own HTTP request. So this is an ordinary HTTP request with ordinary status codes.
- The server looks for `Authorization: Bearer <token>`. With no header the answer is `401`.
- With a token present, the server hands it to your verifier. In the Python SDK that is a `TokenVerifier` with one async method, `verify_token`. It returns an `AccessToken` or `None`. `None` also gives `401`.
- What the `401` carries: a `WWW-Authenticate: Bearer ...` header with a `resource_metadata` URL. That URL leads to the Protected Resource Metadata document, which tells a client which authorization server to use.
- No tool runs.
- The token is checked on every request. There is no session and no "log in once".
- How you proved it: three hand-written HTTP calls (no token, wrong token, good token), with the status and header printed.

**A common weak answer**

"The server rejects it because the user isn't logged in." This has no status code and no header, and it does not say who checks the token. It also suggests a login session, which this transport does not have.

---

## Question 2 — Your MCP server receives a perfectly valid token that your company's authorization server issued for a different service. What should happen, and why?

**A strong answer contains**

- It must be refused. A server MUST validate that an access token was issued specifically for it, and MUST NOT accept any other token. This is the audience check.
- How the check is possible: the client sends a `resource` parameter (the MCP server's own URL) when it asks for a token, so the token is tied to one server.
- In the Python SDK: the verifier puts the token's `resource` on the `AccessToken`, and `validate_token_resource=True` in `AuthSettings` rejects a token whose `resource` differs from `resource_server_url`.
- The trap: if `validate_token_resource` is left out, the SDK only warns (`MCPDeprecationWarning`) and behaves as `False`.
- The related rule, no token passthrough: if your server calls another API for the user, it uses a separate token. It must not forward the token it received from the MCP client.
- Why it matters: without both rules, a token leaked from or accepted by one low-value service becomes a key to every other service.
- An example from your own work: the other-audience token in your exercise, and the status code you saw.

**A common weak answer**

"If the signature is valid, the token is good, so I'd accept it." This treats "issued by someone we trust" as "issued for us". A second weak answer is "I'd just pass the user's token on to the downstream API so it knows who they are", which is token passthrough.

---

## Question 3 — A teammate wants to share a local stdio MCP server with the team, so they switch to HTTP and set `host="0.0.0.0"`. Review that change

**A strong answer contains**

- Start with the question "does it need to be remote?". If one person uses it on one machine, stdio is simpler and has no network door to guard. stdio servers take credentials from the environment and do not use HTTP authorization.
- If it must be remote, the transport change itself is small: `transport="streamable-http"`, with host, port and path set on `run()`.
- `host="0.0.0.0"` is the problem. A non-localhost host does not add a name to an allow-list. It leaves every `Host` and `Origin` accepted. The fix is `TransportSecuritySettings(allowed_hosts=..., allowed_origins=...)` passed to `mcp.streamable_http_app(transport_security=...)`.
- Why those checks exist: the spec says servers MUST validate `Origin` to prevent DNS rebinding. A bad `Origin` gets `403`, and in the SDK a bad `Host` gets `421`.
- No authentication was mentioned. On a network, anyone who can reach the port can run the tools. The server needs a token check, with `token_verifier=` and `auth=` passed together.
- HTTPS in front, because a bearer token on plain HTTP can be read in transit.
- One process only from `mcp.run(...)`. More workers need an `app` run with `uvicorn`, and a proxy needs the proxy-header options.

**A common weak answer**

"That's right, 0.0.0.0 makes it listen on all interfaces, so the team can reach it." This is true about the network and misses everything else: the `Host` and `Origin` checks that were just switched off, the missing authentication, and plain HTTP.

---

## Question 4 — How did you test that your server refuses unauthenticated calls? What would make such a test worthless?

**A strong answer contains**

- Over real HTTP, against the running server: a request with no `Authorization` header, and one with a wrong token. Both must return `401` with a `WWW-Authenticate` header.
- A positive case too: a good token must get in. Without it, a server that refuses everyone would pass the test.
- What makes the test worthless: running it over stdio or with the in-memory `Client(mcp)`. Both skip authorization entirely, so the "unauthenticated" call succeeds and the test proves nothing.
- The difference between `401` and `403`, and a test for each where it applies: `401` for no valid token, `403` for a valid token without enough permission. A test that expects `403` for a missing token is wrong.
- Cases beyond the basic two, from your exercise: a token without the required scope, and a token issued for another server.
- Care in the test itself: it reads tokens from the environment, never prints them or the headers, and sets a timeout.
- Honesty about what the docs do not state, such as the exact status the SDK gives for a wrong `resource`, and that you recorded what you saw.

**A common weak answer**

"I called the tool without a token in my unit test and it threw an error." It does not say over which transport. If the test used the in-memory client, the error came from something else. It also has no status code and no positive case.

---

## Question 5 — Your demo uses one static bearer token. When is that acceptable, and what changes for production?

**A strong answer contains**

- When it is acceptable: local learning and demos on `127.0.0.1`, with a made-up token read from an environment variable.
- Why it is not production authentication: the token does not expire, every caller shares it, it identifies no one, and it cannot be revoked without a restart.
- What production uses: a separate authorization server that signs users in and issues tokens. The MCP server stays a resource server. It checks tokens and never issues them.
- Real token checks in the verifier, short-lived access tokens, the audience check on, HTTPS in front, and tokens kept out of logs and caches.
- The shape of the full flow, at recognition level: a `401` with `WWW-Authenticate`, the client fetches the Protected Resource Metadata, discovers the authorization server, registers, the user signs in, the client asks for a token with the `resource` parameter, then repeats the request. The server's own part is only the refusal and the metadata.
- The trade-off stated plainly: a static token is very little code and gives almost none of the protections. The full flow gives per-user identity and scopes, and is much more to set up and run.
- A maturity note: HTTP and bearer tokens are established. The MCP-specific parts are emerging: the transport changed in revision 2026-07-28, SDK v2 is months old, Dynamic Client Registration is deprecated, and OAuth 2.1 is still a draft. So you check names and defaults against the installed version.

**A common weak answer**

"A long random token over HTTPS is secure enough, that's how API keys work." This skips identity, expiry and revocation, and does not mention the audience check. The opposite weak answer is "I'd implement OAuth in the MCP server", which puts the authorization server's job inside the resource server.

---

## Question 6 (added 2026-11) — A new MCP client needs to use a remote server's authorization server it has never met. How does it identify itself, and what would you avoid building?

**A strong answer contains**

- The client starts with only the MCP URL. It gets a `401` with `WWW-Authenticate` and a `resource_metadata` URL (or tries the well-known URIs), reads the Protected Resource Metadata (RFC 9728), which MUST list `authorization_servers`, then reads the AS metadata. The `issuer` in that document MUST equal the issuer used to build the URL.
- Before authorizing it MUST get a client ID. Three ways: Client ID Metadata Documents (CIMD), pre-registration, Dynamic Client Registration (DCR). With no prior relationship, which the spec calls the most common case, CIMD is the one to use.
- What CIMD is: the `client_id` is an `https` URL with a path, pointing to a JSON document the client hosts. It must contain `client_id` (matching the URL exactly), `client_name` and `redirect_uris`. The AS fetches it, validates it and checks the redirect URI is listed. The AS advertises `client_id_metadata_document_supported`.
- The priority order: pre-registered, CIMD if advertised, DCR if there is a `registration_endpoint`, then ask the user.
- What to avoid: new work on DCR. It is deprecated as of 2026-07-28, kept only for authorization servers without CIMD, and not removed before the first revision released on or after 2027-07-28. If DCR is unavoidable, set `application_type` and key stored credentials by `issuer`.
- Honest limits: CIMD cannot stop `localhost` redirect impersonation, so the AS should warn users and show the redirect hostname. An AS fetching documents must consider SSRF. The standards behind it are IETF drafts.
- Then the rest of the flow, briefly: PKCE with `S256`, the `resource` parameter in both requests, validate `iss`, token request, then the token on every request.
- An example from your own work: the lab's CIMD checker or the exercise's preflight.

**A common weak answer**

"It registers itself with the authorization server using Dynamic Client Registration, like most clients do." This is the deprecated path presented as the default. A second weak answer is "the MCP server hands out client IDs", which confuses the resource server with the authorization server.

---

## Question 7 (added 2026-11) — You built a remote MCP server on an older spec revision. What changed in revision 2026-07-28, and what would you check first?

**A strong answer contains**

- Start with scope: authorization is optional, and the spec revision a client and server speak must be compatible. Older revisions (2025-03-26 to 2025-11-25) used `Mcp-Session-Id`.
- Transport changes: no sessions and no `Mcp-Session-Id`, no `initialize` handshake (each request carries `_meta` keys for protocol version and client capabilities), new `Mcp-Method` and `Mcp-Name` headers, a `server/discover` RPC, `subscriptions/listen` instead of the GET stream, no `Last-Event-ID` resumability, and renumbered errors such as `HeaderMismatch` (`-32020`). A server supporting only this revision answers GET and DELETE with `405`.
- Auth changes: DCR deprecated in favour of CIMD (PR #2858); DCR clients MUST set `application_type` (SEP-837); credentials bound to the issuing AS (SEP-2352); the AS SHOULD return `iss` and clients MUST validate a present one (SEP-2468), with the spec expecting SHOULD to become MUST.
- What stays the same: bearer token on every request, `401` and `403` meanings, Protected Resource Metadata, the audience check with `resource`, no token passthrough.
- Also deprecated in this revision: Roots, Sampling, Logging and the HTTP+SSE transport.
- What to check first: which revision your clients speak, the SDK version and its docs, that your `401` carries `resource_metadata`, that the audience check is on, and whether your AS supports CIMD. Test with Inspector and a raw HTTP probe.
- Maturity: HTTP and bearer tokens are established. The MCP-specific parts are emerging. "Deprecated" is not "removed", so old clients may still arrive.

**A common weak answer**

"Nothing really changed, it's still OAuth." This misses that sessions and the handshake were removed, that DCR is deprecated and that `iss` validation was added. The opposite weak answer is "DCR is gone, so remove it today". It is deprecated, not removed, and older clients may still use it.

---

## Question 8 (added 2026-11, deepening, senior) — Design the token verifier for a production remote MCP server. Your authorization server issues signed JWTs. What do you check, and what happens when the identity provider is down?

**A strong answer contains**

- Rule 1: do not write your own validation, use a library (the tutorial's example uses PyJWT with the `crypto` extra).
- The shape: at startup, read the AS metadata and check that its `issuer` equals the one you configured, then build a JWKS client from `jwks_uri`. Per token: one `jwt.decode` call with `algorithms=["RS256"]` (a list, not "whatever the token says"), `issuer=`, `audience=` the exact server URL, a small `leeway` for clock drift, and `exp` required.
- Why keep `audience=` even though the SDK has `validate_token_resource`: the SDK check only compares `AccessToken.resource`, a field your own code sets. It "doesn't look at the token".
- Mapping to `AccessToken`: `client_id` from the token, scopes from the `scope` claim split on spaces, `expires_at`, `subject`. Name the trap: some authorization servers use `scp` or an array, an empty scopes list then means every call is `403`.
- The failure split: any `jwt.PyJWTError` gives `None` and a `401`. An unreachable key endpoint is re-raised so the server answers `5xx`. A `401` there would send users to sign in again, on a provider that is down. State that you never fail open. Mention `except` clause order, because the connection error is a kind of `PyJWTError`.
- The other pitfalls from the tutorial: one issuer only, access tokens only (never ID tokens, and check `typ` if the AS follows RFC 9068), blocking JWKS fetch kept off the event loop, never log `Authorization` headers or tokens.
- The alternative: opaque tokens and RFC 7662 introspection. Reject if `active` is false, check `aud`, `scope` and `exp`, treat an unreachable endpoint or any error status as an outage, encrypt cached tokens and expire entries no later than the token. Trade-off: JWTs avoid a call per request but depend on the key endpoint and claim names. Introspection costs a call per token.
- Honest limits: you built AuthSettings from a dict because `AnyHttpUrl` adds a trailing slash and the issuer is compared character by character. You tested it offline with a generated key and a stand-in key function, not against a live AS.
- An example from your own work: lab step 17 or the exercise's `gate.py`.

**A common weak answer**

"I'd decode the JWT and check the signature and that it hasn't expired." No audience, no issuer, no algorithm list, no scope handling, and no answer to "what if the key endpoint is down". A second weak answer is "if the identity provider is down I'd let requests through so users aren't blocked", which fails open.

---

## Question 9 (added 2026-11, deepening, senior) — A tool needs more permission than the caller's token carries. Walk me through the spec's behaviour, what your Python server can actually do, and how you would design scopes

**A strong answer contains**

- The spec: `401` for no valid token and `403` for a valid token without enough permission. At run time the server SHOULD send `403` with `WWW-Authenticate: Bearer error="insufficient_scope", scope="...", resource_metadata="..."`, listing every scope the operation needs in one challenge, because incremental challenges force several round trips. It MUST account for scope hierarchies.
- The client side, step-up: read the challenge, take the union of old and challenge scopes, authorize again, retry no more than a few times, then treat the failure as permanent. Clients acting for a user SHOULD attempt it. `client_credentials` clients MAY attempt it or abort.
- What the Python SDK gives you, said carefully: `required_scopes` is a server-wide check that gives a `403`. For one tool, `get_access_token()` returns the token your verifier built, and you refuse on its `scopes`. That is a tool error, not a `403` challenge. The docs show no way to send `insufficient_scope` from inside a tool. Say plainly that this is not step-up.
- The documented warning: the SDK does not put `scope` in its challenges. After a `401` clients use `scopes_supported`. After a `403` some clients ask only for scopes they already hold, so step-up may fail. Real step-up needs `required_scopes` or custom middleware, and you would test it against the actual client.
- Design: start with a small scope set and raise it with targeted challenges (the best practices page's minimum, recommended and extended strategies). Do not publish every scope in `scopes_supported`, do not use wildcards (`*`, `all`, `full-access`), and log each elevation with a correlation ID. Never treat claimed scopes as sufficient without server-side authorization logic.
- `tools/list` may vary by the authorization on the request, returning only the tools the scopes permit. It must not vary per connection, and the order should be deterministic.
- An example from your own work: lab step 18 (the read-only token reaching `delete_note`) or exercise Part C's `read-only-delete` and `scp-claim` scenarios.

**A common weak answer**

"I'd check the scope in the tool and return 403." In the Python SDK a tool error is not an HTTP `403`, and the answer ignores step-up, the single complete challenge and the client behaviour the tutorial warns about. A second weak answer is "give the token every scope up front so it never fails", which breaks least privilege.

---

## Question 10 (added 2026-11, deepening, senior) — Your tool calls the user's calendar provider on their behalf. How do you handle tokens, and which parts of your answer are documented by MCP and which are your own judgement?

**A strong answer contains**

- The incoming token was issued for your MCP server. Forwarding it is token passthrough, which MCP forbids: the server MUST NOT pass through the token it received, and MUST NOT accept tokens not issued for it.
- The risks the best practices page names: security controls are bypassed (rate limits and monitoring depend on the audience), the audit trail is lost, trust boundaries break, and future compatibility suffers.
- The documented instruction: get a separate token for each downstream API.
- What MCP does not document: how to get that token. Say so. Your own reading: if the downstream authorization server supports RFC 8693 token exchange, exchange the validated inbound token for a downstream token, setting `audience` or `resource`. Required request fields are `subject_token` and `subject_token_type`, the response must carry `access_token` and `issued_token_type`, and `invalid_target` means the AS cannot serve the target. Delegation (an `act` claim) keeps both identities visible. If exchange is not supported, use a separate credential per API. Call it Experimental as an MCP pattern.
- Related threats the best practices page names: the confused deputy in OAuth-proxy servers (a static client ID at a third-party AS, DCR, a consent cookie, no per-client consent; mitigated by a per-user registry of approved client IDs, a consent page naming the client and scopes, CSRF protection, exact `redirect_uri` matching, and a single-use short-lived `state`), and state handle hijacking (never treat a state handle as authentication, bind it server-side to the verified-token user).
- Operational care: never log tokens, keep downstream credentials out of end-user flows, log who called what with the caller's `client_id` and a correlation ID.
- Where the enterprise-managed authorization extension fits: it also uses RFC 8693, but at the company IdP to obtain an ID-JAG for the MCP AS. It is not the server-to-downstream hop. It rests on an IETF draft, and vendor support varies.
- An example from your own work: lab step 20 and exercise Part C's `part_c_notes.md`.

**A common weak answer**

"I'd pass the user's token along so the calendar API knows who they are." This is token passthrough. A second weak answer is "RFC 8693 is how MCP says to do it". MCP's pages opened for this lesson do not say that, and the answer claims a documented pattern that is only a reasonable reading.

---

## Question 11 (added 2026-11, deepening, senior) — Take a working localhost remote MCP server to a public HTTPS hostname behind a proxy. What breaks, in what order, and how do you protect it from abuse?

**A strong answer contains**

- First reflect: does it need to be public? Authentication, HTTPS in front, and a real authorization server come before the hostname.
- Host and Origin: a real hostname with no allow-list gives a plain-text `421` (bad `Host`) or `403` (bad `Origin`) on every request. Changing `host=` alone does not allow-list a name and, worse, leaves the checks off. Pass `TransportSecuritySettings(allowed_hosts=[...,"name:*"], allowed_origins=[...])` to `streamable_http_app`. Entries are exact strings. The rejected host appears only in the server log. Behind a proxy that controls `Host`, the protection can be disabled, which is a deliberate trade-off.
- TLS and redirects: terminate TLS at a proxy that keeps the original `Host`. Run uvicorn with `--proxy-headers --forwarded-allow-ips='<proxy address>'`, or `/mcp` to `/mcp/` redirects point at `http://` and the Python client refuses the downgrade. Trusting `*` trusts every hop, so say why you narrow it.
- Identity: use the exact `https` URL as the PRM `resource` and as the expected audience.
- Scaling: `mcp.run` is one process. Use `streamable_http_app()` with several uvicorn workers. Under 2026-07-28 there are no sessions, so any worker works. For older revisions, sessions live in one worker and need sticky sessions. Mounted apps must enter `mcp.session_manager.run()` in their lifespan. `custom_route` endpoints such as `/health` are never authenticated, so keep them empty.
- CORS only if a browser client connects: middleware that answers preflight before authentication, `allow_headers` set, `WWW-Authenticate` exposed, and `allow_origins` mirrored in `allowed_origins`.
- Abuse protection: the spec says MUST rate limit tool invocations but gives no mechanism or status. Two layers: a proxy or gateway per IP or token, and an in-app counter keyed on the verified `client_id` or `subject`, never on a caller-set value. Return `429` with `Retry-After` (our choice, not MCP's). Restrict open DCR on your AS with trusted hosts and rate limits. Note that in-app counts are per process.
- Maturity and honesty: the SDK pages give no rate-limit feature, and the import path of `TransportSecuritySettings` should be checked in the installed `mcp`.
- An example from your own work: lab steps 19 and 22.

**A common weak answer**

"Set host to 0.0.0.0, put nginx in front and add HTTPS." It misses the Host and Origin allow-list, the proxy-header option, the audience URL, the unauthenticated `/health`, CORS for browsers, and any answer on rate limiting.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own code.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
