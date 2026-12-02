# Cheat sheet 5.6 — Remote MCP servers and authentication

**What it is:** run an MCP server over Streamable HTTP, require `Authorization: Bearer <token>` on every request, and refuse bad callers with `401`. Your server is a resource server: it checks tokens, never issues them.

**Maturity:** Established = HTTP and bearer tokens. Emerging = the MCP-specific parts (spec 2026-07-28 transport, Python SDK v2, DCR deprecated, OAuth 2.1 is an IETF draft). Code is a learning prototype, "not run by the content team" (you verify it in the lab). Check names against your installed `mcp` version.

## 1. Key terms

| Term | Meaning |
|---|---|
| Streamable HTTP | Remote transport. One MCP endpoint (e.g. `/mcp`), each JSON-RPC message is one `POST` |
| Bearer token | Access token sent as `Authorization: Bearer <token>`; whoever holds it can use it |
| Resource server / client / AS | Your MCP server (checks tokens) / the MCP client (gets and sends token) / separate service that signs users in and issues tokens |
| Scope | Named permission on a token (`notes:read`). Valid token, missing scope: spec says `403`; the Python SDK tutorial says a token without a `required_scopes` entry gets a `403` challenge |
| Audience check | Server accepts only tokens issued for it; client sends `resource` (server URL) |
| No token passthrough | Never forward the client's token to another API; use a separate token |
| PRM (RFC 9728) | Protected Resource Metadata: server document listing `authorization_servers` |
| Issuer | Identifying URL of an authorization server |
| PKCE | Client makes a verifier/challenge pair so only the original requester can redeem the code (`S256`) |
| CIMD | Client ID Metadata Document: `client_id` is an `https` URL to a JSON doc the client hosts. Preferred |
| Pre-registration | Client already has a relationship with the AS. Current |
| DCR | Dynamic Client Registration. **Deprecated** (not removed) |
| DNS rebinding | Attack where a web page reaches your local server; blocked by `Origin`/`Host` checks |
| JWT / JWKS | Signed token / the AS's public keys (`jwks_uri` in AS metadata) used to check the signature |
| Introspection (RFC 7662) | Ask the AS (`introspection_endpoint`) if an opaque token is `active`; check `aud`, `scope`, `exp` |
| Step-up | Client re-authorizes with union of old + challenge scopes after `403 insufficient_scope`; retry only a few times |
| RFC 8693 | Token exchange (`grant_type=urn:ietf:params:oauth:grant-type:token-exchange`); MCP does not prescribe it for the downstream hop |
| `token_endpoint_auth_method` | How a client proves itself at the token endpoint; `none` = public client (PKCE) |
| `private_key_jwt` | Client signs a JWT instead of sending a secret; MCP gives one sentence (CIMD draft 6.2 not verified) |
| Auth extensions | Opt-in, never default: client credentials (M2M) and enterprise-managed (ID-JAG) |

## 2. How it works

One request to a protected server:

1. Client `POST`s one JSON-RPC message to the MCP endpoint with `Accept`, `MCP-Protocol-Version`, `Mcp-Method` headers.
2. Server validates `Origin` (bad = `403`). SDK also checks `Host` (bad = `421`).
3. Server looks for `Authorization: Bearer <token>`. Missing = `401`.
4. Token goes to your `TokenVerifier.verify_token`. Returns `AccessToken` or `None`. `None` = `401` + `WWW-Authenticate`, no tool runs.
5. SDK applies `required_scopes` and `validate_token_resource=True` (audience check).
6. Tool runs; `get_access_token()` tells it who is calling. Reply is `application/json` or `text/event-stream`.
7. Next request repeats from step 1. No session, no "log in once".

Full OAuth flow (a real client; your server only does the 401 and the metadata, plus the final token check):

