# 5.6 Quiz — remote servers and authentication

19 questions, from easy to hard (questions 11 to 13 were added 2026-11 and cover OAuth 2.1, CIMD and DCR; questions 14 to 19 were added 2026-11 as part of the deepening and cover signed-token checks, scopes, the downstream hop, rate limiting, proxies and machine clients). Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 15 out of 19, with questions 6 to 19 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** In the Python SDK, which transport name do you pass to `mcp.run(...)` for a remote server? With no other settings, what is the full URL of the MCP endpoint?

**2. (easy)** Write the HTTP header a client uses to send a bearer token. How often must the client send it, and where must the token never be put?

**3. (easy)** Name the three OAuth roles. Which one does your protected MCP server play, and what does it never do?

**4. (easy)** True or false: "A request with no token gets `403 Forbidden`." Explain what `401` and `403` each mean in MCP authorization.

**5. (medium)** Your `verify_token` method receives a token it does not recognise. What does it return, and what does the SDK then send to the client? Name the status, the header and what the body holds. Does any tool run?

**6. (medium)** A colleague writes this test and says it proves the server refuses callers without a token. What is wrong with it?

```python
async def test_refuses_without_token():
    async with Client(mcp) as client:       # mcp is the protected MCPServer object
        result = await client.list_tools()
        assert result.tools
```

**7. (medium)** You send a hand-written `tools/call` request with a good token. Which headers must it carry besides `Authorization`? What does the spec say happens if `Mcp-Method` says `tools/list` while the body says `tools/call`?

**8. (medium)** What is wrong with this client code, what are the two fixes, and what would you see if you ran it?

```python
transport = streamable_http_client(
    "http://localhost:8000/mcp",
    headers={"Authorization": f"Bearer {token}"},
)
```

**9. (hard)** A server starts with an `MCPDeprecationWarning`. Later, a token that your company's authorization server issued for a different MCP server is accepted by this one. Explain the link between the two, name the rule being broken, and give the fix.

**10. (hard)** A teammate wants to share a server with the office. They change the run line to `mcp.run(transport="streamable-http", host="0.0.0.0")`, keep one static token in an environment variable, and serve over plain HTTP. List three separate problems, and say what a production setup uses for each.

**11. (medium) (added 2026-11)** An authorization server advertises both `"client_id_metadata_document_supported": true` and a `registration_endpoint`. A new client has no stored credentials. Which registration method does it use? Give the spec's full priority order. What does it mean that Dynamic Client Registration is "deprecated"?

**12. (medium) (added 2026-11)** A client's document is served at `https://app.example.com/client.json`. It reads `{"client_id": "https://app.example.com/client.json/", "redirect_uris": ["http://127.0.0.1:3000/callback"]}`. Name two rules it breaks, and say which side (client or authorization server) must enforce them.

**13. (hard) (added 2026-11)** (a) After the user signs in, the redirect carries a `code` and an `iss` that differs from the issuer the client recorded. What must the client do, what must it not do, and which spec revision made this a rule? (b) A client holds credentials from DCR with authorization server A. Your MCP server's Protected Resource Metadata now lists authorization server B. What must the client do, and why does a CIMD client not have this problem?

**14. (medium) (added 2026-11, deepening)** Your verifier uses `jwt.decode(token, signing_key, algorithms=["RS256"], issuer=ISSUER, audience=MCP_SERVER_URL, leeway=30, options={"require": ["exp"]})`. (a) Name what that one call checks. (b) The key endpoint is unreachable. What must the verifier do, which status does the server then send, and why not `401`? (c) What goes wrong if the two `except` clauses (`jwt.PyJWTError` and `jwt.PyJWKClientConnectionError`) are in the wrong order?

**15. (medium) (added 2026-11, deepening)** A caller's token is valid and has `notes:read`, but the tool `delete_note` needs `notes:write`. (a) What does the spec say the server SHOULD send? Give the status and the header's `error` value. (b) What can a Python SDK tool do, and what does the caller see? (c) Why might step-up authorization not happen even so?

