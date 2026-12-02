# Review — 16.3 Mock interviews, one question at a time: MCP, multi-agent, RAG, context engineering, evaluation, security, production debugging

## Current status (fix round 5, 2026-12-02)

- Status: USABLE (items open, no blockers)
- Items closed in this round: 6
- Open items: 4 (Blockers: 0)
- New problems from the fixes: none

### Open items

1. [Minor] resources.md: Section 8 'Could not verify', 5th bullet (line 430) still says no production-debugging official source was found and that 'Facts 17 and 27 come from the multi-agent article only'. Facts 103-110 now cite the errors page, the rate-limits page, Anthropic's postmortem and the SRE postmortem chapter, so the brief contradicts itself. FIX: Mark the bullet '(Resolved 2026-11-27: see facts 103-110)', or reword it to say only the tracing-tool and OpenTelemetry sources remain unread.
2. [Minor] lesson.md: Section 3.7 'What is tagged and what is not' (line 160) says only S7 and P8 print a full Level 1/2/3 ladder, but E5 in section 6.5A also prints one. FIX: Change the sentence to 'Only E5, S7 and P8 print a full Level 1, 2 and 3 ladder.'
3. [Minor] resources.md (fact 61), lesson.md (Example 4 bullet ~line 410), cheatsheet.md (line 135): These say the Agent tool 'must be in allowed_tools'. The subagents page lists Agent in allowed_tools under '# Auto-approve these tools' and never says 'must'. The Task-name note says 'older versions' where the page says 'before Claude Code v2.1.63'. FIX: Reword to 'include "Agent" in allowed_tools to auto-approve subagent calls (as the page's samples do)' and add 'before Claude Code v2.1.63' to the Task-name note.
4. [Minor] quiz.md: The line 3 intro still says 'Ten questions' but the quiz has 17. Q15 asks for three causes, but A15 (line 77) begins 'Two causes to rule out'. FIX: Change the intro to 'Seventeen questions (Q11-Q17 added 2026-11)'. Begin A15 with 'Three causes to rule out' and list the plain rate limit and the ramp limit separately.


## History

### deepening pass, 2026-11-27 (superseded)

- Status: USABLE (items open, no blockers)
- Review rounds: 3
- Open items: 10 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 12 run, 11 passed, 1 reported failures before fixes; not run: 1 of 13 Python blocks not run: lesson.md Example 4 (line 368) calls claude_agent_sdk query(), a live API call. It was compiled with py_compile (OK) and the SDK imports. Bash, JSON and untagged output blocks were not run because they are not Python. No package installs, and no port was bound. Results and the failure table are appended to code-check.md under "## Deepening run (2026-11-27)".
- Links checked: https://code.claude.com/docs/en/agent-sdk/subagents: matched. Background by default with status async_launched; background:true keeps the agent in the background; fork via subagent_type "fork" from v2.1.302; maxTurns partial marking needs v2.1.246+; depth default 3 and concurrency default 20 with 'Concurrent subagent limit reached'; 'Budget limit reached' and error_max_budget_usd; limits apply to TS v0.3.219 / Python v0.2.127+. The page does not say Agent 'must' be in allowed_tools (Minor item). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents: matched. Capability suites start at a low pass rate and regression suites sit near 100%; graduation; saturation; pass^k with 75% giving about 42%; '20-50 simple tasks drawn from real failures'; no per-suite release gating, closest is CI/CD on each agent change and model upgrade. https://platform.claude.com/docs/en/api/rate-limits: matched. retry-after is absent on the spend-cap 429; enforced_spend_limit_reached and ramp_limit_exceeded; the Claude Code workspace 429-with-retry-after exception; tier caps $500/$1,000/$200,000; your own spend limit returns 400 invalid_request_error; cache reads do not count toward ITPM, with the 2M ITPM at 80% hit rate giving 10M example; Batches exempt from ramp limits; Start-tier Batches 1,000 RPM / 200,000 queue / 100,000 per batch.

### Open items

