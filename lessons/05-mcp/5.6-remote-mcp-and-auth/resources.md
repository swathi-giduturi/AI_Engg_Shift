# Resources for 5.6 Remote servers and authentication

Outcome: run the server over the network, require authentication, and show an unauthenticated call being refused.
Prerequisites: 5.3 (build an MCP server), 5.8 (the topic the TOPICS.md row lists; the lesson states what it uses from 5.8), 1.5 (HTTP APIs), 1.6 (env vars and secrets). Rebuilt 2026-11-26 (extension "added 2026-11": OAuth 2.1 for MCP, CIMD, DCR deprecation, 2026-07-28 changes).

Spec revision note: the "latest" MCP spec is revision 2026-07-28. It changed Streamable HTTP (no sessions, no GET stream, no initialize handshake). Older revisions (2025-03-26 to 2025-11-25) used `Mcp-Session-Id`. Teach the 2026-07-28 shape, mention the older one as "legacy".

Status of facts: facts 1-27 were re-opened and checked on 2026-11-26 against the pages named (this includes the Python SDK auth facts 23-24). Facts 28-30 and the hmac note were carried over from the 2025-11-25 brief and are marked "(carried over)"; fact 30 was partly re-checked in the fix round (see 36-38). Facts 31-38 were added in the fix round and re-opened on 2026-11-26 (Python SDK client transports and migration pages, architecture, versioning, 2026-07-28 security page, Claude Code MCP page). Pages that were cut off are noted next to the fact.

## 1. Key facts

### Authorization basics
1. Authorization is OPTIONAL in MCP. When supported, HTTP-based transports SHOULD follow the authorization spec; stdio SHOULD NOT and "instead retrieve credentials from the environment". https://modelcontextprotocol.io/specification/latest/basic/authorization
2. Roles: a protected MCP server is an OAuth 2.1 resource server (accepts tokens); the MCP client is an OAuth 2.1 client; the authorization server (AS) interacts with the user and issues tokens, and its implementation is outside the spec. The base is "OAuth 2.1 IETF DRAFT (draft-ietf-oauth-v2-1-13)", plus RFC 6750, 8414, 7591, 8707, 9728, 9207, the CIMD draft, OpenID Connect Discovery and Registration. https://modelcontextprotocol.io/specification/latest/basic/authorization
3. Token on every request: `Authorization: Bearer <access-token>` "MUST be included in every HTTP request from client to server"; access tokens MUST NOT be in the URI query string. https://modelcontextprotocol.io/specification/latest/basic/authorization
4. Refusal: a request with no valid token, or an invalid or expired token, gets HTTP 401. 401 = authorization required or token invalid; 403 = invalid scopes or insufficient permissions; 400 = malformed authorization request. https://modelcontextprotocol.io/specification/latest/basic/authorization
5. 401 example header: `WWW-Authenticate: Bearer resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource", scope="files:read"` (`scope` is SHOULD). Insufficient scope at runtime: SHOULD be `403 Forbidden` with `WWW-Authenticate: Bearer error="insufficient_scope", scope="files:write", resource_metadata="...", error_description="..."` (`error_description` optional). https://modelcontextprotocol.io/specification/latest/basic/authorization

### Discovery (added 2026-11)
6. MCP servers MUST implement OAuth 2.0 Protected Resource Metadata (RFC 9728), and the document MUST include `authorization_servers` with at least one entry. Servers MUST implement one of: (a) the `resource_metadata` parameter in the `WWW-Authenticate` header on 401, or (b) a well-known URI. Clients MUST support both and use the header URL when present. https://modelcontextprotocol.io/specification/latest/basic/authorization/authorization-server-discovery.md
7. Well-known paths: at the MCP endpoint path (`https://example.com/public/mcp` -> `https://example.com/.well-known/oauth-protected-resource/public/mcp`) or at the root (`https://example.com/.well-known/oauth-protected-resource`); clients try them in that order. https://modelcontextprotocol.io/specification/latest/basic/authorization/authorization-server-discovery.md
8. AS metadata discovery: for an issuer without a path, clients MUST try `/.well-known/oauth-authorization-server` then `/.well-known/openid-configuration`; with a path (`/tenant1`) there are three tries (OAuth path insertion, OIDC path insertion, OIDC path appending). The `issuer` in the document MUST be identical to the issuer used to build the URL, otherwise the client MUST NOT use it. https://modelcontextprotocol.io/specification/latest/basic/authorization/authorization-server-discovery.md

