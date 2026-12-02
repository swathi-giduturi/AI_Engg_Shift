# 6.4 Workflow and agent patterns: fixed chains, routing, parallel steps, a checker that reviews a writer, and the free-running agent

**Outcome:** you can build the same task as a fixed workflow and as an agent, and compare them on cost, speed and correctness.

**Maturity:** the workflow patterns and the workflow-versus-agent distinction are **Established**: stable Anthropic guidance that is widely adopted. The tool used to build them here, the Claude Agent SDK (`claude-agent-sdk`, version 0.2.x), is **Emerging**: it is pre-1.0, its docs moved hosts, and fields change between versions. Cost numbers the SDK reports are estimates, not billing data. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents), [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**Maturity of the planning and reflection material (added 2026-11):** the evaluator-optimizer loop (reflection with a separate checker) is **Established**, because it is a named pattern in the core Anthropic article. "Plan-then-execute" and "reflection" as named patterns are **Emerging**: the core article does not use the word "reflection", and those names come from the wider community and course material, not from an Anthropic page the brief read. Task tools and plan mode in the SDK are **Emerging**: defaults differ by model and Claude Code version. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents), [todo-tracking](https://code.claude.com/docs/en/agent-sdk/todo-tracking))

**Maturity of the deepening material (added 2026-11, deepening):** chain, route and parallel with retries and timeouts on the Client SDK are **Established** (stable API features; the SDK is on a 2.x major). Voting rules, parallel guardrail wiring and router confidence thresholds are **Emerging** as practice: the core page names the patterns but gives no rules. "ReAct" as a label for the agent loop is **Established** in the literature (a 2022 paper) but is not Anthropic's own vocabulary. Statistics for comparing LLM runs is **Emerging** (one 2024 paper was read). Measuring time to first token for an agent is **Experimental**: no SDK field for it was found. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents), [ReAct paper](https://arxiv.org/abs/2210.03629), [Error Bars paper](https://arxiv.org/abs/2411.00640))

**Cost note:** this topic calls a model, so running the lab has a small cost. Every run bills API tokens. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." Notice the two words: *agents* and *workflows*. They are different designs. This lesson teaches both, and teaches you to choose between them with numbers you measured.

**In real systems**

Not every problem needs an agent. Anthropic's guidance is to start with the simplest solution, such as a single model call with retrieval and examples, and to add complexity only when it demonstrably improves outcomes. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

The reason is cost and risk. Agentic systems "often trade latency and cost for better task performance." A free-running agent brings "higher costs, and the potential for compounding errors." ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

So an engineer needs two skills. The first is knowing the standard shapes a system can take. The second is measuring two shapes against each other on the same task. This lesson gives you both. Topic 6.5 then uses them to choose an architecture, and 6.6 builds the one pattern we leave out here (a lead agent with workers).

---

## 2. Prerequisites

You need two earlier topics.

- **6.1 Agent SDK basics.** You must be able to install `claude-agent-sdk`, call `query()` with `ClaudeAgentOptions`, loop over the messages with `async for`, and read the final `ResultMessage`. You must also know the permission modes from 6.1; this lesson does not re-explain them, except that section 3.9 explains plan mode, and the brief's fact 35 (permissions page) gives the one-line meaning of every mode.
- **2.3 Structured output.** You must be able to describe an answer with a Pydantic model, validate the model's output against it, and handle a validation failure. (2.3 rests on 2.2, so you also know the hand-written agent loop and why it needs a turn cap.)

Two ideas from earlier topics appear briefly: `asyncio.gather` for running calls at the same time (1.4), and rate limits (2.4). You can follow the lesson without them, but the parallel pattern uses the first.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 Workflow or agent: who decides the next step?

Both designs use a model and may use tools. The difference is who is in control of the path.

- A **workflow** is a system "where LLMs and tools are orchestrated through predefined code paths." Your code decides the steps and their order. The model fills in each step.
- An **agent** is a system "where LLMs dynamically direct their own processes and tool usage, maintaining control over how they accomplish tasks." The model decides the steps.

Source for both definitions: [building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents). (LLM means large language model, the kind of model you met in 1.7.)

A simple test: read your Python. If you can point to the line that says "now do step 2", it is a workflow. If the model picks what happens next, it is an agent.

### 3.2 Pattern 1: the fixed chain (prompt chaining)

**Prompt chaining** splits a task into model calls that run one after another. Each call works on the output of the call before it. Between calls, your code can run a check. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

We call such a check a **gate**: ordinary code that inspects one step's output and decides whether the chain may continue.

- *Use it when* the task "can be easily and cleanly decomposed into fixed subtasks".
- *The trade-off:* you "trade off latency for higher accuracy, by making each LLM call an easier task." **Latency** means how long the user waits. Two calls take longer than one, but each call has a smaller job.

Source: [building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)

### 3.3 Pattern 2: routing

**Routing** classifies an input and sends it to a specialised follow-up task or model. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

- *Use it for* "complex tasks where there are distinct categories that are better handled separately".
- *A cost benefit:* easier inputs can go to a smaller, cheaper model.

Source: [building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)

In code, routing is a classification step followed by an `if` (or a dictionary lookup) on its result.

### 3.4 Pattern 3: parallel steps (parallelization)

**Parallelization** runs several model calls at the same time and then combines their outputs in code. It has two variants. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

- **Sectioning:** the task is cut into independent subtasks, and they run in parallel.
- **Voting:** the same task runs several times, to get diverse outputs.

*Use it* for speed, or "when multiple perspectives or attempts are needed for higher confidence results". ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

The subtasks are fixed in your code. That is what keeps this a workflow.

### 3.5 Pattern 4: a checker that reviews a writer (evaluator-optimizer)

In the **evaluator-optimizer** pattern, one model call generates something. A second call evaluates it and gives feedback. The two repeat in a loop. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) In this lesson we call the first one the **writer** and the second one the **checker**.

It is "particularly effective when we have clear evaluation criteria, and when iterative refinement provides measurable value." ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

Read that condition carefully. If you cannot write down what "good" means, the checker has nothing to check against.

### 3.6 The pattern we leave for later: orchestrator-workers

In **orchestrator-workers**, "a central LLM dynamically breaks down tasks, delegates them to worker LLMs, and synthesizes their results." It differs from parallelization because the "subtasks aren't pre-defined, but determined by the orchestrator based on the specific input." ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

Topic 6.6 builds it. You only need to recognise the name here.

### 3.7 The free-running agent

An **autonomous agent** is a model using tools in a loop, choosing each next action from what the last action returned. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) This is the loop you wrote by hand in 2.2 and ran through the SDK in 6.1.

- *Use it for* "open-ended problems where it's difficult or impossible to predict the required number of steps".
- *The price:* "higher costs, and the potential for compounding errors." A **compounding error** is a mistake in an early step that later steps build on.

Source: [building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)

### 3.8 The three things you will measure

| Measure | What it means here | Where the number comes from |
|---|---|---|
| **Cost** | Money spent on one run of the task. | `total_cost_usd` on each `ResultMessage`, added up by you. It is an estimate. |
| **Speed** | Wall-clock time: real seconds from start to finish of the whole run. | A timer around the run. |
| **Correctness** | Whether the answer is right. | A pass/fail check in code against a known expected answer. |

The first source is [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking). The second and third rows are the content team's advice, not statements from the docs: pick a task with a checkable answer, so that "correctness" is a number and not an opinion.

### 3.9 Planning and reflection (added 2026-11)

Two more ideas sit on top of the patterns above. Take them one at a time.

**Planning.** A **plan** is a list of steps written down before the work starts. In Anthropic's wording, agents "plan and operate independently", and a core principle is to "prioritize transparency by explicitly showing the agent's planning steps." The page does not say "reflect" or "reflection". ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) A plan can be built two ways (content team's advice):

- **Plan in code (a workflow).** One planner call returns a structured list of steps. Then your code runs each step. You decide the loop; the model only writes the list.
- **Plan inside the agent.** The agent keeps its own plan. Two SDK tools for this are plan mode and the todo list, explained next.

**Plan mode.** In the Agent SDK, `permission_mode="plan"` means "Claude explores and plans." Edits made with Claude's file tools go to your `canUseTool` callback (a function you write that approves or denies a tool call), even when an allow rule matches them. Use it when you want a plan first, such as before a large change. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) Plan mode holds for subagents: if the main session is in `plan`, a subagent that sets `permissionMode: "acceptEdits"` still runs in plan mode. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) You can change the mode mid-session with `await client.set_permission_mode("acceptEdits")` on a `ClaudeSDKClient`, for example after you review the plan. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**The todo list as a visible plan.** Claude can keep a task list with the tools `TodoWrite`, `TaskCreate`, `TaskGet`, `TaskUpdate` and `TaskList`. A task starts as `pending`, becomes `in_progress` when work starts, and is completed when done. A `TaskUpdate` with `status: "deleted"` removes it. ([todo-tracking](https://code.claude.com/docs/en/agent-sdk/todo-tracking)) These tools are on by default only for Claude Opus 4.7, Claude Sonnet 4.6, Claude Haiku 4.5 and earlier models. Newer models "track multi-step work without a written todo list". To opt in, name a tool in `allowed_tools`, list it in `tools`, or set `CLAUDE_CODE_ENABLE_TODO_TOOLS=1` in the `env` option. ([todo-tracking](https://code.claude.com/docs/en/agent-sdk/todo-tracking))

**Reflection.** **Reflection** means the system looks at its own draft, judges it, and improves it. This lesson already taught the shape: it is the evaluator-optimizer loop from 3.5, where "one LLM call generates a response while another provides evaluation and feedback in a loop." ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) In Anthropic's multi-agent research system, subagents "plan, then use interleaved thinking after tool results to evaluate quality." (Content team's gloss, not from the brief: **interleaved thinking** means the model thinks between tool calls, not only before the first one.) ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**Ground truth.** The same article says "it's crucial for the agents to gain 'ground truth' from the environment at each step" to assess progress. For coding, "Agents can iterate on solutions using test results as feedback." ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) So a checker backed by a real signal (a test, a schema check) is stronger than a checker that only gives an opinion. The brief's advice agrees: reflection is weakest when the checker is the same model with the same prompt and no real signal. (Content team's advice.)

**Why plans are written down.** The research system's lead agent "begins by thinking through the approach and saving its plan to Memory to persist the context", because "if the context window exceeds 200,000 tokens it will be truncated". It "uses thinking to plan its approach", and extended thinking "can serve as a controllable scratchpad". (Content team's gloss, not from the brief: the **context window** is the maximum amount of text, counted in tokens, that the model can hold in view at once; **extended thinking** is a mode where the model writes out reasoning before it answers, and that reasoning works like a scratchpad.) ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

### 3.10 Workflow steps as plain Client SDK calls (added 2026-11, deepening)

So far each workflow step was a `query()` call. That is a full agent loop inside every step. There is a plainer way.

- The **Agent SDK** is "Claude Code's tools, agent loop and context management as a library". With the **Client SDK** you write the tool loop yourself, or use the beta tool runner. ([overview](https://code.claude.com/docs/en/agent-sdk/overview))
- The Client SDK needs `pip install anthropic` and Python 3.10 or later. One call is `client.messages.create(max_tokens=..., messages=[...], model=...)`. The answer text is in the blocks where `block.type == "text"`. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- Every response carries exact token counts in `message.usage` (for example `Usage(input_tokens=25, output_tokens=13)`). `client.messages.count_tokens(model=..., messages=[...])` returns `.input_tokens` before you send. So a fixed workflow can add up `usage` over its steps. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

Why this matters for your comparison. The two SDKs report cost differently. The Agent SDK gives `total_cost_usd`, a client-side estimate. The Client SDK gives only token counts, so a workflow cost is tokens times the price table. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) Comparing an Agent SDK dollar figure with a self-computed one mixes two methods. (Conclusion by the content team.)

There is a second skew. A plain Client SDK call has no tool schemas and no Claude Code prompt. An Agent SDK run adds Claude Code's own prompt, tools and context handling. So the agent can look worse partly because of overhead, not because it is an agent. (Content team's advice, not stated by a source.) To be fair, use three arms:

