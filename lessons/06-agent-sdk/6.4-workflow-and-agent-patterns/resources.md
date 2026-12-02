# Resource brief: 6.4 Workflow and agent patterns

Outcome: build the same task as a fixed workflow and as an agent, and compare them on cost, speed and correctness. Prerequisites: 6.1, 2.3. JD: R1. Brief built 2026-11-25.

Reading note: pages were read through WebFetch, which returns a processed version. The Python SDK reference page was longer than the tool read (first 100,000 of 165,705 characters); the tail was not read. 6.1 had no lesson.md yet, so names follow the SDK docs.

## 1. Key facts

1. Workflows are "systems where LLMs and tools are orchestrated through predefined code paths." Agents are "systems where LLMs dynamically direct their own processes and tool usage, maintaining control over how they accomplish tasks." https://www.anthropic.com/engineering/building-effective-agents
2. Prompt chaining: splits a task into sequential LLM calls, each processing the prior output, with optional programmatic checks between steps. Use when the task "can be easily and cleanly decomposed into fixed subtasks". Trade-off: "trade off latency for higher accuracy, by making each LLM call an easier task." https://www.anthropic.com/engineering/building-effective-agents
3. Routing: classifies an input and sends it to a specialized follow-up task or model. Use for "complex tasks where there are distinct categories that are better handled separately". Sending easier queries to smaller, cheaper models can cut cost. https://www.anthropic.com/engineering/building-effective-agents
4. Parallelization has two variants. Sectioning: independent subtasks run in parallel. Voting: the same task runs several times to get diverse outputs. Outputs are aggregated programmatically. Use for speed, or "when multiple perspectives or attempts are needed for higher confidence results". https://www.anthropic.com/engineering/building-effective-agents
5. Orchestrator-workers: "a central LLM dynamically breaks down tasks, delegates them to worker LLMs, and synthesizes their results." Unlike parallelization, "subtasks aren't pre-defined, but determined by the orchestrator based on the specific input." (Covered in 6.6, not here.) https://www.anthropic.com/engineering/building-effective-agents
6. Evaluator-optimizer (the "checker reviews a writer" pattern): one LLM generates, another evaluates and gives feedback, in a loop. "Particularly effective when we have clear evaluation criteria, and when iterative refinement provides measurable value." https://www.anthropic.com/engineering/building-effective-agents
7. Autonomous agent: the LLM uses tools based on environmental feedback in a loop. Use for "open-ended problems where it's difficult or impossible to predict the required number of steps". "The autonomous nature of agents means higher costs, and the potential for compounding errors." Agentic systems "often trade latency and cost for better task performance." https://www.anthropic.com/engineering/building-effective-agents
8. Guidance: start with the simplest solution, such as a single LLM call with retrieval and examples. The page says: "you should consider adding complexity only when it demonstrably improves outcomes." (re-checked 2026-12-01) https://www.anthropic.com/engineering/building-effective-agents
9. Anthropic's cookbook has reference notebooks in `patterns/agents/`: `basic_workflows.ipynb` (chaining, routing, parallelization), `orchestrator_workers.ipynb`, `evaluator_optimizer.ipynb`. Function bodies were not readable on the directory page. https://github.com/anthropics/anthropic-cookbook/tree/main/patterns/agents
10. Agent SDK = Claude Code's tools, agent loop and context management as a library in Python and TypeScript. Client SDK = you write the tool loop yourself or use the beta tool runner. https://code.claude.com/docs/en/agent-sdk/overview
11. `query()` signature: `async def query(*, prompt: str | AsyncIterable[dict[str, Any]], options: ClaudeAgentOptions | None = None, transport: Transport | None = None) -> AsyncIterator[Message]`. Each call starts a new session with no memory unless `continue_conversation=True` or `resume` is passed. https://code.claude.com/docs/en/agent-sdk/python
12. `ClaudeAgentOptions` fields used here: `allowed_tools` (list[str], tools auto-approved; does NOT restrict Claude to only these), `max_turns` (int, max agentic turns), `max_budget_usd` (float; stops when the client-side cost estimate reaches it; the estimate can pass the value, so leave headroom), `system_prompt`, `model` (alias or full name), `permission_mode`, `output_format`. https://code.claude.com/docs/en/agent-sdk/python
13. `permission_mode` values: `"default"`, `"acceptEdits"`, `"plan"`, `"dontAsk"`, `"bypassPermissions"`, `"auto"`. (Meanings: see fact 35.) https://code.claude.com/docs/en/agent-sdk/python
14. To limit the built-in tools an agent can use, pass `tools`; listing tools in `allowedTools`/`allowed_tools` only pre-approves them. https://code.claude.com/docs/en/agent-sdk/quickstart
15. `ResultMessage` ends each `query()`. Fields: `subtype`, `duration_ms`, `duration_api_ms`, `num_turns`, `is_error`, `session_id`, `total_cost_usd` (float or None), `usage` (dict or None), `model_usage`, `result` (final text on success), `structured_output`. https://code.claude.com/docs/en/agent-sdk/python
16. `ResultMessage.subtype` values: `"success"`, `"error_during_execution"`, `"error_max_turns"` (hit `max_turns`), `"error_max_budget_usd"` (hit the budget), `"error_max_structured_output_retries"` (no valid structured output after retries). https://code.claude.com/docs/en/agent-sdk/python
17. Cost fields are client-side estimates, not billing data, computed from a price table bundled in the SDK. They can drift when pricing changes, the SDK does not recognise a model, or billing rules differ. Use them for development insight and approximate budgeting. https://code.claude.com/docs/en/agent-sdk/cost-tracking
18. `usage` counts only the top-level agent loop (excludes subagents). `total_cost_usd` and `model_usage` include subagents. Use `model_usage` for whole-tree token accounting. https://code.claude.com/docs/en/agent-sdk/cost-tracking
19. Python `total_cost_usd` and `usage` are optional: check for `None` before reading. Error results carry cost too, so read cost from every result message. With `error_max_budget_usd`, `usage` omits the response that crossed the budget while `total_cost_usd` includes it. https://code.claude.com/docs/en/agent-sdk/cost-tracking
20. Independent `query()` calls (no `resume`/`continue`) each report only their own cost, so add totals yourself. A resumed session's result already includes earlier spend. https://code.claude.com/docs/en/agent-sdk/cost-tracking
21. The Agent SDK uses prompt caching automatically. Usage has `cache_creation_input_tokens` and `cache_read_input_tokens`; in Python they are keys in `ResultMessage.usage` (read with `.get(...)`). https://code.claude.com/docs/en/agent-sdk/cost-tracking
22. Structured output in the SDK: pass `output_format={"type": "json_schema", "schema": ...}`; the result carries `structured_output`. The SDK validates and re-prompts on mismatch; if retries fail the subtype is `error_max_structured_output_retries`. Treat a result as failed when `is_error` is true or `structured_output` is absent, even if `subtype == "success"`. https://code.claude.com/docs/en/agent-sdk/structured-outputs
23. A tool named `StructuredOutput` that you did not define appears in the message stream when `output_format` is set; skip it when logging steps. https://code.claude.com/docs/en/agent-sdk/structured-outputs
24. SDK schemas use JSON Schema draft-07. A Pydantic model works via `FeaturePlan.model_json_schema()` then `FeaturePlan.model_validate(message.structured_output)`. `format` keywords are not enforced. https://code.claude.com/docs/en/agent-sdk/structured-outputs
25. Subagents are defined with `AgentDefinition(description, prompt, tools, model, maxTurns, ...)` in `ClaudeAgentOptions(agents={...})`. Only `description` and `prompt` are required. Its fields are camelCase (`maxTurns`); a snake_case keyword raises `TypeError`. (The page does not mention checkers; it has only a "code-reviewer" example under `setting_sources`.) https://code.claude.com/docs/en/agent-sdk/python
26. The SDK handles "orchestration, tool execution, context management, and retries"; the `async for` loop streams messages as Claude works and ends when Claude finishes or hits an error. https://code.claude.com/docs/en/agent-sdk/quickstart