```text
no token -> 401 + WWW-Authenticate(resource_metadata) -> GET PRM (authorization_servers)
-> GET AS metadata -> identify client (CIMD / pre-registered / DCR)
-> browser auth request (PKCE, resource) -> redirect code + iss -> validate iss
-> token request (code_verifier, resource) -> request + Bearer token
```

Client picks identity in this order: pre-registered, CIMD (if `client_id_metadata_document_supported`), DCR (if `registration_endpoint`), ask the user.

## 3. Syntax and commands

Server (`server.py`):

```python
mcp = MCPServer("Notes", token_verifier=StaticTokenVerifier(),
    auth=AuthSettings(issuer_url=AnyHttpUrl("https://auth.example.com"),
        resource_server_url=AnyHttpUrl(RESOURCE),
        required_scopes=["notes:read"], validate_token_resource=True))
mcp.run(transport="streamable-http")   # http://127.0.0.1:8000/mcp
```

```python
async def verify_token(self, token: str) -> AccessToken | None:
    if not hmac.compare_digest(token.encode(), DEMO_TOKEN.encode()): return None
    return AccessToken(token=token, client_id="alice", scopes=["notes:read"], resource=RESOURCE)
```

Raw refusal check (`refusal_demo.py`): headers every POST needs.

```python
BASE_HEADERS = {"Accept": "application/json, text/event-stream",
    "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "tools/list"}
headers["Authorization"] = f"Bearer {token}"
r = httpx.post(URL, json=BODY, headers=headers, timeout=10.0)
```

SDK client (token goes on the HTTP client, not on `streamable_http_client`):

```python
async with httpx2.AsyncClient(headers={"Authorization": f"Bearer {token}"},
        timeout=httpx2.Timeout(30.0, read=300.0)) as http_client:
    transport = streamable_http_client("http://localhost:8000/mcp", http_client=http_client)
    async with Client(transport) as client: ...
```

Secure host settings, multi-worker, Claude Code:

```text
from mcp.server.transport_security import TransportSecuritySettings
TransportSecuritySettings(allowed_hosts=..., allowed_origins=...)  -> mcp.streamable_http_app(transport_security=...)
uvicorn server:app --workers 4   (behind proxy: --proxy-headers --forwarded-allow-ips='<proxy address>')
claude mcp add --transport http notes http://127.0.0.1:8000/mcp --header "Authorization: Bearer <your token>"
.mcp.json: "type": "http", "url": ..., "headers": {"Authorization": "Bearer ${NOTES_DEMO_TOKEN}"}
claude mcp login <name>  |  claude mcp logout <name>  |  /mcp (status)
```

Inspector:

```bash
npx @modelcontextprotocol/inspector --server-url https://api.example.com/mcp --transport http
mcp-inspector --cli "$URL" --transport http --stored-auth-only --method tools/list   # CI
```

Inspector flags: `--client-id` / `--client-secret` (pre-registered), `--client-metadata-url` (CIMD), `--callback-url` or `MCP_OAUTH_CALLBACK_URL` (loopback only), `--use-stored-auth`, `--list-stored-auth` (with `--cli`), `--relogin`, `MCP_AUTO_OPEN_ENABLED=false`.

Demo secret: `export NOTES_DEMO_TOKEN="any-long-random-string-you-make-up"`.

Real JWT verifier (tutorial; `pip install "mcp>=2.2" "httpx2>=2.5" "pyjwt[crypto]>=2.14"`):

```python
jwt.decode(token, signing_key, algorithms=["RS256"], issuer=ISSUER,
           audience=MCP_SERVER_URL, leeway=30, options={"require": ["exp"]})
# signing_key via await asyncio.to_thread(jwks_client.get_signing_key_from_jwt, token)
# except jwt.PyJWKClientConnectionError: raise   -> 5xx (outage)
# except jwt.PyJWTError: return None             -> 401
AuthSettings.model_validate({"issuer_url": ISSUER, "resource_server_url": MCP_SERVER_URL,
    "required_scopes": ["mcp:tools"], "validate_token_resource": True})  # not AnyHttpUrl (adds "/")
```

