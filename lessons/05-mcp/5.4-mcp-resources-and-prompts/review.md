# Review — 5.4 Resources and prompts

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 16 run, 16 passed, 0 reported failures before fixes; not run: 0 Python blocks not run. Not run: the bash one-liner in solution.md Fix 4 (outside the Python-block scope, needs returns_server.py from B.2), and lab Step 12 and Step 18 (Claude Code, costs money). Eight of the 16 blocks are fragments that failed standalone (NameError or SyntaxError) and passed only in the context the text describes (stand-in base or the Part A data chain). Results are in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions matched: subscriptions/listen replaces resources/subscribe and the HTTP GET endpoint; the filter field names, the acknowledged-first MUST, subscriptionId equal to the listen id, cancellation by closing SSE or notifications/cancelled, resultType complete, and the stdio re-listen MUST all agree with the lesson. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching matched: the list of cacheable methods, ttlMs rules (>=0, 0 or absent or negative treated as stale, not a polling interval), the public/private definitions, the cache key, per-page TTL, the shared cacheScope MUST, discard on an invalid cursor, invalidation by notifications/resources/updated, and that cacheScope is not access control. https://py.sdk.modelcontextprotocol.io/servers/completions/ matched: the sample is word for word except the loop variable names, which the lesson says it changed; async def is required; the SDK does not filter; None becomes an empty list; the capability is declared automatically; Method not found when no handler is registered; total=/has_more=; client.complete with context_arguments. Also checked: the spec Resources page matched, except that it does not support 'same wording for prompts and tools' (item 1). The spec Prompts page matched and confirms the prompts half of that sentence. The Python SDK subscriptions page matched on all 8 points checked.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/resources.md — Section 1g, fact 73; repeated in lesson.md section 3.13 ('The same wording applies to prompts and tools'): This sentence is cited only to the spec Resources page, which says nothing about prompts or tools. The spec Prompts page does have the same 'MUST NOT vary per-connection ... MAY vary by the authorization' wording (checked). The Tools page was not opened for this claim, so 'and tools' has no source. FIX: In fact 73 and in lesson 3.13, cite spec-prompts for the prompts half. Either open the spec Tools page and cite it for 'tools', or remove 'and tools' and mark it as not verified.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/resources.md — Section 5 table, Claude Code row ('first 100,000 of ~178,000 characters read'), compared with section 1f ('read in full across two fetches'): The brief gives two different accounts of how much of the Claude Code MCP page was read. FIX: Change the section 5 row to say the page was read in full across two fetches on 2026-11-27, or keep the older row and add a note that 1f replaces it.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/resources.md — Section 6 Maturity ('not verified here; see section 8') and section 8, bullet 'How Claude Code or Claude Desktop surface resources and prompts (not opened)': These older lines still say host behaviour was not verified. Sections 1f and 8 (added) now verify Claude Code, so the old and new text disagree. The lesson's maturity line is already updated. FIX: Edit the section 6 sentence and the old section 8 bullet to say 'verified for Claude Code only (facts 69 to 72); other hosts not verified'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/lesson.md — Section 6, 'Who can see and watch what', subscription middleware bullet: Per-caller gating of subscriptions/listen is described only in words, with exact names. No sample code is given, and no lab step or exercise practises it. The bullet says plainly that the sample was only summarised, so this is honest, but it is the thinnest of the added subtopics. FIX: Optionally, open the Python SDK subscriptions page, copy the middleware sample verbatim into resources.md section 3 as Sample H, and add a 'think, no code' item to lab step 16 or exercise C3 asking where the gate goes and why it checks only once per stream.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/lesson.md — Section 3.11 and section 4, 'What a prompt message can contain': resource_link is explained with its field names, but neither the lesson nor the lab shows a resource_link object. Only the embedded resource form has code (Part 4, lab 17b). The spec Prompts page has a ready example: type resource_link, uri file:///project/src/main.rs, name main.rs, mimeType text/x-rust. FIX: Add the spec's resource_link JSON example next to the embedded-resource shape in 3.11, cited to spec-prompts.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/resources.md. Added key facts 31-76 (sections 1b-1g), reference samples D-G, setup facts, 8 resources rows, team advice and could-not-verify items. Existing content kept. No existing fact was wrong. I added a note on the two official import paths for Message/UserMessage (fact 60). Nothing was run.

