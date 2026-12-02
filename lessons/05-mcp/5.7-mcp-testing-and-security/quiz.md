# 5.7 Quiz — testing and securing MCP servers

10 questions, from easy to hard. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of 10, with questions 6 to 10 answered in full sentences. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** What does it mean to pass your server object to `Client(...)` instead of a URL? Name three things that are not needed.

**2. (easy)** Which two things does an async test need so that pytest runs it, according to the lesson?

**3. (easy)** A tool raises `ToolError("No ticket with ID 'T-9'.")`. What is `is_error` in the result, and does the test see a Python exception?

**4. (easy)** True or false: "An unknown tool name comes back as a result with `is_error` set." Explain. Then say what the lesson does not tell you about how the Python `Client` shows it in a test.

**5. (medium)** A tool function lets a `LookupError` escape (it is not caught). What does the client see, and where does the full traceback go? What is this behaviour called?

**6. (medium)** A tool says `return "Error: not found"`. Give two ways this causes trouble that a `raise ToolError("not found")` would not.

**7. (medium)** Your in-memory suite is fully green. A colleague says "so a call without a token gets a 401". Is that right? Explain, and say what you would run instead and what output would convince you.

**8. (medium)** The tool has `quantity: int`. A call with `quantity="abc"` and a call with `quantity=-3` both reach the SDK. What happens to each, and what does this tell you about checking inputs?

**9. (hard)** A server checks a token's signature and expiry, and then forwards the token to a downstream API. Name the risk. State the rule from the MCP guide. Say what claim is checked and where you would add that check. Say whether an in-memory test can prove the fix, and why.

**10. (hard)** A team writes a leak test after fixing the leak, and it passes at once. A later change adds `{exc}` to a message again and the suite stays green. Give two possible causes, and say what workflow would have prevented the first one.

---

## Extra questions (added 2026-11)

Three more, on the five named attacks. They are not part of the 8 out of 10 pass mark above. Aim for 2 out of 3, in full sentences.

**11. (medium)** An MCP proxy uses one static client ID with a third-party authorization server. Clients can register dynamically, the third-party sets a consent cookie, and the proxy has no consent step of its own. Describe the attack in two or three sentences, and name the fix and two of its parts.

**12. (medium)** A client keeps the issuer it recorded from an authorization server's metadata. Later it gets a response with `iss` set to the same address with a trailing slash added. The server advertised `authorization_response_iss_parameter_supported: true`. What should the client do, and why must it not tidy up the trailing slash? Also: does PKCE stop this attack?

**13. (hard)** A tool server has a tool that fetches a user-supplied URL. A teammate adds a check that refuses a host that starts with `10.` or equals `127.0.0.1`, plus a test for each, all green. Give three reasons this is not enough, and say what the docs advise instead.

---

## Extra questions: deepening (added 2026-11, deepening)

Seven more, on the new material. They are not part of the 8 out of 10 pass mark. Aim for 5 out of 7, in full sentences. Answers are at the end.

**14. (easy)** Name the three legs of the lethal trifecta. Which single change does the lesson call the reliable one, and why is "label the text as untrusted" not that change?

**15. (medium)** A pull request changes one sentence in a tool docstring. No test fails. What test would have noticed, what exactly does it compare, and what does it prove and not prove? Say who documents rug pulls and who does not.

**16. (medium)** A rate limiter test uses `time.sleep(1.1)` and sometimes fails on a busy build machine. Explain the fix. Then say what key the limiter should use, and which error channel (a tool error or HTTP `429`) you would choose and what each costs you.

**17. (medium)** A test wants to check that the audit log names the caller, using the in-memory `Client` and `get_access_token()`. Why does it not work, and what are two ways to test caller identity?

**18. (hard)** A tool server returns `requestState` that is base64 JSON holding the user and a step number. What can an attacker do, what must the spec-conforming server do, which three things belong inside the protected payload, and what does an HMAC still not give you?

**19. (hard)** A path guard resolves the target and then checks `str(target).startswith(str(root))`. Give a request that gets through and the one-line fix. Then say why `is_relative_to` on an unresolved path is also wrong.

**20. (hard)** Your app is deployed behind `mcp.example.com`. After deployment every request fails with a `421`, and the client shows `MCPError: Server returned an error response`. Explain the cause, the fix, and how an automated test would have caught it. Name two things about that test that were not verified.

---

## Answers

**1.** The client connects to the server in memory, inside the same Python process. No subprocess, no port and no network are needed (so no API key and no model call either). The real client code talks to the real server code. — Lesson 3.2.

**2.** A `@pytest.mark.anyio` marker on each async test, and an `anyio_backend` fixture that returns `"asyncio"` (or `"trio"`). — Lesson 3.3.

