# Review record — 5.1 MCP architecture: host, client, server, transports, and the three building blocks (tools, resources, prompts)

- Status: PASS with minor items
- Review rounds: 3
- Open items: 7 (Blockers: 0)
- Links checked by reviewer: 1. https://modelcontextprotocol.io/docs/learn/architecture - matched. It confirms host, client and server roles, one client per server, the two layers, the tools/call and tools/list examples with resultType complete and _meta, mandatory server/discover, content types, deprecated roots, sampling and logging, opt-in subscriptions/listen, and best-effort notifications. 2. https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http.md - matched. It confirms the Accept MUST rule, 202 for notifications with the no-client-notifications note, Mcp-Method and Mcp-Name headers, HeaderMismatch -32020 with HTTP 400, Origin 403, 127.0.0.1 binding, removal of sessions and the GET stream, and HTTP 400 for an unsupported version. 3. https://modelcontextprotocol.io/specification/latest/basic/transports - matched in content (two standard transports, client-launched subprocess, identical semantics), but the URL is not the one listed in resources.md (see item 1). Also checked and matched: server-concepts.md, versioning.md (error -32022 example and no-handshake statement) and pypi.org/project/mcp (2.3.0, October 2, 2026, Python 3.10+).

## Open items

1. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.1-mcp-architecture/lesson.md — Section 3.6 (two links), section 6 "Choosing a transport", and section 10 Sources: The lesson cites https://modelcontextprotocol.io/specification/latest/basic/transports. resources.md lists the transports overview only as .../specification/2026-07-28/basic/transports. Section 10 says all sources come from resources.md, which is untrue for this URL. "latest" can later point to a different revision. FIX: Replace every "specification/latest/basic/transports" link with the 2026-07-28 URL from resources.md. The page content matches what the lesson claims.
2. [Should fix] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.1-mcp-architecture/resources.md — Key facts 14 and 24, and section 5 Versioning row: The lesson (section 6, Version mismatches) says an UnsupportedProtocolVersionError arrives as HTTP 400 on Streamable HTTP. The streamable-http page confirms this, but resources.md does not record it. The versioning page also has a compatibility matrix, which resources.md and the lesson omit. It says a modern client against a legacy server fails, and a legacy client against a modern server fails. The lesson only says "both eras exist, carry on". FIX: Add the HTTP 400 fact to fact 14, citing streamable-http.md. Add one fact for the versioning-page matrix (modern to legacy and legacy to modern both fail unless one side is dual-era). Add one sentence to lesson 3.7 or mistake 10 so the learner knows a legacy log is not a bug but a mismatched pair can fail.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.1-mcp-architecture/solution.md — C.3, Symptom 2 bullet: "In 2.2, tool names could not contain spaces at all" is a technical claim with no source in this topic's resources.md. It is supported only by the 2.2 lesson (pattern ^[a-zA-Z0-9_-]{1,128}$). FIX: Cite 2.2 lesson section 3.2 explicitly ("2.2 taught the pattern ^[a-zA-Z0-9_-]{1,128}$"), or add that fact and its source to resources.md, or delete the sentence.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.1-mcp-architecture/lesson.md — Sections 7 and 10 ("The brief could not confirm...", "Not verified in the brief"); lab.md Step 11 ("The brief recorded 2.3.0"): "The brief" is internal workflow jargon. The learner has never been told what it is, which breaks the no-undefined-terms rule. FIX: Replace "the brief" with "resources.md" or "the content team" throughout lesson.md and lab.md.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.1-mcp-architecture/lesson.md — Section 1 ("official specification and SDKs"), section 6 (DNS rebinding quote): "SDK" is used before it is defined. "DNS rebinding" is quoted but not explained (the lesson admits this in section 10). A learner starting from 2.2 may not know either. FIX: Add a one-line gloss for SDK (a library that implements the protocol for a language). Either gloss DNS rebinding in one plain sentence, labelled as the content team's wording, or say "covered in 5.7" at the point of use.
6. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.1-mcp-architecture/lesson.md — Section 6 "Keeping people in control"; resources.md fact 28: The lesson says "The docs list four ways". The server-concepts page says "such as" (a non-exhaustive list). It words one item as displaying tools in the UI so users can choose whether a tool is available, not as "tool visibility controls". The meaning is right but the wording is stronger than the source. FIX: Change to "the docs give examples, including: ..." and use the page's own wording for the tool-visibility item.
7. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.1-mcp-architecture/resources.md — Section 5 table; section 4 last bullet; section 8: https://www.jsonrpc.org/specification backs lesson 3.4 and fact 5 but has no row in the resources table. The lesson links to it. The claim that the Python README imports MCPServer and Client was not re-verified, and the stdio page (facts 19-20) was not re-opened in this round. FIX: Add a jsonrpc.org row to the table (Essential or Optional, with time). Add a line to section 8 listing what the reviewer did and did not re-open.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.1-mcp-architecture/resources.md with 28 key facts, all 8 sections. Key finding: the official docs now describe protocol revision 2026-07-28, which is stateless with no initialize handshake. The brief covers both that and the legacy handshake. The brief also covers 3 code samples, 6 resources and the Python SDK version (mcp 2.3.0).

Could not verify:
- which protocol revision the Python SDK or the learner's Claude Code speaks
- a Python stdio client sample
- the MCP Inspector (linked but not opened)
- the tools spec page on tool errors (isError)
- TypeScript SDK versions
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.1-mcp-architecture/lesson.md

Missing from the brief (left out, not filled from memory):
- Tool-failure vs protocol-error reporting (deferred to 5.3).
- A `tools/list` JSON example; fields are given as a table only.
- An explanation of DNS rebinding.
- How hosts tell apart same-named tools from two servers.

Unsure of:
- Definitions of subprocess, stdin/stdout/stderr and SSE stream are my own plain-English glosses, labelled as such.
- "When not to use MCP" and the 2.2 `tool_use`/`tool_result` mapping are labelled content-team framing.
- The legacy handshake diagram is drawn from the brief's prose.
- I also read curriculum/JD.md for the R2/P1 wording.
- Practice Builder: Written in /Users/coschool/Documents/Agentic_AI_engg/lessons/05-mcp/5.1-mcp-architecture/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Could not do from the inputs:
- No code was run, including the check kit and reference solution.
- All practice uses a standard-library teaching mock, not the SDK or a real server. Three shapes are the mock's own choice and are labelled so: `result.tools`, the `error` nesting, and error code `-1` for an unknown tool.
- The lesson promises a lab check of the SDK's protocol revision. No verified command exists, so lab step 11 is optional and manual.
- The lab uses Python's `subprocess` for stdio, which the lesson does not teach.