Audit bullets:
- completion/complete implementation: VERIFIED
- subscriptions/listen and notifications/resources/updated: VERIFIED
- binary (blob) resources with example: VERIFIED
- EmbeddedResource / resource_link in prompts or tool results: VERIFIED
- resources/list pagination: VERIFIED
- ttlMs/cacheScope: VERIFIED for the spec; PARTLY VERIFIED for the Python SDK, whose pagination page does not mention them
- how hosts surface resources and prompts: PARTLY VERIFIED (Claude Code only)
- per-caller access control: VERIFIED
- size limits: NOT VERIFIED for resources (only Claude Code tool-output limits found)
- "Keeping the client up to date" message shapes: VERIFIED
- completions only described: VERIFIED
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/. I used Edit only.

Closed all audit items from resources.md. Each added heading is marked "(added 2026-11, deepening)".
- Concept 3.9-3.13: completions, subscriptions, blob and embedded content, pagination and caching, access control.
- Flows, wire JSON and examples (Parts 3-6): completion, subscription, paging and caching; blob, embedded-resource prompt, completion handler, notify calls.
- Real-world: Claude Code host behaviour, access middleware, production habits.
- Also added limits, mistakes 11-18, explain-back 4-6, sources, and a cheatsheet section 6b.
- Replaced the old "not verified" statements for EmbeddedResource and Claude Code.

code-check.md: no failures, nothing to fix.

Still unverified, stated in the lesson:
- Other hosts.
- Claude Code use of completions or subscriptions.
- A maximum resource size.
- How to set ttlMs and cacheScope from the Python SDK.

Part 6 snippet and middleware are API-name fragments only. The new samples were not run.
- Practice Builder: 5.4 deepening: the lesson, lab (steps 13-18), exercise Part C, solution Part C, rubric section 5, quiz Q11-16, interview Q6-9 and debug fault 4 were already in place from an earlier pass. Grep was disabled, so I read the files directly. I checked the new offline outputs by hand, including the cursor strings, line counts 23 and 27, and the cache count. I could not run any code.

Changes made in this pass:
- lab.md: added step 17b (prompt with an embedded resource, offline) and a checklist item. Fixed the step 12 wording, which contradicted the Claude Code verification.
- debug.md: "all three" corrected to "all four" in two places.
- exercise.md and solution.md: removed the claim that the lesson never showed embedded resources. solution.md also now says "four planted faults" and notes that Part C adds completions.