**3.** `is_error` is true. The test does not see an exception: an exception inside a tool becomes a normal result. The text is your message with the tool name in front. — Lesson 3.5 and 3.6.

**4.** It depends on which layer you mean, so "true" or "false" alone is not a full answer. The spec calls an unknown tool a protocol error: a JSON-RPC error with a code, for example `-32602` with "Unknown tool: invalid_tool_name", and no result. But the lesson does not say how the Python `Client` shows it in your test. In this folder's code check (mcp 2.3.0, run by a checker) the in-memory `Client` returned a result with `is_error` true and the text `Unknown tool: no_such_tool`, and did not raise. So with that version the statement is true of the Python client, while the spec describes a protocol error. Find out with your installed SDK version (lab step 9) and write the assertion to match. — Lesson 3.5, section 4 (observed note) and section 5.

**5.** A result with `is_error` true and only "Error executing tool <name>", with the exception text hidden. The full traceback is logged at `ERROR` on the server. This is error masking. — Lesson 3.5.

**6.** Any two of: the result has `is_error` false, so it looks like success to the client, the logs and the model; the model may move on as if the step worked; a test that checks `is_error` fails, but one that checks only the text keeps passing; the message is not marked as one the model should react to. — Lesson 8, mistake 1.

**7.** No, it does not follow. The in-memory client has no HTTP, so it has no status codes, no `Authorization` header and no token. Run the server over HTTP and call `curl -i -X POST` on its MCP endpoint. A `401` status with a `WWW-Authenticate` header would convince you. A valid token that lacks a scope should give `403` with `error="insufficient_scope"`. — Lesson 4 (Diagram 1), section 6, mistake 9.

**8.** `"abc"` does not match the input schema, so the SDK refuses it and your function never runs. The caller gets a result with `is_error` true. `-3` is a valid whole number, so it passes the schema and reaches your function. The schema checks shape, not value. You must write the value checks (range, pattern) yourself, and test them. — Lesson 3.5 and 5.

**9.** Token passthrough. The rule: "MCP servers MUST NOT accept any tokens that were not explicitly issued for the MCP server." Check the audience (`aud`) claim, in the token verifier (for example `audience=MCP_SERVER_URL` in `jwt.decode`), and never forward the client's token downstream. An in-memory test cannot prove it: it has no real token and no HTTP. You need a real transport and a token with the wrong audience. — Lesson 3.7, section 6.

**10.** Cause 1: the test had never been seen to fail, so it may not detect anything (for example it checks the wrong string or the wrong field). Cause 2: the test is not running (for example no `@pytest.mark.anyio`, so it is skipped), or it covers only one error path while the new `{exc}` is in another path. The workflow: write the test first, run it against the unfixed code, and watch it fail, then fix and watch it pass. For the second cause, also look at the skipped count. — Lesson 4 (security workflow), section 7, mistake 3 and 8.

**11. (added 2026-11)** The attacker registers a client whose `redirect_uri` is the attacker's address and sends the victim a link. The consent cookie from an earlier authorization makes the third-party skip its consent screen, so the proxy's authorization code is sent to the attacker. The fix is per-client consent: a registry of approved `client_id` values per user, checked before the third-party flow. Any two parts of: a consent page that names the client, scopes and registered `redirect_uri`, with CSRF protection and anti-iframing; `__Host-`, `Secure`, `HttpOnly`, `SameSite=Lax` signed cookies bound to `client_id`; exact string match on `redirect_uri`; a random, single-use, short-lived `state` with its cookie set only after consent. DCR is deprecated as of `2026-07-28` but the attack still applies to proxies that support it. — Lesson 3.8, attack 1.

**12. (added 2026-11)** Reject it. The comparison is a simple string comparison with the recorded issuer, with no case folding and no trailing-slash or percent normalization, so the slash makes it a different value. Tidying it up is how a lookalike issuer gets through. On a mismatch the client must also not act on or display `error`, `error_description` or `error_uri`. PKCE does not stop mix-up: the `code_verifier` goes to the attacker's token endpoint, so the attacker gets the verifier too. The defence is Authorization Response Validation. — Lesson 3.8, attack 4, and lab step 15.

