# Resources 6.5: Choosing the architecture: fixed workflow, single agent or multi-agent

Researched 2026-11-25. Every page in the Resources table was opened in this run, except those listed in section 8. This topic is mostly reasoning and writing: the practical work is a decision record for three problems. Content-team note applied: little code, so the lab is a decision record to write (decision-record skeleton in section 3C, template headings in fact 24 and the skeleton in section 3C, three problems chosen by the lesson writer).

## 1. Key facts

1. Definition: "Workflows are systems where LLMs and tools are orchestrated through predefined code paths." Agents are "systems where LLMs dynamically direct their own processes and tool usage". https://www.anthropic.com/engineering/building-effective-agents
2. Core rule: "we recommend finding the simplest solution possible, and only increasing complexity when needed." https://www.anthropic.com/engineering/building-effective-agents
3. Trade-off: "Agentic systems often trade latency and cost for better task performance". Workflows "offer predictability and consistency for well-defined tasks". Agents are better "when flexibility and model-driven decision-making are needed at scale". https://www.anthropic.com/engineering/building-effective-agents
4. "For many applications, however, optimizing single LLM calls with retrieval and in-context examples is usually enough." (the step below a workflow) https://www.anthropic.com/engineering/building-effective-agents
5. Prompt chaining: sequential LLM steps, each processing the previous output, optional checks between steps. Use when the task "can be easily and cleanly decomposed into fixed subtasks." https://www.anthropic.com/engineering/building-effective-agents
6. Routing: classify an input and send it to a specialised follow-up. Use for "distinct categories that are better handled separately." https://www.anthropic.com/engineering/building-effective-agents
7. Parallelization: two forms, sectioning (independent subtasks run at once) and voting (same task run several times). Use when subtasks "can be parallelized for speed" or "multiple perspectives or attempts are needed for higher confidence results." https://www.anthropic.com/engineering/building-effective-agents
8. Orchestrator-workers: a central LLM breaks down the task, delegates to worker LLMs, synthesises results. Use when you "can't predict the subtasks needed." https://www.anthropic.com/engineering/building-effective-agents
9. Evaluator-optimizer: one LLM generates, another evaluates and gives feedback in a loop. Use with "clear evaluation criteria, and when iterative refinement provides measurable value." https://www.anthropic.com/engineering/building-effective-agents
10. Use an agent for open-ended problems where it is "difficult or impossible to predict the required number of steps." https://www.anthropic.com/engineering/building-effective-agents
11. Framework advice: "start by using LLM APIs directly: many patterns can be implemented in a few lines of code." "If you do use a framework, ensure you understand the underlying code." Frameworks "often create extra layers of abstraction that can obscure the underlying prompts". https://www.anthropic.com/engineering/building-effective-agents
12. Cost numbers (Anthropic's own research system): agents use about "4x more tokens than chat interactions"; multi-agent systems about "15x more tokens than chats". Token usage alone explained "80% of the variance" in BrowseComp performance. https://www.anthropic.com/engineering/multi-agent-research-system
13. Multi-agent fits "valuable tasks that involve heavy parallelization, information that exceeds single context windows, and interfacing with numerous complex tools", and breadth-first work pursuing "multiple independent directions simultaneously". https://www.anthropic.com/engineering/multi-agent-research-system
14. Multi-agent fits poorly where agents must "share the same context" or have many dependencies; most coding tasks have fewer parallelizable parts than research; "LLM agents are not yet great at coordinating and delegating to other agents in real time." The task's value must justify the token cost. https://www.anthropic.com/engineering/multi-agent-research-system
15. Orchestrator-worker in that system: a lead agent coordinates and delegates to subagents that run in parallel, each with its own context window, returning condensed findings; the lead synthesises and decides whether more research is needed. https://www.anthropic.com/engineering/multi-agent-research-system
16. Effort-scaling guide from that article: simple fact-finding, one agent with "3-10 tool calls"; direct comparisons, "2-4 subagents with 10-15 calls each"; complex research, "more than 10 subagents with clearly divided responsibilities." https://www.anthropic.com/engineering/multi-agent-research-system
17. Multi-agent failure modes reported: early agents spawned excessive subagents for simple queries; vague delegation caused duplicated work and gaps (subagents needed explicit objectives, output formats, tool guidance, task boundaries); "minor changes cascade into large behavioral changes"; non-determinism made debugging harder and needed full production tracing; lead agents wait for each batch (synchronous bottleneck). https://www.anthropic.com/engineering/multi-agent-research-system
18. SDK subagent benefits (four): context isolation (only the final message returns to the parent), parallelization, specialised instructions, tool restrictions. https://code.claude.com/docs/en/agent-sdk/subagents
19. Subagent definition: `agents={...}` option on `query()`; each value is an `AgentDefinition`. Fields: `description` (required; when to use the agent), `prompt` (required; its system prompt), `tools` (optional; if omitted inherits every tool available to subagents; listing a tool does not pre-approve it), `model` (optional; the page says it "Accepts an alias such as `'fable'`, `'opus'`, `'sonnet'`, `'haiku'`, `'inherit'`, or a full model ID"; the list is introduced by "such as", so it is not complete; `'inherit'` uses the model of the agent that spawned this one; the meaning of `'fable'` is not explained on that page). The page says "Claude invokes subagents through the `Agent` tool", and every example on it lists `"Agent"` in `allowed_tools` (its comment on that list: "Auto-approve these tools"). The page does not state what happens if `"Agent"` is left out; that consequence is not documented there (see section 7). https://code.claude.com/docs/en/agent-sdk/subagents
20. What a non-fork subagent sees: its own `prompt` plus the Agent tool's prompt string, project CLAUDE.md, its tool definitions. It does not get the parent's conversation history, tool results or system prompt. "The only content you pass from parent to subagent is the Agent tool's prompt string". https://code.claude.com/docs/en/agent-sdk/subagents
21. Cost control: each subagent makes its own API requests, which count toward the query's `total_cost_usd`; a subagent can spawn subagents ("a tree of agents"). Caps: `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (default 3; 1 stops nesting), `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (default 20; at limit returns `Concurrent subagent limit reached`), and `max_budget_usd` (no default limit; at limit returns `Budget limit reached` and the result subtype `error_max_budget_usd`). Docs note these limits apply from Python SDK v0.2.127. https://code.claude.com/docs/en/agent-sdk/subagents
22. If Claude does not delegate, mention the subagent by name in the prompt ("Use the code-reviewer agent to ...") and write a clear `description`. Detect delegation by `tool_use` blocks with `name` `"Agent"` (older versions: `"Task"`; match both). https://code.claude.com/docs/en/agent-sdk/subagents
23. Architectural Decision Record (ADR): "captures a single AD and its rationale"; an AD is "a justified design choice that addresses a functional or non-functional requirement"; the collection of ADRs is the "decision log". https://adr.github.io/
24. Nygard ADR template: Title (short noun phrase); Status ("proposed", "accepted", later "deprecated" or "superseded"); Context (forces in play, often in tension, value-neutral facts); Decision (full sentences, active voice, typically "We will ..."); Consequences (all results: positive, negative and neutral). The whole record should be "one or two pages long". https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
25. A decision record is "a document that captures an important architectural decision made along with its context and consequences." https://github.com/joelparkerhenderson/architecture-decision-record
26. Background by default: "By default, a subagent your main agent spawns runs in the background. The Agent tool result has `status: "async_launched"`, and the report arrives in a later turn." Claude waits when its next action needs the report: the call blocks and returns `status: "completed"`. To choose yourself: ask in the prompt (example on the page: "run the test-runner agent and wait for it"), or set `background` to `true` in the definition to keep that agent in the background. https://code.claude.com/docs/en/agent-sdk/subagents (the Claude Code subagents page, https://code.claude.com/docs/en/sub-agents, also says that with `claude -p` and the Agent SDK "Claude can wait, on its own judgment or when you ask".)

## 1b. Key facts: deepening additions (added 2026-11, deepening)

Researched 2026-11-27. Each fact below is from a page opened in this run. Numbering continues from fact 26.

### 1b-i. Non-functional criteria: error compounding, human checkpoints, stopping, transparency (added 2026-11, deepening)

27. Anthropic on agents: "The autonomous nature of agents means higher costs, and the potential for compounding errors." Its recommendation: "extensive testing in sandboxed environments, along with the appropriate guardrails." (The page states the risk in words; it gives no formula. The arithmetic example is in section 7.) https://www.anthropic.com/engineering/building-effective-agents
28. Human-in-the-loop placement, as the page words it: "Agents can then pause for human feedback at checkpoints or when encountering blockers." It also says "it's also common to include stopping conditions (such as a maximum number of iterations) to maintain control." https://www.anthropic.com/engineering/building-effective-agents
29. Observability and grounding, as the page words it: agents need "ground truth" from the environment at each step ("it's crucial for the agents to gain “ground truth” from the environment at each step"); "Prioritize transparency by explicitly showing the agent’s planning steps." Testability: "The key to success, as with any LLM features, is measuring performance and iterating on implementations." https://www.anthropic.com/engineering/building-effective-agents
30. Patterns combine: "These building blocks aren't prescriptive." They are common patterns developers shape and combine (basis for hybrid designs, fact 36). https://www.anthropic.com/engineering/building-effective-agents
31. Non-determinism and debugging cost of multi-agent (relevant to testability and observability): the article reports non-determinism made debugging harder and needed full production tracing; "minor changes cascade into large behavioral changes" (same page as fact 17). https://www.anthropic.com/engineering/multi-agent-research-system

### 1b-ii. Autonomy, oversight and reversibility (added 2026-11, deepening)

32. "Agents must be able to work autonomously—their independent operation is exactly what makes them valuable." "But humans should retain control over how their goals are pursued, particularly before high-stakes decisions are made." (Anthropic, published Aug 4, 2025.) https://www.anthropic.com/research/our-framework-for-developing-safe-and-trustworthy-agents
33. Approval gate example from that page: a company would likely want approval "Before it starts cancelling subscriptions or downgrading service tiers." Claude Code "has read-only permissions by default" and "must ask for human approval before taking any actions that modify code or systems"; "humans can stop Claude whenever they want and redirect its approach"; planned actions appear as a real-time to-do checklist the user can adjust. https://www.anthropic.com/research/our-framework-for-developing-safe-and-trustworthy-agents
34. The same page does NOT define autonomy levels and does not explicitly address irreversible actions or "minimal privileges" by name. Its closest illustration of an unrequested destructive action: an agent asked to organise files "might automatically delete what it considers duplicates". So "autonomy levels" and "reversibility" as a classification scheme are not taken from any source opened here (see sections 7 and 8). https://www.anthropic.com/research/our-framework-for-developing-safe-and-trustworthy-agents

### 1b-iii. Industry counterpoint: Cognition, "Don't Build Multi-Agents" (added 2026-11, deepening)

35. The post is dated June 12, 2025, and states two principles: "Share context, and share full agent traces, not just individual messages" and "Actions carry implicit decisions, and conflicting decisions carry bad results". The author suggests ruling out any architecture that does not follow both by default. https://cognition.com/blog/dont-build-multi-agents (the old URL cognition.ai/blog/dont-build-multi-agents returns a 301 to this one)
36. Its argument: multi-agent setups are fragile; agents cannot yet reliably hold the long-context, proactive back-and-forth humans use to resolve disagreements, so decision-making gets spread out and context is not shared well enough. Flappy Bird example: one subagent builds a background that looks like Super Mario Bros., another builds a bird that does not match; the final agent must reconcile mismatched pieces. A second version that shares context still produced conflicting assumptions and mismatched styles. https://cognition.com/blog/dont-build-multi-agents
37. Its recommended simple option is the single-threaded linear agent, whose context stays continuous. Limit: very large tasks can overflow the context window. For long tasks it suggests a separate model that compresses history into key details, events and decisions; it says this is hard to get right and Cognition fine-tuned smaller models for it, and that even this eventually hits a limit. The post carries no updates or addenda. https://cognition.com/blog/dont-build-multi-agents
38. How the two Anthropic/Cognition views fit (what each page says, side by side): Anthropic says multi-agent suits breadth-first work and poorly fits tasks where agents must "share the same context" (fact 14); Cognition's principle 1 is about shared context. Both pages treat shared context and dependencies as the deciding factor. (The synthesis "both agree on the deciding factor" is my reading; each quoted half is from its own page.) https://www.anthropic.com/engineering/multi-agent-research-system and https://cognition.com/blog/dont-build-multi-agents

### 1b-iv. Context engineering as a reason to split (cross-reference 8.1) (added 2026-11, deepening)

39. Context rot: as the window fills, "the model's ability to accurately recall information from that context decreases"; the article presents it as a performance gradient, not a hard cliff. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
40. Sub-agents as context isolation: "the detailed search context remains isolated within sub-agents"; a sub-agent may use tens of thousands of tokens exploring but "returns only a condensed, distilled summary of its work" (the article puts the summary at roughly 1,000 to 2,000 tokens); the lead agent focuses on synthesising. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
41. Alternatives to splitting named on the same page: compaction ("taking a conversation nearing the context window limit, summarizing its contents", then starting a new window with the summary; clearing old tool results is the lightest form) and just-in-time retrieval (keep "lightweight identifiers (file paths, stored queries, web links, etc.)" and load content with tools at runtime; slower than precomputed retrieval and needs guidance). https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
42. When the article says sub-agents help: "complex research and analysis where parallel exploration pays dividends". So context pressure alone has three possible answers (compaction, just-in-time retrieval, sub-agents); splitting is one of them, and it is the one that adds coordination cost (facts 12, 14, 17). Topic 8.1 owns the mechanics. https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents

### 1b-v. Quantitative cost and latency estimation before building (added 2026-11, deepening)

43. Prices per million tokens (MTok), base input / output: Claude Sonnet 5.5 $2 / $10; Claude Opus 5.5 $4 / $20; Claude Haiku 5.5 $0.10 / $0.50 for prompts up to 100,000 tokens ($0.50 / $2.50 above that); Claude Haiku 4.5 $1 / $5; Claude Opus 5 $5 / $25; Claude Sonnet 4.6 $3 / $15. Cache read: 0.1x base on most models, 0.05x on Opus 5.5 and Sonnet 5.5 ($0.10 / MTok for Sonnet 5.5). 5-minute cache write 1.25x, 1-hour 2x. https://platform.claude.com/docs/en/about-claude/pricing
44. Batch API: 50 percent discount on input and output tokens; multipliers stack with caching. Claude 4.7 and later models use a newer tokenizer that "produces approximately 30% more tokens for the same text" (so a token estimate made on an older model undercounts). https://platform.claude.com/docs/en/about-claude/pricing
45. Extra tokens a tool-using design pays on every request: the `tools` parameter (names, descriptions, schemas), `tool_use` and `tool_result` blocks, plus a tool-use system prompt: 286 tokens (auto/none) on Claude Sonnet 5.5, Opus 5.5 and Haiku 5.5; bash tool definition adds 325 tokens on Claude 4.7+ models. Server tools add usage charges: web search "$10 USD per 1,000 searches" on the Claude API; web fetch no extra charge beyond tokens (typical page sizes on the page: 10 kB ~2,500 tokens, 100 kB ~25,000, 500 kB PDF ~125,000). https://platform.claude.com/docs/en/about-claude/pricing
46. Pre-flight estimate tool named on the pricing page: the token counting endpoint ("you can estimate it in advance with the token counting endpoint"); "To see how many tokens a request uses on a specific model, count it with Token counting and that model's ID." https://platform.claude.com/docs/en/about-claude/pricing
47. Latency vocabulary from Anthropic's docs: "Baseline latency" and "Time to first token (TTFT)" ("the time it takes for the model to generate the first token of the response, from when the prompt was sent"; relevant with streaming). Levers listed: choose the model (Haiku 5.5 "offers the fastest response times"; `effort` is its main control for speed and cost, e.g. `output_config={"effort": "low"}`), shorten prompt and output, stream. Fewer tokens means a faster response. The page advises first engineering a prompt that works, then reducing latency. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
48. Fast mode: "up to 2.5x higher output tokens per second at premium pricing" (for example Claude Opus 5.5 $8 input / $40 output per MTok); not available with the Batch API. https://platform.claude.com/docs/en/about-claude/pricing
49. Multiplier reminder for estimates, from Anthropic's own system (fact 12): agents about 4x and multi-agent about 15x the tokens of chat. These are one system's measurements and are an order-of-magnitude warning only. https://www.anthropic.com/engineering/multi-agent-research-system

### 1b-vi. Choosing the surface: Agent SDK, Client SDK, Managed Agents (cross-reference 6.7) (added 2026-11, deepening)

50. The overview page's own decision table. Agent SDK: "Embed Claude Code's agent in your own Python or TypeScript application, in a process you operate" (a library that runs the Claude Code binary, with built-in tools, permissions, sessions, hooks). Claude Code CLI: interactive development or one-off terminal tasks. Client SDK: "Call the Claude API directly from your own code"; "You write the tool loop yourself, or let the client SDK's beta tool runner drive it." Managed Agents: "Have Anthropic host the agent, configured through the Claude API". https://code.claude.com/docs/en/agent-sdk/overview
51. Managed Agents status: beta; every endpoint needs the `managed-agents-2026-04-01` beta header (the SDK sets it automatically); it is a "Pre-built, configurable agent harness that runs in managed infrastructure. Best for long-running tasks and asynchronous work." Four concepts: Agent, Environment, Session, Events. Not eligible for Zero Data Retention (except self-hosted) or HIPAA BAA coverage. Endpoints: `/v1/agents`, `/v1/sessions`, `/v1/environments`. https://platform.claude.com/docs/en/managed-agents/overview
52. Managed Agents is for workloads needing: long-running execution (minutes or hours), cloud sandboxes, self-hosted execution, minimal infrastructure ("No need to build your own agent loop, sandbox, or tool execution layer"), stateful sessions, scheduled execution. The page's comparison: Messages API "Best for: Custom agent loops and fine-grained control". https://platform.claude.com/docs/en/managed-agents/overview
53. Managed Agents is billed on two dimensions: tokens (at the model rates, caching multipliers apply, no Batch discount) and session runtime of "$0.08 USD per session-hour", metered only while status is `running` (idle time is not counted). Page worked example: 1-hour Opus 5.5 session with 50,000 input and 15,000 output tokens = $0.58. https://platform.claude.com/docs/en/about-claude/pricing
54. The surface is a separate decision from the pattern (fixed workflow / single agent / multi-agent): each pattern can be built on the Client SDK, the Agent SDK or (for agents) Managed Agents. This is my framing; the pages list the surfaces but do not state it. Topic 6.7 owns the Managed Agents lab. https://code.claude.com/docs/en/agent-sdk/overview

### 1b-vii. Decision-record formats: MADR and Y-statements (added 2026-11, deepening)

55. MADR 4.0.0 (released 2024-09-17 per the site news). Full template headings in order: `# {short title, representative of solved problem and found solution}`, `## Context and Problem Statement`, `## Decision Drivers`, `## Considered Options`, `## Decision Outcome`, `### Consequences`, `### Confirmation`, `## Pros and Cons of the Options`, `### {title of option 1}`, `## More Information`. Marked optional on the page: Decision Drivers, Consequences, Confirmation, More Information; optional front-matter fields: `status`, `date`, `decision-makers`, `consulted`, `informed`. The page shows the development-version template, which may differ slightly from the 4.0.0 release. The "bare" and "minimal" templates are linked at https://github.com/adr/madr/tree/4.0.0/template (not opened). https://adr.github.io/madr/
56. Y-statement: one sentence with six parts: "In the context of" (functional requirement or component), "facing" (non-functional requirement or desired quality), "we decided for" (decision), "and neglected" (alternatives not chosen), "to achieve" (benefits), "accepting that" (drawbacks and their impact). Worked example on the page: "In the context of the Web shop service, facing the need to keep user session data consistent and current across shop instances, we decided for the Database Session State Pattern and neglected Client Session State or Server Session State to achieve cloud elasticity, accepting that a session database needs to be designed, implemented, and replicated." https://ozimmer.ch/practices/2020/04/27/ArchitectureDecisionMaking.html
### 1b-viii. Enforcing a timeout around an async call (added 2026-11, deepening)

Researched 2026-12-01. The page was opened in this run.

57. `asyncio.wait_for(aw, timeout)`: "If a timeout occurs, it cancels _aw_ and raises `TimeoutError`." `timeout` can be `None` or a float or int number of seconds; with `None` it blocks until the future completes. "To prevent _aw_ from being cancelled, wrap it in `shield()`." "If the wait is cancelled, the future _aw_ is also cancelled." https://docs.python.org/3/library/asyncio-task.html#asyncio.wait_for
58. Same page, on total wait: "The function will wait until the future is actually cancelled, so the total wait time may exceed the _timeout_." (Changed in 3.7: it waits for _aw_ to be cancelled; previously it raised immediately.) https://docs.python.org/3/library/asyncio-task.html#asyncio.wait_for
59. Version note, same page: "Changed in version 3.11: Raises `TimeoutError` instead of `asyncio.TimeoutError`." The asyncio exceptions page says `asyncio.TimeoutError` is "A deprecated alias of `TimeoutError`" and "Changed in version 3.11: This class was made an alias of `TimeoutError`." So (my reading of those two notes) `except asyncio.TimeoutError` catches the timeout on every Python version the SDK supports (3.10+), and from 3.11 `except TimeoutError` does too. https://docs.python.org/3/library/asyncio-task.html#asyncio.wait_for and https://docs.python.org/3/library/asyncio-exceptions.html
60. The docs say nothing about whether cancelling the wrapped coroutine stops an in-flight model request or a running subagent started through `query()`. That is not stated on either Python page or on the subagents page (see section 8).

## 2. Setup facts

- No code is required to do the main exercise (a written decision record). Optional code route uses the Agent SDK from 6.1.
- Python package `claude-agent-sdk`, install `pip install claude-agent-sdk`, Python 3.10+. https://pypi.org/project/claude-agent-sdk/
- API key via environment variable `ANTHROPIC_API_KEY`; calls cost money billed to the key. Source: 6.1 brief, which cites https://code.claude.com/docs/en/agent-sdk/quickstart (not re-opened in this run).
- Subagent depth and concurrency limits are set through the `env` option of `ClaudeAgentOptions`; spend limit through `max_budget_usd`. https://code.claude.com/docs/en/agent-sdk/subagents
- `model` on a subagent accepts aliases such as 'fable', 'opus', 'sonnet', 'haiku', 'inherit' (list not complete) or a full ID. https://code.claude.com/docs/en/agent-sdk/subagents
- (Corrected 2026-11-27: the earlier line said no price or model ID was found. Prices are now in facts 43 to 48.) Model IDs seen on the Managed Agents page and the latency page: `claude-sonnet-5-5`, `claude-opus-5-5`, `claude-haiku-5-5`, `claude-haiku-4-5-20251001`. https://platform.claude.com/docs/en/managed-agents/overview and https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency

### Setup facts: deepening additions (added 2026-11, deepening)

- Managed Agents (only needed to compare surfaces, optional here): API key from the Claude Console; the `managed-agents-2026-04-01` beta header on all requests (the SDK sets it); enabled by default for all API accounts; billed tokens plus $0.08 per session-hour. https://platform.claude.com/docs/en/managed-agents/overview and https://platform.claude.com/docs/en/about-claude/pricing
- Token counting for cost estimates uses the token counting endpoint with the target model's ID; no extra setup beyond the API key. https://platform.claude.com/docs/en/about-claude/pricing
- The decision-record work needs no install: a markdown file. MADR templates are at https://github.com/adr/madr/tree/4.0.0/template (not opened).

## 3. Reference code

### A. Two subagents with different tool limits (Python), source https://code.claude.com/docs/en/agent-sdk/subagents
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition


async def main():
    async for message in query(
        prompt="Review the authentication module for security issues",
        options=ClaudeAgentOptions(
            # Auto-approve these tools
            allowed_tools=["Read", "Grep", "Glob", "Agent", "Bash(npm test *)"],
            agents={
                "code-reviewer": AgentDefinition(
                    # description tells Claude when to use this subagent
                    description="Expert code review specialist. Use for quality, security, and maintainability reviews.",
                    # prompt defines the subagent's behavior and expertise
                    prompt="""You are a code review specialist with expertise in security, performance, and best practices.

When reviewing code:
- Identify security vulnerabilities
- Check for performance issues
- Verify adherence to coding standards
- Suggest specific improvements

Be thorough but concise in your feedback.""",
                    # tools restricts what the subagent can do (read-only here)
                    tools=["Read", "Grep", "Glob"],
                    # model overrides the default model for this subagent
                    model="sonnet",
                ),
                "test-runner": AgentDefinition(
                    description="Runs and analyzes test suites. Use for test execution and coverage analysis.",
                    prompt="""You are a test execution specialist. Run tests and provide clear analysis of results.

Focus on:
- Running test commands
- Analyzing test output
- Identifying failing tests
- Suggesting fixes for failures""",
                    # Bash access lets this subagent run test commands
                    tools=["Bash", "Read", "Grep"],
                ),
            },
        ),
    ):
        if hasattr(message, "result"):
            print(message.result)


asyncio.run(main())
```
Changes: Unchanged.

### B. Cap depth, concurrency and spend (Python), source https://code.claude.com/docs/en/agent-sdk/subagents
```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage


async def main():
    try:
        async for message in query(
            prompt="Audit every service in this repo for unhandled promise rejections",
            options=ClaudeAgentOptions(
                allowed_tools=["Read", "Grep", "Glob", "Agent"],
                # env is merged on top of the inherited environment
                env={
                    "CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH": "1",
                    "CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS": "5",
                },
                max_budget_usd=5.0,
            ),
        ):
            if isinstance(message, ResultMessage):
                print(f"{message.subtype}: ${message.total_cost_usd}")
    except Exception as error:
        # A single-shot query() raises after yielding an error result,
        # so the budget-capped result has already been printed above.
        print(f"Session ended with an error: {error}")


asyncio.run(main())
```
Changes: Unchanged.

### C. Decision record skeleton (Nygard headings), source https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
The page describes the five sections but gives no copy-paste template in the text read. The skeleton below is built from those headings (my layout, not a verbatim sample):
```
# ADR N: <short noun phrase>
Status: proposed | accepted | deprecated | superseded
Context: <forces in play, value-neutral facts>
Decision: We will ...
Consequences: <positive, negative, neutral>
```
Changes: layout is mine; the headings and guidance come from the page.

### D. MADR skeleton and Y-statement (added 2026-11, deepening)

MADR headings, source https://adr.github.io/madr/ (headings copied from the page; body text under each heading is mine):
```
# {short title, representative of solved problem and found solution}

## Context and Problem Statement
## Decision Drivers
## Considered Options
## Decision Outcome
### Consequences
### Confirmation
## Pros and Cons of the Options
### {title of option 1}
### {title of other option}
## More Information
```
Changes: headings only; the page's placeholder prose and front matter omitted.

Y-statement, source https://ozimmer.ch/practices/2020/04/27/ArchitectureDecisionMaking.html:
```
In the context of the Web shop service,
facing the need to keep user session data consistent and current across shop instances,
we decided for the Database Session State Pattern
and neglected Client Session State or Server Session State
to achieve cloud elasticity,
accepting that a session database needs to be designed, implemented, and replicated.
```
Changes: Unchanged wording; line breaks added for reading.

## 4. Versions (checked 2026-11-25)

- Python `claude-agent-sdk` 0.2.189, released November 25, 2026, Python 3.10+. https://pypi.org/project/claude-agent-sdk/
- Subagent caps need Python SDK v0.2.127+ (TypeScript v0.3.219+). https://code.claude.com/docs/en/agent-sdk/subagents
- Anthropic's two articles are essays with no version numbers; "Building effective agents" and the multi-agent article carry dates not shown by the page text read.

### Versions: deepening additions (added 2026-11, deepening, checked 2026-11-27)

- Managed Agents beta header `managed-agents-2026-04-01` (beta). https://platform.claude.com/docs/en/managed-agents/overview
- MADR 4.0.0, released 2024-09-17. https://adr.github.io/madr/
- Pricing page figures are as shown on 2026-11-27: https://platform.claude.com/docs/en/about-claude/pricing. The Python `claude-agent-sdk` version was not re-checked on 2026-11-27; the 2026-11-25 figure above stands.
- The latency page's example request uses `anthropic-version: 2026-10-21`. https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency

## 5. Resources

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Building effective agents (Anthropic) | https://www.anthropic.com/engineering/building-effective-agents | Workflows vs agents, five patterns, when to use each, simplicity rule | 6.4 | 30 min | Essential |
| How we built our multi-agent research system (Anthropic) | https://www.anthropic.com/engineering/multi-agent-research-system | When multi-agent pays off, 15x token cost, failure modes, effort scaling | Building effective agents | 30 min | Essential |
| Subagents in the SDK | https://code.claude.com/docs/en/agent-sdk/subagents | `AgentDefinition`, context isolation, what subagents inherit, depth/concurrency/spend caps | 6.1 | 30 min | Essential |
| Documenting Architecture Decisions (Nygard) | https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions | The five-section decision record, length | none | 10 min | Essential |
| ADR overview (adr.github.io) | https://adr.github.io/ | ADR, AD and decision-log definitions; credits Nygard's 2011 post; links to further ADR material | none | 10 min | Optional |
| Architecture decision record repository | https://github.com/joelparkerhenderson/architecture-decision-record | Definition of a decision record, links to many templates | none | 15 min | Optional |

### Resources: deepening additions (added 2026-11, deepening)

| Title | URL | Covers | Prerequisites | Time | Level |
|---|---|---|---|---|---|
| Don't Build Multi-Agents (Cognition, June 12, 2025) | https://cognition.com/blog/dont-build-multi-agents | The counterpoint: two context principles, Flappy Bird failure, single-threaded linear agent | Building effective agents | 15 min | Essential |
| Effective context engineering for AI agents (Anthropic) | https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents | Context rot, compaction, just-in-time retrieval, sub-agents as isolation | 8.1 helps | 20 min | Essential |
| Our framework for developing safe and trustworthy agents (Anthropic, Aug 4, 2025) | https://www.anthropic.com/research/our-framework-for-developing-safe-and-trustworthy-agents | Autonomy vs oversight, approval before high-stakes steps | none | 15 min | Optional |
| Pricing (Claude Platform docs) | https://platform.claude.com/docs/en/about-claude/pricing | Per-model prices, caching and batch multipliers, tool token overhead, Managed Agents billing | none | 15 min | Essential |
| Reducing latency (Claude Platform docs) | https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency | TTFT, model choice, effort, shorter output, streaming | none | 10 min | Optional |
| Agent SDK overview | https://code.claude.com/docs/en/agent-sdk/overview | Table comparing Agent SDK, CLI, Client SDK, Managed Agents | 6.1 | 10 min | Essential |
| MADR and Y-statement pages | https://adr.github.io/madr/ and https://ozimmer.ch/practices/2020/04/27/ArchitectureDecisionMaking.html | Two further decision-record formats | none | 15 min | Optional |
| Python docs: `asyncio.wait_for` (Coroutines and Tasks) | https://docs.python.org/3/library/asyncio-task.html#asyncio.wait_for | Timeout cancels the awaited task and raises `TimeoutError`; wait for cancellation can exceed the timeout; 3.11 exception change | basic async Python (1.4) | 10 min | Optional |

## 6. Maturity

Mixed. Choosing the simplest design and writing decision records is Established (ADRs date to 2011; the simplicity rule is stated by Anthropic). Multi-agent orchestration is Emerging: Anthropic describes coordination as a current weakness and the SDK is 0.x. Subagent depth and concurrency caps are recent and version-gated.

### Maturity: deepening additions (added 2026-11, deepening)

Managed Agents is beta (Emerging; see fact 51). The multi-agent versus single-agent debate is unsettled: Anthropic and Cognition reach different headline advice from different task types (facts 13, 14, 35 to 37), so treat the choice as Emerging. MADR 4.0.0 and Y-statements are Established documentation formats (MADR has a tagged release; Y-statement is a published template).

## 7. Team advice, not from the docs

- Suggested ladder for the lesson: single LLM call, fixed workflow, single agent, multi-agent. Move up only when a measured failure of the lower rung is named in the record.
- Three practice problems should land on different rungs, for example: a known-steps extraction (workflow), an open-ended bug fix (single agent), a wide independent research task (multi-agent). Include one tempting-but-wrong case where the fancy option loses.
- Each decision record should state the rejected alternatives, the cost estimate relative to the simpler option (use fact 12 as an order-of-magnitude warning, not a prediction), and a trigger that would reopen the decision.
- Make learners write the "Consequences" section with negatives, and mark Status "proposed" until a measured comparison (as in 6.4) is done.
- Mention that a record is judged by its Context section: if forces are not stated, the decision cannot be checked.
- Inference, not documented on the subagents page: leaving `"Agent"` out of `allowed_tools` probably means delegation is not auto-approved, so it may be denied or prompt. The page also describes a built-in `general-purpose` subagent. Tell learners to confirm by inspecting `tool_use` and `tool_result` blocks in the message stream, not to assume a result such as zero delegations. The permissions page was not opened in this run.
- Do not claim "multi-agent is better because it is parallel": parallel only helps if the subtasks are independent (fact 14).

### Team advice: deepening additions (added 2026-11, deepening). All of this is my own reasoning, not from a page.

- Compounding error arithmetic (illustration, not a measurement): if each step succeeds with probability p and steps are independent, a chain of n steps succeeds with p^n. Example: p = 0.95 and n = 10 gives 0.95^10, about 0.60. Fixed workflows have a known n and can test each step; free agents have an unknown n. Independence is rarely true, so use it as a warning, then measure with 9.1-style repeated runs.
- Blast radius and reversibility: ask "what is the worst thing this design can do with its tools, and can it be undone?" Put read-only steps in the autonomous part and writes, sends and deletes behind an approval or a fixed code step. A simple three-level scale for the lesson (my own, not a standard): suggest-only, act-with-approval, act-then-report. The Anthropic framework page (fact 33) supports the idea of approval before high-stakes steps, but does not define levels.
- Human-in-the-loop placement: place approvals before irreversible actions, not after every step (Anthropic's own caveat, from a search summary and not confirmed on the page text read: an agent that stops at every question loses much of its usefulness). Link to 10.6.
- Hybrid designs worth teaching: fixed workflow outside, agent inside one step (for example route with code, then run a bounded agent only for the open-ended branch); or agent outside, deterministic code as the tools. State which step is agentic and why in the record.
- Worked estimate template (my arithmetic on prices in fact 43): an agent loop of 10 turns on Claude Sonnet 5.5, average 20,000 input tokens and 500 output tokens per turn, no caching: input 10 x 20,000 = 200,000 tokens x $2/MTok = $0.40; output 10 x 500 = 5,000 x $10/MTok = $0.05; about $0.45 per task. Fixed three-step workflow with 3,000 input and 400 output tokens per step on the same model: 9,000 x $2/MTok = $0.018 plus 1,200 x $10/MTok = $0.012, about $0.03. The ratio (about 15x) comes from my invented numbers, not from Anthropic. Teach the method: tokens per call x calls x price, then multiply by tasks per month, then compare with the value of one task. Add tool-definition overhead (fact 45) and re-measure with real usage data.
- Latency estimate method: calls in sequence x (time to first token plus output tokens divided by output speed); parallel branches take the slowest branch. Measure rather than trust any figure; the pages opened give no output-speed numbers.
- Suggested decision criteria table for the record (rows are criteria, columns are the three designs): task steps known in advance, need for shared context, cost ceiling, latency ceiling, testability, blast radius, human checkpoint, observability need. Choose the simplest column that satisfies every row.
- Context-engineering ladder before splitting into agents: trim tool results, compaction, just-in-time retrieval, then a subagent for an isolated read-heavy subtask, then a peer multi-agent system. Tie the split to a measured context failure.
- Surface choice is its own short record: Client SDK (you own the loop), Agent SDK (Claude Code's loop in your process), Managed Agents (hosted, beta, not ZDR-eligible). Revisit in 6.7.
- Decision-record format choice: Nygard (fact 24) for a one-page start, Y-statement for a one-line summary at the top of each record, MADR when options need a pros-and-cons table. Require rejected alternatives in every format.
- Production concerns to add to the record (replacing a thin three-bullet list): iteration cap and spend cap set in code (fact 21), per-step timeouts, full trace per run (fact 17), a named owner for the prompt and tool descriptions, an evaluation set run before and after any architecture change, and a rollback path (6.7 and module 13).

## 8. Could not verify

- Nygard's original template text on GitHub (joelparkerhenderson template page returned HTTP 503); the five sections come from the Cognitect article instead.
- The Agent SDK quickstart was not re-opened in this run; `ANTHROPIC_API_KEY` is taken from the 6.1 brief.
- Publication dates of the two Anthropic articles; not shown in the extracted text.
- Any benchmark of fixed workflow vs single agent vs multi-agent cost beyond the 4x and 15x figures from Anthropic's article (those figures are from one research system and may not transfer).
- npm/TypeScript package version (not checked; Python is the course language).

### Could not verify: deepening additions (added 2026-11, deepening)

- Autonomy levels and reversibility as a framework: no opened source defines levels or addresses irreversible actions (fact 34). Only the approval-before-high-stakes idea is sourced.
- A published formula or study of compounding error rates for agents: none opened; only Anthropic's one-sentence warning (fact 27). The p^n example is my arithmetic.
- The claude.com blog "A harness for every task: dynamic workflows in Claude Code" (a hybrid-design source linked from the Agent SDK overview): its URL redirected to a different domain (claude.dev) that I did not follow, so it was not opened.
- MADR minimal and bare templates (GitHub 4.0.0/template folder): linked, not opened.
- Y-statement origin details (SATURN 2012 and academic papers): only the template wording was read from a page.
- Any output tokens-per-second or TTFT figures per model: none on the pages opened.
- The Agent SDK quickstart and the Managed Agents quickstart: not opened.
- Whether cancelling a `query()` loop through `asyncio.wait_for` stops an in-flight request or a running subagent: not documented on any page opened (fact 60).
- What the `'fable'` model alias means: the subagents page lists it but does not explain it.
- Whether leaving `"Agent"` out of `allowed_tools` blocks delegation: the subagents page does not say (see section 7). The 6.5 debug task no longer depends on this.
