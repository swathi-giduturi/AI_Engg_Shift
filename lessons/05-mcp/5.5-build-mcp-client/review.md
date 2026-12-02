# Review — 5.5 Build an MCP client

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 1
- Open items: 6 (Blockers: 0)
- New problems from the fixes: Two small inconsistencies, both Minor. (1) /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/resources.md line 455 (section 7a) still says 'The lesson.md guarded_call code needs this change; that file is outside the researcher's scope'. The lesson has now made the change, so this note is stale. (2) /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lesson.md line 851 points to 'resources.md section 7', but the advice is in subsection 7a. Otherwise the fix matches the rest of the topic: lesson.md line 835 now sends only the exception type, the same as lab step 16 (line 1310) and solution C.1 (line 499). The bullet is labelled as team advice and says the prototype does not log the error text yet. No contradiction was introduced.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lesson.md: Section 8 mistake 6 ('do not start a second server while a session is active') and Section 7 'When not to write your own client' bullet 3 ('When you cannot trust the server or the command') cite plain [build-client]. That advice comes only from the page's Rust section (resources facts 23, 31). Section 6 already labels the same advice 'Rust section'. FIX: Add 'Rust section' to both citations, to match Section 6.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lesson.md: Section 5 Part 2, CLAUDE_NAME bullet: the Anthropic regex ^[a-zA-Z0-9_-]{1,128}$ is cited to [spec-tools]. The MCP spec page does not state Anthropic's rule; define-tools does (resources fact 17). FIX: Cite https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools for the regex. Keep spec-tools only for 'MCP names may contain a dot'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lesson.md: Section 10 'Not verified' bullets 1-3, the last SDK bullet in 3.14, mistake 11 and the Part 6 notes (line 850) are stale. code-check.md (2026-11-27) ran lab steps 11-20 and observed `MCPError: Request 'tools/call' timed out` when read_timeout_seconds expired. FIX: Add one line recording the observed MCPError with mcp 2.3.0, labelled as an observation and not a documented guarantee. Say that the lab step 11-20 blocks were run. Keep 'docs do not name the exception'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lab.md: The per-step 'not run' wording in Step 3 and Step 14 ('Mind the limits') understates what was checked: code-check.md shows these blocks were run and matched. FIX: Keep the header 'not run' line. Change the per-step wording to 'a team code check ran this with mcp 2.3.0; your version may differ'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/solution.md: C.3, first paragraph, presents 'an empty tool_result looks like a bug' as if an empty result were wrong, with no source. The handle-tool-calls page shows an empty tool_result as valid. FIX: Reword: 'The API accepts an empty tool_result (handle-tool-calls shows one), but this client adds a sentence so the model knows a call ran and what was dropped (team advice).'
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/review.md: The status record is stale. The old items 2 and 6 are resolved but still shown as open in History, and item 4 has not been narrowed to the two remaining citations. FIX: After this round, mark old item 2 resolved, narrow item 4 to the two citations, close item 6, and record that current item 1 is closed.

## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 26 run, 24 passed, 1 reported failures before fixes; not run: 1 block not run: lesson.md:888 (Part 8 async model call, part8_async.py) calls AsyncAnthropic messages.create, a live API. It was compiled only (COMPILE OK). The other 24 blocks ran with the venv interpreter, 60 second limit, no API key and ANTHROPIC_BASE_URL pointed at a closed local port. Eleven of the 24 are definitions or server files with no expected output in the text, so they ran clean but their behaviour was not exercised. Thirteen were compared with the text output: all matched, with notes for placeholder or timestamp values. No failure-named blocks were found in code-check.md, because its Failures section says None. Port 8000 was not used; the two localhost:8000 blocks were run on 127.0.0.1:8765 and opened no connection. Results appended to code-check.md under "## Deepening run (2026-11-27)". Raw output is in the scratchpad coderun/deepen/5.5 run folders.
- Links checked: https://py.sdk.modelcontextprotocol.io/client/session-groups/ - matched (ClientSessionGroup import, connect_to_server takes StdioServerParameters/StreamableHttpParameters/SseServerParameters and returns ClientSession, exact error `mcp.shared.exceptions.MCPError: {'search'} already exist in group tools.`, hook example with dot and output ['Library.search','Web.search'], key vs wire name, no prefix-on-collision mode, disconnect_from_server/connect_with_session, initialize not server/discover). https://py.sdk.modelcontextprotocol.io/handlers/multi-round-trip/ - matched (auto mode routes to elicitation/sampling/list_roots callbacks, input_required_max_rounds=10 and call_tool raises with no exception named, 50ms doubling to 250ms backoff, client.session.call_tool(..., allow_input_required=True) manual loop, `from mcp.types import ... InputRequiredResult`, 'Elicitation not supported', -32603 'Handler returned an invalid result', -32602 'Invalid or expired requestState'). https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls - matched (content is a string or a list of text/image/document/search_result blocks, image and document shapes, tool_result first with text after, 'tool_use ids were found without tool_result blocks immediately after', one tool_result per tool_use even on failure, indirect prompt injection warning, instructive errors and retry limit); one nuance: the page also shows an empty tool_result as valid (item 6).

### Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lesson.md — Section 5, Part 6 `guarded_call`, the `except Exception as exc:` branch: The lesson's own approval wrapper puts the raw exception text into the tool_result sent to the model: `f"Tool call failed ({type(exc).__name__}): {exc}. Check the arguments."`. That contradicts the added practice material. Lab step 16 deliberately leaves the text out. Solution C.3 says 'The exception branch sends the type and not the text. The text of an unknown exception can hold a secret', and check B4f fails any answer that leaks `password=hunter2`. A learner who copies the lesson's canonical wrapper ends up with the leak that the exercise marks as wrong. FIX: Change the branch to send only the type, as lab step 16 and solution C.1 do, e.g. `text = f"Tool call failed ({type(exc).__name__}). Check the arguments."`. Add one bullet saying the full text belongs in the audit log, not in the model's context.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lesson.md — Section 8 mistake 6 ('Also, do not start a second server while a session is active') and Section 7 'When not to write your own client', bullet 3 ('When you cannot trust the server or the command'): Both pieces of advice come only from the Rust section of build-client (resources.md facts 23 and 31). They are still cited as plain [build-client], as though the Python tutorial says them. Section 6 now labels the same advice 'Rust section', so the lesson is inconsistent with itself. This is the leftover part of review item 4. FIX: Add 'Rust section' to both citations, matching Section 6 'Session handling' and 'Trust'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lesson.md — Section 5 Part 2, 'What each important part does', bullet on `CLAUDE_NAME`: The Anthropic name rule `^[a-zA-Z0-9_-]{1,128}$` is cited to [spec-tools]. The MCP spec page does not state Anthropic's rule. The define-tools page does (resources.md fact 17). This attributes a statement to a page that does not make it. FIX: Cite https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools for the regex. Keep spec-tools only for 'MCP names may contain a dot'.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lesson.md — Section 10 'Not verified' bullets 1-3; Section 3.14 last SDK bullet; mistake 11; Part 6 notes: The status text is stale against code-check.md (deepening run, 2026-11-27). That run executed lab steps 11 to 20 and check_plus.py. Lab step 15 line B produced `MCPError: Request 'tools/call' timed out`. The lesson still says the code check 'did not run Parts 3 to 10' and that the expiry exception 'was not shown', and gives no hint of the observed behaviour. FIX: Add one line saying the team's code check (mcp 2.3.0) observed `MCPError: Request 'tools/call' timed out` when `read_timeout_seconds` expired. Label it an observation, not a documented guarantee. Say that the lab steps 11 to 20 blocks were run. Keep 'docs do not name the exception'.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lab.md — Step 3 ('The content team did not run this'), Step 14 'Mind the limits' ('The content team has not run it'), header line 1: code-check.md records that these lab blocks were run (Step 14 output matched over 23 lines, and the s11 to s20 blocks all ran). The 'not run' wording now understates what was checked, and it disagrees with code-check.md. FIX: Keep the header 'not run' line as the policy requires, but in each step change the per-step wording to 'a team code check ran this with mcp 2.3.0; your version may differ'. Leave the InputRequiredResult import as 'not separately confirmed' if it was not part of the run.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/solution.md — C.3, first paragraph ('An empty result gets a sentence: an empty `tool_result` looks like a bug to the model'): The handle-tool-calls page shows an 'Example of empty tool result', so the API accepts an empty tool_result. The solution presents the never-empty rule as if an empty result were wrong, and gives no source. Lesson 3.9 correctly labels the rule as team advice. FIX: Reword to: 'The API accepts an empty tool_result (handle-tool-calls shows one), but this client adds a sentence so the model knows a call ran and what was dropped (team advice).'
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/review.md — Header and open items 2, 4 and 6: The record is stale. Item 2 (stdio_client wording) is now fixed in lesson.md section 6 and in resources fact 26. Item 4 is fixed in Section 6 but still open in mistake 6 and Section 7. Item 6 (python-dotenv) is now stated plainly in lesson section 5. The record still shows all three as open. FIX: Update the status after this round: mark item 2 resolved, narrow item 4 to the two citations listed above, and resolve or close item 6.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/resources.md. Added key facts 29-84 (subsections 1a-1j), setup facts (2a), reference code D-G, versions, 11 resource rows, advice (7a) and could-not-verify items. All headings are marked "(added 2026-11, deepening)". I also resolved two old could-not-verify items (read_timeout_seconds, MCPError import path). Grep was disabled, so I read DEPTH_AUDIT.md directly. No code was run.