Scope challenges and per-tool check:

```text
403 + WWW-Authenticate: Bearer error="insufficient_scope", scope="files:write", resource_metadata="..."
get_access_token().scopes   # per-tool rule; raises a tool error, NOT a 403 (tutorial: in C#, a failed per-tool check returns a JSON-RPC error and no 403; Python is the same kind of result, content team's reading); HTTP stays 200 and the client may see only a generic "Error executing tool ..." (offline run 2026-11-27, mcp 2.3.0): read the server log
```

Real AS lab (Keycloak, Experimental): `docker run -p 127.0.0.1:8080:8080 -e KC_BOOTSTRAP_ADMIN_USERNAME=admin -e KC_BOOTSTRAP_ADMIN_PASSWORD=admin quay.io/keycloak/keycloak:26.8.2 start-dev`; MCP flags `--features=cimd,resource-indicators` (shown with `start`; combining with `start-dev` untested). Scope `mcp:tools` + `Audience` mapper (server URL), or `resource_url` attribute. Keycloak does not serve PRM; your server does. Local lab: keep the container running, create realm `myrealm`, user, and client `myclient` with redirect `http://127.0.0.1:6276/oauth/callback`, then Inspector `--client-id myclient` (CIMD needs a public HTTPS host). Issuer form `http://localhost:8080/realms/myrealm` is an inference (copy the real `issuer`); plain-HTTP AS vs the spec's HTTPS rule: not verified.

Tests: `curl -i -X POST http://localhost:3000/mcp` (401 + header); `curl http://localhost:3000/.well-known/oauth-protected-resource/mcp`; `npx @modelcontextprotocol/inspector --cli http://localhost:3000/mcp --transport http --protocol-era modern --client-metadata-url <url> --method tools/call --tool-name add --tool-arg a=2 b=3`. Inspector `auth_required` after login = server refused the token (401 and 403 look the same): re-test with curl.

Client credentials (M2M, `io.modelcontextprotocol/oauth-client-credentials`): `PrivateKeyJWTOAuthProvider(server_url=, storage=, client_id=, assertion_provider=SignedJWTParameters(...).create_assertion_provider(), scope=, issuer=)` as `httpx2.AsyncClient(auth=provider)`; assertion `iss`=`sub`=client ID, `aud`=AS issuer only, `exp`, `iat`. `issuer=` pin stops credentials going to another AS.

Deploy: `TransportSecuritySettings(allowed_hosts=["mcp.example.com", "mcp.example.com:*"], allowed_origins=[...])`; proxy: `uvicorn server:app --proxy-headers --forwarded-allow-ips='<proxy>'`; mounted app needs `mcp.session_manager.run()` in lifespan; `custom_route("/health")` is never authenticated. CORS (browser clients only): middleware answers preflight before auth, mirror origins in `allowed_origins`, expose `WWW-Authenticate`.

## 4. Decision rules

- Use **stdio** when one person uses it on one machine; not when others must reach it (stdio takes credentials from the environment and skips HTTP auth).
- Use **a static token** only for local demos on `127.0.0.1`; not for production (never expires, shared, identifies no one).
- Use **CIMD** for a client with no prior AS relationship; not DCR for new work (deprecated; keep it only for an AS that lacks CIMD).
- Use **pre-registration** when you already have a relationship with the AS.
- Use **`401`** for no valid token; **`403`** for a valid token with too little permission (or bad `Origin`).
- Use **`TransportSecuritySettings`** to serve under a real name; not just `host="0.0.0.0"` (a non-localhost host leaves every `Host`/`Origin` accepted).
- Use **`uvicorn` with `streamable_http_app`** for several workers; `mcp.run()` gives one process.
- Test refusal over **real HTTP**, never stdio or in-memory `Client(mcp)` (they skip authorization).
- Use Inspector `--stored-auth-only` in CI: it never starts OAuth and fails fast without a token.
- Use **JWT + JWKS** for signed tokens, **introspection** for opaque ones; never write your own validation. AS unreachable = `5xx`, never `401`, never allow.
- Use **one issuer**, **exact audience** (your server URL, not `api`), **access tokens only** (not ID tokens).
- Start with minimal scopes; list all needed scopes in one challenge; no wildcards; don't publish every scope.
- Downstream API: separate token per API, never passthrough. RFC 8693 exchange is a reasonable reading, not an MCP recipe (Experimental).
- Use **client credentials** (signed JWT preferred over secret) for daemons/CI; **enterprise-managed** when the company IdP decides.
- Rate limiting: not in MCP or the SDK. Proxy limit per IP/token plus counter on verified `client_id`; return `429` + `Retry-After` (our choice).

