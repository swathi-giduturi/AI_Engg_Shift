# Review — 5.6 Remote servers and authentication (Extended: current MCP authorization flow with OAuth 2.1, client registration as the current spec describes it, what is deprecated, testing with Inspector. Rebuild resources.md first)

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 3 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 17 run, 12 passed, 1 reported failures before fixes; not run: 4 blocks compiled only, not run: lesson.md:817 (needs live AS at class creation, py_compile OK); lesson.md:855 (fragment using mcp from earlier parts, py_compile OK); lesson.md:878 (excerpt with top-level async with, py_compile SyntaxError as the lesson notes); solution.md:697 (4-line fragment, py_compile IndentationError). Block solution.md:567 is a placeholder: as written it raises NameError until exercise.md Part C starter data is added; combined with exercise.md:375 it passes (14 of 14). cheatsheet.md has no deepening headings. No code-check.md existed before, so no failure blocks were carried in. Supplementary: debug.md:283 with the solution.md F.3 fix prints the stated post-fix output (PASS). Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/code-check.md (created, since it was missing); run copies and results.json are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.6/.
- Links checked: https://modelcontextprotocol.io/docs/tutorials/security/authorization.md - MATCHED: Python JWT verifier code, except order, install line with pyjwt[crypto]>=2.14, '403 challenge' for missing required_scopes, the warning that the SDK puts no scope in its challenges, the C# [Authorize] JSON-RPC-error note, 'Import the class from mcp.server.transport_security', CORS exposing WWW-Authenticate, troubleshooting (401/403/421, auth_required), Keycloak tip, rate-limit and DCR trusted-hosts lines, Choosing an Authorization Server checklist. https://modelcontextprotocol.io/extensions/auth/oauth-client-credentials.md - MATCHED: identifier, client_assertion_type, grant_type and resource, 'typically includes' iss/sub/aud/exp/iat with the firm aud rule and RFC 10070, the long-lived secret warning, PrivateKeyJWTOAuthProvider, SignedJWTParameters and ClientCredentialsOAuthProvider from mcp.client.auth.extensions.client_credentials, issuer pinning, server duties. https://modelcontextprotocol.io/specification/latest/server/tools - MATCHED: servers MUST validate inputs, implement access controls, rate limit tool invocations and sanitize outputs, with no mechanism or status code given; clients SHOULD implement timeouts and log usage; tools/list MAY vary by authorization, MUST NOT vary per connection, SHOULD be in deterministic order.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/resources.md — Section 1, fact 47 (and the facts that lab step 17, debug Bonus 2 and solution F.2 rely on): Debug Bonus 2, solution F.2, lab step 17 'Why' and quiz 14(c) all depend on one claim: `jwt.PyJWKClientConnectionError` is a subclass of `jwt.PyJWTError`, so a broad `except` placed first swallows it. resources.md has no fact for this. The lab supports it only with 'the lesson's wording shows', which points back at the content team's own paraphrase ('any other'). The tutorial code orders the clauses that way but never states the class hierarchy. The claim is in fact backed by the team's own run: code-check.md block 15 shows the planted fault printing `key endpoint down   401`. That run is not recorded in resources.md. FIX: Add a fact to resources.md: 'PyJWKClientConnectionError is caught by `except jwt.PyJWTError` (team offline run, code-check.md block 15: the planted-order verifier prints 401 for an unreachable key endpoint; after the swap it prints 5xx)'. If possible, also cite the PyJWT API page for the exception hierarchy. Then change the lab step 17 sentence to cite that fact instead of 'the lesson's wording'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/lesson.md — Section 5, Part 7 intro ('Continue the same file, or import `JWTTokenVerifier`') and the code block: The heading names a separate file, `server_jwt.py`. The block uses `ISSUER` and `MCP_SERVER_URL` as well as `JWTTokenVerifier`. A learner who takes the 'import' route and imports only `JWTTokenVerifier` gets a NameError. FIX: Change the sentence to: 'Continue the same file, or start `server_jwt.py` with `from verifier import JWTTokenVerifier, ISSUER, MCP_SERVER_URL`.'
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/resources.md — Section 1, block 'Fix-round additions (2026-12-01)' (facts 77-80), placed between fact 72 and fact 73: Facts 77-80 come before facts 73-76 in the file. A learner following a 'fact 73' or 'fact 78' cross-reference from the lab has to hunt for it. FIX: Move the 'Fix-round additions' block after fact 76 so the facts run in number order. Leave the numbers as they are.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/resources.md. It now has key facts 42-76 (35 added, all headings marked "(added 2026-11, deepening)"), setup facts, reference code D-F, versions, 6 resources, a maturity note, team advice and could-not-verify entries. Nothing was run.

