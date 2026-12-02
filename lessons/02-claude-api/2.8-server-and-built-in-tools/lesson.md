# 2.8 Server-side and built-in tools

**Outcome:** you can add web search and code execution to the 2.2 loop, explain which side runs each tool and what it costs, and use tool search with a large tool set.

**Maturity:** mixed.

- **Established:** the split between client tools and server tools, `server_tool_use` blocks, and web search with `max_uses`.
- **Emerging:** tool search, programmatic tool calling, dynamic filtering and `allowed_callers`. Their tool versions change often: there are three web search versions and three code execution versions.
- **Experimental to Emerging (added 2026-11, deepening):** the MCP connector and the advisor tool. Their pages show `status: beta` with beta headers.
- **Awareness only:** computer use.

The web search, web fetch, code execution, tool search, programmatic tool calling, memory and text editor pages show `status: stable`. Anthropic's 2025 engineering post called tool search and programmatic tool calling beta, so treat their details as likely to change. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool), [web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool), [code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool), [tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool), [programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling), [memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool), [text-editor-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool), [engineering post](https://www.anthropic.com/engineering/advanced-tool-use))

**COST WARNING — read before you run anything.** Server-side tools are billed. Web search costs "$10 USD per 1,000 searches" on top of normal token costs. Code execution is billed by container time once you pass the free hours. Every run in this lesson costs real money. Use a small `max_uses`, use a cheap model, and check your spending in the Console. The brief did not find a way to set a dollar spending limit, so check the Console yourself (see section 10). ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool), [code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

---

## 1. Why this matters

**In the job description**

- **R2** — "Build custom tools ... that connect agents to internal systems, APIs, and data sources." Before you build a custom tool, you must know which jobs Anthropic already does for you, and which side runs each tool.
- **R7** — cost and performance. Server tools add per-use charges. Tool definitions add input tokens. Tool search exists to cut those tokens. This lesson ties directly to token counting in 2.6.

**In real systems**

A model alone cannot see today's web or run a calculation reliably. Built-in tools fill these gaps without any tool code from you. Web search gives fresh information. Code execution gives a safe place to run code. Tool search keeps a large tool set from filling the context window. ([overview](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview))

Lab 2 (the research-notes assistant) uses one server-side tool, so you will reuse this topic there.

---

## 2. Prerequisites

- **2.2 Tool use and the hand-written agent loop.** You must know the tool definition, `tool_use` and `tool_result` blocks, and the loop on `stop_reason`. This lesson extends that loop. Keep your 2.2 code open.
- **2.6 Prompt caching and token counting.** You must be able to read `response.usage` and turn token counts into cost. This lesson asks you to log usage after every call.

Nothing else is assumed beyond basic Python.

---

## 3. Concept in plain English

### 3.1 Where the code runs

Tools differ mainly by **where the code runs**. ([overview](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview))

- A **client tool** runs in your application. Claude returns `stop_reason: "tool_use"`. Your code runs the tool and sends back a `tool_result`. Your own tools from 2.2 are client tools. So are some Anthropic-made tools, such as `bash` and `text_editor`.
- A **server tool** runs on Anthropic's infrastructure. You see the results directly. You send nothing back for it. The server tools are `web_search`, `web_fetch`, `code_execution` and `tool_search`.

Here is the directory from the docs. ([tool-reference](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference))

| Tool | Runs on | Current `type` strings |
|---|---|---|
| Web search | Server | `web_search_20260318`, `web_search_20260209`, `web_search_20250305` |
| Web fetch | Server | `web_fetch_20260318`, `web_fetch_20260309`, `web_fetch_20260209`, `web_fetch_20250910` |
| Code execution | Server | `code_execution_20260521`, `code_execution_20260120`, `code_execution_20250825` |
| Tool search | Server | `tool_search_tool_regex_20251119`, `tool_search_tool_bm25_20251119` |
| Memory | Client | `memory_20250818` |
| Bash | Client | `bash_20250124` |
| Text editor | Client | `text_editor_20250728`, `text_editor_20250124` |
| Computer use | Client | `computer_toolset_20260801` |

The docs list "Beta header: None" for these, except that the earlier computer use types (`computer_20251124`, `computer_20250124`) need beta headers. The directory also lists an advisor tool (`advisor_20260301`, server, beta header `advisor-tool-2026-03-01`) and an MCP connector (`mcp_toolset`, server, beta header). Both are covered in section 3.20. The MCP connector page now lists two beta headers, `mcp-client-2026-09-15` and `mcp-client-2025-11-20`. ([tool-reference](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference), [mcp-connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector))

A **`type` string** is the tool's name plus a date. The date is a version. Old and new versions are both described as current, so you choose by the capability you need. ([tool-reference](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference))

### 3.2 The `server_tool_use` block

When Claude uses a server tool, the response holds a **`server_tool_use`** block. Its `id` starts with `srvtoolu_`. The result block follows in the same assistant turn, matched by `tool_use_id`. For web search the result block is `web_search_tool_result`. **You do not send a `tool_result` for it.** ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))

This is the one new rule that matters most for your loop. Your 2.2 loop answers `tool_use` blocks. It must ignore `server_tool_use` blocks.

### 3.3 The server-side loop and `pause_turn`

The API runs server tools in its own **server-side loop**. On a long turn it may stop and return `stop_reason: "pause_turn"`. That means "I am not finished; send me back what I gave you". To continue, you pass the paused response back as-is in an `assistant` message and send the same `tools`. You may need to do this several times, so cap the number of continuations. Keep every paused response in `messages`, in order. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))

### 3.4 Mixed turns

Sometimes Claude calls a server tool and one of your client tools in the same parallel group. Then the API does **not** run the server tool yet. `stop_reason` is `"tool_use"` (not `pause_turn`). The `content` has a `server_tool_use` block with no result block after it. You answer with a user message that holds **only** `tool_result` blocks for your client `tool_use` blocks, and the same `tools` array. The API then runs the deferred server tool. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))

Two mistakes give a 400 `invalid_request_error`. Adding text after the results gives an error like "`web_fetch` tool use with id `srvtoolu_...` was found without a corresponding `web_fetch_tool_result` block". Dropping the server tool from `tools` gives an error that ends "but no `web_fetch` tool was provided". ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))

### 3.5 Web search

Web search is a server tool that lets Claude search the web. Its definition has these parameters. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))

- `type` and `name` (`"web_search"`).
- `max_uses` — caps searches per turn. Failed searches count. Going over gives an error result with code `max_uses_exceeded`. A turn can span several requests: after `pause_turn`, or after a reply that holds only `tool_result` blocks, earlier searches in that turn still count. So a later request in your loop can hit `max_uses_exceeded`.
- `allowed_domains` or `blocked_domains` — use one, not both, or you get a 400.
- `user_location` — `type` must be `approximate`, plus `city`, `region`, `country` (two-letter ISO code) and `timezone` (an IANA ID).

Versions: `web_search_20250305` is basic. `web_search_20260209` adds **dynamic filtering**: Claude writes and runs code to filter results before they reach its context. `web_search_20260318` adds `response_inclusion`. On `_20260209` and later, `allowed_callers` defaults to `["code_execution_20260120"]` and the API sets up code execution for you. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))

Web search results carry `encrypted_content`, and citations carry `encrypted_index`. Send assistant content back exactly as received. If `encrypted_content` is missing or changed, the request fails with a 400. Citations are always on for web search. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))

Domain filters follow shared rules: no scheme in the domain, subdomains are included, no `*` in the domain itself, and ASCII only (because look-alike characters are a risk). ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))

### 3.6 Web fetch

Web fetch is a server tool that reads a URL. It has no extra charge beyond tokens. Use `max_content_tokens` and `max_uses` to bound cost. Claude can only fetch URLs that already appeared in the conversation: in user messages, client tool results, or earlier search and fetch results. It cannot fetch a URL that only appeared in its own output. It does not support pages that need JavaScript to render. Citations are off by default. The docs warn of a data-exfiltration risk when untrusted input is mixed with sensitive data. ([web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool))

### 3.7 Code execution

Code execution runs Bash commands and file operations in a sandboxed Linux container on Anthropic's side. A **container** is an isolated machine-like box. This one has Python 3.11, 5 GiB RAM, 5 GiB disk, 1 CPU and no internet access. You cannot install packages. Libraries such as pandas, numpy, scipy and matplotlib are pre-installed. ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

- Each request gets a new container, unless you pass the earlier response's `container` id.
- Containers expire 30 days after creation. They are checkpointed after about 5 minutes idle.
- Versions: `code_execution_20250825` gives Bash and file operations. `code_execution_20260120` adds REPL state persistence (a REPL is an interactive Python session that keeps its variables between steps) and programmatic tool calling. `code_execution_20260521` is the same runtime, but its description tells Claude about the 90-second wall-clock limit per Python cell. No beta header is needed for any of them.

If your app also gives Claude its own shell tool, there are two execution environments with no shared state. The docs give a system-prompt snippet to tell Claude which to use for what. ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

### 3.8 Tool search

When you have many tools, their definitions fill the context window. **Tool search** is a server tool that lets Claude find tools on demand. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

- Two variants. `tool_search_tool_regex_20251119`: Claude writes Python `re.search()` patterns (max 200 characters, case-insensitive). `tool_search_tool_bm25_20251119`: Claude writes a natural-language query (max 500 characters).
- You add the search tool to `tools`. You still send **every** tool definition on **every** request. You set **`defer_loading: true`** on the tools that should not load up front. A deferred tool's full definition reaches Claude only when search finds it.

### 3.9 Programmatic tool calling

**Programmatic tool calling** lets Claude write Python inside the code execution container. That code calls your tools as async functions. Intermediate results stay out of Claude's context. You need `code_execution_20260120` or later, and `allowed_callers: ["code_execution_20260120"]` on each tool you want callable from code. Your tool is still a client tool: you still run it and return the `tool_result`. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

`allowed_callers` is `"direct"` (the default: the model calls it in a `tool_use` block) or `"code_execution_20260120"`. The docs say it is not a security boundary: handle a direct `tool_use` for any tool you define. Claude Haiku 4.5 accepts the new code-execution versions but does not support programmatic tool calling. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

