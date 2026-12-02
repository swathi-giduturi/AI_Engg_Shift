# Review — 1.5 Calling HTTP APIs: requests, responses, status codes, headers, timeouts

## Current status (blocker fix round, 2026-11-27)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 9
- Open items: 1 (Blockers: 0)
- New problems from the fixes: One minor contradiction. lesson.md section 3.18 (line 444) ends with "so do not assume the async class behaves differently without checking". That tells the learner to assume AsyncHTTPTransport(retries=) behaves the same as HTTPTransport. But lesson section 7 (line 1196), section 10 (line 1448) and resources.md section 8 (line 309) all say it is not verified whether it behaves the same. The transports page does not mention AsyncHTTPTransport at all; I checked this on 2026-11-27. Fix: change the sentence to "so do not assume the async class behaves the same without checking". Severity: Minor.

Checks done:
- Transports page (https://www.python-httpx.org/advanced/transports/), opened: matches resources.md facts 76 and 77 and the lesson's 3.18, 3.20 and section 7 text. It has the ConnectError/ConnectTimeout retries sentence, tenacity for read/write errors and 503, BaseTransport/AsyncBaseTransport, and the handle_request/handle_async_request docstrings.
- Claude errors page (https://platform.claude.com/docs/en/api/errors), opened: the row "`httpx2.TransportError` (`httpx2` is the SDK's HTTP library)" matches fact 78, lesson section 7 line 1207 and resources.md section 7 line 287.

Closed items (count of 9 = 7 of the 8 open items plus both audit gaps):
- Items 1-7.
- Audit gap 1 (transports now sourced, lab Step 21 added).
- Audit gap 2 (retries= taught in 3.18 and sourced as fact 76).

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.5-calling-http-apis/code-check.md: Item 8 is still open. The deepening run table does not list lesson Part 8 (TracingTransport), the section 3.14 / lab Step 21 part A generator-upload probe, or the new lab Step 21 part B (tracing_lab.py), either as run or as NOT RUN. A search of code-check.md for 'Part 8', 'TracingTransport', 'upload', '3.14' and 'Step 21' finds nothing. FIX: At the next code-check run, run lesson Part 8, lab Step 21 part A (upload_probe.py) and lab Step 21 part B (tracing_lab.py) offline against MockTransport and record the results. Until then, add them to the Deepening blocks table as NOT RUN with the reason (no run since the fix pass).

## History

### Deepening pass, 2026-11-27 (superseded)

- Status: NEEDS FIX (blockers open)
- Review rounds: 3
- Open items: 8 (Blockers: 1)
- Audit gaps still open: 2
- Offline code run: 31 run, 25 passed, 0 reported failures before fixes; not run: 6 blocks not run. (1) lesson.md section 5 Part 6 calls https://www.example.com/ live, so only py_compile was run and it passed. (2) Five fragments in solution.md B.1 (lines 297, 306, 314, 327, 352) are excerpts of the broken version and not complete programs, so they were not executed. debug.md and cheatsheet.md have no Python block under a deepening heading, so nothing from them was run. Lab Step 11 was first flagged by a full-block comparison; its expected text is the first 5 lines of output, so it was re-checked as a prefix match and passes. Lesson Part 3 block 3 fails alone with NameError by design (it needs block 2); combined with block 2 it matches the expected output exactly. Results appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.5-calling-http-apis/code-check.md under "## Deepening run (2026-11-27)". Work copies are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/1.5/run/.
- Links checked: https://platform.claude.com/docs/en/api/overview — matched. Authorization Bearer is required unless x-api-key is set; x-api-key is a 'Legacy fallback ... still supported'; anthropic-version example 2026-10-21; request-id example req_018EeWyXxfu5pfWkrYcMdjWG; pagination limit/page/order/next_page/prev_page, after_id/before_id/has_more; 'A page cursor is only valid with the order it was created with'. https://www.python-httpx.org/advanced/transports/ — matched for what the lesson cites (MockTransport, RESPX and pytest-httpx named). It also states BaseTransport/handle_request, AsyncBaseTransport/handle_async_request and the retries= semantics (ConnectError/ConnectTimeout only), which the lesson wrongly marks as unverified. https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/ — matched: draft -09, dated 21 November 2026, expires 25 May 2027, not an RFC; 400 missing / 422 different payload / 409 concurrent; String value, UUID example. Extra: https://platform.claude.com/docs/en/api/errors — matched the SDK retry policy (408/409/429/500+, x-should-retry, 0.5-8 s backoff, max_retries default 2), the error type list, 'SDK doesn't retry an error in a stream', and the Cloudflare 413 sentence. It also names httpx2 as the SDK's HTTP library.

### Open items

1. [Blocker] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.5-calling-http-apis/quiz.md — Answer key, answer 18 (line 121): The answer says a plain-def hook on an AsyncClient "fails as soon as the hook runs". Nothing in resources.md backs this. The docs (fact 31) only say hooks "MUST be async functions". It also contradicts lesson mistake 27, solution C.3 item 9 and review.md, which all say the outcome of a plain function was not checked. This is an unsourced technical claim. FIX: Reword it as: "The docs say hooks on an AsyncClient MUST be async functions (event hooks page). What happens with a plain function was not checked, so write the hook as async def." Keep the rest of the answer.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.5-calling-http-apis/lesson.md — Section 3.20 'Not verified on the pages read' paragraph (line 497); Part 8 bullet (line 1069); section 6 Correlation paragraph (line 1146); section 7 'Not covered' (line 1192); section 10 not-verified list (line 1447): These lines say it is unverified that httpx.BaseTransport is the class to subclass, that its sync method is handle_request, and what the async method is called. The transports page is already cited in resources.md, and it states all three. Its HelloWorldTransport example is "class HelloWorldTransport(httpx.BaseTransport)" with "def handle_request(self, request)". It also says to "subclass httpx.AsyncBaseTransport" for AsyncClient, and names handle_async_request. So the audit bullet 'Event hooks / transports' is left as unverified when an official page that is already cited answers it. FIX: Add a key fact to resources.md citing https://www.python-httpx.org/advanced/transports/ for BaseTransport/handle_request and AsyncBaseTransport/handle_async_request. Then in lesson 3.20, Part 8, section 6, section 7 and section 10, replace the 'not verified' wording with that citation. Add a short async variant note. Keep the close()-forwarding and redirect-pass-through questions marked unverified.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.5-calling-http-apis/resources.md — Fact 32 (line 46) and section 8 (line 303); lesson.md sections 3.18 (line 444), 7 (line 1186) and 10 (line 1444): Several lines say that what HTTPTransport/AsyncHTTPTransport(retries=...) retries is not stated on any page read. The transports page says: "Requests will be retried the given number of times in case an httpx.ConnectError or an httpx.ConnectTimeout occurs." It also says other retries (read/write errors, 503) need a general-purpose tool such as tenacity. This fact matters for the section 3.12 retry decision flow: built-in retries are connect-only, which matches the 'ConnectError is usually safe to retry' advice. FIX: Add this as a sourced fact in resources.md and remove the section 8 line. In lesson 3.18 (or 3.12), teach that retries= covers only ConnectError/ConnectTimeout, with a one-line example such as httpx.HTTPTransport(retries=1) passed as transport=, and say it never retries a timeout during the read phase or a 5xx. Update the section 7 and section 10 not-verified lists.
4. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.5-calling-http-apis/lab.md — Steps 18-19 and the Findings table (lines 1059-1198): Lesson section 3.14 tells the learner to 'Check it in the lab with a probe' (the generator content= probe for Content-Length vs transfer-encoding). Section 3.20 and Part 8 say 'Check these in the lab' (the TracingTransport). The lab has no step that runs either probe, and the findings table has no rows for them. The audit bullets for large uploads and transports end in checks that the learner is sent to do but never actually gets to do. FIX: Add a lab step marked '(added 2026-11, deepening)' that runs the 3.14 generator probe and Part 8's TracingTransport against MockTransport. Add findings-table rows: 'With content=<generator>, what content-length / transfer-encoding did the handler see?' and 'Did a BaseTransport subclass with handle_request work; did the timing line print when the handler raised ReadTimeout?'
5. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.5-calling-http-apis/resources.md — Section 8 'Could not verify' (lines 291-314); lesson.md line 1447: The lesson marks streamed content= uploads, Content-Length vs chunked transfer and files= memory use as unverified. resources.md section 8 does not list them. The lesson also contains an internal to-do aimed at the authors: 'resources.md section 8 does not yet list them; the content team should add them there.' A learner should not see it. FIX: Add the large-upload items (and any transport items still open after item 2) to resources.md section 8. Delete the to-do sentence from lesson.md line 1447.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.5-calling-http-apis/lesson.md — Section 7 Alternatives table, 'An official SDK' row (line 1203); resources.md section 7 'Library choice' (line 281): Both say the Anthropic SDK 'is said to build on httpx' (not verified). The Claude errors page, already in resources.md, has an SDK error table row that reads '`httpx2.TransportError` (`httpx2` is the SDK's HTTP library)'. So the cited source does not match the 'builds on httpx' note. FIX: Replace the note with what the errors page says (the Python SDK's error table names httpx2 as its HTTP library) and cite https://platform.claude.com/docs/en/api/errors. Do not claim that httpx2 is the same package as httpx.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.5-calling-http-apis/lesson.md — Section 3.20, line 497: The text refers to 'the "each attempt" claim', but no such claim appears anywhere in the lesson. This is a dangling reference. FIX: Delete the parenthetical '(the "each attempt" claim)', or quote the sentence it refers to.
8. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.5-calling-http-apis/code-check.md — Deepening run, Deepening blocks table (lines 164-180): Lesson Part 8 (TracingTransport) and the section 3.14 upload probe are not listed in the run table at all, neither as run nor as not run. Both are correctly labelled 'Not run' in the lesson, but the run record is incomplete. FIX: On the next code-check run, run both blocks offline and record the results. Alternatively, list them as NOT RUN with the reason.

