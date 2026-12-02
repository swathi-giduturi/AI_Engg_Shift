# 2.8 Cheat sheet: Server-side and built-in tools

**What it is:** Anthropic-made tools you add to `tools` with just a `type` and `name`. Some run on Anthropic's servers (web search, web fetch, code execution, tool search); some run in your app (memory, text editor, computer use). Labels: web search and `server_tool_use` basics are **Established**; tool search, programmatic tool calling, dynamic filtering and `allowed_callers` are **Emerging**; computer use is awareness only. Code samples were "not run by the content team".

**Cost warning:** server tools are billed. Use a small `max_uses` and a cheap model.

## 1. Key terms

| Term | Meaning |
|---|---|
| Client tool | Runs in your app. You return a `tool_result`. Your own tools, `bash`, `text_editor`, `memory`, computer use. |
| Server tool | Runs on Anthropic's side. You send nothing back. `web_search`, `web_fetch`, `code_execution`, `tool_search`. |
| `type` string | Tool name plus a date (the version), e.g. `web_search_20250305`. |
| `server_tool_use` | Response block for a server tool. `id` starts `srvtoolu_`. Result block follows in the same turn. |
| `pause_turn` | Stop reason: long server-side turn paused, "not finished, send it back". |
| Mixed turn | Server tool plus client tool in one parallel group. `stop_reason` is `tool_use`; the server tool has no result yet. |
| `max_uses` | Caps searches per turn. Failed searches count. |
| Container | Sandboxed Linux box for code execution: Python 3.11, 1 CPU, 5 GiB RAM, 5 GiB disk, no internet. |
| `defer_loading` | `true` on a tool: its definition reaches Claude only when tool search finds it. |
| Programmatic tool calling | Claude writes Python in the container that calls your tools; big intermediate results stay out of context. |
| `allowed_callers` | `"direct"` (default) or `"code_execution_20260120"`. Not a security boundary. |
| ZDR | Zero Data Retention: no request data kept after the response. |

## 2. How it works (the loop)

1. Send `tools` = client tools + chosen server tools (e.g. `web_search` with `max_uses`).
2. The API may run server tools in its own loop. You get `server_tool_use` + result blocks already paired. Do nothing.
3. Check `stop_reason`. `end_turn`: exit. `tool_use`: run client tools. `pause_turn`: append response as `assistant`, resend same `tools`, no user message.
4. For `tool_use`, build results only for blocks with `type == "tool_use"`. Never answer a `srvtoolu_` id.
5. Append assistant content unchanged, then a user message holding only `tool_result` blocks.
6. Read `response.usage` every call (`usage.server_tool_use.web_search_requests`, `...code_execution_requests`).
7. Repeat until `end_turn` or a hard cap that counts `pause_turn` continuations too.

Tool search: send search tool + a few loaded tools + the rest with `defer_loading: true` (all definitions still sent) -> Claude gets `server_tool_use` (`tool_search_tool_regex`) -> `tool_search_tool_result` with `tool_references` -> normal client `tool_use` for the found tool -> you run it.

## 3. Syntax and commands

```python
server_tools = [
    {"type": "web_search_20250305", "name": "web_search", "max_uses": 2},
    {"type": "code_execution_20250825", "name": "code_execution"},
]
all_tools = tools + server_tools
```

```python
if response.stop_reason == "pause_turn":
    messages.append({"role": "assistant", "content": response.content})
    continue                      # resend same tools
for block in response.content:
    if block.type == "tool_use":  # NOT server_tool_use
        ...
```

```python
search_tool = {"type": "tool_search_tool_regex_20251119",
               "name": "tool_search_tool_regex"}
deferred = [dict(t, defer_loading=True) for t in many[3:]]   # keep 3 loaded
with_search = [search_tool] + many[:3] + deferred            # ALL are sent
```

```python
tools=[
    {"type": "code_execution_20260120", "name": "code_execution"},
    {"name": "query_database", "description": "...", "input_schema": {...},
     "allowed_callers": ["code_execution_20260120"]},
]
```

```text
Memory:      {"type": "memory_20250818", "name": "memory"}
             commands: view, create, str_replace, insert, delete, rename (under /memories)
Text editor: name str_replace_based_edit_tool, type text_editor_20250728
             commands: view, str_replace, create, insert
Computer:    computer_toolset_20260801
Search errs: web_search_tool_result_error -> error_code (too_many_requests, max_uses_exceeded, query_too_long, unavailable)
Model check: capabilities.server_tools.web_search.supported / .code_execution.supported
```