## 5. Common mistakes

- Only one of `token_verifier=` / `auth=` -> pass both (else `ValueError`).
- Testing auth over stdio / `Client(mcp)` -> use HTTP; stdio shows `"anonymous"`.
- Hardcoded token -> read from env; `${NOTES_DEMO_TOKEN}` in `.mcp.json`.
- Logging the token or headers -> log status and `client_id` at most.
- Token in the URL query string -> forbidden; use the `Authorization` header.
- `headers=` on `streamable_http_client` -> put headers on `httpx2.AsyncClient`, pass `http_client=`.
- No client timeout -> `httpx2` default is 5 s; set `Timeout(30.0, read=300.0)`.
- `validate_token_resource` omitted -> only a warning, behaves as `False`; set `True`.
- Raw request missing MCP headers -> `400` / `-32020`; send `Accept`, `MCP-Protocol-Version`, `Mcp-Method` (+ `Mcp-Name` for `tools/call`).
- Believing `claude mcp add` validated the token -> run `/mcp`.
- Unset `${VAR}` in `.mcp.json` -> sent as literal text, then `401`; set it before starting Claude Code.
- Forwarding the client's token upstream -> use a separate token.
- DCR first -> check `client_id_metadata_document_supported`, use CIMD.
- CIMD `client_id` not matching its URL, or no path / `http` -> exact `https` URL with a path; include `client_id`, `client_name`, `redirect_uris`.
- Reusing DCR / pre-registered credentials on another AS -> key by `issuer`, re-register.
- DCR without `application_type`, or no `iss` check -> set it (`native` CLI/desktop/localhost, `web` remote browser); validate a present `iss` before token request.
- Inspector `EADDRINUSE` / redirect rejected -> free the port or pass a loopback `--callback-url`; redirect URI must match registration exactly.
- No `audience=` in `jwt.decode` -> wrong-audience tokens pass (`validate_token_resource` does not read the token); keep it.
- `None` on JWKS outage -> re-raise `PyJWKClientConnectionError` (5xx).
- `AnyHttpUrl(ISSUER)` -> trailing slash, every token 401; use `model_validate`.
- Every token 403 -> `scope` claim lacks `mcp:tools` (some AS use `scp` or an array).
- Expecting step-up from a tool error -> SDK puts no `scope` in challenges; after 403 some clients ask only for held scopes.
- Behind proxy: `421`/`403`/redirect to `http://` -> `TransportSecuritySettings` + `--proxy-headers`.
- Mounted app `Task group is not initialized` -> `mcp.session_manager.run()` in host lifespan.
- Secrets in `/health` or logs -> custom routes are never authenticated; never log tokens.

## 6. Numbers and limits

