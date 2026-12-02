# Resource brief: 11.1 Measuring cost and latency per task

Outcome: produce a cost and latency report per task for an agent, broken down by step. Prerequisites: 9.3, 2.6. JD: R6, R7. Brief built 2026-11-25. TOPICS.md "Notes for the content team" has no note naming 11.1. The general note applies: every model call costs a small amount of money.

Reading note: pages were read through WebFetch (processed text). The Agent SDK Python reference was cut off at 100,000 of 165,705 characters; `ResultMessage`, `AssistantMessage` and `ModelUsage` were inside the read part. The streaming page was read in part (SDK examples and event-order section).

## 1. Key facts

1. Latency is defined by Anthropic as "the time it takes for the model to process a prompt and generate an output", influenced by model size, prompt complexity and infrastructure. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
2. Two latency terms on that page. Baseline latency: time for the model to process the prompt and generate the response, not counting input and output tokens per second. Time to first token (TTFT): the page says this metric "measures the time it takes for the model to generate the first token of the response, from when the prompt was sent", and that it is "particularly relevant" with streaming. The page does not say "arrives at the client"; measuring TTFT as first text received by the client is the team's proxy (section 7). https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
3. Fewer prompt and output tokens give a faster response. `max_tokens` is a hard cap on output length; at the cap the API cuts off the response, "perhaps mid-sentence or mid-word". https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
4. The latency page says to first engineer a prompt that works well, then apply latency reduction ("Trying to reduce latency prematurely might prevent you from discovering what top performance looks like"). https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
5. Every non-streaming response carries `usage`. The four token fields that cost depends on: `input_tokens` (tokens after the last cache breakpoint), `cache_creation_input_tokens` (written to cache this request), `cache_read_input_tokens` (read from cache), `output_tokens`. Total input = the three input fields added. https://platform.claude.com/docs/en/build-with-claude/prompt-caching (re-read 2026-11-26: that page defines the three input fields and the total-input formula; it does not define `output_tokens` or say "non-streaming", so those two points rest on the 2.6 brief and plain meaning)
6. Per-token prices are quoted per MTok (million tokens). Sonnet 5.5: base input $2, 5m cache write $2.50, 1h cache write $4, cache hit $0.10, output $10. Haiku 5.5 (prompts up to 100,000 tokens): $0.10 / $0.125 / $0.20 / $0.01 / $0.50; over 100,000 tokens: $0.50 / $0.625 / $1 / $0.05 / $2.50. Haiku 4.5: $1 / $1.25 / $2 / $0.10 / $5. Opus 5.5: $4 / $5 / $8 / $0.20 / $20. https://platform.claude.com/docs/en/about-claude/pricing
7. Cache multipliers on base input: 5-minute write 1.25x, 1-hour write 2x, read 0.1x on most models. Opus 5.5 and Sonnet 5.5 reads are 0.05x. A 5-minute cache pays off after one read, a 1-hour cache after two. https://platform.claude.com/docs/en/about-claude/pricing
8. Haiku 5.5 is priced by prompt length. A request's prompt length counts all input tokens including cache reads and writes, and each request is priced on its own. https://platform.claude.com/docs/en/about-claude/pricing
9. Tool use adds input tokens: the `tools` parameter (names, descriptions, schemas), `tool_use` blocks and `tool_result` blocks, plus a hidden tool-use system prompt (286 tokens for Sonnet 5.5, Opus 5.5 and Haiku 5.5 with `auto` or `none`; 496 for Haiku 4.5; 0 if no `tools` and tool choice `none`). Client-side tools cost the same as any request; server-side tools may add per-use charges (web search $10 per 1,000 searches). https://platform.claude.com/docs/en/about-claude/pricing
10. Claude 4.7 and later models use a tokenizer that produces about 30% more tokens for the same text, so recount per model. https://platform.claude.com/docs/en/about-claude/pricing
11. Batch API gives a 50 percent discount on input and output (Sonnet 5.5 batch: $1 in, $5 out per MTok). Caching and batch discounts stack. https://platform.claude.com/docs/en/about-claude/pricing
12. Streaming events arrive in this order: one `message_start`, then content blocks (each: `content_block_start`, zero or more `content_block_delta`, `content_block_stop`), then one or more `message_delta`, then `message_stop`. `ping` events may appear anywhere. https://platform.claude.com/docs/en/build-with-claude/streaming
13. Token counts in the `usage` field of a `message_delta` event are cumulative. https://platform.claude.com/docs/en/build-with-claude/streaming
14. Python SDK streaming helper: `with client.messages.stream(...) as stream:`; `stream.text_stream` yields text; `stream.get_final_message()` returns the complete `Message`, identical to what `client.messages.create()` returns. https://platform.claude.com/docs/en/build-with-claude/streaming
15. Agent SDK scope words: a `query()` call is one invocation and produces one `result` message at the end (in streaming input mode, one per turn). A step is one request/response cycle inside a `query()` call. A session is a series of `query()` calls linked by `resume`. https://code.claude.com/docs/en/agent-sdk/cost-tracking
16. `total_cost_usd` and `costUSD` are client-side estimates computed from a price table bundled at build time, not authoritative billing. They can drift when pricing changes, the SDK version does not recognise a model, or billing rules apply that the client cannot model. The page says: "Don't bill end users or trigger financial decisions from these fields." https://code.claude.com/docs/en/agent-sdk/cost-tracking
17. Python per-step data: each `AssistantMessage` has `usage` (dict, same keys as `ResultMessage.usage`) and `message_id`. Messages from one turn (parallel tool calls) share the same `message_id` and identical usage, so deduplicate by ID to avoid double-counting. https://code.claude.com/docs/en/agent-sdk/cost-tracking and https://code.claude.com/docs/en/agent-sdk/python
18. Per-step `output_tokens` on assistant messages is a placeholder (the count at `message_start`). Read output tokens from the result message's `usage` or `model_usage`. Per-step input and cache token values (deduplicated) are accurate. https://code.claude.com/docs/en/agent-sdk/cost-tracking
19. Result-level fields and subagents: `usage` excludes subagent activity (undercounts when nesting occurs); `total_cost_usd` includes it; `model_usage` includes it, broken down by model. The page advises `model_usage` for whole-tree accounting. https://code.claude.com/docs/en/agent-sdk/cost-tracking
20. `ResultMessage` fields a report needs: `subtype`, `duration_ms`, `duration_api_ms`, `is_error`, `num_turns`, `total_cost_usd` (`float | None`), `usage` (`dict | None`), `model_usage` (`dict[str, ModelUsage] | None`), `stop_reason`. The page lists `duration_ms` and `duration_api_ms` but, in the part read, does not define them. https://code.claude.com/docs/en/agent-sdk/python
21. `ModelUsage` keys (camelCase, passed through from the CLI): `inputTokens`, `outputTokens`, `cacheReadInputTokens`, `cacheCreationInputTokens`, `webSearchRequests`, `thinkingTokens`, `costUSD`, `contextWindow`, `maxOutputTokens`, `canonicalModel`, `provider`, `costBasis`. `costBasis` is `list` (list price), `managed` (a `modelPricing` table) or `unknown` (neither matched); it needs Claude Code v2.1.246 or later. https://code.claude.com/docs/en/agent-sdk/python and https://code.claude.com/docs/en/agent-sdk/cost-tracking
22. Failed runs still cost money. Both success and error results carry `usage` and `total_cost_usd`; read them from every result, whatever the `subtype`. On `error_max_budget_usd`, `usage` leaves out the response that crossed the budget while `total_cost_usd` and `model_usage` include it. After a session crash, `error_during_execution` may carry zeroed cost fields. https://code.claude.com/docs/en/agent-sdk/cost-tracking
23. A single-shot `query()` raises after yielding an error result; connection or process failures yield no result message. Wrap the loop in try/except. https://code.claude.com/docs/en/agent-sdk/cost-tracking
24. Combining calls: independent `query()` calls each report only their own cost, so add them. Calls that resume the same session already include the session's earlier spend; read the latest result and do not sum. https://code.claude.com/docs/en/agent-sdk/cost-tracking
25. The Agent SDK uses prompt caching automatically; track `cache_creation_input_tokens` and `cache_read_input_tokens` separately from `input_tokens`. In Python they are keys in `ResultMessage.usage`, for example `message.usage.get("cache_read_input_tokens", 0)`. https://code.claude.com/docs/en/agent-sdk/cost-tracking
26. `max_budget_usd` counts only the call's own spend: totals restored from a resumed session don't count, and a `/clear` starts the budget over. https://code.claude.com/docs/en/agent-sdk/cost-tracking and https://code.claude.com/docs/en/agent-sdk/python. The Python reference option description reads: "Stop the query when the client-side cost estimate reaches this USD value. The estimate can pass this value, so leave headroom." (default `None`, type `float | None`). That quoted sentence is on the Python reference page only. https://code.claude.com/docs/en/agent-sdk/python
27. The Anthropic cookbook has a latency-optimization notebook that "builds a latency eval for a sample agent, applies one technique at a time, and checks that output quality stays above a threshold" (described on the latency page; the notebook itself was not opened). https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
28. Fast mode gives "up to 2.5x higher output tokens per second at premium pricing" on listed models (Opus 5.5 fast: $8 input, $40 output per MTok); not available with the Batch API. https://platform.claude.com/docs/en/about-claude/pricing
87. (added 2026-12-01, fix) Per-step example and subagent filter: the cost-tracking page's per-step example "accumulates input tokens across all steps, counting each unique main-loop message ID only once and skipping subagent messages". Its TypeScript code filters with `message.type === "assistant" && !message.parent_tool_use_id` before the dedupe by `message.message.id`, and it reads the output total from the result message, "which covers the main loop". The page shows the filter only in TypeScript. On the Python reference page, `AssistantMessage` is a dataclass with `parent_tool_use_id: str | None = None` (field table: "Tool use ID if this is a nested response"), alongside `usage: dict[str, Any] | None`, `message_id: str | None` and `model: str`. So the Python filter is `message.parent_tool_use_id is None` (our translation of the TS test; the cost-tracking page has no Python version of it). Without the filter, subagent steps mix into main-loop rows while result `usage` counts only the main loop (fact 19). https://code.claude.com/docs/en/agent-sdk/cost-tracking and https://code.claude.com/docs/en/agent-sdk/python