### Client registration, CIMD and DCR (added 2026-11)
9. Before authorizing, a client MUST obtain a client ID by one of three mechanisms: Client ID Metadata Documents (CIMD), pre-registration, or Dynamic Client Registration (DCR). CIMD is for "no prior relationship (most common)"; pre-registration for an existing relationship; DCR "For backwards compatibility or specific requirements" (exact wording of the mechanisms list; the DCR section itself also says the option "is included for backwards compatibility with earlier versions of the MCP authorization spec"). https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md
10. Client priority order (SHOULD): 1) pre-registered info; 2) CIMD if the AS advertises `client_id_metadata_document_supported` in its metadata; 3) DCR if the AS has `registration_endpoint`; 4) prompt the user to enter client info. https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md
11. CIMD: the client uses an HTTPS URL as its `client_id`; the URL points to a JSON document. `client_id` MUST use the https scheme and contain a path (e.g. `https://example.com/client.json`); the document MUST include `client_id`, `client_name`, `redirect_uris`; `client_id` in the document MUST match the URL exactly. Clients MAY use `private_key_jwt`. Authorization servers and clients SHOULD support CIMD. https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md
12. AS duties for CIMD: SHOULD fetch the document on seeing a URL-formatted `client_id`; MUST validate that `client_id` matches the URL, that the document is valid JSON with required fields, and that the request's redirect URI is in the document; SHOULD cache respecting HTTP cache headers. AS advertises support with `"client_id_metadata_document_supported": true`. https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md
13. CIMD security: AS SHOULD consider SSRF risk when fetching documents; CIMD cannot stop `localhost` redirect impersonation, so the AS SHOULD show extra warnings for localhost-only redirect URIs and MUST clearly display the redirect URI hostname; AS MAY apply domain trust policies. https://modelcontextprotocol.io/specification/latest/basic/authorization/security-considerations.md
14. DCR is deprecated as of protocol version `2026-07-28` (PR #2858). It stays in the spec at least twelve months after that revision's release; the registry gives earliest removal as "First revision released on or after 2027-07-28". New implementations should use CIMD; DCR remains for AS that lack CIMD. Clients doing DCR MUST set `application_type` (`native` for desktop/CLI/localhost apps, `web` for remote browser apps); omitting it defaults to `web` under OIDC. https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md and https://modelcontextprotocol.io/specification/2026-07-28/deprecated.md
15. Authorization Server Binding: clients MUST key stored credentials (pre-registered or from DCR) by the AS `issuer`, MUST NOT reuse them with a different AS, and MUST re-register when the AS changes. CIMD client IDs are portable across authorization servers. https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md

### Flow, PKCE, resource, iss (added 2026-11)
16. Flow per the spec diagram: request without token -> 401 + `WWW-Authenticate` -> fetch Protected Resource Metadata -> fetch AS metadata -> register/identify (CIMD, DCR or pre-registered) -> client generates PKCE parameters, includes `resource`, applies scope selection, records expected issuer -> browser authorization -> redirect with code + `iss` -> client validates `iss` -> token request with `code_verifier` + `resource` -> MCP request with token. https://modelcontextprotocol.io/specification/latest/basic/authorization
17. PKCE: clients MUST implement PKCE, MUST use the `S256` method when capable, and MUST refuse to proceed if the AS metadata lacks `code_challenge_methods_supported`. Redirect URIs MUST be `localhost` or HTTPS; all AS endpoints MUST be HTTPS; AS MUST validate exact redirect URIs. https://modelcontextprotocol.io/specification/latest/basic/authorization/security-considerations.md
17a. PKCE definition (security-considerations page, "Authorization Code Protection", re-opened 2026-11-26): "PKCE helps prevent authorization code interception and injection attacks by requiring clients to create a secret verifier-challenge pair, ensuring that only the original requestor can exchange an authorization code for tokens." MCP clients MUST implement PKCE (OAuth 2.1 Section 7.5.2), MUST verify PKCE support before proceeding, and MUST use the `S256` code challenge method when technically capable. The page does not define `code_verifier` itself; the auth spec flow shows the client sending `code_challenge` in the authorization URL and `code_verifier` in the token request. https://modelcontextprotocol.io/specification/latest/basic/authorization/security-considerations.md
18. `resource` parameter (RFC 8707) MUST be in both authorization and token requests, MUST be the canonical MCP server URI (e.g. `https://mcp.example.com/mcp`; no fragment, scheme required; prefer no trailing slash), and clients MUST send it even if the AS does not support it. https://modelcontextprotocol.io/specification/latest/basic/authorization
19. Server must check audience: MCP servers MUST validate tokens were issued specifically for them, MUST only accept tokens meant for them, "MUST NOT accept or transit any other tokens"; token passthrough is forbidden (an upstream API gets its own separate token). AS SHOULD issue short-lived tokens; public-client refresh tokens MUST be rotated. https://modelcontextprotocol.io/specification/latest/basic/authorization and https://modelcontextprotocol.io/specification/latest/basic/authorization/security-considerations.md

### What changed in 2026-07-28 (added 2026-11)
20a. Changelog (re-opened 2026-11-26) says only: AS SHOULD include `iss` (RFC 9207) in authorization responses and MCP clients MUST validate a present `iss` against the recorded issuer before redeeming the code (SEP-2468); clients MUST specify an appropriate `application_type` during DCR (SEP-837); clients MUST key persisted credentials by issuer, not reuse them with another AS, and re-register when the AS changes (SEP-2352); DCR deprecated in favour of CIMD, still available for AS without CIMD (PR #2858). The changelog does not mention a future MUST or `authorization_response_iss_parameter_supported`. https://modelcontextprotocol.io/specification/latest/changelog.md
20b. Auth spec page, "Authorization Response Validation" (re-opened 2026-11-26): the client MUST record the AS `issuer` before redirecting; AS SHOULD include `iss` in authorization responses, including errors; an AS that includes `iss` MUST set `authorization_response_iss_parameter_supported` to `true` in its metadata. Client table: flag `true` + `iss` present = compare to recorded issuer (simple string comparison); `true` + absent = reject; `false` or absent + present = compare; `false` or absent + absent = proceed. On mismatch the client MUST NOT act on or display `error`, `error_description` or `error_uri`. "A future revision of this specification is expected to upgrade authorization server inclusion of `iss` from SHOULD to MUST"; until then client rejection on absence stays keyed on `authorization_response_iss_parameter_supported`. https://modelcontextprotocol.io/specification/latest/basic/authorization
21. Transport changes in 2026-07-28 relevant to a remote server: no `Mcp-Session-Id`/sessions (SEP-2567); no `initialize` handshake, every request carries `_meta` keys `io.modelcontextprotocol/protocolVersion` and `io.modelcontextprotocol/clientCapabilities` (clientInfo SHOULD) (SEP-2575); `server/discover` RPC; headers `Mcp-Method`/`Mcp-Name` required (SEP-2243); GET stream replaced by `subscriptions/listen`; no `Last-Event-ID` resumability; error codes renumbered (`HeaderMismatch` -32020, `UnsupportedProtocolVersion` -32022). Also deprecated: Roots, Sampling, Logging, HTTP+SSE transport. https://modelcontextprotocol.io/specification/latest/changelog.md
22. Streamable HTTP: single MCP endpoint (e.g. `https://example.com/mcp`) accepting POST; client MUST send `Accept` listing `application/json` and `text/event-stream`; each POST MUST carry `MCP-Protocol-Version` and `Mcp-Method` (`Mcp-Name` for `tools/call`, `resources/read`, `prompts/get`); mismatch gives `400 Bad Request` + JSON-RPC `-32020` `HeaderMismatch`. Servers MUST validate `Origin` (invalid gives 403), SHOULD bind to 127.0.0.1 locally, SHOULD authenticate all connections; a 2026-07-28-only server SHOULD answer GET/DELETE with `405 Method Not Allowed` and ignore `Mcp-Session-Id`. https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md

### Python SDK (v2) server side
23. Python SDK v2: the HTTP server is an OAuth 2.1 resource server; pass `token_verifier=` AND `auth=` to `MCPServer` together (only one raises `ValueError`). `TokenVerifier.verify_token(token: str)` is async and returns `AccessToken` or `None`. `AuthSettings` fields: `issuer_url`, `resource_server_url`, `required_scopes`, `validate_token_resource` (unset with `resource_server_url` set emits `MCPDeprecationWarning` and acts as False; default becomes True in 3.0). The page does not mention CIMD or DCR (the SDK server only verifies tokens). https://py.sdk.modelcontextprotocol.io/run/authorization/
24. SDK refusal: no token or a rejected token gives 401 with `WWW-Authenticate: Bearer error="invalid_token"` and a `resource_metadata` pointer; no tool runs. Metadata is served at `/.well-known/oauth-protected-resource/mcp`. `get_access_token()` is imported from `mcp.server.auth.middleware.auth_context`. https://py.sdk.modelcontextprotocol.io/run/authorization/
24a. SDK example 401 body (re-opened 2026-11-26; this comes from the page's EXAMPLE, not a normative statement): after "Call `/mcp` with no token (or with one your verifier returned `None` for) and the request is stopped at the door:" the page shows the body `{"error": "invalid_token", "error_description": "Authentication required"}`. Teach it as "in the SDK page's example, the body is ...". https://py.sdk.modelcontextprotocol.io/run/authorization/

### Testing with Inspector (added 2026-11)
25. MCP Inspector: package `@modelcontextprotocol/inspector`, three clients: web (`npx @modelcontextprotocol/inspector`), CLI (`--cli`), TUI (`--tui`). Needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+. Remote: `npx @modelcontextprotocol/inspector --server-url https://api.example.com/mcp --transport http`. CLI against a URL (overview page, re-opened 2026-11-26): `npx @modelcontextprotocol/inspector --cli https://api.example.com/mcp --transport http \` followed by `--method tools/call --tool-name get_weather --tool-arg city=Boston --format json | jq .result`; list form `npx @modelcontextprotocol/inspector --cli node path/to/server/index.js --method tools/list`. The mode flag (`--web`, `--cli`, `--tui`) must be at the front; two modes error with `Specify at most one of --web, --cli, or --tui.` https://modelcontextprotocol.io/docs/tools/inspector
26. Inspector OAuth flow: connect -> server answers 401 -> reads `WWW-Authenticate`/`resource_metadata` -> discovers metadata -> identifies client by DCR, pre-registered static client (`--client-id` / `--client-secret`), CIMD (`--client-metadata-url`) or enterprise IdP -> browser sign-in -> callback -> token exchange -> retry. Default callbacks: web `http://127.0.0.1:6274/oauth/callback`, CLI/TUI `http://127.0.0.1:6276/oauth/callback` (override `--callback-url` or `MCP_OAUTH_CALLBACK_URL`; must be loopback; redirect URIs must match registration exactly; `EADDRINUSE` if port busy). https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/authorization.md
27. Inspector for the refusal demo and CI: connecting without credentials shows the 401; `--stored-auth-only` never starts OAuth and "fails immediately" without a stored token; without TTY the CLI fails with `auth_required`. Other flags: `--use-stored-auth`, `--list-stored-auth`, `--relogin`. The authorization page says secrets (access and refresh tokens, client secrets) go to the "secret store", "which is the OS keychain when one is reachable"; it does not name `secrets.json` or say "unencrypted" (https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/authorization.md). The Inspector overview page, in its warning box, says secrets are stored in the OS keychain when one is available; with no keychain (Linux without libsecret or a Secret Service, headless and SSH sessions, Termux, containers with a mounted volume) they are saved to `~/.mcp-inspector/secrets.json`, "unencrypted unless you supply a key" (https://modelcontextprotocol.io/docs/tools/inspector). `--list-stored-auth` appears in the CLI handoff flag table (prints `{ oauthStatePath, storedServerUrls }` and exits without connecting) and in the "Inspecting auth state" list (CLI bullet); the page has no example command that uses it (its examples use `--print-handoff` and `--wait-for-auth`). Exit code 3 (`no_stored_token`) for `--use-stored-auth` with nothing stored.

### Carried over, not re-opened in this rebuild
28. (carried over) Run over HTTP: `mcp.run(transport="streamable-http", port=3001)`; defaults `host` 127.0.0.1, `port` 8000, `streamable_http_path` `/mcp`. https://py.sdk.modelcontextprotocol.io/run/
29. (carried over) Python SDK DNS-rebinding protection: default accepts only Host `127.0.0.1:<port>`, `localhost:<port>`, `[::1]:<port>`; bad Host gives `421`, bad Origin `403`; a non-localhost `host=` leaves every Host/Origin accepted unless `TransportSecuritySettings(allowed_hosts=..., allowed_origins=...)` is passed to `mcp.streamable_http_app(transport_security=...)`. https://py.sdk.modelcontextprotocol.io/run/deploy/
30. (carried over) Claude Code: `claude mcp add --transport http <name> <url> --header "Authorization: Bearer ..."`; `/mcp` shows status; `.mcp.json` supports `"type": "http"`, `"url"`, `"headers"` with `${VAR}` expansion; for OAuth servers add without `--header` then `/mcp` or `claude mcp login <name>`. https://code.claude.com/docs/en/mcp
### Restored in the fix round (re-opened 2026-11-26)
31. Python SDK client transports page: imports `import httpx2`, `from mcp import Client`, `from mcp.client.streamable_http import streamable_http_client`; pattern `async with httpx2.AsyncClient(headers={"Authorization": "Bearer ..."}, ...) as http_client:` then `transport = streamable_http_client("http://localhost:8000/mcp", http_client=http_client)` then `async with Client(transport) as client:`. https://py.sdk.modelcontextprotocol.io/client/transports/
32. Same page: `streamable_http_client` no longer takes `headers=` or `timeout=`; passing `headers=` raises `TypeError: streamable_http_client() got an unexpected keyword argument 'headers'`. Headers, auth, proxies and timeouts go on the `httpx2.AsyncClient`. An `httpx2.AsyncClient` built without a timeout gets httpx2's 5-second default, so a long tool call can fail with a read timeout; the SDK's own client uses 30 s for connect/write/pool and 300 s for reads, and the page's example sets `timeout=httpx2.Timeout(30.0, read=300.0)`. https://py.sdk.modelcontextprotocol.io/client/transports/
33. Python SDK migration page (read in three passes, whole page): "The SDK now depends on httpx2 instead of httpx and httpx-sse"; "mcp no longer installs `httpx` at all"; `FastMCP` renamed `MCPServer`; "Transport-specific parameters moved from MCPServer constructor to run()/app methods"; "keep a `<2` upper bound until you've migrated"; `streamablehttp_client` removed, replaced by `streamable_http_client` with headers set on `httpx2.AsyncClient`; new runtime dependency `opentelemetry-api`. The page text I read does NOT mention `pyjwt[crypto]` (see section 8). https://py.sdk.modelcontextprotocol.io/migration/
34. Architecture page (2026-07-28 shape): MCP is stateless; every request carries the protocol version and capabilities in `_meta`; example `tools/list` body is `{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientInfo":{"name":"example-client","version":"1.0.0"},"io.modelcontextprotocol/clientCapabilities":{"elicitation":{}}}}}`; clients "should" include `clientInfo`; `server/discover` is mandatory for servers and optional for clients. The Streamable HTTP transport "supports standard HTTP authentication methods including bearer tokens, API keys, and custom headers. MCP recommends using OAuth". https://modelcontextprotocol.io/docs/learn/architecture
35. Versioning page: a server that does not support the requested version MUST respond with `UnsupportedProtocolVersionError`, JSON-RPC `"code": -32022`, `"message": "Unsupported protocol version"`, `"data": {"supported": [...], "requested": "..."}`; the client SHOULD pick a mutually supported version and retry. Legacy = `initialize` handshake versions (`2025-11-25` and earlier); a legacy client against a modern-only HTTP server gets `400 Bad Request`. https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning.md
36. Claude Code MCP page (read to character 100000 of about 178,000): if `headers.Authorization` is set and rejected, Claude Code "reports the connection as failed instead of falling back to OAuth". `claude mcp login <name>` prints the authorization URL when no browser is available; `--no-browser` forces the URL prompt (needs an interactive terminal for the paste step). `claude mcp logout <name>` clears stored credentials (run before `claude mcp remove`; removing does not revoke tokens). `claude mcp add` "saves the configuration without validating credentials"; check `/mcp` (checkmark or an X); `claude mcp list` shows `Connected`, `Needs authentication` or `Failed to connect`. https://code.claude.com/docs/en/mcp
37. Same page, env expansion: an unset variable with no default still loads, with a warning in `claude mcp list`, and "uses the unexpanded `${VAR}` text as-is". In a remote server's `url` and `headers`, credential variables read as empty whether or not set, with `:-default` ignored: Claude Code's own (`ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`), cloud (`AWS_BEARER_TOKEN_BEDROCK`) and others (`HTTPS_PROXY`, `NPM_TOKEN`). A name outside the set such as `API_KEY` expands as written. https://code.claude.com/docs/en/mcp
38. 2026-07-28 security-considerations page (same text as latest for these points): MCP server "MUST NOT pass through the token it received from the MCP client"; AS SHOULD issue short-lived tokens; public-client refresh tokens MUST be rotated; tokens "cached or logged on the server" are named as a theft route; AS endpoints MUST be HTTPS and redirect URIs MUST be `localhost` or HTTPS; clients MUST use `S256` when capable and refuse if `code_challenge_methods_supported` is absent; CIMD cannot stop `localhost` impersonation. Also lists "Mix-Up Attacks" (RFC 9207), open redirection and confused deputy. https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations.md
39. Claude Code MCP page, later section ("Use pre-configured OAuth credentials", fixed-callback-port example, `--callback-port 8080`): if you see "Incompatible auth server: does not support dynamic client registration" the server needs pre-configured credentials (`--client-id`, `--client-secret` flags on `claude mcp add`, or an `oauth` object in `claude mcp add-json`); "Claude Code also supports servers that use a Client ID Metadata Document (CIMD) instead of Dynamic Client Registration, and discovers these automatically." https://code.claude.com/docs/en/mcp
40. Claude Code MCP page, "Local scope" (re-opened 2026-11-26, first 100,000 characters): "Local scope is the default. A local-scoped server loads only in the project where you added it and stays private to you. Claude Code stores it in `~/.claude.json` under that project's path." The scopes table lists Local as "Current project only", not shared with team, stored in `~/.claude.json`. The page text I read does not say in so many words that `--header` itself picks local scope; that follows from local being the default when no scope is given (my reading, see section 7). https://code.claude.com/docs/en/mcp
41. Same page, "Project scope": "For security reasons, Claude Code prompts for approval in interactive sessions before using project-scoped servers from `.mcp.json` files. To reset those approval choices, run `claude mcp reset-project-choices`." Exception: in `claude -p` runs, Agent SDK sessions and some cloud sessions Claude Code "can't show that prompt: it loads project-scoped servers without asking." https://code.claude.com/docs/en/mcp

### Real authorization server in the lab: Keycloak (added 2026-11, deepening)
42. Keycloak has an official MCP page. It lists CIMD (OAuth Client ID Metadata Document) and Resource Indicators (RFC 8707) as **Experimental**, and conformance to MCP 2025-06-18, 2025-11-25 and 2026-07-28 as **Experimental** (2025-03-26 as Supported). Start flags: `bin/kc.[sh|bat] start --features=resource-indicators`, `--features=cimd`, or both `--features=cimd,resource-indicators`. The page names no minimum Keycloak version; its header lists releases Nightly, 26.8.2, 26.7.5, 26.6.4. https://www.keycloak.org/securing-apps/mcp-authz-server
43. Same Keycloak page, setup. Without resource indicators: create client scopes `mcp:tools`, `mcp:prompts`, `mcp:resources` (type `Optional`), each with an `Audience` mapper whose `Included Custom Audience` is the MCP server URL (e.g. `https://example.com/mcp`). With resource indicators: set the MCP server client's `resource_url` attribute to the server URL (Admin REST API or realm import). CIMD: Realm Settings > Client Policies > Profiles > create a profile with the `client-id-metadata-document` executor (options: Allow http scheme, Trusted domains, Restrict same domain, Required properties, Only Allow Confidential Client, Accept Public Client with Confidential-only Grant Types, Resource indicator allow list), then Policies > a policy with the `client-id-uri` condition (URI scheme, Trusted domains) pointing at that profile. For MCP Inspector, set the anonymous registration policies Allowed Client Scopes, Allowed Registration Web Origins, Trusted Hosts. The page says RFC 9728 "is for an MCP server and not for an authorization server like Keycloak", so Keycloak does not serve Protected Resource Metadata; your MCP server does. https://www.keycloak.org/securing-apps/mcp-authz-server
44. Run Keycloak in Docker (dev mode): `docker run -p 127.0.0.1:8080:8080 -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin quay.io/keycloak/keycloak:26.8.2 start-dev`; admin console `http://localhost:8080/admin`. Appending the MCP feature flags to `start-dev` is my combination of two pages (see section 7); the MCP page only shows `start`. https://www.keycloak.org/getting-started/getting-started-docker
45. The official MCP authorization tutorial says you can run an AS locally, names Keycloak (experimental CIMD and resource indicators, `--features=cimd,resource-indicators`, then a client policy for CIMD and your server URL in its resource indicator allow list). Its "Choosing an Authorization Server" checklist: audience (`resource` should become `aud`), metadata with `code_challenge_methods_supported` ("some products support PKCE but leave this value out, and clients that follow the specification then refuse to connect"), CIMD support, signed JWT tokens or an introspection endpoint, public-client support (`none` in `token_endpoint_auth_methods_supported`), scope definition, short-lived tokens and rotated refresh tokens, `iss` in responses. https://modelcontextprotocol.io/docs/tutorials/security/authorization.md

### Building a JWT/JWKS verifier and an introspection verifier (added 2026-11, deepening)
46. The tutorial's Python example installs `pip install "mcp>=2.2" "httpx2>=2.5" "pyjwt[crypto]>=2.14"` ("PyJWT with the `crypto` extra that RS256 needs"). It fetches AS metadata at startup (`httpx2.get(METADATA_URL)`), checks `metadata["issuer"] != ISSUER` and builds `jwt.PyJWKClient(metadata["jwks_uri"], timeout=5)`. See reference code D. https://modelcontextprotocol.io/docs/tutorials/security/authorization.md
47. The verifier calls `jwt.decode(token, signing_key, algorithms=["RS256"], issuer=ISSUER, audience=MCP_SERVER_URL, leeway=30, options={"require": ["exp"]})`. `PyJWKClient` blocks, so the example wraps `get_signing_key_from_jwt` in `asyncio.to_thread`. `jwt.PyJWKClientConnectionError` is re-raised (an unreachable JWKS endpoint is an outage, not a bad token); any other `jwt.PyJWTError` returns `None` (gives 401). The page tells you to keep the `audience` argument because `validate_token_resource` "doesn't look at the token"; it only refuses a token whose `AccessToken.resource` is not `resource_server_url` (needs SDK 2.2+). https://modelcontextprotocol.io/docs/tutorials/security/authorization.md
48. Build `AuthSettings` with `AuthSettings.model_validate({...})`, not `AnyHttpUrl(ISSUER)`: the page says `AnyHttpUrl` "would add a trailing slash, and the issuer is compared character by character". `AccessToken` fields seen in the example: `token`, `client_id`, `scopes`, `expires_at`, `resource`, `subject`, `claims`. https://modelcontextprotocol.io/docs/tutorials/security/authorization.md
49. Pitfalls list from the tutorial: do not write your own token validation (use libraries); always validate audience (exact match with your server URL, not a shared value like `api`); accept only access tokens, never ID tokens (if the AS follows RFC 9068 check header `typ` is `at+jwt` or `application/at+jwt`; the examples do not, as many AS use another value); accept one issuer; return complete challenges with `resource_metadata` and `scope`, listing every needed scope at once, without `offline_access`; "If your server can't reach the JWKS or introspection endpoint, return a `5xx` status" (a 401 would make users log in again); keep MCP server introspection credentials out of end-user flows; do not log `Authorization` headers, tokens, codes or secrets. https://modelcontextprotocol.io/docs/tutorials/security/authorization.md
50. Opaque tokens: use RFC 7662 introspection (`introspection_endpoint` in AS metadata). The endpoint needs credentials for the MCP server; with HTTP Basic, form-encode client ID and secret first; if the credentials may not introspect tokens for this server a valid token returns `active: false`. Reject if `active` is `false`; if `true` check `aud` contains the expected audience (reject if `aud` is missing), plus `scope` and `exp`; treat an unreachable endpoint or any error status, even 401, as an outage; encrypt cached tokens and expire entries no later than the token. The Python SDK page points to `examples/servers/simple-auth/` with an `IntrospectionTokenVerifier` ("the shape most production verifiers take"; I did not open that file). https://modelcontextprotocol.io/docs/tutorials/security/authorization.md and https://py.sdk.modelcontextprotocol.io/run/authorization/

### Per-tool scope enforcement and step-up authorization (added 2026-11, deepening)
51. Scope selection on first authorization (SHOULD order): 1) the `scope` in the initial `WWW-Authenticate`; 2) else all of `scopes_supported` from Protected Resource Metadata; 3) omit `scope` if neither exists. Clients MUST treat challenge scopes as authoritative for the current operation and "MUST NOT assume any particular set relationship" to `scopes_supported`. https://modelcontextprotocol.io/specification/latest/basic/authorization
52. Runtime insufficient scope: server SHOULD answer `403 Forbidden` with `WWW-Authenticate: Bearer error="insufficient_scope", scope="files:write", resource_metadata="...", error_description="..."`. Servers SHOULD put all scopes the operation needs in one challenge ("Challenging incrementally ... forces multiple authorization round-trips"), may compute them from request arguments, and "MUST account for scope hierarchies" (a broader scope implies narrower ones). https://modelcontextprotocol.io/specification/latest/basic/authorization
53. Step-up flow (client): 1) parse the error from the response or `WWW-Authenticate`; 2) compute the union of previously requested scopes and the challenge scopes; 3) (re-)authorize with that set; 4) retry the original request "no more than a few times", then treat as permanent failure. Clients SHOULD cap retries and track upgrade attempts. Clients acting for a user SHOULD attempt step-up; `client_credentials` clients MAY attempt it or abort. https://modelcontextprotocol.io/specification/latest/basic/authorization
54. Scope minimization (security best practices page): start with a minimal scope set (example `mcp:tools-basic`), elevate through targeted `WWW-Authenticate` `scope="..."` challenges, accept down-scoped tokens, log elevation events with correlation IDs. Three server strategies: minimum (only the failing operation's scopes), recommended (those plus commonly paired scopes), extended (plus anticipated scopes). Common mistakes: publishing every scope in `scopes_supported`, wildcard scopes (`*`, `all`, `full-access`), and "Treating claimed scopes in token as sufficient without server-side authorization logic". https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md
55. Python SDK enforcement: `required_scopes` is checked on every request; a token missing one gets a 403 challenge (tutorial: "A token without one of `required_scopes` gets a `403` challenge"). For per-tool rules, `get_access_token()` returns the same `AccessToken` the verifier built; the SDK page calls reading `scopes` and refusing "the hook for per-tool rules". The SDK page does not show a per-tool 403 or step-up. The tutorial warns: "The SDK doesn't put `scope` in its challenges. After a `401`, clients find the scopes in `scopes_supported` instead. After a `403`, some clients request only the scopes they already have, so step-up authorization might not get the missing scope." https://modelcontextprotocol.io/docs/tutorials/security/authorization.md and https://py.sdk.modelcontextprotocol.io/run/authorization/
56. `tools/list` may vary by authorization: the set "MAY vary by the authorization presented on the request ... returning only the tools the caller's granted scopes permit", but MUST NOT vary per connection. Servers SHOULD return tools in deterministic order. https://modelcontextprotocol.io/specification/latest/server/tools

### Downstream token exchange / on-behalf-of (RFC 8693) (added 2026-11, deepening)
57. MCP rule: if your server calls another API it "must get a separate token for each of them" (tutorial), and token passthrough is "explicitly forbidden"; "MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server." Passthrough risks named: security control circumvention (rate limits and monitoring depend on audience), audit-trail loss, trust-boundary breakage, future-compatibility. https://modelcontextprotocol.io/docs/tutorials/security/authorization.md and https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md
58. The MCP pages I opened do not prescribe RFC 8693 for the server-to-downstream hop; the only MCP use of RFC 8693 I found is in the Enterprise-Managed Authorization extension (fact 63). RFC 8693 itself: `grant_type=urn:ietf:params:oauth:grant-type:token-exchange`; request parameters `subject_token` and `subject_token_type` (required; re-opened 2026-12-01, section 3 registers these identifiers: `urn:ietf:params:oauth:token-type:access_token` = an OAuth 2.0 access token issued by the given AS, also `refresh_token`, `id_token`, `saml1`, `saml2` and `jwt` under the same `urn:ietf:params:oauth:token-type:` prefix), `actor_token` and `actor_token_type` (type required only when actor token present), `requested_token_type`, `audience`, `resource`, `scope`; response has `access_token`, `issued_token_type` (required), `token_type`, `expires_in`; `invalid_target` error when a target cannot be served. Delegation keeps both identities visible (`act` claim names the actor, nested `act` records history); impersonation treats A as B. `may_act` claim states who may become the actor. https://www.rfc-editor.org/rfc/rfc8693.html
59. Confused deputy for OAuth-proxy MCP servers: attack needs a static client ID at a third-party AS, DCR for MCP clients, a consent cookie, and no per-client consent. Required protections include a per-user registry of approved `client_id`s checked before the third-party flow, a consent page naming the client and showing scopes and `redirect_uri`, CSRF protection, anti-framing (`frame-ancestors` or `X-Frame-Options: DENY`), cookies with `__Host-` prefix and `Secure`, `HttpOnly`, `SameSite=Lax`, exact `redirect_uri` match, single-use short-lived `state` set only after consent. https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md
60. State handle hijacking (2026-07-28, no sessions): servers MUST NOT treat possession of a state handle as authentication, SHOULD use secure random handles and bind them server-side to the verified-token user (e.g. key `<user_id>:<handle>`). https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md

### Client credentials and enterprise-managed authorization extensions (added 2026-11, deepening)
61. Authorization extensions are Optional, Additive, Composable, Versioned independently; list lives in the `modelcontextprotocol/ext-auth` repository. Two exist: OAuth Client Credentials and Enterprise-Managed Authorization. Both "are never active by default" and need client support. Clients declare them in `extensions` inside `io.modelcontextprotocol/clientCapabilities` in each request's `_meta`; servers advertise them in `server/discover` capabilities. https://modelcontextprotocol.io/extensions/auth/overview.md and https://modelcontextprotocol.io/specification/latest/basic/authorization
62. OAuth Client Credentials extension `io.modelcontextprotocol/oauth-client-credentials`: machine-to-machine (daemons, CI/CD, server-to-server, no browser). Two credential forms: JWT bearer assertions (RFC 7523, recommended) via `client_assertion_type=urn:ietf:params:oauth:client-assertion-type:jwt-bearer` and `client_assertion=<signed JWT>`, or `client_id` + `client_secret`; token request includes `grant_type=client_credentials` and `resource=<MCP server URI>`. Assertion claims (re-opened 2026-12-01): the page says "The JWT assertion typically includes:" `iss` (client ID), `sub` (client ID), `aud` ("Authorization server issuer identifier (the `issuer` value from its metadata), as the only value"; RFC 10070 "disallows the token endpoint URL, which RFC 7523 permitted"), `exp` (expiration time), `iat` (issued-at time). Only the `aud` line is worded as a firm rule; the other claims are listed as typical. The page links the normative spec (`modelcontextprotocol/ext-auth`, `specification/stable/oauth-client-credentials/2026-07-28/oauth-client-credentials.mdx`), which was NOT opened, so whether `exp`/`iat`/`iss`/`sub` are mandatory is unverified. Treating them as hard failures in a lab check is the course's strict reading. Warning: client secrets are "long-lived credentials"; use a secrets manager, rotate, scope minimally, prefer JWT assertions. Server duties: validate JWT signature and claims via JWKS, check scopes, optionally advertise in `server/discover`. https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials.md
63. Enterprise-Managed Authorization extension `io.modelcontextprotocol/enterprise-managed-authorization` (SEP-990): the enterprise IdP decides access. Client logs the user in with the IdP, keeps the identity assertion (OIDC ID token or SAML), exchanges it at the IdP (RFC 8693 token exchange, `requested_token_type=urn:ietf:params:oauth:token-type:id-jag`, `subject_token`, `subject_token_type`, `audience` = MCP AS issuer, optional `resource`) for an Identity Assertion JWT Authorization Grant (ID-JAG), then presents it to the MCP AS with grant `urn:ietf:params:oauth:grant-type:jwt-bearer` ("Do not redirect the user to the MCP Authorization Server's authorization endpoint"). The MCP AS validates the ID-JAG (JWKS signature, audience, issuer, expiry), maps claims, and links accounts by subject claim first, email second. ID-JAG is an IETF draft (`draft-ietf-oauth-identity-assertion-authz-grant`); vendors track different revisions. Keycloak accepts ID-JAGs only experimentally (26.7.0+, feature `identity-assertion-jwt`, draft revision 01). https://modelcontextprotocol.io/extensions/auth/enterprise-managed-authorization.md
64. Python SDK client classes for the client-credentials extension (docs sample): `ClientCredentialsOAuthProvider(server_url=, storage=, client_id=, client_secret=, scope=, issuer=)` and `PrivateKeyJWTOAuthProvider(server_url=, storage=, client_id=, assertion_provider=, scope=, issuer=)` with `SignedJWTParameters(issuer=, subject=, signing_key=, signing_algorithm="RS256", lifetime_seconds=300)` and `.create_assertion_provider()`, all from `mcp.client.auth.extensions.client_credentials`; the provider is passed as `httpx2.AsyncClient(auth=provider)`. The `issuer=` pin makes the client refuse to send credentials to any other AS. The storage class implements `get_tokens`, `set_tokens`, `get_client_info`, `set_client_info` (types from `mcp.shared.auth`). https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials.md

### private_key_jwt and token_endpoint_auth_method (added 2026-11, deepening)
65. `token_endpoint_auth_method` is the client-metadata field saying how the client authenticates at the token endpoint. The MCP CIMD example sets `"token_endpoint_auth_method": "none"` (public client, relies on PKCE). The tutorial's example AS metadata has `"token_endpoint_auth_methods_supported": ["none"]` and says the AS "must accept" public clients, since many MCP clients have no secret. https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md and https://modelcontextprotocol.io/docs/tutorials/security/authorization.md
66. `private_key_jwt`: MCP says "Clients MAY use `private_key_jwt` for client authentication (e.g., for requests to the token endpoint) with appropriate JWKS configuration as described in Section 6.2 of Client ID Metadata Document". The registration page gives no further detail on `private_key_jwt` or on `jwks`/`jwks_uri`; the section 6.2 draft text was not opened. The client-credentials extension (fact 62) is where signed assertions are shown in practice. https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md

### TLS termination, reverse proxy, CORS (added 2026-11, deepening)
67. Python SDK on deploy page: behind a real hostname every request fails until you pass `transport_security=`: `421 Misdirected Request` ("Invalid Host header") for a bad Host and `403 Forbidden` ("Invalid Origin header") for a bad Origin; the 421 is a plain-text HTTP response, not a JSON-RPC error, and the rejected host appears only in the server log. Fix: `TransportSecuritySettings(allowed_hosts=["mcp.example.com", "mcp.example.com:*"], allowed_origins=["https://app.example.com"])` then `app = mcp.streamable_http_app(transport_security=security)`. Entries are exact strings; `:*` matches any port. Behind a proxy that controls Host: `TransportSecuritySettings(enable_dns_rebinding_protection=False)`. Passing a non-localhost `host=` "only stops the localhost default from arming the protection" (it does not allow-list the host). https://py.sdk.modelcontextprotocol.io/run/deploy/
68. TLS-terminating proxy: run `uvicorn server:app --proxy-headers --forwarded-allow-ips='<proxy address>'` (env form `FORWARDED_ALLOW_IPS`; `*` trusts every hop). Without it, redirects such as `/mcp` to `/mcp/` point at `http://` and the Python client refuses with "MCPError: Redirect to http://mcp.example.com/mcp/ not followed: it would downgrade this HTTPS endpoint to plain HTTP." The tutorial says clients must reach the server over HTTPS, so put the plain-HTTP example behind a reverse proxy or load balancer "that terminates TLS and keeps the original `Host` header". https://py.sdk.modelcontextprotocol.io/run/deploy/ and https://modelcontextprotocol.io/docs/tutorials/security/authorization.md
69. Scaling: `mcp.run("streamable-http")` starts exactly one uvicorn process; no `workers=`; use `streamable_http_app()` with `uvicorn server:app --workers 4`. 2026-07-28 clients have no session so any worker works; for 2025-11-25 and earlier, sessions live in one worker's memory and need sticky sessions (otherwise `404` "Session not found"). TLS, timeouts, graceful shutdown and connection limits belong to your ASGI server. `@mcp.custom_route("/health", methods=["GET"])` is never authenticated. https://py.sdk.modelcontextprotocol.io/run/deploy/
70. CORS (Python SDK "Add to an existing app"): add Starlette `CORSMiddleware` through `middleware=[Middleware(CORSMiddleware, ...)]`; `allow_origins` is your decision and must be mirrored in `allowed_origins=` of the transport security settings ("an origin the transport doesn't trust gets a `403`" even after a clean preflight); `allow_methods` `"GET", "POST", "DELETE"`; `allow_headers` is "the half everyone forgets" (`Content-Type` and `Mcp-*` headers trigger preflight; `["*"]` also works); `expose_headers=["Mcp-Session-Id"]` is the read half (legacy sessions). The 2026-07-28 tutorial adds: "Accepting an origin doesn't enable CORS. Clients that run in a browser also need CORS middleware that answers preflight requests before authentication and exposes the `WWW-Authenticate` header." The SDK page does not mention exposing `WWW-Authenticate`; that statement is from the tutorial only. https://py.sdk.modelcontextprotocol.io/run/asgi/ and https://modelcontextprotocol.io/docs/tutorials/security/authorization.md
71. Mounting: the built-in lifespan of the returned app does not run when mounted; the host app must enter `mcp.session_manager.run()` in its lifespan or the first request fails with `RuntimeError: Task group is not initialized. Make sure to use run().` `Mount("/", ...)` with default `/mcp` keeps the endpoint at `/mcp`; routes of your own must precede it. Custom routes are "never authenticated". https://py.sdk.modelcontextprotocol.io/run/asgi/
72. The tutorial's "Deploying Beyond Localhost": use the exact `https` URL clients connect to as PRM `resource` and expected audience; Python: "Pass `host` and a `TransportSecuritySettings` object as `transport_security` to `mcp.run`" (form: `mcp.run(transport="streamable-http", host=..., transport_security=TransportSecuritySettings(...))`; the page's own sentence is prose, the call shape is assembled from it and the page's `mcp.run(transport="streamable-http", port=3000)` example; the deploy page (fact 67) instead passes the same object to `mcp.streamable_http_app(transport_security=...)`) ("The SDK checks neither header if you change `host` and leave this out", re-opened 2026-12-01); import path (tutorial, re-opened 2026-12-01: "Import the class from `mcp.server.transport_security`"), so `from mcp.server.transport_security import TransportSecuritySettings`, then set `allowed_hosts` and `allowed_origins`; `streamable_http_path` sets the route. `/.well-known/oauth-protected-resource/mcp` is served by the SDK. Troubleshooting from the page: refused `Host` gives `421` in the Python SDK; every token 401 means check `iss` equals `ISSUER` exactly, `aud` equals the expected audience, and clock agreement; every token 403 means `scope` claim lacks `mcp:tools` (some AS use `scp` or an array). https://modelcontextprotocol.io/docs/tutorials/security/authorization.md

### Fix-round additions (2026-12-01)
77. Tutorial, C# tab (re-opened 2026-12-01): "A failed `[Authorize]` check on a tool returns a JSON-RPC error and no `403` challenge, so clients can't start step-up authorization from it." This is stated for the C# SDK only. The Python tab says nothing about tool errors; its warning is a different point (the SDK puts no `scope` in its challenges, fact 55). A Python tool error being the same kind of result is the content team's reading, not a documented statement. https://modelcontextprotocol.io/docs/tutorials/security/authorization.md
78. Keycloak getting-started guide (re-opened 2026-12-01), with the container kept running: realm: Admin Console `http://localhost:8080/admin` > "Manage realms" > "Create realm", "Realm name" `myrealm`, "Create". User: confirm current realm, "Users" > "Create new user", Username `myuser`, any First/Last name, "Create", then "Credentials" > "Set password" with "Temporary" toggled "Off". Client: current realm > "Clients" > "Create client", Client type `OpenID Connect`, Client ID `myclient`, "Next", confirm "Standard flow" enabled, "Next", under "Login settings" set Valid redirect URIs and Web origins (the page uses `https://www.keycloak.org/app/*` and `https://www.keycloak.org` for its own test app), "Save". Account Console `http://localhost:8080/realms/myrealm/account`. The page shows NO issuer URL and says nothing about MCP, public clients, PKCE or loopback redirects; the realm path `/realms/myrealm` is the only URL pattern it gives, so the issuer form `http://localhost:8080/realms/myrealm` is an inference not stated by it. For Inspector the tutorial says to "register the redirect URI and use `--client-id`" for a pre-registered client, with Inspector's default CLI redirect `http://127.0.0.1:6276/oauth/callback`, and that `--client-metadata-url` needs a document you host which the AS "must be able to fetch" (so CIMD needs a public HTTPS host; the pre-registered route does not). https://www.keycloak.org/getting-started/getting-started-docker and https://modelcontextprotocol.io/docs/tutorials/security/authorization.md
79. Offline code-check run, 2026-11-27 (mcp 2.3.0, Python 3.12.13, pyjwt 2.15.1; server on 127.0.0.1:8030; details in `code-check.md` in this folder): lab step 18 probe, read-token call to a per-tool `notes:write` rule returned HTTP 200 with a tool error (`isError: true`) whose text was "Error executing tool delete_note"; it did NOT mention `notes:write`; the `ValueError` text appeared only in the server log. The write-token body contained `deleted n1`. Of 17 Python blocks: 12 ran as written (11 pass, 1 fail: this one), 1 ran joined with a companion block (pass), 4 were only py_compile-checked (live AS, fragments, excerpt). Nothing was run against a real AS or Keycloak. Source: the team's own run, not a doc. code-check.md
80. Plain-HTTP authorization server: the spec says all AS endpoints MUST be HTTPS (fact 17). The tutorial's only dev-mode relaxation seen is C#-specific (`options.RequireHttpsMetadata = false` "Do this only in development"). Whether Inspector or the Python SDK accept an `http://localhost` issuer was not found in any page opened; not verified. https://modelcontextprotocol.io/docs/tutorials/security/authorization.md

### Rate limiting the HTTP endpoint (added 2026-11, deepening)
73. The spec's tools page says servers "MUST" validate all tool inputs, implement proper access controls, "Rate limit tool invocations" and sanitize tool outputs; clients SHOULD implement timeouts and log tool usage. It gives no mechanism, header or status code for rate limiting. https://modelcontextprotocol.io/specification/latest/server/tools
74. The authorization tutorial lists "You want to rate-limit or track usage per user" as a reason to use authorization, and says to restrict open DCR "with controls such as trusted hosts and rate limits". Python SDK pages I opened (authorization, deploy, ASGI) contain no rate-limiting feature; the deploy page says production settings (timeouts, connection limits) belong to your ASGI server. Any limiter is therefore your own code or a proxy (see section 7). https://modelcontextprotocol.io/docs/tutorials/security/authorization.md and https://py.sdk.modelcontextprotocol.io/run/deploy/

### Full OAuth flow, step by step with real messages (added 2026-11, deepening)
75. Tutorial walk-through with sample payloads. (1) No token: `HTTP/1.1 401 Unauthorized` with `WWW-Authenticate: Bearer resource_metadata="https://your-server.com/.well-known/oauth-protected-resource/mcp", scope="mcp:tools"`. (2) PRM document: `{"resource": "https://your-server.com/mcp", "authorization_servers": ["https://auth.your-server.com"], "scopes_supported": ["mcp:tools"]}`; clients must not use a document whose `resource` does not match (RFC 9728 3.3). (3) AS metadata fields: `issuer`, `authorization_endpoint`, `token_endpoint`, `jwks_uri`, `response_types_supported`, `grant_types_supported`, `token_endpoint_auth_methods_supported`, `code_challenge_methods_supported`, `client_id_metadata_document_supported`, `authorization_response_iss_parameter_supported`; client must check `issuer` equals the issuer used to build the URL and that `code_challenge_methods_supported` exists. (5) Authorization request: `GET /authorize?response_type=code&client_id=<CIMD URL>&redirect_uri=http://127.0.0.1:8090/callback&scope=mcp:tools&resource=https://your-server.com/mcp&code_challenge=...&code_challenge_method=S256&state=...` (URL-encoded in the page). Token response: `{"access_token": "...", "token_type": "Bearer", "expires_in": 3600, "scope": "mcp:tools"}`. Client discards a response whose `state` is missing or different. (6) Every MCP request carries `Authorization: Bearer ...`; valid token with missing scope gets 403 with `insufficient_scope`. https://modelcontextprotocol.io/docs/tutorials/security/authorization.md
76. Tutorial's test commands: `curl -i -X POST http://localhost:3000/mcp` should print a 401 with `WWW-Authenticate`; `curl http://localhost:3000/.well-known/oauth-protected-resource/mcp` should print the PRM document. Full flow with Inspector: `npx @modelcontextprotocol/inspector --cli http://localhost:3000/mcp --transport http --protocol-era modern --client-metadata-url https://app.example.com/oauth/client-metadata.json --method tools/call --tool-name add --tool-arg a=2 b=3` (`--protocol-era modern` = 2026-07-28). Inspector default redirect URI `http://127.0.0.1:6276/oauth/callback`; `--client-id` (and `--client-secret`) for a pre-registered client; `--relogin` discards stored tokens. Common issue: Inspector prints `auth_required` after a successful login when the server refused the new token (same message for 401 and 403), so re-test with `curl -i -X POST http://localhost:3000/mcp -H "Content-Type: application/json" -H "Authorization: Bearer <token>"`. https://modelcontextprotocol.io/docs/tutorials/security/authorization.md

(Also carried over, see section 7: `hmac.compare_digest` doc https://docs.python.org/3/library/hmac.html says it "uses an approach designed to prevent timing analysis by avoiding content-based short circuiting behaviour"; length-differing inputs may leak type and length.)

## 2. Setup facts

- Install the SDK: `uv add "mcp[cli]"` or `pip install "mcp[cli]"`; package `mcp`. (carried over) https://py.sdk.modelcontextprotocol.io/get-started/installation/
- Python: PyPI says Requires Python >=3.10 (opened 2026-11-26); installation page said 3.11+ (carried over). Use 3.11+. https://pypi.org/project/mcp/
- Docs describe v2; v1 pin `mcp>=1.28,<2`; v2 renamed `FastMCP` to `MCPServer` (`from mcp.server import MCPServer`). (carried over) https://py.sdk.modelcontextprotocol.io/migration/
- Inspector needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+ and runs via `npx` with no install; `MCP_AUTO_OPEN_ENABLED=false` stops the browser opening. https://modelcontextprotocol.io/docs/tools/inspector
- No model call and no cloud account is needed for the refusal demo (127.0.0.1 server, static token list, curl or the 1.5 client). The lab's steps 13-16 use no authorization server. A free local one (Keycloak, Experimental for MCP) is used in optional step 24 (facts 42-45, 78). Tokens must come from an environment variable (topic 1.6).
- Claude Code installed already (5.2/3.1). https://code.claude.com/docs/en/mcp

### Setup facts added 2026-11 (deepening)
- Real AS lab: Docker plus `docker run -p 127.0.0.1:8080:8080 -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin quay.io/keycloak/keycloak:26.8.2 start-dev`; console `http://localhost:8080/admin`. Free, local, no account. https://www.keycloak.org/getting-started/getting-started-docker . MCP features are Experimental and need `--features=cimd,resource-indicators` (https://www.keycloak.org/securing-apps/mcp-authz-server); how to combine with `start-dev` is not shown on either page. Realm, user and client creation: fact 78.
- JWT verifier install: `pip install "mcp>=2.2" "httpx2>=2.5" "pyjwt[crypto]>=2.14"`. https://modelcontextprotocol.io/docs/tutorials/security/authorization.md
- Edit these constants before running the tutorial server: `ISSUER` (exact `issuer` from AS metadata), `METADATA_URL`, algorithm `RS256`, scope `mcp:tools`, audience = `MCP_SERVER_URL` (`http://localhost:3000/mcp`). If the issuer has a path (`https://auth.example.com/tenant1`) the RFC 8414 URL is `https://auth.example.com/.well-known/oauth-authorization-server/tenant1`. The Python example exits at startup if the AS is unreachable. https://modelcontextprotocol.io/docs/tutorials/security/authorization.md
- Client credentials extension sample needs `pip install mcp` plus a PEM private key (`private_key.pem`) for the JWT variant. https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials.md
- Reverse proxy lab: `uvicorn server:app --proxy-headers --forwarded-allow-ips='<proxy address>'`. https://py.sdk.modelcontextprotocol.io/run/deploy/

## 3. Reference code

### A. Token-protected server (Python SDK v2)
Source: https://py.sdk.modelcontextprotocol.io/run/authorization/ (re-opened 2026-11-26)
```python
from pydantic import AnyHttpUrl

from mcp.server import MCPServer
from mcp.server.auth.middleware.auth_context import get_access_token
from mcp.server.auth.provider import AccessToken, TokenVerifier
from mcp.server.auth.settings import AuthSettings

RESOURCE = "http://127.0.0.1:8000/mcp"

KNOWN_TOKENS = {
    "alice-token": AccessToken(token="alice-token", client_id="alice", scopes=["notes:read"], resource=RESOURCE),
}

class StaticTokenVerifier(TokenVerifier):
    async def verify_token(self, token: str) -> AccessToken | None:
        return KNOWN_TOKENS.get(token)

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
```
Unchanged. (Run line `mcp.run(transport="streamable-http")` is described on the page but is not in this block.)

### B. Client ID Metadata Document (added 2026-11)
Source: https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md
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
Unchanged. The AS advertises support with `{"client_id_metadata_document_supported": true}` in its metadata.

### C. Inspector against a remote server (added 2026-11)
Source: https://modelcontextprotocol.io/docs/tools/inspector and https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/authorization.md
```bash
npx @modelcontextprotocol/inspector --server-url https://api.example.com/mcp --transport http
# CI, no browser:
mcp-inspector --cli "$URL" --transport http --stored-auth-only --method tools/list
```
Unchanged (two separate snippets joined; the `# CI` comment is added by me).

### D. JWT/JWKS token verifier (added 2026-11, deepening)
Source: https://modelcontextprotocol.io/docs/tutorials/security/authorization.md (Python tab)
```python
import asyncio

import httpx2
import jwt

from mcp.server import MCPServer
from mcp.server.auth.provider import AccessToken, TokenVerifier
from mcp.server.auth.settings import AuthSettings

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
Changed from the original: removed the original's code comments (to save space); logic and names unchanged. Not run.

### E. Client Credentials with a signed JWT assertion (added 2026-11, deepening)
Source: https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials.md (Python tab, "Using a JWT private key")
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
Changed from the original: excerpt only. Imports (`asyncio`, `Path`, `httpx2`, `Client`, `PrivateKeyJWTOAuthProvider`, `SignedJWTParameters` from `mcp.client.auth.extensions.client_credentials`, `streamable_http_client`, the `InMemoryTokenStorage` class) and the `main()` wrapper omitted; the original prints `[t.name for t in tools.tools]` after the call, which I dropped. Not run.

### F. Insufficient-scope challenge and 401 challenge (added 2026-11, deepening)
Source: https://modelcontextprotocol.io/specification/latest/basic/authorization
```http
HTTP/1.1 403 Forbidden
WWW-Authenticate: Bearer error="insufficient_scope",
                         scope="files:write",
                         resource_metadata="https://mcp.example.com/.well-known/oauth-protected-resource",
                         error_description="File write permission required for this operation"
```
Unchanged.

## 4. Versions (as of 2026-11-26)

- `mcp` (Python SDK) on PyPI: 2.3.0 released 2026-10-02 (stable); 2.0.0 stable released 2026-07-28 (2.0.0rc1 on 2026-07-27); latest 1.x is 1.30.0 (2026-09-07). Requires Python >=3.10. PyPI's extras are `cli` and `rich`; the page lists no `pyjwt` or `httpx2` dependency. https://pypi.org/project/mcp/ (release history re-opened 2026-11-26)
- MCP spec "latest" = revision 2026-07-28. https://modelcontextprotocol.io/specification/latest/changelog.md
- Authorization standards cited: OAuth 2.1 draft-ietf-oauth-v2-1-13; CIMD draft-ietf-oauth-client-id-metadata-document-00 (the "latest" pages cite -00; the "draft" authorization page cites -03); RFC 9728, 8414, 8707, 7591, 6750, 9207. https://modelcontextprotocol.io/specification/latest/basic/authorization
- Inspector: package `@modelcontextprotocol/inspector` (no version number shown on the page). https://modelcontextprotocol.io/docs/tools/inspector
- Claude Code: no version shown (carried over).
- Added 2026-11-27 (deepening): Keycloak image `quay.io/keycloak/keycloak:26.8.2` (https://www.keycloak.org/getting-started/getting-started-docker); Keycloak release lines listed Nightly, 26.8.2, 26.7.5, 26.6.4 (https://www.keycloak.org/securing-apps/mcp-authz-server); tutorial minimums `mcp>=2.2`, `httpx2>=2.5`, `pyjwt[crypto]>=2.14` and TypeScript `@modelcontextprotocol/server@^2.3.0`, `@modelcontextprotocol/express@^2.0.2`, C# `ModelContextProtocol.AspNetCore` 2.4.0 (https://modelcontextprotocol.io/docs/tutorials/security/authorization.md); auth extensions spec path `specification/stable/.../2026-07-28/` in `modelcontextprotocol/ext-auth` (https://modelcontextprotocol.io/extensions/auth/overview.md); RFC 10070 cited by the client-credentials page (not opened). PyPI `mcp` version list was not re-opened on 2026-11-27, the 2.3.0 line above is from 2026-11-26.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Rating |
|---|---|---|---|---|---|
| MCP spec: Authorization | https://modelcontextprotocol.io/specification/latest/basic/authorization | roles, flow, 401/403, scopes, `resource`, `iss`, step-up | 1.5 | 40 min | Essential |
| MCP spec: Client Registration | https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md | CIMD, pre-registration, DCR deprecation, priority order | spec Authorization | 20 min | Essential |
| MCP spec: Authorization Server Discovery | https://modelcontextprotocol.io/specification/latest/basic/authorization/authorization-server-discovery.md | PRM, well-known paths, AS metadata order | spec Authorization | 15 min | Essential |
| MCP spec: Authorization security considerations | https://modelcontextprotocol.io/specification/latest/basic/authorization/security-considerations.md | audience, PKCE, CIMD SSRF/localhost, passthrough | spec Authorization | 15 min | Optional |
| MCP docs: Inspector authorization | https://modelcontextprotocol.io/docs/2026-07-28/tools/inspector/authorization.md | OAuth in Inspector, flags, callbacks, CI | 5.3 | 20 min | Essential |
| Python SDK: Protecting a server with bearer tokens | https://py.sdk.modelcontextprotocol.io/run/authorization/ | `TokenVerifier`, `AuthSettings`, 401 behaviour | 5.3 | 25 min | Essential |
| MCP docs: Understanding Authorization in MCP (added 2026-11, deepening) | https://modelcontextprotocol.io/docs/tutorials/security/authorization.md | step-by-step flow, choosing an AS, JWT and introspection verifiers, deploying beyond localhost, testing, pitfalls | spec Authorization | 45 min | Essential |
| MCP docs: Security Best Practices (added 2026-11, deepening) | https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md | confused deputy, token passthrough, SSRF, scope minimization, state handles | spec Authorization | 40 min | Essential |
| MCP docs: Authorization Extensions overview, Client Credentials, Enterprise-Managed (added 2026-11, deepening) | https://modelcontextprotocol.io/extensions/auth/overview.md | M2M and enterprise IdP flows, ID-JAG, SDK providers | spec Authorization | 30 min | Optional |
| Keycloak: Integrating with MCP (added 2026-11, deepening) | https://www.keycloak.org/securing-apps/mcp-authz-server | local AS setup for MCP, CIMD and resource indicator flags | Docker | 25 min | Optional |
| Python SDK: Deploy and Add to an existing app (added 2026-11, deepening) | https://py.sdk.modelcontextprotocol.io/run/deploy/ and https://py.sdk.modelcontextprotocol.io/run/asgi/ | allowed hosts, 421/403, proxy headers, CORS, mounting | 5.3 | 20 min | Essential |
| RFC 8693 OAuth 2.0 Token Exchange (added 2026-11, deepening) | https://www.rfc-editor.org/rfc/rfc8693.html | token exchange parameters, delegation vs impersonation, `act`, `may_act` | 1.5 | 30 min | Optional |

(Also used: Streamable HTTP spec, changelog, deprecated registry, Inspector overview; URLs in the facts above. Also opened in the fix round: Python SDK client transports and migration pages, architecture, versioning, Claude Code MCP page; the 2026-07-28 security page https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/security-considerations.md is equivalent to the "latest" one for the facts used, so either URL is valid.)

Course references from curriculum/GAP_ANALYSIS.md (opened 2026-11-26; the survey files themselves were not opened, so these are as the gap analysis reports them): gap H2 (High, JD P1, R5, P4) names the evidence "L02-#1 'Understanding Authorization' and 'Security Best Practices', L02-#3 module 02, L05-#2 'Practical Guide for Secure MCP Server Development'". Section 7 lists as Essential companions: MCP docs "Authorization and Security Best Practices" via https://modelcontextprotocol.io/llms.txt (pages under /docs/2026-07-28/), and Anthropic Academy https://academy.claude.com/courses/introduction-to-model-context-protocol and https://academy.claude.com/courses/model-context-protocol-advanced-topics (the gap file notes L02 could not open these via Skilljar; L01 opened them). Section 4 sets build order 5.5, 5.8, 5.6, 5.7. I did not open the Academy pages.

## 6. Maturity

Established for serving over HTTP and sending a bearer token (standard HTTP and OAuth). Emerging for the MCP-specific authorization: it rests on an IETF draft (OAuth 2.1 -13), CIMD is itself an IETF draft (-00 or -03 depending on page), spec 2026-07-28 changed the transport and Python SDK v2 is months old. DCR is Deprecated (not yet removed); CIMD is the SHOULD-support path.

Added 2026-11 (deepening): JWT validation with JWKS, introspection, scope checks and a reverse proxy are Established web practice. Keycloak's MCP support is labelled Experimental by Keycloak itself. The two authorization extensions are Emerging (official, in the ext-auth repository, "stable" spec path, opt-in, client support varies); ID-JAG rests on an IETF draft. Token exchange for the downstream hop is Established as RFC 8693, but its use inside MCP servers is not documented by MCP (Experimental as an MCP pattern).

## 7. Team advice, not from the docs

- Teach the demo in three calls: no token gives 401, wrong token gives 401, good token gives 200; show the status and `WWW-Authenticate`. Write it as an automated test (feeds 5.7).
- A static token list is a learning prototype only. Production needs a real authorization server, JWT signature or introspection validation, short-lived tokens, HTTPS.
- The Python SDK page only covers the resource-server side; client registration (CIMD/DCR) is done by the client and AS. In the lab, explain CIMD and DCR by reading the spec and by watching the Inspector OAuth flow against a real remote server, since the learner's local server has no AS.
- Do not build new features on DCR; if a learner meets DCR in an older server, treat it as legacy and check for `client_id_metadata_document_supported` first.
- Read the demo token from an env var; compare with `hmac.compare_digest` (docs say "avoiding content-based short circuiting", not "constant time"); never log tokens.
- Plain HTTP on localhost is fine for the lab; any wider use needs TLS. Do not set `host="0.0.0.0"` just to "make it remote" (carried over from deploy page: it disables Host/Origin checks unless `transport_security` is set).
- Claude Code `--header` with no `--scope` flag: my inference from fact 40 is that the entry lands in local scope (`~/.claude.json`); verify with `claude mcp get <name>` before teaching it as documented.
- If 5.3 used SDK v1 (`FastMCP`), class names and `httpx` vs `httpx2` differ; v1 docs were not opened.

Added 2026-11 (deepening), my advice and inference, not documented:
- Per-tool scopes in Python: inside a tool, call `get_access_token()`, compare `token.scopes` to what the tool needs, and refuse by raising/returning a tool error. The docs only hint at this; I found no documented way in the Python SDK to send a 403 `insufficient_scope` challenge from inside a tool, and the tutorial says a failed per-tool check in the C# SDK returns a JSON-RPC error and no 403, so clients cannot start step-up from it (fact 77). A Python tool error is the same kind of result (content team's reading, not stated for Python). Teach it as "least privilege with a clear error", and demo real step-up only with `required_scopes` or a custom middleware.
- Rate limiting: no SDK or spec mechanism exists, so teach two layers: a reverse proxy or API gateway limit per client IP or per token, and an in-app counter keyed on `AccessToken.client_id` or `subject` (from the verified token, not a header). Return HTTP 429 with `Retry-After`; this status choice is mine, the MCP pages do not specify it.
- Keycloak lab: expect fiddly setup (client scope `mcp:tools`, audience mapper or `resource_url`, CIMD policy). Budget a full session, and keep the static-token demo as the fallback that satisfies the outcome. `start-dev` plus `--features=...` is my guess at how the flags combine; test it.
- For the downstream hop, use a separate credential for each API. If the downstream AS supports RFC 8693, exchange the validated inbound token for a downstream token with `audience` or `resource` set; this is my reading of "get a separate token" plus RFC 8693, not an MCP-documented recipe.
- Rate limits and JWKS: cache JWKS (PyJWKClient caches) and never fall back to "allow" if the JWKS fetch fails; return 5xx as the tutorial says.
- CORS only matters if a browser client connects; CLI, Inspector CLI and Claude Code do not use it. Skip it in the core lab and cover it as a reading item.

## 8. Could not verify

- Facts 28-29, the Python SDK run/deploy/installation pages and the hmac page were not re-opened; they come from the earlier brief. (Client transports, migration, Claude Code and security pages were re-opened in the fix round, facts 31-38.)
- `pyjwt[crypto]`: CORRECTED 2026-11-27. The migration page and PyPI still do not mention it, but the official authorization tutorial (https://modelcontextprotocol.io/docs/tutorials/security/authorization.md) installs `pyjwt[crypto]>=2.14` for its RS256 JWT verifier example (fact 46). It is a dependency of that example, not of the `mcp` package.
- Deepening round 2026-11-27 not verified: the `examples/servers/simple-auth/` introspection verifier file (named on the SDK page, not opened); CIMD draft section 6.2 on `private_key_jwt` and `jwks`; RFC 10070; the ext-auth repository specs themselves; the Identity assertion SDK page; any MCP-documented use of RFC 8693 for the server-to-downstream hop (none found); any documented rate-limiting feature or HTTP status for MCP over HTTP (none found); Keycloak `start-dev` combined with feature flags; a documented way to send a 403 `insufficient_scope` from a Python SDK tool; whether Anthropic made enterprise-managed auth generally available (a search summary cited a WorkOS post, not opened, so not used).
- Migration page: read in three passes (0-100000, 100000-200000, 200000-end); the reader summaries found no `pyjwt` text, but they are summaries, not a literal text search. Claude Code MCP page: facts 30, 36 and 37 were read in the first 100,000 of about 178,000 characters; the remainder (offset 100000 on, re-fetched in the fix round, 2026-11-26) was read through a summarising fetch, not a literal search, and no fact here depends on it except fact 39. The -32022 code is backed only by the versioning page (fact 35); the architecture page (fact 34) names no code.
- Inspector `secrets.json` detail comes from the overview page warning box, not the authorization page. The linked "Where secrets are stored" configuration page was not opened.
- Which CIMD draft version is current: the "latest" pages cite `-00`, the "draft" authorization page cites `-03`. I did not open the draft CIMD documents themselves.
- Inspector flag details beyond the authorization page (full configuration page) not opened; Inspector version not shown.
- Whether the Python SDK v2 client supports CIMD or DCR: the SDK authorization page does not mention it; client OAuth pages were not opened.
- Python minimum: PyPI says >=3.10, installation page said 3.11+.
- Reference code samples are copied from docs and were not run by the research step. The team's offline code check (fact 79) ran some lesson/lab blocks; nothing was run against a real authorization server.
- 2026-12-01: Keycloak issuer URL form for a realm (not shown on the getting-started page); whether Inspector or the Python SDK accept a plain-HTTP `http://localhost` issuer; the Keycloak client settings needed for a loopback redirect `http://127.0.0.1:6276/oauth/callback` and a public client (the getting-started page shows only its own test-app redirect URI). The CORS `expose_headers` of `WWW-Authenticate` is from the tutorial only (fact 70).
