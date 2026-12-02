# 2.8 Interview questions — server-side and built-in tools

Five questions an interviewer may ask for an agent engineering role, plus four senior-level questions added on 2026-11 (questions 6 to 9, at the end). They map to JD lines R2 (build custom tools that connect agents to systems and data) and R7 (cost and performance).

**How to use this file.** Answer each question aloud in under two minutes, or in writing in under 150 words. Do this before you read the notes. Then compare. Where you can, use your own lab and exercise: "in my research agent I ..." is stronger than a general statement.

---

## Question 1 — Which tools does Claude run for you, and which do you run? Why does it matter to your loop?

**A strong answer contains**

- Client tools (your own tools, and Anthropic-schema tools such as `bash`, `text_editor`, `memory`) run in your app. You return a `tool_result`.
- Server tools (`web_search`, `web_fetch`, `code_execution`, `tool_search`) run on Anthropic's side. You see the results in the same turn.
- The block difference: `tool_use` with `toolu_` ids versus `server_tool_use` with `srvtoolu_` ids and a paired result block.
- Loop consequences: build results only for `tool_use` blocks, handle `pause_turn`, and send the same `tools` every time.
- The mixed-turn case and what the reply must hold.

**A common weak answer**

"Web search is built in, so Claude just searches." This hides which side runs it, skips the block types and never mentions `pause_turn` or the rule that you must not answer a server tool block. An interviewer hears someone who has not looked at the response.

---

## Question 2 — What does a web search cost, and how do you keep it under control?

**A strong answer contains**

- $10 per 1,000 searches on top of token costs. A failed search is not billed. Results count as input tokens and are resent on later turns.
- Where to read the numbers: `usage.server_tool_use.web_search_requests` plus `input_tokens` and `output_tokens`. A cost line after every call.
- Controls: `max_uses` (failed searches count), a cap on total requests including `pause_turn` continuations, `max_content_tokens` and `max_uses` for web fetch, a cheaper model for practice.
- Code execution: free hours per organization, then billed by container time; free when `_20260209`+ web tools are in the request.
- Honest limit: no dollar spend limit was found in the docs read, so check the Console.
- When not to search: when the answer is already in the prompt.

**A common weak answer**

"It is cheap." No numbers, no mention of tokens from results, no cap. Or: "I set a budget" without saying how the code enforces anything.

---

## Question 3 — Your agent has 60 tools and picks the wrong ones, and each request is expensive. What do you do?

**A strong answer contains**

- Tool search: add the search tool, send every definition on every request, set `defer_loading: true` on most. Deferred definitions reach Claude only when found.
- Keep 3 to 5 most-used tools loaded; at least one must be loaded; never defer the search tool.
- Regex (patterns, 200 characters) versus BM25 (natural language, 500 characters).
- Measure with 2.6 methods: `usage.input_tokens` before and after, and check the tool choices on a fixed set of tasks.
- Alternatives: fewer, consolidated tools (2.2); your own retrieval over tools. When not to use it: under 10 tools.
- Honest limit: the docs figure of over 85 percent is for a large setup; measure your own.
- `cache_control` cannot go on a deferred tool.

**A common weak answer**

"Just remove tools" or "use a bigger model". Or describing tool search as "only sending the tools Claude needs", which is the 400 error: every definition is still sent.

---

## Question 4 — Claude returns `stop_reason: "pause_turn"`. What is it, and how do you handle it?

**A strong answer contains**

- The API runs server tools in its own loop and may pause a long turn. It means "not finished".
- Append the response content unchanged as an `assistant` message, send again with the same `tools`, add no user message. Send the `container` id if there is one (and say you would check the docs for the exact parameter).
- Cap continuations: a continued turn can pause again, and each request costs money.
- Why unchanged: web search results carry `encrypted_content`; a changed copy gives a 400.
- Contrast with `tool_use` (your tools to run) and the mixed turn.
- A test: a scripted client that returns `pause_turn` and checks the next request. You cannot trigger it on demand with the real API.

**A common weak answer**

