# 5.6 Rubric — grade your own exercise

Use this on your `freeze_server.py`, `probe.py` and `freeze_client.py` from `exercise.md`. Grade them before you read `solution.md`. Be strict. For each item, point at the line of code or the line of output that proves it. If you cannot point at one, the item is not met.

---

## 1. Must-have items

All of these must be met. If one is missing, the exercise is not finished.

| # | Item | How to prove it |
|---|---|---|
| M1 | The server runs over `streamable-http` at `http://127.0.0.1:8010/mcp` | Check 2: the startup output |
| M2 | A call with no token gets `401` with a `WWW-Authenticate` header that starts with `Bearer` and holds `resource_metadata` | Check 3, line 1 |
| M3 | A call with a wrong token gets the same refusal | Check 3, line 2 |
| M4 | Both real callers get in | Check 3, lines 5 and 6; check 4 |
| M5 | The refusals are proved over real HTTP, not with stdio or the in-memory `Client(mcp)` | Read `probe.py`: it sends HTTP requests to the port |
| M6 | `token_verifier=` and `auth=` are both passed | Read the `MCPServer(...)` call |
| M7 | `validate_token_resource=True` is written out, and the other-audience token is refused | No `MCPDeprecationWarning` at startup; check 3, line 4 |
| M8 | `required_scopes` holds `freeze:read`, and the no-scope token is refused | Check 3, line 3 |
| M9 | Every token comes from an environment variable. No token value is in any file | Check 5: four `PASS` lines |
| M10 | The server will not start with a variable missing, and the error names the variable without any value | Check 1 |
| M11 | No token in a log line, a print, an error message or a URL | Check 5 for `server.log`; read every `print` and `logger` call |
| M12 | The SDK client sends the token through `httpx2.AsyncClient(headers=...)` and lists both tools | Check 4 |
| M13 | The server binds to the default host, `127.0.0.1` | No `host=` argument anywhere |
| M14 (added 2026-11) | `preflight.py` prints eleven `PASS` lines and `11 of 11 passed`, and exits non-zero when any scenario fails | Part B check |
| M15 (added 2026-11) | Registration follows the spec priority: pre-registered, CIMD, DCR, ask the user. CIMD wins over DCR when both are offered | `cimd-ok`, `dcr-cli`, `nothing-offered` |
| M16 (added 2026-11) | Stored credentials are looked up by the AS `issuer`, never reused across authorization servers | `moved-as`, and break 1 turns it to `FAIL` |
| M17 (added 2026-11) | A mismatched `iss` stops the flow before any code is redeemed. A missing `iss` stops it when the AS flag `authorization_response_iss_parameter_supported` is true, and is allowed when the flag is false or absent. A mismatched metadata `issuer` and missing PKCE metadata stop it too | `iss-mismatch`, `iss-required-missing`, `nothing-offered`, `bad-issuer`, `no-pkce` |
| M18 (added 2026-11) | DCR carries `application_type` (`native` for a CLI, `web` for a remote browser app) | `dcr-cli`, `dcr-web` |
| M19 (added 2026-11) | `part_b_notes.md` says deprecated is not removed, says to check for CIMD first, and says what DCR needs | Read the note |
| M20 (added 2026-11, deepening) | `gate.py` prints fourteen `PASS` lines and `14 of 14 passed`, and exits non-zero when any scenario fails | Part C check |
| M21 (added 2026-11, deepening) | An unreachable key endpoint is a `5xx` (`503 outage`), never a `401`, and it is checked before any claim is trusted | `jwks-down`, and break 1 turns it to `FAIL` |
| M22 (added 2026-11, deepening) | Issuer and audience are exact string matches, with the audience being this server's URL and not a shared value | `bad-issuer`, `shared-audience`, breaks 2 and 4 |
| M23 (added 2026-11, deepening) | The rate-limit key is the caller from the verified token (`client_id`, then `azp`), never the caller-set `header_client_id`, and the answer is `429` with `Retry-After` | `rate-limited`, `spoofed-name`, break 3 |
| M24 (added 2026-11, deepening) | The server-wide scope check gives `403`, while the per-tool `notes:write` rule gives a tool error with status `200`, and the code says why it is not step-up | `scp-claim`, `read-only-delete`, `writer-delete`; read the comments or notes |
| M25 (added 2026-11, deepening) | `part_c_notes.md` refuses token passthrough, names a separate downstream token, and separates what MCP documents from your own reading (RFC 8693 as Experimental) | Read the note |

