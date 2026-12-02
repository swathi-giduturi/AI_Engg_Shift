# Review — 5.8 **New.** Advanced MCP: sampling, roots, notifications, transports and state

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 13 run, 11 passed, 0 reported failures before fixes; not run: Two fragments were syntax-checked with py_compile only, not run standalone: lesson.md L800 (cache_hints, NameError CacheHint standalone) and cheatsheet.md L149 (deploy, NameError Context standalone). The check kit's HTTP mode (check_exercise.py http, needs a server on 3001) was not run; stdio mode was run. Port 8000 was busy, so the MRTR client/server pair ran on port 3101, and the debug_server HTTP copy also used 3101. No LIVE or paid calls. Results are in /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/5.8/results.json and the section is appended to /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.8-advanced-mcp-protocol/code-check.md.
- Links checked: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr: matched. The flow, the three allowed methods, the new JSON-RPC id on retry, the InputRequests types, the at-least-one-field rule, HMAC/AEAD, principal/TTL/request id, the single-use warning, and the re-ask-not-error rule all match lesson 3.8/3.10 and Part 8. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching: matched. The six cacheable operations, input_required and MRTR retries not cached, the ttlMs rules (>=0, absent or negative treated as 0, freshness formula, max-age analogy), polling with jitter and backoff, public/private scope, the same scope on all pages, not to be used for access control, and invalidation by notifications all match lesson 3.18. https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation: matched. stdio MUST send notifications/cancelled, closing the HTTP stream is the cancel, the server SHOULD stop and free resources, timeouts with a maximum, servers send notifications/cancelled only for subscriptions/listen, and race handling all match lesson 3.13.

### Open items

1. [Minor] lab.md — Line 15, paragraph 'What the content team did not see': This older paragraph says the team did not see the exact NoBackChannelError text, the 'Session not found' text, whether mode="legacy" or "auto" is needed for sampling, or where stateless_http goes. The same lab now gives all of these. Step 8 quotes the exact back-channel message and the auto/legacy result from code-check.md. Step 10 confirms the 404 'Session not found'. Lesson D62 says both stateless_http placements are documented. A learner reading the top of the lab gets the opposite message from the steps below it. FIX: Shorten the list to what is still unverified (the NoBackChannelError import path and the shape of a refusal). Add one sentence saying the rest was later confirmed by code-check.md and resources.md D62/D63.
2. [Minor] lab.md — Step 11, paragraph after the run-block edit: It says the brief did not confirm whether stateless_http goes to run() or to streamable_http_app(). That contradicts lesson.md section 5 ('Where stateless_http goes', added 2026-11) and resources.md D62, which say both placements are documented. Step 11's 'You should see' also says sampling fails 'with NoBackChannelError or similar'. Per code-check.md, the client sees MCPError and NoBackChannelError only appears in the server's traceback. FIX: Replace the sentence with: 'Both placements are documented (lesson section 5, resources D62); the flag only affects legacy traffic.' Change 'NoBackChannelError or similar' to 'MCPError on the client, with NoBackChannelError in the server log (lesson mistake 12)'.
3. [Minor] lesson.md — Section 8, mistake 5 'Spot it' and mistake 8 'Fix it': Mistake 5 tells the learner to spot 'NoBackChannelError or similar' on summarize_ticket, but mistake 12 (added) says the client never sees that class, only MCPError. Mistake 8 still says 'check the placement in the lab', which the added text in section 5 now settles (both placements documented). FIX: Mistake 5: 'an MCPError whose text mentions no back-channel (NoBackChannelError is in the server log; see mistake 12)'. Mistake 8: replace the last sentence with a pointer to the 'Where stateless_http goes' paragraph in section 5.
4. [Minor] lesson.md — Section 5, Part 7 (MRTR client) together with Part 6 (MRTR server): The Part 6 server ends with mcp.run(), which is stdio. The Part 7 client connects to http://127.0.0.1:8000/mcp. Run together as written, they do not connect. code-check.md row 2 of the deepening run records this. One bullet tells the learner to switch to HTTP, but Part 6 has no switch for it. FIX: Add the '--http' run switch to Part 6, as lab Step 13 does, or change the Part 7 client to StdioServerParameters(command="uv", args=["run", "mrtr_server.py"]) to match lab Step 13.
5. [Minor] resources.md — Section 1b, D52: D52 says the 2026-07-28 wire view of a request is 'verbatim from the extensions page'. Reference code I and lesson Part 5 give the same JSON (with traceparent) as coming from basic/index (the spec overview). The same example is attributed to two different pages. FIX: Re-open https://modelcontextprotocol.io/extensions/overview and https://modelcontextprotocol.io/specification/2026-07-28/basic/index. Name the page that actually shows the example in D52, I and lesson Part 5.
6. [Minor] lesson.md — Section 3.14 (per-request log level): The rules are taught well, but this is the only added subtopic with no small example. There is no wire sample of _meta with io.modelcontextprotocol/logLevel and no sample notifications/message. The lab covers it only as paper drill question 4. FIX: Add a two-message wire sketch: a tools/call whose params._meta has "io.modelcontextprotocol/logLevel": "warning", and a notifications/message with level, logger and data. Label it as built from the logging page's field names, or quote the page's own example if it has one.
7. [Minor] resources.md — Section 8 'Could not verify', third and fourth bullets: The 'Unclear conflict' bullet (mode="legacy" vs callbacks) and the 'Whether the Python SDK's server-side sampling can use MRTR' bullet are still written as open. D22 and the deepening 'Could not verify' list say they were resolved by reading. The code check also confirmed the legacy/auto behaviour for create_message. FIX: Add 'UPDATE 2026-11-27: see D21/D22 and code-check.md' to both bullets, as was already done for the stateless_http bullet.