**16. (hard) (added 2026-11, deepening)** One of your tools must call another company's API for the signed-in user. (a) Why can't the tool send the token it received? Name the rule and two of the risks the best practices page gives. (b) What does MCP say you should do instead? (c) Which RFC could get the downstream token, which two request fields are required, and why must you describe that as your own reading and not as an MCP recipe?

**17. (medium) (added 2026-11, deepening)** The spec's tools page says servers MUST rate limit tool invocations. (a) What mechanism, header or status code does it give? (b) Where would you key an in-app counter, and where must the key never come from? (c) Name the other layer, and the status and header this course uses.

**18. (hard) (added 2026-11, deepening)** You put your server at `https://mcp.example.com` behind a TLS-terminating proxy on the same machine. The server keeps the default `host` (`127.0.0.1`), and the proxy forwards `Host: mcp.example.com`. (a) Every request now fails with a plain-text `421`. Why, and what is the fix? (b) After that, the Python client fails with a message about a redirect to `http://` not being followed. Why, and what is the fix? (c) A browser client can POST but cannot read the `401`. What are the two missing pieces?

**19. (hard) (added 2026-11, deepening)** A nightly CI job has no browser and must call your server. (a) Which extension, and what is its identifier? (b) Which of its two credential forms is recommended, and why? (c) List the claims in the signed assertion and the rule for `aud`. (d) What does your server need to do differently for this client?

---
---

## Answers

**1.** `transport="streamable-http"`. The defaults are host `127.0.0.1`, port `8000` and path `/mcp`, so the endpoint is `http://127.0.0.1:8000/mcp`. (The other transport names are `stdio`, the default, and `sse`, which is superseded.) — Lesson 3.1 and section 5.

**2.** `Authorization: Bearer <access-token>`. The client MUST send it on every HTTP request to the server. There is no "log in once". The token MUST NOT be put in the URL's query string. — Lesson 3.4.

**3.** Resource server, client, authorization server. The protected MCP server is the resource server: it accepts access tokens and validates them. It never issues tokens. Issuing is the authorization server's job. — Lesson 3.5.

**4.** False. No token, or an invalid or expired token, gets `401 Unauthorized`. `403 Forbidden` means the token is valid but has invalid scopes or insufficient permissions. (In the transport rules, an invalid `Origin` header also gets `403`.) — Lesson 3.6 and mistake 9.

**5.** It returns `None`. The SDK sends `401` with `WWW-Authenticate: Bearer error="invalid_token"` and a `resource_metadata` URL. In the SDK page's example, the body is `{"error": "invalid_token", "error_description": "Authentication required"}`. No tool runs. The `resource_metadata` URL leads to the Protected Resource Metadata document, which a client reads to find the authorization server. — Lesson section 4, step 5, and 3.6.

**6.** `Client(mcp)` is the in-memory client. It skips authorization entirely, and so does stdio. This test passes with no token because no token was ever asked for. Worse, it asserts that the tools were listed, which is the opposite of a refusal. Refusal must be tested over real HTTP: send a request with no `Authorization` header to the running server and check for `401`. — Lesson 3.8 and mistake 2.

**7.** `Accept` listing both `application/json` and `text/event-stream`, `MCP-Protocol-Version` (for example `2026-07-28`), `Mcp-Method` with the same value as the body's `method`, and `Mcp-Name` with the tool's name, because the method is `tools/call`. On a mismatch between header and body, the server answers `400 Bad Request` with JSON-RPC error code `-32020` (`HeaderMismatch`). The good token does not prevent it. — Lesson 3.2 and mistake 10.

**8.** `streamable_http_client` no longer accepts a `headers=` argument. Running it gives an error about an unexpected argument, before any request is sent. Fix one: put the headers on an `httpx2.AsyncClient` and pass that as `http_client=`. Fix two: set a `timeout` on that client, for example `httpx2.Timeout(30.0, read=300.0)`, because without one `httpx2` defaults to 5 seconds. — Lesson section 5, part 3, and mistakes 6 and 7.

**9.** `AuthSettings` has `resource_server_url` set but no `validate_token_resource`. In that case the SDK emits the `MCPDeprecationWarning` and behaves as if the value were `False`, so it does not compare the token's `resource` with the server's own URL. The rule being broken is the audience check: a server MUST validate that a token was issued specifically for it, and MUST NOT accept any other token. The fix is to set `validate_token_resource=True` explicitly. The verifier must also put the real `resource` on the `AccessToken` it returns, or there is nothing to compare. — Lesson 3.7, section 4 step 6, and mistake 8.

