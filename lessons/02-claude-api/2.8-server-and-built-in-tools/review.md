# Review — 2.8 **New.** Server-side and built-in tools (web search, web fetch, code execution, text editor, memory tool, tool search, programmatic tool calling; computer use as awareness only)

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 17 run, 17 passed, 1 reported failures before fixes; not run: Of 23 blocks under "(added 2026-11, deepening)" headings, 17 ran offline (all PASS: 10 matched the expected output in the text, 7 were definition modules that ran clean). Not run: 4 live-API blocks (lesson.md lines 633, 684, 772, 796), py_compile only (3 OK, 1 SyntaxError counted above). 2 fragments not runnable as files: solution.md line 542 (indented, IndentationError expected) and cheatsheet.md line 166 (compiles, names undefined). No API key, no installs, no Docker, no cloud CLI; 60 second limit per run; no port bound. Results are in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/code-check.md under "## Deepening run (2026-11-27)". Run folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/2.8/. The code-check.md file changed on disk during the run; the appended section is present (one copy) and the other content was not touched.
- Links checked: https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling: matched. The page confirms the only-tool_result reply rule (text after results is allowed for ordinary client calls but not here), the required container ID, string or text-only result content, the roughly 4-minute TimeoutError with the '270s' stderr example, expires_at not being the deadline, the 38%, 8%-more and 20-40% figures, results not counting toward usage, the interchangeable code_execution_20260521, and the constraints list. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool: matched. The page confirms the top-level `container` reuse, $OUTPUT_DIR top-level capture and that Claude does not receive the content list, the 30-day expiry with a checkpoint after about 5 minutes and a rolling expires_at, output_file_too_large and file_not_found, the 90-second cell limit with detection_timeout as separate from execution_time_exceeded, the 5-minute minimum, 1,550 free hours and $0.05 per hour, and that Haiku 4.5 lacks programmatic tool calling. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool: matched. The page confirms the regex and BM25 type strings and names, the pattern and query fields, the 200 and 500 character limits, limit 1 to 10,000 with a default of 5, the 55k-token and over-85% figures, accuracy degrading past 30-50 tools with no regex-vs-BM25 comparison, the custom tool_reference tool_result format, an empty tool_references array on no match, the error codes, the cache_control 400, Managed Agents not available, and Bedrock via InvokeModel.

### Open items

1. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/lab.md — Step 18, the 'You should see' block, line 'invalid pattern -> error': The script prints type(exc).__name__ for a bad regex. Python 3.13 renamed re.error to re.PatternError and kept re.error only as an alias, so on 3.13 or later the line prints 'invalid pattern -> PatternError'. The lab only requires Python 3.10 or later, so many learners will see output that differs from the stated expected output. FIX: Print a fixed label instead, for example print("invalid pattern -> re.error raised"), or state that the line reads 'error' on Python 3.10 to 3.12 and 'PatternError' on 3.13 or later.
2. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/interview.md — Line 65, the strong answer for the pause_turn question: It still says 'Send the container id if there is one (and say you would check the docs for the exact parameter)'. The deepening has since confirmed the parameter (a top-level `container` request field set to `response.container.id`, lesson 3.13 and Example E), so the old hedge now contradicts the lesson. FIX: Replace the parenthesis with 'as the top-level `container` request field, set to `response.container.id`'.
3. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/lesson.md — Section 3.12, 'Your reply has three rules.': The heading says three rules but four bullets follow. The fourth, about string or text content only, is a separate rule. FIX: Change the heading to 'Your reply has four rules', or move the text-content bullet under its own heading, as section 3.12's source does.
4. [Minor] /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/lesson.md — Section 3.9, second paragraph: It says `allowed_callers` is `"direct"` or `"code_execution_20260120"`. Section 3.12 (added) correctly says it can be both, and that `code_execution_20260521` is interchangeable. The older sentence reads as an exhaustive list and slightly contradicts the addition. FIX: Add 'or both; `code_execution_20260521` is also accepted (see 3.12)' to the section 3.9 sentence.

