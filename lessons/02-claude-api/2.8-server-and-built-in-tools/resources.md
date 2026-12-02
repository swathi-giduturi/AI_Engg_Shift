# Resource brief: 2.8 Server-side and built-in tools

Outcome: add web search and code execution to the 2.2 loop, explain which side runs each tool and what it costs, and use tool search with a large tool set. Prerequisites: 2.2, 2.6. JD: R2, R7. Brief built 2026-11-26.

Reading note: pages were read with WebFetch (processed text). The code-execution, programmatic-tool-calling, text-editor and computer-use pages were longer than one read; for code execution I read the saved full text in chunks (tool versions, how it works, containers, reuse, errors, pricing, retention all read). For programmatic tool calling I read lines to the "Example workflow" Step 2 (not the rest). The text-editor page: only the intro and the tool-definition section were read. The computer-use page: the first 100,000 of 115,951 characters.

Deepening note (2026-11-27): sections marked "(added 2026-11, deepening)" were added from full reads of the programmatic tool calling, code execution, text editor, memory, bash, web fetch, web search, tool search, MCP connector (to the pinning section), advisor and computer use pages. The earlier partial-read limits in this note are closed except where section 8 says otherwise.

Content note from TOPICS.md: 2.8 server-side tools are billed, so the lab must warn about cost at the top and set a spending limit where possible.

## 1. Key facts

1. Tools differ mainly by where the code runs. Client tools (user-defined tools, and Anthropic-schema tools such as `bash` and `text_editor`) run in your application: Claude returns `stop_reason: "tool_use"` and your code sends a `tool_result`. Server tools (`web_search`, `web_fetch`, `code_execution`, `tool_search`) run on Anthropic's infrastructure and you see the results directly. https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
2. Directory of Anthropic tools, with `type` string and who executes (all "Beta header: None" except as noted): web search `web_search_20260318` / `web_search_20260209` / `web_search_20250305` (Server); web fetch `web_fetch_20260318` / `web_fetch_20260309` / `web_fetch_20260209` / `web_fetch_20250910` (Server); code execution `code_execution_20260521` / `code_execution_20260120` / `code_execution_20250825` (Server); tool search `tool_search_tool_regex_20251119` / `tool_search_tool_bm25_20251119` (Server); memory `memory_20250818` (Client); bash `bash_20250124` (Client); text editor `text_editor_20250728` / `text_editor_20250124` (Client); computer use `computer_toolset_20260801` (Client; earlier `computer_20251124`, `computer_20250124` need beta headers). Also listed: advisor tool `advisor_20260301` (Server, header `advisor-tool-2026-03-01`) and MCP connector `mcp_toolset` (Server, header `mcp-client-2025-11-20`; corrected 2026-11-27: the MCP connector page now lists two beta headers, `mcp-client-2026-09-15` and `mcp-client-2025-11-20`, see key facts 74-76). https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference
3. A server tool appears in the response as a `server_tool_use` block whose `id` starts with `srvtoolu_`. The result block (for web search, `web_search_tool_result`) follows in the same assistant turn, paired by `tool_use_id`. You do not send a `tool_result` for it. https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools
4. The API runs server tools in a server-side loop. On a long turn it may pause and return `stop_reason: "pause_turn"`. To continue: pass the paused response back as-is as an `assistant` message, include the same `tools`, send back the `container` id if there is one, repeat as needed (cap the number of continuations), and keep every paused response in `messages` in order. https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools
5. Mixed turns: if Claude calls a server tool and one of your client tools in the same parallel group, the API does NOT run the server tool yet. `stop_reason` is `"tool_use"` (not `pause_turn`), and `content` has a `server_tool_use` block with no result block. Detect this by a `server_tool_use` id with no matching result block. Reply with a user message holding ONLY `tool_result` blocks for the client `tool_use` blocks, and the same `tools` array; the API then runs the deferred server tool. https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools
6. Errors in the mixed-turn reply: text added after the results gives a 400 `invalid_request_error` such as "`web_fetch` tool use with id `srvtoolu_...` was found without a corresponding `web_fetch_tool_result` block". In a mixed-turn (or paused-turn) resume, a request that no longer defines the waiting server tool fails with a 400 whose message ends "but no `web_fetch` tool was provided" (page wording: "a resume request that no longer defines the waiting server tool fails with a 400"). A paused turn can end with a `server_tool_use` block whose tool has not run yet, and the API returns a validation error if that tool is missing from the continuation. The page does not say what happens if the tool is dropped after a finished search. In the page's mixed-turn example, the client tool id is `toolu_01PjgRJLbXrXEMZwDNYLnBqk` (the page shows `toolu_` only in this example id, not as a stated rule). https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools
7. Pricing rule: tool-use requests are billed on input tokens (including the `tools` parameter), output tokens, and, for server tools, extra usage-based charges. Client tools are priced like any other request. The API also adds a tool-use system prompt: 286 tokens for Claude Sonnet 5.5 with `auto`/`none` (the table gave no `any`/`tool` figure for it). https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
8. Web search costs "$10 USD per 1,000 searches" on the Claude API, plus standard token costs. Search results count as input tokens. A search that fails with an error is not billed. The response reports `usage.server_tool_use.web_search_requests`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
9. Web search tool definition parameters: `type`, `name` ("web_search"), `max_uses`, `allowed_domains`, `blocked_domains` (use one of the two, not both, else 400), `user_location` (`type` must be `approximate`, plus `city`, `region`, `country` as a two-letter ISO code, `timezone` as an IANA ID). `max_uses` caps searches per turn; failed searches count; going over gives a `web_search_tool_result` error with code `max_uses_exceeded`. "A turn can span several requests. A request continues a turn when it resumes after `pause_turn` or when its last message contains only `tool_result` blocks. Searches from earlier requests in that turn count against the limit, unless Claude ran them from code execution through dynamic filtering." https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool#max-uses
10. Web search versions: `web_search_20250305` basic; `web_search_20260209` adds dynamic filtering (Claude writes and runs code to filter results before they reach context); `web_search_20260318` adds `response_inclusion`. On `_20260209` and later, `allowed_callers` defaults to `["code_execution_20260120"]`, and the API provisions code execution automatically (no extra code-execution charge beyond tokens). Set `allowed_callers: ["direct"]` to call it directly; models without programmatic tool calling require this. Server-tools page, 'Dynamic filtering with code execution': "If you do include one, use `code_execution_20260120` or later; the API rejects older code execution versions alongside these web tool versions" (so `code_execution_20250825` cannot be combined with `_20260209`+ web tools). https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool and https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools
11. Web search errors come back with HTTP 200 inside the body: `web_search_tool_result_error` with `error_code` one of `too_many_requests`, `invalid_tool_input`, `max_uses_exceeded`, `query_too_long`, `request_too_large`, `unavailable`. A search with no matches returns an empty `content` list, not an error. If an org admin disabled web search, the request itself fails with 400 `invalid_request_error`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
12. Web search results carry `encrypted_content`, and citations carry `encrypted_index`. Send assistant content back exactly as received in multi-turn use; if `encrypted_content` is missing or modified the request fails with a 400. Citations are always on for web search (`web_search_result_location` with `url`, `title`, `cited_text` up to 150 characters). https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
13. Web fetch: server tool, no extra charge beyond tokens ("no additional charges"); use `max_content_tokens` and `max_uses` to bound cost. Claude can only fetch URLs that already appeared in the conversation (user messages, client tool results, earlier search/fetch results), not URLs only in its own output. Citations are off by default (`"citations": {"enabled": true}` to turn on). Error codes include `url_not_in_prior_context`, `url_not_allowed`, `url_not_accessible`, `unsupported_content_type`, `content_too_large`, `max_uses_exceeded`. It does not support JavaScript-rendered pages. The page warns of data exfiltration risk when untrusted input is combined with sensitive data. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool
14. Code execution runs Bash and file operations in a sandboxed Linux container on Anthropic's side. Python 3.11, 5 GiB RAM, 5 GiB disk, 1 CPU, no internet access (cannot install packages), pre-installed libraries such as pandas, numpy, scipy, matplotlib. Each request gets a new container unless you pass the earlier response's `container` id. Containers expire 30 days after creation (checkpointed after about 5 minutes idle). https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
15. Code execution versions: `code_execution_20250825` (Bash and file operations); `code_execution_20260120` adds REPL state persistence and programmatic tool calling; `code_execution_20260521` is the same runtime but its description tells Claude about the 90-second wall-clock limit per Python cell. No beta header is required for any of the three. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
16. Code execution pricing: free when `web_search_20260209`/`web_fetch_20260209` (or later) is in the request. Otherwise billed by container execution time: minimum 5 minutes, 1,550 free hours per organization per month, then "$0.05 USD per hour, per container". If files are included, time is billed even if the tool is not called. Usage shows as `usage.server_tool_use.code_execution_requests`. Not ZDR-eligible; container data retained up to 30 days. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
17. Code execution result blocks: `bash_code_execution_tool_result` with `bash_code_execution_result` (`stdout`, `stderr`, `return_code`, `content` list of generated file ids). Error codes: `unavailable`, `execution_time_exceeded`, `invalid_tool_input`, `too_many_requests`, and for bash `output_file_too_large`. An expired container returns an error; resend without the `container` parameter. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
18. If your app also gives Claude its own shell tool, there are two execution environments with no shared state. The docs give a system-prompt snippet to tell Claude which to use for what. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
19. Tool search: server tool that lets Claude discover tools on demand. Two variants: `tool_search_tool_regex_20251119` (Claude writes Python `re.search()` patterns, max 200 chars, case-insensitive) and `tool_search_tool_bm25_20251119` (natural-language query, max 500 chars). Add the search tool to `tools`, send EVERY tool definition on every request, and set `defer_loading: true` on tools that should not load up front. Page wording ('How tool search works', step 2): "At least one tool, normally the tool search tool itself, must stay non-deferred." https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
20. Tool search rules: at least one tool must stay non-deferred, else 400 "At least one tool must have defer_loading=false. All tools cannot be deferred."; never defer the search tool itself; keep your 3-5 most used tools non-deferred. Search returns up to 5 `tool_reference` blocks by default (`limit` 1 to 10,000); up to 10,000 deferred tools per request. A `tool_reference` to a tool missing from `tools` gives 400 "Tool reference 'unknown_tool' not found in available tools". https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
21. Tool search response blocks: `server_tool_use` (name `tool_search_tool_regex`), then `tool_search_tool_result` containing `tool_search_tool_search_result` with `tool_references`, then a normal client `tool_use` for the discovered tool. Never return a `tool_result` for the `srvtoolu_` id (the API rejects it). Pass assistant content back unchanged next turn. Errors in the body (200): `invalid_tool_input`, `unavailable`, `too_many_requests`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
22. Tool search cost and when to use: not metered as a separate server tool; loaded definitions count as input tokens. Docs say a five-server setup can use about 55k tokens of definitions and that tool search typically cuts this by over 85 percent; selection accuracy degrades beyond 30-50 tools. Use it with 10+ tools or definitions over 10k tokens; skip it under 10 tools. A deferred tool cannot also carry `cache_control` (400). https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
23. Programmatic tool calling: Claude writes Python in the code execution container that calls your tools as async functions, so intermediate results stay out of Claude's context. Needs `code_execution_20260120` or later, plus `allowed_callers: ["code_execution_20260120"]` on each tool. The response pauses with `stop_reason: "tool_use"`, a `container` id and a `tool_use` block whose `caller` is `{"type": "code_execution_20260120", "tool_id": "srvtoolu_..."}` (direct calls show `{"type": "direct"}`). You run your tool (still client side) and return `tool_result`; while waiting, the container id is required, and a pending call times out after about 4 minutes. https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
24. `allowed_callers` values: `"direct"` (default; model calls it in a `tool_use` block) and `"code_execution_20260120"` (called from code). Docs say it is not a security boundary: handle a direct `tool_use` for any tool you define. Claude Haiku 4.5 accepts the new code-execution versions but does not support programmatic tool calling. https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
25. Memory tool: CLIENT-side. Config is exactly `{"type": "memory_20250818", "name": "memory"}`. Claude sends commands `view`, `create`, `str_replace`, `insert`, `delete`, `rename` on paths under `/memories`; your handler runs them and returns `tool_result`. You must validate every path (path traversal such as `/memories/../../secrets.env`). The API adds a system prompt telling Claude to view its memory directory first. SDK helpers: `BetaLocalFilesystemMemoryTool` (Python, TypeScript). Detailed memory design is topic 8.2. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
26. Text editor tool: CLIENT-side; tool name `str_replace_based_edit_tool`, type `text_editor_20250728` for Claude 4 and later (`text_editor_20250124` for earlier models). Optional `max_characters` (only on `_20250728` and later). Commands named on the page: `view`, `str_replace`, `create`, `insert`. Your app does the file edits. https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool and https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference
27. Computer use (awareness only): client toolset `computer_toolset_20260801` gives screenshot, mouse and keyboard control; your app runs every action in an environment you control. Page warnings: use a dedicated VM or container with minimal privileges, avoid sensitive data, allowlist domains, ask a human to confirm consequential actions; Claude can follow instructions found in webpages/images (prompt injection). Each screenshot costs roughly 1,000-1,800 input tokens. https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool
28. Domain filtering rules shared by web tools: no scheme in domains; subdomains included; `allowed_domains` or `blocked_domains`, not both; no `*` in the domain itself; ASCII only (homograph risk); web fetch matches on domain only. https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools
29. ZDR: `web_search_20250305` and `web_fetch_20250910` are ZDR-eligible; the `_20260209` and later versions are not by default because dynamic filtering uses code execution; set `"allowed_callers": ["direct"]` to use them with ZDR. https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools
30. Whether a model accepts web search or code execution can be read from the Models API: `capabilities.server_tools.web_search.supported`, `capabilities.server_tools.code_execution.supported`; top-level `capabilities.code_execution` means programmatic tool calling. https://platform.claude.com/docs/en/models/overview

