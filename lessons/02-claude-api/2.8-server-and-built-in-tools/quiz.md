# 2.8 Quiz — server-side and built-in tools

17 questions, from easy to hard: questions 1 to 10 are the original set, and questions 11 to 17 were added on 2026-11 to cover lesson 3.12 to 3.21. Write your answers down before you look at the answer section at the end. No code needs to be run.

**Pass mark:** 8 out of the first 10, with questions 6 to 10 answered in full sentences, and 5 out of the added 7. For any miss, re-read the lesson section named in the answer.

---

## Questions

**1. (easy)** Name the four server tools in the lesson. For each one, say whether Anthropic or your app runs it.

**2. (easy)** Which of these are client tools: `web_search`, `memory`, `text_editor`, `code_execution`, your own `get_weather`?

**3. (easy)** What does the `id` of a `server_tool_use` block start with, and what does your loop send back for it?

**4. (easy)** What does `max_uses` do on web search, and what happens in your code when Claude goes over it?

**5. (medium)** A response has `stop_reason: "pause_turn"`. What do you do next? Name three things the next request must contain.

**6. (medium)** Web search ran 4 times on `claude-sonnet-5-5`. The run used 20,000 input tokens and 1,000 output tokens. Work out the cost. Use $2 per million input tokens, $10 per million output tokens and the web search fee from the lesson.

**7. (medium)** Claude calls web search and your own tool in the same parallel group. What is `stop_reason`? What does the `content` look like? What exactly does your reply contain, and what two mistakes give a 400 on this resume?

**8. (medium)** You have 50 tools. Which tools do you set `defer_loading: true` on, which do you leave loaded, and what do you send in `tools` on every request? Name two mistakes that give a 400.

**9. (hard)** A teammate says: "`allowed_callers: [\"code_execution_20260120\"]` on my `delete_record` tool means Claude can only call it from sandboxed code, so I do not need to validate the input." Explain what is wrong with this. Then say what programmatic tool calling does for a large result and which side runs `delete_record`.

**10. (hard)** Your team wants live information in an agent that handles customer data. Give three questions you would ask before enabling web fetch and code execution, using what the lesson says about data retention, untrusted content and ZDR. Then say one reason to build your own search client tool instead of using web search.

### Added questions (added 2026-11, deepening)

**11. (medium)** Claude's code made two calls to your `query_database` tool, and the API returned `stop_reason: "tool_use"`. State the three rules your reply must follow. Which block do you not answer, and why is text after the results fine in 2.2 but not here?

**12. (medium)** Compare `tool_search_tool_regex_20251119` and `tool_search_tool_bm25_20251119`: what Claude sends, the length limits, the `input` field name and the default `limit`. A teammate says "BM25 is more accurate, so use it". What does the lesson say about that? What does a search with no match return?

**13. (medium)** Claude made a chart with code execution and saved it to `/tmp/chart.png`. Your code looks in the bash result block and finds an empty `content` list. Explain why, and give the prompt change and the download calls that fix it.

**14. (hard)** A tool that Claude's code calls programmatically takes 6 minutes. What happens inside Claude's code, when does the clock start, why is `expires_at` not your deadline, and what do you do in your own code? Name a second, separate time limit.

**15. (hard)** You build the client-side text editor tool. Name its four commands and the parameters of `str_replace` and `insert`. Then explain why `path.resolve()` followed by `relative_to(root)` is better than checking for `..` in the string, and give three more safeguards from the page's safety list.

**16. (hard)** Claude answers "I could not fetch that page" and the result block holds `url_not_in_prior_context`. Where must a URL have appeared for web fetch to use it, and name two places it cannot come from. Why does your `try` / `except` never see this error? Which four mitigations does the page list for exfiltration, and does it say the risk is gone?

**17. (hard)** Your team wants to turn on programmatic tool calling "to save tokens". Give the page's figures for when it helped and when it hurt, name one strong-fit and one weak-fit workload, and say how you would decide with data.

---

## Answers