One existing claim was corrected: the "pyjwt[crypto] has no source" item. The official MCP authorization tutorial installs `pyjwt[crypto]>=2.14`, so section 8 now says that.

Audit bullets (grouped by their audit-line):
- Real AS in lab (Keycloak): PARTLY VERIFIED. The Keycloak MCP page and docker page are read; how `start-dev` combines with the feature flags is not shown.
- JWT/JWKS or introspection verifier: VERIFIED. The tutorial gives a Python JWT/JWKS verifier and introspection steps; I did not open the SDK's `simple-auth` example file.
- Per-tool scope enforcement and step-up: PARTLY VERIFIED. The spec covers step-up and scope challenges. The Python SDK has no documented per-tool 403.
- Downstream token exchange (RFC 8693): PARTLY VERIFIED. RFC 8693 is read, but no MCP page prescribes it for the server-to-downstream hop. Only the enterprise extension uses it.
- Client credentials and enterprise-managed authorization extensions: VERIFIED.
- TLS termination, reverse proxy, CORS: VERIFIED. The SDK page does not mention exposing `WWW-Authenticate`; that comes from the tutorial.
- Rate limiting on the HTTP endpoint: NOT VERIFIED. The only source is the spec tools page, which says servers MUST rate limit tool invocations. It gives no mechanism or HTTP status, so the practical advice is in section 7.
- `private_key_jwt` and `token_endpoint_auth_method`: PARTLY VERIFIED. I did not open CIMD draft section 6.2 on `private_key_jwt`.
- Shallow: advice with no code for a real AS and token checks: VERIFIED. Reference code D plus facts 46-50.
- Shallow: full OAuth flow was recognition only: VERIFIED. Fact 75 and 76 give real messages and test commands.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/lesson.md and cheatsheet.md. I did not run or test anything.

Grep was disabled, so I found the audit's 5.6 bullets by reading DEPTH_AUDIT.md in chunks. No code-check.md exists, and CODE_CHECK.md has no 5.6 failure rows, so no code fixes were needed.

All eight missing subtopics are now covered:
- Keycloak lab
- JWT/JWKS and introspection verifiers
- Scopes and step-up
- RFC 8693 token exchange
- Client credentials and enterprise-managed extensions
- TLS, proxy and CORS
- Rate limiting
- `private_key_jwt` and `token_endpoint_auth_method`

I added concept sections 3.14 to 3.20, Parts 6 to 10 with code, mistakes 20 to 31, and explain-it-back prompts 7 to 10. I also added sources, and I replaced the old "no free AS" and "no verifier sample" statements.

Still unverified, as stated in the lesson:
- `start-dev` combined with the Keycloak feature flags
- the `TransportSecuritySettings` import path
- `private_key_jwt` detail
- a 403 `insufficient_scope` sent from a Python tool
- RFC 8693 for the downstream hop
- an MCP rate-limit status
- the `simple-auth` introspection file
- RFC 10070
- Practice Builder: Topic 5.6: lesson.md and lab.md already covered every DEPTH_AUDIT bullet (lesson 3.14-3.20, Parts 6-10; lab steps 17-24). I only checked their code by reading it. I did not run any code. Grep was disabled, so I read the audit and CODE_CHECK sections by line range. I also checked that the lab's step 17-22 expected outputs follow from the code as printed. The 5.6 CODE_CHECK row is 37/37 pass, so there was nothing to fix. No code-check.md exists.

Added in the practice files (all headed "added 2026-11, deepening"):
- exercise.md: Part C, `gate.py`, 14 offline scenarios and 4 deliberate breaks.
- solution.md: Part C reference and notes, plus Debug bonus 2.
- debug.md: Bonus 2, planted fault 5. `outage_bug.py` has `except jwt.PyJWTError` before `except jwt.PyJWKClientConnectionError`, so an outage returns 401 instead of 5xx.
- rubric.md: M20-M25, Q13-Q14, gap bullets under all four headings.
- quiz.md: questions 14-19 with answers. The pass mark is now 15 of 19.
- interview.md: senior questions 8-11 with strong-answer notes.