## 1b. Key facts: deepening (added 2026-11, deepening)

All facts below were read on the page whose URL follows each fact, on 2026-11-27.

### 1b-i. Programmatic tool calling, end to end (added 2026-11, deepening)

31. Five-step mechanism: (1) Claude writes Python that calls your tool as a function; (2) it runs in the code execution sandbox; (3) when a tool function is called, code execution pauses and the API returns a `tool_use` block; (4) you provide the result and execution continues (intermediate results are not loaded into Claude's context); (5) when the code finishes, Claude gets the final output and continues. https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
32. Tools with a code-execution caller are exposed to Claude's code as async Python functions. Each takes a single dict of arguments and returns a string (the text of your `tool_result`). Claude awaits them with top-level `await`, may run them in parallel with `asyncio.gather`, and parses results itself, for example `rows = json.loads(await query_database({"sql": "<sql>"}))`. So the tool description should document the output format (JSON structure, field types). https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
33. Paused response (Step 2): `stop_reason: "tool_use"`; `content` holds a `server_tool_use` block (`name: "code_execution"`, `input.code` = the Python), then a `tool_use` block for your tool with `caller: {"type": "code_execution_20260120", "tool_id": "srvtoolu_..."}`; top level has `container: {"id": "container_xyz789", "expires_at": ...}`. `tool_id` is the id of the code-execution `server_tool_use` block that made the call. https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
34. Step 3 (your reply) has three rules: the user message may contain ONLY `tool_result` blocks (any text, even after the results, is invalid while programmatic calls are pending; for ordinary client tool calls text after results is allowed); pass the `container` id from the paused response (the API rejects a continuation with pending programmatic calls and no container id); send the same `tools` array (the code execution tool must still be present). A `tool_result` that answers a programmatic call must have `content` that is a string or `text` blocks; image/document blocks are rejected. https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
35. Step 4: each continuation either pauses again (`stop_reason: "tool_use"` plus a `tool_use` whose `caller` names a code execution version; send one `tool_result` for EVERY pending programmatic call in one user message) or finishes. Step 5 (finished): a `code_execution_tool_result` block whose `content` is `{"type": "code_execution_result", "stdout", "stderr", "return_code", "content": []}`, then Claude's text, `stop_reason: "end_turn"`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
36. Timeout: if your result does not arrive within about 4 minutes the pending call raises `TimeoutError` inside Claude's code. The clock starts when Claude's code makes the call, before the paused response reaches you; the paused response's `expires_at` falls after the timeout and is not your deadline. Claude sees it in `stderr`, e.g. `TimeoutError: Calling tool ['query_database'] timed out (no response after 270s).` (`return_code` 0) and typically retries. Mitigate with your own tool timeouts and smaller chunks. Separate limit: each REPL cell has a 90-second wall-clock limit; a cell over it returns a normal result with non-zero `return_code` and a `detection_timeout` status message (not the `execution_time_exceeded` error). https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling and https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
37. Your own tool errors: return the error text as the `tool_result` content (the page's example is `"Error: Query timeout - table lock exceeded 30 seconds"`); Claude's code receives it and can handle it. The error `invalid_tool_input` appears as `error_code` on a `code_execution_tool_result` error block. https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
38. Constraints: `strict: true` tools are not supported with programmatic calling; you cannot force it with `tool_choice`; `disable_parallel_tool_use: true` is not supported; a `tool_choice` that names a tool whose `allowed_callers` lacks `"direct"` gives 400 `invalid_request_error`; a tool whose `input_schema` has a recursive `$ref` fails with 400 `invalid_request_error` containing `Circular $ref detected` if a code-execution caller is listed (keep it direct-only or remove the cycle). Tools from an MCP connector, and the computer use and browser use toolsets, cannot be called programmatically. Each programmatic call counts toward rate limits individually. https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
39. `allowed_callers` values: `["direct"]` (default), `["code_execution_20260120"]`, or both; docs advise picking one per tool. `"code_execution_20260120"` and `"code_execution_20260521"` are interchangeable in `allowed_callers`; response blocks always tag the caller as `code_execution_20260120`. It is guidance plus validation against `tool_choice`, not a security boundary. https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
40. Tokens and when to use: tool results from programmatic calls are not added to Claude's context and do not count toward input/output usage; only the final code output and Claude's response do. Anthropic's figures on the page: about 38 percent fewer billed input tokens on a 75-tool benchmark with no accuracy change; on tau2-bench (one or two sequential calls per turn) scores unchanged and cost about 8 percent MORE; 20 to 40 percent typical savings for requests with 10 to 49 tool definitions. Strong fit: fan-out over many items, large results to filter, agentic search. Weak fit: strictly sequential calls, few small calls on the first turn. Page advice: measure billed input tokens with and without `allowed_callers`. Pricing is the same as code execution. https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
41. Security note on the page: tool results are strings that may contain code or commands that the execution environment might process, so validate external tool results (code injection risk). The page also compares self-built alternatives (client-side direct execution runs untrusted code outside a sandbox; self-managed sandbox is complex). https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling

### 1b-ii. Code execution: container reuse, result blocks, getting files out (added 2026-11, deepening)

42. Container reuse parameter: top-level request field `container`, set to the string id from the earlier response's `container.id` (Python: `container=response1.container.id`). Files created in `/tmp/number.txt` persist into the second request. With `code_execution_20260120`+ and programmatic tool calling the Python interpreter state persists too. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
43. Container lifetime: expires 30 days after creation; checkpointed after about 5 minutes idle and restored if you send its id within the 30 days; `container.expires_at` is a shorter rolling value that does not show the 30-day limit; an expired container cannot be reused (error), so resend without `container`. After `pause_turn`, send the container id back or the request gets a new container and earlier files are lost. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
44. Two sub-tools appear in `server_tool_use.name`: `bash_code_execution` (input `command`) and `text_editor_code_execution` (input `command` `view`/`create`/`str_replace`, `path`, `file_text`, `old_str`, `new_str`). https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
45. Result block types: `bash_code_execution_tool_result` containing `bash_code_execution_result` (`stdout`, `stderr`, `return_code`, `content` = list of entries each with `file_id`); `text_editor_code_execution_tool_result` containing `text_editor_code_execution_view_result` (`file_type`, `content`, `num_lines`, `start_line`, `total_lines`), `text_editor_code_execution_create_result` (`is_file_update`) or `text_editor_code_execution_str_replace_result` (`old_start`, `old_lines`, `new_start`, `new_lines`, `lines` in diff format). Error variant: `bash_code_execution_tool_result_error` with `error_code`; text editor adds `file_not_found`. Legacy `code_execution_20250522` (Python only, beta header `code-execution-2025-05-22`) returned `code_execution_result`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
46. Getting generated files out: each `bash_code_execution` call gets a new empty directory `$OUTPUT_DIR`; at the end only files at the TOP LEVEL of that directory are captured and returned as `file_id` entries in the result's `content` list. Files written elsewhere stay in the container. Claude does not receive the `content` list, so prompt it to copy and list: `python /tmp/make_report.py && cp /tmp/report.pdf "$OUTPUT_DIR/" && ls "$OUTPUT_DIR"`. Then download with the Files API: `client.files.retrieve_metadata(file_id)`, `client.files.download(file_id)`, `.write_to_file(file_metadata.filename)`. A file written elsewhere can be captured later by reusing the container and asking Claude to copy it into `$OUTPUT_DIR`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
47. Uploading input files: upload with `client.files.upload(file=Path("data.csv"))`, then reference it in a user message with `{"type": "container_upload", "file_id": file_object.id}` and include the code execution tool. Supported inputs: CSV, Excel, JSON, XML, images (JPEG, PNG, GIF, WebP), text files. If files are included, container time is billed even if the tool is not called. Files that code execution creates in the Files API persist until you delete them; container data is retained up to 30 days. The page shows no beta header for the Files calls. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
48. Content Credentials: on the Claude API, supported image, video and audio files Claude produces in the sandbox carry C2PA Content Credentials when downloaded via the Files API; the manifest adds a few kilobytes, so size and checksum differ from the file inside the container. Text, PDF and office documents are not signed. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
49. Streaming and batch for code execution: sub-tool input streams as `input_json_delta`; each result block arrives whole in one `content_block_start`. Code execution in the Messages Batches API is priced the same as regular requests. When Claude calls a client tool alongside code execution, the API returns the code execution call without its result until you send your `tool_result` blocks. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool

### 1b-iii. Text editor tool: commands and safe implementation (added 2026-11, deepening)

50. Client-side, schema-less tool: no `input_schema` (built into the model). Definition: `{"type": "text_editor_20250728", "name": "str_replace_based_edit_tool"}` plus optional `max_characters` (only `text_editor_20250728` and later); your code truncates `view` output to that length. https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool
51. Commands and parameters: `view` (`path`; optional `view_range` = two 1-indexed integers, -1 as end means to end of file; also lists a directory); `str_replace` (`path`, `old_str` must match exactly including whitespace, `new_str`); `create` (`path`, `file_text`); `insert` (`path`, `insert_line` = line after which to insert, 0 = start of file, `insert_text`). https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool
52. Version history: `text_editor_20250124` (Claude Sonnet 3.7 era), `text_editor_20250429` (Claude 4; removed `undo_edit`; renamed tool to `str_replace_based_edit_tool`), `text_editor_20250728` (adds `max_characters`). `undo_edit` exists only in the retired `text_editor_20241022`. Use `text_editor_20250728` for Claude 4 and later. https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool
53. Handler loop: for each `tool_use` block, switch on `input["command"]`, do the file operation, reply with a `tool_result` in the next user message. Page error examples, each returned with `"is_error": true`: `Error: File not found`; `Error: Found 3 matches for replacement text. Please provide more context to make a unique match.`; `Error: No match found for replacement. Please check your text and try again.`; `Error: Permission denied. Cannot write to file.` A success example is `Successfully replaced text at exactly one location.` https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool
54. Page safety list: validate file paths to prevent directory traversal; create backups before edits (its sample writes `<path>.backup`); handle errors gracefully; implement permission checks; make sure a replacement matches exactly one location (its `safe_replace` counts matches and returns `Error: No match found` / `Error: Found N matches`); verify changes afterward (its sample runs `ast.parse` for `.py` files). https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool
55. Cost: standard token pricing plus extra input tokens for the tool: 974 tokens for `text_editor_20250728` on Claude 4.7 and later and Claude Mythos Preview; 745 on Claude 4.6 and earlier. ZDR eligible (client-side). Do not confuse it with the server-side `text_editor_code_execution` sub-tool inside code execution (different environment, no shared state with your files). https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool

### 1b-iv. Memory tool beyond path traversal (added 2026-11, deepening)

56. Six commands, exact parameters and recommended return strings (the docs say you may return different strings): `view` (`path`, optional `view_range`); `create` (`path`, `file_text`) returns `File created successfully at: {path}`, error `Error: File {path} already exists`; `str_replace` (`path`, `old_str`, optional `new_str`; omitting `new_str` deletes `old_str`) returns `The memory file has been edited.` plus a numbered snippet, errors `No replacement was performed, old_str ` + backticked text + ` did not appear verbatim in {path}.` and `No replacement was performed. Multiple occurrences of old_str ... in lines: {line_numbers}. Please ensure it is unique`; `insert` (`path`, `insert_line`, `insert_text`; 0 inserts at start) returns `The file {path} has been edited.`, error ``Error: Invalid `insert_line` parameter: {insert_line}. It should be within the range of lines of the file: [0, {n_lines}]``; `delete` (`path`; recursive for directories) returns `Successfully deleted {path}`; `rename` (`old_path`, `new_path`) returns `Successfully renamed {old_path} to {new_path}`, error `Error: The destination {new_path} already exists`. Missing path: `The path {path} does not exist. Please provide a valid path.` (view) or `Error: The path {path} does not exist`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
57. `view` formats: directory listing header `Here're the files and directories up to 2 levels deep in {path}, excluding hidden items and node_modules:` then `{size}\t{path}` lines (human-readable sizes, tab separator, hidden files excluded); file view header `Here's the content of {path} with line numbers:` then line numbers 6 characters wide right-aligned, tab, content, 1-indexed; more than 999,999 lines returns `File {path} exceeds maximum line limit of 999,999 lines.` Claude's tool description also says `view` shows `.jpg`/`.jpeg`/`.png` images and truncates text views over 16,000 characters, so expect ranged follow-up views. The first `view` of `/memories` on an empty store is not an error. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
58. The tool description tells Claude it cannot delete or rename the `/memories` directory itself, so your handler should reject those. `create` on an existing path: returning the error is the reference behaviour, overwriting is a valid choice. Return errors with `is_error: true` and the message in `content`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
59. Security list beyond traversal: Claude usually refuses to write sensitive information but add validation that strips it before writing; track file sizes and cap growth, cap characters returned by `view`; delete files not accessed for a long time (expiration). Traversal safeguards named: require paths to start with `/memories`; resolve to canonical form and verify containment (Python `pathlib.Path.resolve()` and `relative_to()`); reject `../` and `..\\`; watch for URL-encoded `%2e%2e%2f`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
60. Storage is yours: `/memories` is a prefix your handler maps onto a per-user directory or database keys. A later conversation continues from the same memory when it sends the same `tools` entry and your handler serves the same store. SDK helpers: subclass `BetaAbstractMemoryTool` (Python, C#), `betaMemoryTool` (TypeScript), `BetaMemoryToolHandler` (Java); Python/TypeScript ship `BetaLocalFilesystemMemoryTool`; Go and Ruby have no helper. Helpers live in the SDK's beta namespace though no beta header is needed. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
61. Pairing: with context editing (clears specific tool results client-side) and compaction (server-side summary near the window limit), memory preserves what must survive. Multisession pattern: an initializer session writes a progress log, a feature checklist and a startup-script reference; later sessions read them first; update the log before ending; one feature at a time, mark complete only after end-to-end verification. Full design is topic 8.2. https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool

### 1b-v. Bash client tool (added 2026-11, deepening)

62. Client tool: `{"type": "bash_20250124", "name": "bash"}`, no `input_schema`, no beta header (older `bash_20241022` needs `anthropic-beta: computer-use-2024-10-22` and only works on the retired Sonnet 3.5). Claude's input fields: `command` (required unless using `restart`) and `restart` (`true` to restart the session). Your app owns one long-lived bash process, the timeout and safety checks; the API is stateless, so the shell session never travels between requests. https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool
63. Implementation points from the page: run commands in one persistent process and print a unique sentinel line after each command to mark the end of output (its Python class `BashSession` uses `subprocess.Popen(["/bin/bash"], stdin=PIPE, stdout=PIPE, stderr=STDOUT, start_new_session=True)`); stdout and stderr go back together in one `tool_result`; handle `restart: true` by killing the shell and starting a clean one; a command that never finishes blocks the session forever, so give every command a deadline (sample: 30 seconds, kill the process group with `os.killpg`, restart, return `Error: command did not finish within 30 seconds` with `is_error: true`). Several `tool_use` blocks in one response: run in order, return all results in one user message. https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool
64. Safety on the page: run in a container or VM as the least-privileged user; allowlist rather than blocklist; its `validate_command` is "a tripwire for obvious mistakes, not an enforcement boundary" (it misses `cat data.txt|grep x` because the operator is glued to a word); set resource limits (for example `ulimit`); log every command and output; redact secrets from output. Limits: no interactive commands (`vim`, `less`, password prompts), no GUI, no streaming, and the API does not truncate tool results (an oversized request is rejected) so truncate large outputs yourself. https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool
65. Cost: extra input tokens for the bash tool definition: 325 on Claude 4.7 and later and Claude Mythos Preview, 244 on Claude 4.6 and earlier, plus command output tokens. ZDR and HIPAA eligible. If code execution is also enabled, Claude has two separate execution environments with no shared state (see key fact 18). https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool

### 1b-vi. Web fetch in practice (added 2026-11, deepening)

66. Versions: `web_fetch_20250910` basic; `web_fetch_20260209` adds dynamic filtering (Claude writes and runs code to filter fetched content; available on Claude 4.6 and later; the API enables code execution automatically); `web_fetch_20260309` adds `use_cache`; `web_fetch_20260318` adds `response_inclusion`. Dynamic filtering for web fetch is not ZDR or HIPAA eligible. Microsoft Foundry deployments hosted on Azure support only `web_fetch_20250910`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool
67. Parameters: `max_uses` (no default; failed fetches count; direct calls over the limit give a `web_fetch_tool_result` error `max_uses_exceeded`, code-execution calls end the run with an error), `allowed_domains`, `blocked_domains` (not both), `citations` (`{"enabled": true}`, default off), `max_content_tokens` (approximate; text content only, not binary such as PDFs; excess is truncated), `url_sources`, `use_cache` (default `true`; `false` bypasses the cache and raises latency), `response_inclusion` (`"full"` default or `"excluded"`). https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool
68. Response shape: `server_tool_use` (`name: "web_fetch"`, `input.url`) then `web_fetch_tool_result` whose `content` is `{"type": "web_fetch_result", "url", "content": {"type": "document", "source": {"type": "text", "media_type": "text/plain", "data": ...}, "title", "citations": {"enabled": true}}, "retrieved_at"}`. PDFs come back as `source: {"type": "base64", "media_type": "application/pdf", "data": ...}`. With citations on, text blocks carry `citations` of type `char_location` (`document_index`, `document_title`, `start_char_index`, `end_char_index`, `cited_text`). Usage: `usage.server_tool_use.web_fetch_requests`. The cache means content may not be the latest version. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool
69. Error codes (HTTP 200, body `web_fetch_tool_result_error` with `error_code`): `invalid_tool_input` (malformed URL or non-HTTP(S) scheme), `url_too_long` (over 250 characters), `url_not_allowed` (domain rules, org settings, private addresses, `robots.txt`, or a URL that looks like it holds a credential you did not provide), `url_not_in_prior_context`, `url_not_accessible` (HTTP error), `too_many_requests`, `unsupported_content_type` (only text, HTML, PDF), `content_too_large` (PDF would exceed PDF page or size limits; images and PDFs already in the conversation count), `max_uses_exceeded`, `unavailable`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool
70. URL validation and exfiltration controls: Claude can fetch only URLs that appeared in user messages, client-side tool results, or earlier web search or web fetch results; not URLs only in its own output or only in the system prompt (repeat them in a user message); results of code execution, the MCP connector and tool search are not allowed sources. `url_sources` has keys `user_input`, `client_tool_results`, `server_tool_results`, each defaulting to `{"type": "all"}`; types `"all"`, `"none"`, or `"only"`/`"except"` filters listing `tool_reference` objects (`{"type": "tool_reference", "name": "run_code"}`) that must match tools in the request. The page lists mitigations: disable the tool, `max_uses`, `allowed_domains`, `url_sources`. It says residual risk remains. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool
71. Cost: no extra charge beyond tokens. Page's token examples: average webpage (10 kB) about 2,500 tokens; large documentation page (100 kB) about 25,000; research paper PDF (500 kB) about 125,000. Combined search and fetch: with both tools Claude searches to find a named page, then fetches it. The fetch tool does not render JavaScript pages; the page points to the browser use tool for those. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool

### 1b-vii. Web search: `web_search_20260318`, `response_inclusion`, dynamic filtering (added 2026-11, deepening)

72. `response_inclusion` (needs `web_search_20260318` or later): `"full"` (default) or `"excluded"`. It applies only when a completed code execution call in the same response consumed the search result. `"excluded"` drops those nested `server_tool_use` and result block pairs from the response. Token usage is unaffected because Claude reads the code's output. Results from direct calls, or from code execution calls that paused before completing, are always returned in full so you can send them back. The same parameter and rule exist on web fetch. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
73. Dynamic filtering in a response: the response also contains code execution result blocks, and each nested `server_tool_use` and `web_search_tool_result` pair carries a `caller` field identifying the code execution call that made it. The page gives this in prose and shows a direct-search sample only; no full dynamic-filtering response JSON is on the page (the `caller` object shape is shown on the programmatic tool calling page, key fact 33). https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
74. Dynamic filtering needs `web_search_20260209`+ on Claude 4.6 and later; `allowed_callers` defaults to `["code_execution_20260120"]` there; a model without programmatic tool calling gets a 400 telling you to set `"allowed_callers": ["direct"]`. If code execution makes more searches than `max_uses`, the code execution run ends with an error (instead of a `max_uses_exceeded` result block). Dynamic filtering is not ZDR or HIPAA eligible. Only `web_search_20250305` is available on Claude Models on Google Cloud (Google managed) and Foundry hosted on Azure. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
75. Search in the Batches API is allowed and priced the same, but the Batches API throttles web search per organization; your limit is on the Console rate limits page (https://platform.claude.com/usage/limits). Citation fields `cited_text`, `title`, `url` do not count toward tokens. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool

### 1b-viii. Tool search: regex vs BM25, custom search, accuracy (added 2026-11, deepening)

76. Regex variant `tool_search_tool_regex_20251119` (name `tool_search_tool_regex`): Claude writes Python `re.search()` patterns, case-insensitive, max 200 characters; page examples: `"weather"`, `"get_.*_data"`, `"database.*query|query.*database"`. BM25 variant `tool_search_tool_bm25_20251119` (name `tool_search_tool_bm25`): natural-language query, max 500 characters. Both search tool names, descriptions, argument names and argument descriptions. The search `input` field is `pattern` (regex) or `query` (BM25) plus optional `limit` (1 to 10,000, default 5). The page does not give a measured accuracy comparison between the two. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
77. Mechanics: you still send every full definition in `tools` on every request (the API needs them to search and expand); deferred tools are excluded from the system-prompt prefix; on a hit the API appends a `tool_reference` block inline and expands it into the full definition for Claude; later turns reuse discovered tools without re-searching; the strict-mode grammar builds from the full tool list so `defer_loading` does not force a recompile. A search with no match returns an empty `tool_references` array, not an error. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
78. Custom (client-side) tool search: define your own tool (for example embeddings-based); when Claude calls it, return a normal `tool_result` whose `content` is `[{"type": "tool_reference", "tool_name": "discovered_tool_name"}]`. Every referenced tool must be defined in top-level `tools`, normally with `defer_loading: true`. Use the standard `tool_result` form here, not the server-side `tool_search_tool_result` format. The page links a cookbook recipe for embeddings (not opened). https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
79. Error body (HTTP 200): `tool_search_tool_result_error` with `error_code` and `error_message`, e.g. `invalid_tool_input` with message `Invalid regular expression pattern: missing ) at position 1`; codes `invalid_tool_input`, `unavailable` (also used for timeouts), `too_many_requests`; `execution_time_exceeded` is listed as not returned by tool search. Debug a miss: check names, descriptions and argument text; test with `re.search(r"pattern", "tool_name", re.IGNORECASE)`; Claude uses broad patterns such as `".*weather.*"`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
80. Selection accuracy and cost, as the page states them (no benchmark table on the page): a five-server setup (GitHub, Slack, Sentry, Grafana, Splunk) can use about 55k definition tokens and tool search typically cuts this by over 85 percent, loading 3 to 5 tools; selection accuracy degrades once you exceed 30 to 50 tools. Use at 10+ tools, definitions over 10k tokens, or 200+ MCP tools; skip under 10 tools, when every tool is used each request, or when definitions total under 100 tokens. Tips: keep 3 to 5 frequent tools non-deferred; namespace names by service (`github_`, `slack_`); put task keywords in descriptions; add a system prompt line naming tool categories; monitor which tools get discovered. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
81. MCP and caching: for MCP connector tools set `defer_loading` once in the `mcp_toolset` `default_config` or per tool in `configs`, not on individual definitions. A deferred tool cannot carry `cache_control` (400); put the breakpoint on a non-deferred tool. The computer and browser toolsets take `defer_loading` per member inside `configs` and must resolve to the same value for every enabled member. Tool search is not available on Managed Agents; on Bedrock it works through InvokeModel, not Converse. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool

### 1b-ix. MCP connector and advisor tool (added 2026-11, deepening)

82. MCP connector (status beta; ZDR not eligible): lets the Messages API call remote MCP servers without your own MCP client. Beta headers on the page: `mcp-client-2026-09-15` and `mcp-client-2025-11-20` (older `mcp-client-2025-04-04` is deprecated). Python: `client.beta.messages.create(..., mcp_servers=[...], tools=[{"type": "mcp_toolset", "mcp_server_name": "example-mcp"}], betas=["mcp-client-2025-11-20"])`. https://platform.claude.com/docs/en/agents-and-tools/mcp-connector
83. `mcp_servers` entry fields: `type` (only `url`), `url` (must start with `https://`), `name` (unique; referenced by exactly one toolset), optional `authorization_token` (OAuth token). Limits: only MCP tool calls are supported (not resources or prompts); the server must be publicly reachable over HTTP (Streamable HTTP or SSE); local stdio servers cannot be connected. https://platform.claude.com/docs/en/agents-and-tools/mcp-connector
84. `mcp_toolset` fields: `type`, `mcp_server_name`, `default_config`, `configs` (per-tool), `cache_control`; each tool config has `enabled` (default `true`) and `defer_loading` (default `false`). Precedence: `configs` over `default_config` over system defaults. Allowlist = `default_config: {"enabled": false}` plus `configs` enabling named tools; denylist = leave enabled and disable named tools (page recommends denylisting write or destructive tools for read-only assistants). With header `mcp-client-2026-09-15` a toolset also accepts `tools` (a pinned copy of the server's tool list, each with `name`, `description`, `input_schema`); an unpinned first response begins with an `mcp_tool_listing` block, a pinned one does not and the API does not ask the server again. https://platform.claude.com/docs/en/agents-and-tools/mcp-connector
85. Advisor tool (beta, header `anthropic-beta: advisor-tool-2026-03-01`): a faster executor model consults a higher-intelligence advisor model mid-generation. Definition fields: `type` `advisor_20260301`, `name` `advisor`, `model` (required, the advisor model, billed at its rates), `max_uses`, `max_tokens` (min 1024), `caching` (`{"type": "ephemeral", "ttl": "5m" | "1h"}`). Advisor must be at least as capable as the executor (and Sonnet 4.6 or better); an invalid pair returns 400 `invalid_request_error`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool
86. Advisor response and billing: a `server_tool_use` block (`name: "advisor"`) then `advisor_tool_result` with `content` of type `advisor_result` (`text`), `advisor_redacted_result` (`encrypted_content`) or `advisor_tool_result_error`; round-trip these blocks verbatim. Top-level `usage` is executor tokens only; per-call detail is in `usage.iterations[]` (`type: "advisor_message"` at advisor rates, `type: "message"` at executor rates). Error codes: `max_uses_exceeded`, `too_many_requests`, `overloaded`, `prompt_too_long`, `execution_time_exceeded`, `model_not_found`, `unavailable`. On `pause_turn` resume, omitting the tool gives a 400. The advisor sub-inference does not stream (stream pauses, pings about every 30 seconds). https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool

### 1b-x. Computer use threat model (awareness only) (added 2026-11, deepening)

87. Page's four precautions (verbatim idea): use a dedicated VM or container with minimal privileges; keep sensitive data such as account logins away from the model; limit internet access to an allowlist of domains; ask a human to confirm decisions with real-world consequences or needing affirmative consent (accepting cookies, financial transactions, agreeing to terms). Also: inform end users of risks and get their consent before enabling it in your product. https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool
88. Prompt injection: "In some circumstances, Claude follows commands found in content even when they conflict with your instructions" (webpages, images). Anthropic trained the model to resist and added classifiers that scan what the tool returns (such as screenshots); when one fires they steer the model to check whether the instruction really came from you. You can opt out through support, but the precautions "remain important even with these classifiers in place". https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool
89. Mechanics: client toolset `{"type": "computer_toolset_20260801"}`, no beta header; optional `configs` (per-member `enabled`, `defer_loading`), `cache_control`, `allowed_callers` (`["direct"]` only); it rejects `name`, `display_width_px`, `display_height_px`, `display_number`, `enable_zoom`. 17 member actions: `screenshot`, `zoom`, `left_click`, `right_click`, `middle_click`, `double_click`, `triple_click`, `left_click_drag`, `mouse_move`, `left_mouse_down`, `left_mouse_up`, `cursor_position`, `scroll`, `type`, `key`, `hold_key`, `wait`. Your app runs an agent loop until Claude stops requesting tools or a maximum iteration limit (which guards against runaway cost). Older tool versions need beta headers `computer-use-2025-11-24` or `computer-use-2025-01-24`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool
90. Limits and cost: latency may be too slow for interactive use; coordinates and tool choice can be wrong; scrolling, dropdowns and spreadsheets are unreliable; "Claude sometimes acts as if its actions succeeded without explicitly checking their results" (prompt for a screenshot after each step); jailbreaks and prompt injection apply. Declaring the toolset adds about 4,500 input tokens (about 4,590 on Claude Sonnet 5), disabling `zoom` removes about 410; screenshots are billed as image input. Client-side: screenshots and files stay in your environment; ZDR eligible. https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool

## 2. Setup facts

- Install: `pip install anthropic` (PyPI shows Python 3.10 or later required). https://pypi.org/project/anthropic/
- Environment variable: `ANTHROPIC_API_KEY`; the docs' cURL samples use `-H "x-api-key: $ANTHROPIC_API_KEY"` and the Python samples use `anthropic.Anthropic()`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- Model IDs (Claude API): `claude-sonnet-5-5` ($2 / input MTok, $10 / output MTok), `claude-haiku-5-5` (from $0.10 / $0.50), `claude-opus-5-5` ($4 / $20). All three are in the supported lists for web search, code execution, tool search and programmatic tool calling. https://platform.claude.com/docs/en/models/overview and the tool pages above
- API version header in docs samples: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
- No beta headers needed for web search, web fetch, code execution, tool search, memory or text editor. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference
- Account and cost: needs an Anthropic API account with credit. Web search $10 per 1,000 searches; code execution free hours 1,550 per month per org, then $0.05 per hour per container (free when used with `_20260209`+ web tools); web fetch and tool search have no extra charge beyond tokens. Web search must not be disabled by an org admin at https://platform.claude.com/settings/capabilities. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
- Spending cap in-code: `max_uses` on web search and web fetch (web fetch has no default limit), plus `max_content_tokens` on web fetch. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool
- Not found in the pages read: a way to set a dollar spending limit; check the Console (see section 8).

### 2b. Setup facts: deepening (added 2026-11, deepening)

- Code execution lab with files: needs the Files API calls `client.files.upload`, `client.files.retrieve_metadata`, `client.files.download`; the code execution page shows no beta header for them. Code execution free hours: 1,550 per organization per month, then $0.05 per hour per container; free when `web_search_20260209`+ or `web_fetch_20260209`+ is in the request. https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
- Programmatic tool calling lab: model must support it (read `capabilities.code_execution.supported` from the Models API; Haiku 4.5 does not). The docs' supported list includes `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-opus-5-5`. Same cost as code execution; no extra package. https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
- Memory tool lab: `from anthropic.tools import BetaLocalFilesystemMemoryTool` ships in the Python SDK (docs example uses `base_path="./memory"`); the SDK's own example is `examples/memory/basic.py` at https://github.com/anthropics/anthropic-sdk-python/blob/main/examples/memory/basic.py (linked from the docs page; the GitHub file itself was not opened). https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
- MCP connector lab: needs a publicly reachable HTTPS MCP server (not stdio), the beta header via `betas=[...]` on `client.beta.messages.create`, and an OAuth token if the server needs one. Not ZDR eligible. https://platform.claude.com/docs/en/agents-and-tools/mcp-connector
- Advisor tool lab: `client.beta.messages.create(..., betas=["advisor-tool-2026-03-01"])`; advisor tokens are billed at the advisor model's rates. https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool
- Cost warning to put at the top of the lab: web search $10 per 1,000 searches; code execution beyond free hours; advisor billed at the stronger model; computer use adds about 4,500 input tokens per request plus screenshot tokens. No dollar spending-limit setting was found in any page read (see section 8).

## 3. Reference code

### A. Handle `pause_turn` (Python), from the Server tools page
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools

```python
client = anthropic.Anthropic()

# Initial request with web search
response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=4096,
    messages=[
        {
            "role": "user",
            "content": "Search for comprehensive information about quantum computing breakthroughs in 2025",
        }
    ],
    tools=[{"type": "web_search_20250305", "name": "web_search", "max_uses": 10}],
)

# Check if the response has a pause_turn stop reason
if response.stop_reason == "pause_turn":
    # Continue the conversation with the paused content
    messages = [
        {
            "role": "user",
            "content": "Search for comprehensive information about quantum computing breakthroughs in 2025",
        },
        {"role": "assistant", "content": response.content},
    ]

    # Send the continuation request
    continuation = client.messages.create(
        model="claude-opus-5-5",
        max_tokens=4096,
        messages=messages,
        tools=[{"type": "web_search_20250305", "name": "web_search", "max_uses": 10}],
    )

    print(continuation)
else:
    print(response)
```
Unchanged. (The sample omits `import anthropic`. It also continues only once; the page says a continued turn can pause again, so a loop with a cap is needed.)

### B. Tool search quick start (Python), from the Tool search page
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool

```python
client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=2048,
    messages=[{"role": "user", "content": "What is the weather in San Francisco?"}],
    tools=[
        {"type": "tool_search_tool_regex_20251119", "name": "tool_search_tool_regex"},
        {
            "name": "get_weather",
            "description": "Get the weather at a specific location",
            "input_schema": {
                "type": "object",
                "properties": {
                    "location": {"type": "string"},
                    "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]},
                },
                "required": ["location"],
            },
            "defer_loading": True,
        },
        {
            "name": "search_files",
            "description": "Search through files in the workspace",
            "input_schema": {
                "type": "object",
                "properties": {
                    "query": {"type": "string"},
                    "file_types": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["query"],
            },
            "defer_loading": True,
        },
    ],
)

print(response)
```
Unchanged. (Omits `import anthropic`. In the docs example the only non-deferred tool is the search tool itself, which satisfies the "at least one non-deferred" rule.)

### C. Programmatic tool calling quick start (Python), from the Programmatic tool calling page
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling

```python
client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=4096,
    messages=[
        {
            "role": "user",
            "content": "Query sales data for the West, East, and Central regions, then tell me which region had the highest revenue",
        }
    ],
    tools=[
        {"type": "code_execution_20260120", "name": "code_execution"},
        {
            "name": "query_database",
            "description": "Execute a SQL query against the sales database. Returns a list of rows as JSON objects.",
            "input_schema": {
                "type": "object",
                "properties": {
                    "sql": {"type": "string", "description": "SQL query to execute"}
                },
                "required": ["sql"],
            },
            "allowed_callers": ["code_execution_20260120"],
        },
    ],
)

print(response)
```
Unchanged. (The response stops with `stop_reason: "tool_use"`; the learner must return a `tool_result` and the `container` id, per the page's Step 3, now read 2026-11-27; see key facts 34-35 and sample D below for the full loop.)

Plain code-execution request (docs, `code_execution_20250825`, used in key fact 14-17): `tools=[{"type": "code_execution_20250825", "name": "code_execution"}]` with the prompt "Use the code execution tool to calculate the mean and standard deviation of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]". Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool

### 3b. Reference code: deepening (added 2026-11, deepening)

Fix for the earlier note that Example C "cannot run as given": Example C only shows the first request. The runnable loop below is Example C's tools plus the documented Step 3 and Step 4 rules.

#### D. Complete programmatic tool calling loop (Python) (added 2026-11, deepening)
Source: assembled from the Step 1, Step 3 and Step 4 requirements on https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling . The code is NOT copied verbatim from the docs and has NOT been run.

```python
import json
import anthropic

client = anthropic.Anthropic()

TOOLS = [
    {"type": "code_execution_20260120", "name": "code_execution"},
    {
        "name": "query_database",
        "description": "Execute a SQL query against the sales database. Returns a list of rows as JSON objects.",
        "input_schema": {
            "type": "object",
            "properties": {"sql": {"type": "string", "description": "SQL query to execute"}},
            "required": ["sql"],
        },
        "allowed_callers": ["code_execution_20260120"],
    },
]


def run_my_tool(name: str, tool_input: dict) -> str:
    # Your real code goes here. Must return a string (JSON text works best).
    return json.dumps([{"region": "West", "revenue": 120}])


messages = [{"role": "user", "content": "Query sales data for the West, East, and Central regions, then tell me which region had the highest revenue"}]
container_id = None

for _ in range(10):  # hard cap on round trips
    kwargs = dict(model="claude-sonnet-5-5", max_tokens=4096, messages=messages, tools=TOOLS)
    if container_id:
        kwargs["container"] = container_id  # required while a programmatic call is pending
    response = client.messages.create(**kwargs)
    if response.container:
        container_id = response.container.id
    messages.append({"role": "assistant", "content": response.content})

    if response.stop_reason == "pause_turn":
        continue  # server-side loop paused; resend as is
    if response.stop_reason != "tool_use":
        break  # end_turn: final answer

    results = []
    for block in response.content:
        if block.type == "tool_use":  # never server_tool_use
            results.append({"type": "tool_result", "tool_use_id": block.id,
                            "content": run_my_tool(block.name, block.input)})
    # Only tool_result blocks: no text allowed while programmatic calls are pending.
    messages.append({"role": "user", "content": results})

print([b.text for b in response.content if b.type == "text"])
```
Changed from the docs: wrote the loop myself (the docs show single requests); added the iteration cap, `pause_turn` branch, container carry-over and a stub `run_my_tool`; model set to `claude-sonnet-5-5` (docs samples use `claude-opus-5-5`); omitted nothing else from Example C's tools. Not run. The `response.container` attribute and passing `response.content` back as the assistant content follow the docs' container-reuse and pause_turn samples.

#### E. Reuse a code execution container (Python) (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool

```python
client = anthropic.Anthropic()

# First request: create a file with a random number in a new container
response1 = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=4096,
    messages=[{"role": "user", "content": "Write a file with a random number and save it to '/tmp/number.txt'"}],
    tools=[{"type": "code_execution_20250825", "name": "code_execution"}],
)

# Second request: pass the container ID back so Claude reuses the same container
response2 = client.messages.create(
    container=response1.container.id,
    model="claude-opus-5-5",
    max_tokens=4096,
    messages=[{"role": "user", "content": "Read the number from '/tmp/number.txt' and calculate its square"}],
    tools=[{"type": "code_execution_20250825", "name": "code_execution"}],
)
print(response2.to_json())
```
Changed from the docs: collapsed the multi-line `messages` lists onto single lines (no value changes). Omits `import anthropic`, as in the docs.

#### F. Download files Claude generated (Python) (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool

```python
client = Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=4096,
    messages=[{"role": "user", "content": "Create a matplotlib visualization and save it as output.png"}],
    tools=[{"type": "code_execution_20250825", "name": "code_execution"}],
)


def extract_file_ids(response: Message) -> list[str]:
    file_ids: list[str] = []
    for item in response.content:
        if item.type == "bash_code_execution_tool_result":
            content_item = item.content
            if content_item.type == "bash_code_execution_result":
                for output_block in content_item.content:
                    file_ids.append(output_block.file_id)
    return file_ids


for file_id in extract_file_ids(response):
    file_metadata = client.files.retrieve_metadata(file_id)
    file_content = client.files.download(file_id)
    file_content.write_to_file(file_metadata.filename)
    print(f"Downloaded: {file_metadata.filename}")
```
Changed from the docs: collapsed the `messages` list onto one line. Omits imports (`from anthropic import Anthropic` and `Message` type), as in the docs. The page's prose says to prompt Claude to copy output into `$OUTPUT_DIR`; the sample prompt does not.

#### G. Memory tool with the SDK's local filesystem helper (Python) (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool

```python
import anthropic
from anthropic.tools import BetaLocalFilesystemMemoryTool

client = anthropic.Anthropic()
memory = BetaLocalFilesystemMemoryTool(base_path="./memory")

runner = client.beta.messages.tool_runner(
    model="claude-opus-5-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Remember that customer Acme Corp prefers email follow-ups."}],
    tools=[memory],
)

final_message = runner.until_done()
print(final_message.content)
```
Changed from the docs: collapsed the `messages` list onto one line. Unchanged otherwise.

#### H. MCP connector (Python) (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/agents-and-tools/mcp-connector

```python
client = anthropic.Anthropic()

response = client.beta.messages.create(
    model="claude-opus-5-5",
    max_tokens=1000,
    messages=[{"role": "user", "content": "What tools do you have available?"}],
    mcp_servers=[
        {
            "type": "url",
            "url": "https://example-server.modelcontextprotocol.io/sse",
            "name": "example-mcp",
            "authorization_token": "YOUR_TOKEN",
        }
    ],
    tools=[{"type": "mcp_toolset", "mcp_server_name": "example-mcp"}],
    betas=["mcp-client-2025-11-20"],
)

print(response)
```
Unchanged.

#### I. Web search plus web fetch with citations (Python) (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool (section "Combined search and fetch")

```python
client = anthropic.Anthropic()

response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=4096,
    messages=[{"role": "user", "content": "Find recent articles about quantum computing and analyze the most relevant one in detail"}],
    tools=[
        {"type": "web_search_20250305", "name": "web_search", "max_uses": 3},
        {"type": "web_fetch_20250910", "name": "web_fetch", "max_uses": 5, "citations": {"enabled": True}},
    ],
)
print(response)
```
Changed from the docs: collapsed the `messages` list and the second tool dict onto single lines. Omits `import anthropic`, as in the docs. Add `max_content_tokens` (for example `"max_content_tokens": 20000`, my value, not the docs') to bound fetch cost.

#### J. Custom tool search result (JSON) and dynamic-filtering tool definition (added 2026-11, deepening)
Sources: https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool and https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool

```json
{
  "type": "tool_result",
  "tool_use_id": "toolu_your_tool_id",
  "content": [{ "type": "tool_reference", "tool_name": "discovered_tool_name" }]
}
```
```json
{
  "tools": [
    { "type": "web_search_20260318", "name": "web_search", "response_inclusion": "excluded" }
  ]
}
```
Unchanged (both copied from the pages).

## 4. Versions (checked 2026-11-26)

- Python `anthropic` 2.14.0, released 2026-11-24, Python 3.10+. https://pypi.org/project/anthropic/
- API version header in docs samples: `2026-10-21`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
- Current tool `type` strings: see key fact 2. Docs describe both new and old dated versions as current; choose by needed capability. https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference
- Current models: `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`. The docs' tool samples mostly use `claude-opus-5-5`. https://platform.claude.com/docs/en/models/overview
- Status per page metadata: web search, web fetch, code execution, tool search, programmatic tool calling, memory and text editor all `status: stable`.

### 4b. Versions: re-check (added 2026-11, deepening)

- 2026-11-27: PyPI still shows `anthropic` 2.14.0 (released 2026-11-24), Python 3.10+. https://pypi.org/project/anthropic/
- 2026-11-27: every tool page read shows `anthropic-version: 2026-10-21` in cURL samples.
- Tool type strings seen on the pages today: `code_execution_20250825` / `20260120` / `20260521`; `web_search_20250305` / `20260209` / `20260318`; `web_fetch_20250910` / `20260209` / `20260309` / `20260318`; `text_editor_20250728`; `bash_20250124`; `memory_20250818`; `tool_search_tool_regex_20251119` and `tool_search_tool_bm25_20251119`; `computer_toolset_20260801`; `advisor_20260301` (beta, header `advisor-tool-2026-03-01`); `mcp_toolset` (beta, headers `mcp-client-2026-09-15`, `mcp-client-2025-11-20`).
- Status per page metadata: stable for programmatic tool calling, code execution, text editor, memory, bash, web fetch, web search and tool search; `beta` for the MCP connector and the advisor tool.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Tool use with Claude (overview) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview | Client vs server tools, pricing basics, tool-choice | 2.2 | 20 min | Essential |
| Server tools | https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools | `server_tool_use`, `pause_turn`, mixed turns, domain filtering, ZDR | 2.2 | 30 min | Essential |
| Web search tool | https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool | Parameters, response blocks, citations, errors, pricing | 2.2 | 25 min | Essential |
| Code execution tool | https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool | Versions, container limits and reuse, errors, pricing | 2.2 | 30 min | Essential |
| Tool search tool | https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool | `defer_loading`, regex vs BM25, limits, errors | 2.2, 2.6 | 25 min | Essential |
| Programmatic tool calling | https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling | `allowed_callers`, `caller`, container lifecycle | 2.2 | 30 min | Optional |
| Memory tool | https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool | Client-side commands, path safety (build in 8.2) | 2.2 | 20 min | Optional |
| Web fetch tool | https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool | URL rules, errors, exfiltration warning | 2.2 | 20 min | Optional |

### 5b. Resources: deepening (added 2026-11, deepening)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Text editor tool | https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool | Commands, parameters, error replies, backup and unique-match safety, token overhead | 2.2 | 25 min | Essential for the build-a-handler exercise |
| Bash tool | https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool | Persistent session, `restart`, sentinel pattern, timeouts, allowlist tripwire, isolation | 2.2 | 30 min | Essential |
| MCP connector | https://platform.claude.com/docs/en/agents-and-tools/mcp-connector | `mcp_servers`, `mcp_toolset`, allowlist/denylist, `defer_loading`, pinning | 2.2, MCP basics (module 5) | 25 min | Optional (beta) |
| Advisor tool (beta) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool | Executor and advisor pairs, billing by `usage.iterations`, errors | 2.2 | 20 min | Optional |
| Computer use tool | https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool | Security considerations, toolset, actions, limits, token cost | 2.2 | 20 min (security and limits sections only) | Optional (awareness) |
| Improved web search with dynamic filtering (linked from the programmatic tool calling page; not opened) | https://claude.com/blog/improved-web-search-with-dynamic-filtering | Background for the 11 percent and 24 percent figures | 2.2 | 10 min | Optional, unverified |

## 6. Maturity

Mixed. Established: the client/server split, `server_tool_use` blocks and web search with `max_uses`; pages show `status: stable`. Emerging: tool search, programmatic tool calling, dynamic filtering and `allowed_callers`; the tool versions change often (three web search versions, three code execution versions). Programmatic tool calling and tool search were described as beta in Anthropic's engineering post dated 2025-11-24 (https://www.anthropic.com/engineering/advanced-tool-use); the current docs list them as stable. Memory tool: stable, but memory design patterns are still new. Computer use: awareness only; the page says Claude may act as if actions succeeded without checking.

### 6b. Maturity addendum (added 2026-11, deepening)

Programmatic tool calling, code execution, text editor, memory, bash, web fetch, web search and tool search: pages show `status: stable`, so Established in API terms, though tool version strings change often (Emerging in how fast the surface moves). MCP connector and advisor tool: pages show `status: beta` with beta headers, so Experimental to Emerging; expect header or field changes (the MCP connector already has two header versions). Computer use: the page lists the current toolset as available without a beta header, but its own limitations section warns about reliability and prompt injection; treat as awareness only. Dynamic filtering and `response_inclusion`: new (`_20260209`, `_20260318`), not ZDR or HIPAA eligible; Emerging.

## 7. Team advice, not from the docs

- Teach the loop as a decision on `stop_reason`: `end_turn` exit; `tool_use` run client tools; `pause_turn` re-send as-is. Add a hard cap on total iterations including `pause_turn` continuations (same lesson as 2.2).
- In the loop, filter on block `type == "tool_use"` only when building `tool_result`s. A `server_tool_use` block must never get a `tool_result`.
- For the lab, log `response.usage` (including `server_tool_use`) after every call and print a cost line; this links to 2.6 token counting. A learner can estimate web-search cost as searches / 1000 x $10.
- Start with `web_search_20250305` and `max_uses` of 2 or 3 in practice runs to keep cost and behaviour simple; show `_20260209`+ as an upgrade. Use `claude-haiku-5-5` or `claude-sonnet-5-5` for practice to keep token cost down.
- Tool search lab: generate 40-60 small fake tools with namespaced names, defer all but 2-3, and compare `usage.input_tokens` with and without tool search. Do this before and after, as in 2.6.
- Web content is untrusted input; point the learner to 10.1 for prompt injection. Never put secrets in a conversation that also has web fetch enabled.
- Fallback if the learner's account has web search disabled or no credit: use tool search and the memory-style client tool (no per-use charge) and read the web search response structure from the docs.

### 7b. Team advice: deepening (added 2026-11, deepening) (my own advice, not from the docs)

- Programmatic tool calling loop: treat `server_tool_use` and `tool_use` as different things. Only answer `tool_use`. Return exactly one `tool_result` per pending programmatic call, in a user message with nothing else, and carry `container` forward on every request. Add a per-tool timeout well under 4 minutes (for example 60 seconds) and return an error string instead of hanging.
- Lab idea for PTC: measure `usage.input_tokens` for the same 20-lookup task with `allowed_callers: ["direct"]` and with `["code_execution_20260120"]`, and also run a two-call task, to see the docs' warning that sequential or tiny workloads can cost more.
- Container reuse: store `container.id` next to your conversation id; if you get the expired-container error, drop the id and retry once, and tell the user files from before are gone.
- Generated files: always tell Claude to copy into `$OUTPUT_DIR`, and treat a missing `file_id` as a normal failure to handle, not a bug.
- Text editor and memory handlers: build both as small classes with one method per command; unit-test traversal strings (`../`, `%2e%2e%2f`, absolute paths, symlinks) before connecting a model. Symlink handling is not mentioned on either page; resolving to a canonical path (as the memory page advises) is the step that covers it.
- Bash tool: never rely on the allowlist tripwire; the page itself says isolation is the control. For a lab, run it in a throwaway container with no network and no secrets.
- Web fetch: for the lab, set `max_uses` and `max_content_tokens`, keep `allowed_domains` to docs sites, and never enable it in a session that holds secrets or private data.
- Tool search lab design: build 40 to 60 fake tools in 4 namespaces, run the regex and BM25 variants on the same 10 prompts, and record how often the right tool was discovered and `usage.input_tokens`. The docs give no accuracy comparison, so any result you report is your own measurement with a small sample.
- Computer use: teach as a threat model only. No lab that runs it.
- Beta features (MCP connector, advisor): wrap in a feature flag and pin the header string in one constant so a header change is a one-line fix.

## 8. Could not verify

- I did not run any code in this job. The reference samples are copied from docs; none was executed.
- (Resolved 2026-11-27) Programmatic tool calling page: now read in full. Text editor page: read intro, commands, implementation, errors, best practices, pricing and changelog (the middle multi-language code blocks were skimmed); `undo_edit` appears only for the retired `text_editor_20241022` (key fact 52). Computer use page: both parts read, but only security, tool definition, actions, loop, limits, pricing and availability were extracted.
- Web search page: dynamic-filtering code sample read, not run. No full dynamic-filtering response JSON exists on the page; only a prose description of nested blocks with a `caller` field (key fact 73).
- Bash tool page: read up to and including Security, Pricing, Limitations (the long multi-language code blocks after the Python timeout sample, such as output truncation helpers, were skimmed). Advisor page: read in full except that the "Model compatibility" per-executor pair table was only partly read; check the full pair list before deploying. MCP connector page: read the intro, server and toolset configuration, merging, allowlist/denylist and the start of the pinning section; the response block types for tool calls and results (`mcp_tool_use`, `mcp_tool_result`), the Authentication section and the multi-server and client-side sections were not read.
- Not opened: the Files API page (https://platform.claude.com/docs/en/build-with-claude/files), the tool-runner page, the "tool search with embeddings" cookbook, the Python SDK `examples/memory/basic.py` on GitHub, and the dynamic filtering blog post. No code from this job was run (including sample D, which I assembled).
- Audit item "tool selection accuracy" for regex vs BM25: no page gives a measured comparison; only the 30 to 50 tool degradation statement and the over 85 percent definition-token reduction claim.
- Tool runner page (`.../tool-use/tool-runner`) not opened.
- How to set a dollar spending limit in the Console: not found in any page read; I did not open the pricing page (`https://platform.claude.com/docs/en/about-claude/pricing`) or the rate-limits page.
- Cache interaction of `defer_loading` (`.../tool-use-with-prompt-caching`) not opened; only the statements on the tool-search and tool-reference pages are cited.
- Anthropic's engineering post numbers (85% token cut, accuracy changes) are from its 2025 beta-era post; I did not use them as current facts.