**1.** Web search, web fetch, code execution and tool search are server tools. Anthropic runs all four. (Lesson 3.1.)

**2.** `memory`, `text_editor` and your own `get_weather` are client tools: your app runs them. `web_search` and `code_execution` are server tools. (Lesson 3.1, 3.10.)

**3.** `srvtoolu_`. Your loop sends nothing back for it. You never send a `tool_result` for a `srvtoolu_` id. (Lesson 3.2.)

**4.** It caps the number of searches per turn. Failed searches count. Going over does not raise an exception: the result block holds a `web_search_tool_result_error` with `error_code` `max_uses_exceeded`, inside an HTTP 200 response, so your code must look inside the block. (Lesson 3.5, 8 mistake 8.)

**5.** The server-side loop paused a long turn, so Claude is not finished. Append the response content unchanged as an `assistant` message and send again. The next request must contain: the earlier messages in order (including every paused response), the paused response as the last `assistant` message with no user message added, and the same `tools`. Cap the number of continuations. (Lesson 3.3, 4.)

**6.** Input: 20,000 x $2 / 1,000,000 = $0.04. Output: 1,000 x $10 / 1,000,000 = $0.01. Searches: 4 / 1,000 x $10 = $0.04. Total about $0.09. (The search results are already counted in the input tokens.) (Lesson 6.)

**7.** `stop_reason` is `"tool_use"`, not `pause_turn`. The `content` holds a `server_tool_use` block with no result block after it, plus your client `tool_use` block. The reply is one user message holding only `tool_result` blocks for your client `tool_use` blocks, plus the same `tools` array. The API then runs the deferred server tool. Mistakes: adding text after the results (400 about a `srvtoolu_` id without a result block), and dropping the waiting server tool from `tools` on this resume (400 ending "but no ... tool was provided"). After a finished search the docs do not promise a 400, but sending the same tools every time is still the safe practice. (Lesson 3.4.)

**8.** Set `defer_loading: true` on most tools, and leave 3 to 5 of your most-used tools loaded. Never defer the tool search tool. Send the search tool plus every tool definition on every request. Mistakes: deferring every tool (400 "At least one tool must have defer_loading=false"), sending only the tools you want loaded (400 "Tool reference ... not found in available tools"), or putting `cache_control` on a deferred tool (400). (Lesson 3.8, 8.)

**9.** `allowed_callers` is not a security boundary. The docs say to handle a direct `tool_use` for any tool you define, so you must still validate input on every call, and `delete_record`, which changes state, needs the strictest checks. Programmatic tool calling lets Claude write Python in the code execution container that calls your tool, so large intermediate results stay out of Claude's context. Your app still runs `delete_record`; it is a client tool, and you return the `tool_result` (and the container id) yourself. (Lesson 3.9.)

**10.** Any three of: Is code execution allowed to hold this data? It is not ZDR-eligible and container data is kept up to 30 days. Do the web search and web fetch versions we use fit our ZDR rules? `_20260209` and later are not ZDR-eligible by default because dynamic filtering uses code execution; set `allowed_callers` to `["direct"]` to use them with ZDR. Can untrusted page content sit in the same conversation as customer data? The docs warn of exfiltration risk when untrusted input is mixed with sensitive data, and prompt injection is covered in 10.1. Is there a spending cap (`max_uses`, `max_content_tokens`)? A reason for your own search tool: you control which API you pay, what results look like and what is logged. (Lesson 6, 7, 8 mistake 14.)

### Answers to the added questions (added 2026-11, deepening)

**11.** The three rules: (1) the user message holds only `tool_result` blocks, with one for every pending programmatic call (here both); (2) pass the `container` id from the paused response; (3) send the same `tools` array, with the code execution tool still in it. A `tool_result` that answers a programmatic call must be a string or `text` blocks. You do not answer the `server_tool_use` block that holds Claude's Python. For ordinary client tool calls, text after the results is allowed, so a 2.2 loop that adds a hint after the results works there. While programmatic calls are pending, any text, even after the results, is invalid. (Lesson 3.12.)