"Treat it like end of turn and print what you have", which gives half-finished answers with no error. Or "retry the request", which loses the paused content.

---

## Question 5 — Where would you use programmatic tool calling, memory or computer use, and what are the risks of each?

**A strong answer contains**

- Programmatic tool calling: Claude writes Python in the code execution container that calls your tools, so large intermediate results stay out of Claude's context. Needs `code_execution_20260120` or later and `allowed_callers` on each tool. Your tool is still a client tool; you run it. A pending call times out after about 4 minutes. Haiku 4.5 does not support it.
- `allowed_callers` is not a security boundary: validate direct calls too. Say it is Emerging and the details change often.
- Memory tool: client side. Claude sends commands on `/memories`; your handler runs them; validate every path (path traversal). Built properly in 8.2.
- Computer use: awareness only. Your app runs every action; use a dedicated minimal VM, no sensitive data, domain allowlist, a human confirms consequential actions; prompt injection from pages or images; each screenshot costs roughly 1,000 to 1,800 input tokens.
- Calls out what they have not built themselves.

**A common weak answer**

"Computer use lets the agent do anything on a computer" with no mention of running it in isolation, prompt injection or cost. Or claiming to know programmatic tool calling in detail from a one-line summary. An interviewer will ask you to describe the response, and "I only ran the first request" is a better answer than a bluff.

---

## Added senior-level questions (added 2026-11, deepening)

### Question 6 — Walk me through a programmatic tool calling round trip, and tell me how it fails in production.

**A strong answer contains**

- The five steps: Claude writes Python that calls your tool as an async function; it runs in the code execution sandbox; on a call the API returns `stop_reason: "tool_use"` with a `tool_use` block whose `caller` is `{"type": "code_execution_20260120", "tool_id": "srvtoolu_..."}` and a `container` id; you return results and the code continues; the final output comes back as a `code_execution_tool_result` and `end_turn`.
- The reply rules: the user message holds only `tool_result` blocks (even trailing text is invalid, unlike ordinary client calls), one for every pending call (parallel calls arrive together), the container id, the same `tools`, and string or text content.
- Failure modes: the 4-minute timeout that starts when the code makes the call (so `expires_at` is not your deadline), seen by Claude as a `TimeoutError` in `stderr` and usually retried; the separate 90-second cell limit with `detection_timeout`; your own tool errors returned as plain error text.
- Constraints: no `strict: true`, no forcing it with `tool_choice`, no `disable_parallel_tool_use`, recursive `$ref` fails with `Circular $ref detected`, MCP connector tools cannot be called this way, each call counts toward rate limits.
- Security: `allowed_callers` is not a boundary, so validate direct calls too; tool results are strings that code may process.
- Judgement: it saved about 38 percent on a 75-tool benchmark and cost about 8 percent more on sequential tau2-bench, so you measure before turning it on. Names how you tested the loop: a scripted client, since you cannot trigger a pause on demand.

**A common weak answer**

"Claude calls your tools from code, which is faster and cheaper." No block shapes, no container id, no timeout, and no mention that it can cost more. Or: describing it as server-side tool execution, when your tool still runs in your app.

---

### Question 7 — You are giving an agent the text editor, bash and memory tools. They are client tools. What do you have to build, and what could go wrong?

**A strong answer contains**