---

## 2. Quality items

Score each 0 (missing), 1 (partly) or 2 (fully). Maximum 20.

| # | Item | What "fully" looks like |
|---|---|---|
| Q1 | One source for the server URL | The URL is one constant, used for `resource_server_url` and for the accepted tokens |
| Q2 | Startup error | It lists every missing variable in one message, and also catches an empty value |
| Q3 | Token comparison with `hmac.compare_digest` (designed to prevent timing analysis) | `hmac.compare_digest` is used for every token. No `==` and no dictionary lookup keyed by the token |
| Q4 | Verifier and settings have separate jobs | The verifier returns an `AccessToken` for all four tokens. The settings refuse the no-scope and other-audience ones |
| Q5 | Caller in the log | Each tool logs its name and the `client_id`, and handles a missing access token |
| Q6 | Probe rules match the docs | `401` plus header is demanded where the docs state it. Two codes are accepted only where the docs are silent. The real code is always printed |
| Q7 | Probe failure handling | Timeout on every request, one clear line when the server is down, non-zero exit code on any failure |
| Q8 | Client timeout | An explicit `httpx2.Timeout`, not the 5-second default |
| Q9 | Tool quality from 5.3 | Docstrings say what and when. `service` is a `Literal`, so a bad value never reaches your code |
| Q10 | Readability | Loading tokens, verifying, the settings and the tools are separate, and each fits on one screen |
| Q11 (added 2026-11) | Preflight structure | Checks run in the spec's order and return at the first `STOP`. Registration choice, resource handling and `iss` checking are separate small functions |
| Q12 (added 2026-11) | Resource and output care | `resource` has no trailing slash, a scheme and no fragment, and bad input raises a clear error. Output shows decisions only, never a whole scenario or an authorization code |
| Q13 (added 2026-11, deepening) | Gate structure | Checks run in the order of trust and return at the first failure. Claim parsing (`caller_of`, `scopes_of`) is separate from the decision function. No rule beyond C1 is added |
| Q14 (added 2026-11, deepening) | Honest limits and output care | Comments or notes say the gate models decisions only (no signature check, no real window, no `WWW-Authenticate` header). Output shows names and answers, never claims or tokens. The `429` choice is labelled as this course's, since MCP names no status |

**Reading your score:** Part A (Q1 to Q10) is out of 20. 16 to 20 with all must-haves is a strong answer. 11 to 15: fix the zeros and re-run the checks. 10 or below: redo the lesson sections that match your zeros before moving on. Part B (Q11 and Q12, added 2026-11) is out of 4: 3 or 4 is strong, 2 or below means re-read lesson 3.9 to 3.13. Part C (Q13 and Q14, added 2026-11, deepening) is out of 4: 3 or 4 is strong, 2 or below means re-read lesson 3.14, 3.15, 3.16 and 3.20.

---

## 3. Gaps to look for

Go through each heading and write down every gap you find in your own files. An honest list of gaps is worth more than a high score.

### Architecture