Missing subtopics:
- Multi-server routing built: VERIFIED. The SDK session-groups page documents ClientSessionGroup and component_name_hook. The Claude-safe name mapping is my own advice, in 7a.
- Non-text content into tool_result: VERIFIED. The block types come from the spec and the Anthropic handle-tool-calls page; the mapping itself is advice.
- Validating structured_content: PARTLY VERIFIED. The spec says clients SHOULD validate. No SDK validation was found in the pages opened.
- input_required / inputResponses / elicitation: VERIFIED.
- read_resource / get_prompt: VERIFIED.
- tools/list_changed via subscriptions/listen: VERIFIED.
- Per-call timeouts and cancellation: PARTLY VERIFIED. The parameters and spec rules are confirmed. The exception raised on expiry is not shown.
- AsyncAnthropic: VERIFIED.
- Alternatives (MCP connector, Agent SDK): VERIFIED.
- Human approval gate and audit log: PARTLY VERIFIED. The spec states the SHOULDs only. The design is advice.

Shallow sections:
- More than one server: VERIFIED.
- Structured results validation: PARTLY VERIFIED.
- Streamable HTTP client options: VERIFIED.
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lesson.md and cheatsheet.md. All ten audit "Missing subtopics" and three "Shallow sections" are closed. New material is marked "(added 2026-11, deepening)". It covers:
- multi-server routing, with Parts 4-10 as new code samples
- non-text result mapping
- structured-output validation
- MRTR and elicitation
- resources and prompts
- subscriptions and caching
- timeouts and cancellation
- AsyncAnthropic
- the Messages API connector and Agent SDK as alternatives
- an approval gate and audit log
- Streamable HTTP options

I added mistakes 13-23, prompts 4-8, and sources. I replaced the "not verified" items that resources.md now resolves (MCPError path, read_timeout_seconds, session groups). code-check.md had no failures, so I made no fixes for it.

Still unverified, and flagged in the lesson:
- Python attribute names on image and resource-link blocks (`mime_type`, `uri`, `type`).
- The `headers=` keyword on `httpx2.AsyncClient`.
- The exception raised when `read_timeout_seconds` expires.
- The exception raised past the MRTR round cap.
- Any working server for the elicitation example.
- Any SDK validation of `structured_content`.

