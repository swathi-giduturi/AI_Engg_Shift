# Resources 9.4: Trajectory analysis

Researched 2026-11-25. Every page cited below was opened in this run. Prerequisites: 9.3 (harness), 7.2 (Project 1 build). The Project 1 agents are assumed to run on the Agent SDK (module 6); if the learner's Project 1 uses a hand-written loop, the same fields can be logged by hand (see section 7).

## 1. Key facts

1. Anthropic defines a transcript (also called trace or trajectory in its article) as "the complete record of a trial, including outputs, tool calls, reasoning, intermediate results, and any other interactions." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
2. The outcome is separate from the transcript: it is the final environment state (example: does the reservation exist in the SQL database), not what the agent says it did. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
3. Anthropic: "it's often useful to also grade the transcript" after outcome checks; transcript metrics cover turns taken and token usage. Tool-call checks ("tools used, parameters") are a code-based grader method. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
4. Counter-warning from the same article: "it's often better to grade what the agent produced, not the path it took." (So path rules should be used with care.) https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
5. Example transcript metric keys in the article: `n_turns`, `n_toolcalls`, `n_total_tokens`; latency keys `time_to_first_token`, `output_tokens_per_sec`, `time_to_last_token`. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
6. `pass@k` = likelihood of at least one correct solution in k trials (rises with k). `pass^k` = probability that all k trials succeed (falls with k); matters for agents where users expect reliable behaviour every time. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
7. Anthropic on reading transcripts: "You won't know if your graders are working well unless you read the transcripts and grades from many trials." Failures "should seem fair: it's clear what the agent got wrong and why." A 0% pass rate across many trials "is most often a signal of a broken task, not an incapable agent." Closing line: "Read the transcripts!" https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
8. Trials can leak shared state (the article reports Claude reading git history from earlier trials), so each trial should start from a clean environment. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
9. Community method (Hamel Husain field guide): look at real conversation logs, write open-ended notes on undesired behaviour next to each, build a taxonomy of failure modes, then "mapped each row to specific failure mode labels and counted the frequency of each issue." In his case study "just three issues accounted for over 60% of all problems". Date-handling success "improved from 33% to 95%" after fixes. https://hamel.dev/blog/posts/field-guide/
10. In the Agent SDK, `query()` yields a stream of messages. The five core types are `SystemMessage` (subtype `"init"` = session metadata; also `"compact_boundary"`, `"informational"`, `"worker_shutting_down"`), `AssistantMessage` (one content block each: text or tool call), `UserMessage` (tool results sent back to Claude), `StreamEvent` (only with partial messages on), `ResultMessage` (end of loop). https://code.claude.com/docs/en/agent-sdk/agent-loop
11. A turn = one pass through the loop. Count each turn with tool calls plus one for the final text-only response. https://code.claude.com/docs/en/agent-sdk/agent-loop
12. Python content blocks (all `@dataclass`): `TextBlock(text)`, `ThinkingBlock(thinking, signature)`, `ToolUseBlock(id, name, input: dict)`, `ToolResultBlock(tool_use_id, content=None, is_error=None)`; exact types: `ToolResultBlock.content: str | list[dict[str, Any]] | None = None`, `is_error: bool | None = None`. The `ToolUseBlock.id` and `ToolResultBlock.tool_use_id` pair a call to its result. https://code.claude.com/docs/en/agent-sdk/python
13. `AssistantMessage` fields: `content`, `model`, `parent_tool_use_id`, `error`, `usage`, `message_id`, `stop_reason`, `session_id`, `uuid`. Multiple messages from one turn share the same `message_id`. `UserMessage` fields: `content`, `uuid`, `parent_tool_use_id`, `tool_use_result`, `origin`; `UserMessage.content` is `str | list[ContentBlock]`. https://code.claude.com/docs/en/agent-sdk/python
13a. `ClaudeAgentOptions` has `max_turns: int | None = None` ("Maximum agentic turns") and `max_budget_usd: float | None = None` ("Stop the query when the client-side cost estimate reaches this USD value. The estimate can pass this value, so leave headroom."). https://code.claude.com/docs/en/agent-sdk/python
13b. The SDK package top level imports and lists in `__all__`: `UserMessage`, `ToolResultBlock`, `ToolUseBlock`, `ClaudeAgentOptions` (so `from claude_agent_sdk import UserMessage, ToolResultBlock` works). https://raw.githubusercontent.com/anthropics/claude-agent-sdk-python/main/src/claude_agent_sdk/__init__.py
14. `ResultMessage` fields: `subtype`, `duration_ms`, `duration_api_ms`, `is_error`, `num_turns`, `session_id`, `stop_reason`, `total_cost_usd`, `usage`, `result`, `structured_output`, `model_usage`, `permission_denials`, `deferred_tool_use`, `errors`, `api_error_status`, `uuid`, `terminal_reason`, `origin`. https://code.claude.com/docs/en/agent-sdk/python
15. `ResultMessage.subtype` values: `success` (finished; only this one has `result`), `error_max_turns` (hit `max_turns`), `error_max_budget_usd` (hit `max_budget_usd`), `error_during_execution` (error interrupted the loop), `error_max_structured_output_retries` (no valid structured output within retry limit). https://code.claude.com/docs/en/agent-sdk/agent-loop
16. A single-shot `query()` yields the error result then raises an error containing the failure text, e.g. `Reached maximum number of turns`; wrap the loop in try/except. https://code.claude.com/docs/en/agent-sdk/agent-loop
17. `ResultMessage.usage` keys: `input_tokens`, `output_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`; it covers only the top-level loop (subagent tokens excluded). Use `model_usage` for whole-tree accounting; `total_cost_usd` includes subagents. https://code.claude.com/docs/en/agent-sdk/python and https://code.claude.com/docs/en/agent-sdk/cost-tracking
18. `total_cost_usd` and `costUSD` are "client-side estimates, not authoritative billing data"; use for development insight and approximate budgeting. In Python, `total_cost_usd`, `usage`, `model_usage` are optional (can be `None`). https://code.claude.com/docs/en/agent-sdk/cost-tracking
19. Per-step usage: parallel tool calls in one turn share the same `message_id` and identical usage, so deduplicate by id to avoid double counting. Per-step `output_tokens` on assistant messages is a placeholder; read output tokens from the result message. https://code.claude.com/docs/en/agent-sdk/cost-tracking
20. Context accumulates across turns (system prompt, tool definitions, history, tool inputs and outputs); "Large tool outputs consume significant context." Tool-heavy long paths therefore cost more per later turn. Content unchanged across turns is automatically prompt cached. https://code.claude.com/docs/en/agent-sdk/agent-loop
21. Read-only tools (`Read`, `Glob`, `Grep`) may run concurrently; state-changing tools (`Edit`, `Write`, `Bash`) run sequentially. https://code.claude.com/docs/en/agent-sdk/agent-loop
22. When a tool is denied, Claude receives a rejection message as the tool result and "typically attempts a different approach or reports that it couldn't proceed" (a source of wasted steps). https://code.claude.com/docs/en/agent-sdk/agent-loop
23. Hooks `PreToolUse` (before a tool runs) and `PostToolUse` (after it returns, "Audit outputs") run in your process and do not consume context; `PreCompact` can "Archive full transcript before summarizing". https://code.claude.com/docs/en/agent-sdk/agent-loop
24. Compaction emits a `SystemMessage` with subtype `compact_boundary` when the context nears its limit; older history is summarised. https://code.claude.com/docs/en/agent-sdk/agent-loop
25. OpenTelemetry traces are optional and in beta. Enable: `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`, `OTEL_TRACES_EXPORTER`. Spans: `claude_code.interaction`, `claude_code.llm_request`, `claude_code.tool` (children `claude_code.tool.blocked_on_user`, `claude_code.tool.execution`), `claude_code.hook`. Span names and attributes "may change between releases". Do not use the `console` exporter through the SDK. Tool input and output content is redacted unless `OTEL_LOG_TOOL_DETAILS=1` / `OTEL_LOG_TOOL_CONTENT=1`. https://code.claude.com/docs/en/agent-sdk/observability
26. Because trajectories can contain prompts, file contents and command output, leave content-logging variables unset unless the pipeline is approved to store that data. https://code.claude.com/docs/en/agent-sdk/observability

### 1b. Key facts: tool-call, router and multi-turn evals (added 2026-11)