### 3.10 Memory and text editor (client tools)

Both are **client-side**. Your app does the work.

- **Memory tool:** config is exactly `{"type": "memory_20250818", "name": "memory"}`. Claude sends commands `view`, `create`, `str_replace`, `insert`, `delete` and `rename` on paths under `/memories`. Your handler runs them. You must validate every path, because a path like `/memories/../../secrets.env` is a path-traversal attack. Detailed design comes in topic 8.2. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))
- **Text editor:** the tool name is `str_replace_based_edit_tool`, type `text_editor_20250728` for Claude 4 and later. The commands named on the docs page are `view`, `str_replace`, `create` and `insert`. Your app does the file edits. ([text-editor-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool), [tool-reference](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference))

### 3.11 Computer use (awareness only)

Computer use is a client toolset (`computer_toolset_20260801`) that gives screenshot, mouse and keyboard control. Your app runs every action in an environment you control. The docs warn: use a dedicated VM or container with minimal privileges, avoid sensitive data, allowlist domains, and ask a human to confirm consequential actions. Claude can follow instructions found in web pages or images (prompt injection). Each screenshot costs roughly 1,000 to 1,800 input tokens. ([computer-use-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool)) You will not build this here. Section 3.21 adds the threat model.

### 3.12 Programmatic tool calling, step by step (added 2026-11, deepening)

Section 3.9 gave the idea. Here is the mechanism. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

**The five steps.**

1. Claude writes Python that calls your tool as a function.
2. The Python runs in the code execution sandbox.
3. When the code calls a tool function, the sandbox pauses and the API returns a `tool_use` block.
4. You provide the result. Execution continues. Intermediate results are not loaded into Claude's context.
5. When the code finishes, Claude gets the final output and continues.

**What Claude's code sees.** Each tool whose `allowed_callers` includes the code execution version becomes an async Python function. It takes one dict of arguments and returns a string: the text of your `tool_result`. Claude uses top-level `await`, may run calls in parallel with `asyncio.gather`, and parses the string itself, for example `rows = json.loads(await query_database({"sql": "<sql>"}))`. So your tool description should say what the output looks like (JSON structure, field types). ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

**The paused response (step 3).** `stop_reason` is `"tool_use"`. `content` holds a `server_tool_use` block (`name: "code_execution"`, with the Python in `input.code`), then a `tool_use` block for your tool. That block has `caller: {"type": "code_execution_20260120", "tool_id": "srvtoolu_..."}`. The `tool_id` is the id of the code execution block that made the call. The top level has `container: {"id": "container_xyz789", "expires_at": ...}`. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

**Your reply has three rules.**

- The user message may contain **only** `tool_result` blocks. Any text, even after the results, is invalid while programmatic calls are pending. (For ordinary client tool calls, text after results is allowed.)
- Pass the `container` id from the paused response. The API rejects a continuation with pending programmatic calls and no container id.
- Send the same `tools` array. The code execution tool must still be present.
- A `tool_result` that answers a programmatic call must have `content` that is a string or `text` blocks. Image and document blocks are rejected.