Web search params: `type`, `name`, `max_uses`, `allowed_domains` or `blocked_domains` (one, not both), `user_location` (`type: approximate`, `city`, `region`, `country`, `timezone`). Web fetch: `max_content_tokens`, `max_uses`.

## 4. Decision rules

- Use `web_search` when you need fresh web facts; not when the answer is already in the prompt.
- Use `web_search_20250305` for simple, predictable behaviour; `_20260209`+ for dynamic filtering (needs code execution, API provisions it; any explicit `code_execution` tool must then be `_20260120`+).
- Use tool search with 10+ tools or definitions over 10k tokens; not under 10 tools.
- Use programmatic tool calling to keep large intermediate results out of context; not on Haiku 4.5 (unsupported).
- Use your own search or shell client tool when you want control over the API, results, logging or environment (you carry the risk); use server tools when you do not.
- Use server tools for the public web and sandboxed code; not for internal systems (use client tools).
- Use `_20260209`+ web tools with ZDR only with `"allowed_callers": ["direct"]`; code execution is not ZDR-eligible.
- Use computer use only in a dedicated minimal VM, with human confirmation on consequential actions.

## 5. Common mistakes (mistake -> fix)

- `tool_result` for a `server_tool_use` block -> build results only when `block.type == "tool_use"`.
- Treating `pause_turn` as the end -> append as `assistant`, resend same `tools`, cap continuations.
- Text after results in a mixed turn -> reply with only `tool_result` blocks plus same `tools`.
- Dropping the waiting server tool from `tools` -> send the same `tools` every request.
- Editing assistant content with search results (`encrypted_content`) -> append `response.content` exactly as received.
- No cost cap -> set `max_uses` (and `max_content_tokens` for fetch); log usage every call.
- Both `allowed_domains` and `blocked_domains` -> use one; no scheme, no `*`, ASCII only.
- Expecting an HTTP error for a search failure -> check the body for `web_search_tool_result_error` (HTTP 200).
- Deferring the search tool / all tools -> keep search tool and 3 to 5 favourites non-deferred.
- Sending only the tools you want loaded -> send every definition; mark hidden ones `defer_loading: true`.
- `cache_control` on a deferred tool -> remove one of them (400).
- Reusing an expired container -> resend without `container` for a new one.
- Trusting `allowed_callers` as security -> validate every direct `tool_use` too.
- Secrets plus web fetch in one conversation -> keep them apart (exfiltration risk).

## 6. Numbers and limits

- Web search: $10 per 1,000 searches plus tokens; failed search not billed (web-search-tool). Example: 3 searches = $0.03 before tokens.
- Web fetch: no extra charge beyond tokens; no default limit (web-fetch-tool).
- Code execution: min 5 minutes billed, 1,550 free hours per org per month, then $0.05/hour/container; free when `_20260209`+ web tools present (code-execution-tool).
- Container: Python 3.11, 5 GiB RAM, 5 GiB disk, 1 CPU, no internet; expires 30 days after creation; checkpointed after about 5 min idle; `_20260521` notes a 90-second limit per Python cell.
- Tool search: regex pattern max 200 chars, BM25 query max 500 chars; 5 results by default (`limit` 1 to 10,000); up to 10,000 deferred tools; accuracy degrades beyond 30 to 50 tools (tool-search-tool). The tool search page states a five-server setup can use about 55k definition tokens and that tool search typically cuts this by over 85 percent; treat it as the docs' figure for a large real setup and measure `usage.input_tokens` before and after. No page compares regex and BM25 accuracy.
- Programmatic call pending result times out after about 4 minutes (programmatic-tool-calling).
- Tool-use system prompt: 286 tokens for Sonnet 5.5 with `auto`/`none` (overview).
- Computer use screenshot: roughly 1,000 to 1,800 input tokens (computer-use-tool).
- Prices (models overview): `claude-sonnet-5-5` $2 in / $10 out per MTok.

## 7. Limits, alternatives and trade-offs

**Limits**
- Code execution has no internet and no package installs; pre-installed libraries only (1 CPU, 5 GiB RAM, 5 GiB disk).
- Code execution is not ZDR-eligible; container data kept up to 30 days. Do not send data there your rules forbid keeping.
- Web fetch cannot read JavaScript-rendered pages and only fetches URLs already in the conversation.
- Server tools cannot reach your internal systems; use client tools.
- Version churn: three web search and three code execution versions exist. Check the tool reference each time.