1. [Should fix] lesson.md — Section 7, 'More limits', bullet 'Things that could not be verified' (line 913): This list still includes 'the individual MCP tool-annotation hint names and defaults'. Section 6.1A (lines 670-672), resources.md fact 46A and resources.md section 8 ('Resolved 2026-11-27') now teach those names and defaults from the 2025-11-25 schema page. The old text and the new text contradict each other. FIX: Delete 'the individual MCP tool-annotation hint names and defaults' from the list and add '(annotation hints and defaults resolved 2026-11-27, see 6.1A)', in the same way the indirect-injection correction is already noted.
2. [Should fix] lesson.md — Section 8, common mistake 18 (lines 1022-1025): The mistake is still 'you named annotation hints and defaults ... as spec facts', and the fix says 'Say you would check the schema for the rest'. Section 6.1A now teaches readOnlyHint, destructiveHint, idempotentHint and openWorldHint with their defaults from the schema. A learner who follows 6.1A is told they made a mistake. FIX: Rewrite mistake 18 so the error is trusting annotation hints from an untrusted server, or naming 'tool poisoning' or 'rug pull' as spec terms. The fix should quote the schema trust rule (hints are not guaranteed; never base tool-use decisions on hints from untrusted servers) and the cautious defaults (destructiveHint true, readOnlyHint false). Keep the rug-pull and list_changed part.
3. [Should fix] lesson.md — Section 10, 'Not verified in the brief', the 'Still not verified after the deepening pass' bullet (line 1093): This bullet starts with 'MCP tool-annotation hint names and defaults', which fact 46A has since resolved. It contradicts section 6.1A. FIX: Remove 'MCP tool-annotation hint names and defaults;' from the bullet, or mark it '(resolved 2026-11-27, fact 46A)'.
4. [Should fix] exercise.md — Part 2 final task (line 470): The example of an unverified fact is 'MCP tool-annotation hint names', which is now verified and taught in lesson 6.1A. A learner would wrongly avoid a sourced topic. FIX: Replace that example with one that is still unverified, for example 'the Message Batches price discount' or 'OpenTelemetry GenAI span attribute names'. Keep 'tool poisoning as a named MCP attack'.
5. [Should fix] interview.md — Line 123, scoring note 'Is honest about limits': The note rewards a candidate who 'does not claim tool-annotation hint names ... which the lesson lists as not verified'. The lesson now teaches those names (6.1A, fact 46A), so a correct sourced answer would be marked down. FIX: Remove 'tool-annotation hint names' from the sentence. Keep '"tool poisoning"' and 'details of the 2026-07-28 design'. Optionally add: 'states annotation hints as hints, untrusted unless the server is trusted'.
6. [Should fix] cheatsheet.md — Line 128 (MCP annotations) and line 157 ('Not verified' list): Line 128 says 'Hint names and defaults not verified: do not state them'. Line 157 lists 'annotation hint names' and 'indirect-injection definition' as not verified. Both were resolved, by fact 46A and by fact 102A plus lesson 6.6A. The cheatsheet now contradicts the lesson on two points. FIX: Replace line 128 with: readOnlyHint (default false), destructiveHint (default true), idempotentHint (default false), openWorldHint (default true), all hints, untrusted unless the server is trusted. Remove 'annotation hint names' and 'indirect-injection definition' from line 157. Optionally add an LLM01 direct/indirect line with the three mitigations.
7. [Minor] resources.md — Section 8 'Could not verify', 5th bullet (line 430): The bullet still says no production-debugging-specific official source was found and that 'Facts 17 and 27 come from the multi-agent article only'. Facts 103-110 now cite the errors page, the rate-limits page, Anthropic's postmortem and the Google SRE postmortem chapter. The brief contradicts itself. FIX: Mark the bullet '(Resolved 2026-11-27: see facts 103-110)', or reword it to say that only tracing-tool and OpenTelemetry sources remain unread.
8. [Minor] lesson.md — Section 3.7, paragraph 'What is tagged and what is not' (line 160): It says 'Only S7 and P8 print a full Level 1, 2 and 3 ladder', but E5 in section 6.5A (line 759) also prints a full Level 1/2/3 ladder. FIX: Change the sentence to 'Only E5, S7 and P8 print a full Level 1, 2 and 3 ladder.'
9. [Minor] resources.md — Fact 61; also lesson.md Example 4 bullet (line 410) and cheatsheet.md line 135: These say the Agent tool 'must be in allowed_tools'. The subagents page (opened this review) says Claude invokes subagents through the Agent tool and lists it in allowed_tools under the comment '# Auto-approve these tools'. It does not say 'must'. The page also says tool_use blocks used 'Task' before Claude Code v2.1.63, but the lesson only says 'older versions'. FIX: Reword to: 'include "Agent" in allowed_tools to auto-approve subagent calls (as the page's samples do)'. Add 'before Claude Code v2.1.63' to the Task-name note.
10. [Minor] quiz.md — Line 3 intro; Q15 versus A15: The intro says 'Ten questions' but the quiz now has 17. Q15 asks for three causes (spend cap, plain rate limit, ramp limit), but A15 begins 'Two causes to rule out'. FIX: Change the intro to 'Seventeen questions (Q11-Q17 added 2026-11)'. Begin A15 with 'Three causes to rule out' and list the plain rate limit and the ramp limit separately.