### Audit gaps still open

None.

### Notes

- Researcher: File updated: /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.8-advanced-mcp-protocol/resources.md. I added 64 key facts (D1-D64) in section 1b, plus setup, 5 reference code samples (E-I), a versions re-check, 8 resources, maturity notes, team advice and a "could not verify" list. Each added block is marked "(added 2026-11, deepening)". Existing text is kept. Corrections to older facts are in D61-D64.

  Python SDK pages came back as summaries only, so I have no verbatim `Resolve`, `Elicit` or `Sample` code. Nothing was run. The tasks wire shapes were only partly read.

  Audit bullets (Missing subtopics, then Shallow sections):
  - Elicitation: VERIFIED
  - MRTR end to end: VERIFIED
  - Tasks extension: PARTLY VERIFIED. The Python SDK does not implement it. The SEP page was only partly read.
  - Extensions mechanism: VERIFIED
  - Cancellation: VERIFIED. The exception type a cancelled handler sees is unconfirmed.
  - Per-request log level: VERIFIED
  - subscriptions/listen built and consumed: VERIFIED
  - State handles (SEP-2567): VERIFIED
  - OpenTelemetry trace context: VERIFIED
  - Caching hints: VERIFIED
  - Shallow: MRTR sampling in the SDK: PARTLY VERIFIED. The summary confirms the `Sample` resolver, but I saw no code.
  - Shallow: stateless wire view: VERIFIED. The brief now has a real spec request.
  - Shallow: SDK summary reliance:
    - `mode="legacy"`: PARTLY VERIFIED.
    - `NoBackChannelError`: PARTLY VERIFIED. Message text is confirmed; the import path is not.
    - `stateless_http` placement: VERIFIED. Both `run()` and `streamable_http_app()` are documented.