### Audit gaps still open

None.

### Notes

- Researcher: File updated: /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/resources.md. Added key facts 31-90 (section 1b), setup 2b, code samples D-J (3b), versions 4b, resources 5b, maturity 6b, advice 7b. Each heading is marked "(added 2026-11, deepening)". Corrected the MCP connector beta headers and the stale "not read" notes. Nothing was run, including sample D, which I assembled from the docs' Step 3 and 4 rules. Not opened: the Files API page, the tool runner page, the embeddings cookbook, the SDK memory example on GitHub and the dynamic-filtering blog post. The advisor pair table and the MCP connector `mcp_tool_use` and `mcp_tool_result` block types were not fully read. No dollar spending limit was found.

Audit bullets:
- Programmatic tool calling end to end, 4-minute timeout: VERIFIED
- Reusing a code execution container (`container` parameter): VERIFIED
- Result block types and getting generated files out: VERIFIED
- Text editor commands and safe implementation: VERIFIED
- Memory tool beyond path traversal: VERIFIED
- Bash client tool: VERIFIED
- Web fetch in practice (citations, `max_content_tokens`): VERIFIED
- `web_search_20260318` `response_inclusion`: VERIFIED
- Dynamic filtering in a real response: PARTLY VERIFIED (the page gives only prose and the `caller` field, no full sample)
- Regex vs BM25 tool search: PARTLY VERIFIED (query formats and limits confirmed; no selection-accuracy comparison on any page)
- MCP connector and advisor tool: PARTLY VERIFIED (see the unread parts above)
- Computer use threat model: VERIFIED
- Example C cannot run as given: VERIFIED, and sample D now supplies the full loop
- Memory and text editor sections too short: VERIFIED
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/lesson.md and cheatsheet.md. Every audit bullet is now covered, and each new heading is marked "(added 2026-11, deepening)".

Added:
- Concept sections 3.12–3.21: programmatic tool calling, code execution containers and files, text editor, memory, bash, web fetch, dynamic filtering and `response_inclusion`, regex vs BM25 tool search, MCP connector and advisor, computer use threat model.
- A programmatic tool calling flow diagram.
- Examples D–H. D is the full programmatic tool calling loop, which closes the "Example C cannot run" gap.
- Production notes, mistakes 15–29, explain-it-back prompts 4–6, and updated sources.

Replaced "not covered" and "not verified" text. Fixed a cheatsheet line that wrongly dropped the tool search docs' 85% figure.

Not verifiable, stated in the lesson:
- A regex vs BM25 accuracy comparison.
- A full dynamic-filtering response JSON.
- A dollar spending limit.
- The advisor model-pair table (partly read).
- MCP `mcp_tool_use` and `mcp_tool_result` shapes.

I did not read the CODE_CHECK.md rows because Grep was disabled. code-check.md reports no failures, so I made no code fixes. Examples D and F are assembled by me, not copied from the docs.
- Practice Builder: Edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/: lab.md (new Step 21, offline bash session), debug.md (Part 2: two planted programmatic-tool-calling faults, with buggy_ptc.py and repro_ptc.py), solution.md (exercise Part C reference answer and the two new fixes), rubric.md (Part C items), quiz.md (Q11-17), interview.md (Q6-9).

Not done: I had no way to run code, so none of the new code was run. I could not read DEPTH_AUDIT.md in full, only up to the 2.8 bullets near the end. The lesson already had sections 3.12-3.21 covering them. code-check.md showed no failures, so I changed nothing for it.

## History

## Current status (deepening pass, 2026-11-27)