### Audit gaps still open

None.

### Notes

- Researcher: Updated /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.3-mock-interviews/resources.md via Edit. Existing content is kept. I added facts 38-114 in subsections 1.A-1.H, plus setup facts, three reference code samples, versions, 11 resource rows, maturity, team advice and the could-not-verify items. Every added heading is marked "(added 2026-11, deepening)". I did not run the code samples.

Audit bullets:
- Question bank size: NOT VERIFIED (a content-writing task, not a docs fact). Team advice only.
- MCP: PARTLY VERIFIED. Lifecycle, capabilities, resources vs tools, elicitation, HTTP auth flow, Inspector and versioning were verified. Tool annotations were not (ToolAnnotations hint names not shown on the pages read).
- Multi-agent: PARTLY VERIFIED. Handoffs, SDK subagents, A2A, failure isolation and cost caps were verified. Shared state was only partly covered (prompt string and resume).
- RAG: PARTLY VERIFIED. Chunking, HNSW, RRF, HyDE, ACL filtering and metric names were verified. Embedding choice, query rewriting beyond HyDE and freshness were not.
- Context engineering: VERIFIED. Caching, tool-result clearing, token counting, memory tool and the 200k-token long-context rule are covered. System prompt: only the OWASP LLM07 angle was verified.
- Evaluation: PARTLY VERIFIED. SEM, 95% CI and judge bias were verified. Dataset sizing beyond 20-50 tasks and online eval design were not.
- Security: PARTLY VERIFIED. All 10 OWASP items, Claude Code permission modes, hooks and sandbox were verified. Indirect injection has no official definition; dual-LLM defences were not opened.
- Production debugging: PARTLY VERIFIED. Error codes, 429/529, retries, the Anthropic postmortem and the SRE postmortem page were verified. Traces and timeout cascades have no source (team advice).
- Claude Code / Agent SDK area: PARTLY VERIFIED. Permissions, hooks, sandbox and subagents verified. Skills, plugins and hosting not opened.
- Cost and performance: PARTLY VERIFIED. Caching, rate limits and spend caps verified. Batch pricing and model tiering not opened.
- Behavioural and leadership: NOT VERIFIED (no source opened; STAR is team advice).
- Shallow sections 6.3, 6.6, 6.7 and Section 5 worked examples: PARTLY VERIFIED. Facts now back them, but the worked examples must be written by the lesson team.
- Lesson Builder: Deepened lesson.md and cheatsheet.md in /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.3-mock-interviews/. Every new heading is marked "(added 2026-11, deepening)".

Added to lesson.md:
- Follow-up ladder and a statistics section.
- Worked examples 3 to 5: elicitation, subagent caps, hook plus permissions.
- Depth banks 6.1A to 6.7A, now at least 5 questions per area, with all ten OWASP items covered.
- New banks 6.8 (Claude Code and SDK), 6.9 (cost) and 6.10 (behavioural).
- Mistakes 12 to 18, explain-it-back prompts 4 to 6, new limits and sources.