27. Anthropic lists "tool calls verification (tools used, parameters)" as a code-based grader method, and its conversational-agent example combines an LLM rubric, state checks (`tickets: {status: resolved}`), tool-call requirements (`- {tool: process_refund, params: {amount: "<=100"}}`) and a `max_turns: 10` transcript limit, plus tracked turns, tool calls, tokens and latency. (Example summarised from a fetch tool, excerpts only; read the YAML on the page before teaching it.) https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
28. Anthropic warns against checking "that agents followed very specific steps like a sequence of tool calls in the right order" and prefers grading what the agent produced. So tool-call checks should be narrow (required call, forbidden call, argument limit), not full sequences. https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
29. Anthropic's tool-selection advice: it built evals "to check that the agent was selecting the right tool for each context", and says to "Test both the cases where a behavior should occur and where it shouldn't" (undertriggering vs overtriggering a search). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
30. Anthropic on multi-turn evals: they "often require a second LLM to simulate the user"; success can be "multidimensional" (ticket resolved = state check, tone = LLM rubric); build in partial credit; calibrate LLM judges against human experts; give the judge a way out such as an "Unknown" answer. Benchmarks named: tau-Bench and tau2-Bench (retail support, airline booking). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
31. Langfuse splits agent evals into dimensions: tool calls ("Did it call the right tools correctly?"; correct tool, argument validity, tool error rate, recovery), trajectory ("Did the agent take a sensible path?"; step count, unnecessary calls, loops and retries, required steps, ordering) and multi-turn ("Does quality hold across a conversation?"; context retention, goal drift, turns-to-resolution, per-session outcome). https://langfuse.com/resources/engineering/ai-agent-evaluation
32. Langfuse: "Step counts, loop detection, required-step presence, and budget checks are all decidable" in code. A bad run can become a dataset item with the violated property written as a code check (example: "must not call the payment tool twice"). A retry can hide cost: "the agent recovers, but the retry burned tokens and time you are paying for." (full quote as the page reads) https://langfuse.com/resources/engineering/ai-agent-evaluation
33. Langfuse code evaluator shape: `def evaluate(ctx)` reads `ctx.observation.tool_calls`; each call exposes `id`, `name`, `arguments`, `type`, `index`; returns `EvaluationResult(scores=[Score(name=..., value=..., data_type="BOOLEAN")])` (also `"NUMERIC"`). https://langfuse.com/resources/engineering/ai-agent-evaluation
34. Langfuse on sessions: "the session, not the trace, is the unit users experience"; score per-turn quality with observation-level evaluators and conversation outcomes with session scores. https://langfuse.com/resources/engineering/ai-agent-evaluation
35. Router evaluation in Phoenix has two parts: `ToolSelectionEvaluator` (was the right tool chosen) and `ToolInvocationEvaluator` (were the arguments right), run with `async_evaluate_dataframe` over exported traces. Using both separates routing errors from argument errors. The class `ToolInvocationEvaluator` is named on the cookbook page; the cookbook imports both with `from phoenix.evals.metrics import ToolSelectionEvaluator, ToolInvocationEvaluator`. https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md
36. `ToolSelectionEvaluator` (Python: `from phoenix.evals import LLM`, `from phoenix.evals.metrics import ToolSelectionEvaluator`) takes inputs `input`, `available_tools` (tools and descriptions) and `tool_selection`; output labels `"correct"` (score 1.0) and `"incorrect"` (0.0). It is an LLM judge, so it costs judge tokens. https://arize.com/docs/phoenix/evaluation/pre-built-metrics/tool-calling-eval.md
37. With ground truth, the Phoenix cookbook runs only the router call and compares returned tool names to expected names with a plain code check (`tools_match`, as in the cookbook's code; the prose does not name it). The page says ground-truth labelled data gives "an even more accurate measure of your router's performance" and "Your evaluator can also be simple, since you have expected outputs." https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md
    - Team reasoning, not from the page: a plain code check makes no model call, so it adds no API cost.
38. Phoenix path (convergence) metric: write varied phrasings of one question, run the agent counting steps, take the minimum path length, then score each run as `optimal_path_length / path_length`. It frames the checks as "Does it need to call the same tool multiple times?" and "Does it skip steps it shouldn't, and have to backtrack later?" https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md
39. DeepEval `ToolCorrectnessMetric` (`from deepeval.metrics import ToolCorrectnessMetric`; `from deepeval.test_case import LLMTestCase, ToolCall`) compares `tools_called` with `expected_tools` (lists of `ToolCall(name=...)`) on an `LLMTestCase`. The deterministic score is correct tools divided by total tools called. Params: `threshold` (default 0.5), `evaluation_params` (`ToolCallParams` `INPUT_PARAMETERS`, `OUTPUT`), `should_consider_ordering` (default False), `should_exact_match` (default False, overrides ordering), `strict_mode` (binary 1/0), `available_tools` (adds an LLM optimality check; final score is the minimum of the two). Full Python parameter list as re-read 2026-12-01: `available_tools`, `threshold` (0.5), `evaluation_params` (default empty list), `include_reason` (default True), `strict_mode` (False), `verbose_mode` (False), `should_consider_ordering` (False), `should_exact_match` (False), `flaky` (False), `system_one_model` (only for `hybrid` or `system_one` eval mode), `eval_mode` (`llm`, `hybrid`, `system_one`). The page states: "If `available_tools` is not provided, the LLM-based evaluation does not take place." https://deepeval.com/docs/metrics-tool-correctness
40. DeepEval `ConversationCompletenessMetric` evaluates a `ConversationalTestCase(turns=[Turn(role="user"|"assistant", content=...)])`: it extracts user intentions from user turns and checks whether assistant turns satisfied them. Default `threshold` 0.5. The page names Goal Accuracy as a related metric. https://deepeval.com/docs/metrics-conversation-completeness

### 1c. Key facts: depth additions (added 2026-11, deepening)

Researched 2026-11-27. Each page below was opened in this run.

**Multi-agent attribution with `parent_tool_use_id`**

41. Claude invokes subagents through the `Agent` tool. To detect it, check `tool_use` blocks where `name` is `"Agent"`. The tool appears as `"Agent"` in `tool_use` blocks but as `"Task"` in the `system:init` tools list; before Claude Code v2.1.63, `tool_use` blocks also said `"Task"`, so match both. https://code.claude.com/docs/en/agent-sdk/subagents
42. "Messages from within a subagent's context include a `parent_tool_use_id` field." In Python, test `hasattr(message, "parent_tool_use_id") and message.parent_tool_use_id`. The `ToolUseBlock.input` of the Agent call carries `subagent_type` (the sample reads `block.input.get('subagent_type')`). https://code.claude.com/docs/en/agent-sdk/subagents
43. Attribution rule for a recorder (from fact 42 plus fact 13 `AssistantMessage.parent_tool_use_id` and `UserMessage.parent_tool_use_id`): a message with `parent_tool_use_id` set belongs to the subagent spawned by the Agent `tool_use` block whose `id` equals that value; `None` means the main agent. Check this on a real run before relying on it. (The match of `id` to `parent_tool_use_id` is the team's reading; the page says only that the field is present on in-subagent messages.) https://code.claude.com/docs/en/agent-sdk/subagents
44. TypeScript only: assistant and user messages from a subagent also carry `agent_id` (the `task_id` of that subagent's task events; stable across resume; needs TypeScript Agent SDK v0.3.292 or later). The Python page does not mention `agent_id`. https://code.claude.com/docs/en/agent-sdk/subagents
45. Context isolation: "intermediate tool calls and results stay inside the subagent; only its final message returns to the parent." A parent-only trajectory therefore hides subagent waste unless you also record the messages that carry `parent_tool_use_id`. https://code.claude.com/docs/en/agent-sdk/subagents
46. `StreamEvent` messages are emitted for the main session only: "token-level deltas from subagents aren't forwarded"; their `parent_tool_use_id` is always `None` in Python. "To attribute output to a subagent, use complete messages, which carry `parent_tool_use_id`." https://code.claude.com/docs/en/agent-sdk/streaming-output
47. Subagent caps: `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (default 3 layers), `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (default 20; at the limit the Agent tool result is `Concurrent subagent limit reached`), and `max_budget_usd` (the page's table says it "Enforces the cap in three ways: refuses to spawn more subagents, returning `Budget limit reached`, stops background subagents that are still running, and ends the query with the `error_max_budget_usd` result subtype". Re-read 2026-12-01. The third effect, stopping running background subagents, is the one earlier versions of this fact omitted; the page does not say what the recorder sees for a stopped subagent, so "an `async_launched` receipt with no later report" is the team's reading, see section 7). Subagent requests count toward `total_cost_usd`. A subagent can spawn its own subagents, so one prompt can grow into a tree. These limits are described for Python SDK v0.2.127 and later. https://code.claude.com/docs/en/agent-sdk/subagents
48. `AgentDefinition.maxTurns`: when a subagent hits it, "Claude Code returns its output marked as partial" (needs Claude Code v2.1.246 or later). A partial subagent result is a trajectory signal in the parent's tool result. A rate-limit error that ends a subagent early "is never delivered as its result". https://code.claude.com/docs/en/agent-sdk/subagents

48b. (Added 2026-12-01, from "Resume subagents".) "When a subagent completes, the Agent tool result includes a text block containing `agentId: <id>`." The built-in `Explore` and `Plan` agents "can leave the ID out of that text". The page's Python sample reads a tool result like this: `def extract_agent_id(block: ToolResultBlock) -> str | None:` then `parts = block.content if isinstance(block.content, list) else [{"text": block.content}]`, then `for part in parts:` and `re.search(r"agentId:\s*([\w-]+)", part.get("text") or "")`. So `ToolResultBlock.content` is a list of dicts with a `text` key, or a str; iterate the text parts rather than calling `str()` on the whole content. The page does not show where the `status` value (`async_launched` or `completed`, fact 48a) sits inside `content`; that exact position is still not verified. The sample is in section 3, sample L. https://code.claude.com/docs/en/agent-sdk/subagents

48a. (Added 2026-12-01.) Background by default. Under "Choose whether Claude waits for subagents": "By default, a subagent your main agent spawns runs in the background. The Agent tool result has `status: "async_launched"`, and the report arrives in a later turn." "Claude waits when its next action needs the report: the call blocks and returns `status: "completed"`." To choose yourself: ask Claude to wait in the prompt ("run the test-runner agent and wait for it"), or set `background` to `true` in the definition. `AgentDefinition` table row: `background`, `boolean`, not required, "Run this agent as a non-blocking background task when invoked". Recorder consequence (team reading): log the `status` of each Agent tool result; an `async_launched` result is a launch receipt, not the subagent's output. https://code.claude.com/docs/en/agent-sdk/subagents
49. Subagent cost is not in `ResultMessage.usage` (top-level loop only), but is in `total_cost_usd`. The page's table says `modelUsage` / `model_usage` "Included. Counts subagent requests alongside the top-level loop, broken down by model", and the page describes `modelUsage` as "a map of model name to per-model token counts and cost". So `model_usage` covers the whole tree, split BY MODEL, not by agent. CORRECTED 2026-12-01: the earlier wording "needed for per-agent cost attribution" is not on the page. The page does not document any per-agent token or cost split. It gives a per-agent split only by coincidence, when each subagent runs on a different model (`AgentDefinition.model`, subagents page). Two subagents on one model, or a subagent on the parent's model, cannot be separated with `model_usage`. (Team conclusion, not a page statement: count steps per owner from `parent_tool_use_id` and report tokens only as parent-only `usage` versus whole-tree `model_usage` / `total_cost_usd`.) https://code.claude.com/docs/en/agent-sdk/cost-tracking

**Driving a multi-turn SDK session**

50. `query()` "Creates a new session by default" and is a single exchange; `ClaudeSDKClient` "Reuses same session" and supports multiple exchanges in the same context. Only `ClaudeSDKClient` supports interrupts. For continuing with `query()`, use `continue_conversation` or `resume`. https://code.claude.com/docs/en/agent-sdk/python
51. `ClaudeSDKClient` methods: `connect(prompt=None)`, `query(prompt, session_id="default")` (sends a request), `receive_messages()` (all messages), `receive_response()` ("Receive messages until and including a ResultMessage"), `interrupt()`, `disconnect()`. It can be used as `async with ClaudeSDKClient() as client`. Constructor signature (re-read 2026-12-01): `def __init__(self, options: ClaudeAgentOptions | None = None, transport: Transport | None = None)`; the page's method table says `__init__(options)` "Initialize the client with optional configuration". The page's examples pass options as `async with ClaudeSDKClient(options=options) as client:` with `options = ClaudeAgentOptions(allowed_tools=["Bash"], permission_mode="acceptEdits")` (sample G2). So limits go in `ClaudeAgentOptions(max_turns=..., max_budget_usd=...)` (fact 13a) passed as `options=`. "When iterating over messages, avoid using `break` to exit early as this can cause asyncio cleanup issues." https://code.claude.com/docs/en/agent-sdk/python
52. Multi-turn driver loop: call `await client.query(user_turn)`, then drain `client.receive_response()` until the `ResultMessage`, then send the next user turn. The page's example does three sequential questions this way (see sample G). Record one `ResultMessage` per turn: `num_turns`, `total_cost_usd` and `usage` are read from each. (The Python reference does not state per-turn versus cumulative for `total_cost_usd`; the cost-tracking page does for streaming input mode, see fact 81. Whether a `ClaudeSDKClient` session is that "streaming input mode" is not stated on either page opened; see section 8.) https://code.claude.com/docs/en/agent-sdk/python
53. Hamel Husain on multi-turn traces: start with a pass/fail judgment on whether the whole conversation met the user's goal, read user-visible parts before technical details, and annotate the earliest failure first. Alternative to a simulated user: "N-1 testing", which replays real conversation prefixes; "The N-1 approach often works better since it uses actual conversation prefixes." https://hamel.dev/blog/posts/evals-faq/

**Building a simulated user (tau-bench)**

54. tau-bench (Sierra Research) emulates "dynamic conversations between a user (simulated by language models)" and an agent with domain API tools and policy guidelines. Domains on the page: airline and retail. Scoring "compares the database state at the end of a conversation with the annotated goal state" (state grading, not text grading). https://arxiv.org/abs/2406.12045 and https://github.com/sierra-research/tau-bench
55. Paper's user design: "We use a language model (gpt-4-0613) to simulate a human user interacting with the agent." The user's state "consists of an initial system prompt with the task instruction ... along with the entire conversation history between the user and the agent so far." So a simulated user is an LLM with a fixed scenario prompt plus the running transcript. https://arxiv.org/html/2406.12045
56. tau-bench repo user-simulator options: default user model `gpt-4o` with strategy `llm`; `--user-model` and `--user-model-provider` change it (the page's example uses `--user-model claude-3-5-sonnet-20240620 --user-model-provider anthropic`); `--user-strategy` values: `llm` (default), `react` (writes a thought before replying), `verify` (a second LLM checks the reply and asks for a new one if unsatisfactory), `reflection` (like `verify`, but the simulator reflects before regenerating). https://github.com/sierra-research/tau-bench
57. tau-bench run flags on the page: `python run.py --agent-strategy tool-calling --env retail --model gpt-4o --model-provider openai`, plus `--max-concurrency` (set per API limits) and `--task-ids 2 4 6`. `--env` is `retail` or `airline`. The page says "The tasks in this repo are not updated" and points to tau2-bench. `--num-trials` is not on that page. https://github.com/sierra-research/tau-bench
58. `pass^k` is defined in the paper as "the chance that all k i.i.d. task trials are successful, averaged across tasks", formula `pass^k = E_task[ C(c,k) / C(n,k) ]` (n trials per task, c successes). Abstract result: gpt-4o-class agents succeed on "<50% of the tasks" and are "quite inconsistent (pass^8 <25% in retail)". https://arxiv.org/html/2406.12045 and https://arxiv.org/abs/2406.12045
59. tau2-bench (successor): needs `uv` and Python `>=3.12, <3.14`; `git clone https://github.com/sierra-research/tau2-bench`, `uv sync`; domains `mock`, `airline`, `retail`, `telecom`, `banking_knowledge`, `intake`; user simulator chosen with `--user-llm`; first run `tau2 run --domain airline --agent-llm gpt-4.1 --user-llm gpt-4.1 --num-trials 1 --num-tasks 5`; `--dry-run` prints the plan without calls; `tau2 view` browses saved results (README: "Results are saved to `data/simulations/`. Use `tau2 view` to browse them."; re-read 2026-12-01; the `--file` flag appears on the page only in a voice quickstart block, `tau2 view --file data/simulations/voice-run`, with no explanation, so do not present `--file <dir>` as the general way to browse); LiteLLM is used so other providers work; `OPENAI_API_KEY` goes in `.env` (copy `.env.example`). The page does not explain dual-control or pass^k. https://github.com/sierra-research/tau2-bench
60. Anthropic on user simulation: multi-turn evals "often require a second LLM to simulate the user", and tau-bench is "where one model plays a user persona while the agent navigates realistic scenarios". https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
61. Hamel (Q: "How do I debug multi-turn conversation traces?", Test case generation): "First, simulate users with another LLM to create realistic multi-turn conversations." (Re-checked 2026-12-01; the earlier wording was a paraphrase.) https://hamel.dev/blog/posts/evals-faq/

**Trajectory-level LLM judge with calibration**

62. Anthropic: "grade each dimension with an isolated LLM-as-judge rather than using one to grade all dimensions"; "give the LLM a way out, like providing an instruction to return 'Unknown'"; "LLM-as-judge graders should be closely calibrated with human experts"; "You won't know if your graders are working well unless you read the transcripts and grades from many trials." https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
63. Hamel on validating a judge: TPR (true positive rate, "also called recall") measures "how many actual failures the evaluator catches"; TNR measures "how many good outputs the evaluator correctly passes". Example on the page: people find 10 failures, the evaluator catches 8, TPR 80%. Keep a held-out test set (paraphrase of the page's advice; the earlier quotation "Set these examples aside until you finish making changes" could not be found on the page and is not to be quoted). Recommends "at least 50 passing and 50 failing examples" when debugging a judge that disagrees with humans; labelling "100 to 200 examples for each failure mode"; split 10-20% train, 40-45% dev, 40-45% test. https://hamel.dev/blog/posts/evals-faq/
64. DeepEval `ConversationCompletenessMetric` (fact 40) is one packaged multi-turn LLM judge; Phoenix `ToolSelectionEvaluator` (fact 36) is a packaged per-step LLM judge. Neither page describes calibration against human labels, so calibration stays your job (use fact 63). https://deepeval.com/docs/metrics-conversation-completeness and https://arize.com/docs/phoenix/evaluation/pre-built-metrics/tool-calling-eval.md

**Locating the earliest wrong step**

65. Hamel: "A useful heuristic is to focus on the first upstream failure." Errors compound, so earlier ones are usually the best place to start; annotate only the earliest failure at first. The page's own words (multi-turn answer, Annotation strategy): "Downstream failures often cascade from the first issue, so fixing the upstream failure can resolve the dependent ones." The "first upstream failure" heuristic also appears in the multi-turn and agentic-workflow answers. (Re-checked 2026-12-01; the earlier quoted phrase "since later failures often cascade from it" is not on the page.) https://hamel.dev/blog/posts/evals-faq/
66. Hamel's transition failure matrix: "Create a matrix where rows represent the last successful state and columns represent where the first failure occurred." Each cell counts how often a failure moved from one step to the next, which "reveals failure hotspots and guides where to invest debugging effort." https://hamel.dev/blog/posts/evals-faq/
67. Research caution: the "Who&When" paper (arXiv 2505.00212) reports that the best of three automated attribution methods reached "53.5% accuracy in identifying failure-responsible agents" but only "14.2% in pinpointing failure steps", and some methods performed below random. So an LLM that names the failing step is weak evidence unless checked by a human. (Abstract only was read.) https://arxiv.org/abs/2505.00212
68. Phoenix convergence metric (fact 38) is another step-level signal: the code takes `optimal_path_length = min(output.get("path_length") ...)` across varied phrasings and scores each run against it. Code as returned by the fetch tool, see sample I. https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md

**Scaling error analysis (open and axial coding, LLM tagging)**

69. Hamel: open coding = annotators "write open-ended notes about traces" ("akin to 'journaling'"); start by annotating "at least 30 traces yourself". Axial coding = group notes into a "failure taxonomy" and count failures per category: "Axial coding is the most important step"; you "can use an LLM to help with this step". https://hamel.dev/blog/posts/evals-faq/
70. Hamel's stopping rule: continue "until new reviews stop revealing failure modes or changing existing ones" ("theoretical saturation"); start with a working pool of roughly 100 diverse traces; have your agent "cluster the data and choose a diverse initial sample". https://hamel.dev/blog/posts/evals-faq/
70a. (Added 2026-12-01.) Hamel's agent-assisted loop, under "Q: Why is 'error analysis' so important in AI evals, and how is it performed?". Step 2 (Open Coding): "Start by annotating at least 30 traces yourself before reviewing suggestions from an agent." Step 4 (Iterative Refinement): "Have your agent cluster the data and choose a diverse initial sample. After your first 30 annotations, let it search the remaining traces for likely instances of the failures you described." and "Accept or reject its suggestions and keep iterating until you reach theoretical saturation" (saturation: "new reviews stop revealing failure modes or changing existing ones"). So the human-annotates-first, agent-suggests, human-accepts-or-rejects loop is documented. The parser and agreement code in the lesson are the content team's own. (Page read to character 100,000 of 156,681; these sentences were within it.) https://hamel.dev/blog/posts/evals-faq/

70b. (Added 2026-12-01.) Custom tools for the fallback starter. `@tool` is `def tool(name: str, description: str, input_schema: type | dict[str, Any], annotations: ToolAnnotations | None = None)`, a decorator returning an `SdkMcpTool`. In Python the input schema is a dict mapping names to types such as `{"latitude": float}`, converted to JSON Schema; `Annotated[float, "..."]` adds a field description; a full JSON Schema dict is also accepted. The handler is an `async` function taking `args: dict[str, Any]` and returning a dict with `content` (required: a list of blocks such as `{"type": "text", "text": ...}`) and optional `is_error` (Python). The Python decorator forwards only `content` and `is_error`. An uncaught exception in a handler is returned to Claude as an error result and the loop continues. https://code.claude.com/docs/en/agent-sdk/custom-tools and https://code.claude.com/docs/en/agent-sdk/python

70c. (Added 2026-12-01.) `create_sdk_mcp_server(name: str, version: str = "1.0.0", tools: list[SdkMcpTool[Any]] | None = None) -> McpSdkServerConfig` creates an in-process MCP server (it runs inside your app, not as a separate process). Register it with `ClaudeAgentOptions(mcp_servers={"weather": weather_server}, allowed_tools=["mcp__weather__get_temperature"])`. Tool name rule: `mcp__{server_name}__{tool_name}`, where `{server_name}` is the key in `mcp_servers`; characters such as `.` or spaces in the key are replaced with `_`. Wildcard `mcp__weather__*` covers every tool on that server. Tools not in `allowed_tools` go through the permission flow. `ClaudeAgentOptions.mcp_servers: dict[str, McpServerConfig] | str | Path` (default `{}`); `ClaudeAgentOptions.system_prompt: str | SystemPromptPreset | SystemPromptCustom | SystemPromptFile | None` (default `None`; a plain string is a custom prompt). Tool search is on by default, so the output may include a `ToolSearch` call as Claude loads the deferred tool schema (a trajectory step the learner did not write). Reference sample in section 3, sample K. https://code.claude.com/docs/en/agent-sdk/custom-tools and https://code.claude.com/docs/en/agent-sdk/python

70d. (Added 2026-12-01, re-read from the custom-tools page.) Exact page sentences. Tool search: "Tool search is on by default and defers SDK MCP tools: Claude sees each tool's name in a compact list and loads its full schema on demand." Example-output note: "Because tool search is on by default, the output may also include a `ToolSearch` call as Claude loads the deferred tool schema." Handler contract: the handler "must return an object with" `content` (required; blocks with `type` of `"text"`, `"image"`, `"audio"`, `"resource"`, or `"resource_link"`), optional `structuredContent`, optional `isError` (Python spelling `"is_error": True`). A tool is four parts: name, description, input schema, handler. Server "runs in-process inside your application, not as a separate process". The page does not say how to turn tool search off for SDK MCP tools in Python (only that "With tool search disabled, every tool in this array consumes context window space on every turn" and that TypeScript has `alwaysLoad: true`); a separate page, https://code.claude.com/docs/en/agent-sdk/tool-search.md, is linked but was not opened. https://code.claude.com/docs/en/agent-sdk/custom-tools

70e. (Added 2026-12-01.) Availability versus permission, from "Configure allowed tools" on the custom-tools page. "You control two layers with the `tools`, `allowedTools`, and `disallowedTools` options": Availability ("whether a tool appears in Claude's context"; change it with `tools` or a bare built-in name in `disallowedTools`) and Permission ("whether Claude Code approves a call when Claude makes it"; change it with `allowedTools` or a scoped `disallowedTools` rule such as `"Bash(rm *)"`). Table rows: `tools: ["Read", "Grep"]` (Availability) "Only the listed built-ins are in Claude's context. Unlisted built-ins are removed. MCP tools are unaffected."; `tools: []` (Availability) "All built-ins are removed. Claude can only use your MCP tools."; allowed tools (Permission) "Listed tools are pre-approved"; calls to tools left out "go through the permission flow". Python reference confirms the option is spelled `tools` in `ClaudeAgentOptions`: `tools: list[str] | ToolsPreset | None = None` ("Tools configuration. Use `{"type": "preset", "preset": "claude_code"}` for Claude Code's default tools"). Python reference on `allowed_tools`: "Tools to auto-approve without prompting ... This does not restrict Claude to only these tools." and "Use `disallowed_tools` to block tools." (Python spelling for the disallow list is `disallowed_tools`, per the custom-tools page.) Rule for the lab: `allowed_tools` pre-approves, `tools=[]` controls availability. https://code.claude.com/docs/en/agent-sdk/custom-tools and https://code.claude.com/docs/en/agent-sdk/python

71. Older field guide (fact 9): note-taking then labels then counts; "just three issues accounted for over 60% of all problems". https://hamel.dev/blog/posts/field-guide/

**Statistical before/after comparison**

72. Anthropic's "Adding Error Bars to Evals" paper (arXiv 2411.00640) abstract: it presents "formulas for analyzing evaluation data, measuring differences between two models, and planning an evaluation experiment." https://arxiv.org/abs/2411.00640
73. Formulas from the paper's HTML version: standard error of the mean `SE = sqrt(Var(s)/n)`; for binary scores `SE = sqrt(s_bar (1 - s_bar) / n)`; "We suggest reporting the standard error of the mean alongside (beneath) the mean"; 95% interval `CI = s_bar +/- 1.96 x SE`. https://arxiv.org/html/2411.00640v1
74. Paired comparison: for model (or version) A versus B on the same questions, use the paired difference `SE_paired = sqrt( (1/(n-1)) sum_i (s_{A-B,i} - s_bar_{A-B})^2 / n )`, equivalently `sqrt(SE_A^2 + SE_B^2 - 2 SE_A SE_B Corr(s_A, s_B))`. "We therefore recommend using the paired version of the standard error estimate wherever practicable." https://arxiv.org/html/2411.00640v1
75. Repeated answers: if each question is answered K times, "computing a pooled standard error across all KN answers will be inconsistent". Questions that are related form clusters (the paper's Section 2.2: questions "drawn in groups, or clusters", such as several questions about one passage), and the paper gives a clustered standard error for those related groups. It is not presented as the remedy for K repeats of one question; the repeats point is the separate pooled-KN quote above (Section 3.1). Averaging the K answers per question first is the team's suggested handling, not a quoted instruction (not re-read in this pass). Correction note 2026-12-01: this fact never said clustered SE covers K repeats; lesson.md 3.19 and Part 8 should be reworded to match. Power analysis: `n = (z_{alpha/2} + z_beta)^2 (omega^2 + sigma_A^2/K_A + sigma_B^2/K_B) / delta^2`; the paper concludes new evals "should contain at least 1,000 questions in order to have good signaling ability." https://arxiv.org/html/2411.00640v1

**TTFT and tokens per second**

76. Messages API stream order: `message_start`, then per content block `content_block_start`, any number of `content_block_delta`, `content_block_stop`, then one or more `message_delta`, then `message_stop`; `ping` events may appear anywhere; the `usage` token counts in `message_delta` are cumulative. https://platform.claude.com/docs/en/build-with-claude/streaming
77. In the Agent SDK, set `include_partial_messages=True` in `ClaudeAgentOptions`; the SDK then yields `StreamEvent` objects (import `from claude_agent_sdk.types import StreamEvent`) whose `.event` dict holds the raw API event (`event.get("type")`, `delta.get("type") == "text_delta"`). Without it you get one complete `AssistantMessage` per finished content block, so no timestamps inside a block. Known limit: stream events cover the main session only. https://code.claude.com/docs/en/agent-sdk/streaming-output
78. Anthropic's latency metric names (also fact 5): `time_to_first_token`, `output_tokens_per_sec`, `time_to_last_token`. Neither SDK page defines a TTFT helper; measuring TTFT from stream events is the team's method (section 7). https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
79. A cut-off stream still delivers `message_stop`; `content_block_stop` and `message_delta` can be missing. If `message_stop` arrives while a tool call block is open, "treat that call's input as incomplete". Relevant to recording trajectories with partial messages on. https://code.claude.com/docs/en/agent-sdk/streaming-output
80. `ResultMessage` carries `duration_ms` and `duration_api_ms` (fact 14) as whole-run timings; per-step TTFT needs stream events or your own clock. https://code.claude.com/docs/en/agent-sdk/python

**Cost fields in multi-turn calls, model_usage shape, single-shot waiting, general-purpose owner (added 2026-12-01; pages re-opened this run)**

81. Streaming input mode (cost-tracking page, "Track costs in streaming input mode"): "one `query()` call carries multiple user turns and each turn emits its own result message." `usage` "covers only that turn, and within it only the main agent loop, not any subagents it ran." "`total_cost_usd` and `modelUsage`, or `model_usage` in Python: carry the running total for the whole call so far, plus any spend restored when the call resumed a session." "In a call where your app never sends `/clear`, `/reset`, or `/new`, read the latest result for call totals rather than summing across results." The running totals start over at each of those three commands. `max_budget_usd` "counts only the call's own spend: totals restored from a resumed session don't count against it, and a `/clear` starts the budget over." Also: independent `query()` calls each report only their own cost; a resumed session's results include the session's earlier spend ("Read the latest result for the session total; summing results double-counts"). The page does not mention `num_turns`, and does not say whether a `ClaudeSDKClient` session counts as streaming input mode (it links to the streaming-vs-single-mode page, not opened). https://code.claude.com/docs/en/agent-sdk/cost-tracking
82. Shape of `modelUsage` (cost-tracking page, TypeScript example): a map of model name to per-model counts. Keys shown, in TypeScript spelling: `costUSD`, `inputTokens`, `outputTokens`, `cacheReadInputTokens`, `cacheCreationInputTokens`. Each entry also has `costBasis`: `list` (list price), `managed` (a `modelPricing` table) or `unknown` (neither matched the model ID); it needs Claude Code v2.1.246 or later. The page's text says the Python field is `model_usage` but shows no Python key spelling, so print one entry to confirm the Python key names. https://code.claude.com/docs/en/agent-sdk/cost-tracking
83. Single-shot waiting (cost-tracking page): "In single message input mode, Claude Code waits for background subagents still running at the end of the final turn before emitting the result. The wait lasts up to the cap described in background tasks at exit. The result's `total_cost_usd`, `duration_api_ms`, and `modelUsage`, or `model_usage` in Python, include the work done during that wait." (The cap value is on the linked headless page, not opened.) https://code.claude.com/docs/en/agent-sdk/cost-tracking
84. Default subagent type (subagents page): "When Claude calls the Agent tool without a `subagent_type`, it gets the built-in `general-purpose` subagent, which Claude can spawn even when you define no agents of your own." `CLAUDE_AGENT_SDK_DISABLE_BUILTIN_AGENTS=1` removes that default, and such a call then fails with `subagent_type is required`. So `block.input.get("subagent_type")` can be `None`. https://code.claude.com/docs/en/agent-sdk/subagents
85. Also on cost-tracking: on `error_max_budget_usd`, `usage` "leaves out the response that crossed the budget, while `total_cost_usd` and `modelUsage` include it"; "Where you have the choice, account from `total_cost_usd` or `modelUsage` rather than `usage`." https://code.claude.com/docs/en/agent-sdk/cost-tracking

## 2. Setup facts

- Package: `pip install claude-agent-sdk` (Python 3.10+). https://pypi.org/project/claude-agent-sdk/
- Auth: `ANTHROPIC_API_KEY` env var; calls are billed to the API key. The 6.1 brief verified this from https://code.claude.com/docs/en/agent-sdk/quickstart (not re-opened in this run; see section 8).
- Nothing else needs installing for trajectory recording: write one JSON line per message to a `.jsonl` file using the dataclass fields in facts 12 to 14 (stdlib `json`, `dataclasses.asdict`).
- Optional tracing needs an OTLP collector and the env vars in fact 25; it is beta and not required for the lesson.
- Cost: each run of the Project 1 agents costs API tokens; the lesson should cap `max_turns` and `max_budget_usd` (both default to no limit per https://code.claude.com/docs/en/agent-sdk/agent-loop).
- Model ID: SUPERSEDED 2026-11-27. Model IDs from the streaming page are listed under "Setup facts for the depth additions" below. The lesson examples still set no model ID, so the SDK default applies.

### Setup facts for the tool-call, router and multi-turn addition (added 2026-11)

- The deterministic checks need no library: tool-call, required-step, loop and step-budget checks are plain Python over the recorded `.jsonl` (Langfuse says these are "decidable" in code, fact 32).
- Optional DeepEval: `pip install -U deepeval` (in a new virtual environment); the getting-started page's LLM-as-a-judge example sets `OPENAI_API_KEY` (or another configured LLM); its FAQ calls OpenAI "only the quickest default path for many examples" (re-opened 2026-12-01; the page names no default judge model). `ToolCorrectnessMetric` without `available_tools` needs no LLM: the page says "If `available_tools` is not provided, the LLM-based evaluation does not take place." (re-read 2026-12-01; the earlier "untested" wording is obsolete). https://deepeval.com/docs/getting-started and https://deepeval.com/docs/metrics-tool-correctness
- Optional Phoenix evals: `pip install arize-phoenix-evals` (Python >=3.11, <3.16). Its `LLM(provider=..., model=...)` needs credentials for the chosen provider; the page names no env var. https://pypi.org/project/arize-phoenix-evals/ and https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md
- Cost: LLM-judged evaluators and simulated users (second LLM) add API calls per case; the code-only checks add none.

### Setup facts for the depth additions (added 2026-11, deepening)

- Model IDs: the streaming page's `supportedModels` list includes `claude-sonnet-5-5`, `claude-haiku-5-5`, `claude-opus-5-5` and `claude-haiku-4-5-20251001`. For a cheap simulated user or judge, pick one from that list; the page does not recommend any. https://platform.claude.com/docs/en/build-with-claude/streaming
- Multi-turn driver and subagent attribution need only `pip install claude-agent-sdk` and `ANTHROPIC_API_KEY` (as above). Subagent attribution needs `allowed_tools` to include `"Agent"` and an `agents={...}` dict of `AgentDefinition`. https://code.claude.com/docs/en/agent-sdk/subagents
- Simulated user: a second model call per user turn (cost doubles roughly per turn; team estimate). Use a second `query()` built only from sourced options: `ClaudeAgentOptions(system_prompt=<scenario text>, tools=[], max_turns=1, max_budget_usd=...)` (facts 13a, 70c, 70e), reading `ResultMessage.result` (fact 15: only on `success`). No official page gives a sample of a simulator call, so a lesson `ask_model` is the team's composition of these options, not a documented sample, and must be marked not run; no extra package. Cap the loop with a fixed maximum number of user turns.
- Statistics need only the stdlib (`math.sqrt`); formulas are in facts 73 to 75.
- Optional tau-bench: clone https://github.com/sierra-research/tau-bench (API keys for OpenAI, Anthropic, Google, Mistral, AnyScale are listed in its setup section; exact env var names not read). tau2-bench: `uv sync`, `.env` with `OPENAI_API_KEY`, Python `>=3.12,<3.14` (fact 59). Neither is required for the lesson and both run many model calls (cost).
- Partial-message recording: `include_partial_messages=True` (fact 77).

## 3. Reference code

### A. Walking the message stream, source https://code.claude.com/docs/en/agent-sdk/agent-loop
```python
import asyncio
from claude_agent_sdk import query, AssistantMessage, ResultMessage, TextBlock, ToolUseBlock


async def main():
    try:
        async for message in query(prompt="Summarize this project"):
            if isinstance(message, AssistantMessage):
                # Each AssistantMessage carries one content block
                for block in message.content:
                    if isinstance(block, TextBlock):
                        print(f"Claude: {block.text}")
                    elif isinstance(block, ToolUseBlock):
                        print(f"Tool call: {block.name}")
            if isinstance(message, ResultMessage):
                if message.subtype == "success":
                    print(message.result)
                else:
                    print(f"Stopped: {message.subtype}")
    except Exception as error:
        # A single-shot query() raises after yielding an error result. If the
        # failure was an error result, the error subtype branches above have
        # already run; connection or process failures yield no result message.
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```
Unchanged. (The lesson's recorder extends this loop to also capture `ToolUseBlock.input`, `ToolResultBlock`, and `ResultMessage.num_turns`, `duration_ms`, `total_cost_usd`; that extension is lesson work, not a doc sample.)

### B. Cost totals per call, source https://code.claude.com/docs/en/agent-sdk/cost-tracking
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

### C. Enabling beta traces through options.env, source https://code.claude.com/docs/en/agent-sdk/observability
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions

OTEL_ENV = {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    # Required for traces, which are in beta. Metrics and log events do not need this.
    "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
    # Choose an exporter per signal. Use otlp for the SDK; see the Note below.
    "OTEL_TRACES_EXPORTER": "otlp",
    "OTEL_METRICS_EXPORTER": "otlp",
    "OTEL_LOGS_EXPORTER": "otlp",
    # Standard OTLP transport configuration.
    "OTEL_EXPORTER_OTLP_PROTOCOL": "http/protobuf",
    "OTEL_EXPORTER_OTLP_ENDPOINT": "http://collector.example.com:4318",
    "OTEL_EXPORTER_OTLP_HEADERS": "Authorization=Bearer your-token",
}


async def main():
    options = ClaudeAgentOptions(env=OTEL_ENV)
    async for message in query(
        prompt="List the files in this directory", options=options
    ):
        print(message)


asyncio.run(main())
```
Unchanged. (Optional; the collector host and token are placeholders from the docs.)

### D. Tool-call check as a code evaluator (added 2026-11), source https://langfuse.com/resources/engineering/ai-agent-evaluation
```python
def evaluate(ctx):
    tool_calls = ctx.observation.tool_calls
    used_search = any(tc.name == "search" for tc in tool_calls)
    return EvaluationResult(scores=[
        Score(name="used_search_tool", value=used_search, data_type="BOOLEAN"),
        Score(name="tool_call_count", value=len(tool_calls), data_type="NUMERIC"),
    ])
```
Unchanged (as returned by the fetch tool; Langfuse-specific `ctx`, `EvaluationResult`, `Score` types, imports not shown). The lesson should reimplement the same idea over its own `.jsonl` recorder.

### E. DeepEval tool correctness (added 2026-11), source https://deepeval.com/docs/metrics-tool-correctness
```python
from deepeval.test_case import LLMTestCase, ToolCall
from deepeval.metrics import ToolCorrectnessMetric

test_case = LLMTestCase(
    input="What if these shoes don't fit?",
    actual_output="We offer a 30-day full refund.",
    tools_called=[ToolCall(name="WebSearch"), ToolCall(name="ToolQuery")],
    expected_tools=[ToolCall(name="WebSearch")],
)
metric = ToolCorrectnessMetric()
metric.measure(test_case)
print(metric.score, metric.reason)
```
Changed: the actual_output string is shortened (page: "...at no extra cost."), and the lesson calls metric.measure() where the page calls evaluate(test_cases=[test_case], metrics=[metric]). (Page re-opened 2026-12-01; on the page `metric.measure(test_case)` and the print line are commented out under "To run metric as a standalone", and the page also has `from deepeval import evaluate`.)

### F. DeepEval multi-turn completeness (added 2026-11), source https://deepeval.com/docs/metrics-conversation-completeness
```python
from deepeval.test_case import Turn, ConversationalTestCase
from deepeval.metrics import ConversationCompletenessMetric

case = ConversationalTestCase(
    turns=[
        Turn(role="user", content="I need to reset my password and update my billing address."),
        Turn(role="assistant", content="I've sent a password reset link to your email."),
    ]
)
metric = ConversationCompletenessMetric(threshold=0.5)
metric.measure(case)
print(metric.score, metric.reason)
```
Changed: dropped the unused `from deepeval import evaluate` import and the commented `evaluate(...)` line.

### G. Multi-turn session with ClaudeSDKClient (added 2026-11, deepening), source https://code.claude.com/docs/en/agent-sdk/python
```python
import asyncio
from claude_agent_sdk import ClaudeSDKClient, AssistantMessage, TextBlock, ResultMessage


async def main():
    async with ClaudeSDKClient() as client:
        # First question
        await client.query("What's the capital of France?")

        # Process response
        async for message in client.receive_response():
            if isinstance(message, AssistantMessage):
                for block in message.content:
                    if isinstance(block, TextBlock):
                        print(f"Claude: {block.text}")

        # Follow-up question - the session retains the previous context
        await client.query("What's the population of that city?")

        async for message in client.receive_response():
            if isinstance(message, AssistantMessage):
                for block in message.content:
                    if isinstance(block, TextBlock):
                        print(f"Claude: {block.text}")

        # Another follow-up - still in the same conversation
        await client.query("What are some famous landmarks there?")

        async for message in client.receive_response():
            if isinstance(message, AssistantMessage):
                for block in message.content:
                    if isinstance(block, TextBlock):
                        print(f"Claude: {block.text}")


asyncio.run(main())
```
Unchanged (as returned by the fetch tool, which said it was verbatim; the `ResultMessage` import is unused in the page's sample). The lesson's simulated-user loop replaces the hard-coded questions with a function that produces the next user turn from the transcript so far; that is lesson work.

### H. Detecting subagent messages (added 2026-11, deepening), source https://code.claude.com/docs/en/agent-sdk/subagents
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition, ToolUseBlock


async def main():
    async for message in query(
        prompt="Use the code-reviewer agent to review this codebase",
        options=ClaudeAgentOptions(
            allowed_tools=["Read", "Glob", "Grep", "Agent"],
            agents={
                "code-reviewer": AgentDefinition(
                    description="Expert code reviewer.",
                    prompt="Analyze code quality and suggest improvements.",
                    tools=["Read", "Glob", "Grep"],
                )
            },
        ),
    ):
        # Check for subagent invocation. Match both names: older SDK
        # versions emitted "Task", current versions emit "Agent".
        if hasattr(message, "content") and message.content:
            for block in message.content:
                if isinstance(block, ToolUseBlock) and block.name in (
                    "Task",
                    "Agent",
                ):
                    print(f"Subagent invoked: {block.input.get('subagent_type')}")

        # Check if this message is from within a subagent's context
        if hasattr(message, "parent_tool_use_id") and message.parent_tool_use_id:
            print("  (running inside subagent)")

        if hasattr(message, "result"):
            print(message.result)


asyncio.run(main())
```
Unchanged.

### G2. Client with options (added 2026-12-01), source https://code.claude.com/docs/en/agent-sdk/python
```python
import asyncio
from claude_agent_sdk import ClaudeSDKClient, ClaudeAgentOptions, ResultMessage


async def interruptible_task():
    options = ClaudeAgentOptions(allowed_tools=["Bash"], permission_mode="acceptEdits")

    async with ClaudeSDKClient(options=options) as client:
        await client.query("Count from 1 to 100 slowly, using the bash sleep command")
        await asyncio.sleep(2)
        await client.interrupt()
        async for message in client.receive_response():
            if isinstance(message, ResultMessage):
                print(f"Interrupted task: terminal_reason={message.terminal_reason!r}")


asyncio.run(interruptible_task())
```
Changed: removed the comments, the `print("Task interrupted!")` line, and the follow-up "Just say hello instead" exchange, to keep the constructor pattern visible. For the lesson, the options become `ClaudeAgentOptions(max_turns=15, max_budget_usd=0.50)` (team choice of numbers; the parameters are in fact 13a).

### J. Phoenix ToolSelectionEvaluator and dataframe run (added 2026-12-01), sources https://arize.com/docs/phoenix/evaluation/pre-built-metrics/tool-calling-eval.md and https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md
```python
from phoenix.evals import LLM
from phoenix.evals.metrics import ToolSelectionEvaluator

llm = LLM(provider="openai", model="<your judge model id>")
evaluator = ToolSelectionEvaluator(llm=llm)

row = {
    "input": "User: Book a flight from NYC to LA tomorrow morning",
    "available_tools": "book_flight: Book a flight between two cities.\n"
                       "get_weather: Get current weather for a location.",
    "tool_selection": "book_flight",
}

scores = evaluator.evaluate(row)
print(scores[0].label, scores[0].score)
```
Changed: model string replaced by a placeholder (the page uses `gpt-6-luna`; pick your own). The fetch tool said it rewrote this example rather than copying it verbatim, so the call shape is verified but exact formatting is not. Verified from the page: input column names `input`, `available_tools`, `tool_selection` (Python; TypeScript uses camelCase `availableTools`, `toolSelection`); labels `"correct"` (1.0), `"incorrect"` (0.0); if your data uses other names, pass an input mapping as the second argument to `evaluate()`.

Dataframe form from the cookbook (fragments as returned, each under 125 characters): `from phoenix.evals import LLM, async_evaluate_dataframe`; `from phoenix.evals.metrics import ToolSelectionEvaluator, ToolInvocationEvaluator`; `tool_selection_evaluator = ToolSelectionEvaluator(llm=llm)`; `tool_invocation_evaluator = ToolInvocationEvaluator(llm=llm)`; columns set with `tool_calls_df["available_tools"] = json.dumps(tools)` and `tool_calls_df["tool_selection"] = tool_calls_df["tool_call"]`; call `tool_call_eval = await async_evaluate_dataframe(dataframe=tool_calls_df, evaluators=[tool_selection_evaluator, tool_invocation_evaluator], concurrency=10)`. No explicit input mapping is shown, so the evaluators read dataframe columns by name. The page's `input.value` column is renamed to `question` in the cookbook; the cookbook's `input` column setup was not fully shown by the fetch. The `async_evaluate_dataframe` call needs an async context (`await`).

### I. Phoenix router check and path length (added 2026-11, deepening), source https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md
```python
def tools_match(expected: str, output: str) -> bool:
    expected_tools = expected.get("tool_calls").split(", ")
    return expected_tools == output

outputs = experiment.as_dataframe()["output"].to_dict().values()
optimal_path_length = min(
    output.get("path_length")
    for output in outputs
    if output and output.get("path_length") is not None
)
```
Unchanged as returned by the fetch tool (two separate snippets joined into one block; `experiment` comes from the cookbook's earlier cells; the first function's `expected: str` annotation is wrong: re-read 2026-12-01, the page's code calls `.get()` on it, so `expected` is the dataset example's output dict, and `output` is the list of tool-name strings that `run_router_step` returns; the function is passed to `run_experiment` as `evaluators=[tools_match]` with `task=run_router_step`). If taught, write it as `def tools_match(expected: dict, output: list[str]) -> bool` (team correction of the annotation). Do not copy as-is into the lesson.

### K. In-process custom tool and registration (added 2026-12-01), source https://code.claude.com/docs/en/agent-sdk/custom-tools
```python
from typing import Annotated, Any
import httpx
from claude_agent_sdk import tool, create_sdk_mcp_server


@tool(
    "get_temperature",
    "Get the current temperature at a location",
    {
        "latitude": Annotated[float, "Latitude coordinate"],
        "longitude": Annotated[float, "Longitude coordinate"],
    },
)
async def get_temperature(args: dict[str, Any]) -> dict[str, Any]:
    async with httpx.AsyncClient() as client:
        response = await client.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": args["latitude"],
                "longitude": args["longitude"],
                "current": "temperature_2m",
                "temperature_unit": "fahrenheit",
            },
        )
        data = response.json()

    return {
        "content": [
            {
                "type": "text",
                "text": f"Temperature: {data['current']['temperature_2m']}°F",
            }
        ]
    }


weather_server = create_sdk_mcp_server(
    name="weather",
    version="1.0.0",
    tools=[get_temperature],
)
```
Registration, from the same page (separate snippet, shown here unchanged apart from dropping the `asyncio.run(main())` wrapper lines):
```python
options = ClaudeAgentOptions(
    mcp_servers={"weather": weather_server},
    allowed_tools=["mcp__weather__get_temperature"],
)
async for message in query(prompt="What's the temperature in San Francisco?", options=options):
    if isinstance(message, ResultMessage) and message.subtype == "success":
        print(message.result)
```
Changed: removed the page's comments; the second snippet is cut out of `async def main()` and needs `from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage` and an async context. The `system_prompt` option is not in this page's sample; it is documented only in the Python reference (fact 70c).

Lab variant (team change, not on the page): add `tools=[]` to the same `ClaudeAgentOptions(...)` so built-ins are removed (fact 70e); the page shows `tools: []` only in its table, not in a code sample. The custom-tools page's own sample passes no `tools` option, so a run of the page's sample can show built-ins in the tool list.

### L. Reading an Agent tool result's content (added 2026-12-01), source https://code.claude.com/docs/en/agent-sdk/subagents
```python
import re
from claude_agent_sdk import ToolResultBlock


def extract_agent_id(block: ToolResultBlock) -> str | None:
    """Extract agentId from an Agent tool result's text content."""
    parts = block.content if isinstance(block.content, list) else [{"text": block.content}]
    for part in parts:
        if match := re.search(r"agentId:\s*([\w-]+)", part.get("text") or ""):
            return match.group(1)
    return None
```
Changed: extracted this function from the page's longer resume example; the function body is unchanged.

## 4. Versions (checked 2026-11-25)

- Python `claude-agent-sdk` 0.2.189, released November 25, 2026, Python 3.10+. https://pypi.org/project/claude-agent-sdk/
- Agent SDK Python reference page was read from https://code.claude.com/docs/en/agent-sdk/python (page cut off at 100,000 of about 165,705 characters on first read; the content-block section was read on a second fetch with an offset). Field lists above come from it.
- `StreamEvent`/OTel traces: beta (https://code.claude.com/docs/en/agent-sdk/observability).
- Added 2026-11-26: `deepeval` 4.3.6, released November 25, 2026, Python >=3.10,<4.0 (https://pypi.org/project/deepeval/). `arize-phoenix-evals` 3.10.0, released Nov 10, 2026, Python >=3.11,<3.16 (https://pypi.org/project/arize-phoenix-evals/).

- Added 2026-11-27: no package version was re-checked in this deepening run. Subagent page states Python SDK v0.2.127 or later for the depth/concurrency/spend caps and Claude Code v2.1.246 for partial-marking of subagent output (https://code.claude.com/docs/en/agent-sdk/subagents). tau2-bench needs Python `>=3.12,<3.14` (https://github.com/sierra-research/tau2-bench). Model IDs from https://platform.claude.com/docs/en/build-with-claude/streaming (checked 2026-11-27).

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Demystifying evals for AI agents (Anthropic Engineering) | https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | Transcript vs outcome, transcript metrics, pass@k / pass^k, why to read transcripts | 9.1 to 9.3 | 30 min | Essential |
| How the agent loop works (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/agent-loop | Turns, message types, result subtypes, context growth, hooks | 6.1 | 35 min | Essential |
| Track cost and usage (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/cost-tracking | Per-step usage, dedupe by message id, `total_cost_usd` caveats, `model_usage` | 6.1 | 25 min | Essential |
| Python SDK reference (message and block types) | https://code.claude.com/docs/en/agent-sdk/python | Exact dataclass fields for messages and content blocks | 6.1 | 20 min (skim) | Optional |
| Observability with OpenTelemetry (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/observability | Beta traces, span names, content-redaction switches | 6.1 | 25 min | Optional (full treatment in 9.5) |
| A Field Guide to Rapidly Improving AI Products (Hamel Husain) | https://hamel.dev/blog/posts/field-guide/ | Error analysis: read logs, note failures, count categories, measure fixes | 9.1 | 30 min | Essential |

### Added 2026-11 (tool-call, router, multi-turn evals)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| AI agent evaluation (Langfuse) | https://langfuse.com/resources/engineering/ai-agent-evaluation | Tool-call, trajectory, router-like and multi-turn dimensions; code evaluators; session scores | 9.3 | 25 min | Essential |
| Evaluate an agent (Arize Phoenix cookbook) | https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md | Router eval (selection plus invocation), ground-truth router check, path-length score | 9.3 | 30 min | Essential |
| Tool correctness metric (DeepEval) | https://deepeval.com/docs/metrics-tool-correctness | Expected vs called tools, ordering, exact match, scoring formula | 9.3 | 15 min | Optional |
| Conversation completeness metric (DeepEval) | https://deepeval.com/docs/metrics-conversation-completeness | Multi-turn test case and judged completeness | 9.3 | 15 min | Optional |
| Tool calling eval (Phoenix) | https://arize.com/docs/phoenix/evaluation/pre-built-metrics/tool-calling-eval.md | `ToolSelectionEvaluator` inputs and labels | 9.3 | 10 min | Optional |
| Demystifying evals (already listed above) | https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | Conversational agent example, user simulation, tool-call graders | 9.1 to 9.3 | re-read multi-turn part, 15 min | Essential |

### Added 2026-11-27 (depth additions)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Subagents in the SDK | https://code.claude.com/docs/en/agent-sdk/subagents | `Agent` tool detection, `parent_tool_use_id`, depth/concurrency/spend caps (spend cap stops background subagents), partial subagent output, `extract_agent_id` sample | 6.6 | 25 min | Essential |
| Give Claude custom tools (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/custom-tools | `@tool`, `create_sdk_mcp_server`, `mcp_servers`, `mcp__{server}__{tool}` names, `tools` vs `allowed_tools`, deferred tools and `ToolSearch` | 6.1 | 25 min | Essential for the fallback starter |
| Python SDK reference: ClaudeSDKClient section | https://code.claude.com/docs/en/agent-sdk/python | Multi-turn client methods, `query()` vs client table | 6.1 | 15 min | Essential |
| Stream responses in real-time (Agent SDK) | https://code.claude.com/docs/en/agent-sdk/streaming-output | `include_partial_messages`, `StreamEvent`, message order, cut-off streams | 6.1 | 20 min | Optional (needed for TTFT) |
| LLM Evals FAQ (Hamel Husain) | https://hamel.dev/blog/posts/evals-faq/ | Open and axial coding, first upstream failure, transition matrix, judge TPR/TNR, simulated users, N-1 testing | 9.1 | 40 min (long page; read the error-analysis, multi-turn and judge answers) | Essential |
| tau-bench paper and repo | https://arxiv.org/abs/2406.12045 and https://github.com/sierra-research/tau-bench | LLM user simulator, state-based grading, pass^k definition, `--user-strategy` | 9.3 | 25 min | Optional |
| Adding Error Bars to Evals (Anthropic) | https://arxiv.org/abs/2411.00640 (formulas in https://arxiv.org/html/2411.00640v1) | SE, paired difference, 95% CI, clustered SE, power | 9.1 | 30 min | Essential for the before/after claim |

## 6. Maturity

Emerging. Reading transcripts and counting failure categories is a widely recommended practice (Anthropic and community sources agree), but there is no standard format or tooling: SDK message classes are in a 0.x package, OpenTelemetry agent traces are labelled beta with changing span names, and path-quality rules are debated (fact 4). Pin the SDK version and keep your own recorder format simple.

## 7. Team advice, not from the docs

- Record first, judge later: write one JSON object per step (step index, tool name, tool input, a truncated tool result, `is_error`, per-step tokens, elapsed time) plus one summary line per run. A plain `.jsonl` file is enough; no tracing backend is needed.
- Define "wasteful" before looking, with checkable rules: the same tool with the same input twice in a row; a call whose result is never used; a run above a step budget (for example 2x the median successful run); an error followed by an identical retry. Define "wrong" against the 9.1 pass criteria, and check the earliest step where the run went off course, not only the last.
- Read at least 10 failing or most-expensive runs by hand, label each with one failure category, count the categories, and fix only the largest one. Change one thing at a time.
- Prove the fix with the 9.3 harness: same task set, same repeat count, before and after, reporting accuracy, reliability, latency, cost and steps per run. Because a single run proves little, use enough repeats to see the spread, and report a rise in cost or a drop in accuracy honestly.
- Likely fix types: tighten a tool description, return less from a tool (trim output), add a missing tool parameter, cap `max_turns`, or put a rule in the system prompt. Check each against the 11.4 and 8.1 topics.
- Treat recorded trajectories as sensitive: they can hold file contents, tokens and personal data. Redact secrets before saving and do not commit them.
- Fallback starter if Project 1 is not usable: the learner's 2.2 loop or a 6.1 single agent with a planted wasteful behaviour (for example, a search tool that returns a huge list, causing repeated re-reads).
- A run that ends on `error_max_turns` is a failure signal at the trajectory level; read that trajectory first. (Team advice; the agent-loop page only lists the subtype.)
- Because the SDK does not guarantee a stable cost estimate (fact 18), compare before and after in tokens and steps as well as dollars.
- (Added 2026-12-01.) `ToolSearch` rows: when SDK MCP tools are deferred (fact 70d), a `ToolSearch` tool call can appear in a recorded trajectory. Decide one rule and apply it to both the before and after runs: tag these rows `tool == "ToolSearch"` and either count them separately or exclude them from the step budget. Do not let them appear in only one arm; otherwise steps per run change for a reason unrelated to the fix. Whether `ToolSearch` appears on every run is not stated by the page.
- (Added 2026-12-01.) Budget stop and the recorder: because the spend cap also stops running background subagents (fact 47), a run that ended on `error_max_budget_usd` can contain `async_launched` receipts with no later report. This is the team's reading of the page's wording; the page does not describe the recorded messages. Treat such a run as incomplete, not as a subagent that returned nothing.
- (Added 2026-12-01.) Reading an Agent tool result: iterate the text parts as in sample L, and match `status:` followed by the value (for example the regex `status:\s*"?(async_launched|completed)`) rather than a bare word search over `str(content)`, because the report prose can contain those words. The page shows the `status: "async_launched"` wording only in prose (fact 48a), not inside a recorded `content` sample, so the exact text layout is unverified: print one raw result in the lab and keep an `unknown` fallback.

### Added 2026-11 (tool-call, router, multi-turn evals)

- Maturity of the addition: Emerging. Concepts (tool-call checks, router selection vs argument errors, session-level scoring) are consistent across Anthropic, Langfuse and Arize, but every tooling API above is vendor-specific and changes fast; Anthropic itself warns against rigid path checks (fact 28).
- Start with code-only checks over your own `.jsonl`: required tool called, forbidden tool not called, argument within limit, step budget, repeated identical call. Add an LLM judge only for what code cannot decide (was the tool appropriate; was the conversation goal met).
- Router eval design: build a small labelled set of (user request, expected tool, expected key arguments) including negative cases where no tool or a different tool is right. Report selection accuracy and argument accuracy separately.
- Multi-turn: script the user turns first (fixed list) so runs are comparable; use a simulated user LLM only after that works, and fix its temperature or persona text. Score per session, keep `max_turns`, and report the pass^k style reliability from fact 6 since conversations vary.
- The extension's "measured change" should still come from the 9.3 harness; do not report an LLM-judge score change without checking judge agreement on a few hand-labelled cases.
- Treat third-party libraries as optional: a lesson can be completed with stdlib only.

### Added 2026-11-27 (depth additions, team advice, not from the docs)

- Maturity of this addition: Emerging for simulated users, trajectory judges and step attribution (the Who&When result in fact 67 shows automated step-finding is unreliable); Established for open/axial coding and for error bars (standard statistics).
- Multi-agent recorder: add `parent_tool_use_id` and `agent` fields to each JSONL step. Group steps by that id, compute steps, tokens and errors per subagent, and report the parent-only versus whole-tree cost so subagent waste is visible. Also record the Agent call's `subagent_type` and `prompt` input; a vague delegation prompt is a common root cause (team view).
- Simulated user: give it a fixed scenario (goal, facts it knows, when to stop), temperature as low as the API allows for your model, a hard cap on user turns, and a stop token such as `###DONE###`. Run the same scenario several times and report pass^k (fact 58). Log the simulator's messages in the same JSONL, flagged `role: simulated_user`, so you can tell a user-simulator mistake from an agent mistake. Compare against scripted turns first (advice already in section 7).
- Trajectory judge: give it the transcript plus one rubric dimension and a verdict set `pass | fail | unknown`; ask for the earliest bad step number; hand-label 50 trajectories (fact 63), report TPR and TNR, and only trust it for the dimension where both are high. Treat the step number as a hint (fact 67).
- Earliest wrong step, workflow: for each failing run write the step index where the run first went off course, then count by tool name or by step type; a transition matrix (fact 66) fits when your agent has named stages.
- Scaling: sample 100 trajectories (fact 70), have an LLM propose tags, have a human merge tags into a taxonomy, then run the LLM tagger over everything and spot-check 20 tagged runs by hand. Re-count after each fix.
- Before/after: run the same tasks with the same repeat count K before and after; per task, compute the pass rate; use the paired difference SE (fact 74) over tasks, and report mean difference and 95% CI. If the interval contains 0, say the change is not shown. With a 5 to 10 task set, expect wide intervals; the Anthropic paper's 1,000-question advice (fact 75) is for new benchmarks, not for the lesson, so state the limit honestly. Steps per run and tokens per run are continuous, so use the same paired approach on the per-task means.
- TTFT per step: record `time.monotonic()` when you send the request (before `query()` or on each `client.query()`), and again at the first `content_block_delta` `StreamEvent` of each step. Tokens per second is the step's output tokens (read from the final result per fact 19, not per-step placeholders) divided by the time from first delta to `message_stop`. This is the team's method, not documented by Anthropic; check the numbers against wall-clock `duration_ms`.

## 8. Could not verify
- Updated 2026-12-01: items 1 to 6 of the fix list were re-checked against their pages (Python reference to character 100,000 only; the constructor and examples were within it). Phoenix `evaluate-an-agent.md` and `tool-calling-eval.md` were extracted by the fetch tool, which paraphrases; the sample J call shape is consistent across both pages but not verbatim. Hamel quote check covered the whole page (both halves).
- Fix items 7 (partial-credit example) and 8 (judge prompt template and parser) are lesson content, not sources; they belong in lesson.md and are not in resources.md. Items 7 and 8 are now in lesson.md as Part 4b (partial credit) and Part 7b (judge prompt template and parser, team's own, not run). Not verified (2026-12-01 pass): the exact position of the `status` value (`async_launched` / `completed`) inside an Agent tool result's `ToolResultBlock.content`. Narrowed: the subagents page does show `content` as a list of dicts with `text`, or a str, and an `agentId: <id>` text trailer (fact 48b), but does not show where `status` sits; whether `max_turns` and `max_budget_usd` apply per turn or per session on a reused `ClaudeSDKClient`; the input columns of Phoenix `ToolInvocationEvaluator`. The web could not be re-opened in this pass, so the Hamel held-out-set sentence stays unfound and is paraphrased.
- Updated 2026-12-01: `total_cost_usd` / `model_usage` running-total behaviour and the per-turn `usage` are now sourced (fact 81) for streaming input mode. Still not verified: (a) whether a reused `ClaudeSDKClient` session is the "streaming input mode" the cost-tracking page describes (streaming-vs-single-mode page not opened); (b) `num_turns` per turn or cumulative (no page opened says); (c) whether `max_turns` applies per turn or per session on a reused client (fact 81 covers only `max_budget_usd`). Python reference was read to character 100,000 of 165,705 only.
- Python key spelling inside `model_usage` entries: not shown on the cost-tracking page (fact 82 gives TypeScript names only).
- Value of the "background tasks at exit" wait cap (fact 83): linked headless page not opened.
- The review item about lesson/cheatsheet/lab text (items 1-2, 3, 5, 6, 8 lesson edits) was not applied: only resources.md was edited in this pass.
- Whether the Python `AssistantMessage.parent_tool_use_id` equals the `ToolUseBlock.id` of the Agent call (fact 43 is the team's inference; the subagents page states only that the field is present).
- `agent_id` in Python messages: not mentioned on the pages opened.
- pass^k for tau-bench `--num-trials` flag: not on the tau-bench README fetch; tau2-bench README says nothing about pass^k.
- Who&When paper: only the abstract was read; its method details and dataset were not opened.
- Error-bars paper: read through the HTML version via the fetch tool, which returns summaries; formulas should be re-checked against the PDF before printing in the lesson.
- Hamel's evals FAQ was cut off at 154,476 characters total; the part from offset 100,000 was read only for the multi-turn/transition-matrix answers. Quotes come from the fetch tool's extraction.
- tau-bench paper beyond the first 100,000 of 177,740 characters was not read (pass^k definition and user simulator came from the first part).
- Trajectory-level judge with calibration: no official Anthropic or SDK page describes a trajectory judge specifically; the facts cited are general LLM-judge guidance.
- Clustering of trajectories with embeddings: no official source was opened; only LLM-assisted grouping (fact 69) is cited.
- Earlier items:
- Added 2026-11: the fetch tool returned summaries, not raw page text, for the Anthropic conversational YAML, the DeepEval examples and the Phoenix pages; code in samples D and E and the YAML excerpts may be paraphrased and must be re-checked on the pages.
- Phoenix credential env vars: not named on the pages opened. A snippet in the Phoenix page used a model name that I did not copy; pick a model yourself.
- DeepEval `ToolCall` fields beyond `name` (the page summary did not list them).
- Braintrust tool-call/router evaluation: search returned nothing relevant; not covered.
- SUPERSEDED 2026-11-27: "tau-bench itself was not opened". The tau-bench paper, tau-bench repo and tau2-bench repo were opened (facts 54 to 59); only the unread parts listed above remain unverified.
- Arize AX pages on Agent Tool Selection / Parameter Extraction and the Phoenix DECISION span kind appeared only in search snippets; not cited as facts.

- SUPERSEDED 2026-11-27: "A current model ID: no page opened named one". The streaming page's `supportedModels` list was opened and its IDs are in the depth setup facts (section 2). The lesson examples still set no model ID, so the SDK default applies there.
- `https://code.claude.com/docs/en/agent-sdk/quickstart` was not re-opened in this run; the `ANTHROPIC_API_KEY` and install statements rely on the pip/PyPI page above and on the 6.1 brief (read in this run, which cites the quickstart).
- ArXiv papers on trajectory error analysis (CodeTracer, AgentRx, ProcCtrlBench, CARE-PO) and the `adk-eval` trace analyzer appeared in search results but were not opened, so none are cited as facts.
- No official Anthropic page defines "trajectory analysis" or specific wasteful-path rules (loops, duplicates); those are in section 7 as advice.
- Whether Project 1's agents (7.2) use the Agent SDK could not be checked (no 7.x lesson exists yet).