### 1a. Reconciling estimates with billing: Usage and Cost APIs (added 2026-11, deepening)

Read 2026-11-27. The legacy page redirected to the `manage-claude` URL.

29. Two API generations. Legacy "Usage and Cost API": `GET /v1/organizations/usage_report/messages` and `GET /v1/organizations/cost_report`; the page says it "remains supported" and that new integrations should use the Usage and Cost Analytics API. https://platform.claude.com/docs/en/manage-claude/usage-cost-api
30. Purpose stated on the legacy page: "Cost reconciliation: Match internal records with Anthropic billing for finance and accounting teams". Data is "similar to" the Console Usage and Cost pages. https://platform.claude.com/docs/en/manage-claude/usage-cost-api
31. Auth: an Admin API key (`sk-ant-admin01-...`), an OAuth token with `org:admin` scope, or a personal/service-account key not scoped to a workspace. "Workspace API keys don't work." The Admin API is not available to claude.ai Team plan orgs or to individual Console accounts (an individual account must first create an organization). Header used in samples: `x-api-key: $ANTHROPIC_ADMIN_KEY`. https://platform.claude.com/docs/en/manage-claude/usage-cost-api
32. Legacy usage endpoint: buckets `1m`, `1h`, `1d` (`bucket_width`); max buckets 1,440 / 168 / 31; filters `api_key_ids[]`, `workspace_ids[]`, `models[]`, `service_tiers[]`, `context_window[]`, `inference_geos[]`, `speeds[]`; `group_by[]` includes `model`, `speed`, `inference_geo`. Pagination: `has_more`, `next_page`, `page` parameter. https://platform.claude.com/docs/en/manage-claude/usage-cost-api
33. Legacy cost endpoint: daily (`1d`) only; USD as decimal strings in cents; `group_by[]=workspace_id` and `description`. Code execution cost appears there under "Code Execution Usage" and is not in the usage endpoint. Priority Tier costs are NOT in the cost endpoint (use usage endpoint, `service_tier` = `priority`). https://platform.claude.com/docs/en/manage-claude/usage-cost-api
34. Freshness (LEGACY endpoint only; for the Analytics API see fact 92, and note the Analytics migration table says "about 30 minutes" for legacy, unresolved): data "typically appears within 5 minutes of API request completion, though delays might occasionally be longer"; polling once per minute is supported for sustained use. Playground usage has `api_key_id` null; on the LEGACY API the default workspace has `workspace_id` null (legacy API only; the Analytics API returns the default workspace's real `wrkspc_` ID, see fact 94). https://platform.claude.com/docs/en/manage-claude/usage-cost-api (the migration table on the Analytics page confirms the legacy `workspace_id: null` behaviour: https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api)
35. Newer API (beta): `GET /v1/organizations/analytics/usage` (tokens, requests) and `GET /v1/organizations/analytics/cost` (USD). Needs headers `anthropic-beta: analytics-usage-cost-2026-08-24` and `anthropic-version`. Parameters: `starting_at`, `ending_at`, `time_bucket_width` (`1m`, `1h`, `1d`), `group_by[]` (up to five), `order_by`, `limit`; filters in bracket form (up to 100 values; same filter = OR, different filters = AND). Dimensions are null unless grouped. https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api
36. Usage row `usage` fields: `uncached_input_tokens`, `cache_creation` (`ephemeral_1h_input_tokens`, `ephemeral_5m_input_tokens`), `cache_read_input_tokens`, `output_tokens`, `total_tokens`, `server_tool_use.web_search_requests`, `requests`. Response also has `data_refreshed_at`. https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api
37. Python SDK call: `client.beta.organization.analytics.usage.list(starting_at=..., ending_at=..., time_bucket_width="1d", group_by=["model"], limit=10)`; each row has `row.group.model` and `row.usage.total_tokens`. Paging, `total_tokens` meaning and the 31-day window limit: see fact 93. https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api
92. (added 2026-12-01, fix; label updated: verified on the Analytics page, re-opened 2026-12-01) Analytics API freshness, section "Data freshness" of the Analytics page: "Data typically refreshes within 4 hours of the underlying usage and can take up to 24 hours. Values can change later, and there's no fixed date after which a month's values are final." The same page's migration table gives legacy usage data as "typically appears within about 30 minutes". Legacy page (read 2026-11-27, fact 34) says "within 5 minutes". The 5-versus-30-minute difference is NOT settled: the legacy page was not re-opened in this pass. Rule for the lesson: for `analytics/usage` compare only a window that ended at least 24 hours ago, check `data_refreshed_at` is later than the window end, and expect values to change later; for the legacy endpoint quote both figures and wait the longer. https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api and https://platform.claude.com/docs/en/manage-claude/usage-cost-api
93. (added 2026-12-01, fix; label updated: verified on the Analytics page, re-opened 2026-12-01, matches word for word) Analytics API paging, total and window limit: "The SDK and the `ant` CLI send both headers for you and fetch the remaining pages as you read the results, so `limit` sets only the page size" (1 to 1,000, default 20). The docs sample row has 1,284,500 uncached + 215,300 cache-creation + 3,200,000 cache-read + 891,000 output = 5,590,800 `total_tokens`, so the total includes cache tokens and output. A request may span at most 31 days (24 hours with `1m` buckets). https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api
94. (added 2026-12-01, fix; Analytics page re-opened 2026-12-01) Default workspace and Enterprise nulls. FAQ "How is the default workspace represented?": "A Claude Console organization's default workspace has its own `wrkspc_` ID, like every other workspace. Rows for the default workspace have that ID in `workspace_id`, and you can filter on it with `workspace_ids[]`." List Workspaces leaves the default out unless `include_default=true`; Get Workspace returns `"name": "Default"` for it. The migration table row: legacy `workspace_id: null` for the default workspace becomes "The default workspace's real `workspace_id`". For Claude Enterprise orgs: "The Usage and Cost Analytics API returns `null` for `workspace_id` and `api_key_id`". Also: a dimension that does not apply to your organization is `null` on every row and its filter matches nothing; `api_key_id` applies only to Console orgs. https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api
95. (added 2026-12-01, fix) Org-wide totals include other traffic. The Analytics API reports usage "for your organization", with no filter it sums every key, workspace and user. The page's Enterprise migration bullet says: "`/v1/organizations/usage_report/messages` leaves out usage from some Claude products, such as Cowork, text chats in Claude, and Claude Code in the terminal. The Usage and Cost Analytics API counts that usage, so its totals can be higher." (The sentence sits in the Enterprise migration notes; it still shows that the Analytics totals can include non-API-key products.) To compare with your own agent's log, filter with `api_key_ids[]` or `workspace_ids[]` (both documented filters; `api_key_id` is Console orgs only; `api_key_ids[]=apikey_...` matches every request that key authenticated; example on the page: `workspace_ids[]=wrkspc_...&api_key_ids[]=apikey_...`; Python: `workspace_ids=[...]`, `api_key_ids=[...]`). That the unfiltered gap is "most likely other traffic" is our conclusion (section 7). https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api
96. (added 2026-12-01, fix) Null model rows. "A grouped dimension is also `null` on rows that have no value for it, such as `model` on code execution usage." Migration table: "Code execution appears as usage rows with `model: null`; adds `requests` on both endpoints and `total_tokens` on usage rows". So grouping by `model` can return `row.group.model` as `None`. https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api
97. (added 2026-12-01, fix) Other Analytics details re-read: `order_by` for usage accepts `total_tokens` (default), `output_tokens`, `uncached_input_tokens`, `requests`, `time`; `ending_at` required with `time_bucket_width`; a request can span at most 31 days; `starting_at` must be on or after January 1, 2026 and within the last 365 days; `data_refreshed_at` is `null` and `data` empty when no data exists for the range. https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api
38. Reconciliation caveat (from the Agent SDK page, not the Admin pages): `total_cost_usd`/`costUSD` are "client-side estimates, not authoritative billing data"; for authoritative billing the page points to "Manage costs for your organization" (code.claude.com/docs/en/costs.md, not opened). https://code.claude.com/docs/en/agent-sdk/cost-tracking

85. (added 2026-12-01, fix) Console export route, from the Anthropic help article "Cost and usage reporting in the Console" (opened 2026-12-01). Usage page (platform.claude.com/usage): data by model, date/time and API key; a chart of input and output tokens with totals; filters workspace, model, month and API key; daily by default, with "hour and minute granularity" when you click chart bars; export is CSV only, through the export button. Cost page (platform.claude.com/cost): cost for one model or all models, daily cost chart and total for the period (total includes "web search and code execution costs"); filters workspace, model and month (no API key filter listed); daily chart and monthly breakdown; export is CSV only, through the export button. Visible to Developer, Billing and Admin roles. The article says it is "not possible to break down usage or cost by individual users." The CSV column names were not shown in the article and were not verified. https://support.claude.com/en/articles/9534590-cost-and-usage-reporting-in-the-console
86. (added 2026-12-01, fix) The cost-tracking page links to "Manage costs for your organization" (https://code.claude.com/docs/en/costs.md#manage-costs-for-your-organization) for authoritative billing. Opening that page timed out on 2026-12-01 (costs.md and costs), so it is still unread (see section 8). https://code.claude.com/docs/en/agent-sdk/cost-tracking

### 1b. Cost attribution by tenant, user or feature (added 2026-11, deepening)

39. The Analytics API `group_by[]` dimensions seen in the response sample: `product`, `model`, `context_window`, `inference_geo`, `speed`, `slack_channel_id`, `claude_tag_category`, `claude_tag_user_id`, `rbac_group_id`, `workspace_id`, `service_tier`, `user_profile_id`, `agent_id`, `environment_id`, `deployment_id`, `session_id`, `actor`, `actor_type`, `api_key_id`. Some apply only to Console orgs (`api_key_id`) or Enterprise orgs (`slack_channel_id`). There is no per-"feature" or per-"tenant" dimension in this list. https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api
40. `actor` = who a request is attributed to: a user, service account, federated cloud identity, or the API key itself. Personal and service-account keys act as the identity they are linked to. Requests with a Workload Identity Federation token have `api_key_id: null` and the `actor` is the service account. `api_key_ids[]` and `actor_ids[]` filters answer different questions. https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api
41. Workspaces carry their own spend and rate limits; "If not set, workspace limits match the organization's limit." Workspace limits are set per limiter type (RPM, ITPM, OTPM). The response header `anthropic-workspace-id` gives the workspace a request counted against. https://platform.claude.com/docs/en/api/rate-limits
42. Per-user Claude Code cost: Analytics API cost endpoint with `products[]=claude_code&group_by[]=actor`; cost by key: group by `api_key_id`. The FAQ question "How do I get per-user cost for Claude Code?" on the Analytics page answers: "Call the cost endpoint with `products[]=claude_code&group_by[]=actor`." Console orgs can also use the Claude Code Analytics API (https://platform.claude.com/docs/en/manage-claude/claude-code-analytics-api, link only, not opened). https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api (FAQ, re-opened 2026-12-01). The legacy usage-cost-api FAQ was not re-opened, so it is no longer cited for this fact.
43. Claude Code OTel `claude_code.cost.usage` attributes include `model`, `query_source`, `speed`, `effort`, `agent.name`, `skill.name`, `plugin.name`, `mcp_server.name`, `mcp_tool.name`; standard attributes include `session.id`, `organization.id`, `user.account_uuid`, `user.id`, `terminal.type`. https://code.claude.com/docs/en/monitoring-usage (first 100,000 of 183,752 characters read)

### 1c. Pre-flight estimation with count_tokens (added 2026-11, deepening)

44. Endpoint `POST /v1/messages/count_tokens`; Python `client.messages.count_tokens(model=..., system=..., messages=[...])` returns an object with `input_tokens` (docs output: `{ "input_tokens": 14 }`). Accepts the same inputs as message creation: system prompts, tools, images, PDFs, thinking. https://platform.claude.com/docs/en/build-with-claude/token-counting
45. Free to use; limited by its own RPM per tier (Start 5,000, Build 10,000, Scale 20,000), and "Token counting and message creation have separate and independent rate limits." https://platform.claude.com/docs/en/build-with-claude/token-counting
46. The count is "an **estimate**"; may differ by a small amount; may include system-added tokens, and "You are not billed for system-added tokens". https://platform.claude.com/docs/en/build-with-claude/token-counting
47. Returns `invalid_request_error` for server tools (web search, web fetch, code execution, tool search; the advisor tool is the exception), the MCP connector, and `image`/`document` blocks with `url` or `file` source (send base64). So a pre-flight count cannot price a request that uses server tools. https://platform.claude.com/docs/en/build-with-claude/token-counting
48. Token counting does not use prompt caching, even if `cache_control` blocks are present; caching happens only at message creation. So a pre-flight count cannot predict cache reads. https://platform.claude.com/docs/en/build-with-claude/token-counting
49. The endpoint counts under the tokenizer of the `model` you pass; to compare models, count the same request once per model and compare `input_tokens`. Do not reuse counts across models. https://platform.claude.com/docs/en/build-with-claude/token-counting
50. Thinking: thinking blocks from earlier assistant turns count as input on models that keep all prior turns, and are stripped (not counted) on models that keep only the last turn; current-turn thinking counts. https://platform.claude.com/docs/en/build-with-claude/token-counting

### 1d. Thinking-token accounting (added 2026-11, deepening)

51. Thinking tokens are "billed as output tokens". Thinking blocks of prior assistant turns that stay in context are billed as input tokens (all prior turns on keep-all models, last turn only elsewhere). https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
52. Billing is the same whether `display` is `"summarized"` or `"omitted"`; the billed output count is the full thinking Claude generated, not the visible summary: "The billed output token count does **not** match the visible token count in the response." Summary generation has no charge. https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
53. Field `usage.output_tokens_details.thinking_tokens` gives billed output tokens spent on reasoning; always less than or equal to `output_tokens`; `output_tokens` "remains the inclusive, authoritative total used for billing"; the breakdown is "read-only ... for observability". When streaming, it appears only on the final `message_delta` event. Example: `output_tokens: 348`, `thinking_tokens: 312`. https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost (also https://platform.claude.com/docs/en/build-with-claude/extended-thinking)
54. Agent SDK side: `ModelUsage.thinkingTokens` "is already counted in `outputTokens`" (do not add them). Python `ThinkingConfig` variants: `{"type": "adaptive"}`, `{"type": "enabled", "budget_tokens": N}`, `{"type": "disabled"}`; `display` is `"summarized"` or `"omitted"`; on Claude Opus 4.7 and later the API default display is `"omitted"`. https://code.claude.com/docs/en/agent-sdk/python (page cut off at 100,000 of 165,705 characters)
55. Cost controls for thinking: `max_tokens` is a hard cap on thinking plus text for that request; in a tool loop each request has its own `max_tokens`, "so it doesn't bound the whole turn's spend"; `effort` (`output_config.effort`: `max`, `xhigh`, `high`, `medium`, `low`) is soft guidance. Default effort is `medium` on Opus 5.5 and Haiku 5.5, `high` on most others. https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
56. In a tool loop, "the first request after new user input typically carries most of the reasoning, and follow-up requests that only process tool results can skip thinking". Changing effort between requests can invalidate cache breakpoints (the docs' example shows `cache_creation_input_tokens=3546, cache_read_input_tokens=0` after switching `medium` to `low`). https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost
57. Extended thinking with `budget_tokens` is legacy; models 4.7 and later (for example Opus 5.5, Sonnet 5.5, Haiku 5.5) return a 400 error for `type: "enabled"`. https://platform.claude.com/docs/en/build-with-claude/extended-thinking

### 1e. Throughput (OTPS), TTFT and fast mode (added 2026-11, deepening)

58. Fast mode: `speed: "fast"` on the request gives "up to 2.5x higher output tokens per second at premium pricing"; "Speed benefits are focused on output tokens per second (OTPS), not time to first token (TTFT)"; most visible with streaming. Same model, "no change to intelligence or capabilities". https://platform.claude.com/docs/en/build-with-claude/fast-mode
59. Fast mode models (page re-opened 2026-12-01): Claude Fable 5.2, Claude Mythos 5.2, Claude Opus 5.5 (available); Claude Opus 5 (research preview; access via account manager or waitlist). Claude Opus 4.8 is no longer listed (an earlier read on 2026-11-27 showed it deprecated with removal 2026-11-30; treat it as removed, the current page does not mention it). The "Required beta headers" table lists `fast-mode-2026-02-01` for Claude Opus 5 only. Prices per MTok: Opus 5.5 $8 in / $40 out; Opus 5 $10 / $50; Fable 5.2 and Mythos 5.2 $16 / $80. Caching and data-residency multipliers stack on top. Fast mode also has its own ramp limits: "After a sharp increase in fast mode usage, requests can return a `429` error even while you're under your fast mode rate limit." https://platform.claude.com/docs/en/build-with-claude/fast-mode
60. Fast mode has its own rate limit and headers `anthropic-fast-input-tokens-limit/-remaining/-reset` and `anthropic-fast-output-tokens-limit/-remaining/-reset`. Exceeding it gives 429 with `retry-after`. Exact page sentence (re-opened 2026-12-01, section "Checking which speed was used"): "A request that exceeds fast mode's rate limits, ramp limits, or capacity returns a `429` or `529` error." So a load test must count 529 (capacity) separately from 429 (limits). The SDK retries fast-mode 429 up to two times by default. Falling back to standard speed causes a prompt-cache miss ("Requests at different speeds do not share cached prefixes"). Not available with the Batch API or a Priority Tier commitment. https://platform.claude.com/docs/en/build-with-claude/fast-mode
61. `usage.speed` on the response is `"fast"` or `"standard"`; record it per call so cost rows use the right price. The Python sample on the fast-mode page (section "Checking which speed was used", re-opened 2026-12-01) reads it as `response.usage.speed` with the comment `# "fast" or "standard"`, so the Python attribute path for `speed` is documented. Usage API can group/filter by `speed`. https://platform.claude.com/docs/en/build-with-claude/fast-mode and https://platform.claude.com/docs/en/manage-claude/usage-cost-api
62. Batch API: "most batches finishing in less than 1 hour while reducing costs by 50 percent and increasing throughput"; asynchronous, so unsuitable when you need a per-task latency number for an interactive agent. Web search through batches is priced the same as regular requests. https://platform.claude.com/docs/en/build-with-claude/batch-processing (preview text and tool page; the page was large and only its opening was read) and https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
63. Claude Code trace span `claude_code.llm_request` carries `ttft_ms`, `duration_ms`, token counts and `stop_reason`; the `claude_code.api_request` log event has `duration_ms` but "no `ttft` attribute". Spans: `claude_code.interaction` (root per user prompt), `claude_code.llm_request`, `claude_code.tool` (children `claude_code.tool.blocked_on_user`, `claude_code.tool.execution`). Tracing is beta: needs `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`, `OTEL_TRACES_EXPORTER=otlp`. This is the only official per-request TTFT inside a multi-step agent run found. https://code.claude.com/docs/en/monitoring-usage
64. OTel GenAI conventions (status "Development") define `gen_ai.server.time_to_first_token` (histogram, `s`: time the model server takes to generate the first token of a successful response) and `gen_ai.server.time_per_output_token` (histogram, `s`: average time per output token after the first, decode phase). https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/gen-ai-metrics.md

### 1f. Latency under concurrency and load (added 2026-11, deepening)

65. Rate limits are measured in RPM, ITPM and OTPM per model class; exceeding any gives a 429 naming the limit, with a `retry-after` header (seconds) when present. The spend-cap 429 has no `retry-after` and has `error.details.error_code` `enforced_spend_limit_reached`; retrying fails until access resumes. https://platform.claude.com/docs/en/api/rate-limits
66. The API uses a token bucket (capacity "continuously replenished ... rather than being reset at fixed intervals"); "a rate of 60 requests per minute (RPM) might be enforced as 1 request per second", so short bursts can trigger 429s. https://platform.claude.com/docs/en/api/rate-limits
67. Cache-aware ITPM: `input_tokens` and `cache_creation_input_tokens` count toward ITPM; `cache_read_input_tokens` do not. OTPM counts actual output tokens as produced; `max_tokens` does not factor in. https://platform.claude.com/docs/en/api/rate-limits
68. Ramp limits: after a sharp usage increase a 429 can occur while under ITPM/OTPM; `error.details.error_code` is `ramp_limit_exceeded`; advice: wait `retry-after`, then raise traffic by at most one step per minute; start bulk jobs at a low rate. Batches are not subject to ramp limits. https://platform.claude.com/docs/en/api/rate-limits
69. Response headers: `anthropic-ratelimit-requests-limit/-remaining/-reset`, `anthropic-ratelimit-tokens-*`, `anthropic-ratelimit-input-tokens-*`, `anthropic-ratelimit-output-tokens-*`, `retry-after`, `anthropic-workspace-id`. Example Start-tier limits for Sonnet 5.5: 4,000 RPM, 2,000,000 ITPM, 400,000 OTPM (as read 2026-11-27). https://platform.claude.com/docs/en/api/rate-limits
70. The docs give no latency-versus-concurrency numbers. Anthropic's pages describe limits and 429 behaviour only (see section 8).

### 1g. `usage.server_tool_use` on the raw API (added 2026-11, deepening)

71. Raw response `usage` for web search carries `server_tool_use: { "web_search_requests": 1 }` next to `input_tokens` and `output_tokens` (doc sample). With caching the same `usage` also shows `cache_read_input_tokens` and `cache_creation_input_tokens`. https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
72. Web search costs "$10 USD per 1,000 searches, plus standard token costs for search-generated content"; search results count as input tokens; each search counts as one use whatever the number of results; "A web search that fails with an error is not billed." Web search errors return HTTP 200 with a `web_search_tool_result_error` (codes `too_many_requests`, `invalid_tool_input`, `max_uses_exceeded`, `query_too_long`, `request_too_large`, `unavailable`). https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
73. `max_uses` on the tool limits searches per turn (failed searches count). Dynamic filtering (`web_search_20260209` and later) reduces tokens on search-heavy requests. With `response_inclusion: "excluded"` (`web_search_20260318`) "Token usage is unaffected". https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
74. Streaming: the web search page's streaming sample shows a pause while the search runs. Search count in streaming `message_delta` usage is described only in a search-engine summary, not on a page I opened (see section 8). https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool
75. Analytics usage rows expose `server_tool_use.web_search_requests`; legacy cost endpoint shows code execution cost under "Code Execution Usage". https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api and https://platform.claude.com/docs/en/manage-claude/usage-cost-api

### 1h. Observability tooling (added 2026-11, deepening)

76. Claude Code OTel setup (env vars): `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `OTEL_METRICS_EXPORTER` (`otlp`, `prometheus`, `console`, `none`), `OTEL_LOGS_EXPORTER`, `OTEL_EXPORTER_OTLP_PROTOCOL`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_METRIC_EXPORT_INTERVAL` (default 60000 ms). Metrics: `claude_code.cost.usage` (USD) and `claude_code.token.usage` (attribute `type` = `input`, `output`, `cacheRead`, `cacheCreation`; `input` excludes cache tokens), both incremented after each API request. https://code.claude.com/docs/en/monitoring-usage
77. Claude Code events: `claude_code.api_request` with `model`, `cost_usd`, `duration_ms`, `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_creation_tokens`, `request_id`, `speed`, `effort`; `claude_code.api_error` with `error`, `status_code`, `duration_ms`, `attempt`; `claude_code.tool_result` with `tool_name`, `duration_ms`, `success`. Events carry `prompt.id`. Content logging (`OTEL_LOG_USER_PROMPTS`, `OTEL_LOG_TOOL_DETAILS`, `OTEL_LOG_TOOL_CONTENT`) is off by default. https://code.claude.com/docs/en/monitoring-usage
78. OTel GenAI semantic conventions: repo `open-telemetry/semantic-conventions-genai` (the old opentelemetry.io spec page says they "have moved"); status "Development". Span name SHOULD be `{gen_ai.operation.name} {gen_ai.request.model}`. Token attributes: `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.usage.cache_read.input_tokens`, `gen_ai.usage.cache_write.input_tokens`, `gen_ai.usage.reasoning.output_tokens`. The client-inference page was read to 100,000 of 141,459 characters. https://raw.githubusercontent.com/open-telemetry/semantic-conventions-genai/main/docs/gen-ai/client-inference.md and https://opentelemetry.io/docs/specs/semconv/gen-ai/gen-ai-spans/
79. Langfuse: records `usage_details` and `cost_details` per `generation`/`embedding` observation; usage must be ingested, cost can be ingested or inferred from model price definitions (ingested wins); Langfuse "no longer estimates tokens from inputs and outputs"; usage keys are free-form buckets (e.g. `input`, `output`, `cache_read_input_tokens`) that must match price keys exactly and must not overlap (double counting); price changes apply only to later generations. The page does not cover latency. https://langfuse.com/docs/observability/features/token-and-cost-tracking
80. LangSmith: `usage_metadata` with `input_tokens`, `output_tokens`, optional `total_tokens`; `input_token_details` (`cache_read`, `cache_creation`, `ephemeral_5m_input_tokens`, `ephemeral_1h_input_tokens` ...) and `output_token_details` (`reasoning` ...); set `ls_model_name` (and `ls_provider`) in `metadata` to get cost estimated; `traceable` and SDK wrappers populate TTFT for streaming LLM runs automatically; with RunTree you must add a `new_token` event. https://docs.langchain.com/langsmith/log-llm-trace
81. Partner integrations named on the Anthropic usage page (not opened individually): CloudZero, Datadog, Grafana Cloud, Harness, Honeycomb, Tempo, Vantage. https://platform.claude.com/docs/en/manage-claude/usage-cost-api

### 1i. `duration_ms` and `duration_api_ms` (added 2026-11, deepening)

82. Both fields are declared on the Python `ResultMessage` dataclass as `duration_ms: int` and `duration_api_ms: int`. The official Python reference gives no description of what they measure (re-checked 2026-11-27; the page was read to 100,000 of 165,705 characters, and a second read from offset 100,000 did not contain `ResultMessage`). The TypeScript reference was read only to 100,000 of 336,224 characters and did not reach `SDKResultMessage`. https://code.claude.com/docs/en/agent-sdk/python
83. The cost-tracking page confirms only that in single-message mode the result's `total_cost_usd`, `duration_api_ms` and `modelUsage` "include the work done during that wait" for background subagents still running at the end of the final turn. https://code.claude.com/docs/en/agent-sdk/cost-tracking
84. Community-only (lower trust, not official): a search summary says `duration_ms` is total elapsed time including tool execution, and `duration_api_ms` is time in API calls only (a subset), citing tessl.io and inference.net mirrors that I did not open. Do not teach as documented; teach as "measure with your own clock and compare" (section 7).

## 2. Setup facts

- Raw API route (the learner's own 2.2 loop): `pip install anthropic`, Python 3.10 or later. https://pypi.org/project/anthropic/
- Agent SDK route: `pip install claude-agent-sdk`, Python 3.10 or later. https://pypi.org/project/claude-agent-sdk/
- Environment variable: `ANTHROPIC_API_KEY` (as used in the 2.2, 2.6 and 9.3 briefs). Not re-confirmed on a page in this run except through the cURL samples on the latency page (`-H "x-api-key: $ANTHROPIC_API_KEY"`). https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Model IDs in docs samples this run: `claude-haiku-5-5` (latency page), `claude-opus-5-5` (streaming page). `claude-sonnet-5-5` appears in the streaming page's supported-models list. https://platform.claude.com/docs/en/build-with-claude/streaming
- Cost: an Anthropic Console account with API key; new users get free credits (pricing FAQ). Reports need real calls, so budget a few cents to dollars; use Haiku 5.5 or Sonnet 5.5 and few repeats. https://platform.claude.com/docs/en/about-claude/pricing
- API version header shown in cURL samples: `anthropic-version: 2026-10-21` (the SDK sends it). https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Optional no-cost route for report code: unit-test the cost function and report generator on recorded `usage` dicts (no API call). This is our choice, see section 7.

### Setup facts added 2026-11, deepening
- Admin key for reconciliation: environment variable `ANTHROPIC_ADMIN_KEY` (name used in the legacy usage page samples; keys start `sk-ant-admin01-`). Needs a Console organization; not available to individual Console accounts or claude.ai Team plans. https://platform.claude.com/docs/en/manage-claude/usage-cost-api
- Analytics API samples read the key from `ANTHROPIC_API_KEY` and send `anthropic-beta: analytics-usage-cost-2026-08-24` plus `anthropic-version: 2026-10-21`; the SDK sends both. Python: `client.beta.organization.analytics.usage.list(...)`. The page advises a separate key for the collecting service, stored in a secrets manager, with an expiry. https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api
- count_tokens: no extra install; same `anthropic` package; free but rate-limited (5,000 RPM Start tier). Example model ID in docs: `claude-opus-5-5`; use the model you will run. https://platform.claude.com/docs/en/build-with-claude/token-counting
- Claude Code OTel (optional, needs the Claude Code CLI): `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `OTEL_METRICS_EXPORTER=console` prints metrics locally with no backend; check with `claude_code.session.count`. If nothing arrives, run `claude --debug-file <path>` and look for `[3P telemetry]` errors. https://code.claude.com/docs/en/monitoring-usage
- Fast mode needs a supported model (Opus 5.5 `claude-opus-5-5`), costs 2x list price ($8/$40 per MTok), and has its own rate limit. https://platform.claude.com/docs/en/build-with-claude/fast-mode
- Langfuse and LangSmith need their own accounts and keys (not set up in this run; no install commands were verified).

## 3. Reference code

### A. Read the total cost of one `query()` call (Agent SDK, Python)
Source: https://code.claude.com/docs/en/agent-sdk/cost-tracking

```python
from claude_agent_sdk import query, ResultMessage
import asyncio


async def main():
    try:
        async for message in query(prompt="Summarize this project"):
            if isinstance(message, ResultMessage):
                print(f"Total cost: ${message.total_cost_usd or 0}")
    except Exception as error:
        # A single-shot query() raises after yielding an error result. If the
        # failure was an error result, the branch above has already run;
        # connection or process failures yield no result message.
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```

Unchanged.

### B. Streaming with the Python SDK, then get the final message (raw API, usage on the final message)
Source: https://platform.claude.com/docs/en/build-with-claude/streaming

```python
client = anthropic.Anthropic()

with client.messages.stream(
    max_tokens=128000,
    messages=[{"role": "user", "content": "Write a detailed analysis..."}],
    model="claude-opus-5-5",
) as stream:
    message = stream.get_final_message()

for block in message.content:
    if block.type == "text":
        print(block.text)
```

Unchanged (the docs snippet has no `import anthropic` line; the learner adds it). `message.usage` is then available as on a normal response (fact 14).

### C. Request with a model ID for a fast, cheap step
Source: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency

```python
client = anthropic.Anthropic()

# For time-sensitive applications, use Claude Haiku 5.5 at low effort
message = client.messages.create(
    model="claude-haiku-5-5",
    max_tokens=1024,
    output_config={"effort": "low"},
    messages=[
        {
            "role": "user",
            "content": "Summarize this customer feedback in 2 sentences: [feedback text]",
        }
    ],
)
print(next(block.text for block in message.content if block.type == "text"))
```

Unchanged (no `import anthropic` in the docs snippet; the learner adds it).

### D. Pre-flight token count (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/token-counting

```python
client = anthropic.Anthropic()

response = client.messages.count_tokens(
    model="claude-opus-5-5",
    system="You are a scientist",
    messages=[{"role": "user", "content": "Hello, Claude"}],
)

print(response.json())
```

Unchanged (docs output `{ "input_tokens": 14 }`; no `import anthropic` line in the snippet; learner adds it and may swap in the model they run).

### E. Usage Analytics API, daily tokens by model (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api

```python
client = anthropic.Anthropic()

rows = client.beta.organization.analytics.usage.list(
    starting_at="2026-09-01T00:00:00Z",
    ending_at="2026-09-08T00:00:00Z",
    time_bucket_width="1d",
    group_by=["model"],
    limit=10,
)

for row in rows:
    print(f"{row.starting_at} {row.group.model}: {row.usage.total_tokens}")
```

Unchanged (no `import anthropic`; needs an Admin-capable key, see setup). Not run.

### F. Thinking token breakdown in a response (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost (JSON shown on the page, not code)

```json
{
  "usage": {
    "input_tokens": 25,
    "output_tokens": 348,
    "output_tokens_details": {
      "thinking_tokens": 312
    }
  }
}
```

Unchanged. Read in Python as `response.usage.output_tokens_details.thinking_tokens` is the team's guess at the attribute path (not shown in the docs; verify on a real response).

## 4. Versions (checked 2026-11-25; deepening pass 2026-11-27 did not re-check package versions)

- `anthropic` (Python) 2.14.0, released 2026-11-24, Python 3.10+. https://pypi.org/project/anthropic/
- `claude-agent-sdk` (Python) 0.2.189, released 2026-11-25, Python 3.10+. https://pypi.org/project/claude-agent-sdk/
- API version in docs samples: `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Cost tracking features and minimums: data-residency 1.1x in the SDK estimate needs Python Agent SDK v0.2.144 or later; `costBasis` needs Claude Code v2.1.246 or later; resumed-session totals restored from Claude Code v2.1.277 (earlier versions started at zero). https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Fast-mode page re-opened 2026-12-01: beta header `fast-mode-2026-02-01` applies to Claude Opus 5 only; Opus 4.8 is no longer listed (the earlier 2026-11-27 note of deprecation with removal 2026-11-30 is superseded). https://platform.claude.com/docs/en/build-with-claude/fast-mode
- Prices above are as shown on 2026-11-25 and change; keep the read date next to any price table.
- Read 2026-11-27: `anthropic-version: 2026-10-21` in all samples; Usage and Cost Analytics API beta header `analytics-usage-cost-2026-08-24`; OTel GenAI conventions status "Development"; Claude Code tracing is beta.

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Track cost and usage (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/cost-tracking | Per-step and per-model usage, dedupe by message ID, subagents, failed runs, estimate caveat | 6.1, 9.3 | 30 min | Essential |
| Pricing | https://platform.claude.com/docs/en/about-claude/pricing | Per-model prices, cache multipliers, tool-use token overhead, batch, fast mode | 2.6 | 20 min | Essential |
| Reducing latency | https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency | Latency, TTFT, shorter output, streaming, model choice | 2.1 | 10 min | Essential |
| Streaming messages | https://platform.claude.com/docs/en/build-with-claude/streaming | Event order, cumulative `message_delta` usage, `get_final_message` | 2.5 | 20 min | Optional |
| Agent SDK Python reference | https://code.claude.com/docs/en/agent-sdk/python | `ResultMessage`, `AssistantMessage`, `ModelUsage` fields | 6.1 | 15 min (skim) | Optional |
| Usage and Cost Analytics API (added 2026-11) | https://platform.claude.com/docs/en/manage-claude/usage-cost-analytics-api | Reconciling with billing, actor and key attribution, usage fields | Admin key | 25 min | Essential |
| Token counting (added 2026-11) | https://platform.claude.com/docs/en/build-with-claude/token-counting | Pre-flight estimates, limits, tokenizer differences | 2.6 | 15 min | Essential |
| Steering thinking: cost and pricing (added 2026-11) | https://platform.claude.com/docs/en/build-with-claude/thinking-steering-and-cost | Thinking billing, `output_tokens_details.thinking_tokens`, effort | 2.2 | 15 min | Essential |
| Rate limits (added 2026-11) | https://platform.claude.com/docs/en/api/rate-limits | RPM/ITPM/OTPM, token bucket, ramp limits, headers | 2.4 | 20 min | Essential |
| Fast mode (added 2026-11) | https://platform.claude.com/docs/en/build-with-claude/fast-mode | OTPS vs TTFT, pricing, `usage.speed` | none | 10 min | Optional |
| Claude Code monitoring (OTel) (added 2026-11) | https://code.claude.com/docs/en/monitoring-usage | Metrics, events, `ttft_ms` trace span | 3.1 | 20 min | Optional |
| OTel GenAI conventions (added 2026-11) | https://github.com/open-telemetry/semantic-conventions-genai | `gen_ai.*` attribute and metric names (Development) | none | 15 min | Optional |
| Langfuse token and cost tracking (added 2026-11) | https://langfuse.com/docs/observability/features/token-and-cost-tracking | Ingested vs inferred cost, usage keys | none | 15 min | Optional |
| Usage and Cost API, legacy (added 2026-12-01, fix) | https://platform.claude.com/docs/en/manage-claude/usage-cost-api | Legacy `usage_report/messages` and `cost_report` endpoints, Admin key auth, buckets, freshness, FAQ on per-user Claude Code cost (facts 29-34, 42, 61, 75) | Admin key, organization account | 20 min | Optional (the Analytics API row above is the current route) |
| Cost and usage reporting in the Console, support article (added 2026-12-01, fix) | https://support.claude.com/en/articles/9534590-cost-and-usage-reporting-in-the-console | Console Usage and Cost pages, filters, CSV export, roles that can see them (fact 85); CSV columns not shown | Console account | 5 min | Optional |
| Batch processing (added 2026-12-01, fix) | https://platform.claude.com/docs/en/build-with-claude/batch-processing | 50 percent discount, asynchronous, most batches under 1 hour (fact 62). Only the opening of the page was read; expiry and results format not verified | 2.2 | 10 min (opening only) | Optional |
| Web search tool (added 2026-12-01, fix) | https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool | `usage.server_tool_use.web_search_requests`, $10 per 1,000 searches, `max_uses`, error codes (facts 62, 71-74) | 2.2 | 15 min | Optional |
| Extended thinking (added 2026-12-01, fix) | https://platform.claude.com/docs/en/build-with-claude/extended-thinking | `thinking_tokens` field, legacy `budget_tokens` returns 400 on 4.7 and later models (facts 53, 57) | 2.2 | 15 min | Optional |
| LangSmith: log LLM traces (added 2026-12-01, fix) | https://docs.langchain.com/langsmith/log-llm-trace | `usage_metadata`, `ls_model_name`, token detail fields, automatic TTFT for streaming (fact 80). No account set up in this run | A LangSmith account | 15 min | Optional |
| Prompt caching brief from 2.6 | lessons/02-claude-api/2.6-prompt-caching-and-token-counting/resources.md | Usage fields and cost formula already taught | 2.6 | 10 min | Optional |

## 6. Maturity

Measuring tokens, cost and wall-clock latency per run: Established (the `usage` fields and price tables are long-standing API features). Agent SDK cost fields: Emerging, because the SDK is 0.x (0.2.189), the docs say its cost numbers are client-side estimates, and field details (`costBasis`, restored session totals) changed across recent versions. Model prices and tool overheads change between models, so re-read them each time.

Added 2026-11 (deepening): Usage and Cost Analytics API is beta and the legacy usage API is "legacy": Emerging. count_tokens: Established (stable status on the page). OTel GenAI semantic conventions: Experimental (status "Development"). Claude Code OTel tracing: Experimental (beta). Fast mode: Emerging (research preview on Claude Opus 5; available on Opus 5.5, Fable 5.2, Mythos 5.2). Thinking token fields: Emerging (`output_tokens_details` described as an observability breakdown).

## 7. Team advice, not from the docs

### Added 2026-11 (deepening), team advice
- Reconcile weekly, not per run: pull `analytics/usage` grouped by `model` for the same window as your own log, filter to your agent's own `api_key_ids[]` or `workspace_ids[]` (Console orgs), then compare token totals first (exact), then dollars (estimate). Where Anthropic shows MORE tokens, the first cause to rule out is other keys, users or products in the same org (fact 95); only after that suspect missing calls in your log (subagents, retries, failed calls). Differences in dollars with equal tokens point to the price table. (Corrected 2026-12-01: the earlier version said a token gap points to missing calls, which ignored org-wide traffic.)
- Tenant or feature attribution is not a documented dimension. Options we would try: one workspace or API key per tenant (then group by `workspace_id`/`api_key_id`), or tag every call in your own log with `tenant_id`, `feature`, `task_id` and compute cost yourself from `usage`. Own-log tagging works at any scale; per-key splits cost admin overhead.
- Unit economics: cost per successful task = (sum of all task costs including failed runs) / (number of passing runs). Report it next to cost per attempt, never instead of it.
- Thinking: record `thinking_tokens` as a column but price from `output_tokens` only (it is already inside it). Check for the field being absent on non-thinking turns.
- Pre-flight: use `count_tokens` for a budget gate before expensive calls; remember it cannot see cache reads or server tools, so treat it as an upper-bound input estimate for cached prompts.
- p95 sample size (our own arithmetic, not from the docs): with n runs the 95th percentile is set by the top 5 percent; at n=20 it equals about the 2nd largest value and at n<20 it is just the max. Report p50 and max for small n, and p95 only from 50 or more runs per task; say the n beside every percentile.
- Tool-loop TTFT: per step, take time from request send to first `content_block_delta`; report "time to first visible token of the task" (first text of the last step) separately from per-step TTFT. This is a team definition.
- Latency under load: run N concurrent tasks (try 1, 5, 20) with a semaphore, record 429 count, 529 count (fast mode can also return 529 on capacity, fact 60) and `retry-after` waits as their own columns, and report latency with and without retry wait. Keep N low and use a cheap model; ramp limits (fact 68) mean a sudden jump can 429 even under limits.
- Use `duration_ms` and `duration_api_ms` only after you compare them against your own `perf_counter()` timing on a run with a slow tool; until then label them "undefined in the docs".
- Do not bill tenants from SDK estimates (the docs say so). Bill from your own usage log reconciled to the Admin API.

- Define the report shape before coding: one row per (task, trial, step) with model, input, cache-write, cache-read, output tokens, step cost in USD, and step wall-clock seconds; then roll up to task level (sum cost, sum latency, step count) and across trials (median and p95, not only mean).
- Define a step as one model call plus the tool executions that follow it, and time each part separately (model seconds vs tool seconds) with `time.perf_counter()` around the call. This is our own definition; the docs define "step" only for the Agent SDK.
- On the hand-written loop, compute cost yourself with one `cost_of(usage, prices)` function and a price dict stamped with the date read; unit-test it on the pricing page's worked cache numbers (for example 40,000 cache-read tokens at Opus 5.5 $4 x 0.05).
- When using the Agent SDK, cross-check your own sum against `total_cost_usd` and treat differences as a finding, not a bug in the harness. Treat `None` as unknown, not zero.
- For streaming, measure TTFT as the time to the first `content_block_delta`; measure total latency to `message_stop`. Report both.
- Run each task several times and report spread; one run proves little. Keep cost per task cheap by using a small task set and a cheap model.
- Show where the money goes: in tool loops, input tokens usually grow each step because the history is resent; show step-by-step input growth and the cache read share. (This is a common observation, to be shown from the learner's own numbers rather than asserted.)
- Include failed and max-turn runs in the report; they cost money and drive the worst-case numbers.
- Link forward: this report is the baseline that 11.2 (model choice), 11.3 (optimisation) and Lab 11 compare against, so save it as a file with the model ID, prices date and task-set version.

## 8. Could not verify

- The definitions of `duration_ms` and `duration_api_ms`: the Python reference page lists them but the read portion does not define them (page was cut off at 100,000 of 165,705 characters; the remaining part was not read). Do not teach a definition until confirmed.
- Confirmed on re-read (2026-11-26): the `max_budget_usd` sentence in fact 26 is on the Python reference page; and `input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens` and the total-input formula (`cache_read_input_tokens + cache_creation_input_tokens + input_tokens`) are on the prompt-caching page. The prompt-caching page does not define `output_tokens` in the part read, and "non-streaming" is not stated there (the first 100,000 of 155,417 characters were read).
- The exact streaming-page text on where usage appears at `message_start` was not read; only the `message_delta` cumulative warning and event order were.
- The cookbook latency notebook (`https://platform.claude.com/cookbook/latency-optimization-latency-optimization`) was not opened.
- The Messages API `response.usage` field list was not confirmed on an API reference page in this run.
- No benchmark or typical latency numbers were found; none are given.
- Code samples were not executed.

### Could not verify (added 2026-11, deepening)
- Resolved 2026-12-01: whether fast mode returns 529 (yes, fact 60); Analytics freshness, paging, `limit`, `total_tokens` (facts 92, 93). Still unresolved: legacy freshness 5 minutes (legacy page) versus "about 30 minutes" (Analytics migration table); the legacy page was not re-opened. Not verified: that a Console org's Analytics call filtered by `api_key_ids[]` matches an agent's own log exactly (nothing in the docs promises this; test it).
- Official definitions of `duration_ms` and `duration_api_ms`: still none on the pages opened (Python reference first 100,000 of 165,705 characters plus a second read from 100,000 that did not contain `ResultMessage`; TypeScript reference only 100,000 of 336,224 read). Only community-mirror claims via a search summary; not opened.
- Throughput and latency numbers (OTPS, TTFT) for any model: no official figure found, other than fast mode's "up to 2.5x" OTPS claim. Latency versus output length: no official page states the relationship beyond fact 3 (fewer output tokens is faster).
- Latency under concurrency: no official latency-versus-load data; only rate-limit mechanics.
- How many trials make a p95 meaningful: no official source; only team arithmetic in section 7.
- Cost attribution by tenant/user/feature: only the `actor`, `api_key_id`, `workspace_id` dimensions are documented; no per-feature tag was found. The "Manage costs for your organization" page (code.claude.com/docs/en/costs.md) was not opened (retried 2026-12-01, both URL forms timed out). Console CSV export: confirmed only from the Anthropic help article (fact 85); its CSV columns and the platform.claude.com Console pages themselves were not opened.
- Python attribute path for `output_tokens_details.thinking_tokens` in the SDK object: not shown in docs.
- Streaming `message_delta` carrying `server_tool_use` counts: seen only in a search summary; not on a page opened.
- Batch API expiry time and results format: the page was large and only its opening was read (the "less than 1 hour" claim).
- OTel GenAI `client-inference.md` read to 100,000 of 141,459 characters; the token metrics page (`gen-ai-token-metrics.md`) and the Anthropic-specific page (`anthropic.md`) were not opened. Langfuse/LangSmith install steps and latency features in Langfuse not verified.
- Claude Code monitoring page read to 100,000 of 183,752 characters.
- Pricing page was not re-read in this pass; prices in section 1 are from 2026-11-25.