### Audit gaps still open

1. Event hooks / transports (audit missing subtopic): event hooks are fully taught, but the wrapping-transport half is still marked 'not verified' (BaseTransport, handle_request, AsyncBaseTransport/handle_async_request), even though the already-cited transports page states these. The promised lab check does not exist. Should fix.
2. Connection behaviour / retries: the meaning of HTTPTransport(retries=) is still marked as unverified, although the transports page states it (it retries only on ConnectError/ConnectTimeout). This is not taught. Should fix.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.5-calling-http-apis/resources.md. I added key facts 29-75 (sections 1b-1i), three reference samples (D, E, F), setup additions, a resources table, and maturity, advice and could-not-verify notes. Every added heading is marked "(added 2026-11, deepening)" except the Maturity, Team advice and Could not verify addenda, which are labelled "Additions 2026-11" in the text.

  Corrections to existing facts:
  - httpx latest is now 0.29.0 (released Nov 26, 2026). The brief said 0.28.1.
  - httpx Python minimum is now 3.10. The brief said 3.8.
  - Facts 25, 26 and 28 still rest on 0.28.1 source and were not re-read against 0.29.0.

  Python 3.11 is needed for asyncio.timeout, but earlier lessons set a 3.10 minimum. Flagged in the setup facts.

  Audit bullets:
  - httpx.AsyncClient: VERIFIED
  - Streaming, iter_bytes/iter_lines, SSE format: VERIFIED
  - Idempotency, safe methods, retrying POST, Idempotency-Key: VERIFIED (header is only an IETF draft, version 09)
  - HTTP methods beyond GET/POST: VERIFIED
  - Auth schemes (Bearer, x-api-key, Basic, OAuth refresh): VERIFIED
  - Pagination (cursor/offset, Link header): VERIFIED
  - Connection pool limits, keep-alive, HTTP/2: VERIFIED
  - Total deadline: VERIFIED (asyncio.timeout; httpx docs are silent on a total limit)
  - TLS, custom CA, proxies: PARTLY VERIFIED (proxy environment variables not on the page read)
  - Rate-limit and request-id headers: VERIFIED for Claude API headers and the W3C traceparent format. No other API checked.
  - Compression, Content-Length, multipart/files=: VERIFIED
  - Event hooks and transports: VERIFIED
  - requests comparison: VERIFIED (quickstart only)
  - r.json() exception: PARTLY VERIFIED (from source, not run; requests raises JSONDecodeError)
  - Shallow: Alternatives (RESPX, pytest-httpx): VERIFIED
  - Shallow: Observability (request-id, trace propagation): VERIFIED
  - Shallow: retry policy for network errors: PARTLY VERIFIED (the Claude SDK policy is documented; the ConnectError advice is labelled team advice)

  No code was run.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/01-foundations/1.5-calling-http-apis/. Nothing was run.

  Closed from the audit's 1.5 work list:
  - async client
  - streaming and SSE
  - HTTP methods, idempotency and Idempotency-Key (marked Emerging)
  - auth headers
  - pagination
  - pool limits, HTTP/2, TLS, proxies
  - total deadline
  - rate-limit and request-id headers
  - compression and uploads
  - event hooks
  - requests comparison
  - r.json() error
  - ConnectError retry row
  - observability

  New sections are in 3.11–3.21 and example Parts 3–7. There are 16 new mistakes and 5 new explain-it-back prompts. Every new heading is tagged "(added 2026-11, deepening)".

  Defects fixed:
  - Added `import os` and `import httpx` to the section 6 snippet.
  - Python minimum changed from 3.8 to 3.10.
  - Version updated to httpx 0.29.0.
  - Added a warning that `r.elapsed` raised RuntimeError on 0.29.0.

  Things I could not verify, all labelled in the lesson:
  - the `r.links` entry shape
  - whether `iter_lines()` strips newlines
  - proxy environment variables
  - the exact `httpx` calls for PUT, PATCH and DELETE

  Still broken in files I did not touch: lab.md, exercise.md and solution.md read `.elapsed` and fail on 0.29.0.

  Other:
  - The new example Parts 3–7 (retry rules, SSE parser, Link-header paging, async deadline, bearer header with logging hook) are untested.
  - Part 6 needs network and Python 3.11.
  - Two points rest on code-check.md rather than resources.md. One is `JSONDecodeError` on an empty body. The other is `raise_for_status()` raising on a 302.
  - I could not search DEPTH_AUDIT.md (Grep was disabled), so I read it directly. I read the first 60 rows of CODE_CHECK.md.