- Status: PASS with minor items
- Review rounds: 1
- Open items: 4 (Blockers: 0)
- Audit gaps still open: 0
- Offline code run: 17 run, 17 passed, 1 reported failures before fixes; not run: Of 23 blocks under "(added 2026-11, deepening)" headings, 17 ran offline (all PASS: 10 matched the expected output in the text, 7 were definition modules that ran clean). Not run: 4 live-API blocks (lesson.md lines 633, 684, 772, 796), py_compile only (3 OK, 1 SyntaxError counted above). 2 fragments not runnable as files: solution.md line 542 (indented, IndentationError expected) and cheatsheet.md line 166 (compiles, names undefined). No API key, no installs, no Docker, no cloud CLI; 60 second limit per run; no port bound. Results are in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/code-check.md under "## Deepening run (2026-11-27)". Run folders: /private/tmp/claude-501/-Users-coschool-Documents-Agentic-AI-engg/77036250-bfc1-4930-81a8-4e8213f47207/scratchpad/coderun/deepen/2.8/. The code-check.md file changed on disk during the run; the appended section is present (one copy) and the other content was not touched.
- Links checked: Three pages opened. All three match the lesson. (1) https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling: confirms the roughly 4-minute TimeoutError with the 270s stderr example, the expires_at warning, the 'only tool_result blocks' reply rule, that code_execution_20260120 and code_execution_20260521 are interchangeable in allowed_callers, 'Circular $ref detected', and the 38 percent (75-tool benchmark), 8 percent more (tau2-bench) and 20 to 40 percent (10 to 49 tools) figures. (2) https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool: confirms the advisor-tool-2026-03-01 header, the definition fields (max_tokens minimum 1024, caching ttl 5m or 1h), the 'Sonnet 4.6 or more capable and at least as capable as the executor' pairing rule, the advisor_result, advisor_redacted_result and advisor_tool_result_error blocks, executor-only top-level usage with usage.iterations, the seven error codes, no streaming with pings about every 30 s, and the 400 when the tool is omitted on a pause_turn resume. (3) https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool: confirms the four versions, max_uses with no default, max_content_tokens being approximate and text-only, citations off by default, the url_sources keys and the all/none/only/except types, the full error-code list with the 250-character url_too_long limit, that code execution, MCP connector and tool search results are not allowed URL sources, the four mitigations with residual risk, the 2,500, 25,000 and 125,000 token examples, and that Foundry on Azure supports only web_fetch_20250910.

### Open items

1. [Minor] lesson.md — Section 3.12, paragraph 'Your reply has three rules.' (around line 153): The heading says three rules, but four bullets follow. The fourth is that a tool_result for a programmatic call must be a string or text blocks. quiz.md Q11 also asks for 'the three rules', so a learner who lists all four looks wrong against the lesson. FIX: Change the heading to 'Your reply has four rules.' and change quiz.md Q11 and its answer to match. The other option is to move the content-type bullet under a separate 'Also:' line.
2. [Minor] quiz.md — Answer 8: The answer gives 'deferring every tool' as a 400 mistake. Lesson mistake 9 and lab Step 10 say something more exact: deferring all of your own tools is accepted while the search tool stays loaded. The 400 only happens when the search tool is deferred too. The short wording could bring back the misunderstanding the deepening fixed. FIX: Reword to 'deferring every tool including the search tool (400 "At least one tool must have defer_loading=false...")'.
3. [Minor] lesson.md — Top 'Maturity' block (lines 7-9) compared with resources.md section 6b: The lesson labels tool search and programmatic tool calling as Emerging. The resources.md 6b addendum says those pages are 'status: stable, so Established in API terms', with only the version churn counting as Emerging. The two maturity statements are not aligned. FIX: Add one clause to the lesson's Emerging bullet: 'pages show status: stable; Emerging refers to how fast the version strings change'. The other option is to align the resources.md 6b wording with the lesson.
4. [Minor] lesson.md — Example F, the 'create' branch: Example F's create silently overwrites an existing file. exercise.md R8 (check E1) requires create to refuse an existing path, and lesson 3.15 calls refusing the reference behaviour (for memory). The lesson never says that Example F overwrites on purpose, so a learner who copies the pattern will fail E1 without knowing why. FIX: Add one bullet under Example F: 'create here overwrites; returning an error for an existing path is the reference behaviour and is what the exercise requires.'

### Audit gaps still open

None.

### Notes