### 1b. Planning and reflection patterns (added 2026-11)

27. Planning in Anthropic's vocabulary: agents "plan and operate independently"; a core principle is "Prioritize transparency by explicitly showing the agent's planning steps." The page does not use the words "reflect" or "reflection". https://www.anthropic.com/engineering/building-effective-agents
28. Ground truth in the loop: "it's crucial for the agents to gain 'ground truth' from the environment at each step" to assess progress; for coding, "Agents can iterate on solutions using test results as feedback". This is the page's basis for checking work with real signals, not only the model's own opinion. https://www.anthropic.com/engineering/building-effective-agents
29. Reflection is covered as the evaluator-optimizer loop: "one LLM call generates a response while another provides evaluation and feedback in a loop." (Same page as fact 6.) https://www.anthropic.com/engineering/building-effective-agents
30. Cookbook notebook `evaluator_optimizer.ipynb` (in `patterns/agents/`) defines `generate(prompt, task, context="")`, `evaluate(prompt, content, task)` and `loop(task, evaluator_prompt, generator_prompt)`. The generator prompt asks the model to reflect on feedback and answer in `<thoughts>` (understanding and planned improvements) and `<response>` (the implementation). The evaluator outputs `<evaluation>` (PASS, NEEDS_IMPROVEMENT or FAIL) and `<feedback>`. Source was read through a summarising tool, so these names are not verbatim-checked against the raw cells. https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/evaluator_optimizer.ipynb
31. In that notebook `loop` stops only when the evaluation equals "PASS"; it has no maximum iteration count, so a task that never passes would loop forever. Each retry passes earlier attempts and the latest feedback as context. https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/evaluator_optimizer.ipynb
32. The notebook says the pattern fits when responses improve with feedback and the LLM can give meaningful feedback itself. https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/evaluator_optimizer.ipynb
33. Plan-first in a real product: the multi-agent research system's lead agent "begins by thinking through the approach and saving its plan to Memory to persist the context", because "if the context window exceeds 200,000 tokens it will be truncated"; the lead "uses thinking to plan its approach", and extended thinking "can serve as a controllable scratchpad". https://www.anthropic.com/engineering/multi-agent-research-system
34. Reflection in subagents: they "plan, then use interleaved thinking after tool results to evaluate quality." https://www.anthropic.com/engineering/multi-agent-research-system
35. Agent SDK `permission_mode="plan"`: "Claude explores and plans. Edits made with Claude's file tools go to your `canUseTool` callback even when an allow rule matches them." Use when you want a plan first, such as before a large change. Other modes: `default` (standard; calls needing approval go to `canUseTool`), `dontAsk` (deny instead of prompting), `acceptEdits` (auto-accept file edits), `bypassPermissions` (skip permission checks), `auto` (model classifier reviews actions). https://code.claude.com/docs/en/agent-sdk/permissions
36. Plan mode holds for subagents: if the main session is in `plan`, a subagent whose `AgentDefinition` sets `permissionMode: "acceptEdits"` still runs in plan mode. https://code.claude.com/docs/en/agent-sdk/permissions
37. Change mode mid-session with `await client.set_permission_mode("acceptEdits")` on a `ClaudeSDKClient`, for example after reviewing the plan. https://code.claude.com/docs/en/agent-sdk/permissions
38. In Claude Code, plan mode "research[es] and propose[s] changes without making them"; edits stay blocked until you approve the plan. Start with `claude --permission-mode plan`, `Shift+Tab`, or prefix a prompt with `/plan`. Approval options: "Yes, and use auto mode" (or "Yes, auto-accept edits"), "Yes, manually approve edits", "No, keep planning". `Ctrl+G` opens the plan in an editor. Only the first 100,000 of 121,905 characters of this page were read. https://code.claude.com/docs/en/permission-modes
39. Task-tracking as a visible plan: Claude keeps a todo list via tools `TodoWrite`, `TaskCreate`, `TaskGet`, `TaskUpdate`, `TaskList`. Lifecycle: created as `pending`, `in_progress` when work starts, completed when done, removed with `status: "deleted"` in a `TaskUpdate`. https://code.claude.com/docs/en/agent-sdk/todo-tracking
40. These task tools are on by default only for Claude Opus 4.7, Claude Sonnet 4.6, Claude Haiku 4.5 and earlier models; newer models "track multi-step work without a written todo list". To opt in: name a tool in `allowed_tools`, list it in `tools`, or set `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` in the `env` option (Python merges `env` onto the inherited environment). https://code.claude.com/docs/en/agent-sdk/todo-tracking
41. Single-shot `query()` raises an error containing `Reached maximum number of turns` after yielding an `error_max_turns` result; wrap the loop in try/except. https://code.claude.com/docs/en/agent-sdk/todo-tracking

### 1c. Deepening: workflow steps on the Client SDK, patterns in code, reliability, tool design, statistics, latency (added 2026-11, deepening)

Checked 2026-11-27. Audit bullets covered here: client-SDK workflow steps, voting and ties, routing robustness, parallel guardrails, ACI and ReAct, retries and timeouts, statistics, latency.

**A. Workflow steps as plain Client SDK calls (fair cost comparison)**