code-check.md covers only the pre-deepening samples (22 passed, 0 failed). The new samples are not code-checked.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 5 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 16 run, 16 passed, 0 reported failures before fixes; not run: 0 Python blocks not run. Not run: the bash one-liner in solution.md Fix 4 (outside the Python-block scope, needs returns_server.py from B.2), and lab Step 12 and Step 18 (Claude Code, costs money). Eight of the 16 blocks are fragments that failed standalone (NameError or SyntaxError) and passed only in the context the text describes (stand-in base or the Part A data chain). Results are in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/code-check.md under "## Deepening run (2026-11-27)".
- Links checked: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions matched: subscriptions/listen replaces resources/subscribe and the HTTP GET endpoint; the filter field names, the acknowledged-first MUST, subscriptionId equal to the listen id, cancellation by closing SSE or notifications/cancelled, resultType complete, and the stdio re-listen MUST all agree with the lesson. https://modelcontextprotocol.io/specification/2026-07-28/server/utilities/caching matched: the list of cacheable methods, ttlMs rules (>=0, 0 or absent or negative treated as stale, not a polling interval), the public/private definitions, the cache key, per-page TTL, the shared cacheScope MUST, discard on an invalid cursor, invalidation by notifications/resources/updated, and that cacheScope is not access control. https://py.sdk.modelcontextprotocol.io/servers/completions/ matched: the sample is word for word except the loop variable names, which the lesson says it changed; async def is required; the SDK does not filter; None becomes an empty list; the capability is declared automatically; Method not found when no handler is registered; total=/has_more=; client.complete with context_arguments. Also checked: the spec Resources page matched, except that it does not support 'same wording for prompts and tools' (item 1). The spec Prompts page matched and confirms the prompts half of that sentence. The Python SDK subscriptions page matched on all 8 points checked.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/resources.md — Section 1g, fact 73; repeated in lesson.md section 3.13 ('The same wording applies to prompts and tools'): This sentence is cited only to the spec Resources page, which says nothing about prompts or tools. The spec Prompts page does have the same 'MUST NOT vary per-connection ... MAY vary by the authorization' wording (checked). The Tools page was not opened for this claim, so 'and tools' has no source. FIX: In fact 73 and in lesson 3.13, cite spec-prompts for the prompts half. Either open the spec Tools page and cite it for 'tools', or remove 'and tools' and mark it as not verified.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/resources.md — Section 5 table, Claude Code row ('first 100,000 of ~178,000 characters read'), compared with section 1f ('read in full across two fetches'): The brief gives two different accounts of how much of the Claude Code MCP page was read. FIX: Change the section 5 row to say the page was read in full across two fetches on 2026-11-27, or keep the older row and add a note that 1f replaces it.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/resources.md — Section 6 Maturity ('not verified here; see section 8') and section 8, bullet 'How Claude Code or Claude Desktop surface resources and prompts (not opened)': These older lines still say host behaviour was not verified. Sections 1f and 8 (added) now verify Claude Code, so the old and new text disagree. The lesson's maturity line is already updated. FIX: Edit the section 6 sentence and the old section 8 bullet to say 'verified for Claude Code only (facts 69 to 72); other hosts not verified'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/lesson.md — Section 6, 'Who can see and watch what', subscription middleware bullet: Per-caller gating of subscriptions/listen is described only in words, with exact names. No sample code is given, and no lab step or exercise practises it. The bullet says plainly that the sample was only summarised, so this is honest, but it is the thinnest of the added subtopics. FIX: Optionally, open the Python SDK subscriptions page, copy the middleware sample verbatim into resources.md section 3 as Sample H, and add a 'think, no code' item to lab step 16 or exercise C3 asking where the gate goes and why it checks only once per stream.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/lesson.md — Section 3.11 and section 4, 'What a prompt message can contain': resource_link is explained with its field names, but neither the lesson nor the lab shows a resource_link object. Only the embedded resource form has code (Part 4, lab 17b). The spec Prompts page has a ready example: type resource_link, uri file:///project/src/main.rs, name main.rs, mimeType text/x-rust. FIX: Add the spec's resource_link JSON example next to the embedded-resource shape in 3.11, cited to spec-prompts.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/resources.md. Added key facts 31-76 (sections 1b-1g), reference samples D-G, setup facts, 8 resources rows, team advice and could-not-verify items. Existing content kept. No existing fact was wrong. I added a note on the two official import paths for Message/UserMessage (fact 60). Nothing was run.

Audit bullets:
- completion/complete implementation: VERIFIED
- subscriptions/listen and notifications/resources/updated: VERIFIED
- binary (blob) resources with example: VERIFIED
- EmbeddedResource / resource_link in prompts or tool results: VERIFIED
- resources/list pagination: VERIFIED
- ttlMs/cacheScope: VERIFIED for the spec; PARTLY VERIFIED for the Python SDK, whose pagination page does not mention them
- how hosts surface resources and prompts: PARTLY VERIFIED (Claude Code only)
- per-caller access control: VERIFIED
- size limits: NOT VERIFIED for resources (only Claude Code tool-output limits found)
- "Keeping the client up to date" message shapes: VERIFIED
- completions only described: VERIFIED
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/. I used Edit only.