1. Workflow on the Client SDK (one step = one API call).
2. Agent built on the Client SDK (the 2.2 tool loop), for a like-for-like agent.
3. Agent on the Agent SDK.

Sum `usage` tokens times the price table for arms 1 and 2. Use `total_cost_usd` for arm 3. Label which figure is which.

Current model IDs and base prices, per million tokens (input / output): ([models overview](https://platform.claude.com/docs/en/models/overview))

| Model ID | Input / output | Note |
|---|---|---|
| `claude-fable-5-2` | $8 / $40 | Comparative latency "Moderate" |
| `claude-opus-5-5` | $4 / $20 | "Moderate" |
| `claude-sonnet-5-5` | $2 / $10 | "Fast" |
| `claude-haiku-5-5` | "From $0.10" / "From $0.50" | "Fastest"; for "classification, extraction, and routing" |

Batch API requests are 50% off. Prompt cache reads cost 10% of the base input price (2.5% on Claude Fable 5.2, 5% on Opus 5.5 and Sonnet 5.5). ([models overview](https://platform.claude.com/docs/en/models/overview)) The table also lists a default `effort` per model (`high` for Sonnet 5.5, `medium` for Opus 5.5 and Haiku 5.5) and says thinking is "Adaptive". So two models, or a workflow step and an agent turn, can differ in hidden thinking tokens. Compare with the same model and the same effort. ([models overview](https://platform.claude.com/docs/en/models/overview)) `output_config={"effort": "low"}` is the setting the latency page uses with `claude-haiku-5-5`; leave room in `max_tokens` for thinking. ([reducing latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

### 3.11 The three workflow patterns in the cookbook code (added 2026-11, deepening)

Anthropic's cookbook notebook `basic_workflows.ipynb` has real code for chain, parallel and route. It was read through a summarising tool, so quoted lines are not checked against the raw cells. ([basic_workflows.ipynb](https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/basic_workflows.ipynb))

- `chain(input, prompts)` loops over the prompts and feeds each result into the next call with `llm_call(f"{prompt}\nInput: {result}")`. **It has no check between steps.** Your own gate is the improvement.
- `parallel(prompt, inputs, n_workers=3)` uses `ThreadPoolExecutor`, submits `llm_call` per input, and returns `[f.result() for f in futures]`. This is sectioning (one prompt, many inputs). It is not voting and does no aggregation. `f.result()` re-raises a worker's exception, so one failed call fails the whole `parallel` call.
- `route(input, routes)` asks the model to explain its reasoning, then answer in `<reasoning>` and `<selection>` tags. It parses them with `extract_xml`, then does `routes[route_key]`, a plain dictionary lookup with no default. A key the model invents raises `KeyError`.
- `llm_call` and `extract_xml` come from a `util` module that is not in the notebook. The notebook does not name a model in its visible content, so use the IDs in 3.10.

### 3.12 Voting: how to combine votes and break ties (added 2026-11, deepening)

Voting runs the same task several times. Anthropic's examples: several different prompts review code and flag vulnerabilities; several prompts evaluate different aspects of whether content is inappropriate. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) The page says outputs are "aggregated programmatically". Its content-moderation example involves "requiring different vote thresholds to balance false positives and negatives". That is the one piece of official guidance: choose the threshold by which error costs more. **It gives no tie-break rule and no fallback rule, and nothing on handling disagreement.** ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) Content team's teaching line (not from the page): a stricter threshold (for example, 2 of 3 voters must flag) lowers false positives and raises false negatives; a looser one (1 of 3 flags) does the reverse. The numbers are examples. Ties and fallbacks are your design choices. The content team's advice (not from a source):

- For a yes/no task, use an **odd** number of voters so a tie cannot happen.
- For more labels, take the majority. If no label has a majority, send the case to a stronger model or a human.
- Treat an unparsable vote as its own value, not as a yes or no.
- Record the vote split as data.
- Vary the prompts or models. Identical prompts at the same settings give correlated errors, so the votes are not independent.
- Voting multiplies cost by the number of voters.

### 3.13 Routing robustness (added 2026-11, deepening)

Anthropic's routing examples: customer-service queries (general questions, refund requests, technical support), and sending easy or common questions to smaller models (the page names Claude Haiku 4.5) and hard or unusual ones to more capable models (it names Claude Sonnet 4.5). Current IDs are in 3.10. **The page gives no low-confidence or fallback rule.** ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

What the docs do give is a way to make the router's answer machine-checkable: structured output. `client.messages.parse(..., output_format=PydanticModel)` sends the schema as `output_config.format`, validates the response and returns `response.parsed_output`. The raw form is `output_config={"format": {"type": "json_schema", "schema": {...}}}`. `enum` and `const` are supported in the schema, so a route label can be an enum. ([structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)) The brief read only the first 100,000 of 112,853 characters of that page, so the stop-reason caveats were not read.

Content team's advice for a robust router (not from a source):

- Constrain the label to an enum, so a label cannot be invented.
- Include an explicit `other` or `unsure` label.
- Use `routes.get(key, default_route)`, not `routes[key]`, so a bad key cannot raise `KeyError`.
- On `unsure` or a parse failure, send the case to the stronger model or ask a clarifying question.
- Log route counts and spot-check by hand. A router wrong 10% of the time silently makes 10% of answers wrong.
- Test the cheap model as the router before you trust it.

### 3.14 Parallel guardrails (added 2026-11, deepening)

Anthropic lists this sectioning example: "one model instance processes user queries while another screens them". The screen runs beside the answer, not in series. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) The page does not say what to do when the screen and the answer disagree. Content team's advice: start both calls together; hold the answer until the screen returns; if the screen flags, discard the answer and cancel the other task. It saves wall-clock time, but you still pay for both calls even when the screen blocks. Fail closed: if the screen's reply is anything other than a clear pass, block.

### 3.15 Agent-computer interface (tool design) and ReAct (added 2026-11, deepening)

An **agent-computer interface (ACI)** is the set of tools, with their descriptions and arguments, that an agent works through. Anthropic says to "plan to invest just as much effort" in the ACI as in human-computer interfaces. Tips from the page: ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

- "Put yourself in the model's shoes."
- A good tool definition "often includes example usage, edge cases, input format requirements".
- Write the description like "a great docstring for a junior developer on your team".
- "Test how the model uses your tools: Run many example inputs."
- "Poka-yoke your tools. Change the arguments so that it is harder to make mistakes." (**Poka-yoke** is a manufacturing word for error-proofing.) Example from the page: the team "changed the tool to always require absolute filepaths" and "found that the model used this method flawlessly".
- Format advice: give the model "enough tokens to 'think' before it writes itself into a corner", keep the format close to what the model has seen in text on the internet, and avoid "formatting 'overhead'" such as counting lines.

The same page says it is "common to include stopping conditions (such as a maximum number of iterations)", and to test "extensively ... in sandboxed environments, along with the appropriate guardrails." Agents suit customer support ("Success can be clearly measured through user-defined resolutions") and coding ("Code solutions are verifiable through automated tests"). ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

In the Agent SDK, a custom tool is `@tool(name, description, input_schema)` on an `async def handler(args)`, wrapped with `create_sdk_mcp_server(name="weather", version="1.0.0", tools=[...])`. You pass it as `ClaudeAgentOptions(mcp_servers={"weather": server}, allowed_tools=["mcp__weather__get_temperature"])`. The name format is `mcp__{server_name}__{tool_name}`, with the wildcard `mcp__weather__*`. The description is what "Claude reads ... to decide when to call it". ([custom tools](https://code.claude.com/docs/en/agent-sdk/custom-tools)) Schema options in Python: a dict like `{"latitude": float}`, `Annotated[float, "Latitude coordinate"]` for per-field descriptions, or a full JSON Schema dict, which you need for enums, ranges and optional fields. ([custom tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

Tool errors: an uncaught handler exception becomes an error result with the raw message, and the loop continues. Returning `"is_error": True` with your own text lets you say what failed and what to try. The annotation `readOnlyHint` (default false) controls whether a tool "can be called in parallel with other read-only tools". Other hints are `destructiveHint` (default true), `idempotentHint` (default false) and `openWorldHint` (default true). Annotations are "metadata, not enforcement". ([custom tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

Tool count: tool search is on by default and defers SDK MCP tools (Claude sees names and loads schemas on demand). With it off, "every tool in this array consumes context window space on every turn". The page gives no "how many tools is too many" number. ([custom tools](https://code.claude.com/docs/en/agent-sdk/custom-tools)) Content team's advice: give the agent two or three well-described tools with enums, and test them on a dozen sample inputs before the comparison, since a bad description will look like a bad agent.

**ReAct.** The word does not appear on the Anthropic page. It comes from the paper "ReAct: Synergizing Reasoning and Acting in Language Models" (Yao and others, submitted 6 Oct 2022): the model produces "reasoning traces and task-specific actions in an interleaved manner". Traces help "set, monitor, and revise its plans", and actions "query outside sources". ([arXiv 2210.03629](https://arxiv.org/abs/2210.03629)) The free-running agent loop (think, call a tool, read the result, repeat) has the same shape. That mapping is the content team's conclusion. In an interview, say it and name the 2022 paper.

### 3.16 Retries, backoff, timeouts and errors in a workflow step (added 2026-11, deepening)

A workflow step on the Client SDK is one HTTP request. Things go wrong, so know the defaults. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

- **Retries.** "By default, the SDK retries certain errors up to two times (three attempts in all)": connection errors, timeouts, 408, 409, 429 and 5xx. An `x-should-retry` header (`true` or `false`) overrides the status. Between attempts the SDK waits as long as the `retry-after` header says, or uses "a short exponential backoff". (**Exponential backoff** means each wait is longer than the last.) Set `Anthropic(max_retries=0)` (default 2), or per request `client.with_options(max_retries=5).messages.create(...)`.
- **Timeouts.** "By default requests time out after 10 minutes." Set `Anthropic(timeout=20.0)`, or `httpx2.Timeout(60.0, read=5.0, write=10.0, connect=2.0)`, or per request `client.with_options(timeout=5.0)`. On timeout the SDK raises `APITimeoutError`. Because "requests that time out are retried twice by default", a 20 s timeout can mean about 60 s of waiting plus backoff before the error reaches your code. (The 60 s figure is arithmetic from the two statements.)
- **Long requests.** For a non-streaming request expected to take longer than about 10 minutes, the SDK "raises a `ValueError`". Passing `stream=True` or overriding `timeout` turns that off.
- **HTTP client.** The SDK now sends requests with `httpx2`, an API-compatible fork of `httpx`. A client you pass as `http_client` must be an `httpx2` client, or the SDK raises `TypeError`. Use `DefaultHttpxClient` or `DefaultAsyncHttpxClient`.
- **Error classes.** The SDK raises a subclass of `anthropic.APIError`. `APIConnectionError` covers cannot-reach and timeouts (its subclass `APITimeoutError` holds the underlying error in `__cause__`). `APIStatusError` carries `status_code` and `response`. Every response has a public `_request_id` (from the `request-id` header); log it.
- **Async.** `AsyncAnthropic` has the same interface (`await client.messages.create(...)`). `pip install "anthropic[aiohttp]"` plus `http_client=DefaultAioHttpClient()` is the documented option for better concurrency. The sync client in threads, as the cookbook does, also works.

HTTP errors from the API: 400 `invalid_request_error`, 401 `authentication_error`, 402 `billing_error`, 403 `permission_error`, 404 `not_found_error`, 409 `conflict_error`, 413 `request_too_large`, 429 `rate_limit_error`, 500 `api_error`, 504 `timeout_error`, 529 `overloaded_error`. A 429 caused by a tier spend cap has no `retry-after` header and keeps failing. ([errors](https://platform.claude.com/docs/en/api/errors)) In streaming, an error can arrive after the API already returned 200, as an event such as `{"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}`. "The SDK doesn't retry an error in a stream"; the stream ends and your reading code gets an exception. ([errors](https://platform.claude.com/docs/en/api/errors), [streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

On the Agent SDK side, `max_turns` and `max_budget_usd` are the agent's equivalents of a step timeout and cost cap. No per-step timeout was described in the pages read. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) For retry debugging on the Client SDK, set `export ANTHROPIC_LOG=debug` (or `info`). ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

Content team's advice (not from a source): set a `timeout` and `max_retries` per step, and an overall timeout around the whole workflow, because SDK retries multiply the wait. Retry only **idempotent** steps (running the step twice does the same as running it once). A step with side effects needs an idempotency design first.

### 3.17 Statistics for the comparison (added 2026-11, deepening)

Your lab compares two designs on a handful of tasks. Small samples are noisy. The paper "Adding Error Bars to Evals" (Evan Miller, arXiv 2411.00640) treats eval questions as drawn from a larger population. Its five recommendations: standard error of the mean via the Central Limit Theorem; clustered standard errors when questions come in related groups; variance reduction by resampling answers; inference on question-level **paired differences** when comparing two models; and power analysis. ([arXiv 2411.00640](https://arxiv.org/abs/2411.00640)) A **standard error** (SE) measures how much a mean would wobble if you re-drew the sample. A **paired** comparison subtracts the two arms' scores on the same task, then analyses those differences.

Quotes as returned by a summarising tool (the PDF could not be read as text): "We therefore recommend using the paired version of the standard error estimate wherever practicable"; report the SE beside the mean and the number of questions; clustered SEs "can be over 3X larger than naive standard errors"; for the paper's example parameters, "new evals should contain at least 1,000 questions". That 1,000 figure depends on the paper's parameters. It is not a rule for a 10-task lab. ([arXiv HTML](https://arxiv.org/html/2411.00640))

The Agent SDK calls its cost numbers estimates for "approximate budgeting" only, so any cost gap smaller than the estimate error cannot be trusted. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking)) (Inference.) Content team's advice: with 10 to 30 tasks, a gap of a few points is noise. Run each arm several times per task, score pass or fail per task, report the pass rate with a standard error, and compare arms per task. Report the number of tasks and runs. Say "not significant" when the gap is within about two standard errors. No Anthropic guidance was found on how many runs make a fair comparison.

### 3.18 Latency: time to first token versus wall clock (added 2026-11, deepening)

Anthropic's latency page defines "baseline latency" (time to process the prompt and generate the response) and **time to first token (TTFT)**: "the time it takes for the model to generate the first token of the response, from when the prompt was sent". It matters "when you're using streaming". Levers: a faster model, fewer input and output tokens, streaming. `max_tokens` "cuts it off, perhaps mid-sentence", so it is a blunt tool; asking for sentence or paragraph limits works better than word counts. ([reducing latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency)) Actual latency "depends on prompt length, output length, and thinking effort". ([models overview](https://platform.claude.com/docs/en/models/overview))

Streaming event order: `message_start`; for each content block `content_block_start`, any number of `content_block_delta`, `content_block_stop`; then one or more `message_delta`; then `message_stop`. `ping` events may appear. `usage` in `message_delta` is cumulative. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)) These are two different measures, not one. Haiku 5.5 and Sonnet 5.5 use adaptive thinking ([models overview](https://platform.claude.com/docs/en/models/overview)), so with thinking on, the first `content_block_delta` may be a thinking delta, while `text_stream` yields only text. Name them separately: **time to first event** (first `content_block_delta`) and **time to first visible text** (first chunk from `text_stream`). The latency page's wording, "the first token of the response", does not say which. The `timed_step` code below measures time to first visible text. Label which one you report. (Conclusion from the event order and the thinking row.)

For an agent run, `ResultMessage` has `duration_ms` and `duration_api_ms`. **The pages read do not define the difference between them, and no TTFT field for `query()` was found.** ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) So for the agent, report wall-clock time you measured. Do not report an agent TTFT you did not measure. Wall-clock time is what a user waits; TTFT is what a user waits before text starts to appear. Run all arms at similar times and similar load, since latency varies. (Content team's advice.)

---

## 4. Architecture and execution flow

### Diagram: the five shapes

```text
1. Fixed chain
   input -> [model call A] -> (gate: code check) -> [model call B] -> output
                                    |
                                    +-- fail -> stop

2. Routing
                           +-> [handler for category X] -+
   input -> [classify] ----+-> [handler for category Y] -+-> output
          (code picks one) +-> [handler for category Z] -+

3. Parallel steps
           +-> [model call 1] -+
   input --+-> [model call 2] -+-> (code combines the outputs) -> output
           +-> [model call 3] -+

4. Checker reviews a writer
   input -> [writer] -> [checker] -- pass --> output
               ^            |
               +- feedback -+     (your code caps the number of rounds)

5. Free-running agent
   input -> [model] -> tool call -> tool result -> [model] -> ... -> output
            (the model decides each next step; limits stop it)
```

In shapes 1 to 4, every arrow is a line of your Python. In shape 5, the arrows inside the loop are chosen by the model.

### Diagram: the comparison you will build

```mermaid
flowchart LR
    T[Same task, same model, same input] --> W[Fixed workflow: classify, gate, reply]
    T --> A[Agent: one query with a tool and limits]
    W --> M[Measure: cost, seconds, correct?]
    A --> M
    M --> R[Results table]
```

### Step by step: the fixed workflow

The example task is support triage: read one support ticket, decide its category, and write a short reply.

1. **Your code reads the ticket file.** No model is involved.
2. **Your code calls `query()` for step A, "classify".** Each `query()` call starts a new session with no memory of earlier calls, unless you pass `continue_conversation=True` or `resume`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) So everything step A needs must be in its prompt.
3. **The SDK streams messages and ends with a `ResultMessage`.** The `async for` loop ends when Claude finishes or hits an error. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart)) The `ResultMessage` carries `subtype`, `is_error`, `num_turns`, `duration_ms`, `total_cost_usd`, `result` and `structured_output`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
4. **Your code runs the gate.** It treats the step as failed when `is_error` is true or `structured_output` is absent, even if `subtype` is `"success"`. ([structured-outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs)) Then it validates the data against a Pydantic model. If the gate fails, the chain stops.
5. **Your code calls `query()` for step B, "reply".** It is a second, independent session. Your code passes the category from step A inside the prompt, because step B remembers nothing.
6. **Your code adds up the cost.** Independent `query()` calls each report only their own cost, so you add the totals yourself. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

### Step by step: the agent

1. **Your code calls `query()` once**, with the whole task, a tool it may use, and two limits: `max_turns` and `max_budget_usd`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
2. **The SDK runs the loop for you.** It handles "orchestration, tool execution, context management, and retries". ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart)) The model decides whether to read the file, how many times, and when it is done.
3. **The run ends with one `ResultMessage`.** Its `subtype` tells you how it ended. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

| `subtype` | Meaning |
|---|---|
| `success` | The run finished. |
| `error_during_execution` | An error interrupted the run. |
| `error_max_turns` | The run hit `max_turns`. |
| `error_max_budget_usd` | The run hit the budget. |
| `error_max_structured_output_retries` | No valid structured output after the SDK's retries. |

Source: [python reference](https://code.claude.com/docs/en/agent-sdk/python)

4. **Your code reads cost from that message, whatever the subtype.** Error results carry cost too. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

### One honest caveat about this design

In this lesson both versions are built on `query()`, so that both report cost the same way. That means each workflow step still runs the SDK's loop inside one call. What makes the first version a workflow is that the *order of steps* is fixed in your Python. The brief also names another route: build the fixed workflow on the client SDK (`anthropic`, as in 2.2), where one step is exactly one API call. On that route you compute cost yourself from `usage` tokens and a price table. That route is now explained in 3.10 (setup, `usage`, prices) and shown in the section 5 example "Fixed workflow on the Client SDK" (added 2026-11, deepening). Its setup was re-checked on 2026-11-27 against the Python SDK page. Use it as the first arm of a fair comparison.

**Flow of a Client SDK workflow step with reliability (added 2026-11, deepening)**

```text
overall timeout (asyncio.wait_for) around the whole workflow
  step: request -> [API] -> ok -> add usage tokens -> gate -> next step
                     |
                     +-> 408/409/429/5xx/timeout -> SDK waits (retry-after or backoff)
                         -> retry (default: up to 2 more tries)
                     +-> still failing -> APITimeoutError / APIStatusError
                         -> your code: log status and _request_id, stop or fall back

Parallel guardrail:
  input -> [screen call]  --\
        -> [answer call]  ---+-> hold answer until screen returns
                               flagged or unclear -> discard answer, cancel task
                               clear pass         -> release answer
```

Step by step:

1. Your code sends one request per step with its own `timeout` and `max_retries`. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
2. If the request fails with a retryable error, the SDK waits (the `retry-after` header, or a short exponential backoff) and tries again. After the last try it raises an exception. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
3. Your code catches the exception, logs the status code and request ID, and decides: stop, fall back to another model, or report failure.
4. On success, your code adds `message.usage` input and output tokens to a running tally, and runs the gate.
5. The overall timeout caps the total wait, because retries multiply it. (Content team's advice.)

This design has a side effect you must watch for. A `query()` step is a full agent loop, so a "fixed" step may call tools, take several turns, and carry extra context. That would weaken the claim that fixed steps are cheaper and steadier. So read `num_turns` from every step's `ResultMessage` ([python reference](https://code.claude.com/docs/en/agent-sdk/python)). Compare each workflow step's `num_turns` with the single-step value you measure first in the lab. A step with a higher value was not one plain call. Record that in your results table.

A second risk: the SDK may load settings, skills, commands and memory from `.claude/` folders and a `CLAUDE.md` near your script. The brief did not read the overview's configuration-loading section, so this is unverified here. Check the [overview](https://code.claude.com/docs/en/agent-sdk/overview), and run the lab from a folder outside this workspace so a project `CLAUDE.md` cannot change your cost numbers.

Finally, giving an Agent SDK workflow step no tools at all (for example `tools=[]`) is untested. (The Client SDK step in section 5 has no tools by construction.) The brief does not show it works.

### Planning and reflection: flow (added 2026-11)

```text
6. Plan, then execute (workflow version)
   task -> [planner: returns a list of steps] -> (gate: validate list, cap length)
        -> code loop: for each step -> [worker call] -> collect result -> output

7. Plan, then execute (agent version)
   task -> [agent in plan mode, or keeping a todo list] -> plan visible to you
        -> (you approve, or switch the mode) -> agent does the work

8. Reflection with a real signal
   input -> [writer] -> (code check: tests / schema / rules) -> [checker model]
              ^                         |                            |
              +---- feedback -----------+-------- fail --------------+
   (stop early on PASS; code caps the rounds)
```

Step by step, plan-then-execute in code:

1. **Your code calls a planner.** The prompt says "list the steps, do not do them". It asks for structured output, as in Part 2.
2. **Your code gates the plan.** Same gate as before: `is_error`, absent `structured_output`, then Pydantic validation. Your code also cuts the list to a maximum length.
3. **Your code loops over the steps.** Each worker call is a new session with no memory, so each prompt carries the task, the plan and the results so far. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
4. **Your code adds up cost,** planner call plus every worker call. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

Step by step, reflection with a real signal:

1. The writer produces a draft.
2. Your code runs a check that needs no model (a test, a schema check, a rule). Its result is the ground truth.
3. A checker model may add a judgment. Feedback from both goes into the next writer prompt as context. The cookbook generator prompt works this way: feedback goes into the next writer prompt, and the model is asked to reflect on it. ([evaluator_optimizer.ipynb](https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/evaluator_optimizer.ipynb))
4. The loop stops early on PASS, or when your round cap runs out.

The cookbook notebook `evaluator_optimizer.ipynb` defines `generate(prompt, task, context="")`, `evaluate(prompt, content, task)` and `loop(task, evaluator_prompt, generator_prompt)`. The generator answers in `<thoughts>` (understanding and planned improvements) and `<response>`. The evaluator outputs `<evaluation>` (PASS, NEEDS_IMPROVEMENT or FAIL) and `<feedback>`. The brief read these names through a summarising tool, so they are not verbatim-checked. The loop stops only when the evaluation equals "PASS"; it has no maximum iteration count, so a task that never passes would loop forever. ([evaluator_optimizer.ipynb](https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/evaluator_optimizer.ipynb))

Every planner call and every checker call is an extra LLM call, so cost rises with each round. Cap rounds. (Content team's advice.)

---

## 5. Small working example

The example is one script, shown in three parts. Put each part below the one before it, in the same file. Before you run it, create `ticket.txt` in the same folder with one support ticket in it, for example a customer who was charged twice. The expected category for that ticket is `billing`.

The model alias `"sonnet"` is the one used in the Python reference example. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) The Agent SDK `model` option accepting a full ID such as `claude-sonnet-5-5` was not run or shown on a page read, so keep the alias there. The Client SDK examples added later in this section use full IDs from the models overview. The budget and turn numbers below are the content team's picks for a small task. They are not from the docs. (Prices are now in 3.10.)

### Part 1 — one helper for every call (learning prototype)

```python
import asyncio
import time
from typing import Literal

from pydantic import BaseModel, ValidationError
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage


class Triage(BaseModel):
    category: Literal["billing", "technical", "account"]


class TriageReply(Triage):
    reply: str


async def run_step(prompt, **options):
    """Run one query() call. Return its ResultMessage, or None if it failed."""
    result = None
    try:
        async for message in query(
            prompt=prompt,
            options=ClaudeAgentOptions(model="sonnet", **options),
        ):
            if isinstance(message, ResultMessage):
                result = message
    except Exception as error:
        print(f"Call failed: {error}")
    return result


def cost_of(result):
    return (result.total_cost_usd or 0) if result else 0
```

Not run by the content team — you will run and verify it in the lab.

Adapted from reference code C (cost across independent calls) and B (reading the `ResultMessage`). What we changed: we wrapped the loop in a function that returns the whole `ResultMessage`, and added the two Pydantic models. Sources: [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [python reference](https://code.claude.com/docs/en/agent-sdk/python)

**What each important part does**

- `Triage` is the data model for step A's answer. `Literal[...]` allows only three category values. `TriageReply` adds a `reply` field for the agent version.
- `run_step` is the only place that calls the model. Both versions use it, which keeps the comparison fair: same model, same way of measuring.
- `async for message in query(...)` streams messages as Claude works. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart)) We keep only the `ResultMessage`, because it ends each `query()` and holds the numbers we want. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- `try` / `except` follows the reference code. A failed call prints a message and returns `None` instead of crashing the comparison.
- `cost_of` handles two facts. In Python, `total_cost_usd` is optional, so check for `None` before using it. And the call may have failed outright, in which case there is no result at all. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

### Part 2 — the fixed workflow: a chain with a gate (learning prototype)

```python
def as_format(model_class):
    return {"type": "json_schema", "schema": model_class.model_json_schema()}


async def fixed_workflow(ticket_text):
    # Step A: classify. Our code decides this step runs first.
    step_a = await run_step(
        f"Classify this support ticket.\n\n{ticket_text}",
        max_turns=3, max_budget_usd=0.10, output_format=as_format(Triage),
    )
    cost = cost_of(step_a)

    # Gate: plain code decides whether the chain continues.
    if step_a is None or step_a.is_error or step_a.structured_output is None:
        return None, cost
    try:
        category = Triage.model_validate(step_a.structured_output).category
    except ValidationError:
        return None, cost

    # Step B: reply. A new session, so the prompt carries everything.
    step_b = await run_step(
        f"Write a reply of at most three sentences to this {category} "
        f"support ticket.\n\n{ticket_text}",
        max_turns=3, max_budget_usd=0.10,
    )
    cost += cost_of(step_b)
    if step_b is None or step_b.subtype != "success":
        return None, cost
    return TriageReply(category=category, reply=step_b.result), cost
```

Not run by the content team — you will run and verify it in the lab.

Built by the content team on `run_step`. The `output_format` shape and the Pydantic route (`model_json_schema()` then `model_validate(...)`) come from the docs. Source: [structured-outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs)

**What each important part does**

- `as_format` builds the `output_format` option: `{"type": "json_schema", "schema": ...}`. With it set, the result carries `structured_output`. ([structured-outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs))
- `max_turns` caps the agentic turns in the call. `max_budget_usd` stops the call when the SDK's client-side cost estimate reaches the value. The estimate can pass the value, so leave headroom. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- The first `if` is the gate from the docs: treat the result as failed when `is_error` is true or `structured_output` is absent, even if `subtype == "success"`. ([structured-outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs))
- `Triage.model_validate(...)` is the second half of the gate. It is the 2.3 habit: validate the data yourself before the next step uses it.
- Step B's prompt repeats the ticket text and names the category. Each `query()` call starts with no memory, so step B knows only what its prompt says. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- `cost += cost_of(step_b)` adds the second call's cost. Each independent call reports only its own. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- `step_b.result` is the final text, present on success. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

### Part 3 — the agent, and the comparison (learning prototype)

```python
EXPECTED = "billing"


async def agent_version(ticket_path):
    run = await run_step(
        f"Read the support ticket in {ticket_path}. Decide its category "
        "and write a reply of at most three sentences.",
        allowed_tools=["Read"], max_turns=8, max_budget_usd=0.25,
        output_format=as_format(TriageReply),
    )
    cost = cost_of(run)
    if run is None or run.is_error or run.structured_output is None:
        return None, cost
    try:
        return TriageReply.model_validate(run.structured_output), cost
    except ValidationError:
        return None, cost


async def main():
    with open("ticket.txt") as f:
        ticket_text = f.read()
    versions = [("workflow", fixed_workflow(ticket_text)),
                ("agent", agent_version("ticket.txt"))]
    for name, run in versions:
        start = time.perf_counter()
        answer, cost = await run
        seconds = time.perf_counter() - start
        correct = answer is not None and answer.category == EXPECTED
        print(f"{name}: correct={correct} seconds={seconds:.1f} "
              f"cost=${cost:.4f} (estimate)")


asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Built by the content team on `run_step`. The `allowed_tools`, `max_turns` and `max_budget_usd` options come from the docs. Sources: [python reference](https://code.claude.com/docs/en/agent-sdk/python), [quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart)

**What each important part does**

- `agent_version` makes ONE call. The prompt states the goal, not the steps. The model decides to read the file and when it is finished. That is the difference from Part 2.
- `allowed_tools=["Read"]` auto-approves the `Read` tool. It does NOT restrict Claude to only that tool. To limit which built-in tools the agent can use, the docs say to pass `tools`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))
- `max_turns=8` and `max_budget_usd=0.25` are the limits. The free-running agent is the version that can overspend, so it always gets both. (Content team's advice.)
- The gate after the call is the same as in Part 2. The agent's answer gets no more trust than a workflow step's.
- `time.perf_counter()` before and after measures wall-clock time for the whole run, which is what a user would wait.
- `correct` is a pass/fail check in code. It compares the category with a known expected answer.
- The label `(estimate)` is deliberate. Cost fields are client-side estimates computed from a price table bundled in the SDK. They are not billing data. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**What this prototype does not do**

- It runs each version once. One run proves little, because agent runs vary in turns and cost. The lab runs each version several times on several tickets. (Content team's advice.)
- It checks only the category. It does not check the quality of the reply.
- It does not give the workflow steps an empty tool list. The brief does not show how to do that, so the steps rely on a narrow prompt and a low `max_turns`.
- It assumes the agent can find `ticket.txt` by a relative path. Run the script from the folder that holds the file, and confirm in the lab.

### The other three patterns, in the same style

These fragments reuse `run_step` and `cost_of`. They show the shape only. Fuller, more robust Client SDK versions come later in this section (added 2026-11, deepening): a gated chain (arm 1), routing with a fallback, voting and a parallel guardrail, and retries with timeouts.

**Routing (learning prototype).** A classification, then code picks the follow-up prompt.

```python
PROMPTS = {
    "billing": "Reply to this billing ticket. Never promise a refund.",
    "technical": "Reply to this technical ticket. Ask for the error text.",
    "account": "Reply to this account ticket. Never ask for a password.",
}

async def routed_reply(category, ticket_text):
    return await run_step(f"{PROMPTS[category]}\n\n{ticket_text}",
                          max_turns=3, max_budget_usd=0.10)
```

Not run by the content team — you will run and verify it in the lab.

`category` comes from a validated classify step, like step A in Part 2. The dictionary lookup is the router. Each category gets its own specialised prompt, which is the point of the pattern. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

**Parallel steps, sectioning variant (learning prototype).** Two independent calls run at the same time.

```python
async def parallel_checks(ticket_text):
    tone, facts = await asyncio.gather(
        run_step(f"Is this ticket angry? Answer yes or no.\n\n{ticket_text}",
                 max_turns=3, max_budget_usd=0.10),
        run_step(f"List the order numbers in this ticket.\n\n{ticket_text}",
                 max_turns=3, max_budget_usd=0.10),
    )
    return tone, facts, cost_of(tone) + cost_of(facts)
```

Not run by the content team — you will run and verify it in the lab.

`asyncio.gather` (topic 1.4) starts both calls and waits for both. The two subtasks do not depend on each other, so neither has to wait. Your code combines the outputs afterwards. Using `asyncio.gather` here is the content team's advice; the pattern itself is from [building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents).

**A checker that reviews a writer (learning prototype).**

```python
class Verdict(BaseModel):
    passed: bool
    feedback: str

MAX_ROUNDS = 3  # added by us: without a cap this loop can run forever

async def write_with_checker(ticket_text):
    feedback, cost = "none yet", 0.0
    for _ in range(MAX_ROUNDS):
        writer = await run_step(
            f"Write a reply of at most three sentences to this ticket.\n\n"
            f"{ticket_text}\n\nFeedback to fix: {feedback}",
            max_turns=3, max_budget_usd=0.10)
        cost += cost_of(writer)
        if writer is None or writer.subtype != "success":
            return None, cost
        checker = await run_step(
            "Check this reply. Rules: at most three sentences; no promise "
            f"of a refund.\n\n{writer.result}",
            max_turns=3, max_budget_usd=0.10, output_format=as_format(Verdict))
        cost += cost_of(checker)
        if checker is None or checker.is_error or checker.structured_output is None:
            return None, cost
        verdict = Verdict.model_validate(checker.structured_output)
        if verdict.passed:
            return writer.result, cost
        feedback = verdict.feedback
    return None, cost  # the cap ran out: report failure, do not guess
```

Not run by the content team — you will run and verify it in the lab.

- The checker's prompt lists the rules. Those are the "clear evaluation criteria" the pattern needs. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))
- The checker returns a `Verdict` as structured output, so your code can branch on `passed` instead of reading prose.
- `MAX_ROUNDS` is the hard cap, like `MAX_TURNS` in your 2.2 loop. (Content team's advice.)
- Every round costs two calls. That is the price of this pattern.
- The SDK offers another way to build a checker (the team's inference; the page does not mention checkers): a subagent, which is a second agent that the main agent hands a focused job to. It is defined with `AgentDefinition(description, prompt, tools, model, maxTurns, ...)` and passed in `ClaudeAgentOptions(agents={...})`. Only `description` and `prompt` are required. Its fields are camelCase, so `maxTurns`, not `max_turns`; a snake_case keyword raises `TypeError`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) Topic 6.6 uses subagents properly.

### Planning and reflection examples (added 2026-11)

These reuse `run_step`, `cost_of`, `as_format`, `BaseModel` and `ValidationError` from Parts 1 and 2.

**Plan in code, then execute (learning prototype).** One planner call returns a list; your code runs each step.

```python
class Plan(BaseModel):
    steps: list[str]

MAX_STEPS = 5  # added by us: cap the plan length

async def plan_then_execute(task):
    planner = await run_step(
        f"Break this task into at most {MAX_STEPS} short ordered steps. "
        f"Do not do them.\n\n{task}",
        max_turns=3, max_budget_usd=0.10, output_format=as_format(Plan))
    cost = cost_of(planner)
    if planner is None or planner.is_error or planner.structured_output is None:
        return None, cost
    try:
        steps = Plan.model_validate(planner.structured_output).steps[:MAX_STEPS]
    except ValidationError:
        return None, cost
    done = []
    for number, step in enumerate(steps, start=1):
        worker = await run_step(
            f"Task: {task}\nPlan: {steps}\nResults so far: {done}\n"
            f"Now do step {number} only: {step}",
            max_turns=3, max_budget_usd=0.10)
        cost += cost_of(worker)
        if worker is None or worker.subtype != "success":
            return None, cost
        done.append(worker.result)
    return done, cost
```

Not run by the content team — you will run and verify it in the lab.

Built by the content team on `run_step`, following the brief's route (a): a planner call that returns a structured list (reusing `output_format`), then code runs each step. The `output_format` and Pydantic route come from [structured-outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs). Key parts:

- `Plan` is the data model for the planner's answer. The gate is the same as in Part 2.
- `steps[:MAX_STEPS]` cuts a long plan. The cap is ours, not from the docs.
- Each worker prompt repeats the task, the plan and earlier results, because every `query()` is a new session. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- Cost is the planner's plus every worker's. The plan costs one extra call. It pays off only if the task has several dependent steps, so test it on a task where a plan helps and on one where it does not. (Content team's advice.)

**Watch the agent's own plan (learning prototype).** Adapted from the docs' todo-monitoring example, shortened.

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, ToolUseBlock

async def main():
    try:
        async for message in query(
            prompt="Create a static website with a home page, an about page, "
                   "and a shared stylesheet, and track progress with todos",
            options=ClaudeAgentOptions(
                max_turns=15, permission_mode="acceptEdits",
                env={"CLAUDE_CODE_ENABLE_TODO_TOOLS": "1"}),
        ):
            if not isinstance(message, AssistantMessage):
                continue
            for block in message.content:
                if isinstance(block, ToolUseBlock) and block.name == "TaskCreate":
                    print(f"+ {block.input.get('subject', '')}")
    except Exception as error:
        print(f"Session ended with an error: {error}")

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Adapted from reference code D. What we changed: we dropped the `TaskUpdate` branch to keep it short. Source: [todo-tracking](https://code.claude.com/docs/en/agent-sdk/todo-tracking)

- `env={"CLAUDE_CODE_ENABLE_TODO_TOOLS": "1"}` keeps the task tools on for models where they are otherwise off. ([todo-tracking](https://code.claude.com/docs/en/agent-sdk/todo-tracking))
- `TaskCreate` calls are the agent writing its plan. Printing them makes the plan visible.
- The `try`/`except` matters: a single-shot `query()` raises an error containing `Reached maximum number of turns` after it yields an `error_max_turns` result. ([todo-tracking](https://code.claude.com/docs/en/agent-sdk/todo-tracking))
- `permission_mode="acceptEdits"` lets the agent write files. Only run it in an empty scratch folder.
- Lab exercise for plan mode: the docs show a `ClaudeSDKClient` example that starts in `"default"` and calls `set_permission_mode("acceptEdits")` mid-session. Change `"default"` to `"plan"` yourself. The docs do not show that combined example, so verify it in the lab. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**Reflection with a code check (learning prototype).** Extends the writer and checker above with a check that needs no model.

```python
def code_check(reply):
    problems = []
    if len([s for s in reply.split(".") if s.strip()]) > 3:
        problems.append("more than three sentences")
    if "refund" in reply.lower():
        problems.append("mentions a refund")
    return problems

async def reflect(ticket_text, rounds=3):
    feedback, cost = "none yet", 0.0
    for _ in range(rounds):
        writer = await run_step(
            f"Write a reply of at most three sentences to this ticket.\n\n"
            f"{ticket_text}\n\nFeedback to fix: {feedback}",
            max_turns=3, max_budget_usd=0.10)
        cost += cost_of(writer)
        if writer is None or writer.subtype != "success":
            return None, cost
        problems = code_check(writer.result)
        if not problems:  # stop early on PASS
            return writer.result, cost
        feedback = "; ".join(problems)
    return None, cost
```

Not run by the content team — you will run and verify it in the lab.

Built by the content team from the checker loop above, using the "ground truth" idea. The sentence count is crude (it splits on periods); the rules are our own. Key parts:

- `code_check` is the ground truth. It is plain code, so it cannot flip its verdict between runs.
- The feedback string goes into the next writer prompt. That is where reflection lives in the code.
- `rounds=3` is the cap, and `return` on no problems is the early stop. The cookbook loop has no cap. (Content team's advice, from [evaluator_optimizer.ipynb](https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/evaluator_optimizer.ipynb).)
- To also use a checker model, call it after `code_check` passes, as in `write_with_checker`. Log cost per round, since each round adds a writer call and a checker call. (Content team's advice.)

### Fixed workflow on the Client SDK: route with a fallback, cost from tokens (added 2026-11, deepening)

Setup: `pip install anthropic pydantic`, key in `ANTHROPIC_API_KEY` (the client reads it by default). ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python)) Here one step is exactly one API call.

**Learning prototype.**

```python
from typing import Literal
from anthropic import Anthropic
from pydantic import BaseModel

client = Anthropic()
FAST, STRONG = "claude-haiku-5-5", "claude-sonnet-5-5"
PRICE = {FAST: (0.10, 0.50), STRONG: (2.0, 10.0)}  # USD per million tokens
tokens = []  # (model, input_tokens, output_tokens)

def call(model, prompt, max_tokens=400):
    m = client.messages.create(model=model, max_tokens=max_tokens,
                               messages=[{"role": "user", "content": prompt}])
    tokens.append((model, m.usage.input_tokens, m.usage.output_tokens))
    return "".join(b.text for b in m.content if b.type == "text")

def cost_usd():  # an estimate: tokens times the price table
    return sum(i * PRICE[mod][0] + o * PRICE[mod][1]
               for mod, i, o in tokens) / 1_000_000

class Route(BaseModel):
    label: Literal["billing", "technical", "account", "unsure"]

def route(ticket):
    try:
        r = client.messages.parse(
            model=FAST, max_tokens=1000, output_format=Route,
            messages=[{"role": "user", "content": f"Classify:\n{ticket}"}])
        tokens.append((FAST, r.usage.input_tokens, r.usage.output_tokens))
        return r.parsed_output.label
    except Exception:
        return "unsure"          # parse failure: take the safe path

PROMPTS = {"billing": "Reply to this billing ticket. Never promise a refund.",
           "technical": "Reply to this technical ticket. Ask for the error text."}

def triage(ticket):
    label = route(ticket)
    prompt = PROMPTS.get(label)             # .get: no KeyError on a bad key
    model = FAST if prompt else STRONG      # unsure or other: stronger model
    prompt = prompt or "Reply to this support ticket in three sentences."
    return label, call(model, f"{prompt}\n\n{ticket}")
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the Python SDK page (`messages.create`, `usage`) and the structured outputs page (`messages.parse`, `parsed_output`). The routing and fallback logic is the content team's. Sources: [Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python), [structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)

- `call` is the only place that talks to the API. It records `usage` tokens each time, so `cost_usd()` can add up the whole workflow.
- `PRICE` holds the base prices from the models overview. Haiku's price is printed as "From $0.10" and "From $0.50", so treat it as a lower bound, and say the figure is an estimate.
- `Route.label` is limited to four values, with `unsure` as an explicit exit. Whether a Pydantic `Literal` becomes an `enum` in the schema was not checked; the docs say `enum` is supported. Print `Route.model_json_schema()` to see.
- `route` falls back to `unsure` on any exception. What `parse` does on a validation failure was not read, so this catch is a safe default, not documented behaviour.
- `PROMPTS.get(label)` replaces the cookbook's `routes[route_key]`, which raises `KeyError` on an invented key. ([basic_workflows.ipynb](https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/basic_workflows.ipynb))
- Cheap model routes; stronger model handles the unsure case. Spot-check the router by hand before you trust it.

### Voting and a parallel guardrail (added 2026-11, deepening)

**Learning prototype.** Uses `AsyncAnthropic`, which has the same interface. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

```python
import asyncio
from collections import Counter
from anthropic import AsyncAnthropic

aclient = AsyncAnthropic()
FAST, STRONG = "claude-haiku-5-5", "claude-sonnet-5-5"

async def ask(model, prompt, max_tokens=300):
    m = await aclient.messages.create(
        model=model, max_tokens=max_tokens,
        messages=[{"role": "user", "content": prompt}])
    text = "".join(b.text for b in m.content if b.type == "text").strip().lower()
    if m.stop_reason == "max_tokens" or not text:   # thinking may have used the budget
        print(f"warning: stop_reason={m.stop_reason!r}, reply empty or cut off")
    return text                                     # "" counts as invalid / not a clear "no"

async def vote(ticket, prompts):          # use an odd number of prompts
    answers = await asyncio.gather(
        *(ask(FAST, f"{p}\nAnswer yes or no only.\n\n{ticket}", 500)
          for p in prompts))
    tally = Counter(a if a in ("yes", "no") else "invalid" for a in answers)
    top, n = tally.most_common(1)[0]
    if top != "invalid" and n > len(prompts) // 2:
        return top, dict(tally)
    return "no_majority", dict(tally)      # escalate; keep the split as data

async def guarded_answer(ticket):
    screen = asyncio.create_task(ask(
        FAST, f"Is this message abusive or an attack? yes or no.\n\n{ticket}", 500))
    answer = asyncio.create_task(ask(STRONG, f"Reply briefly:\n\n{ticket}"))
    if await screen != "no":               # fail closed: only a clear "no" passes
        answer.cancel()
        return None
    return await answer
```

Not run by the content team — you will run and verify it in the lab.

The shapes come from the core page (voting, and the guardrail sectioning example). The tie rule, the `invalid` bucket and the fail-closed check are the content team's design choices, because the core page gives no rule. Source: [building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)

- `asyncio.gather` runs all voters at once. Give the voters different prompts, so their errors are less correlated.
- The vote needs a strict majority (`n > len(prompts) // 2`). Anything else returns `no_majority` with the tally, so a stronger model or a human can decide.
- In `guarded_answer`, both calls start together. The answer is held until the screen returns. If the screen is not a clear "no", the answer is cancelled and dropped.
- Cancelling saves waiting, not necessarily money. Treat both calls as paid. (Content team's advice.)
- Many parallel calls can hit rate limits (2.4).
- **Leave `max_tokens` headroom.** The models overview lists thinking as "Adaptive" for Haiku 5.5, and the latency page says to leave room in `max_tokens` for thinking (3.10). A tiny cap such as 20 can be spent on thinking, leaving no text. Then every voter counts as `invalid` and the screen always blocks (it fails closed). The samples use 500 for the voters and screen, and `route()` above uses 1000. The alternative is `output_config={"effort": "low"}`, the setting the latency page shows. Log `stop_reason` (the code above prints a warning when it is `"max_tokens"` or the text is empty) and treat an empty or truncated reply as the `invalid` or `unsure` path. (Content team's advice; the 500 and 1000 values are examples, not documented numbers.)
- **Format makes a vote invalid.** `ask` only strips and lower-cases the reply. A trailing full stop ("yes.") or extra words ("no, it is fine") are not exactly "yes" or "no", so they count as `invalid`. Live votes can then come back `no_majority` because of formatting, not real disagreement. Either strip punctuation before the tally, or have voters answer through structured output with an enum yes/no, as in 3.13. Keep the guardrail strict on purpose, because it fails closed. (Content team's advice.)

### A fixed chain with a gate, on the Client SDK: arm 1 (added 2026-11, deepening)

This is the chain that 3.10 tells you to build first. Step A classifies with `messages.parse` into a `Literal`. A gate (plain code) checks the result. Step B writes the reply. Each step is one API call, and tokens are tallied.

**Learning prototype.**

```python
from typing import Literal
from anthropic import Anthropic, APIError
from pydantic import BaseModel

client = Anthropic(timeout=30.0, max_retries=2)   # per-call limits; max_retries default is 2
MODEL = "claude-haiku-5-5"
PRICE = (0.10, 0.50)                              # USD per million tokens; "From" prices, a lower bound
usage_log = []                                    # (input_tokens, output_tokens) per call

class Category(BaseModel):
    label: Literal["billing", "technical", "account", "unsure"]

def chain(ticket):
    try:
        a = client.messages.parse(                # step A: classify
            model=MODEL, max_tokens=1000, output_format=Category,
            messages=[{"role": "user", "content": f"Classify this ticket:\n{ticket}"}])
        usage_log.append((a.usage.input_tokens, a.usage.output_tokens))
        label = a.parsed_output.label if a.parsed_output else None
        if label in (None, "unsure"):             # the gate: code, not a model
            return None, f"stopped at gate (stop_reason={a.stop_reason})"
        b = client.messages.create(               # step B: reply
            model=MODEL, max_tokens=1000,
            messages=[{"role": "user", "content":
                       f"Reply to this {label} ticket in three sentences.\n\n{ticket}"}])
        usage_log.append((b.usage.input_tokens, b.usage.output_tokens))
        text = "".join(x.text for x in b.content if x.type == "text")
        if not text:                              # thinking can use the whole budget
            return None, f"empty reply (stop_reason={b.stop_reason})"
        return text, label
    except APIError as e:                         # a failed step stops the chain
        return None, f"API error: {type(e).__name__}"

def cost_usd():                                   # an estimate: tokens times the price table
    return sum(i * PRICE[0] + o * PRICE[1] for i, o in usage_log) / 1_000_000
```

Not run by the content team: you will run and verify it in the lab.

Adapted from the Python SDK page (`messages.create`, `usage`, `max_retries`, `timeout`, `APIError`) and the structured outputs page (`messages.parse`, `parsed_output`). The gate and the stop messages are the content team's. Sources: [Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python), [structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)

- The gate is the "programmatic check between steps" from pattern 1. A `None` result or `unsure` stops the chain, so step B never pays for a bad classification.
- Whether `parsed_output` is `None` or an exception is raised on a failed parse was not read. The code handles both: the `None` check and the `except APIError`. A Pydantic validation error is not an `APIError`, so test with a stand-in as in lab step 14.
- Both calls have headroom in `max_tokens` and log `stop_reason`, for the thinking reason in the guardrail notes above.
- Arm 2 (an agent on the Client SDK): reuse your hand-written 2.2 tool loop. The Python SDK page also documents a beta helper: `@beta_tool` on a function, then `client.beta.messages.tool_runner(max_tokens=..., model=..., tools=[...], messages=[...])`, where "on every iteration, the runner sends an API request" and runs any tool the model calls. Both arms feed `usage` into the same tally so arms 1 and 2 are costed alike. The `tool_runner` is beta, so check its details before relying on it. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

### Retries, timeouts and an overall deadline (added 2026-11, deepening)

**Learning prototype.** Adapted from the Python SDK page's retries, timeouts and request-ID examples.

```python
import asyncio
import anthropic

client = anthropic.AsyncAnthropic(timeout=20.0, max_retries=2)

async def step(prompt):
    try:
        m = await client.messages.create(
            model="claude-haiku-5-5", max_tokens=300,
            messages=[{"role": "user", "content": prompt}])
        return m._request_id, m
    except anthropic.APITimeoutError:      # must come before APIConnectionError
        print("timed out after the SDK's retries")
    except anthropic.APIConnectionError as e:
        print(f"cannot reach the API: {e.__cause__}")
    except anthropic.APIStatusError as e:
        print(f"HTTP {e.status_code}")     # 429 with no retry-after may persist
    return None, None

async def workflow(prompts):
    return [await step(p) for p in prompts]

async def main():
    try:  # whole-workflow cap, because retries multiply the wait
        print(await asyncio.wait_for(workflow(["Say hi", "Say bye"]), timeout=90))
    except asyncio.TimeoutError:
        print("workflow deadline reached")

asyncio.run(main())
```

Not run by the content team — you will run and verify it in the lab.

Sources: [Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python), [errors](https://platform.claude.com/docs/en/api/errors). The overall `asyncio.wait_for` deadline and the per-step design are the content team's advice.

- `timeout=20.0` with `max_retries=2` means up to three attempts, so one step can wait about 60 s plus backoff before the exception reaches you.
- `APITimeoutError` is a subclass of `APIConnectionError`, so catch it first.
- `APIStatusError` carries `status_code`. Log the `_request_id` of successful responses. Reading the request ID from a failed call's exception was not checked.
- Only retry steps that are safe to repeat. A step that sends an email is not.
- `max_retries` and `timeout` can also be set per request with `client.with_options(...)`.

### Timing TTFT on a workflow step, and scoring the comparison (added 2026-11, deepening)

**Learning prototype.** The streaming helper is from the Python SDK page. The timing and the statistics are the content team's additions.

```python
import asyncio, math, time
from anthropic import AsyncAnthropic

client = AsyncAnthropic()

async def timed_step(prompt):
    start = time.perf_counter()
    first = None
    async with client.messages.stream(
        model="claude-haiku-5-5", max_tokens=300,
        messages=[{"role": "user", "content": prompt}],
    ) as stream:
        async for text in stream.text_stream:
            if first is None:
                first = time.perf_counter() - start   # first visible text, not first event
        await stream.get_final_message()
    return first, time.perf_counter() - start         # first visible text, wall clock

def pass_rate(scores):                    # scores: list of 0/1 over runs
    n = len(scores); p = sum(scores) / n
    return p, math.sqrt(p * (1 - p) / n)  # rate and standard error

def paired_diff(a, b):                    # per-task pass rates, same task order
    d = [x - y for x, y in zip(a, b)]
    n = len(d); mean = sum(d) / n
    var = sum((x - mean) ** 2 for x in d) / (n - 1)
    return mean, math.sqrt(var / n)       # gap and its standard error
```

Not run by the content team — you will run and verify it in the lab.

Sources: [Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python) (streaming helper), [arXiv 2411.00640](https://arxiv.org/abs/2411.00640) (standard error of the mean, paired differences).

- `first` is set when the first text chunk arrives. That is time to first visible text for this step (not time to first event; see 3.18). Label it that way in your table. The second value is wall-clock for the whole step.
- `pass_rate` gives a rate and its standard error. `paired_diff` subtracts the two arms task by task, then gives the mean gap and its standard error. Needs at least two tasks.
- If `abs(mean) < 2 * se`, say "not significant". The two-SE rule of thumb is the content team's advice. The paper's 1,000-question figure does not apply to a small lab.
- For the agent arm there is no TTFT here. Use wall-clock only.

### A custom tool for the agent arm: wiring only (added 2026-11, deepening)

**Learning prototype, fragment.** From the custom tools page (the weather example), with `...` where the handler body goes. The exact return shape of a handler was not in the brief; copy it from the page.

```python
from claude_agent_sdk import tool, create_sdk_mcp_server, ClaudeAgentOptions

@tool("get_ticket", "Return the text of one support ticket. Use the ticket id "
      "given in the task, for example T-100. Do not guess ids.",
      {"type": "object",
       "properties": {"ticket_id": {"type": "string", "pattern": "^T-[0-9]+$"}},
       "required": ["ticket_id"]})
async def get_ticket(args):
    ...  # look up args["ticket_id"]; on a miss return is_error with a hint

server = create_sdk_mcp_server(name="support", version="1.0.0", tools=[get_ticket])
options = ClaudeAgentOptions(
    mcp_servers={"support": server},
    allowed_tools=["mcp__support__get_ticket"],
    max_turns=8, max_budget_usd=0.25)
```

Not run by the content team — you will run and verify it in the lab.

Source: [custom tools](https://code.claude.com/docs/en/agent-sdk/custom-tools). Parts that are ours: the description wording, the `pattern` constraint and the ticket idea.

- The description says when to use the tool and gives an example id. That is the "docstring for a junior developer" advice. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))
- A full JSON Schema dict is the form the page says you need for enums, ranges and optional fields. Whether `pattern` is accepted was not checked.
- The tool name Claude sees is `mcp__support__get_ticket` (format `mcp__{server_name}__{tool_name}`).
- `allowed_tools` pre-approves the tool. It does not restrict Claude to it.

---

## 6. Real-world use

**Systems mix the patterns.** A production support system might route a ticket (pattern 2), chain two steps for the billing branch (pattern 1), and use a checker before anything is sent to a customer (pattern 4). The patterns are building blocks. This paragraph is the content team's illustration, not an example from the docs.

**Start simple, then measure.** Anthropic's guidance is to start with the simplest solution and add complexity only when it demonstrably improves outcomes. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) In practice that means the comparison table you build in this lesson is a real engineering artefact. It is the evidence for a design decision, and topic 6.5 turns it into a decision record.

**Cost tracking in production**

- Read cost from every result message, including error results. A run that failed still spent money. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- Treat `total_cost_usd` as an estimate. It can drift when pricing changes, when the SDK does not recognise a model, or when billing rules differ. Use it for development insight and approximate budgeting, not as an invoice. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- When subagents are involved, `usage` counts only the top-level agent loop. `total_cost_usd` and `model_usage` include subagents. Use `model_usage` for token accounting over the whole tree. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- The Agent SDK uses prompt caching automatically. Prompt caching means the service reuses repeated prompt text at a lower token price. In Python, read `cache_creation_input_tokens` and `cache_read_input_tokens` from `ResultMessage.usage` with `.get(...)`, after checking that `usage` is not `None`. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- A resumed session's result already includes its earlier spend. Do not add it twice. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**Limits on every agent run.** Set `max_turns` and `max_budget_usd`. When the budget stops a run, the subtype is `error_max_budget_usd`. In that case `usage` omits the response that crossed the budget, while `total_cost_usd` includes it. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**Logging steps.** When `output_format` is set, a tool named `StructuredOutput` that you did not define appears in the message stream. Skip it when you log the agent's steps, or your step counts will mislead you. ([structured-outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs))

**Fair comparisons (content team's advice).** Same task, same model, same input set, several runs each. Sum `total_cost_usd` over the runs. Report correctness as "passed N of M".

**Planning and reflection in real systems (added 2026-11).**

- *Plan first.* Anthropic's research system has the lead agent think through its approach and save the plan to memory, because the context window can be truncated past 200,000 tokens. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))
- *Reflect on tool results.* Its subagents plan, then use interleaved thinking after tool results to evaluate quality. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))
- *Plan before a big change.* In the SDK, `permission_mode="plan"` fits "before a large change". ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions)) In Claude Code, plan mode researches and proposes changes without making them, and edits stay blocked until you approve the plan. Start it with `claude --permission-mode plan`, `Shift+Tab`, or a prompt that begins with `/plan`. The approval choices are "Yes, and use auto mode" (or "Yes, auto-accept edits"), "Yes, manually approve edits", and "No, keep planning". `Ctrl+G` opens the plan in an editor. ([permission-modes](https://code.claude.com/docs/en/permission-modes)) The brief read only the first 100,000 of 121,905 characters of that page.
- *Check with real signals.* Coding agents iterate using test results as feedback. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))
- *Measure it.* Compare plan-then-execute and reflection against the plain agent with the same method as the core exercise: same task, model and inputs, several runs, cost summed, correctness as a code check. (Content team's advice.)

**Deepening: production habits (added 2026-11, deepening).**

- *Three-arm comparison.* Run the workflow on the Client SDK, an agent on the Client SDK, and the Agent SDK agent. Label cost as tokens times price table for the first two and `total_cost_usd` (an estimate) for the third. State that the Agent SDK arm carries Claude Code's own prompt and tools. (Content team's advice, see 3.10.)
- *Cheap router, strong fallback.* Haiku 5.5 is described for "classification, extraction, and routing" and is the cheapest model in the table. Send `unsure` cases to a stronger model. Log route counts. ([models overview](https://platform.claude.com/docs/en/models/overview))
- *Log what you need to debug.* Log the `_request_id` of each response, the status code of each failure, `num_turns` and `subtype` of each agent run, the vote split, and the route label. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- *Set `max_retries` and `timeout` per step, and a deadline per workflow.* Use `ANTHROPIC_LOG=debug` to watch retries. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))
- *Plain stopping conditions for agents.* Anthropic notes a maximum number of iterations is common, and that agents should be tested in sandboxes with guardrails. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))
- *Test tools before the comparison.* Run a dozen sample inputs through each tool. A weak description will look like a weak agent. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))
- *Report statistics honestly.* Number of tasks, runs per task, pass rate with a standard error, paired gap. Say "not significant" when it is.
- *Latency.* Wall-clock for every arm; TTFT only where you measured it (workflow steps that stream).

**Authentication.** Use API key authentication through the `ANTHROPIC_API_KEY` environment variable. The SDK does not load `.env` files. Anthropic does not allow third-party developers to offer claude.ai login for agents built on the SDK. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart), [overview](https://code.claude.com/docs/en/agent-sdk/overview))

---

## 7. Limits, alternatives and trade-offs

**Each pattern has a price**

| Pattern | What you gain | What you pay | When not to use it |
|---|---|---|---|
| Fixed chain | Higher accuracy, because each call has an easier task. | More latency: the calls run one after another. | When the task does not split cleanly into fixed subtasks. |
| Routing | Each category gets a specialised prompt; easy inputs can go to a cheaper model. | An extra classification step. | When there are no distinct categories. |
| Parallel steps | Speed (sectioning) or higher confidence (voting). | Voting runs the same task several times. | When the subtasks depend on each other. |
| Checker reviews a writer | Iterative refinement. | Two calls per round, for as many rounds as it takes. | When you have no clear evaluation criteria, or refinement gives no measurable value. |
| Free-running agent | Handles problems where the number of steps cannot be predicted. | Higher cost, and compounding errors. | When the steps are known in advance. |

The "gain" column and the conditions come from [building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents). Five cells are the content team's own reasoning from the pattern definitions, not statements from the article: the "pay" cells for routing, voting and the checker, "when the subtasks depend on each other", and the two "when not to use" cells for routing ("no distinct categories") and the free-running agent ("steps are known in advance"), which invert the article's wording.

**What to expect from your comparison.** The content team's expectation, to be confirmed by your own numbers: the fixed workflow is cheaper and steadier on a task with known steps, and the agent wins when the steps are unknown. Our triage task has known steps. If your numbers disagree, trust your numbers and work out why.

**Limits of the measurements**

- Cost is an estimate, not billing data. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- `max_budget_usd` is not an exact ceiling. The estimate can pass the value, so leave headroom. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- One run is not evidence. Agent runs vary in turns and cost. (Content team's advice.)
- Parallel runs can hit rate limits (topic 2.4). (Content team's advice.)

**Limits of structured output in the SDK**

- SDK schemas use JSON Schema draft-07. `format` keywords are not enforced. ([structured-outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs))
- The SDK validates the output and re-prompts on a mismatch. If the retries fail, the subtype is `error_max_structured_output_retries`. Those retries are extra model work, so they add cost. ([structured-outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs)) (The last clause is the content team's inference.)

**Alternatives**

| Alternative | What it gives you | Trade-off |
|---|---|---|
| A single model call | The simplest solution. Anthropic's guidance is to start here. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) | No decomposition, no checks between steps. |
| The client SDK with your own loop (2.2) | You write the tool loop yourself, or use the beta tool runner. ([overview](https://code.claude.com/docs/en/agent-sdk/overview)) | You own every safeguard, and you compute cost yourself. |
| Orchestrator-workers (6.6) | The subtasks are decided per input by a lead model. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) | More moving parts. Covered in 6.6. |
| Anthropic's cookbook notebooks | Reference notebooks in `patterns/agents/`: `basic_workflows.ipynb`, `orchestrator_workers.ipynb`, `evaluator_optimizer.ipynb`. ([cookbook](https://github.com/anthropics/anthropic-cookbook/tree/main/patterns/agents)) | The `basic_workflows.ipynb` code is now summarised in 3.11 (chain has no gate, parallel re-raises worker errors, route has no default). Both notebooks were read through a summarising tool, so function names, tags and quoted lines are not verbatim-checked. |

**When not to use any of this.** If a single call with good context already passes your correctness check, stop there. Add a pattern only when it demonstrably improves the outcome. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

**Limits of planning and reflection (added 2026-11)**

- *A plan costs a call.* A plan is worth its extra call only if the task has several dependent steps. For a one-step task, skip it. (Content team's advice.)
- *Reflection is only as good as its checker.* It is weakest when the checker is the same model with the same prompt and no real signal. Prefer a checker backed by code, such as tests or a schema check. (Content team's advice, in line with the "ground truth" point in [building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents).)
- *Fit.* The cookbook notebook says the pattern fits when responses improve with feedback and the LLM can give meaningful feedback itself. ([evaluator_optimizer.ipynb](https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/evaluator_optimizer.ipynb))
- *No cap in the cookbook.* Its loop stops only on PASS. Add your own cap on rounds. ([evaluator_optimizer.ipynb](https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/evaluator_optimizer.ipynb))
- *Cost grows per round.* Each round adds a writer call and a checker call. (Content team's advice.)
- *Todo tools depend on the model and version.* Defaults differ by model, and the Python package version that matches the defaults was not shown. ([todo-tracking](https://code.claude.com/docs/en/agent-sdk/todo-tracking))
- *Naming.* No Anthropic page the brief found names a "planning pattern" or a "reflection pattern" as such. Treat the names as community vocabulary.

**Limits of the deepening material (added 2026-11, deepening)**

- *No official rule for voting, ties, router thresholds or fallback routes.* The core page names the patterns only. Everything in 3.12 to 3.14 about rules is content-team design advice. Emerging practice.
- *Cookbook code is a teaching sketch.* `chain` has no gate, `parallel` fails whole on one error, `route` raises `KeyError` on an invented key. Do not paste it into production. ([basic_workflows.ipynb](https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/basic_workflows.ipynb))
- *Client SDK arm is not free of cost mixing.* Token cost uses a price table you maintain. Prices change, and Haiku 5.5 is listed only as "From". Re-read the models overview before each comparison. ([models overview](https://platform.claude.com/docs/en/models/overview))
- *Retries hide trouble and multiply waits.* A 20 s timeout can become about 60 s. A 429 from a tier spend cap has no `retry-after` and keeps failing, so retrying does not help. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python), [errors](https://platform.claude.com/docs/en/api/errors))
- *Streaming errors are not retried by the SDK.* The stream ends and your code gets an exception. ([errors](https://platform.claude.com/docs/en/api/errors))
- *Statistics from one paper.* Its numbers were read through a summarising tool. The 1,000-question figure depends on its parameters. Use the ideas (SE, paired differences, report n), not the number. ([arXiv HTML](https://arxiv.org/html/2411.00640))
- *Agent TTFT and the meaning of `duration_ms` versus `duration_api_ms` could not be verified.* No field or definition found in the pages read. Experimental.
- *Parallel work costs the same tokens.* Sectioning saves wall-clock time; voting and guardrails add calls.
- *ReAct mapping is a conclusion.* Anthropic's page does not use the word.

---

## 8. Common mistakes

**1. Reaching for an agent first**

- *How to spot it:* the task has steps you could list in advance, but the design is one free-running agent. Cost and run time vary from run to run.
- *How to fix it:* start with the simplest solution. Build the fixed workflow, measure both, and keep the agent only if it demonstrably wins. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

**2. Assuming step B remembers step A**

- *How to spot it:* step B's prompt says "the ticket above" or "the category you chose", and step B's answer is confused or generic.
- *How to fix it:* each `query()` call starts a new session with no memory unless you pass `continue_conversation=True` or `resume`. Put everything the step needs into its prompt. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**3. Counting only the last call's cost**

- *How to spot it:* the workflow looks suspiciously cheap, and its cost equals one step's cost.
- *How to fix it:* independent calls each report only their own cost. Add them up yourself, as `cost +=` does in Part 2. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**4. Reading cost only on success**

- *How to spot it:* the cost line sits inside `if message.subtype == "success":`. Failed runs show as zero cost.
- *How to fix it:* error results carry cost too. Read cost from every result message. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**5. Using `total_cost_usd` without a `None` check**

- *How to spot it:* a `TypeError` when adding or formatting the cost.
- *How to fix it:* in Python the field is optional. Use `message.total_cost_usd or 0`, as the reference code does. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**6. Trusting `subtype == "success"` for structured output**

- *How to spot it:* a crash or a wrong answer in the step after a "successful" classify step, because `structured_output` was missing.
- *How to fix it:* treat the result as failed when `is_error` is true or `structured_output` is absent, even if the subtype is `"success"`. Then validate with your Pydantic model. ([structured-outputs](https://code.claude.com/docs/en/agent-sdk/structured-outputs))

**7. Thinking `allowed_tools` restricts the agent**

- *How to spot it:* the agent uses, or tries to use, a tool that is not in your `allowed_tools` list.
- *How to fix it:* `allowed_tools` only pre-approves tools. To limit which built-in tools the agent can use, pass `tools`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

**8. An agent run with no limits**

- *How to spot it:* `ClaudeAgentOptions(...)` has neither `max_turns` nor `max_budget_usd`.
- *How to fix it:* set both on every agent run, and leave headroom on the budget because the estimate can pass the value. Then handle the `error_max_turns` and `error_max_budget_usd` subtypes. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**9. A checker loop with no cap on rounds**

- *How to spot it:* `while not verdict.passed:` with no counter. A run never ends, or cost climbs.
- *How to fix it:* loop with `for _ in range(MAX_ROUNDS)` and return a clear failure when the cap runs out. (Content team's advice, the same safeguard as the 2.2 turn cap.)

**10. A checker with no criteria**

- *How to spot it:* the checker's prompt says only "is this good?". Verdicts flip between runs.
- *How to fix it:* write the rules into the checker's prompt. The pattern works "when we have clear evaluation criteria". If you cannot write the rules, do not use the pattern. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

**11. An unfair comparison**

- *How to spot it:* the two versions use different models, different inputs, or one run each. The conclusion changes when you run it again.
- *How to fix it:* same task, same model, same input set, several runs each. Use a pass/fail check in code for correctness. (Content team's advice.)

**12. Presenting the cost as an exact bill**

- *How to spot it:* a report says "this costs $0.0312 per run" with no qualifier.
- *How to fix it:* label the figure as a client-side estimate. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**13. The key is set in `.env` but the run says `Not logged in`**

- *How to spot it:* an auth error such as `Not logged in` or `Invalid API key`, although a `.env` file holds the key.
- *How to fix it:* the SDK does not load `.env` files. Export `ANTHROPIC_API_KEY` in the shell, or load it yourself (topic 1.6). ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart))

**14. A reflection loop with no real signal (added 2026-11)**

- *How to spot it:* the checker is the same model with the same prompt as the writer and has no test or rule. It approves almost everything, or its verdicts flip between runs.
- *How to fix it:* add a check backed by code (tests, schema check, rule list) and feed its result back, as `code_check` does. (Content team's advice, in line with the "ground truth" point in [building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents).)

**15. Copying the cookbook loop without a cap (added 2026-11)**

- *How to spot it:* a loop that ends only on `PASS`. A task that never passes runs forever and cost climbs.
- *How to fix it:* cap the rounds, stop early on PASS, and log cost per round. ([evaluator_optimizer.ipynb](https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/evaluator_optimizer.ipynb))

**16. Planning a task that has no steps to plan (added 2026-11)**

- *How to spot it:* a planner call returns one step, and the plan version costs more than the plain agent with no gain in correctness.
- *How to fix it:* measure both on a task with several dependent steps and one without. Keep the plan only where it measurably helps. (Content team's advice.)

**17. Expecting todo tools on every model (added 2026-11)**

- *How to spot it:* you asked for todos, but no `TaskCreate` calls appear in the stream.
- *How to fix it:* task tools are on by default only for Claude Opus 4.7, Claude Sonnet 4.6, Claude Haiku 4.5 and earlier models. Opt in with `allowed_tools`, `tools`, or `env={"CLAUDE_CODE_ENABLE_TODO_TOOLS": "1"}`. ([todo-tracking](https://code.claude.com/docs/en/agent-sdk/todo-tracking))

**18. Letting a subagent skip plan mode (added 2026-11)**

- *How to spot it:* you expect a subagent's `permissionMode: "acceptEdits"` to override a main session in `plan`.
- *How to fix it:* it does not. Plan mode holds for subagents. ([permissions](https://code.claude.com/docs/en/agent-sdk/permissions))

**19. Comparing an Agent SDK dollar figure with a self-computed one (added 2026-11, deepening)**

- *How to spot it:* the workflow's cost is tokens times prices, the agent's is `total_cost_usd`, and the report puts them side by side with no note.
- *How to fix it:* use the three-arm design in 3.10 and label each figure's method. Both are estimates. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**20. Routing with `routes[key]` and free-text labels (added 2026-11, deepening)**

- *How to spot it:* a `KeyError` on a label like `"Billing issue"`, or silent mis-routing.
- *How to fix it:* constrain the label with an enum, add an `unsure` value, use `.get(key, default)`, and send `unsure` to the stronger model. ([structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs), [basic_workflows.ipynb](https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/basic_workflows.ipynb))

**21. Voting with an even number of voters, or identical voters (added 2026-11, deepening)**

- *How to spot it:* tie results, or all voters wrong together.
- *How to fix it:* odd count for yes/no; different prompts or models; a `no_majority` path; keep the vote split. (Content team's advice; the core page gives no rule.)

**22. A guardrail that fails open (added 2026-11, deepening)**

- *How to spot it:* when the screen call errors or returns odd text, the answer is still released.
- *How to fix it:* release only on a clear pass; otherwise discard and cancel the answer task. (Content team's advice.)

**23. Catching `APIConnectionError` before `APITimeoutError` (added 2026-11, deepening)**

- *How to spot it:* a timeout is handled as a generic connection error.
- *How to fix it:* `APITimeoutError` is a subclass of `APIConnectionError`; list it first. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

**24. Forgetting that retries multiply the timeout (added 2026-11, deepening)**

- *How to spot it:* a `timeout=20.0` step takes about a minute to fail, so the workflow overruns its speed target.
- *How to fix it:* lower `max_retries` for that step, and wrap the whole workflow in a deadline. ([Python SDK](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python))

**25. Retrying a step with side effects (added 2026-11, deepening)**

- *How to spot it:* a duplicated email or write after a timeout.
- *How to fix it:* retry only idempotent steps; design idempotency first for the rest. (Content team's advice.)

**26. Declaring a winner from one run or a small gap (added 2026-11, deepening)**

- *How to spot it:* "agent 80%, workflow 70%" from 10 tasks, one run each.
- *How to fix it:* several runs per task, pass rate with standard error, paired gap; say "not significant" within about two standard errors. ([arXiv 2411.00640](https://arxiv.org/abs/2411.00640))

**27. Reporting an agent's TTFT you did not measure (added 2026-11, deepening)**

- *How to spot it:* a table with a TTFT cell for the agent arm and no timing code behind it.
- *How to fix it:* report wall-clock for the agent. Time TTFT only on streamed workflow steps. ([reducing latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

**28. A vague tool description making the agent look bad (added 2026-11, deepening)**

- *How to spot it:* the agent calls the tool with wrong or invented arguments.
- *How to fix it:* describe when to use the tool, give an example, constrain arguments (poka-yoke), and test with many sample inputs. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Someone shows you a Python script that calls a model three times. How do you decide whether it is a workflow or an agent? Then take the triage example: name the exact lines of control that your code holds in the workflow version and that the model holds in the agent version.
2. Pick two of the four workflow patterns (fixed chain, routing, parallel steps, checker reviews a writer). For each, say when it fits, what it costs you, and give one situation where you would not use it.
3. You ran both versions and got a results table. Explain where each of the three numbers came from, why the cost figure must be labelled an estimate, why you must add up cost yourself in the workflow version, and why one run of each is not enough to choose a design.
4. (added 2026-11) Compare plan-then-execute in code with an agent that keeps its own todo list or runs in plan mode. Then explain why reflection works better with a code check than with a second model call alone, and what two safeguards (a cap and an early stop) every reflection loop needs and why.
5. (added 2026-11, deepening) Why can a Client SDK workflow and an Agent SDK agent not be compared on cost without care? Describe the three-arm design and how each arm's cost is obtained. Then explain how you would build a router that cannot crash or silently mis-route (enum, `unsure`, `.get`, fallback model).
6. (added 2026-11, deepening) A step has `timeout=20.0` and default retries. How long can it wait before your code sees an error, and why? Which exception do you catch first? Which steps may you retry, and what protects the whole workflow?
7. (added 2026-11, deepening) You ran 10 tasks, three runs per arm, and the agent scored 7 points higher. Say what you would compute, what "paired" means, when you would call the gap "not significant", and how you would report speed (wall-clock versus TTFT) for each arm. Then say in two sentences how the agent loop relates to ReAct, and where that mapping comes from.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Building effective agents (Anthropic engineering) — https://www.anthropic.com/engineering/building-effective-agents
- Agent SDK Python reference — https://code.claude.com/docs/en/agent-sdk/python (the brief read only the first 100,000 of 165,705 characters of this page)
- Track cost and usage — https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Get structured output from agents — https://code.claude.com/docs/en/agent-sdk/structured-outputs
- Agent SDK quickstart — https://code.claude.com/docs/en/agent-sdk/quickstart
- Agent SDK overview — https://code.claude.com/docs/en/agent-sdk/overview
- Cookbook: patterns/agents — https://github.com/anthropics/anthropic-cookbook/tree/main/patterns/agents (see basic_workflows.ipynb below, read via summarising tool; evaluator_optimizer.ipynb also read via summarising tool, see added sources)

**Added 2026-11 (planning and reflection)**

- How we built our multi-agent research system — https://www.anthropic.com/engineering/multi-agent-research-system
- Agent SDK: Configure permissions (plan mode) — https://code.claude.com/docs/en/agent-sdk/permissions
- Agent SDK: Track todos — https://code.claude.com/docs/en/agent-sdk/todo-tracking
- Cookbook: evaluator_optimizer.ipynb — https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/evaluator_optimizer.ipynb (read through a summarising tool)
- Claude Code: Permission modes — https://code.claude.com/docs/en/permission-modes (first 100,000 of 121,905 characters read)

**Added 2026-11-27 (deepening)**

- Python SDK (Anthropic Client SDK) — https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/python
- Claude API errors — https://platform.claude.com/docs/en/api/errors
- Streaming — https://platform.claude.com/docs/en/build-with-claude/streaming
- Structured outputs (API) — https://platform.claude.com/docs/en/build-with-claude/structured-outputs (first 100,000 of 112,853 characters read)
- Reducing latency — https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Models overview — https://platform.claude.com/docs/en/models/overview
- Give Claude custom tools (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/custom-tools
- Adding Error Bars to Evals — https://arxiv.org/abs/2411.00640 and https://arxiv.org/html/2411.00640
- ReAct paper — https://arxiv.org/abs/2210.03629
- Cookbook: basic_workflows.ipynb — https://raw.githubusercontent.com/anthropics/anthropic-cookbook/main/patterns/agents/basic_workflows.ipynb (read through a summarising tool)

**Setup facts from the brief**

- Python 3.10 or later and an Anthropic account. Install with `python3 -m venv .venv`, `source .venv/bin/activate`, `pip install claude-agent-sdk`. ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart), [python reference](https://code.claude.com/docs/en/agent-sdk/python))
- The brief records `claude-agent-sdk` version 0.2.189 on PyPI, read through a tool summary and not the raw page.

**Not verified in the brief — check in the lab before relying on it**

- No code in this lesson was run. Parts 2 and 3 and the three pattern fragments were written by the content team on top of the docs' reference code.
- (Updated 2026-11-27) Full API model IDs and prices are now known (3.10). Still unverified: the Agent SDK `model` option accepting a full ID (only the alias `"sonnet"` was shown). The `max_budget_usd` and `max_turns` values in the code are still the team's guesses.
- (Resolved 2026-11) The one-line meanings of the `permission_mode` values are now covered by resources fact 35 (permissions page: https://code.claude.com/docs/en/agent-sdk/permissions).
- The exact form of the `tools` option, and how to give a workflow step no tools at all.
- How many turns a call uses when `output_format` is set. The examples use `max_turns=3` for single steps as a guess; if a step ends with `error_max_turns`, raise it.
- Whether `structured_output` always arrives as a dictionary, and which folder the agent treats as its working directory when given a relative file path.
- (Updated 2026-11-27) The cookbook's chain, route and parallel code is now covered (3.11), through a summarising tool, not raw cells. The Client SDK workflow with cost from tokens is now covered (3.10 and section 5).

**Not verified for the deepening (added 2026-11, deepening)**

- No official source found for vote aggregation, tie-breaking, router confidence thresholds or fallback routes. Only the core page descriptions.
- Whether the Agent SDK exposes a TTFT field, and what `duration_ms` versus `duration_api_ms` measure.
- What `messages.parse` does on a validation failure, whether a Pydantic `Literal` becomes `enum` in the schema, and whether `pattern` is accepted in a tool schema. The handler return shape for `@tool`. Reading the request ID from a failed call's exception.
- The statistics paper's numbers (3X, 1,000 questions) came through a summarising tool, not the PDF. No Anthropic guidance on how many runs make a comparison fair.
- The structured-outputs page: the last 12,853 characters (stop-reason caveats) were not read.
- None of the new code samples was run.

**Not verified for planning and reflection (added 2026-11)**

- No Anthropic page names a "planning pattern" or "reflection pattern" as such. The course references in GAP_ANALYSIS were not opened.
- The cookbook `evaluator_optimizer.ipynb` function names and tags came from a summarising tool, not raw cells.
- The last 21,905 characters of the Claude Code permission-modes page were not read.
- The Python package version that matches the todo-tool defaults, and which newer models have task tools by default, were not checked. Model IDs are not verified.
- The three new code samples (plan-then-execute, todo monitoring, reflection with a code check) were not run. The `"plan"` mode switch with `ClaudeSDKClient` is not shown as a combined example in the docs.