42. The Python Client SDK needs `pip install anthropic` and Python 3.10 or later. `client.messages.create(max_tokens=..., messages=[...], model=...)` is one call; the answer text is in the blocks with `block.type == "text"`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
43. The Client SDK reports exact token usage on each response as `message.usage` (shape shown: `Usage(input_tokens=25, output_tokens=13)`), and `client.messages.count_tokens(model=..., messages=[...])` returns `.input_tokens` before you send. A fixed workflow can therefore add up `usage` across its steps. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
44. Current pinned model IDs and base prices (per million tokens, input / output): `claude-fable-5-2` $8 / $40; `claude-opus-5-5` $4 / $20; `claude-sonnet-5-5` $2 / $10; `claude-haiku-5-5` "From $0.10" / "From $0.50". Batch API requests are 50% off; prompt cache reads cost 10% of the base input price (the page's wording: "2.5% on Claude Fable 5.2 and Claude Fable 5.1, 5% on Claude Opus 5.5 and Claude Sonnet 5.5"; re-opened 2026-12-01). Haiku 5.5 is described as for "high-volume, latency-sensitive tasks such as classification, extraction, and routing". https://platform.claude.com/docs/en/models/overview
45. The model table lists default `effort` per model (`high` for Sonnet 5.5, `medium` for Opus 5.5 and Haiku 5.5) and says thinking is "Adaptive". So two runs on different models, or a workflow step vs an agent turn, can differ in hidden thinking tokens; compare with the same model and the same effort. https://platform.claude.com/docs/en/models/overview
46. `output_config={"effort": "low"}` is the setting the latency page uses with `claude-haiku-5-5` for "the cheapest and fastest level"; it advises leaving room in `max_tokens` for thinking. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
47. Cost fields differ by SDK. The Agent SDK gives `total_cost_usd` (a client-side estimate, fact 17). The Client SDK gives only token counts in `usage`, so a workflow cost is tokens times the price table. Comparing an Agent SDK dollar figure with a self-computed one mixes two methods. (Fact is the two pages above; the warning about comparing them is a conclusion, see section 7.) https://code.claude.com/docs/en/agent-sdk/cost-tracking and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python

**B. The three workflow patterns in the cookbook code (replaces "shape only" fragments)**

48. Cookbook `patterns/agents/basic_workflows.ipynb` defines `chain(input: str, prompts: list[str]) -> str`: it loops over the prompts and feeds each result into the next call with `llm_call(f"{prompt}\nInput: {result}")`. It has no check between steps. https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/basic_workflows.ipynb
49. Same notebook: `parallel(prompt: str, inputs: list[str], n_workers: int = 3) -> list[str]` uses `ThreadPoolExecutor(max_workers=n_workers)`, submits `llm_call` per input, and returns `[f.result() for f in futures]`. This is sectioning (one prompt, many inputs); it is not voting and does no aggregation. `f.result()` re-raises a worker exception, so one failed call fails the whole `parallel` call. https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/basic_workflows.ipynb
50. Same notebook: `route(input: str, routes: dict[str, str]) -> str` asks the model to "First explain your reasoning, then provide your selection in this XML format" with `<reasoning>` and `<selection>` tags, parses them with `extract_xml`, then does `route_key = extract_xml(route_response, "selection").strip().lower()` and `selected_prompt = routes[route_key]`. The code shown is a plain dict lookup with no default, so a key the model invents would raise `KeyError`. `llm_call` and `extract_xml` are imported from a `util` module that is not in the notebook. https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/basic_workflows.ipynb
51. The cookbook notebook does not name a model in its visible content, so the model ID is not verified from that page. (Use IDs from fact 44.) https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/basic_workflows.ipynb

**C. Voting, guardrails and routing as Anthropic describes them**

52. Voting examples on the core page: "Reviewing a piece of code for vulnerabilities, where several different prompts review and flag the code" and "Evaluating whether a given piece of content is inappropriate, with multiple prompts evaluating different aspects." Sectioning example: "Automating evals for evaluating LLM performance, where each LLM call evaluates a different aspect." https://www.anthropic.com/engineering/building-effective-agents
53. Parallel guardrails: sectioning example "Implementing guardrails where one model instance processes user queries while another screens them" (the screen runs beside the main answer, not in series). https://www.anthropic.com/engineering/building-effective-agents
54. The core page says outputs are "aggregated programmatically", and its content-moderation voting example involves "requiring different vote thresholds to balance false positives and negatives" (re-opened 2026-12-01; the tool returned these as shortened excerpts). So the one piece of official guidance on combining votes is: pick the vote threshold by which error costs more. The page gives NO tie-break rule, NO fallback rule, and no rule for what to do when the screening call and the answer call disagree; those are design choices (section 7). Teaching line (content team, not the page): a stricter threshold (for example 2 of 3 must flag) lowers false positives and raises false negatives; a looser one does the reverse; the numbers are examples. https://www.anthropic.com/engineering/building-effective-agents
55. Routing examples on the core page: customer-service queries (general questions, refund requests, technical support), and sending "easy/common questions to smaller, cost-efficient models like Claude Haiku 4.5" and hard or unusual ones "to more capable models like Claude Sonnet 4.5" (model names are as printed on that page; current IDs are in fact 44). The page gives no low-confidence or fallback-route rule. https://www.anthropic.com/engineering/building-effective-agents
56. Structured output is the documented way to make a router's answer machine-checkable: `client.messages.parse(..., output_format=PydanticModel)` sends the schema as `output_config.format`, validates the response and returns `response.parsed_output`; raw form is `output_config={"format": {"type": "json_schema", "schema": {...}}}`. `enum` and `const` (strings, numbers, booleans, nulls) are supported in the schema, so a route label can be an enum. Only the first 100,000 of 112,853 characters of the page were read (stop-reason caveats not read). https://platform.claude.com/docs/en/build-with-claude/structured-outputs

**D. Retries, backoff, timeouts and errors in a workflow step**

57. Client SDK retries: "By default, the SDK retries certain errors up to two times (three attempts in all)": connection errors, timeouts, 408, 409, 429 and 5xx. An `x-should-retry` header (`true`/`false`) overrides the status. Between attempts the SDK waits as long as the `retry-after` header says, or uses "a short exponential backoff". https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
58. Configure with `Anthropic(max_retries=0)` (default is 2) or per request `client.with_options(max_retries=5).messages.create(...)`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
59. Timeouts: "By default requests time out after 10 minutes." Set `Anthropic(timeout=20.0)`, or `httpx2.Timeout(60.0, read=5.0, write=10.0, connect=2.0)`, or per request `client.with_options(timeout=5.0)`. On timeout the SDK raises `APITimeoutError`, and "requests that time out are retried twice by default", so a 20 s timeout can take about 60 s of waiting plus backoff before the error reaches your code. (The 60 s figure is arithmetic from the two statements.) https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
60. The SDK now sends requests with `httpx2` (an API-compatible fork of `httpx`); a client passed as `http_client` must be an `httpx2` client or the SDK raises `TypeError`. Use `DefaultHttpxClient` / `DefaultAsyncHttpxClient`. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
61. Error classes: the SDK raises a subclass of `anthropic.APIError`. `APIConnectionError` covers cannot-reach and timeouts (subclass `APITimeoutError`, underlying error in `__cause__`); `APIStatusError` carries `status_code` and `response`. All responses have a public `_request_id` (from the `request-id` header) for logging. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
62. HTTP errors: 400 `invalid_request_error`, 401 `authentication_error`, 402 `billing_error`, 403 `permission_error`, 404 `not_found_error`, 409 `conflict_error`, 413 `request_too_large`, 429 `rate_limit_error`, 500 `api_error`, 504 `timeout_error`, 529 `overloaded_error`. A 429 caused by a tier spend cap has no `retry-after` header and keeps failing. https://platform.claude.com/docs/en/api/errors
63. Streaming: an error can arrive after the API already returned 200, as an SSE event such as `{"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}`. With the SDK, "The SDK doesn't retry an error in a stream"; the stream ends and the reading code gets an exception. https://platform.claude.com/docs/en/api/errors and https://platform.claude.com/docs/en/build-with-claude/streaming
64. For long non-streaming requests the SDK "raises a `ValueError` if a non-streaming request is expected to take longer than approximately 10 minutes"; passing `stream=True` or overriding `timeout` disables that error. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
65. Async client: `AsyncAnthropic` has the same interface (`await client.messages.create(...)`); `pip install "anthropic[aiohttp]"` plus `http_client=DefaultAioHttpClient()` is the documented option for better concurrency. This is what to use for parallel steps under `asyncio.gather` (the sync client in threads, as the cookbook does, also works). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
66. Agent SDK bounds per run: `max_turns` and `max_budget_usd` (facts 12, 16) are the agent's equivalents of a step timeout and cost cap; there is no per-step timeout on the Agent SDK side described in the pages read. https://code.claude.com/docs/en/agent-sdk/python

**E. Agent-computer interface (tool design) and ReAct vocabulary**

67. ACI: "plan to invest just as much effort in creating good agent-computer interfaces (ACI)" as in human-computer interfaces. Tips on the page: "Put yourself in the model's shoes"; a good tool definition "often includes example usage, edge cases, input format requirements"; write the description like "a great docstring for a junior developer on your team"; "Test how the model uses your tools: Run many example inputs"; "Poka-yoke your tools. Change the arguments so that it is harder to make mistakes." https://www.anthropic.com/engineering/building-effective-agents
68. Poka-yoke example from the page: the team "changed the tool to always require absolute filepaths" and "found that the model used this method flawlessly". Format advice: give the model "enough tokens to 'think' before it writes itself into a corner", keep the format "close to what the model has seen naturally occurring in text on the internet", avoid "formatting 'overhead'" such as counting lines. https://www.anthropic.com/engineering/building-effective-agents
69. Agent loop controls on the same page: "it's also common to include stopping conditions (such as a maximum number of iterations) to maintain control"; test "extensively ... in sandboxed environments, along with the appropriate guardrails." Where agents suit: customer support (tools for customer data, refunds; "Success can be clearly measured through user-defined resolutions") and coding agents ("Code solutions are verifiable through automated tests"). https://www.anthropic.com/engineering/building-effective-agents
70. The word "ReAct" does not appear on the Anthropic page. ReAct comes from the paper "ReAct: Synergizing Reasoning and Acting in Language Models" (Yao, Zhao, Yu, Du, Shafran, Narasimhan, Cao; submitted 6 Oct 2022): the model produces "reasoning traces and task-specific actions in an interleaved manner"; traces help "set, monitor, and revise its plans", actions "query outside sources". The free-running agent loop (think, call tool, read result, repeat) is the same shape; the mapping to the SDK loop is a conclusion (section 7). https://arxiv.org/abs/2210.03629
71. Agent SDK custom tool = `@tool(name, description, input_schema)` on an `async def handler(args)`, wrapped with `create_sdk_mcp_server(name="weather", version="1.0.0", tools=[...])` and passed as `ClaudeAgentOptions(mcp_servers={"weather": server}, allowed_tools=["mcp__weather__get_temperature"])`. Name format: `mcp__{server_name}__{tool_name}`; wildcard `mcp__weather__*`. The description is what "Claude reads ... to decide when to call it". https://code.claude.com/docs/en/agent-sdk/custom-tools
72. Python schema options: a dict like `{"latitude": float}`, `Annotated[float, "Latitude coordinate"]` for per-field descriptions, or a full JSON Schema dict (needed for enums, ranges, optional fields; the dict form requires every key). https://code.claude.com/docs/en/agent-sdk/custom-tools
73. Tool errors: an uncaught handler exception becomes an error result with the raw message and the loop continues; returning `"is_error": True` with your own text lets you say what failed and what to try. Annotation `readOnlyHint` (default false) controls whether a tool "can be called in parallel with other read-only tools"; other hints `destructiveHint` (default true), `idempotentHint` (default false), `openWorldHint` (default true). Annotations are "metadata, not enforcement". https://code.claude.com/docs/en/agent-sdk/custom-tools
74. Tool count: tool search is on by default and defers SDK MCP tools (Claude sees names, loads schemas on demand); with it off, "every tool in this array consumes context window space on every turn". The page gives no "how many tools is too many" number. https://code.claude.com/docs/en/agent-sdk/custom-tools

**F. Statistical rigour for comparisons**

75. Paper "Adding Error Bars to Evals: A Statistical Approach to Language Model Evaluations" (Evan Miller, arXiv 2411.00640, 1 Nov 2024) treats eval questions as drawn from a super-population. Its five recommendations: standard error of the mean via the Central Limit Theorem; clustered standard errors when questions come in related groups; variance reduction by resampling answers and analysing next-token probabilities; statistical inference on question-level paired differences when comparing two models; power analysis. https://arxiv.org/abs/2411.00640 and https://arxiv.org/html/2411.00640
76. Same paper: "We therefore recommend using the paired version of the standard error estimate wherever practicable"; report "the standard error of the mean alongside (beneath) the mean" and the number of questions; include pairwise differences, pairwise standard errors and score correlations when comparing models; clustered standard errors "can be over 3X larger than naive standard errors"; for the paper's illustrative parameters, "new evals should contain at least 1,000 questions". (The 1,000 figure depends on the paper's parameters; it is not a rule for a 10-task lab.) https://arxiv.org/html/2411.00640 (read through a summarising tool; quotes are as returned, not checked against the PDF, which could not be read as text)
77. The Agent SDK page says its cost numbers are estimates and "approximate budgeting" only (fact 17), so any cost difference smaller than the estimate error cannot be trusted. (Inference from fact 17; see section 7.)