**12.** Regex: Claude sends a Python `re.search()` pattern, case-insensitive, max 200 characters, in `pattern`. BM25: a natural-language query, max 500 characters, in `query`. Both accept an optional `limit` of 1 to 10,000, default 5, and both search tool names, descriptions, argument names and argument descriptions. The lesson says the page gives no measured accuracy comparison, so "BM25 is more accurate" is not supported: measure on your own tools and tasks. A search with no match returns an empty `tool_references` array, not an error, so the failure is silent and the fix is vocabulary in the descriptions. (Lesson 3.19.)

**13.** Only files at the top level of `$OUTPUT_DIR` are captured and returned as `file_id` entries. A file written to `/tmp` stays in the container, so the list is empty. Claude does not receive that `content` list, so ask it to copy and list: `python /tmp/make_report.py && cp /tmp/report.pdf "$OUTPUT_DIR/" && ls "$OUTPUT_DIR"` (here, copy the chart). Then download with `client.files.retrieve_metadata(file_id)`, `client.files.download(file_id)` and `.write_to_file(file_metadata.filename)`. You can also reuse the container and ask Claude to copy the file later. (Lesson 3.13.)

**14.** After about 4 minutes with no result, the pending call raises `TimeoutError` inside Claude's code. Claude sees it in `stderr`, for example `TimeoutError: Calling tool ['query_database'] timed out (no response after 270s).`, with `return_code` 0, and typically retries. The clock starts when Claude's code makes the call, before the paused response reaches you, so you have less than 4 minutes already. The response's `expires_at` falls after the timeout and is not your deadline. In your own code, set a much shorter deadline inside the tool (and in the loop), return an error string as the `tool_result` content, and split the work into smaller chunks. The second limit: each REPL cell has a 90-second wall-clock limit; a cell over it returns a normal result with a non-zero `return_code` and a `detection_timeout` status message. (Lesson 3.12.)

**15.** Commands: `view` (`path`, optional `view_range`), `str_replace` (`path`, `old_str` that must match exactly including whitespace, `new_str`), `create` (`path`, `file_text`), `insert` (`path`, `insert_line` = the line after which to insert, 0 = start of file, `insert_text`). `resolve()` turns the path into its real canonical location, following `..` and symlinks, and `relative_to(root)` then proves that location is inside the root. A string check misses a symlink inside the root that points out. Three more safeguards from the page: create a backup before each edit; make sure a replacement matches exactly one location; verify the change afterwards (its sample runs `ast.parse` on `.py` files); also handle errors gracefully and implement permission checks. Return errors with `"is_error": true`. (Lesson 3.14.)

**16.** A URL must have appeared in a user message, a client-side tool result, or an earlier web search or web fetch result. It cannot come from Claude's own output, or from the system prompt only (repeat it in a user message). Results of code execution, the MCP connector and tool search are also not allowed sources. Web fetch errors arrive with HTTP 200 inside a `web_fetch_tool_result_error` block, so no exception is raised and you must look inside the block. The page's four mitigations: disable the tool, set `max_uses`, set `allowed_domains`, and set `url_sources`. It says residual risk remains, so never run fetch in a session that holds secrets. (Lesson 3.17.)

**17.** Tool results from programmatic calls do not enter Claude's context or count toward input and output usage; only the final code output and Claude's reply do. The page's figures: about 38 percent fewer billed input tokens on a 75-tool benchmark with no accuracy change; typical savings of 20 to 40 percent for requests with 10 to 49 tool definitions; on tau2-bench, with one or two sequential calls per turn, scores were unchanged and cost was about 8 percent more. Strong fit: fan-out over many items, large results to filter, agentic search. Weak fit: strictly sequential calls, or a few small calls on the first turn. Decide with data: run a fixed task set with and without `allowed_callers` and compare billed input tokens (and answer quality), as the page advises. Pricing is the same as code execution. (Lesson 3.12.)