Could not verify: the PyJWT behaviour that `PyJWKClientConnectionError` is a subclass of `PyJWTError`, since I did not run PyJWT. All new code is untested.

## History

## Current status (deepening pass, 2026-11-27)

- Status: NOT REVIEWED
- Review rounds: 1
- Open items: 0 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 17 run, 12 passed, 1 reported failures before fixes; not run: 4 blocks compiled only, not run: lesson.md:817 (needs live AS at class creation, py_compile OK); lesson.md:855 (fragment using mcp from earlier parts, py_compile OK); lesson.md:878 (excerpt with top-level async with, py_compile SyntaxError as the lesson notes); solution.md:697 (4-line fragment, py_compile IndentationError). Block solution.md:567 is a placeholder: as written it raises NameError until exercise.md Part C starter data is added; combined with exercise.md:375 it passes (14 of 14). cheatsheet.md has no deepening headings. No code-check.md existed before, so no failure blocks were carried in. Supplementary: debug.md:283 with the solution.md F.3 fix prints the stated post-fix output (PASS). Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/code-check.md (created, since it was missing); run copies and results.json are under /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.6/.
- Links checked: none

### Open items

None.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/resources.md. It now has key facts 42-76 (35 added, all headings marked "(added 2026-11, deepening)"), setup facts, reference code D-F, versions, 6 resources, a maturity note, team advice and could-not-verify entries. Nothing was run.

One existing claim was corrected: the "pyjwt[crypto] has no source" item. The official MCP authorization tutorial installs `pyjwt[crypto]>=2.14`, so section 8 now says that.

Audit bullets (grouped by their audit-line):
- Real AS in lab (Keycloak): PARTLY VERIFIED. The Keycloak MCP page and docker page are read; how `start-dev` combines with the feature flags is not shown.
- JWT/JWKS or introspection verifier: VERIFIED. The tutorial gives a Python JWT/JWKS verifier and introspection steps; I did not open the SDK's `simple-auth` example file.
- Per-tool scope enforcement and step-up: PARTLY VERIFIED. The spec covers step-up and scope challenges. The Python SDK has no documented per-tool 403.
- Downstream token exchange (RFC 8693): PARTLY VERIFIED. RFC 8693 is read, but no MCP page prescribes it for the server-to-downstream hop. Only the enterprise extension uses it.
- Client credentials and enterprise-managed authorization extensions: VERIFIED.
- TLS termination, reverse proxy, CORS: VERIFIED. The SDK page does not mention exposing `WWW-Authenticate`; that comes from the tutorial.
- Rate limiting on the HTTP endpoint: NOT VERIFIED. The only source is the spec tools page, which says servers MUST rate limit tool invocations. It gives no mechanism or HTTP status, so the practical advice is in section 7.
- `private_key_jwt` and `token_endpoint_auth_method`: PARTLY VERIFIED. I did not open CIMD draft section 6.2 on `private_key_jwt`.
- Shallow: advice with no code for a real AS and token checks: VERIFIED. Reference code D plus facts 46-50.
- Shallow: full OAuth flow was recognition only: VERIFIED. Fact 75 and 76 give real messages and test commands.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/lesson.md and cheatsheet.md. I did not run or test anything.

Grep was disabled, so I found the audit's 5.6 bullets by reading DEPTH_AUDIT.md in chunks. No code-check.md exists, and CODE_CHECK.md has no 5.6 failure rows, so no code fixes were needed.

All eight missing subtopics are now covered:
- Keycloak lab
- JWT/JWKS and introspection verifiers
- Scopes and step-up
- RFC 8693 token exchange
- Client credentials and enterprise-managed extensions
- TLS, proxy and CORS
- Rate limiting
- `private_key_jwt` and `token_endpoint_auth_method`

I added concept sections 3.14 to 3.20, Parts 6 to 10 with code, mistakes 20 to 31, and explain-it-back prompts 7 to 10. I also added sources, and I replaced the old "no free AS" and "no verifier sample" statements.