- Practice Builder: Deepened the 1.5 practice files, all in the 1.5 folder. I could not run any of it, and I could not check against official docs (Grep and web search were unavailable), so everything rests on resources.md and lesson.md.

  - **lab.md**: new steps 11-20: methods, an Idempotency-Key retry, 401 and auth refresh, hooks, paging, SSE, async deadline, body types, config, requests comparison. Also fixed step 1: it no longer reads `.elapsed` unguarded, per code-check F1. Python minimum corrected to 3.10.
  - **exercise.md**: Part B, an async feed client, with its own mock and check script. R6 now says to time calls with `perf_counter` instead of reading `.elapsed`.
  - **solution.md**: the F1 `.elapsed` defect in A.1 is fixed. Added the answers for exercise Part B and for debug fault 4.
  - **debug.md**: 4th planted fault, a new idempotency key on every retry.
  - **rubric.md, quiz.md, interview.md**: Part B must-haves and quality items, quiz questions 11-18, interview questions 6-9.

  Unconfirmed until someone runs it:
  - async handlers on `MockTransport` with `AsyncClient`
  - the shape of `r.links`
  - whether `iter_lines()` strips newlines
  - the order of requests inside `httpx.Auth`

  Where the lab depends on one of these, it asks the learner to write down what they see.