I also replaced the old "names only" and "not verified" statements where resources.md now covers them.

Not verifiable, stated as such in the lesson:
- MCP annotation hint names and defaults
- Tool poisoning and rug pull
- Query rewriting beyond HyDE, and RAG freshness
- Batches discount
- Behavioural structure; STAR is labelled team advice

Code-check: lesson samples passed. The only failure is in solution.md, which is not my file. I did not read CODE_CHECK.md; Grep was disabled. Nothing was run.
- Practice Builder: Most of the deepening was already in the 16.3 folder, so I added little. I could not run anything or search (Grep was disabled).

Already there and unchanged: every DEPTH_AUDIT 16.3 bullet is covered in lesson.md (sections 3.7, 3.8, 5 Examples 3-5, 6.1A-6.10, 8) and resources.md. Lab steps 9-16, exercise Part 2, debug Part B (faults 4-5), solution Parts 3-4, rubric items M13-M19/Q11-Q14 and quiz Q11-Q17 also exist. Items the audit raised but sources could not support are stated as unverified in lesson.md.

I checked lab steps 9-11 by hand arithmetic and the numbers match.

Changed:
- interview.md: added 5 senior questions (6-10: cache hit rate/429 diagnosis, MCP 401/403 auth flow, 78% vs 81% on 40 cases, subagent cost and failure controls, silent quality drop with a blameless postmortem), each with strong-answer notes and a common weak answer.
- quiz.md: A10 now says the fault is naming no version, not the word "sessions" (review item 4).

The code-check failure (solution.md demo) was already fixed in solution.md.


- Status: PASS with minor items
- Review rounds: 2
- Open items: 5 (Blockers: 0)
- Links checked by reviewer: https://modelcontextprotocol.io/docs/learn/architecture - matched (stateless wording, ttlMs/cacheScope sentences, 2026-07-28 deprecations, stdio/Streamable HTTP/OAuth, tools/list fields and the calculator_arithmetic naming advice all as in resources.md). https://www.anthropic.com/engineering/multi-agent-research-system - matched (4x/15x tokens, shared-context and many-dependencies poor fit, coding and economic-viability caveats, rainbow deployments, resume-from-errors quote, about 20 queries, rubric criteria, subagent instruction fields). https://www.anthropic.com/news/contextual-retrieval - matched (35/49/67% as relative reductions in the top-20 failure rate, top 150 then top 20, the 200,000-token statement, reranking sentence, 1 minus recall@20). Also opened and matched: https://modelcontextprotocol.io/specification/2025-06-18/basic/security_best_practices (the page links to the 2025-11-25 spec; Token Passthrough and Session Hijacking MUST NOT quotes, SSRF 169.254.169.254, scope minimization and local-server consent all match) and https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents (pass@k and pass^k, the 75% to about 42% example, 20-50 tasks, grader types, capability vs regression, vocabulary all match).

## Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.3-mock-interviews/lesson.md — Section 6.1, facts on Confused Deputy, Token Passthrough, SSRF, scopes: Several terms are used without a definition: static client ID, dynamic client registration, consent cookie, access token, scope, SSRF, JSON Schema. The security page does define the Confused Deputy conditions, but the lesson compresses them into one clause. A learner who has not met OAuth cannot state them in a round. FIX: Add one plain line for each term to the 'Terms you will meet' list, worded from the security page. The page defines Static Client ID, MCP Proxy Server and SSRF. Say that OAuth terms come from the page and are not expanded beyond it.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.3-mock-interviews/lesson.md and resources.md — lesson.md Section 2 last paragraph and Section 10 'Not verified'; resources.md Reading note and Section 8: Both files say the 16.1 and 16.2 lessons do not exist. Both now exist at lessons/16-interviews-and-public-proof/16.1-python-coding-interviews/lesson.md and 16.2-agentic-system-design/lesson.md. The claim is stale. I grepped both for rubric and scale wording and found no conflict with this topic's 0-2 scale and 42/60 pass mark, so only the wording needs to change. FIX: Change the sentence to say the 16.1 and 16.2 lessons were checked on a given date, and that no scale conflict was found. Or keep the sentence but date it as 'at the time of writing'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.3-mock-interviews/debug.md — 'Symptoms' items 2 and 3, and 'How to check your fixes': The debug task gives away most of the answers. Symptom 3 prints the swapped numbers (0.42 under pass@k, 0.98 under pass^k). The check list says apply_check must raise ValueError, and gives the exact 0.9844 and 0.4219 values. The learner is told what to build instead of finding it. FIX: Keep the symptoms as the learner would report them, without naming the failing column. Reduce the check list to behaviours. Move the exact expected numbers and the ValueError requirement to solution.md.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.3-mock-interviews/lesson.md and quiz.md — lesson Section 8 mistake 7; quiz A10: The lesson calls 'sessions' something not to describe as current, and the quiz says 'MCP is stateful with sessions' is wrong. The architecture page I opened says MCP is stateless and every request carries the version and capabilities in _meta. It never says sessions were removed. The security page, cited as a separate source, still discusses session IDs and 'MUST NOT use sessions for authentication'. The claim goes slightly beyond the sources. FIX: Reword to 'the architecture page for 2026-07-28 describes a stateless protocol, so say which version you are describing'. Remove the implied statement that sessions do not exist. Keep the security-page rule as a separate fact.
5. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.3-mock-interviews/lesson.md and resources.md — lesson Section 6.3 second bullet; resources.md fact 21: The 35/49/67% figures are given as 'reductions in failed retrievals'. The page says they are relative reductions in the top-20-chunk failure rate: 5.7% falls to 3.7%, 2.9% and 1.9%. A learner could read them as percentage points. The wording is accurate but incomplete. FIX: Add one clause: 'relative reduction in the top-20 failure rate (Anthropic's baseline was 5.7%, falling to 1.9% with reranking)'.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.3-mock-interviews/resources.md with all 8 sections and 28 key facts. 5 are workspace facts (MASTER.md, INTERVIEW_NOTES.md, JD.md). 2 code samples, 6 resources.

Could not verify:
- Any official interview rubric or pass criteria for the four roles. The lesson team must write the pass mark.
- The 16.1 and 16.2 lessons, which don't exist yet.
- Whether the MCP security URL (2025-06-18) returned that version's text. The returned page linked to the 2025-11-25 spec.
- The last ~51k characters of the Claude develop-tests page.
- A production-debugging source. Production-debugging facts come only from the multi-agent article.
- Lesson Builder: File written: /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.3-mock-interviews/lesson.md

Missing from the brief:
- No rubric or pass mark. I defined one (5 criteria, 0-2 each; pass = 42/60, no Weak answer, no 0 on Correct), labelled as content-team-defined.
- 16.1 and 16.2 lessons do not exist, so their rubrics are not matched.
- No verified OWASP definitions (names only).
- No explanation of `resultType`, `ttlMs`, `cacheScope`.
- No dedicated production-debugging source.

Unsure of:
- Per-role question counts, the question bank and the two fallback scenarios are my own construction.
- The title of the "develop tests" page in Sources is my guess.
- Practice Builder: Wrote all seven files in /Users/coschool/Documents/Agentic_AI_engg/lessons/16-interviews-and-public-proof/16.3-mock-interviews/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

- Lab: runs the exact-match grader, pass@k vs pass^k, the MCP tool shape, then one full mock question cycle. It has an optional paid step with Claude as interviewer.
- Exercise: build a Python mock-round runner, with a check script.
- Debug: three planted faults, matching lesson mistakes 9, 3 and 8.

Limits:
- I could not read the "Notes for the content team" section of TOPICS.md (no shell tool), so no topic-specific note was applied.
- Nothing was run.
- The pass@k and pass^k formulas are plain arithmetic; they are not in the sources.
- The debug.md symptom 3 wording is slightly awkward.