**10.** Three problems, any order. — Lesson section 6, section 7 and mistake 11.

- **`host="0.0.0.0"` with no `transport_security`.** A non-localhost host does not add a name to an allow-list. It leaves every `Host` and `Origin` accepted, which removes the protection against DNS rebinding. Production states the allowed names with `TransportSecuritySettings(allowed_hosts=..., allowed_origins=...)`, passed to `mcp.streamable_http_app(transport_security=...)`.
- **Plain HTTP.** A bearer token is a password in transit, and on plain HTTP it can be read on the way. Production puts HTTPS in front of the server.
- **One static token.** It never expires, every caller shares it, it identifies no one, and it cannot be revoked without a restart. Production uses an authorization server that issues short-lived tokens, and a verifier that checks each token properly, with the audience check on.

A fourth point also counts: `mcp.run(...)` starts exactly one process, so serving many users needs the `uvicorn` route with several workers.

**11. (added 2026-11)** It uses CIMD. The spec says clients SHOULD try, in order: (1) pre-registered client information, (2) CIMD if the AS advertises `client_id_metadata_document_supported`, (3) DCR if the AS has a `registration_endpoint`, (4) ask the user to enter client information. With no stored credentials, step 1 does not apply, and step 2 does. "Deprecated" means DCR is marked for removal but is still in the spec. As of revision 2026-07-28 it stays for at least twelve months, and the earliest removal is the first revision released on or after 2027-07-28. New work should use CIMD, and DCR remains for authorization servers that lack it. — Lesson 3.10 and 3.11, mistake 15.

**12. (added 2026-11)** Two rules, any two of three. (1) The `client_id` in the document MUST match the URL exactly, and the trailing slash breaks that. (2) The document MUST include `client_name`, and it is missing. The document's `client_id` also differs from the URL it is served from, which is the same rule as (1). The authorization server enforces them: it MUST check that `client_id` matches the URL, that the document is valid JSON with the required fields, and that the request's redirect URI is listed. The client's duty is to publish a correct document. (The URL does use `https` and has a path, so those rules are met.) — Lesson 3.10, mistake 16.

**13. (added 2026-11)** (a) It must not redeem the code. A client MUST validate a present `iss` against the issuer it recorded before it redeems the code. It must also not act on `error` fields in that response. This came with revision 2026-07-28 (SEP-2468). The AS only SHOULD send `iss` today, and the spec expects that to become a MUST in a future revision. (b) The credentials are bound to the issuing AS (SEP-2352). Clients MUST key stored credentials by the AS `issuer`, MUST NOT reuse them with a different AS, and MUST register again when the AS changes. A CIMD `client_id` is an HTTPS URL to a document the client hosts, so it identifies the client the same way to any authorization server that supports CIMD. It is portable. — Lesson 3.10 and 3.12.

**14. (added 2026-11, deepening)** (a) One call checks the signature (only `RS256` is accepted, so a wrong key or `alg none` fails), the issuer, the audience (an exact match with your server URL), and the expiry. `require: ["exp"]` rejects a token with no expiry, and `leeway=30` allows 30 seconds of clock difference. (b) Re-raise `jwt.PyJWKClientConnectionError`, so the server answers a `5xx`. An unreachable key endpoint is an outage, not a bad token. A `401` would make users sign in again for no reason. Every other `jwt.PyJWTError` returns `None`, which gives a `401`. (c) The connection error is itself a kind of `jwt.PyJWTError`. If the broad clause comes first it catches the outage, returns `None`, and the server answers `401`. The re-raise branch is never reached. The specific clause must come first. — Lesson 3.15, Part 6, mistake 21, lab step 17.