**G. Latency: TTFT versus wall clock**

78. Anthropic's latency page defines "Baseline latency" (time to process the prompt and generate the response) and "Time to first token (TTFT)": "the time it takes for the model to generate the first token of the response, from when the prompt was sent", "particularly relevant when you're using streaming". https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
79. Latency levers on that page: pick a faster model (Haiku 5.5 for speed-critical work), cut input and output tokens, stream. `max_tokens` "cuts it off, perhaps mid-sentence" so it is a blunt tool. Asking for sentence or paragraph limits works better than word counts. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
80. Streaming event order: `message_start`, then per content block `content_block_start`, any number of `content_block_delta`, `content_block_stop`, then one or more `message_delta`, then `message_stop`; `ping` events may appear; `usage` in `message_delta` is cumulative. Python helper: `async with client.messages.stream(...) as stream: async for text in stream.text_stream:` then `await stream.get_final_message()`. Two different quantities follow from the event order (conclusion, section 7): time to first event (the first `content_block_delta`, which with adaptive thinking on may be a thinking delta) and time to first visible text (the first chunk from `text_stream`, which yields text only). The latency page's definition, "the first token of the response", does not say which. Models overview lists thinking as "Adaptive" for all four current models. https://platform.claude.com/docs/en/build-with-claude/streaming and https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
81. `ResultMessage` carries `duration_ms` and `duration_api_ms` (fact 15) for an agent run. The Python reference pages read do not define the difference between the two or give a TTFT field for `query()`; see section 8. https://code.claude.com/docs/en/agent-sdk/python
82. "Comparative latency" for the current lineup: Haiku 5.5 "Fastest", Sonnet 5.5 "Fast", Opus 5.5 and Fable 5.2 "Moderate"; the page notes actual latency "depends on prompt length, output length, and thinking effort". https://platform.claude.com/docs/en/models/overview