- Does your verifier return `None` for the no-scope or other-audience token? Then your probe passes, but `required_scopes` and `validate_token_resource` were never tested. The verifier should say who the token belongs to. The settings should apply the rules.
- Is the server's URL typed in more than one place? One slip (`localhost` in one place, `127.0.0.1` in the other) makes the audience check refuse good tokens.
- Does your server issue or change tokens anywhere? A resource server checks tokens. It never issues them.
- Does any tool read the incoming token and send it to another system? That is token passthrough, and it is forbidden. (This exercise has no upstream API. Check that you did not add one.)
- Is the refusal check tied to this server, or could you point `probe.py` at another server by changing one constant?
- Did you write down, anywhere, that four static tokens are a prototype? State what production would use instead: an authorization server, real token checks, short-lived tokens, HTTPS.
- Is `host="0.0.0.0"` set anywhere "to make it remote"? A non-localhost host turns off the `Host` and `Origin` checks unless `transport_security` is set.
- (added 2026-11) Does your preflight treat registration as the resource server's job? It is the client's and the AS's. Your MCP server only verifies tokens and publishes Protected Resource Metadata.
- (added 2026-11) Does your preflight build new work on DCR, or put DCR before CIMD? DCR is deprecated, kept for authorization servers without CIMD.
- (added 2026-11) Are stored credentials keyed by anything other than the AS `issuer`? Then a move to a new AS silently reuses old credentials.
- (added 2026-11) Did you say anywhere that the standards behind this are drafts (OAuth 2.1 `-13`, CIMD `-00` or `-03`) and that DCR is deprecated but not removed?
- (added 2026-11, deepening) Does your gate treat an unreachable key endpoint as a refusal (`401`)? It is an outage. A `401` sends every user to sign in again while the identity provider is down.
- (added 2026-11, deepening) Did you try to give the server the job of issuing or exchanging tokens? The resource server checks tokens. A downstream token comes from a separate credential, or from RFC 8693 exchange at a downstream authorization server that supports it. Did you label exchange as your own reading (Experimental as an MCP pattern)?
- (added 2026-11, deepening) Did you say that rate limiting has two layers (a proxy or gateway, and an in-app counter keyed on the verified identity), and that MCP gives no mechanism or status code for it?
- (added 2026-11, deepening) Did you mix up the two scope refusals? The server-wide `required_scopes` check gives an HTTP `403`. A rule inside one tool gives a tool error and no step-up.

### Code

- Only one of `token_verifier=` and `auth=` passed. The server fails with `ValueError` when it is built.
- `validate_token_resource` left out. The server starts with an `MCPDeprecationWarning` and accepts tokens for other servers.
- `host` or `port` passed to the `MCPServer(...)` constructor. In v2 they go on `run()`.
- (added 2026-11, deepening) `except jwt.PyJWTError` placed before `except jwt.PyJWKClientConnectionError` in a real verifier. The specific clause must come first, or the outage is swallowed.
- (added 2026-11, deepening) The issuer normalised (trailing slash stripped) before comparing, or `AuthSettings` built with `AnyHttpUrl(ISSUER)`, which adds a trailing slash.
- (added 2026-11, deepening) Scopes read only from `scope`, with no thought for `scp` or an array. Check what your authorization server really sends, and know that an empty list means every call gets `403`.
- (added 2026-11, deepening) A gate that rewrites the rules instead of following the order in C1, or that adds checks C1 does not list.
- (added 2026-11) A preflight that checks `iss` after it redeems the code, or reads `error` fields from a response whose `iss` did not match.
- (added 2026-11) A preflight that lets every missing `iss` through, ignoring the `authorization_response_iss_parameter_supported` flag.
- (added 2026-11) A DCR registration with no `application_type`, so OIDC treats a CLI as `web`.
- (added 2026-11) A `resource` value with a trailing slash or a fragment, or one sent only when the AS "supports" it. Clients MUST send it regardless.
- (added 2026-11) Proceeding when `code_challenge_methods_supported` is missing, or comparing `issuer` loosely (for example ignoring a trailing slash).
- `os.environ["NAME"]` at module level with no check. A missing variable then gives a bare `KeyError` and reports only the first one.
- `headers=` passed to `streamable_http_client`. It no longer accepts that argument.
- The probe expects `403` for a missing token. No valid token means `401`. `403` is for a valid token without enough permission, or an invalid `Origin`.
- A hand-written request without `Accept` (both types), `MCP-Protocol-Version` or `Mcp-Method`, or with `Mcp-Method` different from the body's `method`.
- A tool that calls `get_access_token()` and then uses `.client_id` with no check for `None`.
- The probe catches every exception with a bare `except:` and prints `FAIL` with no reason.
- The probe exits with code 0 after a failed case.