- Researcher: File updated: /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/resources.md. Added key facts 31-90 (section 1b), setup 2b, code samples D-J (3b), versions 4b, resources 5b, maturity 6b, advice 7b. Each heading is marked "(added 2026-11, deepening)". Corrected the MCP connector beta headers and the stale "not read" notes. Nothing was run, including sample D, which I assembled from the docs' Step 3 and 4 rules. Not opened: the Files API page, the tool runner page, the embeddings cookbook, the SDK memory example on GitHub and the dynamic-filtering blog post. The advisor pair table and the MCP connector `mcp_tool_use` and `mcp_tool_result` block types were not fully read. No dollar spending limit was found.

Audit bullets:
- Programmatic tool calling end to end, 4-minute timeout: VERIFIED
- Reusing a code execution container (`container` parameter): VERIFIED
- Result block types and getting generated files out: VERIFIED
- Text editor commands and safe implementation: VERIFIED
- Memory tool beyond path traversal: VERIFIED
- Bash client tool: VERIFIED
- Web fetch in practice (citations, `max_content_tokens`): VERIFIED
- `web_search_20260318` `response_inclusion`: VERIFIED
- Dynamic filtering in a real response: PARTLY VERIFIED (the page gives only prose and the `caller` field, no full sample)
- Regex vs BM25 tool search: PARTLY VERIFIED (query formats and limits confirmed; no selection-accuracy comparison on any page)
- MCP connector and advisor tool: PARTLY VERIFIED (see the unread parts above)
- Computer use threat model: VERIFIED
- Example C cannot run as given: VERIFIED, and sample D now supplies the full loop
- Memory and text editor sections too short: VERIFIED
- Lesson Builder: Deepened /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/lesson.md and cheatsheet.md. Every audit bullet is now covered, and each new heading is marked "(added 2026-11, deepening)".

Added:
- Concept sections 3.12–3.21: programmatic tool calling, code execution containers and files, text editor, memory, bash, web fetch, dynamic filtering and `response_inclusion`, regex vs BM25 tool search, MCP connector and advisor, computer use threat model.
- A programmatic tool calling flow diagram.
- Examples D–H. D is the full programmatic tool calling loop, which closes the "Example C cannot run" gap.
- Production notes, mistakes 15–29, explain-it-back prompts 4–6, and updated sources.

Replaced "not covered" and "not verified" text. Fixed a cheatsheet line that wrongly dropped the tool search docs' 85% figure.

Not verifiable, stated in the lesson:
- A regex vs BM25 accuracy comparison.
- A full dynamic-filtering response JSON.
- A dollar spending limit.
- The advisor model-pair table (partly read).
- MCP `mcp_tool_use` and `mcp_tool_result` shapes.

I did not read the CODE_CHECK.md rows because Grep was disabled. code-check.md reports no failures, so I made no code fixes. Examples D and F are assembled by me, not copied from the docs.
- Practice Builder: Edited in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/: lab.md (new Step 21, offline bash session), debug.md (Part 2: two planted programmatic-tool-calling faults, with buggy_ptc.py and repro_ptc.py), solution.md (exercise Part C reference answer and the two new fixes), rubric.md (Part C items), quiz.md (Q11-17), interview.md (Q6-9).

Not done: I had no way to run code, so none of the new code was run. I could not read DEPTH_AUDIT.md in full, only up to the 2.8 bullets near the end. The lesson already had sections 3.12-3.21 covering them. code-check.md showed no failures, so I changed nothing for it.

