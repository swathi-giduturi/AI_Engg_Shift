# 5.7 Cheat sheet: Testing and securing MCP servers

**What it is:** test an MCP server at three layers (plain functions, in-memory client, real HTTP), and know the main risks and the five named attacks, with one fix each.

**Maturity labels (from the lesson):** in-memory pytest testing = **Emerging** (SDK v2, names move). Auth and attack mitigations (audience binding, per-client consent, `iss`) = **Emerging** (OAuth 2.1 drafts). SSRF IP blocking, input validation, least privilege, no secrets in logs = **Established**. Tool-poisoning, rug-pull and shadowing defences = **Emerging** (Invariant Labs and OWASP, not the MCP spec). Indirect injection = Established threat, no reliable fix. `requestState` HMAC = Established technique, Emerging in MCP. All code is "not run by the content team", so run it in the lab.

## 1. Key terms

| Term | Meaning |
|---|---|
| In-memory client | `Client(mcp)` talks to your server object in the same process. "No subprocess." "Nothing on a wire." |
| Tool execution error | Request fine, tool failed. Result with `isError: true` (`is_error` in Python). Model can retry. |
| Protocol error | Request itself wrong (unknown tool). JSON-RPC error, e.g. `-32602`. No result. |
| Error masking | A crash (non-`ToolError` exception) shows the client only "Error executing tool <name>". Traceback goes to the server log. |
| `aud` (audience) | Token claim naming who the token was issued for. |
| Token passthrough | Server accepts a client token not issued to it and forwards it downstream. |
| Confused deputy | OAuth proxy with one static client ID is tricked into acting for an attacker. |
| SSRF | Tricking a program into fetching a URL inside a private network. |
| Mix-up | Attacker-run authorization server gets a code issued by an honest one (RFC 9207). |
| `iss` | Issuer: says which authorization server sent a response. |
| Local server compromise | Malicious startup command, malicious payload, or DNS rebinding against a localhost server. |
| State handle | ID (e.g. basket ID) the client sends back. Possession is not authentication. |

## 2. How it works: one in-memory tool call

1. pytest runs the `client` fixture: `Client(mcp, raise_exceptions=True)`.
2. Test calls `await client.call_tool(name, args)`.
3. Unknown tool name -> protocol error (JSON-RPC, e.g. `-32602`).
4. Args checked against input schema. Bad args -> `is_error=True`, your function never runs.
5. Function runs: returns -> `is_error=False`; raises `ToolError` -> `is_error=True`, your message prefixed with the tool name (e.g. "Error executing tool get_author: ..."); other exception -> `is_error=True`, masked; raises `MCPError` -> JSON-RPC error.
6. Test asserts on `is_error` and the text, separately.