([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

**Repeat or finish (steps 4 and 5).** Each continuation either pauses again or finishes. If it pauses again, there is a new `tool_use` whose `caller` names a code execution version. Send one `tool_result` for **every** pending programmatic call in one user message. When the code finishes, you get a `code_execution_tool_result` block whose `content` is `{"type": "code_execution_result", "stdout", "stderr", "return_code", "content": []}`, then Claude's text, with `stop_reason: "end_turn"`. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

**Failure modes.**

- **Timeout.** If your result does not arrive in about 4 minutes, the pending call raises `TimeoutError` inside Claude's code. The clock starts when Claude's code makes the call, before the paused response reaches you. The `expires_at` in the response falls after the timeout and is not your deadline. Claude sees something like `TimeoutError: Calling tool ['query_database'] timed out (no response after 270s).` in `stderr` with `return_code` 0, and typically retries. Mitigate with your own tool timeouts and smaller chunks.
- **Cell limit.** Separately, each REPL cell has a 90-second wall-clock limit. A cell over it returns a normal result with a non-zero `return_code` and a `detection_timeout` status message. It is not the `execution_time_exceeded` error.
- **Your tool fails.** Return the error text as the `tool_result` content (the page's example is `"Error: Query timeout - table lock exceeded 30 seconds"`). Claude's code receives it and can handle it. The error `invalid_tool_input` appears as `error_code` on a `code_execution_tool_result` error block.

([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling), [code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

**Constraints.**

- `strict: true` tools are not supported with programmatic calling.
- You cannot force it with `tool_choice`. `disable_parallel_tool_use: true` is not supported.
- A `tool_choice` that names a tool whose `allowed_callers` lacks `"direct"` gives 400 `invalid_request_error`.
- A tool whose `input_schema` has a recursive `$ref` fails with a 400 containing `Circular $ref detected` if a code execution caller is listed. Keep that tool direct-only, or remove the cycle.
- Tools from an MCP connector, and the computer use and browser use toolsets, cannot be called programmatically.
- Each programmatic call counts toward rate limits individually.
- `allowed_callers` takes `["direct"]` (default), `["code_execution_20260120"]` or both; the docs advise picking one per tool. `"code_execution_20260120"` and `"code_execution_20260521"` are interchangeable there, and response blocks always tag the caller as `code_execution_20260120`.

([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

**Tokens: when it helps and when it hurts.** Tool results from programmatic calls are not added to Claude's context and do not count toward input or output usage. Only the final code output and Claude's response do. Anthropic's figures on the page: about 38 percent fewer billed input tokens on a 75-tool benchmark with no accuracy change; on tau2-bench (one or two sequential calls per turn) scores unchanged and cost about 8 percent **more**; 20 to 40 percent typical savings for requests with 10 to 49 tool definitions. Strong fit: fan-out over many items, large results to filter, agentic search. Weak fit: strictly sequential calls, few small calls on the first turn. The page's advice is to measure billed input tokens with and without `allowed_callers`. Pricing is the same as code execution. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

**Security.** Tool results are strings that may contain code or commands that the execution environment might process, so validate external tool results (code injection risk). ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

### 3.13 Code execution in depth: containers, result blocks, files (added 2026-11, deepening)

**Reusing a container.** Set the top-level request field `container` to the string id from the earlier response's `container.id`. Files written in `/tmp` persist into the second request. With `code_execution_20260120` or later and programmatic tool calling, the Python interpreter state persists too. ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

**Lifetime.** A container expires 30 days after creation. It is checkpointed after about 5 minutes idle and restored if you send its id within the 30 days. `container.expires_at` is a shorter rolling value and does not show the 30-day limit. An expired container cannot be reused (you get an error), so resend without `container`. After `pause_turn`, send the container id back, or the request gets a new container and earlier files are lost. ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

**Two sub-tools.** `server_tool_use.name` is `bash_code_execution` (input `command`) or `text_editor_code_execution` (input `command` of `view`, `create` or `str_replace`, plus `path`, `file_text`, `old_str`, `new_str`). ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

**Result block types.**

| Sub-tool | Result block | Inner result and fields |
|---|---|---|
| bash | `bash_code_execution_tool_result` | `bash_code_execution_result`: `stdout`, `stderr`, `return_code`, `content` (list of entries each with `file_id`) |
| text editor | `text_editor_code_execution_tool_result` | `..._view_result` (`file_type`, `content`, `num_lines`, `start_line`, `total_lines`); `..._create_result` (`is_file_update`); `..._str_replace_result` (`old_start`, `old_lines`, `new_start`, `new_lines`, `lines` in diff format) |
| error | `bash_code_execution_tool_result_error` | `error_code`: `unavailable`, `execution_time_exceeded`, `invalid_tool_input`, `too_many_requests`, `output_file_too_large` (bash). The text editor adds `file_not_found`. |

The legacy `code_execution_20250522` (Python only, beta header `code-execution-2025-05-22`) returned `code_execution_result`. ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

**Getting generated files out.** Each `bash_code_execution` call gets a new empty directory, `$OUTPUT_DIR`. At the end, only files at the **top level** of that directory are captured and returned as `file_id` entries in the result's `content` list. Files written elsewhere stay in the container. Claude does not receive that `content` list, so prompt it to copy and list, for example `python /tmp/make_report.py && cp /tmp/report.pdf "$OUTPUT_DIR/" && ls "$OUTPUT_DIR"`. Then download with the Files API: `client.files.retrieve_metadata(file_id)`, `client.files.download(file_id)`, then `.write_to_file(file_metadata.filename)`. A file written elsewhere can be captured later by reusing the container and asking Claude to copy it into `$OUTPUT_DIR`. ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

**Getting files in.** Upload with `client.files.upload(file=Path("data.csv"))`. Reference it in a user message with `{"type": "container_upload", "file_id": file_object.id}` and include the code execution tool. Supported inputs: CSV, Excel, JSON, XML, images (JPEG, PNG, GIF, WebP) and text files. If files are included, container time is billed even if the tool is not called. Files that code execution creates in the Files API persist until you delete them. Container data is kept up to 30 days. The page shows no beta header for the Files calls. ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

**Other facts.**

- On the Claude API, supported image, video and audio files that Claude produces carry C2PA Content Credentials when downloaded through the Files API. The manifest adds a few kilobytes, so size and checksum differ from the file in the container. Text, PDF and office documents are not signed.
- Streaming: sub-tool input streams as `input_json_delta`; each result block arrives whole in one `content_block_start`.
- The Messages Batches API prices code execution the same as regular requests.
- When Claude calls a client tool alongside code execution, the API returns the code execution call without its result until you send your `tool_result` blocks.

([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

### 3.14 Text editor tool in depth (added 2026-11, deepening)

The text editor is a **client** tool. It has no `input_schema` because the schema is built into the model. The definition is `{"type": "text_editor_20250728", "name": "str_replace_based_edit_tool"}`. An optional `max_characters` (only on `_20250728` and later) tells your code to truncate `view` output to that length. ([text-editor-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool))

| Command | Parameters |
|---|---|
| `view` | `path`; optional `view_range` (two 1-indexed integers; `-1` as the end means to end of file). Also lists a directory. |
| `str_replace` | `path`, `old_str` (must match exactly, including whitespace), `new_str` |
| `create` | `path`, `file_text` |
| `insert` | `path`, `insert_line` (the line after which to insert; `0` = start of file), `insert_text` |

Version history: `text_editor_20250124` (Claude Sonnet 3.7 era); `text_editor_20250429` (Claude 4; removed `undo_edit`, renamed the tool to `str_replace_based_edit_tool`); `text_editor_20250728` (adds `max_characters`). `undo_edit` exists only in the retired `text_editor_20241022`. Use `text_editor_20250728` for Claude 4 and later. ([text-editor-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool))

**Handler loop.** For each `tool_use` block, switch on `input["command"]`, do the file operation, and reply with a `tool_result` in the next user message. The page's error examples are each returned with `"is_error": true`: `Error: File not found`; `Error: Found 3 matches for replacement text. Please provide more context to make a unique match.`; `Error: No match found for replacement. Please check your text and try again.`; `Error: Permission denied. Cannot write to file.` A success example is `Successfully replaced text at exactly one location.` ([text-editor-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool))

**The page's safety list.** Validate file paths to prevent directory traversal. Create backups before edits (its sample writes `<path>.backup`). Handle errors gracefully. Implement permission checks. Make sure a replacement matches exactly one location (its `safe_replace` counts matches). Verify changes afterward (its sample runs `ast.parse` for `.py` files). ([text-editor-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool))

**Cost.** Standard token pricing plus extra input tokens for the tool: 974 tokens for `text_editor_20250728` on Claude 4.7 and later and Claude Mythos Preview, 745 on Claude 4.6 and earlier. It is ZDR eligible because it is client-side. Do not confuse it with the server-side `text_editor_code_execution` sub-tool inside code execution: that one edits files in Anthropic's container and shares no state with your files. ([text-editor-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool))

### 3.15 Memory tool in depth (added 2026-11, deepening)

The memory tool is client-side. Claude sends one of six commands. Your handler runs it. The docs give recommended return strings and say you may return different ones. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

| Command | Parameters | Recommended success string | Error strings |
|---|---|---|---|
| `view` | `path`; optional `view_range` | listing or numbered content (below) | `The path {path} does not exist. Please provide a valid path.` |
| `create` | `path`, `file_text` | `File created successfully at: {path}` | `Error: File {path} already exists` |
| `str_replace` | `path`, `old_str`, optional `new_str` (omitting `new_str` deletes `old_str`) | `The memory file has been edited.` plus a numbered snippet | `No replacement was performed, old_str ... did not appear verbatim in {path}.` and `No replacement was performed. Multiple occurrences of old_str ... in lines: {line_numbers}. Please ensure it is unique` |
| `insert` | `path`, `insert_line` (0 = start), `insert_text` | `The file {path} has been edited.` | ``Error: Invalid `insert_line` parameter: {insert_line}. It should be within the range of lines of the file: [0, {n_lines}]`` |
| `delete` | `path` (recursive for directories) | `Successfully deleted {path}` | `Error: The path {path} does not exist` |
| `rename` | `old_path`, `new_path` | `Successfully renamed {old_path} to {new_path}` | `Error: The destination {new_path} already exists` |

**`view` formats.** A directory listing starts with `Here're the files and directories up to 2 levels deep in {path}, excluding hidden items and node_modules:` then `{size}\t{path}` lines (human-readable sizes, tab separator). A file view starts with `Here's the content of {path} with line numbers:` then line numbers 6 characters wide, right-aligned, a tab, and the content (1-indexed). More than 999,999 lines returns `File {path} exceeds maximum line limit of 999,999 lines.` Claude's tool description says `view` shows `.jpg`, `.jpeg` and `.png` images and truncates text views over 16,000 characters, so expect ranged follow-up views. The first `view` of `/memories` on an empty store is not an error. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**Rules for your handler.** Claude's tool description says it cannot delete or rename the `/memories` directory itself, so reject those. On `create` for an existing path, returning the error is the reference behaviour; overwriting is a valid choice. Return errors with `is_error: true` and the message in `content`. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**Security beyond traversal.** Claude usually refuses to write sensitive information, but add validation that strips it before writing. Track file sizes and cap growth. Cap the characters `view` returns. Delete files not accessed for a long time. For traversal, require paths to start with `/memories`, resolve to canonical form and verify containment (Python `pathlib.Path.resolve()` and `relative_to()`), reject `../` and `..\\`, and watch for URL-encoded `%2e%2e%2f`. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**Storage is yours.** `/memories` is a prefix your handler maps onto a per-user directory or database keys. A later conversation continues from the same memory when it sends the same `tools` entry and your handler serves the same store. SDK helpers: subclass `BetaAbstractMemoryTool` (Python, C#), `betaMemoryTool` (TypeScript), `BetaMemoryToolHandler` (Java). Python and TypeScript also ship `BetaLocalFilesystemMemoryTool`. Go and Ruby have no helper. The helpers live in the SDK's beta namespace although no beta header is needed. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**Pairing.** Context editing clears specific tool results (client-side). Compaction is a server-side summary near the window limit. Memory preserves what must survive both. The page's multisession pattern: an initializer session writes a progress log, a feature checklist and a startup-script reference; later sessions read them first; update the log before ending; work one feature at a time and mark it complete only after end-to-end verification. Full design is topic 8.2. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

### 3.16 The bash client tool (added 2026-11, deepening)

`{"type": "bash_20250124", "name": "bash"}` is a **client** tool with no `input_schema` and no beta header. (The older `bash_20241022` needs `anthropic-beta: computer-use-2024-10-22` and only works on the retired Sonnet 3.5.) Claude's input has `command` (required unless using `restart`) and `restart` (`true` restarts the session). Your app owns one long-lived bash process, the timeout and the safety checks. The API is stateless, so the shell session never travels between requests. ([bash-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool))

**How to build it.** The page's pattern:

- Run commands in one persistent process. Print a unique sentinel line after each command to mark the end of output. The page's `BashSession` class uses `subprocess.Popen(["/bin/bash"], stdin=PIPE, stdout=PIPE, stderr=STDOUT, start_new_session=True)`.
- Send stdout and stderr back together in one `tool_result`.
- On `restart: true`, kill the shell and start a clean one.
- A command that never finishes blocks the session forever, so give every command a deadline. The sample uses 30 seconds, kills the process group with `os.killpg`, restarts, and returns `Error: command did not finish within 30 seconds` with `is_error: true`.
- Several `tool_use` blocks in one response: run them in order and return all results in one user message.

**Safety.** Run in a container or VM as the least-privileged user. Prefer an allowlist to a blocklist. The page's `validate_command` is "a tripwire for obvious mistakes, not an enforcement boundary" (it misses `cat data.txt|grep x`, because the operator is glued to a word). Set resource limits (for example `ulimit`). Log every command and output. Redact secrets from output.

**Limits.** No interactive commands (`vim`, `less`, password prompts), no GUI, no streaming. The API does not truncate tool results (an oversized request is rejected), so truncate large outputs yourself.

**Cost.** Extra input tokens for the definition: 325 on Claude 4.7 and later and Claude Mythos Preview, 244 on Claude 4.6 and earlier, plus command output tokens. ZDR and HIPAA eligible. If code execution is also enabled, Claude has two separate environments with no shared state. ([bash-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool))

### 3.17 Web fetch in practice (added 2026-11, deepening)

**Versions.** `web_fetch_20250910` is basic. `web_fetch_20260209` adds dynamic filtering (Claude writes and runs code to filter fetched content; Claude 4.6 and later; the API enables code execution automatically). `web_fetch_20260309` adds `use_cache`. `web_fetch_20260318` adds `response_inclusion`. Dynamic filtering for web fetch is not ZDR or HIPAA eligible. Microsoft Foundry deployments hosted on Azure support only `web_fetch_20250910`. ([web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool))

**Parameters.**

| Parameter | Meaning |
|---|---|
| `max_uses` | No default. Failed fetches count. Direct calls over the limit give a `web_fetch_tool_result` error `max_uses_exceeded`; calls from code execution end the run with an error. |
| `allowed_domains`, `blocked_domains` | Not both. |
| `citations` | `{"enabled": true}`; default off. |
| `max_content_tokens` | Approximate. Text content only, not binary such as PDFs. Excess is truncated. |
| `url_sources` | Which places a URL may come from (below). |
| `use_cache` | Default `true`. `false` bypasses the cache and raises latency. |
| `response_inclusion` | `"full"` (default) or `"excluded"`. |

**Response shape.** A `server_tool_use` block (`name: "web_fetch"`, `input.url`), then a `web_fetch_tool_result` whose `content` is `{"type": "web_fetch_result", "url", "content": {"type": "document", "source": {"type": "text", "media_type": "text/plain", "data": ...}, "title", "citations": {"enabled": true}}, "retrieved_at"}`. PDFs come back as `source: {"type": "base64", "media_type": "application/pdf", "data": ...}`. With citations on, text blocks carry `citations` of type `char_location` (`document_index`, `document_title`, `start_char_index`, `end_char_index`, `cited_text`). Usage is in `usage.server_tool_use.web_fetch_requests`. The cache means content may not be the latest version. ([web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool))

**Error codes** (HTTP 200, body `web_fetch_tool_result_error` with `error_code`):

| Code | Cause |
|---|---|
| `invalid_tool_input` | Malformed URL or non-HTTP(S) scheme |
| `url_too_long` | Over 250 characters |
| `url_not_allowed` | Domain rules, org settings, private addresses, `robots.txt`, or a URL that looks like it holds a credential you did not provide |
| `url_not_in_prior_context` | URL was not in an allowed source |
| `url_not_accessible` | HTTP error |
| `unsupported_content_type` | Only text, HTML and PDF are supported |
| `content_too_large` | A PDF would exceed page or size limits (images and PDFs already in the conversation count) |
| `too_many_requests`, `max_uses_exceeded`, `unavailable` | Rate, cap, outage |

([web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool))

**URL validation and exfiltration controls.** Claude can fetch only URLs that appeared in user messages, client-side tool results, or earlier web search or web fetch results. It cannot fetch URLs that are only in its own output or only in the system prompt (repeat them in a user message). Results of code execution, the MCP connector and tool search are **not** allowed sources. `url_sources` has the keys `user_input`, `client_tool_results` and `server_tool_results`, each defaulting to `{"type": "all"}`. The types are `"all"`, `"none"`, or `"only"` / `"except"` filters that list `tool_reference` objects (`{"type": "tool_reference", "name": "run_code"}`) which must match tools in the request. The page lists four mitigations: disable the tool, `max_uses`, `allowed_domains`, `url_sources`. It says residual risk remains. ([web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool))

**Cost and fit.** No extra charge beyond tokens. The page's token examples: an average webpage (10 kB) is about 2,500 tokens; a large documentation page (100 kB) about 25,000; a research paper PDF (500 kB) about 125,000. With both search and fetch enabled, Claude searches to find a named page and then fetches it. Fetch does not render JavaScript pages; the page points to the browser use tool for those. ([web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool))

### 3.18 Web search: `response_inclusion` and dynamic filtering in a response (added 2026-11, deepening)

**`response_inclusion`** needs `web_search_20260318` or later. It is `"full"` (default) or `"excluded"`. It applies only when a completed code execution call in the same response consumed the search result. `"excluded"` drops those nested `server_tool_use` and result block pairs from the response. Token usage is unaffected, because Claude reads the code's output. Results from direct calls, or from code execution calls that paused before completing, are **always** returned in full, so you can send them back. The same parameter and rule exist on web fetch. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))

**What a dynamic-filtering response contains.** Besides the usual blocks, it has code execution result blocks. Each nested `server_tool_use` and `web_search_tool_result` pair carries a `caller` field that identifies the code execution call which made it. The web search page gives this in prose and shows a direct-search sample only. **No full dynamic-filtering response JSON is on the page, so this lesson does not show one.** The shape of a `caller` object is shown on the programmatic tool calling page (section 3.12). ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))

**Rules and limits.**

- Dynamic filtering needs `web_search_20260209` or later on Claude 4.6 and later. `allowed_callers` defaults to `["code_execution_20260120"]` there. A model without programmatic tool calling gets a 400 telling you to set `"allowed_callers": ["direct"]`.
- If code execution makes more searches than `max_uses`, the code execution run ends with an error (instead of a `max_uses_exceeded` result block).
- Dynamic filtering is not ZDR or HIPAA eligible.
- Only `web_search_20250305` is available on Claude Models on Google Cloud (Google managed) and Foundry hosted on Azure.
- Search is allowed in the Batches API at the same price, but the Batches API throttles web search per organization. Your limit is on the Console rate limits page (https://platform.claude.com/usage/limits).
- Citation fields `cited_text`, `title` and `url` do not count toward tokens.

([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))

### 3.19 Tool search: regex vs BM25, custom search, failure modes (added 2026-11, deepening)

| | Regex | BM25 |
|---|---|---|
| `type` | `tool_search_tool_regex_20251119` | `tool_search_tool_bm25_20251119` |
| `name` | `tool_search_tool_regex` | `tool_search_tool_bm25` |
| Claude sends | Python `re.search()` pattern, case-insensitive, max 200 characters | natural-language query, max 500 characters |
| `input` field | `pattern` | `query` |
| Examples | `"weather"`, `"get_.*_data"`, `"database.*query\|query.*database"` | free text |

Both search tool names, descriptions, argument names and argument descriptions. Both accept an optional `limit` (1 to 10,000, default 5). **The page gives no measured accuracy comparison between the two**, so any claim that one is more accurate is not supported here. Measure it yourself. The only accuracy statement on the page is that selection accuracy degrades once you exceed 30 to 50 tools. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

**Mechanics.**

- You still send every full definition in `tools` on every request. The API needs them to search and expand.
- Deferred tools are excluded from the system-prompt prefix.
- On a hit, the API appends a `tool_reference` block inline and expands it into the full definition for Claude.
- Later turns reuse discovered tools without re-searching.
- The strict-mode grammar builds from the full tool list, so `defer_loading` does not force a recompile.
- A search with no match returns an empty `tool_references` array, not an error.

**Custom (client-side) tool search.** You can define your own search tool, for example one based on embeddings. When Claude calls it, return a normal `tool_result` whose `content` is `[{"type": "tool_reference", "tool_name": "discovered_tool_name"}]`. Every referenced tool must be defined in top-level `tools`, normally with `defer_loading: true`. Use this standard `tool_result` form, not the server-side `tool_search_tool_result` format. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

**Errors and debugging.** The error body (HTTP 200) is `tool_search_tool_result_error` with `error_code` and `error_message`, for example `invalid_tool_input` with `Invalid regular expression pattern: missing ) at position 1`. Codes: `invalid_tool_input`, `unavailable` (also used for timeouts), `too_many_requests`. `execution_time_exceeded` is listed as not returned by tool search. To debug a miss, check names, descriptions and argument text. Test with `re.search(r"pattern", "tool_name", re.IGNORECASE)`. Claude uses broad patterns such as `".*weather.*"`. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

**Tips from the page.** Use it at 10+ tools, definitions over 10k tokens, or 200+ MCP tools. Skip it under 10 tools, when every tool is used each request, or when definitions total under 100 tokens. Keep 3 to 5 frequent tools non-deferred. Namespace names by service (`github_`, `slack_`). Put task keywords in descriptions. Add a system prompt line naming tool categories. Monitor which tools get discovered. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

**MCP, caching and platforms.** For MCP connector tools, set `defer_loading` once in the `mcp_toolset` `default_config` or per tool in `configs`, not on individual definitions. A deferred tool cannot carry `cache_control` (400), so put the breakpoint on a non-deferred tool. The computer and browser toolsets take `defer_loading` per member inside `configs`, and it must resolve to the same value for every enabled member. Tool search is not available on Managed Agents. On Bedrock it works through InvokeModel, not Converse. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

### 3.20 MCP connector and advisor tool (beta) (added 2026-11, deepening)

**Maturity:** both pages show `status: beta` with beta headers, so treat them as **Experimental to Emerging**. Expect header or field changes (the MCP connector already has two header versions). Pin the header string in one constant. ([mcp-connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector), [advisor-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool))

**MCP connector.** It lets the Messages API call remote MCP servers without your own MCP client. It is not ZDR eligible. Beta headers: `mcp-client-2026-09-15` and `mcp-client-2025-11-20` (the older `mcp-client-2025-04-04` is deprecated). ([mcp-connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector))

- `mcp_servers` entry: `type` (only `url`), `url` (must start with `https://`), `name` (unique; referenced by exactly one toolset), optional `authorization_token` (an OAuth token).
- Limits: only MCP tool calls are supported (not resources or prompts). The server must be publicly reachable over HTTP (Streamable HTTP or SSE). Local stdio servers cannot be connected.
- `mcp_toolset` fields: `type`, `mcp_server_name`, `default_config`, `configs` (per tool), `cache_control`. Each tool config has `enabled` (default `true`) and `defer_loading` (default `false`). Precedence: `configs` over `default_config` over system defaults.
- Allowlist: `default_config: {"enabled": false}` plus `configs` enabling named tools. Denylist: leave tools enabled and disable named ones. The page recommends denylisting write or destructive tools for read-only assistants.
- With header `mcp-client-2026-09-15`, a toolset also accepts `tools`, a pinned copy of the server's tool list (each with `name`, `description`, `input_schema`). An unpinned first response begins with an `mcp_tool_listing` block. A pinned one does not, and the API does not ask the server again.
- Tools from the MCP connector cannot be called programmatically (section 3.12), and their results are not an allowed source for web fetch URLs (section 3.17).

The page's `mcp_tool_use` and `mcp_tool_result` block shapes and the Authentication section were not read for the brief, so they are not taught here.

**Advisor tool.** A faster executor model consults a higher-intelligence advisor model mid-generation. Header: `anthropic-beta: advisor-tool-2026-03-01`. ([advisor-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool))

- Definition fields: `type` `advisor_20260301`, `name` `advisor`, `model` (required; the advisor model, billed at its rates), `max_uses`, `max_tokens` (minimum 1024), `caching` (`{"type": "ephemeral", "ttl": "5m" | "1h"}`).
- The advisor must be at least as capable as the executor (and Sonnet 4.6 or better). An invalid pair returns 400 `invalid_request_error`. The per-pair table was only partly read, so check the full list before deploying.
- Response: a `server_tool_use` block (`name: "advisor"`), then `advisor_tool_result` with `content` of type `advisor_result` (`text`), `advisor_redacted_result` (`encrypted_content`) or `advisor_tool_result_error`. Round-trip these blocks verbatim.
- Billing: top-level `usage` is executor tokens only. Per-call detail is in `usage.iterations[]` (`type: "advisor_message"` at advisor rates, `type: "message"` at executor rates).
- Error codes: `max_uses_exceeded`, `too_many_requests`, `overloaded`, `prompt_too_long`, `execution_time_exceeded`, `model_not_found`, `unavailable`. On a `pause_turn` resume, omitting the tool gives a 400. The advisor sub-inference does not stream: the stream pauses, with pings about every 30 seconds.

### 3.21 Computer use threat model (awareness only) (added 2026-11, deepening)

You will not build this. You should be able to explain the risk. ([computer-use-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool))

**Four precautions from the page.**

1. Use a dedicated VM or container with minimal privileges.
2. Keep sensitive data, such as account logins, away from the model.
3. Limit internet access to an allowlist of domains.
4. Ask a human to confirm decisions with real-world consequences or that need affirmative consent (accepting cookies, financial transactions, agreeing to terms).

Also inform end users of the risks and get their consent before enabling it in your product.

**Prompt injection.** The page says: "In some circumstances, Claude follows commands found in content even when they conflict with your instructions" (web pages, images). Anthropic trained the model to resist this and added classifiers that scan what the tool returns, such as screenshots. When one fires, it steers the model to check whether the instruction really came from you. You can opt out through support. The precautions "remain important even with these classifiers in place".

**Mechanics.** Client toolset `{"type": "computer_toolset_20260801"}`, no beta header. Optional fields: `configs` (per-member `enabled`, `defer_loading`), `cache_control`, `allowed_callers` (`["direct"]` only). It rejects `name`, `display_width_px`, `display_height_px`, `display_number` and `enable_zoom`. There are 17 member actions: `screenshot`, `zoom`, `left_click`, `right_click`, `middle_click`, `double_click`, `triple_click`, `left_click_drag`, `mouse_move`, `left_mouse_down`, `left_mouse_up`, `cursor_position`, `scroll`, `type`, `key`, `hold_key`, `wait`. Your app runs an agent loop until Claude stops requesting tools or a maximum iteration limit, which guards against runaway cost. Older versions need beta headers `computer-use-2025-11-24` or `computer-use-2025-01-24`.

**Limits and cost.** Latency may be too slow for interactive use. Coordinates and tool choice can be wrong. Scrolling, dropdowns and spreadsheets are unreliable. "Claude sometimes acts as if its actions succeeded without explicitly checking their results", so prompt for a screenshot after each step. Declaring the toolset adds about 4,500 input tokens (about 4,590 on Claude Sonnet 5), and disabling `zoom` removes about 410. Screenshots are billed as image input. Screenshots and files stay in your environment, and it is ZDR eligible.

---

## 4. Architecture and execution flow

### Diagram

```mermaid
sequenceDiagram
    participant L as Your loop
    participant A as Claude API
    participant S as Anthropic servers (web search, code execution)
    participant C as Your client tools

    L->>A: messages + tools (client tools + server tools)
    A->>S: runs server tools itself
    S-->>A: results
    alt long turn
        A-->>L: stop_reason = "pause_turn"
        Note over L: append assistant content as-is, resend same tools
        L->>A: longer messages + same tools
    else Claude wants a client tool
        A-->>L: stop_reason = "tool_use" (tool_use blocks)
        L->>C: run each client tool
        C-->>L: results
        Note over L: user message with ONLY tool_result blocks
        L->>A: longer messages + same tools
    end
    A-->>L: stop_reason = "end_turn", final text
```

### Step by step

1. **You send the request.** `tools` holds your client tools plus the server tools you chose, for example `web_search` with `max_uses` set. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))
2. **The API may run server tools inside its own loop.** The response then contains `server_tool_use` blocks and their result blocks, already paired. You do nothing for these. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))
3. **You check `stop_reason`.**
   - `end_turn`: exit.
   - `tool_use`: run your client tools (step 4).
   - `pause_turn`: append the response content as an `assistant` message, resend the same `tools`, and go to step 2. Cap the number of continuations. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))
4. **For `tool_use`, build results only for blocks whose `type` is `"tool_use"`.** A `server_tool_use` block never gets a `tool_result`. In a mixed turn, one `server_tool_use` block has no result block yet; that is expected. Reply with a user message that holds only `tool_result` blocks. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))
5. **Append the assistant content unchanged, then your results.** This is the same rule as 2.2, and it also protects the `encrypted_content` in web search results. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))
6. **Read `response.usage` after every call.** Web searches are reported in `usage.server_tool_use.web_search_requests`. Code execution is reported in `usage.server_tool_use.code_execution_requests`. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool), [code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))
7. **Repeat** until `end_turn` or your hard cap on total iterations (counting `pause_turn` continuations too).