**Alternatives**

| Need | Server tool | Alternative |
|---|---|---|
| Fresh web facts | `web_search` | Your own search client tool (you pay that API, you control results) |
| Run code | `code_execution` | Your own `bash` client tool in your sandbox (you carry the security risk) |
| Many tools | `tool_search` | Fewer, consolidated tools; your own retrieval over tools |
| Keep big results out of context | Programmatic tool calling | Trim results in your own tool (topic 8.1) |

If you give Claude both `code_execution` and your own shell tool, they share no state. Tell Claude which to use for what.

**When not to use these**
- Under 10 tools: skip tool search.
- Answer already in the prompt: a search costs money for nothing.
- Data must not leave your boundary or be retained: check ZDR status first.
- Computer use: only in a dedicated minimal VM, with human confirmation on consequential actions.

## 8. Interview one-liners

- **Which tools does Claude run?** Server tools (`web_search`, `web_fetch`, `code_execution`, `tool_search`) on Anthropic's side; client tools (yours, `bash`, `text_editor`, `memory`) in your app. Loop: answer only `tool_use`, handle `pause_turn`, send same `tools`.
- **What does web search cost and how do you control it?** $10 per 1,000 searches plus tokens. Use `max_uses`, a request cap incl. continuations, and log `usage` each call. Check the Console; no dollar limit was found in the docs.
- **60 tools, wrong picks, high cost?** Tool search: send all definitions, `defer_loading: true` on most, keep 3 to 5 loaded, never defer the search tool. Measure `usage.input_tokens` before and after.
- **What is `pause_turn`?** The server-side loop paused a long turn. Append content unchanged as `assistant`, resend same `tools`, no user message, cap continuations.
- **Programmatic tool calling, memory, computer use?** PTC: Claude's Python in the container calls your tools, results stay out of context; you still run the tool and validate direct calls. Memory: client side, validate `/memories` paths. Computer use: awareness only; isolated VM, human confirmation, prompt-injection risk.

## 8b. Deepening: key facts (added 2026-11, deepening)