The new code is unrun.
- Practice Builder: Practice set for 5.5 extended to cover the deepened lesson. Nothing was run, so all new code and every stated output are unrun. lesson.md and resources.md already held the deepening, so I edited only the practice files.

Edited in `/Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/`:
- lab.md: steps 11-20, all offline. Covers routing, content mapping, schema validation, MRTR loop, timeouts, approval/audit, blocking call, live list/cache, resources/prompts, HTTP trap.
- exercise.md: Part B, `bridge_plus.py` plus `check_plus.py` (51 PASS lines expected).
- solution.md: Part C reference answer and reasoning.
- debug.md: fourth planted fault, a declined call with no `tool_result`. `repro.py` now has a `decline` scenario.
- rubric.md: section 3b.
- quiz.md: Q11-17.
- interview.md: Q6-10.

code-check.md listed no failures, so nothing was fixed. The new debug scenario and tables need a re-check.

Could not verify:
- Exception type on `read_timeout_seconds` expiry.
- Real `InputRequiredResult` import path.
- Result-block attribute names.
- Behaviour of `list_resources` and `listen` on the fallback server.
- A real server that returns `input_required`.


- Status: USABLE (items open, no blockers). Updated after round 4 (deepening fixes, 2026-11-27).
- Review rounds: 4 (round 4 applied fixes only; no new independent review)
- Open items: 3 still open (2, 4, 6), 4 resolved (1, 3, 5, 7). Blockers: 0. Items 2 and 4 are only partly done: the practice-file parts are fixed; the lesson.md, cheatsheet.md and resources.md parts were outside this round's scope.
- Round-4 note: new round-4 review items (leaks in debug.md, lab step 16, solution A.3 and A.4) were fixed in the practice files.
- Links checked by reviewer: https://modelcontextprotocol.io/docs/develop/build-client - matched. The Python section matches on imports (mcp_types, mcp.client.stdio), MAX_TOOL_TURNS, is_error forwarding, the four error entries and the read_timeout_seconds mention. The last 4,125 characters were not read; the page flags them as unread. https://py.sdk.modelcontextprotocol.io/client/ - matched. It confirms list_tools fields, cursor and next_cursor, the CallToolResult fields, no raise on a failing or unknown tool, MCPError and Client non-reuse; the TextContent import is mcp.types, shown in the code examples. https://py.sdk.modelcontextprotocol.io/client/transports/ - mostly matched. It confirms the env allow-list, URL means Streamable HTTP, no headers= or timeout= and the 5s httpx2 default, and errlog=. It does NOT state that a Client cannot be reused, and it shows no stdio_client import line.

## Open items

1. [RESOLVED, per the deepened lesson: lesson 3.2 now cites only the Clients page] [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/resources.md — Key fact 4: The 'cannot be reused after its async with block ends' claim is attributed to both the Clients page and the Transports page. I opened the Transports page and it does not say this. Only the Clients page does. The Transports page says only that a built Client is not connected and that async with opens it. lesson.md 3.2 and section 4 step 13 repeat the double attribution. FIX: Attribute 'cannot be reused' to https://py.sdk.modelcontextprotocol.io/client/ only. Keep the Transports page for 'constructing only selects the transport; async with opens it'.
2. [OPEN: lesson.md, cheatsheet.md and resources.md wording not changed in this round] [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/resources.md and lesson.md — resources.md fact 26; lesson.md section 6 'Logs and remote servers' bullet 1: lesson.md says the transports page 'shows from mcp import stdio_client'. The page only says 'stdio_client (from mcp)' in prose and shows no import line. The page does show Client(stdio_client(server, errlog=log_file)). The lesson overstates what the page shows. FIX: Reword to 'the transports page says stdio_client comes from mcp, with no import line shown; the tutorial imports it from mcp.client.stdio'. Add the same precision to resources.md fact 26.
3. [RESOLVED round 4: ToolError made symptom-level, preamble shortened, dotted-name wrapper moved to warehouse_naming.py, rules made neutral] [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/debug.md — repro.py (PROD_NAME = "stock.check" and the WarehouseNaming docstring); server docstring and ToolError text; 'The symptoms' notes and task rule list: Answers leak into the debug task. repro.py shows the dotted name stock.check and a class that renames it, which gives away fault 2. The server's error text says the process has no INVENTORY_API_TOKEN, and the preamble says the token must be in the server's environment, which points straight at fault 3. The rules 'hiding a tool is not a fix' and 'no token value in the file' hint at the fixes. The learner can read faults 2 and 3 off the files without diagnosing them. FIX: Move the dotted-name stand-in into fakes.py or a helper the learner is told not to read. Neutralise the repro comments and docstring. Make the server's ToolError message symptom-level ('Stock lookups are not configured on this server'), without naming the env var or the process environment. Shorten the preamble about the token. Keep the 'do not edit' rules in a neutral form.
4. [PARTLY DONE round 4: lab step 10 and interview.md now say Rust section; lesson.md Section 6 still open] [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lesson.md — Section 6 'Session handling' and 'Trust' bullets; lab.md step 10 'follows a tutorial rule': The statements 'report one query's error without ending the session', 'always close the MCP session in cleanup', 'do not start a second server while a session is active' and 'connect only to trusted servers and executable commands' are cited to build-client as if they were the Python tutorial's guidance. resources.md facts 23 and 24 say they come only from the Rust section of that page. The Python best-practices list (which I opened) does not contain them. A learner following the Python tutorial will not find them. FIX: Say 'build-client, Rust section' at each citation, or cite the Python best-practices list items that do exist ('let the async with block own the connection', 'handle server disconnections'). Apply the same in lab.md step 10 and interview.md line 57.
5. [RESOLVED round 4: lab Model ID paragraph updated] [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lab.md — Step 0, 'Model ID' paragraph: It says 'the content team did not open the current model table'. resources.md records that claude-sonnet-5-5 and claude-haiku-5-5 were confirmed on define-tools on 2026-11-26. The lab and the resources disagree. FIX: Replace with 'both IDs were confirmed on the define-tools page on 2026-11-26; if the API still says the model is unknown, check the current docs'.
6. [OPEN: not checked in this round] [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lesson.md — Section 5 setup note about python-dotenv and .env: The lesson installs python-dotenv and says it is unused. It also tells the learner to skip the tutorial's `.env` lines. The tutorial's Python section does use .env and load_dotenv. The deviation is disclosed, but it adds a dead dependency and a claim about what the tutorial does. FIX: Either drop python-dotenv from `uv add` in the lab and lesson and note the change, or keep it and state plainly that this is a deliberate departure from the tutorial.
7. [RESOLVED round 4: header updated] [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/review.md — Header: The record says 'Status: NOT REVIEWED, Review rounds: 1, Links checked: none'. This is round 3, so the status record is stale. FIX: Update the status, round count and links-checked fields after this review.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/resources.md with all 8 sections and 28 key facts.

Could not verify:
- No code was run.
- The tutorial imports `TextContent` from `mcp_types`, but the SDK docs use `mcp.types`. Neither was tested.
- The Python floor is 3.10 on the PyPI summary and 3.11 in the SDK docs.
- Where to set `read_timeout_seconds` is unconfirmed.
- The `MCPError` import path wasn't shown.
- PyPI versions came from page summaries.
- The Anthropic tool-name regex was carried over from the 2.2 brief.
- The SDK Callbacks, Caching and Multiple servers pages weren't opened.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/lesson.md
- Practice Builder: Files written in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.5-build-mcp-client/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from the inputs:
- No code was run, including the check kit (`fakes.py`, `check_offline.py`, `repro.py`).
- Exact SDK error text for a wrong server path or a reused `Client` is unknown; the learner records it.
- The `TextContent` import path is unresolved; lab step 4 tests both.
- Whether `MCPServer` accepts a dotted `name=` (probe and debug servers rely on it) is unconfirmed.
- Prices were not checked.

Fallback server and loop are included in lab.md.