Still unverified, as stated in the lesson:
- `start-dev` combined with the Keycloak feature flags
- the `TransportSecuritySettings` import path
- `private_key_jwt` detail
- a 403 `insufficient_scope` sent from a Python tool
- RFC 8693 for the downstream hop
- an MCP rate-limit status
- the `simple-auth` introspection file
- RFC 10070
- Practice Builder: Topic 5.6: lesson.md and lab.md already covered every DEPTH_AUDIT bullet (lesson 3.14-3.20, Parts 6-10; lab steps 17-24). I only checked their code by reading it. I did not run any code. Grep was disabled, so I read the audit and CODE_CHECK sections by line range. I also checked that the lab's step 17-22 expected outputs follow from the code as printed. The 5.6 CODE_CHECK row is 37/37 pass, so there was nothing to fix. No code-check.md exists.

Added in the practice files (all headed "added 2026-11, deepening"):
- exercise.md: Part C, `gate.py`, 14 offline scenarios and 4 deliberate breaks.
- solution.md: Part C reference and notes, plus Debug bonus 2.
- debug.md: Bonus 2, planted fault 5. `outage_bug.py` has `except jwt.PyJWTError` before `except jwt.PyJWKClientConnectionError`, so an outage returns 401 instead of 5xx.
- rubric.md: M20-M25, Q13-Q14, gap bullets under all four headings.
- quiz.md: questions 14-19 with answers. The pass mark is now 15 of 19.
- interview.md: senior questions 8-11 with strong-answer notes.