| Fact | Source |
|---|---|
| Spec revision taught: `2026-07-28` (older 2025-03-26 to 2025-11-25 used `Mcp-Session-Id`) | transport spec |
| Python 3.11+ advised (PyPI says >=3.10; pages differ); `mcp` 2.3.0 latest when written (2026-10-02) | install page, PyPI |
| Defaults: host `127.0.0.1`, port `8000`, path `/mcp` | py-run |
| Default allowed `Host`: `127.0.0.1:<port>`, `localhost:<port>`, `[::1]:<port>` | py-deploy |
| `400` + `-32020` HeaderMismatch; `-32022` unsupported version; `421` bad Host; `405` for GET/DELETE | transport spec, py-deploy, versioning |
| `httpx2` default timeout 5 s | py-client |
| DCR kept at least 12 months; earliest removal: first revision on or after 2027-07-28 | deprecated registry |
| `validate_token_resource` default becomes `True` in SDK 3.0 | py-auth |
| Inspector callbacks: web `http://127.0.0.1:6274/oauth/callback`; CLI/TUI `:6276` (lesson section on Inspector; resources fact 26) | inspector auth |
| Inspector needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+ | inspector |
| SDK serves PRM at `/.well-known/oauth-protected-resource/mcp` | py-auth |
| Example `jwt.decode` leeway 30 s; JWKS client timeout 5 s | auth tutorial |
| Keycloak image `26.8.2`; MCP features Experimental; no minimum version named | Keycloak pages |
| Inspector defaults: web callback `:6274`, CLI `:6276`; `--protocol-era modern` = 2026-07-28 | auth tutorial |
| Client credentials assertion in example lives 300 s (`lifetime_seconds=300`) | client credentials ext. |

Unverified (per lesson): CIMD draft `-00` vs `-03`; SDK v2 client CIMD/DCR support; SDK status for a wrong `resource` (missing scope is documented as `403`); hand-written `200` is an expectation, not documented; `private_key_jwt` detail (CIMD draft 6.2); a documented `403 insufficient_scope` from a Python tool; MCP use of RFC 8693 downstream; any MCP rate-limit status; Keycloak `start-dev` + feature flags; `simple-auth` introspection file; RFC 10070.

## 7. Interview one-liners

- **No token reaches your server?** `401` with `WWW-Authenticate: Bearer ... resource_metadata=...`; no tool runs; token is checked on every request.
- **Valid token issued for another service?** Refuse: audience check. Client sends `resource`; set `validate_token_resource=True`; never pass the token through.
- **Review `host="0.0.0.0"`?** Switches off `Host`/`Origin` checks, adds no auth, plain HTTP. Use `TransportSecuritySettings`, a verifier, HTTPS; or stay on stdio.
- **How do you test refusal?** Real HTTP: no token and wrong token both `401` with header, plus a good-token case. In-memory or stdio proves nothing.
- **New client, unknown AS: how does it identify itself?** CIMD (https `client_id` URL to a hosted JSON doc); avoid new DCR work (deprecated, not removed). Then PKCE `S256`, `resource`, validate `iss`.

## 8. Links

- MCP spec: Authorization (Essential, 40 min): https://modelcontextprotocol.io/specification/latest/basic/authorization
- MCP spec: Client Registration (Essential, 20 min): https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md
- Python SDK: Protecting a server with bearer tokens (Essential, 25 min): https://py.sdk.modelcontextprotocol.io/run/authorization/

## 9. Quick self-check

- Which status for no valid token, and which header comes with it? (`401` + `WWW-Authenticate`)
- Which status for a bad `Origin`? A bad `Host` in the SDK? (`403`; `421`)
- Why must refusal be tested over real HTTP? (stdio and `Client(mcp)` skip authorization)
- Which settings go with `token_verifier=`? (`auth=AuthSettings(...)`, with `validate_token_resource=True`)
- Which client identity do you prefer for a new client, and which is deprecated? (CIMD; DCR)
- JWKS endpoint unreachable: `401` or `5xx`? (`5xx`; `401` makes users log in again)
- Valid token, missing scope: what should the server send? (`403` + `insufficient_scope` + all needed scopes)
- Why can't a tool forward the incoming token downstream? (audience, audit, trust boundary; get a separate token)
- Which extension for a CI job with no browser? (OAuth Client Credentials, signed JWT assertion preferred)