### Tool search flow

1. You send `tools` holding the search tool, a few non-deferred tools, and all other tools with `defer_loading: true`.
2. Claude searches. The response holds a `server_tool_use` block (name `tool_search_tool_regex`), then a `tool_search_tool_result` holding `tool_search_tool_search_result` with `tool_references`.
3. Claude then makes a normal client `tool_use` call to the tool it found.
4. You run it as in 2.2. You never return a `tool_result` for the `srvtoolu_` id; the API rejects it. Pass assistant content back unchanged.

([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

### Programmatic tool calling flow (added 2026-11, deepening)

```mermaid
sequenceDiagram
    participant L as Your loop
    participant A as Claude API
    participant X as Code execution container
    L->>A: tools = code_execution_20260120 + your tool (allowed_callers: code_execution)
    A->>X: Claude's Python starts
    X-->>A: code awaits query_database(...)
    A-->>L: stop_reason = tool_use, tool_use.caller = code_execution, container id
    Note over L: run your tool. Reply: ONLY tool_result blocks, same tools, container id
    L->>A: tool_result(s) + container id
    A->>X: code continues (result stays in the container)
    X-->>A: code prints final output
    A-->>L: code_execution_tool_result, text, stop_reason = end_turn
```

1. You send `code_execution_20260120` plus a tool with `allowed_callers: ["code_execution_20260120"]`.
2. Claude's Python runs in the container and calls your tool function.
3. The API returns `stop_reason: "tool_use"`, a `tool_use` block with a code execution `caller`, and the `container` id. The 4-minute clock is already running.
4. You run your tool (client side). You send a user message with only `tool_result` blocks, the same `tools`, and the `container` id.
5. The code continues. It may pause again (go to step 3) or finish.
6. On finish you get a `code_execution_tool_result` block, Claude's text and `end_turn`.

([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

---

## 5. Small working example

### Example A — web search and code execution in the 2.2 loop (learning prototype)

This extends your 2.2 loop. Keep your `client`, `MODEL`, `tools` and `run_tool` from 2.2. We add two server tools and one new branch for `pause_turn`.

```python
import json

server_tools = [
    {"type": "web_search_20250305", "name": "web_search", "max_uses": 2},
    {"type": "code_execution_20250825", "name": "code_execution"},
]
all_tools = tools + server_tools          # 2.2 client tools + server tools
TASK = "Search the web for the latest stable Python version, then use code to compute 3.5% of 12,480."
messages = [{"role": "user", "content": TASK}]
MAX_TURNS = 10  # counts pause_turn continuations too

for _ in range(MAX_TURNS):
    response = client.messages.create(
        model=MODEL, max_tokens=2048, tools=all_tools, messages=messages
    )
    u = response.usage
    print("usage:", u.input_tokens, u.output_tokens, getattr(u, "server_tool_use", None))
    if response.stop_reason == "pause_turn":
        messages.append({"role": "assistant", "content": response.content})
        continue                                   # resend same tools
    if response.stop_reason != "tool_use":
        break
    results = []
    for block in response.content:
        if block.type == "tool_use":               # NOT server_tool_use
            try:
                out = run_tool(block.name, block.input)
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": json.dumps(out)})
            except Exception as exc:
                results.append({"type": "tool_result", "tool_use_id": block.id,
                                "content": str(exc), "is_error": True})
    messages.append({"role": "assistant", "content": response.content})
    messages.append({"role": "user", "content": results})   # only tool_result blocks

print(next((b.text for b in response.content if b.type == "text"), ""))
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the 2.2 loop and from the `pause_turn` sample in [server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools). The docs sample continues only once and omits `import anthropic`; we use a loop with a cap, as the page says a continued turn can pause again. The web search and code execution definitions come from the tool pages ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool), [code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool)).

**What each important part does**

- `server_tools` holds two server tool definitions. They have no `input_schema` and no `description`. You give only `type` and `name` (and options such as `max_uses`). Anthropic supplies the rest.
- `max_uses: 2` caps searches per turn. This is your in-code cost control. Failed searches count toward the cap. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))
- `all_tools = tools + server_tools` sends client and server tools together. Your 2.2 tools still work as before.
- The `usage` print is the cost line. Web search costs searches / 1000 x $10, plus tokens. Search results count as input tokens. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool)) The `getattr(..., None)` guard is ours, since we could not check the SDK's exact attribute layout; confirm it in the lab.
- The `pause_turn` branch appends the response content as an `assistant` message and loops without adding a user message. The next call sends the same `tools`. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))
- `if block.type == "tool_use"` skips `server_tool_use` blocks. This is how a mixed turn works: only client calls get results, and the user message holds only `tool_result` blocks.
- `MAX_TURNS` is a hard cap on all iterations, including `pause_turn` ones. This is the same safeguard as 2.2.

**What this prototype leaves out**

- **Container reuse.** The docs say to send the `container` id back "if there is one" on a continuation. The request field is a top-level `container` set to the string `response.container.id`. See Example E below. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools), [code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))
- The 2.2 gaps still apply: `max_tokens` and `refusal` stops, API errors (2.4).
- Server tool errors. Web search errors come back with HTTP 200 inside the body, as `web_search_tool_result_error` with codes such as `too_many_requests`, `max_uses_exceeded`, `query_too_long`, `unavailable`. An empty `content` list means no matches, not an error. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))

### Example B — tool search with a large tool set (learning prototype)

This generates many fake tools, defers most of them, and compares input tokens with and without tool search.

```python
def make_tool(i):
    return {
        "name": f"crm_action_{i}",
        "description": f"Fake CRM action number {i}. Stub tool for a token test.",
        "input_schema": {"type": "object",
                         "properties": {"record_id": {"type": "string"}},
                         "required": ["record_id"]},
    }

many = [make_tool(i) for i in range(50)]
search_tool = {"type": "tool_search_tool_regex_20251119",
               "name": "tool_search_tool_regex"}
deferred = [dict(t, defer_loading=True) for t in many[3:]]   # keep 3 loaded
with_search = [search_tool] + many[:3] + deferred            # ALL 50 are sent

ask = [{"role": "user", "content": "Run crm_action_42 on record R-9."}]
a = client.messages.create(model=MODEL, max_tokens=512, tools=many, messages=ask)
b = client.messages.create(model=MODEL, max_tokens=512, tools=with_search, messages=ask)
print("without search:", a.usage.input_tokens)
print("with search:   ", b.usage.input_tokens)
print([blk.type for blk in b.content])   # expect server_tool_use, tool_search_tool_result, tool_use
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the tool search quick start in [tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool). The quick start uses two hand-written tools; the 50 generated tools and the token comparison are our additions, as is the expected block list in the last line (check it against what you actually get). The quick start omits `import anthropic`.

**What each important part does**

- `make_tool` builds a small client tool with a name, description and schema, as in 2.2. Names are namespaced with a `crm_` prefix, as 2.2 advised.
- `search_tool` is the regex variant. Claude writes `re.search()` patterns against the tool set.
- `deferred` copies each tool and adds `defer_loading: True`. Deferred tools are not loaded up front.
- `with_search` keeps three tools non-deferred. The docs say at least one tool, normally the search tool itself, must stay non-deferred (else a 400 error) and recommend keeping your 3 to 5 most used tools non-deferred. Never defer the search tool itself. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))
- All 50 definitions are still sent in the request. Tool search saves tokens that reach the model, not bytes in your request.
- The two `print` lines are your before-and-after, as in 2.6. The docs say a five-server setup can use about 55k tokens of definitions and that tool search typically cuts this by over 85 percent. That is the docs' figure for a large real setup; your 50 tiny tools will show a smaller absolute saving. Measure it. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

If you run this inside a loop, the discovered tool arrives as a normal `tool_use` block. Run it as in 2.2. A `tool_reference` to a tool that is missing from `tools` gives a 400. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

### Example C — programmatic tool calling definition (learning prototype)

This shows only the first request. The full loop that answers the pause is Example D below.

```python
response = client.messages.create(
    model=MODEL,
    max_tokens=4096,
    messages=[{"role": "user", "content":
        "Query sales data for the West, East, and Central regions, "
        "then tell me which region had the highest revenue"}],
    tools=[
        {"type": "code_execution_20260120", "name": "code_execution"},
        {
            "name": "query_database",
            "description": "Execute a SQL query against the sales database. "
                           "Returns a list of rows as JSON objects.",
            "input_schema": {"type": "object",
                             "properties": {"sql": {"type": "string",
                                                    "description": "SQL query to execute"}},
                             "required": ["sql"]},
            "allowed_callers": ["code_execution_20260120"],
        },
    ],
)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the quick start in [programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling). We changed the model to the `MODEL` constant and wrapped the long strings.

**What to notice**

- `allowed_callers: ["code_execution_20260120"]` says this tool may be called from code in the container, not directly.
- The response stops with `stop_reason: "tool_use"` and a `container` id. The `tool_use` block has `caller` set to `{"type": "code_execution_20260120", "tool_id": "srvtoolu_..."}`. A direct call shows `{"type": "direct"}`.
- You run the tool yourself and return a `tool_result`. While Claude waits, the container id is required, and a pending call times out after about 4 minutes. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))
- How to return the result and container id is shown in Example D and section 3.12.

### Example D — the full programmatic tool calling loop (learning prototype) (added 2026-11, deepening)

```python
import json
import anthropic

client = anthropic.Anthropic()
TOOLS = [
    {"type": "code_execution_20260120", "name": "code_execution"},
    {"name": "query_database",
     "description": "Execute a SQL query against the sales database. Returns a list of rows as JSON objects.",
     "input_schema": {"type": "object",
                      "properties": {"sql": {"type": "string"}}, "required": ["sql"]},
     "allowed_callers": ["code_execution_20260120"]},
]

def run_my_tool(name, tool_input):          # your real code; must return a string
    return json.dumps([{"region": "West", "revenue": 120}])

messages = [{"role": "user", "content": "Query sales data for the West, East, and Central regions, then tell me which region had the highest revenue"}]
container_id = None
for _ in range(10):                          # hard cap on round trips
    kwargs = dict(model="claude-sonnet-5-5", max_tokens=4096, messages=messages, tools=TOOLS)
    if container_id:
        kwargs["container"] = container_id   # required while a programmatic call is pending
    response = client.messages.create(**kwargs)
    if response.container:
        container_id = response.container.id
    messages.append({"role": "assistant", "content": response.content})
    if response.stop_reason == "pause_turn":
        continue
    if response.stop_reason != "tool_use":
        break
    results = [{"type": "tool_result", "tool_use_id": b.id,
                "content": run_my_tool(b.name, b.input)}
               for b in response.content if b.type == "tool_use"]
    messages.append({"role": "user", "content": results})   # ONLY tool_result blocks

print([b.text for b in response.content if b.type == "text"])
```

Not run by the content team — you will run and verify it in the lab.

Assembled from the Step 1, Step 3 and Step 4 rules on [programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling). It is **not** copied from the docs, which show single requests. We added the loop, the cap, the `pause_turn` branch, the container carry-over and a stub tool.

- `container_id` is saved from every response and sent on the next request. Without it, a pending programmatic call is rejected.
- The list comprehension answers only `tool_use` blocks. The `server_tool_use` block that holds Claude's code never gets a result.
- The user message holds nothing but `tool_result` blocks. A text block here would be invalid.
- If Claude's code makes several calls at once, several `tool_use` blocks arrive together. The comprehension returns one `tool_result` for each, in one message.
- Add your own timeout inside `run_my_tool` well under 4 minutes (for example 60 seconds) and return an error string instead of hanging. (Team advice, not from the docs.)

### Example E — reuse a container and download a file (learning prototype) (added 2026-11, deepening)

```python
import anthropic

client = anthropic.Anthropic()
tools = [{"type": "code_execution_20250825", "name": "code_execution"}]

r1 = client.messages.create(
    model="claude-sonnet-5-5", max_tokens=4096, tools=tools,
    messages=[{"role": "user", "content": "Write a random number to /tmp/number.txt"}])

r2 = client.messages.create(
    container=r1.container.id,               # same container: /tmp/number.txt still exists
    model="claude-sonnet-5-5", max_tokens=4096, tools=tools,
    messages=[{"role": "user", "content": "Read /tmp/number.txt and square the number"}])

r3 = client.messages.create(
    model="claude-sonnet-5-5", max_tokens=4096, tools=tools,
    messages=[{"role": "user", "content":
        "Make a matplotlib chart, save it as /tmp/chart.png, then run: "
        'cp /tmp/chart.png "$OUTPUT_DIR/" && ls "$OUTPUT_DIR"'}])

for item in r3.content:
    if item.type == "bash_code_execution_tool_result":
        res = item.content
        if res.type == "bash_code_execution_result":
            for out in res.content:
                meta = client.files.retrieve_metadata(out.file_id)
                client.files.download(out.file_id).write_to_file(meta.filename)
                print("Downloaded:", meta.filename)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the container-reuse and file-download samples on [code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool). Changes: model set to `claude-sonnet-5-5`; added the missing imports; merged the two docs samples into one script; changed the third prompt to include the `cp` to `$OUTPUT_DIR` step that the page's prose advises (the docs sample prompt does not).

- `container=r1.container.id` is the reuse parameter. It is a top-level request field, not inside `tools`.
- Only the top level of `$OUTPUT_DIR` is captured. That is why the prompt asks for the `cp`.
- Each captured file appears as a `file_id` inside `bash_code_execution_result.content`. Treat a missing `file_id` as a normal failure to handle. (Team advice.)
- If a reused container has expired, you get an error. Retry once without `container`.

### Example F — a safe text editor handler (learning prototype) (added 2026-11, deepening)

```python
import pathlib

ROOT = pathlib.Path("./workspace").resolve()

def handle_edit(inp):
    """Return (text, is_error) for one str_replace_based_edit_tool call."""
    path = (ROOT / inp["path"].lstrip("/")).resolve()
    try:
        path.relative_to(ROOT)                       # blocks ../ traversal and symlink escapes
    except ValueError:
        return "Error: Permission denied. Cannot write to file.", True
    cmd = inp["command"]
    if cmd == "view":
        if not path.is_file():
            return "Error: File not found", True
        return path.read_text(), False
    if cmd == "create":
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(inp["file_text"])
        return f"File created at {path.name}", False
    if cmd == "str_replace":
        if not path.is_file():
            return "Error: File not found", True
        text = path.read_text()
        n = text.count(inp["old_str"])
        if n == 0:
            return "Error: No match found for replacement. Please check your text and try again.", True
        if n > 1:
            return f"Error: Found {n} matches for replacement text. Please provide more context to make a unique match.", True
        path.with_name(path.name + ".backup").write_text(text)   # backup before edit
        path.write_text(text.replace(inp["old_str"], inp["new_str"]))
        return "Successfully replaced text at exactly one location.", False
    return f"Error: unsupported command {cmd}", True
```

Not run by the content team — you will run and verify it in the lab.

Written by us from the page's command list, error strings and safety list ([text-editor-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool)). The page's own samples were not copied. The `insert` command is left out to keep it short; add it from the table in section 3.14. The traversal check follows the memory page's `resolve()` and `relative_to()` advice. For each `tool_use` block whose `name` is `str_replace_based_edit_tool`, call `handle_edit` and return a `tool_result`, adding `"is_error": True` when the second value is true.

- The `relative_to` check is the traversal guard. Test it with `../`, absolute paths and symlinks before connecting a model. (The pages do not mention symlinks; canonical resolution is the step that covers them. Team advice.)
- The unique-match rule makes Claude add context instead of editing the wrong place.
- The backup is written before the edit, as the page advises.

### Example G — memory tool with the SDK helper (learning prototype) (added 2026-11, deepening)

```python
import anthropic
from anthropic.tools import BetaLocalFilesystemMemoryTool

client = anthropic.Anthropic()
memory = BetaLocalFilesystemMemoryTool(base_path="./memory")

runner = client.beta.messages.tool_runner(
    model="claude-sonnet-5-5",
    max_tokens=1024,
    messages=[{"role": "user", "content": "Remember that customer Acme Corp prefers email follow-ups."}],
    tools=[memory],
)

final_message = runner.until_done()
print(final_message.content)
```

Not run by the content team — you will run and verify it in the lab.

Taken from the memory page ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)); only the model ID changed (the docs use `claude-opus-5-5`). The helper maps `/memories` to `./memory` and runs the commands for you. The SDK's own example, `examples/memory/basic.py`, was not opened. Writing your own handler is topic 8.2.