- Status: PASS with minor items (deepening round, 2026-11-27)
- Review rounds: 4 (round 4 = the deepening review and its fixes)
- Blockers: 0

## What this round was

The topic was deepened on 2026-11-27 against the depth audit (curriculum/DEPTH_AUDIT.md, section 1.5). New material is marked "(added 2026-11, deepening)" in lesson.md, lab.md (Steps 11 to 20), exercise.md (Parts B and C), debug.md (fault 4, `book_trade`), solution.md, rubric.md, quiz.md and interview.md. Existing content was kept.

## What is settled since round 3

resources.md now has the facts that round 3 listed as unverified: the `json=` Content-Type, the error `r.json()` raises on invalid JSON, the `requests` library basics, and whether a mock handler may raise `ReadTimeout`. Lesson 1.3 was read. The old note of 24 key facts and the missing 1.3 file no longer apply.

## Code runs (code-check.md, 2026-11-27, httpx 0.29.0, Python 3.12)

- Deepening blocks: 20 passed, 0 failed, 6 not run (1 live call, 5 fragments).
- Earlier failures (lab Step 1, lesson section 6 snippet, the exercise check kit, solution A.1 and A.2) pass in the re-run.
- Debug scenarios 1 to 3, buggy and fixed, were run and matched.
- Not run: debug scenario 4 (`book_trade`, buggy and fixed) through `repro.py`; lesson Part 6 (live call, syntax only); lesson Part 5 ran with exit 0 but its output was not compared.
- Version gap still open: the lesson's source reading was on httpx 0.28.1, the run used 0.29.0, and `Response.elapsed` read right after `client.post()` raised under 0.29.0. 0.28.1 was not tested.