**13. (added 2026-11)** Any three of: it misses other private ranges (`172.16.0.0/12`, `169.254.0.0/16` including the metadata address, `192.168.0.0/16`, `fc00::/7`, `fe80::/10`, `::1`); it reads the text of the URL, not the address the name resolves to, so a name that points to `10.0.0.5` passes; octal, hex and IPv4-mapped IPv6 forms such as `::ffff:127.0.0.1` pass; it does not check each redirect hop; DNS can change between check and fetch (TOCTOU), so the resolution must be pinned; the tests only try spellings the author knew. The docs advise: avoid implementing IP validation manually, use a vetted library, require HTTPS, block the listed ranges, validate each redirect hop, and consider an egress proxy such as Smokescreen. A tool that fetches a user-supplied URL is covered by analogy, since the page is about OAuth discovery fetches (content team's reading). — Lesson 3.8, attack 3, mistake 17.

**14. (added 2026-11, deepening)** The legs are access to your private data, exposure to untrusted content, and the ability to externally communicate. An agent with all three can be steered into sending private data to an attacker. The reliable change is to remove a leg, for example to give a ticket-reading agent no send tool. A label such as "this is untrusted" lowers the risk but is not a guarantee, and Willison writes that "we still don't know how to 100% reliably prevent this from happening": the injected text still reaches the model. — Lesson 3.10, lab step 29.

**15. (added 2026-11, deepening)** A contract test on `tools/list`. It lists the tools through `client.list_tools()`, takes `(name, description, input_schema)` for each, turns them into canonical JSON, hashes it, and compares with a pinned hash. Any change to a description or schema fails the test and forces a reviewed commit. It proves the definitions are the ones a person reviewed. It does not prove they are safe, and it protects only what you pin, so it does nothing for a server you do not own. A lint for text such as `<IMPORTANT>` is only a heuristic. Rug pulls are documented by Invariant Labs and OWASP, not by the MCP spec or the MCP security page, and the spec does not require a client to re-approve changed definitions. — Lesson 3.9, part 5, lab step 20.

**16. (added 2026-11, deepening)** Inject the clock: the limiter takes a function that returns seconds, and the test moves a fake clock, so no sleep is needed and the test is exact and instant. Key on the verified caller (for example `AccessToken.subject` or `client_id`), not on the raw token text, which a caller could vary. A tool error lets the model read "wait a few seconds" and act on it. An HTTP `429` with `Retry-After` stops the call early, but the model sees a transport failure. The spec says servers MUST rate limit and gives no algorithm, header or error code, so this is a design choice you must write down. An in-process dict limits one worker only. — Lesson 3.11, part 8, lab step 22.

**17. (added 2026-11, deepening)** `get_access_token()` returns `None` outside an authenticated HTTP request, so over `stdio` or the in-memory client it is always `None`, and every caller looks like `"anonymous"`. Two ways: test the audit function as a plain function with the subject passed in; or drive the HTTP layer (an in-process ASGI app or a real server with `curl`) with a real token. A test that asserts a subject through the in-memory client will only ever see `None`. — Lesson 3.15, mistake 27, lab step 24.

**18. (added 2026-11, deepening)** The state travels through the client, so an attacker can edit it, replay it, or give it to another user: change the user or the step, or extend an expiry. The spec says the server MUST treat `requestState` as attacker-controlled input, and if it influences authorization, resource access or business logic, MUST protect its integrity (for example HMAC or AEAD) and reject state that fails verification. Inside the protected payload the server SHOULD put the authenticated principal, a short expiry, and an identifier for the originating request (method name plus a digest of salient parameters). These bound the replay window and prevent cross-user and cross-request reuse, but "do not by themselves guarantee single-use": at-most-once redemption needs server-side bookkeeping. Plain base64 is not protection. — Lesson 3.14, part 10, lab step 25.

**19. (added 2026-11, deepening)** A sibling folder that shares the text prefix: with root `.../files`, the request `../files-archive/q3.txt` resolves to `.../files-archive/q3.txt`, which starts with the text `.../files`, so it passes. The fix is `target.is_relative_to(root)` on the resolved root and target, which compares path parts. `is_relative_to` is "string-based; it neither accesses the filesystem nor treats `..` segments specially", so on an unresolved path a `..` segment or a symlink fools it. Resolve first, then compare. — Lesson 3.12, mistake 23, part 6, debug bonus 2.

**20. (added 2026-11, deepening)** With no `transport_security=`, `streamable_http_app()` accepts only localhost `Host` values, so behind a real hostname every request gets `421 Misdirected Request`. The server logs "Invalid Host header: mcp.example.com". The client sees `MCPError: Server returned an error response` because the 421 body is not JSON. The fix is `TransportSecuritySettings(allowed_hosts=["mcp.example.com", "mcp.example.com:*"], allowed_origins=[...])`: entries are exact strings, so list both the bare host and the `:*` form. An in-process ASGI test drives the app with that `Host` header and asserts the status. Observed by the checker, not from a docs page (mcp 2.3.0, httpx2 2.16.2, code-check.md block 41): `StreamingASGITransport` (the SDK's test helper) is absent from the installed `mcp` package; the lab step 28 test with the stock `httpx2.ASGITransport` and `streamable_http_app(transport_security=...)` passed, so that version accepts `transport_security=`. The docs pages do not state either result, and nobody checked how a stock ASGI transport handles streamed replies (the refusals are short replies). — Lesson 4 (diagram 4), part 7, mistake 26, lab step 28.