### Security

- A token string in a source file, including a "temporary" default such as `os.getenv("FREEZE_TOKEN_CI", "dev-token")`.
- A log line or `print` that includes the token, the `Authorization` header, a headers dictionary, or the whole `AccessToken` object.
- A rejected token written to the log "for debugging". Wrong tokens can be real secrets sent by mistake.
- A token in a URL, such as `.../mcp?token=...`. Access tokens MUST NOT be in the query string.
- An error message that shows part of a value, such as "expected a token starting with ab12".
- Tokens compared with `==`. The lesson's verifier uses `hmac.compare_digest`.
- Two callers allowed to share one token. Then the log cannot say who called.
- Plain HTTP is used. That is acceptable only because the server is on `127.0.0.1`. Did you say so?
- The demo tokens never expire and cannot be revoked without a restart. Did you note it as a limit?
- Authentication is treated as the whole of security. A valid caller can still send bad input, so the input validation from 5.3 must still be there.
- (added 2026-11) An authorization code, `iss` mismatch details or stored client credentials printed or logged.
- (added 2026-11) An `iss` or issuer mismatch treated as a warning instead of a stop. Mixing up authorization servers is what these checks prevent.
- (added 2026-11, deepening) The rate-limit key taken from a header or another value the caller sets. A new name then gets a fresh allowance every time.
- (added 2026-11, deepening) The audience compared with a shared value such as `api`, or an ID token accepted as an access token.
- (added 2026-11, deepening) A claimed scope trusted without server-side authorization logic. A scope on a token is not proof by itself (best practices page).
- (added 2026-11, deepening) The incoming `Authorization` header forwarded to another API (token passthrough), or a token, header or claims dictionary written to a log or print. Also: anything secret behind a `custom_route` such as `/health`, which is never authenticated.
- (added 2026-11) Did you note that CIMD cannot stop `localhost` redirect impersonation, and that an AS fetching client documents must consider SSRF? Your preflight is a model, but a real AS needs both.

### Performance (cost and speed)

This topic has no model call, so cost here means time and server work.

- (added 2026-11, deepening) Fetching signing keys on every request. A real verifier caches them (`PyJWKClient` caches) and runs the blocking fetch off the event loop (`asyncio.to_thread`). Keep the fetch timeout short (the tutorial uses 5 seconds).
- (added 2026-11, deepening) A limiter with no expiry for old entries, so its table grows for ever, or a limiter that is per process only. With several workers each has its own counts, so a proxy or gateway layer still matters.
- (added 2026-11, deepening) Introspection with no cache, or a cache that lives longer than the token. Cache entries must expire no later than the token, and cached tokens must be encrypted.
- (added 2026-11) A preflight that makes a network call per scenario. Part B needs none. In a real client, a CIMD document fetch should be cached by the HTTP cache headers, and every fetch needs a timeout.
- (added 2026-11) Repeating the full OAuth flow on every request. The token must be sent on every request, but the registration and the sign-in are done once, then the token is reused until it expires.
- No `timeout` on the SDK client. A slow call then fails after about 5 seconds.
- No timeout on the probe's requests. A hung server would make the script wait for ever.
- A new HTTP client built for every request in the SDK client, where one `httpx2.AsyncClient` should be shared.
- The verifier reads the environment on every request. It should read once at startup.
- The verifier does slow work per request (for example a sleep, or a file read). Remember that it runs on **every** request, because the token is sent on every request.
- Did you note that `mcp.run("streamable-http")` starts exactly one process, and what the docs name for more (an `app` from `mcp.streamable_http_app(...)` run with `uvicorn ... --workers`)? You do not need to build it. You need to know the limit.

---

## 4. After grading

1. Fix every must-have gap and re-run checks 1 to 5.
2. Pick the two worst quality scores and fix them.
3. Write three lines in your notes: one thing you got right first time, one gap you found, one thing you would do differently.
4. Copy the real status codes for probe cases 3 and 4 into your notes. The docs do not state them, and topic 5.7 needs them.
5. Then read `solution.md` and compare decisions, not wording.