## Links checked

Checked in earlier rounds and matched, per the earlier record: https://www.python-httpx.org/advanced/timeouts/ (5-second default, four timeout types, no whole-request limit), https://www.python-httpx.org/quickstart/ (raise_for_status, json=, headers=, params=), https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After (date and seconds forms). The R1 and R2 quotes match curriculum/JD.md. No link was re-opened in this round: practice-file fixes used only files in this folder.

## Open items

1. [Should fix, outside the practice files] lesson.md: Parts 3, 4, 5, 7 "Not run" lines contradict section 10; Part 5 output was never compared.
2. [Should fix, outside the practice files] lesson.md section 3.14: large uploads (streamed `content=`, Content-Length versus chunked) not taught and not marked unverified.
3. [Should fix, outside the practice files] lesson.md sections 3.20 and 6: wrapping custom transport for logging and tracing not taught or marked unverified.
4. [Should fix, outside the practice files] Topic 1.4 is used by lesson 3.18, Part 6, lab Steps 16 and 17 and exercise Part B but is not a listed prerequisite in curriculum/TOPICS.md.
5. [Minor, outside the practice files] lesson.md: Mistake 27 wording; section 5 opening line; undefined "the brief" and "reference code A".
6. [Minor] debug.md: scenario 4 must be run, buggy and fixed, and recorded in code-check.md. Cannot be done by the practice writer, who cannot run code.
7. [Minor] Terms "media type" and "mock" (earlier item 3): status not re-checked this round.

## Fixed in this round (practice files)

- lab.md Step 17: removed the claim, credited to a check run, that the client's `timeout=5.0` never fires. Now says the 0.3 s deadline ends the call before any 5 s timeout could fire, and cites resources.md section 7 as team advice. The matching checklist line was reworded.
- solution.md C.3 item 9: now says the docs require `async def` hooks on an `AsyncClient` and that the plain-function outcome was not checked. C.4 no longer states that a mock does not apply per-phase timeouts.
- debug.md: line 1 now says scenarios 1 to 3 were run and scenario 4 was not; Symptom 3 says "a traceback ending in a TypeError".
- review.md: rewritten for this round.

## Notes from the team

- Practice files carry no observed outputs beyond what code-check.md records. Check kits use `request.method`, `request.headers`, `request.content`, which the labs have the learner confirm first.
- Date-form `Retry-After` parsing is left out on purpose.