### Example H — web search plus web fetch, and a custom tool search result (learning prototype) (added 2026-11, deepening)

```python
import anthropic

client = anthropic.Anthropic()
response = client.messages.create(
    model="claude-sonnet-5-5",
    max_tokens=4096,
    messages=[{"role": "user", "content": "Find recent articles about quantum computing and analyze the most relevant one in detail"}],
    tools=[
        {"type": "web_search_20250305", "name": "web_search", "max_uses": 3},
        {"type": "web_fetch_20250910", "name": "web_fetch", "max_uses": 5,
         "max_content_tokens": 20000, "citations": {"enabled": True}},
    ],
)
print(response.usage)
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the combined search and fetch sample on [web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool). We added the import, changed the model, and added `max_content_tokens` (the value 20000 is ours). Claude searches to find a page, then fetches it. The URL it fetches came from a search result, which is an allowed source. Both tools have a `max_uses` cap, and fetch has a token cap. Read `usage.server_tool_use` for `web_search_requests` and `web_fetch_requests`.

A custom tool search tool answers with this `tool_result` ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool)):

```json
{"type": "tool_result", "tool_use_id": "toolu_your_tool_id",
 "content": [{"type": "tool_reference", "tool_name": "discovered_tool_name"}]}
```

And this definition turns on `response_inclusion` ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool)):

```json
{"tools": [{"type": "web_search_20260318", "name": "web_search", "response_inclusion": "excluded"}]}
```

These two JSON samples are copied from the pages. Not run by the content team — you will run and verify it in the lab.

---

## 6. Real-world use

**Choosing a version.** Use `web_search_20250305` for simple, predictable behaviour. Move to `_20260209` or later when you want dynamic filtering. Dynamic filtering needs code execution, which the API provisions for you; there is no extra code-execution charge beyond tokens when `web_search_20260209` or `web_fetch_20260209` (or later) is in the request. If you include a `code_execution` tool alongside these newer versions, it must be `code_execution_20260120` or later: "the API rejects older code execution versions alongside these web tool versions". So if you upgrade the Example A tools, change `code_execution_20250825` too, or you get a 400. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools), section "Dynamic filtering with code execution") Those newer versions are not ZDR-eligible by default. (ZDR means Zero Data Retention: Anthropic keeps no request data after the response.) Set `"allowed_callers": ["direct"]` to use them with ZDR. Models without programmatic tool calling require `"direct"`. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool), [server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))

**Checking model support.** Read it from the Models API: `capabilities.server_tools.web_search.supported` and `capabilities.server_tools.code_execution.supported`. The top-level `capabilities.code_execution` means programmatic tool calling. ([models overview](https://platform.claude.com/docs/en/models/overview))

**A cost model you can compute.** A request is billed on input tokens (including the `tools` parameter), output tokens and, for server tools, extra usage-based charges. The API also adds a tool-use system prompt: 286 tokens for Claude Sonnet 5.5 with `auto` or `none`. ([overview](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview))

| Tool | Extra charge | Source |
|---|---|---|
| Web search | $10 per 1,000 searches, plus tokens. A search that fails with an error is not billed. | [web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool) |
| Web fetch | None beyond tokens. | [web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool) |
| Code execution | Free when `_20260209`+ web tools are in the request. Otherwise billed by container time: minimum 5 minutes, 1,550 free hours per organization per month, then $0.05 per hour per container. If files are included, time is billed even if the tool is not called. | [code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool) |
| Tool search | Not metered separately. Loaded definitions count as input tokens. | [tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool) |

Model prices in the brief: `claude-sonnet-5-5` is $2 per million input tokens (MTok) and $10 per million output tokens; `claude-haiku-5-5` is from $0.10 and $0.50; `claude-opus-5-5` is $4 and $20. ([models overview](https://platform.claude.com/docs/en/models/overview)) Worked example: 3 searches is 3 / 1000 x $10 = $0.03, before tokens.

**Bounding spend in code.** Use `max_uses` on web search and web fetch. Web fetch has no default limit. Also use `max_content_tokens` on web fetch. ([web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool))

**When to use tool search.** The docs say use it with 10 or more tools, or definitions over 10k tokens. Skip it under 10 tools. Selection accuracy degrades beyond 30 to 50 tools. A search returns up to 5 `tool_reference` blocks by default (`limit` 1 to 10,000). Up to 10,000 deferred tools per request are allowed. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

**Safety.** Web content is untrusted input. The web fetch docs warn of a data-exfiltration risk when untrusted input is mixed with sensitive data. ([web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool)) Team advice, not a docs statement: never put secrets in a conversation that also has web fetch enabled. Prompt injection is covered properly in topic 10.1.

### Production notes for the deeper tools (added 2026-11, deepening)

Items marked "team advice" are our own, not from the docs.

- **Programmatic tool calling.** Measure before you switch. Run the same 20-lookup task with `allowed_callers: ["direct"]` and with `["code_execution_20260120"]`, and compare `usage.input_tokens`. Also run a two-call task. The docs report sequential or tiny workloads can cost more (section 3.12). Add a per-tool timeout under 4 minutes (team advice). Return exactly one `tool_result` per pending call and carry `container` on every request.
- **Container reuse.** Store `container.id` next to your conversation id. If you get the expired-container error, drop the id, retry once, and tell the user earlier files are gone (team advice).
- **Generated files.** Always tell Claude to copy files into `$OUTPUT_DIR` (team advice built on the page's rule). Remember Files API files persist until you delete them, and container data is kept up to 30 days.
- **Text editor and memory handlers.** Build each as a small class with one method per command. Unit-test traversal strings (`../`, `%2e%2e%2f`, absolute paths, symlinks) before you connect a model (team advice). Example F handles only file paths; `view` on a directory, `insert` and `max_characters` truncation are yours to add.
- **Bash tool.** The docs call the allowlist a tripwire, so isolation is the real control. For a lab, use a throwaway container with no network and no secrets (team advice).
- **Web fetch.** Set `max_uses` and `max_content_tokens`, keep `allowed_domains` to docs sites, and never enable it in a session that holds secrets or private data. Use `url_sources` to narrow where URLs may come from.
- **Tool search.** Namespace tools by service and monitor which tools get discovered. A good lab: build 40 to 60 fake tools in 4 namespaces, run regex and BM25 on the same 10 prompts, and record how often the right tool was found and `usage.input_tokens`. The docs give no accuracy comparison, so your numbers are your own small-sample measurement (team advice).
- **Beta features (MCP connector, advisor).** Put them behind a feature flag and keep the header string in one constant, so a header change is a one-line fix (team advice).
- **Dollar spending limit.** Still not found on any page read. Check the Console yourself.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **Code execution has no internet** and you cannot install packages. Pre-installed libraries only. Resources are 1 CPU, 5 GiB RAM, 5 GiB disk. ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))
- **Code execution is not ZDR-eligible.** Container data is retained up to 30 days. ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool)) Do not send data there that your rules forbid keeping.
- **Web fetch** cannot read pages that need JavaScript, and can only fetch URLs already in the conversation. ([web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool))
- **Server tools cannot reach your internal systems.** That is what client tools are for (2.2, and MCP in module 5).
- **Version churn.** Three web search versions and three code execution versions exist. The brief notes they change often. Check the tool reference each time.

**Alternatives**

| Need | Server tool | Alternative |
|---|---|---|
| Fresh web facts | `web_search` | Your own search client tool (you pay that API, you control the results). |
| Run code | `code_execution` | Your own shell or `bash` client tool in your sandbox (you control the environment; you carry the security risk). |
| Many tools | `tool_search` | Fewer, consolidated tools (2.2 advice). Retrieval over tools by your own code. |
| Keep big results out of context | Programmatic tool calling | Trim tool results in your own tool (topic 8.1). |

If you give Claude both `code_execution` and your own shell tool, they do not share state. Tell Claude which to use for what. ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

**When not to use these**

- Under 10 tools: skip tool search. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))
- When the answer is in the prompt already: a search costs money for nothing. (Our judgement.)
- When you cannot accept data leaving your boundary or being retained: check ZDR status first. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))
- Computer use: only in a dedicated, minimal VM, with human confirmation on consequential actions. ([computer-use-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool))

**Added trade-offs (added 2026-11, deepening)**

- **Programmatic tool calling is not always cheaper.** On tau2-bench it cost about 8 percent more, because the calls were few and sequential. Strong fit: fan-out, large results to filter. Weak fit: sequential calls, few small calls. It does not work with `strict: true`, forced `tool_choice`, `disable_parallel_tool_use`, MCP connector tools or the computer use toolsets. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))
- **Two text editors, two machines.** Your `str_replace_based_edit_tool` edits your files and you carry the safety work. The `text_editor_code_execution` sub-tool edits files inside Anthropic's container. They share no state. ([text-editor-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool))
- **Bash tool vs code execution.** Bash runs in your environment with your risk. Code execution runs in Anthropic's sandbox with no internet and 30-day retention. Both together means two environments. ([bash-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool))
- **Web fetch cannot be made fully safe.** The mitigations (disable, `max_uses`, `allowed_domains`, `url_sources`) reduce risk. The page says residual risk remains. Fetch results from code execution, the MCP connector and tool search are not allowed URL sources. ([web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool))
- **Platform gaps.** Only `web_search_20250305` is on Claude Models on Google Cloud (Google managed) and Foundry hosted on Azure; Foundry on Azure supports only `web_fetch_20250910`. Tool search is not on Managed Agents, and on Bedrock it works through InvokeModel, not Converse. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool), [web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool), [tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))
- **Beta tools.** The MCP connector is beta, not ZDR eligible, remote HTTPS only, tool calls only. The advisor tool is beta and bills the advisor at its own rates. ([mcp-connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector), [advisor-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool))
- **Computer use** can act as if actions succeeded without checking. Latency can be too slow for interactive use. ([computer-use-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool))
- **What could not be verified.** No page gives a measured accuracy comparison of regex vs BM25 tool search, or a full dynamic-filtering response JSON. A dollar spending limit was not found.

---

## 8. Common mistakes

**1. Sending a `tool_result` for a `server_tool_use` block**

- *How to spot it:* a 400 error; or your loop builds results for every block that has an `id`.
- *How to fix it:* build results only when `block.type == "tool_use"`. Never answer a `srvtoolu_` id. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools), [tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

**2. Treating `pause_turn` as the end**

- *How to spot it:* the answer is half-finished; the loop exited on a `stop_reason` that was not `tool_use`.
- *How to fix it:* add a `pause_turn` branch that appends the response as an `assistant` message and resends the same `tools`. Cap continuations. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))

**3. Text after the results in a mixed turn**

- *How to spot it:* a 400 saying a `srvtoolu_` id was found without a corresponding result block.
- *How to fix it:* the reply holds only `tool_result` blocks and the same `tools`. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))

**4. Dropping a waiting server tool from `tools` when resuming a paused or mixed turn**

- *How to spot it:* a 400 ending "but no `web_fetch` tool was provided".
- *How to fix it:* send the same `tools` array on every call. After a finished search the docs do not promise a 400, but sending the same tools every time is still the safe practice. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))

**5. Changing assistant content that holds web search results**

- *How to spot it:* a 400 about missing or modified `encrypted_content`.
- *How to fix it:* append `response.content` exactly as received. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))

**6. No cost cap on web search or fetch**

- *How to spot it:* `usage.server_tool_use.web_search_requests` is high, or the bill surprises you. Web fetch has no default limit.
- *How to fix it:* set `max_uses` (and `max_content_tokens` for fetch). Log usage after every call. ([web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool))

**7. Setting both `allowed_domains` and `blocked_domains`**

- *How to spot it:* a 400.
- *How to fix it:* use only one. No scheme, no `*` in the domain. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool), [server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))

**8. Treating a server tool error as an HTTP error**

- *How to spot it:* your `try` / `except` never fires, but the answer says search failed.
- *How to fix it:* look inside the result block for `web_search_tool_result_error` and its `error_code`. Web search errors arrive with HTTP 200. ([web-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool))

**9. Deferring the search tool (so nothing is left non-deferred)**

- *How to spot it:* a 400 "At least one tool must have defer_loading=false. All tools cannot be deferred." The docs say at least one tool, "normally the tool search tool itself", must stay non-deferred. So if the search tool is not deferred, deferring all your own tools is accepted, because the search tool counts as the loaded tool. The 400 appears when the search tool is deferred too.
- *How to fix it:* never defer the search tool, and keep 3 to 5 of your most used tools non-deferred. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

**10. Sending only the tools you want loaded**

- *How to spot it:* a 400 "Tool reference 'unknown_tool' not found in available tools".
- *How to fix it:* send every tool definition on every request. Mark the ones to hide with `defer_loading: true`. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

**11. Putting `cache_control` on a deferred tool**

- *How to spot it:* a 400.
- *How to fix it:* a deferred tool cannot also carry `cache_control`. Remove one of them. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

**12. Reusing an expired container**

- *How to spot it:* an error from code execution after a long gap.
- *How to fix it:* resend without the `container` parameter to get a new one. ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

**13. Trusting `allowed_callers` as a security boundary**

- *How to spot it:* a tool that is only safe when called from code, with no check on direct calls.
- *How to fix it:* handle a direct `tool_use` for any tool you define, and validate the input. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

**14. Mixing secrets and web fetch**

- *How to spot it:* private data in the same conversation that fetches untrusted pages.
- *How to fix it:* keep them apart. The docs warn of exfiltration risk. ([web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool))

### More mistakes (added 2026-11, deepening)

**15. Text after `tool_result` blocks while a programmatic call is pending**

- *How to spot it:* a 400 on the continuation of a programmatic tool calling turn.
- *How to fix it:* the user message holds only `tool_result` blocks, one per pending call. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

**16. No `container` id on a programmatic continuation**

- *How to spot it:* the API rejects the continuation.
- *How to fix it:* save `response.container.id` every turn and send it as `container`. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

**17. Slow tool, 4-minute timeout**

- *How to spot it:* `TimeoutError: Calling tool [...] timed out` in `stderr`, with `return_code` 0, and Claude retrying.
- *How to fix it:* add your own tool timeout and return an error string; split work into smaller chunks. Do not use `expires_at` as your deadline. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

**18. Combining incompatible options with programmatic calling**

- *How to spot it:* 400 `invalid_request_error`, for example `Circular $ref detected`, or a `tool_choice` naming a tool that has no `"direct"` caller.
- *How to fix it:* keep such tools direct-only, remove the recursive `$ref`, drop `strict: true` and `disable_parallel_tool_use`. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

**19. Generated file never returned**

- *How to spot it:* the `content` list in `bash_code_execution_result` is empty.
- *How to fix it:* only top-level files in `$OUTPUT_DIR` are captured. Prompt Claude to `cp` the file there. ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

**20. Losing files after `pause_turn`**

- *How to spot it:* a file written earlier is gone.
- *How to fix it:* send the `container` id back on the continuation. ([code-execution-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool))

**21. Confusing the two timeouts**

- *How to spot it:* you wait for `execution_time_exceeded`, but a long cell returns a normal result with a non-zero `return_code` and `detection_timeout`.
- *How to fix it:* check `return_code` and the status message; keep cells under 90 seconds. ([programmatic-tool-calling](https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling))

**22. Text editor handler that edits the wrong place or escapes the workspace**

- *How to spot it:* a `str_replace` that changes the wrong occurrence, or a path like `../../x` that writes outside your folder.
- *How to fix it:* require exactly one match (return the `Found N matches` error otherwise), resolve the path and check containment, back up first. ([text-editor-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool))

**23. Memory handler without limits**

- *How to spot it:* memory files grow without bound, or a path like `/memories/../../secrets.env` is accepted, or a request deletes `/memories` itself.
- *How to fix it:* canonical-path check, size caps, cap `view` output, reject delete or rename of the root, expire old files. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**24. Trusting a bash allowlist as the security boundary**

- *How to spot it:* a command such as `cat data.txt|grep x` slips past your check.
- *How to fix it:* run bash in a container or VM as a least-privileged user; treat validation as a tripwire only. ([bash-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool))

**25. Sending huge bash output back**

- *How to spot it:* the request is rejected as too large.
- *How to fix it:* the API does not truncate tool results; truncate in your handler. ([bash-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool))

**26. Expecting web fetch to read a URL Claude invented or a JavaScript page**

- *How to spot it:* `url_not_in_prior_context`, `url_not_allowed` or empty content.
- *How to fix it:* put the URL in a user message (not only the system prompt); for JavaScript pages use a different tool. Fetch does not render JavaScript. ([web-fetch-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool))

**27. Combining `code_execution_20250825` with `_20260209`+ web tools**

- *How to spot it:* a 400 when you upgrade a web tool in Example A.
- *How to fix it:* use `code_execution_20260120` or later, or leave code execution out and let the API provision it. ([server-tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools))

**28. Custom tool search returning the wrong block format**

- *How to spot it:* the discovered tool never loads, or a 400 about an unknown tool reference.
- *How to fix it:* return a standard `tool_result` with `tool_reference` content, and define every referenced tool in top-level `tools`. ([tool-search-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool))

**29. Using computer use without isolation**

- *How to spot it:* it runs on a machine with logins or private data.
- *How to fix it:* dedicated VM or container, domain allowlist, human confirmation for consequential actions. ([computer-use-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Pick web search, code execution, your own `get_weather` tool and the memory tool. For each, say which side runs it, what block shows up in the response, and whether your loop sends a `tool_result`. Then say what the loop does on `pause_turn` and why it needs a cap.
2. Your run used 4 web searches on Claude Sonnet 5.5 and used code execution with `web_search_20250305`. Name every cost line you would expect on the bill, say where you read each number, and explain how `max_uses` limits one of them. Say what changes for code execution if you switch to `web_search_20260209`.
3. You have 50 tools and the model picks the wrong ones. Explain how tool search helps, what `defer_loading` does, which tools you keep non-deferred and why, what you still send on every request, and how you would measure that it helped using numbers from 2.6.

**More prompts (added 2026-11, deepening)**

4. Walk through programmatic tool calling for a task with 20 lookups. Say what Claude's code does, what the paused response contains, exactly what your reply must and must not contain, what you carry on every request, what the 4-minute timeout means, and when it would cost more than direct calls.
5. Your agent must edit files and also keep notes across sessions. Say which tools you use, which side runs each, which commands each has, and which safety checks you write for each. Say how a generated chart file gets out of a code execution container.
6. A teammate wants to enable web fetch in a session that holds customer data and also have computer use browse the web. Explain the risks, the controls the docs list for each, and what you would refuse.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Tool use overview — https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- Tool reference — https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference
- Server tools — https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools
- Web search tool — https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
- Web fetch tool — https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool
- Code execution tool — https://platform.claude.com/docs/en/agents-and-tools/tool-use/code-execution-tool
- Tool search tool — https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
- Programmatic tool calling — https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling
- Memory tool — https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
- Text editor tool — https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool
- Computer use tool — https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool
- Bash tool (added 2026-11, deepening) — https://platform.claude.com/docs/en/agents-and-tools/tool-use/bash-tool
- MCP connector (added 2026-11, deepening) — https://platform.claude.com/docs/en/agents-and-tools/mcp-connector
- Advisor tool (added 2026-11, deepening) — https://platform.claude.com/docs/en/agents-and-tools/tool-use/advisor-tool
- Models overview — https://platform.claude.com/docs/en/models/overview
- Anthropic engineering post (beta-era; not used for current facts) — https://www.anthropic.com/engineering/advanced-tool-use
- Python SDK on PyPI (`pip install anthropic`; brief records version 2.14.0, Python 3.10+) — https://pypi.org/project/anthropic/

**Not verified in the brief — check in the lab before relying on it**

- None of the code was run. All samples are adapted from docs.
- How to set a dollar spending limit: not found in any page the brief read. Check the Console and the pricing page yourself, and set a limit if one is offered.
- Example D was assembled by us from the docs' rules, not copied; it has not been run.
- No page gives a measured accuracy comparison of regex vs BM25 tool search, and no full dynamic-filtering response JSON exists on the web search page.
- Advisor: the per-executor model pair table was only partly read. MCP connector: the `mcp_tool_use` / `mcp_tool_result` block shapes and the Authentication section were not read.
- Not opened: the Files API page, the tool-runner page, the tool-search embeddings cookbook, the SDK `examples/memory/basic.py`, the dynamic filtering blog post and the prompt-caching page (so the cache interaction of `defer_loading` beyond the `cache_control` error is not covered).
- Resolved in the deepening: the programmatic tool calling Step 3 and error handling, the `container` parameter, and the text editor and computer use pages.
- Web search must not be disabled by an org admin (https://platform.claude.com/settings/capabilities); if it is, the request fails with a 400. If your account has no credit or web search is off, do the tool search example only.
