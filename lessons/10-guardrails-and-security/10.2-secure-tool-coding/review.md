# Review — 10.2 Secure coding for tools: validating input, unsafe commands and file paths, secrets, safe error messages

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 2
- Open items: 5 (Blockers: 0)
- New problems from the fixes: Minor: the 2026-12-02 re-check made some wording too cautious, and the lesson now disagrees with itself in places. (1) lesson.md 3.19 line 338 and 3.19b mark the OWASP quote 'Ensure that these mounts are mounted in by the orchestrator and never built-in' as unconfirmed. My fetch of the OWASP page today shows it in section 5.1, with 'will leak the secret with the container definition'. (2) lesson.md line 339 and 3.19b line 367 call the restart point unconfirmed. Line 345 still says 'OWASP says a restart alone does not revoke a stolen credential'. Today's fetch shows section 2.4 says 'restarting a client process does not revoke credentials issued by the backing service'. Use that wording and remove the unconfirmed tags. (3) lesson.md 3.18 line 320 says the `mcp.middleware` attribute and the outermost-first order were not seen again. Today's middleware page confirms both ('exposed as mcp.middleware'; 'runs outermost-first, so middleware[0] is the one closest to the wire'), so the caveat can go. resources.md 8c says the same and needs the same change. (4) resources.md facts 74-80 still carry the unconfirmed quotes and the wrong '2.7.3'/'2.7.4' labels. Fact 80b corrects them, but facts 77, 78 and 80 were left as they were, so the brief disagrees with itself. Fix those facts in place. Also: the results of item 2's link check are recorded in resources.md 8c, not in review.md as that item asked. Links I checked today: OWASP Secrets Management, partial match (the 5.1, 5.2, 2.4 and 2.7 text matched; 2.6 has no tamper, timestamp or 'when used' items); SDK middleware page, match; SDK tools page, match on 'Input should be less than or equal to 50', returned as the tool result, with no is_error shown.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md: Section 3.17 Semgrep bullet (line 312) still says 'Semgrep is described but not practised in this topic. Part 14 and the lab run Bandit, gitleaks and pre-commit only'. The cheatsheet says the same. Both contradict lab.md Step 18 item 2b, which has an optional `semgrep scan scan_demo` run. FIX: Reword 3.17 and the cheatsheet to: 'Semgrep is optional practice only (lab Step 18, item 2b). No rule set is named, so treat any result as unverified.' Or remove item 2b from the lab.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md: Section 6, secrets-manager routine step 5 (line 1414) states as OWASP fact 'who asked, for what system and role ... when it was used ... resist tampering and carry correct timestamps'. Section 3.19b now says not to quote the 'when used' event. The live page (re-checked 2026-12-02) shows section 2.6 lists: access requests, approvals and rejections (requesting identity, target secret, role); creation, rotation and revocation; auth errors and attempts to access expired credentials; and admin actions. Tamper resistance and timestamps appear only as a pointer to the Logging Cheat Sheet. FIX: Rewrite step 5 to use the 2.6 list: access requests, approvals and rejections, with identity, target secret and role; creation, rotation and revocation; attempts to access expired credentials. Say that tamper resistance and timestamps are covered by the OWASP Logging Cheat Sheet, which the page points to.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lab.md: Header lines 7 and 11 and line 466 still say 'Steps 10 to 19'. The 'What you have now (Steps 0 to 20)' summary does not mention what Step 20 produces. FIX: Change 'Steps 10 to 19' to 'Steps 10 to 20' in all three places and adjust the time estimate. Add a summary bullet: test_security.py updated for a mounted-file key (9 tests), with a rotation test.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md: Section 5 Setup claims that the four server MUST duties are the same in spec 2025-06-18 and 2026-07-28, but cites only the 2026-07-28 page. FIX: Cite https://modelcontextprotocol.io/specification/2025-06-18/server/tools beside the 2026 link. Add it to section 10 Sources and to the resources.md tables.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lab.md: Step 6 id_ok block (around line 1133) still writes set("0123456789") inline. Lesson Part 4 uses a module-level DIGITS constant, so the lab and the lesson use different names for the same code. FIX: Add `DIGITS = set("0123456789")` above get_api_key in lab Step 6 and use `set(ticket_id[2:]) <= DIGITS`.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 38 run, 35 passed, 2 reported failures before fixes; not run: Deepening scope: 1 Python fragment not runnable on its own (lab.md line 959, indented prefix check). Not Python, not run: lab.md bash at lines 487, 506, 1116 (1116 runs bandit, needs install); lesson.md bash at line 1036 and yaml at line 1045 (gitleaks/pre-commit, needs installs). No live, paid, Docker, cloud, network or port-binding calls. Dependencies not re-derived this run: server.py (Steps 4-6 result) copied from the earlier run. Supplements used: conftest for lesson Part 11 client fixture; two imports added for lesson Part 15 (as-written result is recorded as a failure). Intended failures counted as PASS: debug.md broken notes_server (4 failed, 1 passed as described) and lab Step 1/3 vulnerable server (4 failed, 1 passed).
- Links checked: None of the 3 links could be checked. Both attempts failed with a WebFetch rate-limit error ('You've hit your 5-hour limit'): 1) https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html, not checked (fetch failed). 2) https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/, not checked (fetch failed). 3) A third URL was not tried because the limit applied to all fetches. Accuracy was judged against resources.md only. The earlier rounds' link checks in review.md (middleware, authorization and OWASP Command Injection pages, all matched) were not repeated this round.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lab.md — Step 20, 'You should see' (Step 5 '9 passed'; Step 6 'two tests fail ... and 7 passed'; after restore '9 passed'), and Do-this items 2, 5 and 6 ('Run pytest -q'): Step 20 runs a bare `pytest -q` in work/. By then work/ also holds test_optinj, test_nofollow, test_sqlsafe, test_ssrf, test_schema, test_caps, test_unicode, test_ratelimit and test_limited from Steps 11 to 19, about 51 more tests. So the run reports about 60 tests, not 9, and the 7 and 9 counts are wrong. A learner working alone will think their setup is broken. The hedge 'If your count differs, count your own tests first' does not fix a count that is wrong for everyone. FIX: Change the commands in Step 20 items 2, 5 and 6 to `pytest -q test_security.py`, and keep the expected counts at 9, then 7 passed with 2 failed, then 9. Or keep the bare `pytest -q` and give the full-folder totals.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/resources.md — Facts 69, 70, 74-80 (middleware page and OWASP Secrets Management page); lesson.md sections 3.18, 3.19 and 3.19b: Round-3 link check not done. Both WebFetch calls failed with a rate-limit error ('You've hit your 5-hour limit'): the OWASP Secrets Management page and the SDK middleware page. This review could not confirm against the live pages the newest material: the sidecar, lifecycle, dynamic-secret and audit quotes in 3.19b, and the SERVER_BUSY and provisional wording in 3.18. This is a gap in the review, not a known defect in the content. FIX: Re-run the link check when WebFetch is available. Open the OWASP Secrets Management cheat sheet (check the section 5.1, 5.2, 2.4, 2.6 and 2.7.x quotes), the SDK middleware page and one more page, such as the SDK tools page for the 'Input should be less than or equal to 50' text. Record the results in review.md.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md — Section 3.17, Semgrep bullet ('Semgrep is described but not practised in this topic. Part 14 and the lab run Bandit, gitleaks and pre-commit only'); cheatsheet.md line 155 ('Semgrep is described but not practised'): The lesson and the cheatsheet contradict lab.md Step 18 item 2b. That item now has an optional `semgrep scan scan_demo` run, with steps for recording the result. FIX: Reword 3.17 and the cheatsheet to: 'Semgrep is optional practice only (lab Step 18, item 2b). No rule set is named, so treat any result as unverified.' Or remove item 2b from the lab.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md — Section 6, 'Secrets managers (added 2026-11, deepening)', routine step 5 ('who asked, for what system and role ... when it was used'): Section 3.19b and resources.md fact 80 and 8b say the 'who requested ... system and role' and 'when used ... by whom/what' audit wordings were reported by a reviewer and were not confirmed in the 2026-12-01 re-read. Section 6 step 5 states them as fact with no caveat. FIX: Add the same caveat to step 5: '(two of these events were not re-confirmed on the page; see 3.19b)'. Or keep only the confirmed events: approval, expired-secret reuse, tamper resistance and timestamps.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lab.md — Header lines 7 and 11 ('Steps 10 to 19 ... take about 2 to 3 hours more'; 'Cost: none, including Steps 10 to 19'); line 466 ('Steps 10 to 19 below go deeper'); 'What you have now (Steps 0 to 20)' summary: Step 20 (mounted-file secret) was added, but the time estimate, the cost line and the bridge sentence still say Steps 10 to 19. The final summary does not mention what Step 20 produces: the updated test_security.py with 9 tests and the file-based get_api_key. FIX: Change 'Steps 10 to 19' to 'Steps 10 to 20' in those three places and adjust the time estimate. Add a bullet to the final summary: 'test_security.py updated for a mounted-file key (9 tests), with a rotation test.'
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md — Section 5, Setup, paragraph 2 ('The four server MUST duties ... are the same in both spec versions'): This is carried over from the earlier review. The claim compares spec 2025-06-18 with 2026-07-28 but cites only the 2026-07-28 page. resources.md section 4 says the 2025-06-18 page was opened, but its URL is not cited here or in section 10. FIX: Cite https://modelcontextprotocol.io/specification/2025-06-18/server/tools beside the 2026 link, and add it to section 10 Sources and to the resources.md tables.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lab.md — Step 6, id_ok block (`set(ticket_id[2:]) <= set("0123456789")  # explicit ASCII digits ...`): This is carried over. The lesson's Part 4 and the solution use a module-level `DIGITS` constant. The lab writes the set inline with a long comment, so the lesson and the lab use different names for the same code. FIX: Add `DIGITS = set("0123456789")` above `get_api_key` in lab Step 6 and use `set(ticket_id[2:]) <= DIGITS`, as in lesson Part 4.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/resources.md. I added 44 key facts (30-73) in subsections 1b-1j, plus setup facts, 4 code samples (D-G), version notes, 6 resources, team advice and unverified items. Existing content is unchanged. All additions are marked "(added 2026-11, deepening)".

Audit bullets:
- Argument/option injection and `--`: VERIFIED (OWASP only; Python subprocess docs not re-read).
- TOCTOU, symlinks, O_NOFOLLOW, directory-fd opens: PARTLY VERIFIED (os docs page cut off; flag meanings from the Linux man page only).
- SQL/NoSQL injection: PARTLY VERIFIED (SQL verified; NoSQL NOT VERIFIED).
- SSRF defence built and tested: VERIFIED (facts only; the build and test are team advice).
- Pydantic/Annotated validation: PARTLY VERIFIED (`ge`, `le`, `gt`, `max_length` verified; `min_length`, `pattern` not).
- Output size and resource limits: PARTLY VERIFIED (`resource` and OWASP LLM10; no source for capping output size).
- Unicode, homoglyphs, case-insensitive filesystems: PARTLY VERIFIED (case-insensitive default behaviour unconfirmed).
- Secret scanning and SAST: PARTLY VERIFIED (gitleaks, Bandit and pre-commit verified; Semgrep `--config` not).
- Rate-limit and access-control MUSTs: PARTLY VERIFIED (concurrency-cap middleware and `get_access_token` verified; no time-window limiter or per-tool example).
- Shallow: secrets manager: NOT VERIFIED (not researched).
- Lesson Builder: 10.2 deepening done. Edited lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/.

Added, all marked "(added 2026-11, deepening)":
- Concept sections 3.9–3.19
- Extra review steps and a layer diagram
- Code Parts 7–15
- Real-world, limits, mistakes 18–28, explain-it-back prompts 4–7, and sources
- Cheatsheet section 10

Every audit bullet is covered. I did not cover:
- NoSQL injection: no official source, so the lesson says so.
- Secrets managers: kept at OWASP guidance only.

Code-check.md showed no defects. I could not read CODE_CHECK.md (Grep was disabled and I never opened it). Parts 7–15 are unrun. Several stdlib calls in them are not in the brief and are flagged in the lesson.
- Practice Builder: Extended the 10.2 practice set for the deepening (lesson.md and resources.md were already deepened, so I only touched practice files). Nothing was run.

Folder: /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/
- lab.md: new Steps 10-19, all offline with expected output. Steps: setup, `--` option injection, O_NOFOLLOW/dir_fd, SQL placeholders, SSRF with a fake resolver, Field constraints, size caps and timeouts, Unicode, scanners, rate limit and scope check.
- exercise.md: new Part B (B1-B4, tests T9-T16).
- debug.md: planted fault 4 (SQL built with an f-string), symptom S4.
- solution.md: fault 4 fix and test; Part C reference for exercise Part B.
- rubric.md: Part B must-haves, quality items and gaps.
- quiz.md: questions 11-18 with answers.
- interview.md: senior questions 6-9.

## Current status (deepening pass, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 9 (Blockers: 0)
- Audit gaps still open: 1
- Offline code run: 38 run, 35 passed, 2 reported failures before fixes; not run: Deepening scope: 1 Python fragment not runnable on its own (lab.md line 959, indented prefix check). Not Python, not run: lab.md bash at lines 487, 506, 1116 (1116 runs bandit, needs install); lesson.md bash at line 1036 and yaml at line 1045 (gitleaks/pre-commit, needs installs). No live, paid, Docker, cloud, network or port-binding calls. Dependencies not re-derived this run: server.py (Steps 4-6 result) copied from the earlier run. Supplements used: conftest for lesson Part 11 client fixture; two imports added for lesson Part 15 (as-written result is recorded as a failure). Intended failures counted as PASS: debug.md broken notes_server (4 failed, 1 passed as described) and lab Step 1/3 vulnerable server (4 failed, 1 passed).
- Links checked: 1) https://py.sdk.modelcontextprotocol.io/v2/advanced/middleware/ matched. Confirmed: the async (ctx, call_next) signature; MCPServer(name, middleware=[...]) exposed as mcp.middleware; the list runs outermost-first; middleware is marked provisional; the concurrency-cap example with SERVER_BUSY = 1 and its prose; a raised MCPError goes to the client application, not the model, and the connection stays up; there is no time-window or per-caller limiter. 2) https://py.sdk.modelcontextprotocol.io/v2/run/authorization/ matched. Confirmed: the verify_token signature; the four AuthSettings fields; ValueError when token_verifier and auth are not passed together; 401 with WWW-Authenticate; the get_access_token import path and its fields; the phrase 'hook for per-tool rules'; no per-tool scope declaration; None over stdio and in memory; pydantic only imported, never given an install step. 3) https://cheatsheetseries.owasp.org/cheatsheets/OS_Command_Injection_Defense_Cheat_Sheet.html matched. Confirmed: 'Every OS Command Injection is also an Argument Injection'; the curl --help example; the names of options 1 to 3 and the two layers of option 3; the ^[a-z0-9]{3,10}$ allowlist; the '--' advice; '--' does not prevent additional transfers, --globoff and SSRF; the wget --directory-prefix override leading to remote command execution; no git example. One nuance: the vulnerable function is escapeshellcmd(), which the lesson does not name (item 4). A 4th fetch, of the OWASP Secrets Management page, failed because of a rate limit.

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md — Section 3.19 'Secrets managers: how far this lesson goes', Section 6 'Secrets managers (added 2026-11, deepening)', Section 7 Alternatives row 'A secret manager or mounted secret file'; resources.md 7b last bullet: The audit's shallow bullet ("secrets manager 'not covered in this lesson'") is still not closed. The new 3.19 section restates three OWASP rules in one paragraph and says the topic was "not researched", then defers to 13.6. That is a deliberate choice of scope, not a statement that official sources could not verify it. The OWASP Secrets Management cheat sheet is already in the brief and was never mined for how a secret manager or mounted secret actually reaches a tool. The lesson teaches no mechanism, no example and no failure modes for reading a secret from a manager or a mounted file instead of an environment variable. FIX: Re-open the OWASP Secrets Management cheat sheet. Record as numbered facts in resources.md what it says on secret managers (central store, access policy, audit), short-lived or dynamic secrets, rotation, and how secrets are injected (mounted files or volumes, sidecar, environment variables). Then add teaching to 3.19: the mechanism, a small learning-prototype get_api_key() that reads a mounted file (for example from a path set in config), its failure modes (file missing, wrong permissions, a stale value after rotation, logging the path or the value), and one test using tmp_path. If the page does not cover an item, say so plainly in 3.19 and in resources.md section 8b instead of 'not researched'.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lab.md — Step 15, sentence before the test_schema.py block ("the lesson does not say which for schema failures"); also solution.md Part C 'Why each test is shaped this way', T10 bullet, and exercise.md T10: This contradicts the lesson. Lesson 3.14 (fact 51, PYTOOLS) says limit=999 comes back as the tool result with "Input should be less than or equal to 50". Section 4 step 2 and the diagram (fact 26, PYERR) say a schema failure is a tool error and the function never runs. The lab, the exercise and the solution tell the learner the lesson is silent on this. FIX: Change the lab, exercise and solution text to say that the lesson (PYTOOLS, PYERR) expects a tool result with is_error true. Keep the outcome() helper as a check that the learner's SDK version behaves as documented, and tell the learner to record a raised exception as a deviation from the docs.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lab.md — Step 14, paragraph 'Which host text is compared' and Do-this item 6: The lab misdescribes the lesson's Part 10. It says Part 10 'compares urlsplit(url).hostname instead' and asks the learner to 'use parts.hostname in both places (as the lesson's Part 10 does)'. In fact Part 10 requires parts.netloc == parts.hostname AND hostname in ALLOWED_HOSTS, so under Part 10 the TICKETS.example.com case is still refused. The lab's item 6 experiment and its interpretation ('the code would be case-insensitive on purpose') do not match the lesson's code. The lesson and lab teach two different gate-1 designs without saying so accurately. FIX: Rewrite the paragraph to state Part 10's actual rule (netloc must equal hostname, and hostname must be on the allowlist). Rephrase item 6 as 'drop the netloc check and compare only parts.hostname' (a variant that neither file uses), so the experiment still shows what .hostname does. Or align lab and lesson on one gate-1 rule.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md — Section 3.9, sentence on the OWASP PHP/wget example: The lesson says 'with wget, an attacker can override the original --directory-prefix option, which enables remote command execution. escapeshellarg() makes the injected text one quoted argument.' The OWASP page shows that the vulnerable code uses escapeshellcmd(), which still lets the extra parameter through, and that escapeshellarg() is the safer fix. Without naming escapeshellcmd(), the learner cannot tell which escaping failed. This sits awkwardly with Option 2, which the lesson presents as escaping in general. FIX: Name escapeshellcmd() as the function that lets the override through, and escapeshellarg() as the page's safe approach. Mirror this in resources.md fact 32.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md — Section 3.18 'Authorization' and Part 15 'What this prototype still does not do': Access control is implemented only as require_scope(), tested with a monkeypatched token. The TokenVerifier/AuthSettings wiring is described in prose only, and there is no test that a request without a token gets a 401. The authorization page has a StaticTokenVerifier server setup, which resources.md reference F deliberately omitted. FIX: Add the page's StaticTokenVerifier + AuthSettings setup as reference code in resources.md, with exact names. In the lesson, show a minimal HTTP-transport sketch that wires token_verifier= and auth= together, and state what remains untested in-memory (the 401 path) and how a learner would check it.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md — Part 13, the two comment lines after `inputs = [...]` (the literal 'Ⅰ.txt', 'Ç.txt' lines ending in ':'): The code says the characters are written as \N{...} escapes so that 'an editor cannot normalise them'. It then adds comments with the same characters typed as literals, which an editor can normalise. Both lines also end in a stray ':'. FIX: Delete the two literal-character comment lines, or replace them with code-point descriptions only.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md — Section 10, list 'Not verified in the brief', third bullet (ToolError text format): A confirmed fact (the ToolError prefix format, confirmed on PYERR) sits under the heading 'Not verified in the brief'. FIX: Move that bullet out of the not-verified list, or reword it as a note on test style.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md — Part 14 and lab.md Step 18: Semgrep is introduced in 3.17 (install command, `semgrep scan`, exit code 0 without --error) but is missing from both the Part 14 commands and the lab's scanner step. The learner never runs or observes it, even though the audit bullet names semgrep. FIX: Add an optional `semgrep scan` and `semgrep scan --error` run to Part 14 and lab Step 18. Record what it reports, and state that no rule set is named because --config was not on the pages read.
9. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/resources.md — Fact 16, reading note (line 5); lesson.md Section 5 Setup; lab.md Step 6: Minor items carried over from the earlier review are still open. Fact 16 lists `%2e%2e%5c`, while the page as fetched shows `%2e%2e\`. The reading note still says the 5.3 and 10.1 lessons do not exist. The lesson Setup claim that both spec versions have the same MUSTs is cited only to the 2026-07-28 page. Lab Step 6 does not use the lesson's DIGITS constant, and its test is named test_failed_compression_is_not_success where the lesson uses test_failed_compression_is_not_reported_as_success. FIX: Apply the five fixes listed in review.md open items 1 to 5.

### Audit gaps still open

1. Shallow: secrets manager 'not covered in this lesson'. Lesson 3.19 and section 6 still give only a pointer to OWASP and a deferral to 13.6 ('not researched'). This is a scope deferral, not a bullet marked as unverifiable after trying the official source. No mechanism, example or failure modes are taught.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/resources.md. I added 44 key facts (30-73) in subsections 1b-1j, plus setup facts, 4 code samples (D-G), version notes, 6 resources, team advice and unverified items. Existing content is unchanged. All additions are marked "(added 2026-11, deepening)".

Audit bullets:
- Argument/option injection and `--`: VERIFIED (OWASP only; Python subprocess docs not re-read).
- TOCTOU, symlinks, O_NOFOLLOW, directory-fd opens: PARTLY VERIFIED (os docs page cut off; flag meanings from the Linux man page only).
- SQL/NoSQL injection: PARTLY VERIFIED (SQL verified; NoSQL NOT VERIFIED).
- SSRF defence built and tested: VERIFIED (facts only; the build and test are team advice).
- Pydantic/Annotated validation: PARTLY VERIFIED (`ge`, `le`, `gt`, `max_length` verified; `min_length`, `pattern` not).
- Output size and resource limits: PARTLY VERIFIED (`resource` and OWASP LLM10; no source for capping output size).
- Unicode, homoglyphs, case-insensitive filesystems: PARTLY VERIFIED (case-insensitive default behaviour unconfirmed).
- Secret scanning and SAST: PARTLY VERIFIED (gitleaks, Bandit and pre-commit verified; Semgrep `--config` not).
- Rate-limit and access-control MUSTs: PARTLY VERIFIED (concurrency-cap middleware and `get_access_token` verified; no time-window limiter or per-tool example).
- Shallow: secrets manager: NOT VERIFIED (not researched).
- Lesson Builder: 10.2 deepening done. Edited lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/.

Added, all marked "(added 2026-11, deepening)":
- Concept sections 3.9–3.19
- Extra review steps and a layer diagram
- Code Parts 7–15
- Real-world, limits, mistakes 18–28, explain-it-back prompts 4–7, and sources
- Cheatsheet section 10

Every audit bullet is covered. I did not cover:
- NoSQL injection: no official source, so the lesson says so.
- Secrets managers: kept at OWASP guidance only.

Code-check.md showed no defects. I could not read CODE_CHECK.md (Grep was disabled and I never opened it). Parts 7–15 are unrun. Several stdlib calls in them are not in the brief and are flagged in the lesson.
- Practice Builder: Extended the 10.2 practice set for the deepening (lesson.md and resources.md were already deepened, so I only touched practice files). Nothing was run.

Folder: /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/
- lab.md: new Steps 10-19, all offline with expected output. Steps: setup, `--` option injection, O_NOFOLLOW/dir_fd, SQL placeholders, SSRF with a fake resolver, Field constraints, size caps and timeouts, Unicode, scanners, rate limit and scope check.
- exercise.md: new Part B (B1-B4, tests T9-T16).
- debug.md: planted fault 4 (SQL built with an f-string), symptom S4.
- solution.md: fault 4 fix and test; Part C reference for exercise Part B.
- rubric.md: Part B must-haves, quality items and gaps.
- quiz.md: questions 11-18 with answers.
- interview.md: senior questions 6-9.

Code-check: code-check.md and the CODE_CHECK.md rows show no real defects, so no fixes. I did not find the "#### 10.2" heading in DEPTH_AUDIT.md (Grep is disabled), so I worked from the lesson's existing deepened sections.


- Status: PASS with minor items
- Review rounds: 3
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: 1) https://py.sdk.modelcontextprotocol.io/v2/servers/handling-errors/ - matched (ToolError prefix and is_error=True, uncaught exception masked and logged at ERROR, MCPError forwarded verbatim, schema rejection, caplog, returned string is is_error=False). 2) https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices - matched (local server risks and stdio, token passthrough MUST NOT and four risks, state handle MUST NOT and SHOULDs, SSRF ranges and the manual-validation warning, scope minimization). 3) https://modelcontextprotocol.io/specification/2026-07-28/server/tools - matched (the four server MUSTs, two error channels, annotations untrusted, no-parameter schema, x-mcp-header, stateful tools handle guidance). I also opened https://py.sdk.modelcontextprotocol.io/get-started/testing/ (matched), https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html (matched) and https://community.owasp.org/attacks/Path_Traversal (matched, except the Windows payload string noted above).

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/resources.md — Fact 16 (OWASP Path Traversal): The brief says the Windows form is `..\` (`%2e%2e%5c`). The page, as the fetch tool returned it, lists `%2e%2e\`, not `%2e%2e%5c`. It also gives `/etc/passwd` only as a `get-files?file=` example. The lesson (section 3.4) repeats the payload list as OWASP's. The page was read through a summarising tool, so the exact payload string could not be confirmed either way. FIX: Drop the `%2e%2e%5c` form from fact 16, or mark it as not seen on the page. Say that the page shows `%2e%2e\` for the Windows form. Keep the lesson's wording to forms the page actually lists.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/resources.md — Reading note (line 5) and section 8: The brief says no lesson.md exists yet for 10.1 or 5.3, and that names come from official docs only. Both lessons now exist (05-mcp/5.3-build-mcp-server and 10-guardrails-and-security/10.1-agent-threat-model). The 5.3 lesson uses `MCPServer`, `ToolError`, spec 2025-06-18 and the three SDK error behaviours, so it matches this lesson. The brief's statement is out of date. FIX: Update the reading note to say the 5.3 lesson now exists and was checked for the same class names, the same spec version (2025-06-18) and the same three SDK error behaviours. Do the same for 10.1 if it was compared.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md — Section 5, Setup (the sentence that the four MUST duties are the same in both spec versions): The claim is about spec 2025-06-18 versus 2026-07-28, but it is cited only to the 2026-07-28 page. The 2025-06-18 page is named in resources.md section 4 and is what the 5.3 lesson cites. FIX: Cite https://modelcontextprotocol.io/specification/2025-06-18/server/tools next to the 2026 link for that sentence, and list it in section 10 Sources and in resources.md.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lab.md — Step 6, the id_ok block: The lab writes `set("0123456789")` inline with a long comment. The lesson Part 4 defines a module-level `DIGITS` constant and the solution uses `DIGITS`. The test name `test_failed_compression_is_not_success` in the lab also differs from `test_failed_compression_is_not_reported_as_success` in the lesson. Behaviour is the same, but the names differ between lesson and lab. FIX: Use `DIGITS = set("0123456789")` in lab Step 6, as in the lesson. Rename the lab test to match the lesson, or say the rename is deliberate.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md — Section 10 and Section 5 (URLs for the SDK error page): This lesson cites `/v2/servers/handling-errors/`. The 5.3 lesson cites `/servers/handling-errors/` (no `/v2/`). The page I opened matches this lesson's claims. A learner moving between the two lessons may land on different pages with different content. FIX: Add one line saying 10.2 uses the v2 docs path on purpose, and that the 5.3 lesson links the unversioned path.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/resources.md with all 8 sections and 29 key facts. TOPICS.md has no note naming 10.2.

Could not verify:
- The Python SDK testing pages at /v2/testing/ and /testing/index.md returned 404. I used /get-started/testing/, which does not state its SDK version.
- GitHub says Python 3.11+, PyPI says >=3.10. The two disagree.
- No official source gives a complete safe-path-join function or an is_error test assertion.
- The v1 FastMCP testing helper name comes only from a search summary.
- I did not open the MCP Authorization spec or any community MCP-security list.
- Lesson Builder: Written: /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/lesson.md

Missing from brief (left out of code, flagged in lesson): `caplog` usage; symlink creation in a test; `subprocess` output capture; a no-subprocess library alternative; access-control and rate-limit reference code; a 10.1 lesson to align names with.

Unsure: `safe_path`, the `gzip` tool and all tests are team-written and unrun; `is_error` value on success and the `ToolError` prefix text are unconfirmed; 5.3 cites spec 2025-06-18 and Python 3.10, this lesson 2026-07-28 and 3.11. JD wording was read from curriculum/JD.md.

- Practice Builder: Wrote all 7 files for 10.2 in /Users/coschool/Documents/Agentic_AI_engg/lessons/10-guardrails-and-security/10.2-secure-tool-coding/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Nothing was run. Four items go beyond lesson.md, and each is flagged in the files as "check":
- symlink creation (Path.symlink_to)
- pytest's caplog
- grep flags and exit status in the debug solution
- whether gzip is installed

The exercise server is a new "reports" server, not the lab's "attachments" one. The debug task has three faults: containment checked before resolve, a shell f-string, and exception text in a ToolError.

TOPICS.md has no note naming 10.2, and I did not read the "Notes for the content team" section.
