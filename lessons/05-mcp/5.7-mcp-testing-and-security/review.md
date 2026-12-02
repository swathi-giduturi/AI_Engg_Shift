# Review — 5.7 Testing and securing MCP servers (Extended: confused deputy, token passthrough, SSRF, mix-up, local server compromise; one fix per attack. Rebuild resources.md first)

## Current status (blocker fix round, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 5
- Open items: 3 (Blockers: 0)
- New problems from the fixes: none. The fix for item 1 is consistent across all files. resources.md fact 96 matches RFC 4648 section 3.5 (I opened https://www.rfc-editor.org/rfc/rfc4648.html; the pad bits MUST be zero for encoders, decoders MAY reject non-zero pad bits, and otherwise multiple strings decode to the same data). solution.md line 1285, exercise.md line 237 and rubric.md line 213 all cite fact 96 and label the 32-byte arithmetic as the content team's own reasoning. The only remaining mismatch, between lesson.md line 315 and lab.md line 1377, is the unfinished part of item 6 above.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lab.md: Item 6 is only half fixed. lesson.md line 315 now has the correct punctuation and quotes the page exactly. lab.md step 24 part B (line 1377) still says 'The SDK authorization page says that in memory and over `stdio` it is always `None` (paraphrased, not a verbatim quote).' The lesson and the lab now disagree on whether this is a quotation. FIX: In lab.md line 1377, replace the paraphrase and the '(paraphrased, not a verbatim quote)' note with the exact sentence from resources.md fact 58: "In-memory and over `stdio` it is always `None`."
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/code-check.md: Item 7 is not fixed. Row 55 (line 175) still records '4 passed, 1 failed' with 'Yes (text: 4 passed, 1 failed)'. solution.md line 1480 says '5 passed and 1 failed' (it also counts test_inside_file_is_read). No re-run was added and no note says the row covered only the replacement snippet. FIX: Re-run solution Fault 5 with the full test file, including test_inside_file_is_read, and update row 55. Otherwise, add a note to row 55 saying it ran only the replacement snippet, so its count leaves out test_inside_file_is_read.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/review.md: Item 8 is not fixed. Under '## History', the '## Open items' list (lines 76-79) still shows items 1 ('brief' wording) and 2 ('fact 6b' note) as open, with no 'closed' mark. There is also still no history entry for deepening round 3. FIX: Mark History Open items 1 and 2 as closed, noting that a search finds neither string. Add a short entry for deepening round 3 (2026-11-27) to the History section.

## History

### Deepening pass, 2026-11-27 (superseded)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 8 (Blockers: 1)
- Audit gaps still open: 0
- Offline code run: 56 run, 49 passed, 1 reported failures before fixes; not run: Not run: block 03 (lesson Part 7) needs SDK test helpers not in the block, and StreamingASGITransport is not in the installed mcp package; compile-only. Block 21 (lab step 23) and block 06 and 22c full-file forms import hypothesis, which is not installed in the venv (not installed, per the rules); compile-only. Partial: blocks 06 and 22 ran only their non-hypothesis parametrized cases (4 passed; 3 expected ValueError failures), and block 23 ran its parametrized cases (3 passed); @given properties not run. Block 05 is a fragment, compile-only. Solution Part F mutation table not run. No other code is pending. Code-check.md has no failure-named code block, so nothing was added from it. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/code-check.md under "## Deepening run (2026-11-27)"; raw results at /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.7/results57.json.
- Links checked: https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html: matched. All quoted lines are on the page: entire tool schema as injection surface, hash pinning, cross-server isolation, untrusted tool responses, rate limits/quotas/timeouts, bare chroot, log full parameters, checksums or code signing, raw shell commands, rug pull and shadowing definitions, never auto-approve, and 'descriptions, parameter schemas, or return values'. The page does not use 'indirect prompt injection', as resources.md says. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr: matched. The page has requestState as an opaque string, the attacker-controlled-input MUST, HMAC/AEAD integrity, the 'MAY be omitted only when' rule, binding principal, TTL and request identifier, the single-use warning and server-side MUST, the undeclared-capability MUST NOT, and the InputResponses SHOULDs. https://py.sdk.modelcontextprotocol.io/run/authorization/: matched. The page has 'In-memory and over `stdio` it is always `None`.', the get_access_token import path, the whoami format, the validate_token_resource behaviour with MCPDeprecationWarning, and the ValueError when only one of token_verifier and auth is passed. It does not mention 403 or insufficient_scope, as resources.md fact 95 says.

### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/solution.md — Part 5, state.py 'Why each decision', line 1285; also exercise.md F3 line 237 and rubric.md line 213: solution.md says: 'A base64 text of 32 bytes ends with two unused bits in its last character. Two different characters can decode to the same bytes.' No source in resources.md supports this. Fact 91 covers only discarding characters outside the alphabet and the validate flag. The exercise asks the learner to explain this in NOTES.md and the rubric grades it, so an unsourced mechanism is being taught and graded. FIX: Open RFC 4648 (section 3.5, 'Canonical Encoding', on pad bits) or another authoritative page and add a fact to resources.md section 1b with the exact wording. Then cite it in solution.md. If no page can be opened, reword all three places as the content team's arithmetic (32 bytes = 256 bits, 43 characters x 6 bits = 258 bits) and label it 'content team's reasoning, not from a source'.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md — Section 10 'Not verified' block, lines 1559, 1562 and 1567: These lines contradict each other. Line 1559 says a checker ran Parts 5, 6, 8, 10 and 11. Line 1567 says the parts 5 to 11 code 'was not run here'. Line 1562 says the Part 5 contract test 'was not run here', but code-check.md block 01 ran it (placeholder run 2 passed, 1 failed; pinned run 3 passed). FIX: Change line 1567 to: 'not run by the content team; a checker ran Parts 5, 6, 8, 10 and 11 (code-check.md deepening run); Part 7b and the Part 9 @given test were not run'. Change line 1562 to cite code-check.md block 01.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md — Section 5 Part 7a, line 785 (the 'Not run by the content team' line under test_http_security.py): Part 7a first says a checker ran this test and it passed (code-check.md block 41). The standard footer under the code then says 'Not run by the content team — you will run and verify it in the lab'. A learner reads these as conflicting. FIX: Replace the footer with: 'Run by the code checker (mcp 2.3.0, httpx2 2.16.2, code-check.md block 41: 1 passed). Run it again on your versions in lab step 28.'
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md — Section 10, line 1573: The note is out of date. It says Host/Origin behaviour comes only from the authorization page (`mcp.run`) and that `streamable_http_app` is 'not verified'. Part 7 now uses `mcp.streamable_http_app(transport_security=...)`, sourced from the asgi and troubleshooting pages (resources.md facts 53 and 54) and run by the checker. FIX: Reword: the `mcp.run` path is from the authorization page and the `streamable_http_app` path is from the asgi and troubleshooting pages. The docs do not say that `streamable_http_app()` accepts `transport_security=`; the checker observed that it does on 2.3.0 (resources.md section 8).
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md — Section 10 Sources list, lines 1531-1549: The lesson cites https://docs.python.org/3/library/re.html (Part 5, line 678), and lab step 25 cites https://docs.python.org/3/library/base64.html (resources.md facts 91 and 92). Neither page is in the lesson's sources list, which says it holds every source used. FIX: Add 'Python re (re) — https://docs.python.org/3/library/re.html' and 'Python base64 (base64) — https://docs.python.org/3/library/base64.html' to the deepening sources list.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md — Section 3.15, last bullet, line 315: The sentence has a comma splice ('HTTP request, The SDK page says'). It also labels the statement 'paraphrased, not a quotation', but resources.md fact 58 records the exact wording, which the reviewer confirmed on the page: 'In-memory and over `stdio` it is always `None`.' Lab step 24 part B has the same 'paraphrased' note. FIX: Fix the punctuation. Quote the exact sentence in both places and drop the 'paraphrased' note.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/code-check.md — Deepening run, results row 55: Row 55 says the text predicts '4 passed, 1 failed' for the Fault 5 test on the broken guard. solution.md Part 6, line 1480, now says '5 passed and 1 failed' (5 escape cases plus test_inside_file_is_read). The record and the text no longer match. FIX: Re-run solution Fault 5 with the full test file (keep test_inside_file_is_read) and update row 55. Otherwise, add a note that the row ran only the replacement snippet.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/review.md — Header and Open items 1-2: Open items 1 ('brief' wording in lesson.md) and 2 ('fact 6b' note in resources.md) are fixed: a search finds neither string in lesson.md, lab.md or solution.md. review.md still lists both as open and has no record of the deepening rounds. FIX: Mark items 1 and 2 closed, and add the deepening round 3 result to the history.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/resources.md. Existing content is unchanged. I added key facts 36-90, setup, reference code D-G, resources, maturity, team advice and could-not-verify, all marked "(added 2026-11, deepening)".

Missing subtopics:
- Tool poisoning, rug pulls, shadowing: PARTLY VERIFIED (Invariant Labs and OWASP only; not in the MCP spec)
- Indirect prompt injection and lethal trifecta: VERIFIED
- Rate limiting and quotas: PARTLY VERIFIED (spec MUST only; no implementation guidance)
- HTTP-layer tests: PARTLY VERIFIED (SDK tests cover 403 and 421, not 401)
- tools/list contract tests: VERIFIED
- Property-based/fuzz testing: PARTLY VERIFIED (Hypothesis page only)
- Supply chain: PARTLY VERIFIED (Registry, OWASP)
- Sandboxing local servers: VERIFIED
- Command injection and path traversal: PARTLY VERIFIED (OWASP plus Python docs)
- Audit logging and mocking: VERIFIED
- requestState tampering: VERIFIED

Shallow sections (tool poisoning, rate limiting, confused deputy and SSRF sketches): PARTLY VERIFIED, covered by the sources above.
- Lesson Builder: 5.7 deepened. Edited lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/.

Closed every audit gap.
- Concept sections 3.9–3.15: poisoning/rug pull/shadowing, indirect injection and lethal trifecta, rate limiting, command injection and path traversal, supply chain and sandboxing, requestState tampering, audit logging.
- Section 4: observed-behaviour note and a new diagram.
- Section 5: new parts 5–11 (seven samples with tests).
- Sections 6–10: new risk and attack-to-test tables, limits, mistakes 20–30, prompts 5–7, new sources.
- The old "unverified" wording about poisoning is replaced.

code-check.md showed no failures. I added its observation that the in-memory Client returns `is_error=True` for an unknown tool instead of raising.

Not covered, because resources.md has no source: rate-limit recipe, fuzzing URI templates, signed artifacts, pip-audit, re-approval rule, whether `StreamingASGITransport` ships in the `mcp` wheel, RESPX with `httpx2`. All new code is untested.
- Practice Builder: Deepened 5.7 practice files in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/ (not run). Grep was disabled, so I read the audit section by hand. lesson.md and resources.md already covered all audit items.
- lab.md: steps 20-31.
- exercise.md: Part F.
- solution.md: Parts 5-6.
- rubric.md: Part F.
- quiz.md: Q14-20.
- interview.md: Q8-12.
- debug.md: bonus 2, a path-prefix fault.
Code-check fixes: lab step 15 `-k` command, step 17 note that the localhost call returned 400, step 9 observed note, and the quiz Q4 answer.
Unverified, and flagged in the text: the HTTP-layer step (`httpx2.ASGITransport`, `transport_security=`), the Hypothesis malformed-URL expectation, and the predicted failure counts.



- Status: PASS with minor items
- Review rounds: 4 (blocker fix review 2026-11; round number from its item 3)
- Open items: 2 (Blockers: 0; item 3 of the blocker fix review was closed in the records check on 2026-11-26, see the end of History)
- Links checked by reviewer: Not listed in the blocker fix review (2026-11). The round-3 list is under History.

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md: Open item 9 is only partly fixed. The section 10 heading at line 817 still reads 'Not verified in the brief — check in the lab before relying on it', and line 658 still says 'The 2026-11 brief could not re-open it'. The learner never sees a 'brief'. The section 5 Part 4 line was rewritten, so only these two spots remain. FIX: Change line 817 to 'Not verified in the sources — check in the lab before relying on it'. Change line 658 to 'resources.md could not re-open it'.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/resources.md: Fact 31 still carries the note '(This is "fact 6b" the lab/solution referred to.)'. lab.md and solution.md no longer mention fact 6b, so this note points to a reference that no longer exists. FIX: Delete the parenthetical '(This is "fact 6b" the lab/solution referred to.)' from fact 31.


Older review blocks, oldest first, kept as written. Headings are moved down two levels so they sit under this section. Items still open were moved to the Open items list above; a note marks where each one was.

### Earlier review record (header superseded by the one above)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 12 (Blockers: 4)
- Links checked by reviewer: https://modelcontextprotocol.io/docs/tutorials/security/authorization: matched (curl smoke tests, 401/403, separate token per API, audience check, 5xx on JWKS outage, TransportSecuritySettings and 421, JWTTokenVerifier code, Keycloak flags). It also states the `mcp.run(transport="streamable-http", port=3000)`, exact-Host and `:*` rules that resources.md omits. https://py.sdk.modelcontextprotocol.io/get-started/testing/: mostly matched (raise_exceptions, anyio_backend, inline-snapshot optional, result.meta = None), but the quoted phrase 'network wire' is not on the page (it reads 'No subprocess. No port. Nothing on a wire.'), and the page appears to show the `result.content[0].text == "3"` assertion that resources.md says it does not. https://modelcontextprotocol.io/docs/tools/inspector: matched (three clients, --cli description, example commands, Node 22.23.4+/24.22.1+/26.12.1+, unencrypted ~/.mcp-inspector/secrets.json warning).

#### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/solution.md; lab.md; exercise.md — solution.md Part 1 tests note ('resources.md, fact 6b'); lab.md Step 10 ('listed in resources.md'); exercise.md Part B test 2; lesson.md section 10 and its 'Not verified' block: The `client.list_tools()`, `.tools`, `.name` and `input_schema` call is sourced to https://py.sdk.modelcontextprotocol.io/client/ and 'resources.md fact 6b'. The rebuilt resources.md has no such page and no fact 6b. The lesson itself says list_tools is not verified, so the lab and solution contradict the lesson. The exercise requires this call in a graded test. FIX: Open the Python SDK client page, add it to resources.md with a quoted fact for list_tools and the result shape, and cite that fact number. If it cannot be verified, mark Step 10, exercise test B2 and the solution test as unverified and tell the learner to discover the call from the installed SDK (dir(client) or help). Remove the 'fact 6b' reference either way.
2. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md; lab.md — lesson.md section 6 'Layer 3' port 8000 bullet and Inspector bullet 'uv run mcp dev server.py'; section 2; lab.md Step 12 (port 8000, `uv run mcp dev`); Step 17 (port 8000 in serve_http.py): Round-2 Blocker not fixed. The claims that the SDK serves http://localhost:8000/mcp and that `uv run mcp dev server.py` starts the Inspector cite the Python SDK README. resources.md section 2 takes only the install line from the README and says it was not re-opened. These two claims have no source in resources.md. FIX: Re-open https://raw.githubusercontent.com/modelcontextprotocol/python-sdk/main/README.md and add both facts to resources.md with a quote. Otherwise mark both as unverified in the lesson and lab and tell the learner to use the port their server prints.
3. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/resources.md — Section 1, fact 26; used by lab.md Step 17 'Confirmed by the authorization page' paragraph and lesson.md section 6 last paragraph: Round-2 Blocker not fixed. The lab and lesson state that the page shows `mcp.run(transport="streamable-http", port=3000)`, that an allowed host must match the Host header exactly including the port, that a trailing `:*` accepts any port, and that the examples listen only on localhost and reject other Host headers. I confirmed the authorization page says all of this, but fact 26 records none of it, so the claims are unsourced under the rules. The lab also cites a review ('opened in review') in place of resources.md. FIX: Extend fact 26 with the page wording: 'The examples listen only on localhost and reject requests with any other Host header'; the Python example `mcp.run(transport="streamable-http", port=3000)`; 'A host must match the Host header exactly, including the port if it has one, and an origin must include its scheme. End an entry with `:*` to accept any port.' Then change the lab line to cite resources.md fact 26.
4. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/resources.md — Section 1, fact 23; used by lesson.md section 3.8, the line after the iss table: Round-2 Blocker not fixed. The lesson says 'Do not case-fold, elide default ports...' and 'Apply this check before sending the code to any token endpoint.' Fact 23 lists neither default-port elision nor the timing rule. The authorization guide I opened confirms the timing ('Before it exchanges the code, it must validate iss ... without normalizing either value'). The lesson's 3-row table also merges the spec's 4 rows. FIX: Add both statements to fact 23 with exact wording from the draft auth spec or the guide page, or remove them from the lesson. Note in fact 23 that the lesson's table merges rows, or split it into the spec's four rows.
5. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md; lab.md — lesson.md line 13 (Cost note); lab.md line 11 (Cost): Both files put the phrase 'no subprocess, port or network wire' in quotation marks and attribute it to the testing page. The page I opened says 'No subprocess. No port. Nothing on a wire.' The quoted wording is not on the page. FIX: Quote the page's actual words ('No subprocess. No port. Nothing on a wire.') or drop the quotation marks and paraphrase. Update resources.md fact 1 to record the exact wording.
6. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/resources.md — Section 1, fact 4 and Reference A 'Changes' note; lesson.md section 3.4: resources.md and the lesson say the testing page does not show a specific field assertion and that `result.content[0].text == "3"` is the content team's own example. The processed text of the page I opened says that, without inline-snapshot, you can assert on individual fields 'such as `result.content[0].text == "3"`'. The two accounts disagree, and the fetch tool returns summaries, so it is unclear which is right. FIX: Re-open the testing page, take the exact sentence, and correct fact 4, Reference A and lesson 3.4 so the attribution matches what the page says. Do not label an expression as 'ours' if the page shows it.
7. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md — Section 3.8 Attack 3 'One fix' ('SSRF MUST be considered when deployed server-side'); resources.md fact 21: Round-2 Minor not fixed. The sentence leaves out the subject. The page's requirement is for MCP clients deployed to a server and concerns OAuth-related fetches. As written it reads as if it applies to any server-side deployment. FIX: Reword in both places: 'MCP clients deployed to a server MUST consider SSRF risks when fetching OAuth-related URLs.'
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md — Section 3.7 Group 4, definition of DNS rebinding: Round-2 Minor not fixed. 'DNS rebinding is an attack in which a web page in your browser reaches a server on your own machine' has no source and is not labelled as the content team's wording. FIX: Label it as the content team's plain-language definition, or use the best-practices page's wording (a domain that resolves to a safe IP at check time and to an internal one later).
9. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md — Section 5, Part 4, last bullet ('Brief line "present (either metadata value)"'): Round-2 Minor not fixed. Learner-facing text refers to an internal 'brief' that the learner never sees. The same applies in section 10 ('the brief notes', 'The brief does not say...'). FIX: Rewrite as 'The table row "iss present (either metadata value)" means the comparison runs whether supported is true or false, which the code does.' Replace 'the brief' elsewhere with 'resources.md' or 'the sources'.
10. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/exercise.md — Part E (E1 is_safe_url, E2 downstream_headers, E3 check_iss): Part E repeats lab steps 14 to 16 almost exactly: the same ipaddress blocklist, the same IPv4-mapped unwrap, the same audience check, the same no-argument downstream_headers and the same check_iss, and E3 gives the logic outright. The learner can copy from the lab. The exercise is meant to differ from the lab. FIX: Change the E-part scenario so it is not a copy. For example, require the learner to design the redirect-hop loop and a different audience or scope rule, and drop the sentence-by-sentence description of check_iss. Keep the mutation checks.
11. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lab.md; lesson.md — lab.md Step 1 (`MCPServer("Tickets")`) versus lesson.md section 5 and section 2 (`MCPServer("tickets")`, 'same server name as 5.3'): The lab uses 'Tickets' and the lesson uses 'tickets'. The lesson says it matches the 5.3 name `tickets`. This is a naming mismatch within the topic. FIX: Use `MCPServer("tickets")` in lab.md Step 1.
12. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/resources.md — Section 5 Resources table; review.md header: The table has 7 rows, over the limit of 6 recorded in the round-1 note, and this was never trimmed. review.md still reads 'Status: NOT REVIEWED / Review rounds: 1' above the extension block. FIX: Merge or drop a row, for example fold the Tools spec into the Handling errors row or mark one Optional row as removed. Refresh the review.md status block.

#### Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/resources.md with all 8 sections and 27 key facts.

Could not verify:
- The 5.3 and 5.6 lesson.md files did not exist, so whether the learner's server uses `MCPServer` or the older `FastMCP` is unconfirmed.
- The Python SDK migration guide and "What's new in v2" were not opened.
- The /testing/ and /v2/testing/ pages returned 404.
- The Inspector CLI and load-testing pages were not opened.
- The PyPI page says Python >=3.10 and the README says 3.11+; not reconciled.
- OWASP MCP Top 10 was seen only in a search snippet, so it is not cited.

Defect to fix: the Resources table has 7 rows against a limit of 6. I left a note in the file instead of trimming it.

- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/lesson.md

Missing from brief (lesson written without them, listed in its "Not verified" block):
- How the Python `Client` surfaces a protocol error (unknown tool) to a test.
- The client call for listing tools (`list_tools` appears only in the 5.6 brief).
- Which package provides the `anyio` pytest marker.
- How to test rate limits or timeouts; Inspector CLI usage for a Python server.

Unsure:
- Host/Origin default behaviour: the 5.7 brief (fact 26) and the 5.6 brief (fact 25) disagree.
- 5.3 and 5.6 lesson.md do not exist yet, so the ticket-server names are mine.
- No TOPICS.md note names 5.7.
- Practice Builder: Wrote all 7 files for topic 5.7 in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do:
- Nothing was run. Expected pytest counts and outputs are unverified.
- The lesson does not give how the Python Client reports an unknown tool, or the call that lists tools. The lab has the learner find out how an unknown tool is reported by running it. The `list_tools` / `.tools` call is a flagged guess, marked as such in lab step 10 and in the solution's tool-list test. The solution's unknown-tool test is a template.
- lab.md, exercise.md and the other files already existed in the folder and were overwritten without being read first.

---

### Blocker fix review — 5.7 (2026-11)

- Status: PASS with minor items
- Open items: 3 (Blockers: 0)

#### Open items

(Items 1, 2 are still open and moved to the Open items list at the top of this file.)

3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.7-mcp-testing-and-security/review.md: The header still reads 'Status: NEEDS FIX (blockers open)' and 'Open items: 12 (Blockers: 4)'. On re-review, all 4 Blockers and items 5 to 8 and 10 to 12 are resolved, so the header is out of date. FIX: Update the status block: round 4, PASS, with Minor items open (the 'brief' wording and the stale fact 6b note).

#### Records check (2026-11-26)

Added when this record was tidied. It is a check of this file only, not a new content review.

- Item 3 above is closed. The header now reads round 4, PASS with minor items, and lists the two Minor items it names (the 'brief' wording and the stale fact 6b note). The old NEEDS FIX header and its 12 items are kept under History.
- Open items after this check: 2 (Blockers: 0), items 1 and 2. Status stays PASS with minor items.