## 2. Setup facts

- Needs Python 3.10+ (or Node 18.14+) and an Anthropic account. https://code.claude.com/docs/en/agent-sdk/quickstart
- Install: `python3 -m venv .venv`, `source .venv/bin/activate`, `pip install claude-agent-sdk`. Without a venv, recent Debian/Ubuntu/Homebrew Python can fail with `error: externally-managed-environment`. https://code.claude.com/docs/en/agent-sdk/python
- uv alternative: `uv init` then `uv add claude-agent-sdk`. https://code.claude.com/docs/en/agent-sdk/quickstart
- The SDK bundles a native Claude Code binary, so most installs need no separate Claude Code install. https://code.claude.com/docs/en/agent-sdk/quickstart
- Env var: `ANTHROPIC_API_KEY` (from the Claude Console). The SDK does NOT load `.env` files; export it or load it yourself. Auth errors look like `Not logged in` or `Invalid API key`. https://code.claude.com/docs/en/agent-sdk/quickstart
- Anthropic does not allow third-party developers to offer claude.ai login for agents built on the SDK; use API key auth. https://code.claude.com/docs/en/agent-sdk/overview
- Model: `model="sonnet"` alias is used in the Python reference example. A full model ID was not checked for this topic (see section 8). https://code.claude.com/docs/en/agent-sdk/python
- For the fixed-workflow version that calls the API directly (client SDK, `pip install anthropic`), see the 2.2 brief for setup. (Re-verified 2026-11-27: see "Setup facts for the deepening" below.)
- Cost: every run bills API tokens. Set `max_turns` and `max_budget_usd` on agent runs. Prompt caching is automatic. https://code.claude.com/docs/en/agent-sdk/cost-tracking

### Setup facts for the deepening (added 2026-11, deepening)

- Update to the earlier "Model" bullet: current Claude API model IDs are `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5` (see fact 44). The Agent SDK `model` option still accepts aliases such as `"sonnet"` as shown on the Python reference; passing a full ID from fact 44 was not run. https://platform.claude.com/docs/en/models/overview
- Fixed-workflow version (Client SDK): `pip install anthropic` (Python 3.10+), key in `ANTHROPIC_API_KEY` (the client reads it by default). Optional: `pip install "anthropic[aiohttp]"` for async concurrency. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Structured output for routers: no extra package for the raw `output_config` form; `client.messages.parse(..., output_format=Model)` needs `pydantic`. https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Debug logging for retries: `export ANTHROPIC_LOG=debug` (or `info`). https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Cost: Haiku 5.5 is the cheapest router/classifier model in the table (fact 44). Use it for routing and checker steps to keep lab cost low. Account and API key from the Claude Console are needed (as above).
- No other packages are needed to run the cookbook functions if you write your own `llm_call` and `extract_xml` (they are not in the notebook).

### Setup facts for planning and reflection (added 2026-11)

- No new packages: same `claude-agent-sdk` and `ANTHROPIC_API_KEY` as above. https://code.claude.com/docs/en/agent-sdk/quickstart
- To see todo-tool calls on a model that lacks them by default, set `env={"CLAUDE_CODE_ENABLE_TODO_TOOLS": "1"}` in `ClaudeAgentOptions`. https://code.claude.com/docs/en/agent-sdk/todo-tracking
- Todo tool defaults apply in Claude Code v2.1.268 and later (bundled by the TypeScript Agent SDK from v0.3.268). The page does not give the matching Python package version. https://code.claude.com/docs/en/agent-sdk/todo-tracking
- Plan and reflection loops add LLM calls (planner call, checker call per round), so cost rises with each round; cap rounds. Cost tracking: see fact 17 to 20.

## 3. Reference code

### A. Single agent run that reads the result (quickstart)
Source: https://code.claude.com/docs/en/agent-sdk/quickstart

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, ResultMessage


async def main():
    # Agentic loop: streams messages as Claude works
    async for message in query(
        prompt="Review utils.py for bugs that would cause crashes. Fix any issues you find.",
        options=ClaudeAgentOptions(
            allowed_tools=["Read", "Edit", "Glob"],  # Auto-approve these tools
            permission_mode="acceptEdits",  # Auto-approve file edits
        ),
    ):
        # Print human-readable output
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if hasattr(block, "text"):
                    print(block.text)  # Claude's reasoning
                elif hasattr(block, "name"):
                    print(f"Tool: {block.name}")  # Tool being called
        elif isinstance(message, ResultMessage):
            print(f"Done: {message.subtype}")  # Final result


asyncio.run(main())
```
Unchanged.

### B. Read turns, duration and cost from the ResultMessage
Source: https://code.claude.com/docs/en/agent-sdk/python (ResultMessage example)

```python
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage

async for message in query(prompt="Summarize this repo", options=ClaudeAgentOptions(max_turns=3)):
    if isinstance(message, ResultMessage):
        if message.subtype == "success":
            print(message.result)
        print(f"Turns: {message.num_turns}, Duration: {message.duration_ms} ms")
        print(f"Cost: ${message.total_cost_usd}")
```
Unchanged (a fragment: it needs to sit inside an `async def`).

### C. Add up cost across independent calls
Source: https://code.claude.com/docs/en/agent-sdk/cost-tracking

```python
from claude_agent_sdk import query, ResultMessage
import asyncio


async def main():
    # Track cumulative cost across multiple query() calls
    total_spend = 0.0

    prompts = [
        "Read the files in src/ and summarize the architecture",
        "List all exported functions in src/auth.ts",
    ]

    for prompt in prompts:
        try:
            async for message in query(prompt=prompt):
                if isinstance(message, ResultMessage):
                    cost = message.total_cost_usd or 0
                    total_spend += cost
                    print(f"This call: ${cost}")
        except Exception as error:
            print(f"Call failed: {error}")

    print(f"Total spend: ${total_spend:.4f}")


asyncio.run(main())
```
Changed: removed the long multi-line comment inside `except` (comment only). Logic unchanged.

### D. Watch the agent's plan (todo tool calls) (added 2026-11)
Source: https://code.claude.com/docs/en/agent-sdk/todo-tracking ("Monitor todo changes", Python tab)

```python
import asyncio

from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, ToolUseBlock

async def main():
    try:
        async for message in query(
            prompt="Create a static website with a home page, an about page, and a shared stylesheet, and track progress with todos",
            # Keeps the Task tools on models where Claude Code otherwise doesn't provide them.
            options=ClaudeAgentOptions(max_turns=15, permission_mode="acceptEdits", env={"CLAUDE_CODE_ENABLE_TODO_TOOLS": "1"}),
        ):
            if not isinstance(message, AssistantMessage):
                continue
            for block in message.content:
                if not isinstance(block, ToolUseBlock):
                    continue
                if block.name == "TaskCreate":
                    print(f"+ {block.input.get('subject', '')}")
                elif block.name == "TaskUpdate" and block.input.get("status"):
                    task_id = (
                        block.input.get("taskId")
                        or block.input.get("id")
                        or block.input.get("task_id")
                    )
                    if task_id:
                        print(f"  {task_id} -> {block.input['status']}")
    except Exception as error:
        # A single-shot query() raises after yielding an error result.
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```
Unchanged.

### E. Switch from planning to doing (added 2026-11)
Source: https://code.claude.com/docs/en/agent-sdk/permissions ("During streaming" tab)

```python
import asyncio
from claude_agent_sdk import ClaudeSDKClient, ClaudeAgentOptions


async def main():
    async with ClaudeSDKClient(
        options=ClaudeAgentOptions(
            permission_mode="default",  # Start in default mode
        )
    ) as client:
        await client.query("Help me refactor this code")

        # Change mode dynamically mid-session
        await client.set_permission_mode("acceptEdits")

        # Process messages with the new permission mode
        async for message in client.receive_response():
            if hasattr(message, "result"):
                print(message.result)


asyncio.run(main())
```
Unchanged. A learner exercise would change `"default"` to `"plan"` (not shown on the page as a combined example).

### F. Cookbook: chain, parallel, route (added 2026-11, deepening)
Source: https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/basic_workflows.ipynb (read through a summarising tool; lines are the lines it quoted, not the full cells)

```python
def chain(input: str, prompts: list[str]) -> str:
    result = input
    for i, prompt in enumerate(prompts, 1):
        result = llm_call(f"{prompt}\nInput: {result}")
    return result

def parallel(prompt: str, inputs: list[str], n_workers: int = 3) -> list[str]:
    with ThreadPoolExecutor(max_workers=n_workers) as executor:
        futures = [executor.submit(llm_call, f"{prompt}\nInput: {x}") for x in inputs]
        return [f.result() for f in futures]

# route(): selector_prompt asks for <reasoning>...</reasoning><selection>team name</selection>
#   route_response = llm_call(selector_prompt)
#   reasoning = extract_xml(route_response, "reasoning")
#   route_key = extract_xml(route_response, "selection").strip().lower()
#   selected_prompt = routes[route_key]
#   return llm_call(f"{selected_prompt}\nInput: {input}")
```
Changed: `chain` body shown with the `print` lines omitted (the summary did not return them); `parallel` return line placed inside the `with` block as one statement; `route` shown as comments of the quoted lines only (the full function body and the full `selector_prompt` text were not returned). `llm_call` and `extract_xml` come from a `util` module that was not readable. Not run.

### G. Client SDK: retries, timeouts, request ID (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python (Retries, Timeouts, Request IDs)

```python
import httpx2
from anthropic import Anthropic

client = Anthropic(
    max_retries=0,  # default is 2
)

client.with_options(max_retries=5).messages.create(
    max_tokens=1024,
    messages=[{"role": "user", "content": "Hello, Claude"}],
    model="claude-opus-5-5",
)

client = Anthropic(
    timeout=httpx2.Timeout(60.0, read=5.0, write=10.0, connect=2.0),
)

message = client.messages.create(
    max_tokens=1024,
    messages=[{"role": "user", "content": "Hello, Claude"}],
    model="claude-opus-5-5",
)
print(message._request_id)  # for example, req_018EeWyXxfu5pfWkrYcMdjWG
```
Changed: joined three separate snippets from the page into one block; dropped the `timeout=20.0` and per-request `timeout=5.0` variants. The `with_options(max_retries=5)` and `Timeout(...)` lines are unchanged. Not run.

### H. Streaming helper (for TTFT timing) (added 2026-11, deepening)
Source: https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python (Streaming helpers)

```python
async def main() -> None:
    async with client.messages.stream(
        max_tokens=1024,
        messages=[
            {
                "role": "user",
                "content": "Say hello there!",
            }
        ],
        model="claude-opus-5-5",
    ) as stream:
        async for text in stream.text_stream:
            print(text, end="", flush=True)
        print()

        message = await stream.get_final_message()
        print(message.to_json())