Three test layers (content team's advice): 1 plain functions (pytest) / 2 in-memory client, most tests / 3 real HTTP (`curl`, Inspector `--cli`): only layer 3 can show `401`/`403`.

Security workflow (content team's advice): list risks -> pick one -> write test that fails -> watch it fail -> fix -> watch it pass.

## 3. Syntax and commands

```python
# fixtures (docs)
@pytest.fixture
def anyio_backend():
    return "asyncio"

@pytest.fixture
async def client():
    async with Client(mcp, raise_exceptions=True) as c:
        yield c
```

```python
# failure-path test + security test (lesson, section 5)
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

```python
# imports + the leak fix (lesson, section 5)
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
...
    except LookupError:
        raise ToolError(f"No ticket with ID {ticket_id!r}. Check the ID and try again.")
```

```python
# token passthrough fix: audience check (docs excerpt)
claims = jwt.decode(token, signing_key, algorithms=["RS256"],
    issuer=ISSUER, audience=MCP_SERVER_URL, leeway=30,
    options={"require": ["exp"]})
# except PyJWKClientConnectionError: raise   (-> 5xx)
# except PyJWTError: return None             (-> 401)
```

```python
# mix-up fix: our sketch of the iss table (lesson, part 4)
def check_iss(recorded_issuer: str, iss: str | None, supported: bool) -> bool:
    if iss is None:
        return not supported
    return iss == recorded_issuer  # plain string comparison
```

```bash
# layer 3 smoke tests (docs, port 3000 is the docs' choice)
curl -i -X POST http://localhost:3000/mcp          # expect 401 + WWW-Authenticate
curl http://localhost:3000/.well-known/oauth-protected-resource/mcp
npx @modelcontextprotocol/inspector --cli node path/to/server/index.js --method tools/list
uv run mcp dev server.py                           # Python server in Inspector (README)
```

Local HTTP host checks: pass `host` and `TransportSecuritySettings` (from `mcp.server.transport_security`; `allowed_hosts`, `allowed_origins`) as `transport_security` to `mcp.run`. Refused `Host` gives `421`. Caveat: the authorization page shows `mcp.run`, lesson 5.6 shows `mcp.streamable_http_app(transport_security=...)`. Check which one your installed version accepts and test it in the lab.

Installs: `uv add --dev pytest inline-snapshot` (inline-snapshot optional); `pip install "mcp>=2.2" "httpx2>=2.5" "pyjwt[crypto]>=2.14"` (auth example).

## 4. Decision rules

- Use `raise ToolError(...)` when the model could fix the call, not `return "Error..."` (that looks like success).
- Use in-memory tests for results, `is_error`, validation, leaks. Do not use them to claim auth works: they have no HTTP.
- Use `raise_exceptions=True` in tests only. It has no meaning in production code.
- Use `stdio` for a local server. Use HTTP plus token or unix socket only if you must.
- Check `aud` against your server's exact URL. Get a separate token for each downstream API.
- Build a consent registry only if your server is an OAuth proxy with a static client ID. Not for a plain tool server.
- Block private ranges with a vetted library, not a hand-written filter.
- Compare `iss` by plain string equality, not with normalization.
- Return `5xx`, not `401`, when the JWKS or introspection endpoint is unreachable.

## 5. Common mistakes

- Return an error string -> `raise ToolError` and assert `is_error`.
- `ToolError(f"... {exc}")` leaks internals -> write the message yourself; details go to your logs.
- Security test written after the fix -> write it first, watch it fail.
- Only one assertion on failure path -> assert `is_error` and text separately.
- `pytest.raises(ToolError)` around `call_tool` -> a tool error is a result; assert `result.is_error`.
- Async test skipped -> add `@pytest.mark.anyio` and the `anyio_backend` fixture.
- Whole-result compare fails on `meta` -> set `result.meta = None` or assert single fields.
- Signature and expiry checked, no audience -> add `audience=`; never forward the client token.
- Wildcard scopes (`files:*`, `admin:*`) -> minimal scope (e.g. `mcp:tools-basic`), raise by `WWW-Authenticate` `scope="..."` challenge.
- Handle treated as identity -> random handle, key `<user_id>:<handle>`, expire it.
- Relying on PKCE against mix-up -> record issuer and check `iss`.
- Real secret in a test -> use a fake value like `FAKE_KEY`.
- In-memory tests treated as proof auth works -> add layer 3: `curl -i -X POST` on the endpoint should print `401` with `WWW-Authenticate`.
- Returning `401` when the key server is down -> return `5xx` when JWKS or introspection is unreachable.
- Proxy with static client ID, no per-client consent -> per-user registry of approved `client_id`, consent page, exact `redirect_uri`, single-use `state`.
- Forwarding the client's token downstream -> get a separate token for the downstream API.
- Hand-written IP filter for SSRF ("starts with 10.") -> vetted library, validate each redirect hop, pin DNS. Octal, hex and IPv4-mapped IPv6 forms slip past hand-written checks.
- Normalising `iss` (`.lower()`, stripping a trailing slash) -> record issuer before redirecting, compare by simple string equality.
- Local HTTP server with changed `host` and no `transport_security` -> prefer `stdio`; otherwise token or unix socket, plus `TransportSecuritySettings` (`allowed_hosts`, `allowed_origins`).

## 6. Attack to fix (one each)

| Attack | One fix | Who mostly faces it |
|---|---|---|
| Confused deputy | Per-client consent registry + exact `redirect_uri` match (also single-use `state`, `__Host-` signed cookies) | OAuth proxies |
| Token passthrough | Audience check + separate downstream token | Any server accepting tokens |
| SSRF | HTTPS only, block private ranges via vetted library, validate each redirect, pin DNS | Clients, URL-fetching tools |
| Mix-up | Record issuer, compare `iss` (reject missing `iss` if AS advertised support) | Clients |
| Local compromise | `stdio`, or token / unix socket, plus `Host`/`Origin` allow-list | Local servers |

Attack-to-fix map is content team's advice, not from the docs. A simple tool server mostly faces token passthrough, local compromise and handle hijacking.

## 6b. Deepening additions (added 2026-11, deepening)

Sources: OWASP MCP Security Cheat Sheet, Invariant Labs, Willison, MRTR spec, Python SDK ASGI/troubleshooting pages, MCP Registry page. Full links in lesson section 10.

| Attack or risk | Fix | Test idea (team advice) |
|---|---|---|
| Tool poisoning (hidden `<IMPORTANT>` text in a description) | Treat the entire schema as an injection surface (OWASP) | Lint every description, parameter schema and result |
| Rug pull (description changed after approval) | Pin reviewed definitions by hash; review on change (OWASP) | Snapshot or SHA-256 of `list_tools()` in CI |
| Tool shadowing (one server steers another's tools) | Stop descriptions referencing other servers; gateway; prefix names | Name-collision test in the aggregator |
| Lethal trifecta (private data + untrusted content + external send) | Remove one leg; treat results as untrusted; human approval | Inventory legs per deployment |
| Rate limit (spec MUST, no algorithm or code given) | Per-caller token bucket; choose HTTP `429` + `Retry-After` or a tool error | Fake clock, no `sleep` |
| Path traversal | `resolve()` then `is_relative_to` | `../`, absolute, symlink, `/data-evil` |
| Command injection | argv list, no `shell=True`, `--` before user values | marker-file test |
| `requestState` tampering | HMAC/AEAD over principal + request id + expiry; server-side single use | flip byte, swap user, expire, replay |
| Supply chain | Pin version and hash; verify package name; review | lockfile in CI |
| Local server privileges | Sandbox, minimal privileges, no network unless needed | container with no network |

- Tool poisoning, rug pull, shadowing are NOT in the MCP spec or security page. Source: Invariant Labs and OWASP. Emerging.
- Spec hooks only: annotations untrusted unless from trusted servers; `notifications/tools/list_changed` exists; spec does not say clients must re-approve changed tools. Tool names SHOULD match `[A-Za-z0-9_.-]`, 1 to 128 chars.
- `tools/list`: deterministic order SHOULD; set MUST NOT vary per connection; MAY vary by authorization.
- HTTP-layer tests: `mcp.streamable_http_app()` is a Starlette app; enter `mcp.session_manager.run()` or get `RuntimeError: Task group is not initialized`. Bad `Origin` gives `403` "Invalid Origin header"; bad `Host` gives `421` "Invalid Host header". Real hostname with default settings gives `421` for everything: pass `TransportSecuritySettings(allowed_hosts=["h", "h:*"], allowed_origins=[...])` (list both forms). Auth: no token `401`, missing scope `403`, wrong audience `401`, JWKS down `5xx`.
- `get_access_token()` is `None` over stdio and the in-memory client, so identity tests need HTTP.
- Unknown tool in the Python in-memory client (observed by the code check, mcp 2.3.0): `is_error=True`, text `Unknown tool: ...`, not an exception. Check your version.
- Audit log: one redacted record per call with tool, subject, args, outcome; never log `Authorization`, tokens or codes.
- MCP Registry: preview; verifies namespace ownership (reverse-DNS), not code safety; scanning is delegated.
- Claude Code sandbox covers Bash, not local MCP servers.
- Hypothesis: `pip install hypothesis`, `@given(...)`. Keep it on plain functions. RESPX (`pip install respx`) mocks `httpx`; works with `httpx2` unchecked.
- Known SDK issue 3494: streamable-HTTP ASGI response can end early with in-process server restarts.
- Not found: official rate-limit recipe, fuzzing guidance for URI templates, signed MCP artifacts, spec rule on re-approval.

## 7. Numbers and limits

- Spec MUSTs for servers: validate all inputs, access controls, rate limit, sanitize outputs (spec-tools, 2026-07-28).
- Private ranges to block: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`, `::1`, `169.254.0.0/16` (metadata `169.254.169.254`), `fc00::/7`, `fe80::/10` (best-practices).
- `state` expiry example: 10 minutes. JWT `leeway=30`, JWKS `timeout=5` (docs excerpt).
- `mcp` 2.3.0 on PyPI (Oct 2, 2026); protocol revision `2026-07-28`; Dynamic Client Registration deprecated as of `2026-07-28`.
- Inspector needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+. Python: use 3.11+ (README 3.11, PyPI >=3.10, not reconciled).
- Not stated in sources: port 8000 default (use the port your server prints); an official way to test rate limits or timeouts.
- `requestState` expiry in the lesson example: 300 seconds (team choice). Registry: "in preview".

## 8. Interview one-liners

- **How do you test an MCP server?** Three layers: plain functions, in-memory `Client(mcp, raise_exceptions=True)` for the contract, real HTTP for `401`/`403`. No model, so tool choice is evaluation, not covered.
- **Tool error vs protocol error?** Tool error = result with `isError: true`, model can retry. Protocol error = JSON-RPC error, no result. Returned error strings look like success.
- **Error message leaks a secret?** Write a failing test with a fake secret, fix the message, watch it pass, fix the API client too.
- **Tests are green, so secure?** No. One case proven, no HTTP so no auth, no model, rate limiting untested.
- **Passthrough vs confused deputy?** Passthrough: accepting a token not issued to you; fix is the `aud` check and a separate downstream token. Confused deputy: proxy with static client ID skips consent; fix is per-client consent and exact `redirect_uri`.

## 9. Links

1. MCP Security Best Practices (Essential, all five attacks and fixes): https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
2. Understanding Authorization in MCP (Essential, verifier code, curl smoke tests, host/origin): https://modelcontextprotocol.io/docs/tutorials/security/authorization
3. Python SDK: Testing (Essential, in-memory `Client(mcp)` and pytest fixture): https://py.sdk.modelcontextprotocol.io/get-started/testing/