- Lesson Builder: Deepened both files in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.8-advanced-mcp-protocol/: lesson.md and cheatsheet.md. I changed no other files. Nothing was run.

  Every bullet in the 5.8 audit list is now covered, each section marked "(added 2026-11, deepening)". Those bullets are elicitation, MRTR, tasks, extensions, cancellation, logging, subscriptions, state handles, trace context and caching. The 3.8 and wire-view shallow items are closed with new diagrams, walkthroughs, Parts 5-9, mistakes 12-21 and explain-it-back prompts 4-6.

  Code-check fixes in lesson.md:
  - The matrix text now says the client sees a base `MCPError`, not `NoBackChannelError`.
  - It also records that sampling worked in legacy mode.

  I left debug.md and solution.md alone, since they are not my files. Their symptom-1 wording and the solution's `print(` comment are the defects code-check.md flagged.

  Gaps:
  - The Part 7 MRTR client is reconstructed from SDK summaries, and the callback's parameter types are an assumption.
  - The Python `Resolve`, `Sample` and `Elicit` names were never seen as code.
  - The tasks wire shapes beyond the fields listed are unread.
  - The `NoBackChannelError` import path was not found.
- Practice Builder: Deepened the 5.8 practice set in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.8-advanced-mcp-protocol/. I edited lab, exercise, debug, solution, rubric, quiz and interview. Nothing was run. The new code is untested.

  Added (each marked "added 2026-11, deepening"):
  - lab.md: Steps 13-19 covering MRTR elicitation, HMAC `requestState`, state handles, cancellation, subscriptions, caching and a paper drill on tasks, extensions, logging and tracing. Steps 14 and 15 are stdlib-only with expected output.
  - exercise.md: Part B, a `close_open_tickets` tool and a `guard.py` module, with a check kit.
  - debug.md: Part B, 3 new planted faults in an offline module.
  - solution.md: reference answers for Part B and the debug Part B.
  - rubric.md: items M14-M22 and Q11-Q14, plus gaps under the four headings.
  - quiz.md: questions 11-16.
  - interview.md: senior-level questions 6-9.

  Fixes from code-check.md:
  - Lab expectations now say the client sees `MCPError`, not `NoBackChannelError`.
  - debug.md symptom 1 was reworded.
  - The comment in solution.md that tripped the `print(` check was reworded.
  - Lab expectations for Steps 5, 9 and 10 now match the observed output.

  Limits:
  - Several SDK names (`listen`, `CacheHint`, `CacheConfig`, the MRTR client callback) come from page summaries, so those steps say "record what you see".
  - Grep was unavailable, so I did not read the DEPTH_AUDIT 5.8 section. I worked from the already-deepened lesson.md.

## History

- Status: PASS with minor items
- Review rounds: 1
- Open items: 6 (Blockers: 0)
- Links checked by reviewer: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/progress: matched (the token must be a string or integer and unique, progress MUST increase, only the server MAY send, both sides SHOULD rate limit, notifications MUST stop after completion). https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr: matched (inputRequests and requestState, the retry uses a different id and echoes the state, only prompts/get, resources/read and tools/call, HMAC or AEAD with principal, expiry and request id, and the 'shared storage layer' quote). https://modelcontextprotocol.io/specification/2026-07-28/client/sampling: matched (deprecated under SEP-2577 for at least twelve months, new work SHOULD NOT adopt it, maxTokens is required and MUST be respected, the four stopReason values, a human in the loop SHOULD be able to deny, the sampling and sampling.tools capabilities).

## Open items