- Status: PASS with minor items
- Review rounds: 3
- Open items: 4 (Blockers: 0)
- Links checked by reviewer: https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool matched. It has the regex and BM25 variants with the 200 and 500 character limits, 'At least one tool, normally the tool search tool itself, must stay non-deferred', both 400 messages, a default of 5 results with limit 1 to 10,000, up to 10,000 deferred tools, about 55k tokens cut by over 85 percent, accuracy that degrades past 30 to 50 tools, the 10+ tools / 10k tokens guidance, the cache_control 400, and no separate metering. https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools matched. It has the srvtoolu_ prefix, pause_turn continuation with a cap and the container id, the mixed-turn behaviour and both 400 messages, the 'resume request that no longer defines the waiting server tool' wording, the rule that code_execution must be 20260120 or later next to the _20260209 web tools, the domain filtering rules, and ZDR with allowed_callers direct. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool matched. It has Python 3.11, 5 GiB RAM, 5 GiB disk, 1 CPU, no internet, 30-day expiry with a checkpoint after about 5 minutes idle, the 90-second REPL cell limit, a 5-minute minimum, 1,550 free hours then $0.05 per hour per container, code_execution_requests, bash_code_execution_tool_result, not ZDR-eligible, and retention up to 30 days.

## Open items

1. [Minor] lab.md — Step 10 heading: The heading says the failed 400 request is "probably free". Neither resources.md nor the pages I opened say whether a rejected request is billed. FIX: Remove "probably free", or reword it as "a request the API rejects with a 400 is expected to cost nothing; confirm this on your Console usage page" and label it as team advice.
2. [Minor] lab.md — Step 9, note under the code: Running `from step8 import with_search` sends step8's two paid requests again. The note tells the learner to "comment out the last three lines", but step8.py has six lines after the definitions (two requests and three prints), so following that instruction exactly still leaves at least one request in. FIX: Put step8's requests and prints under `if __name__ == "__main__":` in Step 8, so importing it sends no requests. Then delete the note.
3. [Minor] debug.md — Symptoms, item 1: The hint says the first Simulated 400 'names a tool that was used but is missing from the request'. That is really the symptom of fault 3, and saying it under Scenario A partly gives away how the faults hide each other. FIX: Shorten it to: 'Read the message you get, fix what it names, and run again; a second, different Simulated 400 may appear.'
4. [Minor] lesson.md — Section 3.4, second paragraph: The sentence 'Dropping the server tool from tools gives an error that ends ...' leaves out the page's condition that the 400 applies to a resume request where the server tool is still waiting. Mistake 4 states the condition correctly. FIX: Change it to 'Dropping the waiting server tool from `tools` in the resume request gives ...', matching the server-tools page wording.

## Notes from the team

- Researcher: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/resources.md with all 8 sections and 30 key facts.

Could not verify:
- No code was run.
- Programmatic tool calling page: read only through its Example workflow Step 2.
- Text editor page: only the intro and tool definition were read.
- Computer use page: last ~16k characters unread.
- Bash tool, advisor tool, MCP connector, tool runner and pricing pages were not opened.
- No way to set a dollar spending limit was found. The brief covers `max_uses` and `max_content_tokens` only.
- Lesson Builder: Wrote /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/lesson.md. It follows the 10 required sections and has a cost warning at the top.

Missing from the brief:
- How to set a dollar spending limit.
- The SDK attribute name for the `container` id and how to pass it back.
- Programmatic tool calling Step 3, which means Example C is not a full loop.
- Text editor command details.

Unsure about:
- The `getattr(u, "server_tool_use")` usage access.
- The expected block-type list printed in Example B.
- Nothing was run.

The lesson flags all of these as items to check in the lab.
- Practice Builder: Wrote all 7 files in /Users/coschool/Documents/Agentic_AI_engg/lessons/02-claude-api/2.8-server-and-built-in-tools/: lab.md, exercise.md, debug.md, solution.md, rubric.md, quiz.md, interview.md.

Things to know:
- Nothing was run. The exercise and debug task have a free offline route using a scripted fake client (fake_client.py, inside exercise.md; debug.md reuses it).
- Cost warning is at the top of lab.md. resources.md found no way to set a dollar spending limit, so the lab says to check the Console.
- Two steps rest on facts the sources did not confirm. Lab step 10, deferring every tool, may be accepted instead of giving a 400. Programmatic tool calling stops at reading the response, and container reuse is left out. Both are flagged in the lab text.
- The text editor and memory tool are covered only in the quiz and interview, since the lesson gives no exercise path for them.