asyncio.run(main())
```
Unchanged (it assumes `client = AsyncAnthropic()` and `import asyncio`; the learner's timing code is an addition, see section 7).

## 4. Versions (checked 2026-11-25)

- `claude-agent-sdk` on PyPI: 0.2.189, released 2026-11-25, requires Python 3.10+. https://pypi.org/project/claude-agent-sdk/ (read via summary)
- Cost-tracking page mentions Python Agent SDK v0.2.144+ for data-residency pricing and v0.2.137 for `ConversationResetMessage`. https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Docs now live at `code.claude.com/docs/en/agent-sdk/...` (the `docs.claude.com` and `platform.claude.com` agent-sdk URLs redirect there).
- Changelog: https://github.com/anthropics/claude-agent-sdk-python/blob/main/CHANGELOG.md (linked from the overview, not opened).

### Versions added 2026-11-27 (deepening)

- `anthropic` on PyPI: 2.14.0, released 2026-11-24, Python 3.10 or later. https://pypi.org/project/anthropic/ (read via summary)
- Per the Python SDK page, version 2.0.0 "is the first to use" API version `2026-10-21`; requests use `anthropic-version` set by the SDK. Upgrading from 0.x has a v1 migration guide. https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- `claude-agent-sdk` version was not re-checked on 2026-11-27; the 0.2.189 figure above is from 2026-11-25.
- Model IDs and prices: see fact 44 (page read 2026-11-27).

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Building effective agents (Anthropic engineering) | https://www.anthropic.com/engineering/building-effective-agents | Workflow vs agent, the five workflow patterns, when to use an agent | 2.2 | 30 min | Essential |
| Agent SDK Python reference | https://code.claude.com/docs/en/agent-sdk/python | `query()`, `ClaudeAgentOptions`, `ResultMessage`, `AgentDefinition` | 6.1 | 30 min (skim) | Essential |
| Track cost and usage | https://code.claude.com/docs/en/agent-sdk/cost-tracking | Reading `total_cost_usd`, `usage`, `model_usage`, caveats | 6.1 | 15 min | Essential |
| Get structured output from agents | https://code.claude.com/docs/en/agent-sdk/structured-outputs | `output_format`, `structured_output`, failure subtypes | 2.3, 6.1 | 15 min | Essential |
| Agent SDK quickstart | https://code.claude.com/docs/en/agent-sdk/quickstart | Install, key, first agent | Python | 20 min | Optional (done in 6.1) |
| Cookbook: patterns/agents | https://github.com/anthropics/anthropic-cookbook/tree/main/patterns/agents | Notebooks for chaining, routing, parallel, evaluator-optimizer | 2.2 | 45 min | Optional |

### Added resources (added 2026-11; checked 2026-11-26)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| How we built our multi-agent research system | https://www.anthropic.com/engineering/multi-agent-research-system | Lead agent plans and saves plan to memory; thinking as planning; interleaved thinking to judge tool results | 6.4 core | 20 min | Essential |
| Agent SDK: Configure permissions (plan mode) | https://code.claude.com/docs/en/agent-sdk/permissions | `plan` mode, `set_permission_mode`, subagent inheritance | 6.1 | 15 min | Essential |
| Agent SDK: Track todos | https://code.claude.com/docs/en/agent-sdk/todo-tracking | Task tools, lifecycle, opt-in env var, monitoring code | 6.1 | 15 min | Essential |
| Cookbook: evaluator_optimizer.ipynb | https://github.com/anthropics/anthropic-cookbook/tree/main/patterns/agents | Reflection as generate, evaluate, feedback loop | 2.2 | 30 min | Optional |
| Claude Code: Permission modes | https://code.claude.com/docs/en/permission-modes | Plan mode in the CLI, plan approval options | 3.1 | 10 min | Optional |

### Resources added 2026-11-27 (added 2026-11, deepening)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Python SDK (Anthropic Client SDK) | https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python | `max_retries`, `timeout`, `APITimeoutError`, `AsyncAnthropic`, streaming helpers, `usage`, `count_tokens` | 2.1 | 25 min | Essential |
| Claude API errors | https://platform.claude.com/docs/en/api/errors | Status codes and error types, mid-stream errors, `request-id` | 2.4 | 15 min | Essential |
| Reducing latency | https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency | Baseline latency, TTFT, model choice, effort, streaming | 2.5 | 10 min | Essential |
| Models overview | https://platform.claude.com/docs/en/models/overview | Current model IDs, prices, comparative latency, default effort | none | 10 min | Essential |
| Give Claude custom tools (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/custom-tools | `@tool`, `create_sdk_mcp_server`, annotations, error results, tool search | 6.1 | 20 min | Essential |
| Adding Error Bars to Evals | https://arxiv.org/abs/2411.00640 | Standard errors, paired differences, clustering, power for eval comparison | basic statistics | 45 min | Optional |
| ReAct paper | https://arxiv.org/abs/2210.03629 | Source of the "reasoning plus acting" loop vocabulary | none | 15 min (abstract) | Optional |
| Cookbook: basic_workflows.ipynb | https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/basic_workflows.ipynb | `chain`, `parallel`, `route` code | 2.2 | 20 min | Optional |

## 6. Maturity

- The five workflow patterns and the workflow-vs-agent distinction: Established (stable Anthropic guidance, widely adopted).
- The Agent SDK (`claude-agent-sdk`, version 0.2.x): Emerging. It is pre-1.0, moved docs hosts, and fields change between versions (for example cost fields and `ConversationResetMessage` notes by version).
- Cost numbers from `total_cost_usd`: estimates, not billing.

### Maturity of planning and reflection (added 2026-11)

- Evaluator-optimizer (reflection with a separate checker): Established, since it is one of the named patterns in the core Anthropic article.
- Plan-then-execute and "reflection" as named patterns: Emerging. The core article does not use the word "reflection"; the names come from the wider community and course material (GAP_ANALYSIS M8), not from an Anthropic page I read.
- Task tools and plan mode in the SDK: Emerging. Defaults differ by model and Claude Code version (see fact 40).

### Maturity of the deepening topics (added 2026-11, deepening)

- Chain, route, parallel with retries and timeouts on the Client SDK: Established (stable API features; the SDK is on a 2.x major and moves API version with the major).
- Voting aggregation rules, parallel guardrail wiring, router confidence thresholds: Emerging as practice; the core page names the patterns but gives no rules (facts 54, 55).
- ReAct as a label for the agent loop: Established in the literature (2022 paper), but not Anthropic's own vocabulary.
- Statistics for LLM evals (error bars, paired differences): Emerging. One 2024 arXiv paper was read; no official Anthropic page on it was found.
- TTFT measurement for agents: Experimental here, because no SDK field or doc for it was found (section 8).

## 7. Team advice, not from the docs

- Compare fairly: same task, same model, same input set, several runs each. One run proves little; agent runs vary in turns and cost.
- Pick a task with a checkable answer (for example, a pass/fail check in code) so "correctness" is a number, not an opinion.
- Measure speed as wall-clock time around the whole run, and cost as the sum of `total_cost_usd` over runs. For the fixed workflow built on the client SDK, compute cost yourself from `usage` tokens and the price table, so label which figure is an estimate.
- Parallel steps in code: run independent calls with `asyncio.gather` (see 1.4). Parallel runs can hit rate limits (2.4).
- A reviewer-style checker can be built as an `AgentDefinition` subagent (inference, not stated on the Python reference page).
- A checker-reviews-writer loop needs a hard cap on rounds, like the 2.2 loop cap, or it can run forever.
- Always set `max_turns` and `max_budget_usd` on the agent version; the free-running agent is the one that can overspend.
- Likely outcome to expect, to be confirmed by the learner's own numbers: the fixed workflow is cheaper and steadier on a task with known steps; the agent wins when steps are unknown.

### Advice on planning and reflection (added 2026-11)

- Two ways to build "plan then execute" in the lab: (a) fixed workflow, one planner call that returns a structured list of steps (reuse `output_format`), then code runs each step; (b) agent with `permission_mode="plan"` or a todo list. Compare cost, speed and correctness against the plain agent, as in the core exercise.
- A plan is only worth its extra call if the task has several dependent steps. Test on a task where a plan helps and one where it does not.
- Reflection is weakest when the checker is the same model with the same prompt and no real signal. Prefer a checker backed by code (tests, schema check) where possible, in line with the "ground truth" fact (28).
- Cap reflection rounds (for example 2 or 3) and stop early on PASS; the cookbook loop has no cap (fact 31).
- Log per-round cost; each round adds a writer call and a checker call.
- Note the cookbook generator prompt is where "reflection" lives in the code: feedback goes into the next writer prompt as context.

### Advice for the deepening topics (added 2026-11, deepening)

None of this is stated by a source.
- Skewed comparison: build the fixed workflow as plain Client SDK calls (cheap, no tool schemas, no loaded system prompt) and the agent through the Agent SDK (which adds Claude Code's own prompt, tools and context handling) and the agent will look worse partly because of overhead, not because it is an agent. State this in the report. Alternatively build the agent on the Client SDK too (the tool loop from 2.2) for a like-for-like run, and run the Agent SDK version as a third arm. Sum `usage` tokens times the price table for the first two arms and use `total_cost_usd` for the Agent SDK arm; label which is which.
- Voting: use an odd number of voters for yes/no tasks so ties cannot happen; for more labels use majority with a threshold and send a no-majority result to a stronger model or a human. Record the vote split as data. Run voters with different prompts or models, since identical prompts at the same settings give correlated errors. Fail closed on a screening vote for a guardrail.
- Routing robustness: use an enum in `output_config.format` so a label cannot be invented; include an explicit `other`/`unsure` label; use `routes.get(key, default_route)` instead of `routes[key]`; on `unsure` or a parse failure send to the stronger model or a clarifying question. Log route counts and spot-check by hand; a router that is wrong 10% of the time silently makes 10% of answers wrong. Test the cheap model as router before trusting it.
- Parallel guardrail: start the screening call and the answer call together with `asyncio.gather`; hold the answer until the screen returns; if the screen flags, discard the answer and cancel the other task. It saves wall time but still pays for both calls, even when the screen blocks.
- Per-step timeouts: set a `timeout` and `max_retries` on the client per step, and an overall `asyncio.timeout(...)` around the whole workflow, because SDK retries multiply the wait (fact 59). Retry only idempotent steps; a step with side effects needs an idempotency design first.
- Tool design for the agent arm: give the agent two or three well described tools, with enums and clear descriptions, rather than many loose ones. Test tools with a dozen sample inputs before the comparison, since a bad tool description will look like a bad agent.
- Statistics: with 10 to 30 tasks, differences of a few points are noise. Run each arm several times per task, score pass/fail per task, report pass rate with a standard error, and compare arms per task (paired). Report the number of tasks and runs. Say "not significant" when the gap is within about two standard errors. Do not claim more than the data supports.
- Latency: record wall-clock for the whole run (always), and for workflow steps also TTFT using the streaming helper (time from request to the first text). For the agent, wall-clock and `duration_api_ms` are what you have; do not report an agent TTFT you did not measure. Run all arms at similar times and similar load; latency varies by time of day.
- ReAct mapping: the free-running agent's loop of reason, tool call, observation is the ReAct shape; describing it in those words helps with interviews, but name the source (the 2022 paper) when you do.

## 8. Could not verify

- A full current model ID for the Agent SDK `model` option; only the alias `"sonnet"` appeared in the pages read. Model pricing page not opened.
- The last 65,705 characters of the Python SDK reference page were not read.
- (Resolved 2026-11 by fact 35: `permission_mode` one-line meanings are on the permissions page.)
- Cookbook notebook code (`chain`, `parallel`, `route`) was not readable; only the directory listing was.
- The PyPI version came from a tool summary, not the raw page. The `anthropic` package version was not re-checked here.
- No code in this brief was run.

### Could not verify for the deepening (added 2026-11, deepening)

- Update 2026-11-27: the earlier items "full current model ID" and "cookbook `chain`/`parallel`/`route` code not readable" are now resolved by facts 44 and 48 to 50 (the notebook was still read through a summarising tool, so quoted lines are not checked against raw cells).
- No official source found for tie-breaking rules, router confidence thresholds, or fallback routes (facts 54, 55). The core page's only voting guidance is the "different vote thresholds to balance false positives and negatives" sentence (fact 54).
- Python SDK page: it documents the beta `@beta_tool` decorator and `client.beta.messages.tool_runner(max_tokens=..., model=..., tools=[...], messages=[...])`, which loops "On every iteration, the runner sends an API request" (re-opened 2026-12-01). Not run here.
- Whether the Agent SDK exposes any TTFT field, and what `duration_ms` vs `duration_api_ms` measure: not found in the pages read.
- The Agent SDK `model` option accepting full IDs like `claude-sonnet-5-5`: not run or shown on a page read.
- Arxiv PDF 2411.00640 could not be read as text; the HTML version was read through a summarising tool, so numbers (3X, 1,000 questions, 2/3 variance bound) are as returned and not checked against the raw text.
- Structured-outputs page: last 12,853 characters (including stop-reason caveats) not read.
- No guidance from Anthropic found on how many agent runs are needed for a fair comparison; nothing in this section was run.
- Cognition-style counterpoints, Anthropic evals-statistics pages: not searched in this run.

### Could not verify for planning and reflection (added 2026-11)

- No Anthropic page found that names "planning pattern" or "reflection pattern" as such; the course references in GAP_ANALYSIS (L03-#2, #3, #6, #13) were not opened in this run.
- Cookbook `evaluator_optimizer.ipynb` function names and tags came from a summarising tool, not raw cells.
- The last 21,905 characters of the Claude Code permission-modes page were not read.
- The Python package version that matches the todo-tool defaults was not shown.
- Which Claude models current docs mark as having task tools by default beyond those listed on the todo page was not checked; model IDs not verified.