1. [Should fix] lesson.md — Sections 3.2, 3.5, 3.7 and 10 ('Not verified' list): The TOPICS.md content note for 5.8 says to flag anything that changed from the previous spec. The previous spec is 2025-11-25, but the lesson compares the modern era only with 2025-06-18, and resources.md says no 2025-11-25 page was opened. A learner could take 2025-06-18 behaviour (for example 'either side can send progress') to be the behaviour right before 2026-07-28. FIX: Open the 2025-11-25 progress, roots, sampling and transports pages, add them to resources.md, and make the 'before' column of each era comparison cite 2025-11-25. If they cannot be opened, add a sentence in 3.1 saying the comparison uses 2025-06-18 and that 2025-11-25 was not checked.
2. [Should fix] resources.md — Section 8, last bullet: It says the 'Notes for the content team' section of TOPICS.md could not be found and that no note naming 5.8 was applied. The section exists, and its 'Current MCP spec' note and its note on reusing the 5.3 server both name 5.8. FIX: Replace the bullet with a summary of the two notes and how each one is applied: the 2026-07-28 spec is followed and spec changes are flagged; the 5.3 server is reused, with the lab's Step 1 files as the fallback starter.
3. [Minor] lab.md / exercise.md — lab.md Step 9; exercise.md check kit (imports and the refuse() callback): `from mcp.types import ErrorData` and `ErrorData(code=-1, ...)` are used in code, but resources.md has no source for the import path or the constructor fields. Both files do flag this as unverified. FIX: Find the ErrorData import and fields on the SDK client callbacks page or in an official story file and cite it in resources.md section 2. If it cannot be found, keep the current warnings.
4. [Minor] lesson.md — Section 5, 'What stateless mode looks like on the wire', and section 10 'Not verified' list: It says the inner shape of an input request is not confirmed. The MRTR spec page shows it in full: a `method` and `params` with messages, maxTokens and so on, wrapped in `result` together with `resultType`, `inputRequests` and `requestState`. FIX: Copy the spec's InputRequiredResult example into resources.md with a citation, update the illustration to match it, and remove the 'not confirmed' line.
5. [Minor] lesson.md — Lines 30, 54, 389, 390: The link text says 'resources.md' (or 'resources.md, section N'), but each link points to an external URL. A learner cannot tell which one they are opening. FIX: Use the page name as the link text, for example '[SDK whats-new](...)', or link to the local resources.md file instead.
6. [Minor] lab.md / exercise.md / debug.md — Client code: `result.is_error`, `result.content`, `tools.tools`, `t.input_schema`: These SDK result attribute names are not in resources.md. Only `structured_content` appears there, in reference B. FIX: Add a resources.md entry that cites the SDK client page or the 5.5 brief for the CallToolResult and ListToolsResult attribute names.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.8-advanced-mcp-protocol/resources.md with all 8 sections and 31 key facts. Sampling and roots are deprecated in spec 2026-07-28, and that spec has no sessions and no server-initiated requests, so the brief covers both protocol eras. Could not verify: several Python SDK pages came back only as summaries, so the `Sample`/`Resolve` names are unseen in code. I could not confirm whether `mode="legacy"` is needed for sampling. The "Notes for the content team" section of TOPICS.md was not read, so no note for 5.8 was applied. No code was run.
- Lesson Builder: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.8-advanced-mcp-protocol/lesson.md. It follows the 10 required sections and covers both protocol eras.

Gaps and uncertainties, all listed in section 10 of the lesson:
- resources.md named a BuildAPI server, but the 5.3 lesson uses TicketAPI. I used TicketAPI.
- The NoBackChannelError import path and message text were not in the brief.
- It is unconfirmed whether the SDK does sampling through MRTR on the 2026 path.
- It is unclear whether mode="legacy" or "auto" is needed for sampling.
- Where `stateless_http` goes (`run()` or `streamable_http_app()`) is unconfirmed.
- Several SDK pages were read only as summaries.
- No code was run.
- The TOPICS.md notes section (read in full) names no 5.8-specific item beyond the current-spec note, which I applied.
- Practice Builder: Wrote lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md and interview.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.8-advanced-mcp-protocol/. Nothing was run. Every step is free (canned sampling callback, no API key). The one paid option is an optional stretch goal in exercise.md.

Limits:
- Grep was disabled, but the Notes section was found by reading TOPICS.md directly. It has no 5.8-specific item beyond the current-spec and 5.3-reuse notes.
- The lab includes the 5.3 server as a fallback starter.
- Items resources.md does not confirm are marked "record what you see":
  - `NoBackChannelError` text and import path
  - "Session not found" text
  - the `ErrorData` import path
  - where `stateless_http` goes
  - the `_meta` key layout in the raw-HTTP probe
  - which mode sampling needs
- debug.md plants 3 lesson mistakes: print in a stdio server, `ctx` in a helper, and progress that goes down.