- Client side means your app runs every command and returns a `tool_result`. Nothing is sandboxed for you. The text editor has no `input_schema` (it is built into the model), with commands `view`, `str_replace`, `create`, `insert`; memory has six commands under `/memories`; bash has `command` and `restart`.
- Paths: require the prefix or root, resolve to canonical form, check containment with `resolve()` and `relative_to()`, reject `../` and `..\`, watch for `%2e%2e%2f`, and test symlinks. The memory tool must refuse to delete or rename `/memories` itself.
- Edits: exactly one match for `str_replace`, a backup first, verify afterwards, return errors with `is_error: true` and a message that tells Claude what to do next.
- Bash: one persistent process with a sentinel line, a deadline that kills the process group and restarts (and a note that restart loses shell state), run as the least-privileged user in a container or VM, an allowlist not a blocklist, resource limits, logging, secret redaction, truncating large outputs because the API does not.
- The page's own validator is a "tripwire, not an enforcement boundary": isolation is the safety layer.
- Size caps and expiry for memory, a cap on `view` output, and stripping sensitive text before a write.
- The two-environments trap: code execution's own bash and text editor sub-tools run in Anthropic's container with no shared state with yours, so tell Claude which to use for what.
- Token cost of the definitions (for example 974 for the text editor, 325 for bash on the newest models).

**A common weak answer**

"I check the path for `..`." That misses symlinks and encoded forms. Or "bash is safe because I block `rm`". A blocklist is a tripwire, and the answer ignores isolation, timeouts and output size.

---

### Question 8 — Design the threat model for an agent that can fetch web pages, run code and, later, use a computer. It handles some customer data.

**A strong answer contains**

- Separates the three: web fetch (untrusted content in, exfiltration out), code execution (Anthropic's sandbox, no internet, not ZDR eligible, container data kept up to 30 days) and computer use (your environment, your risk).
- Web fetch: the page warns of exfiltration when untrusted input meets sensitive data; the mitigations are to disable the tool, `max_uses`, `allowed_domains` and `url_sources`; residual risk remains, so keep customer data out of any conversation that can fetch. URL rules: only URLs from user messages, client tool results or earlier search or fetch results; errors arrive as HTTP 200 bodies.
- ZDR: `web_search_20250305` and `web_fetch_20250910` are eligible; the `_20260209` and later versions are not by default because dynamic filtering uses code execution, unless `allowed_callers` is `["direct"]`.
- Computer use: the four precautions (dedicated minimal VM or container, no sensitive data such as logins, domain allowlist, human confirmation for consequential actions), prompt injection from pages and images, classifiers that reduce but do not remove it, tell users and get consent.
- Cost as a risk: `max_uses`, `max_content_tokens`, an iteration cap, screenshot tokens, about 4,500 input tokens for the toolset.
- Names what they would test: an attack page, a URL that the agent should not be allowed to fetch, and the human gate.

**A common weak answer**

"Use a system prompt that says to ignore instructions on web pages." A prompt is not a control. The answer has no isolation, no allowlist, no data separation and no mention of retention.

---

### Question 9 — Your tool-search agent sometimes never finds the tool it needs. How do you debug it, and when would you not use tool search at all?

**A strong answer contains**

- Mechanics: every definition still goes in `tools` on every request; `defer_loading: true` hides most from Claude's context; the search returns up to 5 `tool_reference` blocks by default; no match returns an empty `tool_references` array, not an error; an invalid regex comes back as a `tool_search_tool_result_error` (`invalid_tool_input`) inside HTTP 200.
- Debug a miss: print the search `input` (`pattern` or `query`), then test it offline with `re.search(pattern, tool_name, re.IGNORECASE)`; check names, descriptions, argument names and argument descriptions for the task's words; check the `limit`.
- Fixes: task keywords in descriptions, names namespaced by service (`github_`, `slack_`), a system prompt line naming the tool categories, 3 to 5 frequent tools left non-deferred, monitoring which tools get discovered.
- Rules that cause 400s: nothing non-deferred, deferring the search tool, `cache_control` on a deferred tool, a `tool_reference` to a tool missing from `tools`.
- Honesty: the docs give no regex versus BM25 accuracy comparison, so you measure on a fixed task set. A custom embeddings-based search tool is possible; it returns a normal `tool_result` with `tool_reference` content.
- When not to use it: under 10 tools, every tool used on every request, definitions under 100 tokens. It helps most at 10+ tools, over 10k tokens of definitions, or 200+ MCP tools; the docs report about 55k tokens for a five-server setup and over 85 percent saved, and selection accuracy degrading past 30 to 50 tools.

**A common weak answer**

"Make the descriptions longer." No evidence step, no reading of the search input, and no knowledge that a miss is silent. Or: "Tool search only sends the tools you need", which is wrong: all definitions are still sent.