Closed all audit items from resources.md. Each added heading is marked "(added 2026-11, deepening)".
- Concept 3.9-3.13: completions, subscriptions, blob and embedded content, pagination and caching, access control.
- Flows, wire JSON and examples (Parts 3-6): completion, subscription, paging and caching; blob, embedded-resource prompt, completion handler, notify calls.
- Real-world: Claude Code host behaviour, access middleware, production habits.
- Also added limits, mistakes 11-18, explain-back 4-6, sources, and a cheatsheet section 6b.
- Replaced the old "not verified" statements for EmbeddedResource and Claude Code.

code-check.md: no failures, nothing to fix.

Still unverified, stated in the lesson:
- Other hosts.
- Claude Code use of completions or subscriptions.
- A maximum resource size.
- How to set ttlMs and cacheScope from the Python SDK.

Part 6 snippet and middleware are API-name fragments only. The new samples were not run.
- Practice Builder: 5.4 deepening: the lesson, lab (steps 13-18), exercise Part C, solution Part C, rubric section 5, quiz Q11-16, interview Q6-9 and debug fault 4 were already in place from an earlier pass. Grep was disabled, so I read the files directly. I checked the new offline outputs by hand, including the cursor strings, line counts 23 and 27, and the cache count. I could not run any code.

Changes made in this pass:
- lab.md: added step 17b (prompt with an embedded resource, offline) and a checklist item. Fixed the step 12 wording, which contradicted the Claude Code verification.
- debug.md: "all three" corrected to "all four" in two places.
- exercise.md and solution.md: removed the claim that the lesson never showed embedded resources. solution.md also now says "four planted faults" and notes that Part C adds completions.

code-check.md covers only the pre-deepening samples (22 passed, 0 failed). The new samples are not code-checked.


- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Links checked by reviewer: 1) https://py.sdk.modelcontextprotocol.io/servers/resources/ matched (tool/resource sentence, default text/plain, return conversion and the ValueError text). 2) https://modelcontextprotocol.io/specification/latest/server/resources matched (-32602 and -32002, MUST NOT return empty contents, annotations, capabilities, security MUSTs, RFC 3986 and RFC 6570). 3) https://modelcontextprotocol.io/docs/learn/server-concepts matched (control table, methods, completions capability, untyped string prompt arguments, example URIs, and no RFC named). Also opened: https://py.sdk.modelcontextprotocol.io/servers/prompts/ matched, including the note that a raising prompt function is not covered; https://py.sdk.modelcontextprotocol.io/servers/uri-templates/ matched, and it shows ResourceNotFoundError with a message string; https://code.claude.com/docs/en/mcp partly matched (first 100,000 of about 178,000 characters read). The claim that Claude options go before the name is not stated on the page.

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/resources.md — Section 5, row "Claude Code: Connect to MCP servers", Covers column: The row says "Claude options go before the name" and calls this verified. The Claude Code page does not state that as a rule. It shows `[options] <name>` in the syntax. It also has an example with `--env` after the name (`claude mcp add example --env API_KEY=... -- npx ...`). It only says that `--` separates Claude's options from the server command. The other facts in the row (`claude mcp list`, `claude mcp remove`, `/mcp`) did match the page. FIX: Delete "Claude options go before the name". Keep only what the page says: `--` separates Claude's own options (`--transport`, `--env`, `--scope`) from the server command, and everything after `--` goes to the server untouched. Make the same change in any text copied from this row.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/lesson.md; lab.md; solution.md; resources.md — lesson.md section 5 "Known weakness"; lab.md step 6 part 2; solution.md "Imports" paragraph; resources.md section 2 and section 8: These files say the docs do not record the arguments of `ResourceNotFoundError`, and that one message string is an assumption. The URI templates page does show it: `raise ResourceNotFoundError(f"No manual at {path!r}.")`. It says the client receives -32602 with your message and the URI. The hedge is out of date, and resources.md does not record the verified usage. FIX: Add the page's usage (one f-string message, client gets -32602 with the message and URI) to resources.md section 2. Remove the "assumption" wording from the lesson, lab step 6 and solution.md, and cite the URI templates page instead.
3. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/lesson.md; resources.md; review.md — lesson.md section 2 ("The brief could not check which style the 5.3 lesson uses") and the section 10 "Not verified" list; resources.md sections 2 and 8; review.md notes: 5.3 now exists at /lessons/05-mcp/5.3-build-mcp-server. It uses `from mcp.server import MCPServer`, `from mcp.server.mcpserver.exceptions import ToolError`, and the server name "tickets". The 5.4 files still say this is unknown and tell the learner to check, which is false and confusing. FIX: State that 5.3 uses `MCPServer` and `ToolError`. Remove the "could not check" lines from the lesson and resources.md section 8. Keep a short "check your installed version" note.
4. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/lesson.md — Section 1, "This lesson uses the same mock ticketing data"; section 5 and lab.md step 1 `TICKETS`: The claim is not accurate. The 5.3 data is T-1001 "Login page is slow" (open), T-1002 "Export fails on big files" (closed) and T-1003 "Typo on billing page" (open). The 5.4 data differs in titles and in statuses, so the live counts differ too. A learner who copies the resources into their 5.3 server will see different numbers from the ones the lab states (open 2, total 3). FIX: Either copy the 5.3 ticket data into the 5.4 `TICKETS` dictionary and update the expected outputs, or reword section 1 to say the data is similar and that the counts in the lab apply only to the lab's own dictionary.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/lab.md — Step 6 "You should see" and the Finish checklist item "A missing ticket returning -32603 before your fix": The checklist states -32603 as a fact for a `KeyError` inside a resource function. The only source is the URI templates page sentence "An unexpected exception becomes a generic -32603". That page is about template handlers and was not run. Step 6 hedges ("write down the code"), but the checklist does not. FIX: Reword the checklist item to "the code you observed before the fix (the docs predict -32603) and -32602 after it".
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/lesson.md — Section 3.8 item 1 ("side effect") and section 5 and section 8 ("MCPError"): "Side effect" is used in the decision rule before it is defined (the definition comes after the numbered list). "MCPError" is used with no explanation, and 5.3 imports it from `mcp`, so the learner may not know it. FIX: Define "side effect" before the rule. Add one clause saying that `MCPError` is the SDK's exception class for JSON-RPC protocol errors.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/review.md — Status and round count: The record says "NOT REVIEWED" and "Review rounds: 1". This is review round 3, and it lists no open items. FIX: Update the status, the round count and the open items after this round.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/resources.md with 30 key facts. Notes for the lesson writers: the latest MCP spec is 2026-07-28, and mcp 2.3.0 uses MCPServer rather than FastMCP.

Could not verify:
- The 5.3 lesson did not exist, so I could not check which class it used.
- No code was run.
- The Python version floor is unresolved: the README says 3.11+, PyPI says >=3.10.
- I did not open how Claude Code or Claude Desktop display resources and prompts.
- I did not open the Python client API for reading resources.
- The Annotated/Field prompt sample was only summarised by the fetch tool.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/lesson.md
  
Missing from the brief (left out, not filled from memory): import paths for `ResourceNotFoundError` and `safe_join`; `EmbeddedResource` code; server run block; `resources/read` wire example; Python client calls for tests; how any specific host surfaces resources/prompts.

Unsure of: whether 5.3 uses `MCPServer` or `FastMCP` (no 5.3 lesson yet); ticketing example is adapted from the bookshop sample and unrun; the example deliberately leaves a `KeyError` (gives -32603, not -32602) as a flagged lab fix; Python floor 3.10 vs 3.11. No TOPICS.md note names 5.4.
- Practice Builder: Wrote 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.4-mcp-resources-and-prompts/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from the inputs:
- No code was run.
- `ResourceNotFoundError` import line and arguments are not in resources.md; solution.md and the lab leave a marked placeholder the learner fills from the URI templates page.
- No Python client API was available, so MCP-layer checks are manual Inspector steps; only the exercise's plain data module has an automated check script.
- Inspector UI wording, some error codes and host behaviour are unverified, and are flagged as such in the files.