- Status: PASS with minor items
- Review rounds: 2 (final review 2026-11; the earlier record reached round 3, see History)
- Open items: 3 (Blockers: 0)
- Links checked by reviewer: Not listed in the final review (2026-11), although its item 2 mentions three links checked that round. The round-3 list is under History.

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/lesson.md: Section 4, 'The full OAuth flow', step 5 calls DCR 'deprecated, kept only for backwards compatibility'. Section 3.10 and resources fact 9 now quote the client-registration page correctly: 'For backwards compatibility or specific requirements'. Step 5 still narrows that wording. (The auth spec Overview does say DCR is 'retained for backwards compatibility with authorization servers that do not support Client ID Metadata Documents', so the step is close to a source, but it does not match 3.10.) FIX: Change step 5 to 'DCR, deprecated, kept for backwards compatibility with authorization servers that lack CIMD'. That quotes the auth spec Overview and agrees with section 3.11.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/review.md: The header still says 'Status: NEEDS FIX (blockers open)' with 9 open items, 1 of them a Blocker. That Blocker and the four Should-fix items have been fixed: resources facts 24a, 40 and 41 were added; lab check_iss now has the flag branch; exercise scenario 11 'iss-required-missing' was added; solution preflight now has the iss-missing branch; fact 9 and lesson 3.10 now use the correct DCR wording. Items 7 and 8 are fixed as well. FIX: Rewrite the review record for this round: status PASS, open items limited to the Minor items here, and the three links checked this round.
   (Records note, 2026-11-26: the status part of this item is done. The header now shows the final review's result, PASS with minor items, with 3 open items and the older items kept under History. Still open: the final review does not name the three links it checked, so they cannot be recorded from this file. The reviewer needs to add them to the 'Links checked by reviewer' line.)
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/lesson.md: Section 2, the 5.8 bullet, still opens with 'This lesson uses its two-transport and stateless ideas' and only then says 5.8 is not required. A learner who skipped 5.8 has to read the whole bullet to learn it is optional. FIX: Start the bullet with 'Helpful but not required: sections 3.1 to 3.3 re-teach the transport and statelessness points this topic needs.' Then give the 5.8 summary.


Older review blocks, oldest first, kept as written. Headings are moved down two levels so they sit under this section. Items still open were moved to the Open items list above; a note marks where each one was.

### Earlier review record (header superseded by the one above)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 9 (Blockers: 1)
- Links checked by reviewer: https://modelcontextprotocol.io/specification/latest/basic/authorization/client-registration.md - mostly matched (three mechanisms, priority order, CIMD rules, DCR deprecation, application_type, binding all match; the DCR line reads 'backwards compatibility or specific requirements', narrower in resources and lesson). https://py.sdk.modelcontextprotocol.io/run/authorization/ - matched (ValueError, AuthSettings fields, validate_token_resource warning, 401 plus invalid_token, well-known path, Client(mcp) skips auth; the 401 body appears only in an example). https://modelcontextprotocol.io/docs/tools/inspector - matched (Node versions, --server-url remote command, keychain and secrets.json warning; also documents npx --cli). I also opened https://code.claude.com/docs/en/mcp for the local-scope and project-approval claims.

#### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/resources.md — Section 1 (facts 24 and 30/36); used by lab.md Step 12 'Why' and lesson.md section 4 step 5 and lab Step 5: Three claims are used in the lesson and lab but have no fact in resources.md. (a) The lab says `claude mcp add --header` stores the entry in local scope in `~/.claude.json`, and that Claude Code asks you to approve project-scope `.mcp.json` servers. Neither is in facts 30, 36, 37 or 39. (b) The lesson (section 4 step 5) and lab Step 5 say the 401 JSON body has `error` and `error_description`. Fact 24 only records the header. The SDK page shows this only inside an example response (`{"error": "invalid_token", "error_description": "Authentication required"}`), not in prose. I opened both pages and the claims are true, but resources.md is the source of record. FIX: Add three facts to resources.md. First, the Claude Code quote: 'Local scope is the default... Claude Code stores it in `~/.claude.json` under that project's path', plus 'Each command writes to local scope unless you add `--scope project` or `--scope user`'. Second, the quote that Claude Code 'prompts for approval in interactive sessions before using project-scoped servers from `.mcp.json` files'. Third, the SDK page's example 401 body. Say that the body appears in an example only. In lesson section 4 step 5 and lab Step 5, word it as 'in the SDK page's example the body is ...'. Alternatively, remove the claims.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/lab.md — Step 15, `check_iss()` and the 'Why' sentence 'a missing one is not a failure': This is round 3 and the item from the earlier review is still open. `check_iss` always continues when `iss` is absent. The auth spec table, which lesson 3.12 and resources fact 20b both cite, says the client MUST reject when `authorization_response_iss_parameter_supported` is true and `iss` is absent. The lab teaches the rule too broadly and contradicts the lesson. FIX: Give `check_iss` an `as_meta` argument. Return a REJECT string when the flag is true and `iss` is absent. Add a test line for that case and list it in 'You should see'. Rewrite the 'Why' sentence to: 'a missing iss is acceptable only when the AS does not advertise authorization_response_iss_parameter_supported'.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/exercise.md — Part B, requirement B1 step 6, SCENARIOS and EXPECTED: B1 step 6 says 'If there is no iss, report iss=none and go on'. The fixtures never set `authorization_response_iss_parameter_supported`, so the learner never practises the 'true + absent = reject' row from the spec table. The 'nothing-offered' fixture teaches 'missing iss is fine' with no condition. FIX: Rewrite step 6 to apply the table's four rows. Add an 11th scenario, for example 'iss-required-missing', whose as_meta sets the flag to true and whose auth_response has no iss. Add EXPECTED 'STOP iss-missing'. Change every '10' (goal, B2, and the how-to-check text) to 11.
4. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/solution.md — C.1 `preflight()` iss branch, and C.2 paragraph beginning 'iss is checked last': The reference answer says a missing `iss` is `iss=none` and the flow goes on 'because the AS only SHOULD send it'. It ignores the `authorization_response_iss_parameter_supported` rule that lesson 3.12 and resources fact 20b state. The solution therefore disagrees with the lesson. FIX: Add a branch to `preflight`: if `as_meta.get('authorization_response_iss_parameter_supported') is True` and `iss` is None, return 'STOP iss-missing'. Rewrite the C.2 sentence to quote the spec table rows. Update the expected count and the C.3 results to match the new exercise.
5. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/resources.md — Fact 9 (and lesson.md section 3.10 table, DCR row 'Only for backwards compatibility'): Fact 9 gives the DCR line as 'for backwards compatibility'. The client-registration page I opened reads 'For backwards compatibility or specific requirements'. The lesson narrows it further to 'Only'. This is a statement attributed to a page that the page does not make in that form. The same page's DCR warning box says the option 'remains available for backwards compatibility with authorization servers that do not support' CIMD. FIX: In fact 9, quote the page's wording: 'For backwards compatibility or specific requirements'. In lesson 3.10, change 'Only for backwards compatibility' to 'For backwards compatibility or specific requirements'.
6. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/lesson.md — Section 2, the 5.8 bullet; the 'You need four earlier topics' sentence: The lesson summarises 5.8 'from its title and outcome, not from a docs page' and says sections 3.1 to 3.3 build on it. The task lists the prerequisites as 5.3, 1.5 and 1.6, while TOPICS.md also lists 5.8. A learner who has not done 5.8 may be unsure what they need. The lesson itself teaches the transport and statelessness points it relies on, so the dependency is soft. FIX: Say plainly that sections 3.1 to 3.3 re-teach everything needed from 5.8, so 5.8 is helpful but not required. Remove 'this lesson uses its ... ideas'. Keep the TOPICS.md row and resources.md line 4 consistent with that wording.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/lab.md — Step 16, sentence 'The `npx` form is documented for the web client; it is not confirmed for `--cli`': The Inspector overview page I opened documents `npx @modelcontextprotocol/inspector --cli https://api.example.com/mcp --transport http --method tools/call ...` and lists `npx @modelcontextprotocol/inspector --cli` in its client table. The 'not confirmed' caveat is therefore out of date. The same caveat appears in resources.md section 8, and in lesson section 10, which says 'Inspector flags beyond the authorization page' were not checked. FIX: State that the `npx ... --cli <url> --transport http` form is documented on the overview page. Keep the caveat only for `--stored-auth-only` and `--list-stored-auth` with `npx`. Add a matching line to resources.md fact 25.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/lesson.md — Section 10, last of the original source bullets (Claude Code) joined to the first '(added 2026-11)' bullet: Two list items are merged onto one line: '...https://code.claude.com/docs/en/mcp- (added 2026-11) MCP spec: Client Registration — ...'. The Claude Code URL gets a trailing '-', which breaks it as a link. FIX: Put a line break before '- (added 2026-11) MCP spec: Client Registration' so the Claude Code URL ends cleanly.
9. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/review.md — Header and 'Extension review' block: The header says 'Status: NOT REVIEWED, Review rounds: 1, Open items: 0'. The later block says USABLE with 5 open items and round 3. The two disagree. FIX: Update the review record to the result of this round, so there is one current status and one open-item count.

#### Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/resources.md with 30 key facts, 3 code samples (all unchanged) and all 8 sections.

Could not verify:
- Python minimum: the SDK install page says 3.11+, PyPI says 3.10+.
- Python SDK v1.x (FastMCP) auth docs were not opened. The 5.3 lesson didn't exist, so I don't know which SDK version the learner used.
- Claude Code MCP page and the SDK migration page were cut off after character 100000.
- The spec's security_best_practices page was not opened.
- No code was run.

The Python SDK v2 renamed FastMCP to MCPServer and now depends on httpx2. The brief teaches spec revision 2026-07-28.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/lesson.md

Missing from the brief (listed in the lesson, not filled from memory): a JSON-RPC body sample for a raw POST; explanations of PKCE, DNS rebinding and hmac.compare_digest; a production verifier sample; SDK behaviour for missing scope or wrong resource; the client exception on 401; the .mcp.json wrapper shape.

Unsure: the Part 2 raw httpx demo is my own. Its body shape is borrowed from 5.1's brief, and the good-token 200 is an expectation, not a documented result. SDK check order is unstated. Python 3.10 vs 3.11 is unresolved. No topic-specific note in TOPICS.md applied.
- Practice Builder: Files written in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.6-remote-mcp-and-auth/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from the inputs (no code was run):
- SDK status for wrong-scope and wrong-`resource` tokens is undocumented; checks accept 401 or 403 and the learner records the real code.
- 200 for hand-written `tools/list`/`tools/call`, the `-32020` enforcement, the SDK client's 401 exception, the metadata document's fields and the in-memory `Client(mcp)` form are stated as expectations.
- Added `logging.basicConfig` and `env -u`, which are not in lesson.md.

---

### Final review — 5.6 (2026-11)

- Status: PASS with minor items
- Rounds: 2
- Open items: 3 (Blockers: 0)

#### Open items

(Items 1, 2, 3 are still open and moved to the Open items list at the top of this file.)