**15. (added 2026-11, deepening)** (a) `403 Forbidden` with `WWW-Authenticate: Bearer error="insufficient_scope", scope="files:write", resource_metadata="..."` (the spec's example scope; here it would name `notes:write`). `error_description` is optional. The server SHOULD list every scope the operation needs in one challenge. (b) Inside the tool, call `get_access_token()`, read `scopes` and refuse. The SDK page calls this "the hook for per-tool rules". The caller gets a tool error, and the HTTP status is not `403`. The docs show no way to send a `403` challenge from inside a Python tool. (c) A tool error is not a challenge, so a client has nothing to act on. The tutorial also warns that the SDK does not put `scope` in its challenges, and that after a `403` some clients request only the scopes they already have, so the missing one never arrives. Real step-up needs the `required_scopes` check or custom middleware. — Lesson 3.14, Part 8, mistake 25, lab step 18.

**16. (added 2026-11, deepening)** (a) Token passthrough is forbidden: the MCP server MUST NOT pass through the token it received from the client, and MUST NOT accept tokens not explicitly issued for it. Risks named: security controls are bypassed (rate limits and monitoring depend on the audience), the audit trail is lost, trust boundaries break, and future compatibility suffers (any two). (b) Get a separate token for each downstream API. (c) RFC 8693, OAuth token exchange. `subject_token` and `subject_token_type` are required (`audience`, `resource` and `scope` are optional). It is your own reading because the MCP pages opened for this lesson do not prescribe RFC 8693 for the server-to-downstream hop. Their only use of it is in the enterprise-managed authorization extension. If the downstream AS does not support exchange, use a separate credential for each API. Label it Experimental as an MCP pattern. — Lesson 3.7 and 3.16, mistake 14, lab step 20.

**17. (added 2026-11, deepening)** (a) None. The page gives no mechanism, header or status code for rate limiting. (b) Key it on `AccessToken.client_id` or `subject`, taken from the verified token. Never key it on a header or any other value the caller can set, because a new name would get a fresh allowance every time. (c) A reverse proxy or API gateway, limiting per client IP or per token. This course returns `429` with `Retry-After`, and that choice is ours because MCP does not specify one. The Python SDK pages opened have no limiter feature. — Lesson 3.20, lab step 19.

**18. (added 2026-11, deepening)** (a) The localhost default (`host` left at `127.0.0.1`) arms the SDK's Host and Origin protection, and the proxy forwards a `Host` the protection does not know, so it refuses it with a plain-text `421 Misdirected Request` ("Invalid Host header"). Changing `host=` instead would not give a `421`: a non-localhost `host=` switches both checks off, which is worse (lesson mistake 11). Fix: pass `TransportSecuritySettings(allowed_hosts=["mcp.example.com", "mcp.example.com:*"], allowed_origins=[...])` to `mcp.streamable_http_app(transport_security=...)`, or disable the protection with `enable_dns_rebinding_protection=False` only if the proxy controls `Host`. The rejected host shows only in the server log. (b) The app does not know the original scheme, so a redirect such as `/mcp` to `/mcp/` points at `http://`, and the client refuses to downgrade. Fix: run uvicorn with `--proxy-headers --forwarded-allow-ips='<proxy address>'`, and keep the original `Host` header at the proxy. (c) CORS middleware that answers the preflight before authentication, and that exposes the `WWW-Authenticate` header. The origin must also be mirrored in `allowed_origins=`, and `allow_headers` must be set. — Lesson section 6 (TLS, proxy, Host and CORS), mistakes 27 and 29, lab step 22.

**19. (added 2026-11, deepening)** (a) The OAuth Client Credentials extension, `io.modelcontextprotocol/oauth-client-credentials`. (b) A signed JWT assertion (RFC 7523) is recommended, because a client secret is a long-lived credential. A `client_id` plus `client_secret` is the other form. (c) The page says the assertion "typically includes" `iss` and `sub` (the client ID), `aud`, `exp` and `iat`. Only `aud` is worded as a firm rule: the AS `issuer` as the only value (the token endpoint URL that RFC 7523 allowed is disallowed, per the page's citation of RFC 10070). Treating `iss`/`sub`/`exp`/`iat` as hard requirements is the course's strict reading; the normative list is in the ext-auth spec, which was not opened. (d) Nothing new. Your server checks the resulting token with the same verifier as for users (signature, issuer, audience, expiry, scopes). The extension is opt-in and client support varies. — Lesson 3.17 and 3.18, Part 9, lab step 21.