**Programmatic tool calling (PTC)**
- Needs `code_execution_20260120`+ and `allowed_callers: ["code_execution_20260120"]` on the tool. Claude's Python calls your tool as an async function (one dict in, string out).
- Paused response: `stop_reason: "tool_use"`, `tool_use.caller = {"type": "code_execution_20260120", "tool_id": "srvtoolu_..."}`, top-level `container.id`.
- Your reply: user message with ONLY `tool_result` blocks (one per pending call, string or text content), same `tools`, `container` id. Text anywhere = invalid.
- Timeout about 4 min from the call (`TimeoutError` in Claude's `stderr`, `return_code` 0); `expires_at` is not your deadline. Separate 90 s per-cell limit (`detection_timeout`).
- Not supported: `strict: true`, forcing via `tool_choice`, `disable_parallel_tool_use`, MCP connector tools, computer/browser toolsets; recursive `$ref` gives 400 `Circular $ref detected`. Haiku 4.5 unsupported.
- Docs figures: about 38% fewer input tokens on a 75-tool benchmark; tau2-bench about 8% MORE cost; 20-40% typical for 10-49 tools. Measure with and without. Final loop: lesson Example D.

```python
if container_id: kwargs["container"] = container_id
...
results = [{"type": "tool_result", "tool_use_id": b.id, "content": run_my_tool(b.name, b.input)}
           for b in response.content if b.type == "tool_use"]
messages.append({"role": "user", "content": results})   # nothing else
```

**Code execution**
- Reuse: top-level `container=response.container.id` (files in `/tmp` persist; REPL state persists on `_20260120`+). Expires 30 days after creation; expired = error, resend without `container`. After `pause_turn` send the id back or files are lost.
- Sub-tools: `bash_code_execution`, `text_editor_code_execution`. Results: `bash_code_execution_tool_result` (`stdout`, `stderr`, `return_code`, `content` = `file_id` list); errors `unavailable`, `execution_time_exceeded`, `invalid_tool_input`, `too_many_requests`, `output_file_too_large`.
- Files out: only TOP LEVEL of `$OUTPUT_DIR` captured; prompt `cp x "$OUTPUT_DIR/" && ls "$OUTPUT_DIR"`; then `client.files.retrieve_metadata(id)`, `client.files.download(id).write_to_file(name)`. Files in: `client.files.upload`, `{"type": "container_upload", "file_id": ...}`; container time billed even if tool unused.

**Text editor (client)**: `{"type": "text_editor_20250728", "name": "str_replace_based_edit_tool"}`, no `input_schema`. `view` (`path`, `view_range`), `str_replace` (`old_str` must match exactly once), `create` (`file_text`), `insert` (`insert_line`, `insert_text`). Errors with `is_error: true`: `Error: File not found`, `Found N matches ...`, `No match found ...`, `Permission denied`. Validate paths, back up, verify. Tool overhead 974 tokens (Claude 4.7+) / 745 (4.6 and earlier). `undo_edit` only in retired `_20241022`.

**Memory (client)**: commands and params: `view` (path, view_range), `create` (path, file_text), `str_replace` (path, old_str, new_str), `insert` (path, insert_line, insert_text), `delete` (path), `rename` (old_path, new_path). Reject delete/rename of `/memories` itself; canonical-path check (`resolve()` + `relative_to()`), reject `../` and `%2e%2e%2f`; cap sizes and `view` output; expire old files. SDK: `BetaLocalFilesystemMemoryTool` (Python, TS), `BetaAbstractMemoryTool` (Python, C#). Design in 8.2.

**Bash (client)**: `{"type": "bash_20250124", "name": "bash"}`; input `command` or `restart`. One persistent process, sentinel line per command, 30 s deadline with `os.killpg`, truncate output yourself. Allowlist is a tripwire; isolate in container/VM. Overhead 325 tokens (4.7+) / 244.

**Web fetch**: versions `_20250910` basic, `_20260209` dynamic filtering, `_20260309` `use_cache`, `_20260318` `response_inclusion`. Params: `max_uses` (no default), `max_content_tokens`, `citations`, `allowed_domains`/`blocked_domains`, `url_sources` (`user_input`, `client_tool_results`, `server_tool_results`; `all`/`none`/`only`/`except`). URL must come from a user message, client tool result or earlier search/fetch result. Errors in HTTP 200 body: `url_not_in_prior_context`, `url_not_allowed`, `url_not_accessible`, `url_too_long` (over 250), `unsupported_content_type`, `content_too_large`, `max_uses_exceeded`. Tokens: 10 kB page about 2,500; 100 kB about 25,000; 500 kB PDF about 125,000.

**Web search extras**: `response_inclusion` (`_20260318`+): `"excluded"` drops nested pairs only when a completed code execution call consumed them; direct and paused-call results always returned in full. If code makes more searches than `max_uses`, the run ends with an error. No full dynamic-filtering response JSON on the docs page.

**Tool search**: regex = `pattern` (name `tool_search_tool_regex`), BM25 = `query` (name `tool_search_tool_bm25`); both optional `limit`. Custom search tool returns a standard `tool_result` with `[{"type": "tool_reference", "tool_name": "..."}]`; referenced tools must be in `tools`. No-match = empty `tool_references`, not an error. Not on Managed Agents; Bedrock via InvokeModel only.

**MCP connector (beta)**: headers `mcp-client-2026-09-15` / `mcp-client-2025-11-20`; `mcp_servers` (`type: url`, `https://` url, `name`, optional `authorization_token`) + `mcp_toolset` (`default_config`, `configs`, `enabled`, `defer_loading`). Remote HTTPS only, tool calls only, not ZDR.

**Advisor (beta)**: header `advisor-tool-2026-03-01`; `{"type": "advisor_20260301", "name": "advisor", "model": ...}`; advisor billed at its rates; per-call usage in `usage.iterations[]`.

**Computer use (awareness)**: dedicated VM, no sensitive data, domain allowlist, human confirms consequential actions; prompt injection is real even with classifiers; toolset adds about 4,500 input tokens plus screenshots.

**Not verified**: regex vs BM25 accuracy; dollar spending limit; advisor model-pair table (partly read); MCP `mcp_tool_use`/`mcp_tool_result` shapes. Samples not run.

## 9. Links

- Server tools (Essential): https://platform.claude.com/docs/en/agents-and-tools/tool-use/server-tools
- Web search tool (Essential): https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
- Tool search tool (Essential): https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool
