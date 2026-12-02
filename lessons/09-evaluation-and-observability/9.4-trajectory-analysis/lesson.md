# 9.4 Trajectory analysis

**Outcome:** you can record trajectories from Project 1, find a wasteful or wrong path, fix it and show the measured change.

**Maturity:** **Emerging.** Reading transcripts and counting failure categories is widely recommended, by Anthropic and by community sources. But there is no standard format and no standard tooling. The Agent SDK message classes live in a 0.x package (version 0.2.189 on 2026-11-25). OpenTelemetry agent traces are labelled beta, and their span names may change between releases. Rules that judge the path an agent took are debated. So pin your SDK version and keep your own recorder format simple. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), [PyPI](https://pypi.org/project/claude-agent-sdk/), [observability](https://code.claude.com/docs/en/agent-sdk/observability))

**Maturity of the tool-call, router and multi-turn material (added 2026-11):** **Emerging.** The ideas (check the tool calls, separate wrong-tool errors from wrong-argument errors, score a whole conversation) agree across Anthropic, Langfuse and Arize. But every library API for them is vendor-specific and changes fast, and Anthropic itself warns against rigid path checks. So this lesson does the work with plain Python over your own recorded file (a `.jsonl` file: one JSON object per line). The libraries are optional. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents), [Langfuse](https://langfuse.com/resources/engineering/ai-agent-evaluation), [Phoenix cookbook](https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md))

**Maturity of the depth material (added 2026-11, deepening):** **Emerging** for subagent attribution, simulated users, trajectory judges and step attribution. **Established** for open and axial coding and for error bars (standard statistics). Where a point could not be verified from an official or maintainer page, the lesson says so in plain words. The list is in section 10, "Check in the lab".

**Cost note:** this topic calls a model. Every recorded run of your Project 1 agents costs API tokens, and a before-and-after comparison needs many runs. Set a turn limit and a budget limit on every run. Both default to no limit. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) The budget limit is not a hard cap. It stops the run once the client-side cost estimate reaches the value, and the estimate can pass it, so leave headroom. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**Fallback:** this topic reuses Project 1 (7.2). If your Project 1 is not in a usable state, the lab has a fallback starter (lab Step 25): a small Agent SDK agent with an in-process search tool that returns 40 lines (planted waste), a lookup tool, three tasks with pass checks and a runner with a total-spend stop. Exercise Part 3 points to it. (Content team's plan, not from the docs.)

---

## 1. Why this matters

**In the job description**

- **R6** — "Build evaluation harnesses to measure agent accuracy, reliability, latency, and cost; iterate based on results." Your 9.3 harness produces the numbers. This lesson is the "iterate" half: it tells you *why* a number is bad and what to change.
- **R8** — "Monitor agents in production, debug failures, and drive continuous improvement." Debugging an agent means reading what it did, step by step. That record is the trajectory.
- **P2** — "Experience with evaluation frameworks, LLM observability, and tracing tools." A trajectory is the raw material that tracing tools display.

**In real systems**

A harness gives you a score, such as "passes 7 of 10 trials, costs 40 cents a run". A score cannot tell you why. Two runs can both pass while one takes 4 steps and the other takes 19. A run can fail at the last step because of a mistake at the second.

Anthropic's advice is direct: "You won't know if your graders are working well unless you read the transcripts and grades from many trials." The article closes with "Read the transcripts!" ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

A community case study shows the payoff. A team read real conversation logs, labelled the failures and counted them. They found that "just three issues accounted for over 60% of all problems". After fixes, success on date handling "improved from 33% to 95%". ([field guide](https://hamel.dev/blog/posts/field-guide/))

Topic 11.4 (improving accuracy and reliability) and topic 13.9 (debugging production failures) both build on this lesson.

### Why tool-call, router and multi-turn evals matter (added 2026-11)

Reading a trajectory by hand does not scale. Once you know what you are looking for, you turn it into a check that code can run on every trial. Three kinds of check cover most of what goes wrong:

- **Tool-call evals** ask: did the agent call the right tools, with valid arguments? Langfuse splits this into correct tool, argument validity, tool error rate and recovery. ([Langfuse](https://langfuse.com/resources/engineering/ai-agent-evaluation))
- **Router evals** ask: when the agent had to choose a tool, did it choose the right one? Anthropic built evals "to check that the agent was selecting the right tool for each context". ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Multi-turn evals** ask: does quality hold across a whole conversation? Langfuse says "the session, not the trace, is the unit users experience". ([Langfuse](https://langfuse.com/resources/engineering/ai-agent-evaluation))

These map to R6 (evaluation harnesses that measure accuracy and reliability) and R8 (debugging failures in production). A retry can also hide cost: "the agent recovers, but the retry burned tokens and time you are paying for." A check on the trajectory catches that, and an outcome check does not. ([Langfuse](https://langfuse.com/resources/engineering/ai-agent-evaluation))

### Why the depth material matters (added 2026-11, deepening)

Project 1 is a multi-agent system. That raises five problems that the basic recorder does not solve.

- **Hidden waste.** A subagent's tool calls stay inside the subagent. If you record only the parent, you miss them (section 3.13).
- **Conversations.** Users talk to agents over several turns. You need a way to run such a conversation the same way every time (sections 3.14 and 3.15).
- **Trust in automated judges.** A judge that reads a trajectory can be wrong. You must measure how wrong (section 3.16).
- **Scale.** You can read 30 runs, not 3,000. Section 3.18 shows how to scale the reading.
- **Proof.** "It looks better" is not a result. Section 3.19 shows how to put an error bar on a before and after claim.

These map to R6 (harness that measures and iterates), R8 (debug failures) and P2 (observability and evaluation tooling).

---

## 2. Prerequisites

You need two earlier items.

- **9.3 The agent evaluation harness.** You must have a harness that runs an agent many times over a task set and reports accuracy, reliability, latency and cost. You will use it to measure your fix. You must also know the words *task* (one test with inputs and pass criteria), *trial* (one attempt at a task) and *grader* (code that scores a trial).
- **7.2 Project 1 — Build.** You need a working agent system to record. This lesson assumes its agents run on the Agent SDK (module 6), so you already know `query()`, tools and hooks. Check whether your Project 1 uses the Agent SDK. If not, log the same fields by hand (see the lab fallback).

Nothing else is assumed.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a trajectory is

A **trajectory** is the complete record of one trial. Anthropic uses three words for the same thing: **transcript**, **trace** and **trajectory**. Its definition is "the complete record of a trial, including outputs, tool calls, reasoning, intermediate results, and any other interactions." ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Think of it as the agent's flight recorder. It holds every tool the agent called, with what input, what came back, and in what order.

### 3.2 Trajectory versus outcome

The **outcome** is the final state of the environment at the end of the trial. It is not what the agent says it did. Anthropic's example: the outcome is whether the reservation exists in the SQL database, not whether the agent wrote "I booked it". ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

So there are two different questions.

| Question | What you look at |
|---|---|
| Did the agent get the right result? | The outcome |
| How did it get there? | The trajectory |

Your 9.3 graders mostly answer the first question. This lesson answers the second.

### 3.3 Turns and steps

A **turn** is one pass through the agent loop. You count one turn for each pass that has tool calls, plus one for the final text-only response. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

In this lesson a **step** means one tool call. One turn can hold several steps, because the agent can ask for several tools at once. ("Step" is our word for this lesson, not an SDK term.)

### 3.4 Trajectory metrics

A **trajectory metric** is a number you compute from the trajectory. Anthropic's article uses these example keys: `n_turns` (turns taken), `n_toolcalls` (tool calls made) and `n_total_tokens` (tokens used). It also names latency keys: `time_to_first_token`, `output_tokens_per_sec` and `time_to_last_token`. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Anthropic says "it's often useful to also grade the transcript" after the outcome checks. Checking which tools were used, and with which parameters, is a job for a code grader. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

### 3.5 Wasteful paths and wrong paths

These two definitions are the content team's advice. No official Anthropic page defines them.

A **wasteful path** reaches an acceptable result but spends more steps, tokens or time than it needed. Decide what "wasteful" means *before* you look, with rules that code can check:

- The same tool is called with the same input twice in a row.
- A call returns a result that the agent never uses.
- The run uses more steps than a budget you set. One example budget is twice the median of your successful runs. The **median** is the middle value when you sort the runs by step count.
- A call fails, and the agent retries it with the identical input.

**Do not count `ToolSearch` as waste (added 2026-12, deepening).** A `ToolSearch` call can appear when SDK MCP tools are deferred. It is not waste in the sense above. Section 3.6 explains it. Count those rows separately or leave them out of the step budget, the same way before and after a fix. The Part 2 analyser leaves them out of its call count. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

A **wrong path** is one that fails the pass criteria you wrote in 9.1. For a wrong path, find the *earliest* step where the run went off course. Do not look only at the last step.

### 3.6 Why long paths cost more than you expect

Context accumulates across turns. The system prompt, the tool definitions, the history, and every tool input and output stay in the context. The docs warn: "Large tool outputs consume significant context." So every extra step makes each *later* turn more expensive too. Content that does not change across turns is prompt cached automatically, which reduces the cost but does not remove it. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

This is why one tool that returns a huge result can damage a whole run.

**A step you did not write: `ToolSearch` (added 2026-12-01).** If your agent uses SDK MCP tools (in-process tools made with `create_sdk_mcp_server`, as Project 1 may and as the lab's fallback agent does), tool search is on by default and defers them: "Claude sees each tool's name in a compact list and loads its full schema on demand." The page adds that "the output may also include a `ToolSearch` call as Claude loads the deferred tool schema." So a recorded run can contain `ToolSearch` rows that are not part of your agent's own logic. The page does not say whether they appear on every run. Pick one rule and apply it to both the before and after runs: tag rows where `tool == "ToolSearch"` and either count them separately or exclude them from the step budget and from steps per run. If they appear in one arm only and you count them, steps per run changes for a reason unrelated to your fix. ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

### 3.7 Error analysis: read, label, count

**Error analysis** is the method for turning a pile of trajectories into one decision. The community field guide describes it like this: look at real logs, write open-ended notes about the undesired behaviour next to each one, build a list of failure types, then map each row to a failure label and count how often each label appears. ([field guide](https://hamel.dev/blog/posts/field-guide/))

A **failure category** is one label in that list, such as "re-reads the same file" or "picks the wrong search tool". The full list of categories is called a **taxonomy**.

Counting matters because it tells you where to spend your time. You fix the biggest category first.

### 3.8 A warning about judging the path

The same Anthropic article gives a counter-warning: "it's often better to grade what the agent produced, not the path it took." ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

An agent may find a valid route you did not think of. If your grader demands one exact sequence of tools, it will fail good runs. So use path rules to *find things to investigate*, and use them sparingly as pass or fail checks.

### 3.9 One run proves little

Model output varies between runs. So you compare many trials before and after a fix, never one against one. Two measures from 9.3 apply here. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

- **pass@k** is the likelihood of at least one correct solution in k trials. It rises as k rises.
- **pass^k** is the probability that all k trials succeed. It falls as k rises. It matters for agents where users expect reliable behaviour every time.

### 3.10 Tool-call evals (added 2026-11)

A **tool-call eval** is a check on which tools a trial called and with what arguments. Anthropic lists "tool calls verification (tools used, parameters)" as a **code-based grader** method. That means plain code decides pass or fail, with no LLM. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Anthropic's conversational-agent example combines several graders: an LLM rubric, state checks, tool-call requirements (for example a refund tool with an amount limit) and a `max_turns: 10` limit. It also tracks turns, tool calls, tokens and latency. (This is from a summary of the page. Read the example on the page before relying on its exact shape.) ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Keep these checks **narrow**. Anthropic warns against checking "that agents followed very specific steps like a sequence of tool calls in the right order". Three narrow kinds are safe to start with. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

- A **required call**: this tool must appear.
- A **forbidden call**: this tool must not appear, or must not appear twice. Langfuse's example is "must not call the payment tool twice". ([Langfuse](https://langfuse.com/resources/engineering/ai-agent-evaluation))
- An **argument limit**: a parameter must stay within a bound.

Langfuse says "Step counts, loop detection, required-step presence, and budget checks are all decidable" in code. A bad run can become a dataset item, with the property it broke written as a code check. That is how one failure you read by hand becomes a test that runs forever. ([Langfuse](https://langfuse.com/resources/engineering/ai-agent-evaluation))

### 3.11 Router evals (added 2026-11)

A **router** is the part of the agent that decides which tool to call next. In an Agent SDK agent this is the model's choice among the tools you gave it. (This use of "router" is a plain reading of the sources, which describe tool selection.)

A **router eval** scores that choice. Two things can go wrong, and you should score them apart:

- **Selection error**: the agent picked the wrong tool.
- **Invocation error**: the agent picked the right tool but gave it wrong arguments.

Phoenix names these two parts `ToolSelectionEvaluator` ("was the right tool chosen") and `ToolInvocationEvaluator` ("were the arguments right"). Using both separates routing errors from argument errors. ([Phoenix cookbook](https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md))

Anthropic's advice on test design: "Test both the cases where a behavior should occur and where it shouldn't". Its example is a search tool that fires too rarely (undertriggering) or too often (overtriggering). So a router test set needs **negative cases**, where no tool, or a different tool, is the right answer. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

There are two ways to score selection:

- **Ground-truth check.** You know the expected tool name for each request. The Phoenix cookbook runs only the router call and compares the returned tool names to the expected names with a plain code check. The cookbook says labelled data gives "an even more accurate measure of your router's performance". Because it is plain code it makes no model call (content team's note). ([Phoenix cookbook](https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md))
- **LLM judge.** `ToolSelectionEvaluator` takes `input`, `available_tools` (tools and descriptions) and `tool_selection`. It returns the label `"correct"` (score 1.0) or `"incorrect"` (0.0). It is an LLM judge, so it costs judge tokens. ([Phoenix tool-calling eval](https://arize.com/docs/phoenix/evaluation/pre-built-metrics/tool-calling-eval.md))

Start with the ground-truth check. Use a judge only when you have no expected answer. (Content team's advice.)

A related **path metric** from Phoenix: write several phrasings of one question, run the agent on each and count steps. Take the minimum path length. Score each run as `optimal_path_length / path_length`. It asks "Does it need to call the same tool multiple times?" and "Does it skip steps it shouldn't, and have to backtrack later?" ([Phoenix cookbook](https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md))

### 3.12 Multi-turn evals (added 2026-11)

A **multi-turn eval** scores a conversation, where a user and the agent take several turns. A **session** is one whole conversation. Langfuse says to score per-turn quality with observation-level evaluators, and conversation outcomes with session scores. Its multi-turn questions are: context retention, goal drift, turns-to-resolution and per-session outcome. ([Langfuse](https://langfuse.com/resources/engineering/ai-agent-evaluation))

Anthropic gives these points about multi-turn evals. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

- They "often require a second LLM to simulate the user". That second model is a **simulated user**.
- Success can be "multidimensional". For example, "ticket resolved" is a state check, and "tone" is an LLM rubric.
- Build in partial credit.
- Calibrate LLM judges against human experts, and give the judge a way out, such as an "Unknown" answer.
- Benchmarks named: tau-Bench and tau2-Bench (retail support, airline booking). Section 3.20 explains how tau-bench builds its simulated user. You do not need to run it.

Content team's advice: **script** the user turns first, as a fixed list. Then runs are comparable. Add a simulated user only after the scripted version works, and fix its persona text. Score per session. Keep `max_turns`. Report pass^k from 3.9, because conversations vary between runs.

A multi-turn judge is also available in DeepEval. `ConversationCompletenessMetric` takes a `ConversationalTestCase` made of `Turn` objects. It extracts the user's intentions from the user turns and checks whether the assistant turns satisfied them. The default `threshold` is 0.5. ([DeepEval](https://deepeval.com/docs/metrics-conversation-completeness))

### 3.13 Multi-agent attribution with `parent_tool_use_id` (added 2026-11, deepening)

**The problem.** In a multi-agent system the lead agent hands work to a **subagent**: a second agent with its own context. Context is isolated: "intermediate tool calls and results stay inside the subagent; only its final message returns to the parent." So a trajectory made only from the parent's view hides every step the subagent took. A subagent can burn 30 steps and the parent sees one tool result. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**How a subagent is started.** Claude starts a subagent through the `Agent` tool. To detect it, look for `tool_use` blocks whose `name` is `"Agent"`. One trap: the tool is called `"Agent"` in `tool_use` blocks but `"Task"` in the `system:init` tools list. Before Claude Code v2.1.63 the `tool_use` blocks also said `"Task"`. So match both names. The `input` of that block carries `subagent_type`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**How to tell whose step it is.** "Messages from within a subagent's context include a `parent_tool_use_id` field." In Python, `AssistantMessage` and `UserMessage` both have this field. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

The attribution rule for your recorder: a message with `parent_tool_use_id` set belongs to the subagent started by the `Agent` call whose `id` equals that value. `None` means the main agent. **Caution:** this exact match of `id` to `parent_tool_use_id` is the content team's reading. The docs page says only that the field is present on messages inside a subagent. So check it on one real run before you rely on it. Your recorder should fall back to a label like `"unknown"` when no match is found. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

Three more facts that affect what you record:

- **Stream events are main-session only.** `StreamEvent` messages do not carry subagent tokens: "token-level deltas from subagents aren't forwarded", and their `parent_tool_use_id` is always `None` in Python. "To attribute output to a subagent, use complete messages, which carry `parent_tool_use_id`." ([streaming-output](https://code.claude.com/docs/en/agent-sdk/streaming-output))
- **Cost is split across two places.** `ResultMessage.usage` covers the top-level loop only. `total_cost_usd` includes subagents. `model_usage` also counts subagent requests, but the page describes it as "a map of model name to per-model token counts and cost". So it gives whole-tree totals **per model**, not per agent. It separates agents only when each subagent runs on a different model (`AgentDefinition.model`). Two subagents on one model, or a subagent on the parent's model, cannot be told apart with it. The page documents no per-agent token or cost split. So count steps per owner from `parent_tool_use_id`, and report tokens only as parent-only (`usage`) against whole tree (`model_usage` or `total_cost_usd`). (The last sentence is the content team's conclusion.) ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- **A single-shot `query()` waits for background subagents.** In single message input mode, "Claude Code waits for background subagents still running at the end of the final turn before emitting the result", up to a cap. The result's `total_cost_usd`, `duration_api_ms` and `model_usage` include that work. The cap value is on a linked page that was not opened, so it is not stated here. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- **TypeScript only:** messages from a subagent also carry `agent_id` (needs TypeScript Agent SDK v0.3.292 or later). The Python page does not mention it. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**Caps that bound a subagent tree.** A subagent can start its own subagents, so one prompt can grow into a tree. The documented limits (described for Python SDK v0.2.127 and later) are: `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` (default 3 layers); `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` (default 20; at the limit the Agent tool result is `Concurrent subagent limit reached`); and `max_budget_usd`, which the page says "Enforces the cap in three ways": it refuses to spawn more subagents, returning `Budget limit reached`; it "stops background subagents that are still running"; and it ends the query with the `error_max_budget_usd` result subtype. The middle effect matters for a recorder, because subagents run in the background by default (see "Background by default" below). Subagent requests count toward `total_cost_usd`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**Partial results are a signal.** When a subagent hits `AgentDefinition.maxTurns`, "Claude Code returns its output marked as partial" (needs Claude Code v2.1.246 or later). That mark shows up in the parent's tool result. A rate-limit error that ends a subagent early "is never delivered as its result". ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**Background by default.** Under "Choose whether Claude waits for subagents", the page says: "By default, a subagent your main agent spawns runs in the background. The Agent tool result has `status: "async_launched"`, and the report arrives in a later turn." When Claude's next action needs the report, "the call blocks and returns `status: "completed"`." You have two separate levers, and they point in opposite directions. To get the result in the same turn, ask Claude to wait in the prompt ("run the test-runner agent and wait for it"). To force an agent to always run in the background, set `background=True` in its `AgentDefinition` (the page: "to keep that agent in the background"; field table: `background`, boolean, not required, "Run this agent as a non-blocking background task when invoked"). Setting `background` does not make Claude wait. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

What this does to a recorded tree (content team's reading):

- An `async_launched` tool result is a **launch receipt**. It is not the subagent's output. Read the report in a later turn.
- The subagent's messages can arrive mixed in with later parent turns. Do not assume they sit in one block right after the spawn. Group by `parent_tool_use_id`, not by position in the file.
- Per-agent timing is skewed if you time from the spawn result. The spawn returns at once, and the work happens afterwards.
- A parent-only trajectory looks even cheaper, because the parent moved on while the work ran elsewhere.
- A run that ended on `error_max_budget_usd` can contain `async_launched` receipts with no later report, because the cap stopped those background subagents. The page does not say what the recorder sees for a stopped subagent, so this is the content team's reading. Treat such a run as incomplete, not as a subagent that returned nothing.
- For a single-shot `query()`, the result waits for background subagents that are still running at the end of the final turn, up to a cap. The page says the result's `total_cost_usd`, `duration_api_ms` and `model_usage` include that work. So in a single-shot run, a tree with `async_launched` receipts and few later reports points more to that cap, a budget stop or a crash than to the parent not waiting. (That reading is the content team's. The cap value was not opened.) ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- So the recorder should log the `status` of every Agent tool result (Part 5 does this). In a multi-turn session, a tree full of `async_launched` and few later reports can mean the parent never waited. The single-shot wait above is documented only for single message input mode.

**Failure modes to look for** (the later ones are the content team's view): a parent-only trajectory that looks cheap while the tree is expensive; a vague delegation prompt in the `Agent` call's `input`; and reading an `async_launched` result as if it were the subagent's answer. So record the `subagent_type`, the prompt and the result `status` as well as the steps.

### 3.14 Driving a multi-turn session with the SDK (added 2026-11, deepening)

Until now `query()` ran one exchange. Per the docs, `query()` "Creates a new session by default". `ClaudeSDKClient` "Reuses same session" and supports several exchanges in one context. Only `ClaudeSDKClient` supports interrupts. To continue a conversation with `query()`, use `continue_conversation` or `resume`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

The `ClaudeSDKClient` methods you need:

| Method | What it does |
|---|---|
| `connect(prompt=None)` | Opens the session. |
| `query(prompt, session_id="default")` | Sends a request. |
| `receive_messages()` | Yields all messages. |
| `receive_response()` | Yields messages "until and including a `ResultMessage`". |
| `interrupt()` | Interrupts the run. |
| `disconnect()` | Closes the session. |

You can write `async with ClaudeSDKClient() as client`. The constructor is `__init__(self, options: ClaudeAgentOptions | None = None, transport: Transport | None = None)`, and the docs' own examples pass limits and settings as `async with ClaudeSDKClient(options=options) as client:`. So the limits from Part 1 go in `ClaudeAgentOptions(max_turns=..., max_budget_usd=...)` and are passed as `options=`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) The docs warn: "When iterating over messages, avoid using `break` to exit early as this can cause asyncio cleanup issues." ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**The driver loop** (docs example, three questions in a row): call `await client.query(user_turn)`, drain `client.receive_response()` until the `ResultMessage`, then send the next user turn. Record one `ResultMessage` per turn and read `num_turns`, `total_cost_usd` and `usage` from each. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**What the cost-tracking page says about several turns.** Under "Track costs in streaming input mode", one `query()` call carries several user turns and "each turn emits its own result message". `usage` "covers only that turn, and within it only the main agent loop, not any subagents it ran". `total_cost_usd` and `model_usage` "carry the running total for the whole call so far". Where your app never sends `/clear`, `/reset` or `/new`, "read the latest result for call totals rather than summing across results". The running totals start over at each of those three commands. `max_budget_usd` "counts only the call's own spend", and a `/clear` starts the budget over. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

So the rule is: `total_cost_usd` and `model_usage` are running totals, so take the last value. `usage` is per turn and main loop only, so a session total from `usage` needs a sum, and it still misses subagents.

**Not verified:** (1) whether a `ClaudeSDKClient` session is the "streaming input mode" that the page describes. The page links to a streaming-versus-single-mode page that was not opened. (2) `num_turns`: the page does not mention it. (3) Whether `max_turns` counts per user turn or across the session. In the lab, run two turns and confirm the documented behaviour (lab Step 22 Part B), and compare `num_turns` between the two results.

### 3.15 Building a simulated user, and partial credit (added 2026-11, deepening)

A **simulated user** is a language model that plays the human. In the tau-bench paper the user's state "consists of an initial system prompt with the task instruction ... along with the entire conversation history between the user and the agent so far." So a simulated user is: an LLM, a fixed scenario prompt, and the running transcript. ([tau-bench paper](https://arxiv.org/html/2406.12045))

Content team advice for building one (not from the docs):

- **Fixed scenario.** Give it a goal, the facts it knows, and when to stop.
- **Low randomness.** Set temperature as low as the API allows for your model, so runs are comparable.
- **Hard cap.** Set a maximum number of user turns, and a stop token such as `###DONE###`.
- **Log it.** Write the simulator's messages into the same `.jsonl`, flagged `role: simulated_user`. Then you can tell a simulator mistake from an agent mistake.
- **Scripted first.** Get a fixed list of user turns working before you add the simulator (section 3.12).

An alternative from Hamel Husain is **N-1 testing**: replay real conversation prefixes, then let the agent answer the last turn. He says "The N-1 approach often works better since it uses actual conversation prefixes." For test-case generation his multi-turn answer says: "First, simulate users with another LLM to create realistic multi-turn conversations." ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/))

**Partial credit.** Anthropic says to build in partial credit, and notes that success can be "multidimensional" (ticket resolved is a state check, tone is an LLM rubric). A simple way (content team's design): score each dimension as pass or fail, then report the fraction that passed next to the all-or-nothing result. Part 4b below has a short function and a worked output. The fraction shows how close a session came. The all-or-nothing flag is still the one to gate on. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**Failure modes of a simulated user** (content team's view): it gives away the answer too early, it drifts from the scenario, or it ends the chat before the goal is reached. Each one makes the agent look better or worse than it is.

### 3.16 A trajectory-level LLM judge, with calibration (added 2026-11, deepening)

Some properties code cannot decide, such as "did the agent stay on the user's goal?". For those you can ask an LLM to read the trajectory. No official Anthropic or SDK page describes a trajectory judge specifically. The rules below come from general LLM-judge guidance. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Anthropic's guidance:

- "Grade each dimension with an isolated LLM-as-judge rather than using one to grade all dimensions."
- "Give the LLM a way out, like providing an instruction to return 'Unknown'."
- "LLM-as-judge graders should be closely calibrated with human experts."
- "You won't know if your graders are working well unless you read the transcripts and grades from many trials."

**Calibration** means comparing the judge with human labels. Hamel Husain gives two numbers. **TPR** (true positive rate, also called recall) is "how many actual failures the evaluator catches". **TNR** (true negative rate) is "how many good outputs the evaluator correctly passes". Example: people find 10 failures, the judge catches 8, so TPR is 80%. ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/))

His advice on data (paraphrased, not a quote): keep a held-out test set that you do not tune the judge on. Use "at least 50 passing and 50 failing examples" when debugging a judge that disagrees with humans. Label "100 to 200 examples for each failure mode". A split of 10 to 20% train, 40 to 45% dev and 40 to 45% test is suggested. ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/))

Content team's design: the judge gets the transcript and one rubric dimension, and answers `pass`, `fail` or `unknown`. It also names the earliest bad step. You trust it only for a dimension where both TPR and TNR are high. Treat the step number as a hint (section 3.17). Packaged judges exist (`ConversationCompletenessMetric`, `ToolSelectionEvaluator`), but neither page describes calibration, so calibration stays your job. ([DeepEval](https://deepeval.com/docs/metrics-conversation-completeness), [Phoenix](https://arize.com/docs/phoenix/evaluation/pre-built-metrics/tool-calling-eval.md))

### 3.17 Locating the earliest wrong step (added 2026-11, deepening)

Errors compound. Hamel's rule: "A useful heuristic is to focus on the first upstream failure." Annotate only the earliest failure at first. The page gives the reason in these words: "Downstream failures often cascade from the first issue, so fixing the upstream failure can resolve the dependent ones." ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/))

**Method for each failing run** (content team's workflow): write down the step index where the run first went off course. Then count by tool name or by step type. This tells you which tool or stage is the hotspot.

**Transition failure matrix.** If your agent has named stages, Hamel suggests: "Create a matrix where rows represent the last successful state and columns represent where the first failure occurred." Each cell counts how often a failure moved from one step to the next. It "reveals failure hotspots and guides where to invest debugging effort." ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/))

**Do not hand this job to an LLM unchecked.** The "Who&When" paper (arXiv 2505.00212) reports that the best of three automated attribution methods reached "53.5% accuracy in identifying failure-responsible agents" but only "14.2% in pinpointing failure steps", and some methods did worse than random. So an LLM that names a failing step is weak evidence until a human checks it. (Only the abstract was read.) ([Who&When](https://arxiv.org/abs/2505.00212))

The Phoenix path score from section 3.11 is another step-level signal: compare each run's path length with the shortest one across rephrasings. ([Phoenix cookbook](https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md))

### 3.18 Scaling error analysis: open and axial coding (added 2026-11, deepening)

Two terms from qualitative research, as Hamel uses them. ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/))

- **Open coding** means writing open-ended notes about traces, "akin to 'journaling'". Start by annotating "at least 30 traces yourself".
- **Axial coding** means grouping the notes into a failure taxonomy and counting failures per category. "Axial coding is the most important step." You "can use an LLM to help with this step".

**When to stop.** Continue "until new reviews stop revealing failure modes or changing existing ones" (called "theoretical saturation"). Start with a working pool of roughly 100 diverse traces, and have your agent "cluster the data and choose a diverse initial sample". ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/))

The older field guide describes the same loop: notes, then labels, then counts. ([field guide](https://hamel.dev/blog/posts/field-guide/))

**A workflow that scales** (content team's advice):

1. Sample 100 trajectories.
2. Have an LLM propose tags.
3. Have a human merge the tags into a taxonomy.
4. Run the LLM tagger over everything (Part 7c in section 5 gives the prompt, the strict parser and the agreement check).
5. Spot-check 20 tagged runs by hand (Part 7c counts the agreement per tag).
6. Re-count after each fix.

**Not verified:** clustering trajectories with embeddings. No official source was opened for it. Only LLM-assisted grouping (above) is cited.

### 3.19 Statistical before and after comparison (added 2026-11, deepening)

A before and after claim needs an error bar. Anthropic's paper "Adding Error Bars to Evals" presents "formulas for analyzing evaluation data, measuring differences between two models, and planning an evaluation experiment." ([paper abstract](https://arxiv.org/abs/2411.00640))

Formulas, as read from the paper's HTML version ([HTML](https://arxiv.org/html/2411.00640v1)):

- Standard error of the mean: `SE = sqrt(Var(s) / n)`, where `s` is the score per question and `n` is the number of questions.
- For binary scores (pass or fail): `SE = sqrt(s_bar * (1 - s_bar) / n)`, where `s_bar` is the mean score.
- "We suggest reporting the standard error of the mean alongside (beneath) the mean."
- 95% interval: `CI = s_bar +/- 1.96 x SE`.
- **Paired comparison.** For version A versus B on the same questions, use the paired difference: `SE_paired = sqrt( (1/(n-1)) * sum_i (d_i - d_bar)^2 / n )`, where `d_i = s_A,i - s_B,i`. "We therefore recommend using the paired version of the standard error estimate wherever practicable."
- **Repeats.** If each question is answered K times, "computing a pooled standard error across all KN answers will be inconsistent" (Section 3.1). Average the K answers per question first. (This averaging is the content team's suggested handling, not a quoted instruction from the paper.) Separately, the paper gives a clustered standard error for questions "drawn in groups, or clusters", such as several questions about one passage (Section 2.2). That is a different case from K repeats of one question.
- **Power.** `n = (z_{alpha/2} + z_beta)^2 (omega^2 + sigma_A^2/K_A + sigma_B^2/K_B) / delta^2`. The paper concludes that new evals "should contain at least 1,000 questions in order to have good signaling ability."

**How to apply it to the lab** (content team's plan):

1. Run the same tasks with the same repeat count K before and after.
2. For each task compute the pass rate over its K trials. This avoids the pooled-repeats trap.
3. Take the paired difference per task, then the mean difference and its 95% interval.
4. If the interval contains 0, say "the change is not shown".
5. Steps per run and tokens per run are continuous. Use the same paired method on the per-task means.

**Be honest about size.** With a 5 to 10 task set the interval will be wide. The 1,000-question advice is for new benchmarks, not for this lab. State that limit in your report. The formulas were read through a summarising tool, so re-check them against the paper before you print them in a report.

### 3.20 tau-bench and tau2-bench (added 2026-11, deepening)

**tau-bench** (Sierra Research) emulates "dynamic conversations between a user (simulated by language models)" and an agent that has domain API tools and policy guidelines. The domains are airline and retail. Scoring "compares the database state at the end of a conversation with the annotated goal state". That is state grading, not text grading, which matches the outcome idea in section 3.2. ([arXiv](https://arxiv.org/abs/2406.12045), [repo](https://github.com/sierra-research/tau-bench))

The paper simulates the user with `gpt-4-0613`. ([paper](https://arxiv.org/html/2406.12045))

**User-simulator options in the repo.** The default user model is `gpt-4o` with strategy `llm`. `--user-model` and `--user-model-provider` change it. `--user-strategy` takes: ([repo](https://github.com/sierra-research/tau-bench))

| Strategy | Meaning |
|---|---|
| `llm` | Default. |
| `react` | The simulator writes a thought before replying. |
| `verify` | A second LLM checks the reply and asks for a new one if it is unsatisfactory. |
| `reflection` | Like `verify`, but the simulator reflects before regenerating. |

A run looks like `python run.py --agent-strategy tool-calling --env retail --model gpt-4o --model-provider openai`. Other flags: `--max-concurrency` and `--task-ids 2 4 6`. `--env` is `retail` or `airline`. The README says "The tasks in this repo are not updated" and points to tau2-bench. `--num-trials` is not on that page. ([repo](https://github.com/sierra-research/tau-bench))

**pass^k in the paper:** "the chance that all k i.i.d. task trials are successful, averaged across tasks". Formula: `pass^k = E_task[ C(c,k) / C(n,k) ]`, with n trials per task and c successes. In the abstract, gpt-4o-class agents succeed on "<50% of the tasks" and are "quite inconsistent (pass^8 <25% in retail)". ([paper](https://arxiv.org/html/2406.12045), [abstract](https://arxiv.org/abs/2406.12045))

**tau2-bench** (the successor) needs `uv` and Python `>=3.12, <3.14`. Setup: `git clone https://github.com/sierra-research/tau2-bench`, then `uv sync`. Domains: `mock`, `airline`, `retail`, `telecom`, `banking_knowledge`, `intake`. The user simulator is chosen with `--user-llm`. A first run: `tau2 run --domain airline --agent-llm gpt-4.1 --user-llm gpt-4.1 --num-trials 1 --num-tasks 5`. `--dry-run` prints the plan without calls, and `tau2 view` browses saved results (the README: "Results are saved to `data/simulations/`. Use `tau2 view` to browse them."). It uses LiteLLM, so other providers work, and `OPENAI_API_KEY` goes in `.env`. ([tau2-bench](https://github.com/sierra-research/tau2-bench))

**Not verified:** the tau2 README does not explain dual-control or pass^k, and the tau-bench README names no env var for keys. Both benchmarks make many model calls, so they cost money. They are optional. Anthropic's one-line description: "where one model plays a user persona while the agent navigates realistic scenarios". ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

### 3.21 Time to first token and tokens per second (added 2026-11, deepening)

Anthropic's latency metric names are `time_to_first_token`, `output_tokens_per_sec` and `time_to_last_token`. Neither SDK page defines a helper for them, so measuring them from stream events is the content team's method. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**The stream.** The Messages API stream goes: `message_start`; then for each content block `content_block_start`, any number of `content_block_delta`, `content_block_stop`; then one or more `message_delta`; then `message_stop`. `ping` events may appear anywhere. The token counts in `message_delta` are cumulative. ([streaming](https://platform.claude.com/docs/en/build-with-claude/streaming))

**In the SDK.** Set `include_partial_messages=True` in `ClaudeAgentOptions`. The SDK then yields `StreamEvent` objects (import from `claude_agent_sdk.types`). Their `.event` dict holds the raw API event. Without that option you get one complete `AssistantMessage` per finished block, so there are no timestamps inside a block. Stream events cover the main session only. ([streaming-output](https://code.claude.com/docs/en/agent-sdk/streaming-output))

**Two cautions.**

- **Cut-off streams.** A cut-off stream still delivers `message_stop`; `content_block_stop` and `message_delta` can be missing. If `message_stop` arrives while a tool call block is open, "treat that call's input as incomplete". ([streaming-output](https://code.claude.com/docs/en/agent-sdk/streaming-output))
- **Per-step tokens are a placeholder.** Per-step `output_tokens` on assistant messages is a placeholder (section 6). So take output tokens from the `ResultMessage`. `ResultMessage` also has `duration_ms` and `duration_api_ms` as whole-run timings; use them to sanity-check your own clock. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [python reference](https://code.claude.com/docs/en/agent-sdk/python))

Content team's method: note `time.monotonic()` when you send the request. Note it again at the first `content_block_delta` of each step. TTFT is the difference. Tokens per second is output tokens (from the result) divided by the time from first delta to `message_stop`.

---

## 4. Architecture and execution flow

### Diagram 1: where a trajectory comes from

In the Agent SDK, `query()` yields a stream of messages. Your recorder sits in the loop that reads that stream and writes one line per event to a file. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

```mermaid
sequenceDiagram
    participant A as Agent SDK query()
    participant R as Your recorder
    participant F as run-001.jsonl

    A-->>R: SystemMessage (subtype "init")
    A-->>R: AssistantMessage with a ToolUseBlock (id, name, input)
    R->>F: line: kind "call"
    A-->>R: UserMessage with a ToolResultBlock (tool_use_id, content, is_error)
    R->>F: line: kind "result"
    Note over A,R: ... more turns ...
    A-->>R: AssistantMessage with a TextBlock (final answer)
    A-->>R: ResultMessage (subtype, num_turns, duration_ms, total_cost_usd, usage)
    R->>F: line: kind "summary"
```

The message types in the stream ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop), [python reference](https://code.claude.com/docs/en/agent-sdk/python)):

| Message type | What it carries | Use in a trajectory |
|---|---|---|
| `SystemMessage` | Subtype `"init"` is session metadata. Other subtypes include `"compact_boundary"`. | Marks the start. `compact_boundary` marks where older history was summarised. |
| `AssistantMessage` | One content block each: text or a tool call. | A `ToolUseBlock(id, name, input)` is one step. |
| `UserMessage` | Tool results sent back to Claude. | A `ToolResultBlock(tool_use_id, content, is_error)` is the result of a step. |
| `StreamEvent` | Only appears when partial messages are turned on. | Not needed here. |
| `ResultMessage` | The end of the loop. | The summary of the whole run. |

`ToolUseBlock.id` and `ToolResultBlock.tool_use_id` hold the same value. That is how you pair a call with its result. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

### Diagram 2: the analysis cycle

```mermaid
flowchart TD
    A[1. Baseline: run the 9.3 harness with the recorder on] --> B[2. Run checkable rules over every trajectory]
    B --> C[3. Read at least 10 failing or most expensive runs by hand]
    C --> D[4. Give each run one failure category]
    D --> E[5. Count the categories]
    E --> F[6. Fix only the largest category, one change]
    F --> G[7. Rerun: same tasks, same repeat count]
    G --> H[8. Report before and after on every measure]
    H -->|next largest category| B
```

### Step by step: recording one run

1. **You call `query()`** with the task prompt and your limits. It yields messages one at a time. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
2. **A `SystemMessage` with subtype `"init"` arrives.** It holds session metadata. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
3. **An `AssistantMessage` arrives.** If its content block is a `ToolUseBlock`, you write a "call" line with the block's `id`, `name` and `input`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
4. **The SDK runs the tool.** Read-only tools (`Read`, `Glob`, `Grep`) may run at the same time as each other. State-changing tools (`Edit`, `Write`, `Bash`) run one after another. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
5. **A `UserMessage` arrives** carrying the tool result. You write a "result" line with `tool_use_id` and `is_error`, plus a shortened copy of the content. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
6. **Steps 3 to 5 repeat** until the agent answers with text only. If a tool was denied by a permission rule, Claude receives a rejection message as the tool result and "typically attempts a different approach or reports that it couldn't proceed". Denials are therefore a source of wasted steps. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
7. **If the context nears its limit**, the SDK summarises older history and emits a `SystemMessage` with subtype `compact_boundary`. This is called **compaction**. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
8. **A `ResultMessage` arrives.** You write a "summary" line from its fields. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
9. **If the run ended in an error**, a single-shot `query()` yields the error result and then raises an error containing the failure text, for example `Reached maximum number of turns`. So the recorder wraps the loop in `try` / `except`. A connection or process failure yields no result message at all. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

### How a run can end

`ResultMessage.subtype` tells you how the run ended. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

| `subtype` | Meaning |
|---|---|
| `success` | The run finished. Only this subtype has a `result`. |
| `error_max_turns` | The run hit `max_turns`. |
| `error_max_budget_usd` | The run hit `max_budget_usd`. |
| `error_during_execution` | An error interrupted the loop. |
| `error_max_structured_output_retries` | No valid structured output within the retry limit. |

Content-team advice, not from the docs: a run that ends on `error_max_turns` is a failure signal at the trajectory level. The agent kept working and never finished. Read that trajectory first.

### What a recorded trajectory looks like

The example below is **made up for illustration**. It is not from a real run, and the tool name `search_test_cases` is invented. Your Project 1 tool names will differ.

```text
step 1  call    search_test_cases  {"query": "login"}
        result  ok     (very long list, cut to 300 characters)
step 2  call    search_test_cases  {"query": "login"}        <- same tool, same input
        result  ok     (very long list, cut to 300 characters)
step 3  call    search_test_cases  {"query": "login"}        <- same again
        result  ok
step 4  call    Read               {"file_path": "tests/test_login.py"}
        result  ok
summary subtype=success  num_turns=5
```

The outcome passes. A grader that checks only the outcome would be satisfied. The trajectory shows three identical searches. That is a wasteful path, and the huge result is a likely cause to investigate (section 3.6).

### Diagram 3: three levels of check over recorded data (added 2026-11)

```mermaid
flowchart TD
    S[Session: a list of turns, one .jsonl set] --> T1[Turn 1]
    S --> T2[Turn 2]
    S --> T3[Turn N]
    T1 --> C1[First call: router check<br/>selection and arguments]
    T1 --> C2[All calls: tool-call rules<br/>required, forbidden, limits, step budget]
    S --> O[Session outcome: state check, turns-to-resolution]
    C1 --> R[Findings and scores]
    C2 --> R
    O --> R
```

### Step by step: running the added checks (added 2026-11)

1. **Record.** Use the Part 1 recorder, one file per trial. For a conversation, keep one file per turn or tag each line with a turn number. (Your choice. The sources do not prescribe a format.)
2. **Tool-call rules.** For each trial, load the "call" lines. Check required calls, forbidden calls, argument limits and the step budget. Each check is decidable in code. ([Langfuse](https://langfuse.com/resources/engineering/ai-agent-evaluation))
3. **Router check.** Take the first call of a single-request trial. Compare its tool name to the expected tool for that request. Then, only if the tool matched, compare the key arguments. Report the two rates separately. ([Phoenix cookbook](https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md))
4. **Session check.** After the last turn, run the outcome check (a state check, as in section 3.2). Count turns. Compare against `max_turns`. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
5. **Add a judge only for the rest.** Use an LLM judge for what code cannot decide, such as whether the conversation goal was met. Check the judge against a few hand-labelled cases first. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
6. **Repeat across trials** and report pass^k through the 9.3 harness.

### Diagram 4: a subagent tree and a simulated-user loop (added 2026-11, deepening)

```mermaid
sequenceDiagram
    participant U as Simulated or scripted user
    participant D as Driver (ClaudeSDKClient)
    participant M as Main agent
    participant S as Subagent
    participant F as .jsonl

    U->>D: user turn text
    D->>F: line: role user
    D->>M: client.query(text)
    M->>S: tool_use name Agent, id X, input subagent_type
    S-->>D: messages with parent_tool_use_id = X
    D->>F: lines tagged parent X
    M-->>D: messages with parent_tool_use_id None
    D->>F: lines tagged main
    M-->>D: ResultMessage (num_turns, cost, usage)
    D->>F: line: turn summary
    D->>U: transcript so far, ask for next turn or stop token
```

### Step by step: recording a subagent tree (added 2026-11, deepening)

1. **Set up the agents.** Put `"Agent"` in `allowed_tools` and define subagents in `agents={...}` with `AgentDefinition`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
2. **Spot the spawn.** When an `AssistantMessage` holds a `ToolUseBlock` named `"Agent"` (or `"Task"` on older versions), save a map from the block `id` to `input["subagent_type"]`.
3. **Tag every step.** Read `parent_tool_use_id` on each `AssistantMessage` and `UserMessage`. Write it into the row. `None` means the main agent.
4. **Resolve the owner.** Look the id up in the spawn map. If it is missing, write `"unknown"` and flag the run for a hand check (the id match is unverified, section 3.13).
4a. **Log the spawn result status.** When a `ToolResultBlock` answers an `Agent` call, write its status (`async_launched` or `completed`). An `async_launched` result is a launch receipt, so look for the subagent's report in a later turn (section 3.13).
5. **Group and count.** Count steps and errors per owner from `parent_tool_use_id`. Report tokens only as parent-only (`usage`) next to whole tree (`model_usage`, which is split by model, not by agent), and cost from `total_cost_usd`. Per-agent tokens are not documented (section 3.13).
6. **Read the delegation.** For each spawn, read the `prompt` in the `Agent` call. A vague prompt is a common root cause (content team's view).

### Step by step: one multi-turn trial with a simulated user (added 2026-11, deepening)

1. **Fix the scenario.** Write the goal, the facts the user knows, and the stop rule. Pick a hard cap on user turns.
2. **Open one client** with `async with ClaudeSDKClient(options=ClaudeAgentOptions(max_turns=15, max_budget_usd=0.50))`. One client means one session, so context carries over, and the limits are set from the start. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
3. **Ask for the next user turn.** A scripted list returns the next item. A simulator gets the scenario and the transcript so far.
4. **Stop on the stop token or the cap.** Otherwise send the text with `await client.query(text)`.
5. **Drain `receive_response()` to its `ResultMessage`.** Do not `break` out of the loop early.
6. **Write one row per event.** Tag user rows with their role (`scripted` or `simulated_user`). Write one summary row per turn from the `ResultMessage`.
7. **Grade the session.** Run the state check once, then the per-turn rules from Part 4.
8. **Repeat the scenario several times** and report pass^k, because conversations vary.

---

## 5. Small working example

The example is two short scripts. The first records one run. The second reads a recorded file and applies two rules.

### Part 1 — the recorder (learning prototype)

```python
import asyncio, json, time
from claude_agent_sdk import (query, ClaudeAgentOptions, AssistantMessage,
    UserMessage, ResultMessage, ToolUseBlock, ToolResultBlock)

OPTIONS = ClaudeAgentOptions(max_turns=15, max_budget_usd=0.50)

async def record(prompt, path):
    start, step = time.monotonic(), 0
    with open(path, "w") as f:
        def write(row):
            f.write(json.dumps(row, default=str) + "\n")
        try:
            async for message in query(prompt=prompt, options=OPTIONS):
                t = round(time.monotonic() - start, 2)
                if isinstance(message, AssistantMessage):
                    for block in message.content:
                        if isinstance(block, ToolUseBlock):
                            step += 1
                            write({"kind": "call", "step": step, "t": t,
                                   "id": block.id, "tool": block.name,
                                   "input": block.input,
                                   "message_id": message.message_id,
                                   "parent": message.parent_tool_use_id})
                elif isinstance(message, UserMessage) and isinstance(message.content, list):
                    for block in message.content:
                        if isinstance(block, ToolResultBlock):
                            write({"kind": "result", "t": t, "id": block.tool_use_id,
                                   "is_error": bool(block.is_error),
                                   "content": str(block.content)[:300],
                                   "parent": message.parent_tool_use_id})
                elif isinstance(message, ResultMessage):
                    write({"kind": "summary", "subtype": message.subtype,
                           "num_turns": message.num_turns,
                           "duration_ms": message.duration_ms,
                           "cost_usd": message.total_cost_usd,
                           "usage": message.usage,
                           "model_usage": message.model_usage,
                           "result": (message.result or "")[:300]})
        except Exception as error:
            write({"kind": "crash", "error": str(error)})

asyncio.run(record("Summarize this project", "run-001.jsonl"))
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the official message-stream sample. The docs sample prints text and tool names. What we changed: we write lines to a file instead of printing, we also capture `ToolUseBlock.input`, `ToolResultBlock` and the `ResultMessage` numbers, and we pass options with limits. That extension is lesson work, not a docs sample. Source: [agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)

**What each important part does**

- `ClaudeAgentOptions(max_turns=15, max_budget_usd=0.50)` caps the run. Both limits default to no limit, so a recorder without them can run up a bill. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) `max_turns` is `int | None` and `max_budget_usd` is `float | None`. The budget stops the run when the client-side estimate reaches it, and the estimate can pass it, so leave headroom. ([python reference](https://code.claude.com/docs/en/agent-sdk/python)) The values 15 and 0.50 are placeholders. Choose your own.
- The file is **JSONL**: one JSON object per line. You can append to it, and read it back one line at a time. Nothing needs installing for this. It uses only the standard `json` module. (Content team's choice of format.)
- `json.dumps(row, default=str)` turns each row into text. `default=str` converts any value that JSON cannot store into a string, so the recorder does not crash on an unusual tool input.
- `time.monotonic()` gives elapsed seconds since the run started. Our `t` is measured by your own code. It is separate from the SDK's `duration_ms`.
- The `AssistantMessage` branch writes one "call" line per `ToolUseBlock`. `block.id`, `block.name` and `block.input` are the fields of that block. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- `message.message_id` is saved because several messages from one turn share the same `message_id`. Calls with the same `message_id` came from one turn. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- The `UserMessage` branch writes one "result" line per `ToolResultBlock`. `block.tool_use_id` matches the `id` of the call it answers. `is_error` can be `None`, so `bool(...)` turns it into `True` or `False`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- `isinstance(message.content, list)` is a needed check. `UserMessage.content` is `str | list[ContentBlock]`, so the code must skip the plain-string case before looping. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- `str(block.content)[:300]` keeps only the first 300 characters of a tool result. This keeps the file small and limits how much sensitive text is stored. The trade-off: you can no longer see the full result. (Content team's advice.)
- The `ResultMessage` branch writes the run summary: how it ended, turns, duration, estimated cost and token usage. `total_cost_usd` and `usage` are optional in Python and can be `None`. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- `"parent": message.parent_tool_use_id` is on every call and result row. It is `None` for the main agent and set for a step that ran inside a subagent. `AssistantMessage` and `UserMessage` both have this field. Without it, a recorder cannot tell whose step a row is. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `"model_usage": message.model_usage` is the whole-tree token view. `usage` covers only the top-level loop, so with subagents it under-counts. Store both, and report both. `model_usage` is a `ResultMessage` field that can be `None`. It is a map keyed by model name, with per-model counts and cost. The page shows the keys in TypeScript spelling (`inputTokens`, `outputTokens`, `cacheReadInputTokens`, `cacheCreationInputTokens`, `costUSD`, and `costBasis` on Claude Code v2.1.246 or later). It shows no Python key spelling, so print one entry and confirm the Python key names before you add it up. Because it is split by model, it is not a per-agent split. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking), [python reference](https://code.claude.com/docs/en/agent-sdk/python))
- `"result"` keeps the first 300 characters of the final answer text (only the `success` subtype has a `result`). Your pass check for a task can read it. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- `try` / `except` is required, not optional. A single-shot `query()` raises after it yields an error result. When that happens the "summary" line is already written, and a "crash" line follows. When the connection or process fails, there is no summary line at all. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**What this prototype does not do**

- It does not remove secrets from tool inputs or results. Trajectories can hold prompts, file contents and command output. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- It does not record tokens per step. See section 6 for why per-step tokens need care.
- It records one run. In the lab you call `record` from your 9.3 harness, with one file per trial.
- It stores `parent` on each row but does not turn it into a subagent name. Part 5 below does that. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- It sets no model, so the SDK default applies.

### Part 2 — the analyser (learning prototype)

```python
import json, sys

def load(path):
    with open(path) as f:
        return [json.loads(line) for line in f]

def analyse(rows):
    # ToolSearch rows are tool-loading steps, not work (see 3.5); skip them
    calls = [r for r in rows if r["kind"] == "call" and r["tool"] != "ToolSearch"]
    errors = {r["id"] for r in rows if r["kind"] == "result" and r["is_error"]}
    findings, last = [], {}
    for cur in calls:
        owner = cur.get("parent")       # None = main agent
        prev = last.get(owner)          # the previous call by the same owner
        last[owner] = cur
        same = (prev is not None and prev["tool"] == cur["tool"]
                and prev["input"] == cur["input"])
        if same and prev["id"] in errors:
            findings.append((cur["step"], "identical retry after an error"))
        elif same:
            findings.append((cur["step"], "repeated identical call"))
    summary = next((r for r in rows if r["kind"] == "summary"), None)
    return calls, errors, findings, summary

calls, errors, findings, summary = analyse(load(sys.argv[1]))
print(f"tool calls: {len(calls)}  tool errors: {len(errors)}")
if summary is None:
    print("no summary line: the run ended before a result message")
else:
    print(f"ended: {summary['subtype']}  turns: {summary['num_turns']}  "
          f"cost estimate: {summary['cost_usd']}")
for step, label in findings:
    print(f"step {step}: {label}")
```

Not run by the content team — you will run and verify it in the lab.

This script is the content team's own. It is not from the docs. It reads only the file format that Part 1 writes. Run it as `python analyse.py run-001.jsonl`.

**What each important part does**

- `load` reads the JSONL file back into a list of dictionaries, one per line.
- `calls` is every tool call in order, except `ToolSearch` (added 2026-12, deepening: deferred SDK MCP tools can add that call, see sections 3.5 and 3.6). Run the same filter before and after a fix, or report the `ToolSearch` count in its own column. Its length is your `n_toolcalls` metric. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- `errors` is the set of call ids whose result had `is_error` set. It works because the call's `id` and the result's `tool_use_id` are the same value. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- `last` remembers the previous call for each owner. `cur.get("parent")` is the `parent` field that Part 1 stores (`None` = main agent; rows from older files without the field also count as `None`). So the code compares a call only with the previous call by the same owner. Two agents that each read the same file once are not a repeat. Calls by other owners in between do not break a pair. (Content team's design. Plain neighbour comparison across agents would call that a repeat.)
- `same` is true when two calls by the same owner, one after the other, have the same tool and the same input. This is the first wasteful-path rule from section 3.5.
- `prev["id"] in errors` separates the two cases. A repeat after an error is a blind retry. A repeat after a success is a re-read.
- `summary is None` handles the run that ended without a result message.
- The script prints findings. It does not decide pass or fail. You still read the trajectory yourself (section 3.8).

**What this prototype does not do**

- It checks only two of the four rules in section 3.5. "A result that is never used" needs a human reader. "Over the step budget" needs many runs, so it belongs in your harness report.
- It does not find the earliest wrong step in a failed run. That is reading work.

### Part 3 — tool-call rules and a router eval (added 2026-11) (learning prototype)

```python
def check_calls(calls, required=(), forbidden=(), limits=(), max_calls=None):
    names = [c["tool"] for c in calls]
    problems = []
    for tool in required:
        if tool not in names:
            problems.append(f"missing required call: {tool}")
    for tool in forbidden:
        if tool in names:
            problems.append(f"forbidden call made: {tool}")
    for tool, param, top in limits:
        for c in calls:
            value = c["input"].get(param)
            if c["tool"] == tool and value is not None and value > top:
                problems.append(f"step {c['step']}: {param}={value} above {top}")
    if max_calls is not None and len(calls) > max_calls:
        problems.append(f"{len(calls)} calls, budget is {max_calls}")
    return problems

def router_eval(cases):
    # cases: list of (expected_tool, expected_args, calls); expected_tool None = no tool
    sel = arg = arg_n = 0
    for expected_tool, expected_args, calls in cases:
        first = calls[0] if calls else None
        chosen = first["tool"] if first else None
        if chosen == expected_tool:
            sel += 1
            if first and expected_args:
                arg_n += 1
                if all(first["input"].get(k) == v for k, v in expected_args.items()):
                    arg += 1
    return {"selection": f"{sel}/{len(cases)}", "arguments": f"{arg}/{arg_n}"}
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own code. It reimplements, over the Part 1 `.jsonl` format, the idea in the Langfuse evaluator sample (`ctx.observation.tool_calls`, a boolean "used this tool" score and a numeric call count) and the Phoenix ground-truth `tools_match` check. It is not copied from either page. ([Langfuse](https://langfuse.com/resources/engineering/ai-agent-evaluation), [Phoenix cookbook](https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md))

**What each important part does**

- `calls` is the list of "call" rows that Part 2 builds, each with `tool`, `input` and `step`.
- `required` and `forbidden` are the two narrow checks from 3.10. There is no ordering check on purpose. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- `limits` holds tuples like `("process_refund", "amount", 100)`. This tool name is made up. It mirrors Anthropic's refund example with an amount limit.
- `max_calls` is the step budget from section 3.5.
- `router_eval` looks only at the first call. `chosen == expected_tool` is the selection check. When `expected_tool` is `None`, the case is a negative case, and an agent that calls any tool is wrong.
- Arguments are counted only when the tool was right. So a wrong tool does not also count as a wrong argument. That keeps the two error types apart.
- It returns counts, not one blended score.

**What it does not do**

- It checks only the first call. A router that picks right first and wrong later is not caught. Use `check_calls` for the rest.
- It compares arguments by exact equality. Real arguments may need looser matching.
- It does not judge whether a tool was *appropriate* when several are valid. That needs a judge or a better expected set.

### Part 4 — scoring a scripted conversation (added 2026-11) (learning prototype)

```python
def score_session(turns, outcome_ok, max_turns=10, turn_rules=None):
    # turns: list of {"user": str, "calls": [call rows], "reply": str}
    turn_rules = turn_rules or {}
    problems = []
    for i, turn in enumerate(turns, start=1):
        rules = turn_rules.get(i, {})
        for p in check_calls(turn["calls"], **rules):
            problems.append(f"turn {i}: {p}")
    return {
        "outcome": bool(outcome_ok),
        "n_turns": len(turns),
        "within_limit": len(turns) <= max_turns,
        "total_calls": sum(len(t["calls"]) for t in turns),
        "problems": problems,
    }
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own code. It scores a conversation you have already run, from a fixed list of user messages. It reuses `check_calls` from Part 3. Part 6 below shows how to run the conversation that produces these `turns`.

**What each important part does**

- `turns` is one entry per user message. Scripting the user turns makes runs comparable. (Content team's advice.)
- `outcome_ok` is the result of your own state check on the final environment, run once for the session. Langfuse treats the conversation outcome as a session-level score. ([Langfuse](https://langfuse.com/resources/engineering/ai-agent-evaluation))
- `turn_rules` lets you attach different tool-call rules to different turns. Turn 1 may need a lookup, and turn 3 must not call the payment tool twice.
- `n_turns` and `within_limit` give turns-to-resolution against a cap, like the `max_turns: 10` in Anthropic's example.
- `problems` collects per-turn findings with the turn number, so you can read that turn by hand.

**What it does not do**

- It has no tone or goal check. Those need an LLM rubric. Calibrate it against human labels, and let it answer "Unknown". ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- It does not simulate the user. Part 6 shows a driver that accepts either a scripted or a simulated user.
- It gives no partial credit. Anthropic advises building it in, so you may split the outcome into several checks (section 3.15). Part 4b below shows how. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

### Part 4b — partial credit next to all-or-nothing (added 2026-11, deepening) (learning prototype)

```python
def partial_credit(results):
    # results: dimension name -> True (pass) or False (fail)
    passed = sum(1 for ok in results.values() if ok)
    return {"all_or_nothing": passed == len(results),
            "fraction": round(passed / len(results), 2),
            "failed": [k for k, ok in results.items() if not ok]}

print(partial_credit({"state_check": True, "required_calls": True,
                      "within_limit": False, "judge_tone": True}))
print(partial_credit({"state_check": True, "required_calls": True}))
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own function, not a library helper. Anthropic says success can be multidimensional and to build in partial credit. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**Worked output (our arithmetic, verify it in the lab):**

```text
{'all_or_nothing': False, 'fraction': 0.75, 'failed': ['within_limit']}
{'all_or_nothing': True, 'fraction': 1.0, 'failed': []}
```

**What each important part does**

- The input holds one pass or fail per dimension. Feed it from earlier checks: `state_check` from your outcome check, `required_calls` and `within_limit` from `check_calls` and `score_session`, `judge_tone` from a calibrated judge.
- `all_or_nothing` is true only if every dimension passed. Gate on this one.
- `fraction` is the share that passed: 3 of 4 is 0.75. It shows how close a session came.
- `failed` names the dimensions to read by hand.
- It weights every dimension equally. That is a design choice, not a rule from a source.
- There is a lab drill for it (lab Step 23).

### Part 5 — tagging steps with their agent (added 2026-11, deepening) (learning prototype)

```python
import asyncio, re
from collections import defaultdict
from claude_agent_sdk import (query, ClaudeAgentOptions, AgentDefinition,
                              AssistantMessage, UserMessage, ToolUseBlock,
                              ToolResultBlock)

OPTIONS = ClaudeAgentOptions(
    max_turns=15, max_budget_usd=0.50,
    allowed_tools=["Read", "Glob", "Grep", "Agent"],
    agents={"code-reviewer": AgentDefinition(
        description="Expert code reviewer.",
        prompt="Analyze code quality and suggest improvements.",
        tools=["Read", "Glob", "Grep"])})

async def record_tree(prompt):
    rows, spawns = [], {}
    async for m in query(prompt=prompt, options=OPTIONS):
        if isinstance(m, UserMessage) and isinstance(m.content, list):
            for b in m.content:
                if isinstance(b, ToolResultBlock) and b.tool_use_id in spawns:
                    # content is a list of dicts with "text", or a str (docs sample)
                    parts = (b.content if isinstance(b.content, list)
                             else [{"text": b.content}])
                    text = " ".join(p.get("text") or "" for p in parts)
                    m_status = re.search(
                        r"status:\s*[\"']?(async_launched|completed)", text)
                    status = m_status.group(1) if m_status else "unknown"
                    rows.append({"kind": "spawn_result", "parent": m.parent_tool_use_id,
                                 "id": b.tool_use_id, "status": status})
        if not isinstance(m, AssistantMessage):
            continue
        for b in m.content:
            if isinstance(b, ToolUseBlock):
                if b.name in ("Task", "Agent"):
                    spawns[b.id] = (b.input.get("subagent_type")
                                    or "general-purpose")
                rows.append({"parent": m.parent_tool_use_id, "tool": b.name,
                             "input": b.input, "id": b.id})
    return rows, spawns

def per_agent(rows, spawns):
    counts = defaultdict(int)
    for r in rows:
        if r.get("kind") == "spawn_result":
            continue  # a receipt, not a step
        who = "main" if r["parent"] is None else spawns.get(r["parent"], "unknown")
        counts[who] += 1
    return dict(counts)

# usage: rows, spawns = asyncio.run(record_tree("Use the code-reviewer agent ..."))
```

Not run by the content team — you will run and verify it in the lab.

Adapted from the official subagent-detection sample. What we changed: we store every call as a row, and we build a map from the `Agent` call's `id` to its `subagent_type`. The grouping by `parent_tool_use_id` is lesson work. Source: [subagents](https://code.claude.com/docs/en/agent-sdk/subagents)

**What each important part does**

- `allowed_tools` must include `"Agent"`, and `agents={...}` holds the `AgentDefinition` objects. Without them no subagent starts. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `b.name in ("Task", "Agent")` matches both names, because older versions emit `"Task"`.
- `spawns[b.id]` remembers which block started which kind of subagent. `b.input.get("subagent_type")` is how the docs sample reads the type. The `or "general-purpose"` is there because "When Claude calls the Agent tool without a `subagent_type`, it gets the built-in `general-purpose` subagent". Without the fallback, `get` returns `None` and `per_agent` would count those steps under the key `None`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `m.parent_tool_use_id` is `None` for the main agent. Any other value means the step ran inside a subagent.
- `per_agent` counts steps per owner. `spawns.get(r["parent"], "unknown")` is the fallback. If you see many `"unknown"` owners, the id match does not hold in your version. That is the check the docs do not give you.
- The `UserMessage` branch logs a `spawn_result` row with the `status` of each Agent tool result. By default the status is `"async_launched"` and the report comes in a later turn; it is `"completed"` when Claude waited. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) The docs show that `ToolResultBlock.content` is a list of dicts with a `text` key, or a plain string. Their resume sample reads it as `parts = block.content if isinstance(block.content, list) else [{"text": block.content}]` and then reads each part's `text`. This code iterates the text parts the same way. The docs also say a completed Agent result includes a text block containing `agentId: <id>`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents), resources.md fact 48b and sample L.) What the docs do not show is the exact position of the `status` value inside that content. (Changed 2026-12, deepening.) The code no longer looks for the bare word anywhere in the text. A report whose prose says "completed" or "async_launched" would be labelled by its words, not by its status. Instead it looks for `status:` followed by one of the two values, the way the docs write it (`status: "async_launched"`). If no such text is found it falls back to `"unknown"`. That pattern is the content team's guess about the text layout. Print one raw `block.content` in the lab and adjust. A run of many `"unknown"` statuses means the pattern does not match your SDK version.
- `per_agent` skips `spawn_result` rows, so a receipt is never counted as a step.

**What it does not do**

- It records calls and the status of Agent results only, not other results, errors or tokens. Extend it with the Part 1 code. Tokens are not split per agent here. `model_usage` from the result is split by model, so it separates agents only if each runs on a different model. Report `usage` (parent only) next to `model_usage` (whole tree). ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- It does not record `StreamEvent`s. Those cover the main session only. ([streaming-output](https://code.claude.com/docs/en/agent-sdk/streaming-output))
- It does not catch a crash. Wrap the loop as in Part 1.

### Part 6 — driving a multi-turn session (added 2026-11, deepening) (learning prototype)

```python
import asyncio, json
from claude_agent_sdk import (ClaudeSDKClient, ClaudeAgentOptions, AssistantMessage,
                              ResultMessage, TextBlock, ToolUseBlock)

STOP = "###DONE###"
OPTIONS = ClaudeAgentOptions(max_turns=15, max_budget_usd=0.50)

def scripted(turns):
    it = iter(turns)
    return lambda transcript: next(it, STOP)

def simulated(scenario, ask_model):  # ask_model(scenario, transcript) -> str (see Part 6b)
    return lambda transcript: ask_model(scenario, transcript)

async def drive(next_user, path, role="scripted", max_user_turns=6):
    transcript = []
    async with ClaudeSDKClient(options=OPTIONS) as client:
        with open(path, "w") as f:
            def write(row):
                f.write(json.dumps(row, default=str) + "\n")
            for turn in range(1, max_user_turns + 1):
                text = next_user(transcript)
                if asyncio.iscoroutine(text):   # a simulator's ask_model is async (Part 6b)
                    text = await text
                if text.strip() == STOP:
                    break
                transcript.append({"role": "user", "text": text})
                write({"kind": "user", "turn": turn, "role": role, "text": text})
                await client.query(text)
                reply = []
                async for m in client.receive_response():
                    if isinstance(m, AssistantMessage):
                        for b in m.content:
                            if isinstance(b, TextBlock):
                                reply.append(b.text)
                            elif isinstance(b, ToolUseBlock):
                                write({"kind": "call", "turn": turn, "tool": b.name,
                                       "input": b.input, "id": b.id})
                    elif isinstance(m, ResultMessage):
                        write({"kind": "turn_summary", "turn": turn, "subtype": m.subtype,
                               "num_turns": m.num_turns, "cost_usd": m.total_cost_usd})
                transcript.append({"role": "assistant", "text": " ".join(reply)})
    return transcript

# asyncio.run(drive(scripted(["Find the login tests.", "Now run them."]), "chat-001.jsonl"))
```

Not run by the content team — you will run and verify it in the lab.

Built on the official `ClaudeSDKClient` multi-turn sample (three questions in one session) and the docs' `ClaudeSDKClient(options=options)` pattern. What we changed: the hard-coded questions become a function `next_user`, we write rows to a file, we pass limits through `options`, and we add a stop token and a turn cap. That is lesson work, not a docs sample. Source: [python reference](https://code.claude.com/docs/en/agent-sdk/python)

**What each important part does**

- `async with ClaudeSDKClient(options=OPTIONS) as client` opens one session, so later turns see earlier context. The constructor is `ClaudeSDKClient(options: ClaudeAgentOptions | None = None, transport=None)`. `OPTIONS` sets `max_turns=15` and `max_budget_usd=0.50`, so a paid loop never runs without a limit. The numbers are placeholders. The budget is a client-side estimate and can be passed, so leave headroom. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- `await client.query(text)` sends the user turn. `client.receive_response()` yields messages "until and including a `ResultMessage`". The loop has no `break` inside it, as the docs advise.
- `scripted(turns)` returns the next fixed item, then `STOP`. Use it first, so runs are comparable.
- `simulated(scenario, ask_model)` is a plug point. `ask_model` sends the scenario text and the transcript to a second model and returns its reply, or `STOP` when the goal is reached. Part 6b shows one. If `next_user` returns a coroutine (an `async` `ask_model` does), `drive` awaits it. This is the tau-bench design in miniature (section 3.15).
- `role` is written on each user row so you can later tell simulator mistakes from agent mistakes.
- `max_user_turns` is the hard cap on the conversation.
- The `turn_summary` row keeps `num_turns` and `total_cost_usd` for each turn. The cost-tracking page says `total_cost_usd` is a running total for the whole call, so take the last row's value and do not sum them. `usage` is per turn and main loop only. Whether a `ClaudeSDKClient` session counts as the page's "streaming input mode" is not verified, and `num_turns` is not covered by the page. Compare two turns' values to confirm (lab Step 22 Part B). ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**What it does not do**

- The limits cover the agent. The simulator's own model calls are outside them, so cap those yourself. The cost-tracking page says `max_budget_usd` "counts only the call's own spend" and that a `/clear` starts the budget over. It does not say whether `max_turns` counts per user turn or across the session, and it is not verified that a `ClaudeSDKClient` session is the "streaming input mode" the page describes. Keep `max_user_turns` small. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- It has no `try` / `except`. Add one, as in Part 1.
- It does not group calls by subagent. Combine it with Part 5.
- To score the result, convert the rows into the `turns` list that `score_session` (Part 4) expects.

### Part 6b — the simulator's model call, `ask_model` (added 2026-12, deepening) (learning prototype)

No official page gives a sample of a simulator call. This one is the content team's composition of options that the docs do list: a second `query()` with a plain-string `system_prompt` (a custom prompt), `tools=[]` (all built-in tools removed), `max_turns=1` and `max_budget_usd`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))

Put this in the same file as Part 6 (it uses `STOP` and `drive`). Saved on its own, it raises `NameError`.

```python
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage

async def ask_model(scenario, transcript):
    history = "\n".join(f"{t['role']}: {t['text']}" for t in transcript)
    prompt = (f"Conversation so far:\n{history or '(none yet)'}\n\n"
              f"Write the user's next message only. Write {STOP} if the goal is reached.")
    options = ClaudeAgentOptions(system_prompt=scenario, tools=[],
                                 max_turns=1, max_budget_usd=0.05)
    text = ""
    try:
        async for m in query(prompt=prompt, options=options):
            if isinstance(m, ResultMessage) and m.subtype == "success":
                text = m.result or ""     # only the success subtype has a result
    except Exception as error:
        print(f"simulator failed: {error}")
    return text.strip() or STOP           # a failed call ends the chat, not loops it

# asyncio.run(drive(simulated("You want to find login tests. You know nothing else.", ask_model),
#                   "chat-002.jsonl", role="simulated_user"))
```

Not run by the content team — you will run and verify it in the lab.

**What each important part does**

- `system_prompt=scenario` holds the fixed scenario text (3.15): goal, known facts, stop rule. `tools=[]` is an availability setting, so the simulator cannot touch files or run commands. (Do not use `allowed_tools` for this: it only pre-approves tools.) ([custom-tools](https://code.claude.com/docs/en/agent-sdk/custom-tools))
- `max_turns=1` and `max_budget_usd=0.05` cap each simulator call. These limits are separate from the agent's `OPTIONS`. 0.05 is a placeholder. The budget is a client-side estimate and can be passed. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))
- The transcript goes into the prompt as text, because each `query()` starts a new session. This matches the tau-bench design: scenario prompt plus running history. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [tau-bench paper](https://arxiv.org/html/2406.12045))
- It reads `ResultMessage.result`, which exists only on `success`. Any other ending returns `STOP`, so a broken simulator cannot loop forever.
- It is `async`, so `drive` awaits it. Nothing is said here about temperature: the options used are the sourced ones, and no sourced setting for randomness was opened. So simulator runs can differ; repeat them and report pass^k.

**What it does not do**

- It does not check that the reply is a user message. A model may add extra words or give the answer away. Read the logged `simulated_user` rows (3.15).
- If the reply is `STOP` plus other text, `drive` will not stop on it, because it compares the whole stripped text. The turn cap then ends the chat.
- It does not model whether `max_turns=1` is enough in every case. For a text-only reply it should be, since a turn is counted for the final text-only response (3.3), but check it in the lab.

### Part 7 — calibrating a judge and counting first failures (added 2026-11, deepening) (learning prototype)

```python
from collections import Counter

def calibrate(labels):
    # labels: list of (human, judge); each is "pass", "fail" or "unknown"
    judged_on_fail = [j for h, j in labels if h == "fail"]
    judged_on_pass = [j for h, j in labels if h == "pass"]
    tpr = judged_on_fail.count("fail") / len(judged_on_fail) if judged_on_fail else None
    tnr = judged_on_pass.count("pass") / len(judged_on_pass) if judged_on_pass else None
    unknown = sum(j == "unknown" for _, j in labels)
    return {"TPR": tpr, "TNR": tnr, "unknown": unknown, "n": len(labels)}

def first_failure_by_tool(failures):
    # failures: list of (run_id, first_bad_step, tool_name)
    return Counter(tool for _, _, tool in failures).most_common()

def transition_matrix(pairs):
    # pairs: list of (last_ok_state, first_failed_state), one per failing run
    return Counter(pairs)

labels = [("fail", "fail"), ("fail", "pass"), ("pass", "pass"), ("pass", "unknown")]
print(calibrate(labels))
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own code. It implements the TPR and TNR definitions and the failure counting from Hamel Husain's guidance. Source: [evals FAQ](https://hamel.dev/blog/posts/evals-faq/)

**What each important part does**

- `calibrate` treats "fail" as the thing to catch. TPR is the share of human-labelled failures that the judge also called fail. TNR is the share of human-labelled passes that the judge also called pass.
- `unknown` is counted on its own, so a judge cannot hide behind "Unknown". Anthropic wants the option, not heavy use of it.
- By hand, the example gives `{'TPR': 0.5, 'TNR': 0.5, 'unknown': 1, 'n': 4}`. (Our arithmetic: one of two failures caught, one of two passes passed.) Verify it in the lab.
- `first_failure_by_tool` counts the earliest bad step by tool, which is the hotspot count from section 3.17.
- `transition_matrix` counts moves from the last good state to the first failed state. You read it as a table: rows are last good state, columns are first failure.

**What it does not do**

- It does not split data into train, dev and test sets. Keep a held-out set aside yourself, as Hamel advises.
- It does not make the judge call. The judge itself is your own prompt plus your own model call. No official source gives one for trajectories, so Part 7b is the content team's own template.
- It does not tell you the right sample size. Hamel's numbers are in section 3.16.

### Part 7b — a judge prompt template and its parser (added 2026-11, deepening) (learning prototype)

```python
import re

JUDGE_PROMPT = """You grade ONE dimension of an agent run.
Dimension: {dimension}
Rubric: {rubric}

Transcript, one numbered row per step:
{rows}

Answer on exactly two lines:
VERDICT: pass|fail|unknown
FIRST_BAD_STEP: <step number, or none>
Answer unknown if the transcript does not give enough evidence."""

def render(dimension, rubric, steps):
    rows = "\n".join(f"{i}. {s}" for i, s in enumerate(steps, start=1))
    return JUDGE_PROMPT.format(dimension=dimension, rubric=rubric, rows=rows)

def parse_verdict(text, n_steps):
    v = re.search(r"^VERDICT:\s*(pass|fail|unknown)\s*$", text, re.M | re.I)
    if not v:
        return "unknown", None          # anything else maps to unknown
    verdict = v.group(1).lower()
    s = re.search(r"^FIRST_BAD_STEP:\s*(\d+)\s*$", text, re.M | re.I)
    step = int(s.group(1)) if s else None
    if verdict != "fail" or step is None or not 1 <= step <= n_steps:
        step = None
    return verdict, step

print(parse_verdict("VERDICT: fail\nFIRST_BAD_STEP: 3", 5))
print(parse_verdict("I think it failed.", 5))
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own template, not from any source. It follows Anthropic's general guidance: one isolated dimension per judge, and a way out through "unknown". ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) You still write the model call that sends `render(...)` output to a model and passes the reply to `parse_verdict`.

**Worked output (our reading of the code, verify it in the lab):**

```text
('fail', 3)
('unknown', None)
```

**What each important part does**

- `JUDGE_PROMPT` asks for one dimension and a rigid two-line answer. A rigid shape is easy to parse.
- `render` numbers the rows from 1, so the judge's step number points at a row you can read.
- `parse_verdict` accepts only an exact `VERDICT:` line with `pass`, `fail` or `unknown`. Anything else, such as prose or `VERDICT: pass.`, becomes `("unknown", None)`. Unparseable output is never counted as a pass.
- The step number is kept only for a `fail` verdict and only if it is a real row number. Otherwise it is `None`.
- Treat the step number as a hint. Automated step-finding was weak in the Who&When paper (section 3.17).
- Feed the parsed verdicts into `calibrate` from Part 7, next to your human labels, and count the `unknown` answers.

**What it does not do**

- It does not call a model, and it does not choose one.
- It does not fix a judge that is wrong. Only calibration against human labels shows that.
- It uses a strict match on purpose. A model that adds extra words will produce more `unknown`. Count those and tighten the prompt.

### Part 7c — an LLM tagger for scaling error analysis (added 2026-11, deepening) (learning prototype)

Section 3.18 says: sample, let an LLM propose tags, merge them by hand, tag everything, spot-check 20. Part 7b judges one dimension as pass or fail. This part does a different job. It gives each failing run **one tag** from a fixed taxonomy. The taxonomy is the list you built by hand from open and axial coding.

```python
TAXONOMY = ["repeated search", "blind retry", "bad argument"]   # your merged taxonomy
OTHER = "other"

PROMPT = """You label one agent trajectory with exactly one failure tag.
Allowed tags: {tags}.
Use "other" only when none of the other tags fits.
Reply with the tag only, nothing else.

Trajectory:
{trajectory}"""

def build_prompt(trajectory, taxonomy=TAXONOMY):
    return PROMPT.format(tags=", ".join(taxonomy + [OTHER]), trajectory=trajectory)

def parse_tag(raw, taxonomy=TAXONOMY):
    # strict: tidy case, spaces and end punctuation, then exact match; anything else is "other"
    t = raw.strip().strip(".\"'").lower()
    if t in taxonomy or t == OTHER:
        return t, False
    return OTHER, True          # True = the parser had to map an unknown answer

def agreement(hand, raw_outputs, taxonomy=TAXONOMY):
    tags, mapped = [], 0
    for raw in raw_outputs:
        tag, was_mapped = parse_tag(raw, taxonomy)
        tags.append(tag)
        mapped += was_mapped
    rows = {}
    for name in taxonomy + [OTHER]:
        rows[name] = (sum(h == name for h in hand),
                      sum(h == name and t == name for h, t in zip(hand, tags)))
    total = sum(h == t for h, t in zip(hand, tags))
    return rows, total, tags.count(OTHER) / len(tags), hand.count(OTHER) / len(hand), mapped

def needs_retag(stored_taxonomy, current_taxonomy):
    return tuple(stored_taxonomy) != tuple(current_taxonomy)
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's own template and code, not from any source. It follows one sourced idea: Hamel says you "can use an LLM to help with this step" (axial coding), and he suggests having your agent "cluster the data and choose a diverse initial sample". ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/)) The accept-or-reject loop below is sourced. The FAQ says: "Start by annotating at least 30 traces yourself before reviewing suggestions from an agent." It then says to "let it search the remaining traces for likely instances of the failures you described", and to "Accept or reject its suggestions and keep iterating until you reach theoretical saturation". (resources.md fact 70a.) The prompt, the parser and the agreement code are the content team's own. You still write the model call that sends `build_prompt(...)` output to a model and passes the reply to `parse_tag`. Part 7b's judge gave a verdict on one dimension; this tagger gives one label from a list, so the checks are per tag.

**The loop (accept or reject).**

1. You write the taxonomy by hand from about 30 or more traces (section 3.18). That is the hard part, and it stays with you.
2. The tagger only **suggests** a tag for each remaining trajectory. It does not decide.
3. You read a sample of its suggestions, about 20, and mark each one accepted or rejected. A rejected tag gives you the human tag.
4. Count agreement per tag with `agreement`. Trust the tagger's counts only for tags with good agreement.
5. If you change the taxonomy, re-tag everything (see the re-tag rule below).

**What each important part does**

- `PROMPT` gives the fixed taxonomy plus `other` and asks for exactly one tag and nothing else. A free-form answer is hard to count. (Content team's design.)
- `parse_tag` is strict. It tidies case, spaces and end punctuation, then needs an exact match with your list or `other`. Anything else becomes `other`, and the second value it returns (`True`) says the parser had to map it. So a tag the model made up (`search loop`) or a format slip (`Tag: blind retry`) can never enter your counts as a new category. (Content team's design.)
- `agreement` takes the hand tags and the tagger's raw replies for the runs you checked by hand. It returns, for each tag, `(how many the human gave, how many of those the tagger also gave)`, the overall number of matches, the `other` share for the tagger and for you, and how many replies the parser had to map. Per-tag recall is the second number over the first.
- You can also reuse `calibrate()` from Part 7 for one tag at a time. Map each pair to `("fail" if human == tag else "pass", "fail" if tagger == tag else "pass")`. Its TPR is then the per-tag recall, and its TNR is the share of other runs the tagger correctly left out. ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/) for TPR and TNR)
- `needs_retag` is true when the taxonomy stored with a tag is not the current one.

**Failure modes (content team's view)**

| Failure | How to spot it | What to do |
|---|---|---|
| **Invented tags** | The `mapped` count from `agreement` is above 0. | The parser already maps them to `other`. A high or rising count means the prompt is unclear. If one invented tag keeps coming back, read those runs. It may be a real category that is missing from your taxonomy. |
| **Over-use of `other`** | The tagger's `other` share is well above yours (the lab drill: 0.30 against 0.15). | Read the runs it called `other`, starting with those that do not match your `other`. Sharpen the tag definitions in the prompt, or add a tag if a new pattern is there. |
| **Tag drift between batches** | The same kind of run gets a different tag in batch 2 than in batch 1, or the share of one tag jumps for no reason. | Keep the prompt text and the taxonomy fixed within a count. Keep your hand-checked runs as an anchor set and tag them again with every batch. If agreement on the anchor set drops, stop and look before you add up the new batch. |
| **A tag the tagger never finds** | Agreement 0 for a tag that you used, and those runs show up as `other`. | The tag definition is probably too vague. Add a one-line definition to the prompt, or merge the tag into another. |
| **Tagging a cascade** | The tag describes the last step, not the first. | Add "label the first thing that went wrong" to the prompt (section 3.17) and check it on your 20 hand-checked runs. Step finding by an LLM is weak (Who&When), so treat the tag as a suggestion. ([Who&When](https://arxiv.org/abs/2505.00212)) |

**Re-tag rule when the taxonomy changes.** Store the taxonomy (or a version number) with every tag. When you add, remove, rename or redefine a tag, `needs_retag` is true: tag **every** run again with the new prompt, not only the new ones. Do not mix counts made under two lists. Then check agreement again on your hand-checked runs, because the prompt changed. (Content team's rule. The reason is that counts are only comparable if one fixed list produced them.)

**Worked output on made-up data** (lab Step 24, 20 hand-checked runs; our arithmetic, verify it in the lab): per-tag agreement `repeated search` 7 of 8, `blind retry` 3 of 5, `bad argument` 2 of 4, `other` 2 of 3; overall 14 of 20; `other` share 0.30 for the tagger against 0.15 by hand; 3 replies mapped to `other` by the parser. Read it this way: `bad argument` is the tag you do not trust yet, and the `other` share is too high.

**What it does not do**

- It does not call a model, and it does not choose one.
- It does not build the taxonomy. A human merges the tags (section 3.18). Clustering by embeddings is still not covered (no source opened).
- With 20 hand-checked runs the per-tag numbers are rough. Hamel's data sizes for judges are in section 3.16. The lab drill checks arithmetic only (lab Step 24).

### Part 8 — a before and after comparison with an error bar (added 2026-11, deepening) (learning prototype)

```python
import math

def paired_ci(before, after):
    # before, after: per-task pass rates (same tasks, same order)
    d = [a - b for b, a in zip(before, after)]
    n = len(d)
    mean = sum(d) / n
    var = sum((x - mean) ** 2 for x in d) / (n - 1)
    se = math.sqrt(var / n)
    return mean, mean - 1.96 * se, mean + 1.96 * se

before = [0.6, 0.4, 0.8, 0.2, 0.6]
after = [0.8, 0.6, 0.8, 0.4, 0.8]
mean, low, high = paired_ci(before, after)
print(f"mean change {mean:+.2f}, 95% CI [{low:+.2f}, {high:+.2f}]")
print("shown" if low > 0 or high < 0 else "not shown: interval contains 0")
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's code. It implements the paired standard error and the 95% interval from the "Adding Error Bars to Evals" paper. Source: [paper (HTML)](https://arxiv.org/html/2411.00640v1)

**What each important part does**

- Each list holds one pass rate per task, already averaged over the K repeats. This avoids the pooled-repeats trap (section 3.19).
- `d` is the per-task difference. `se = sqrt(var / n)` matches the paper's paired formula `sqrt( (1/(n-1)) sum (d_i - d_bar)^2 / n )`.
- `1.96` is the paper's multiplier for a 95% interval.
- By hand, the example gives a mean change of +0.16 and a standard error of 0.04, so about `[+0.08, +0.24]`. (Our arithmetic. Verify it in the lab.)
- The last line applies the rule: if the interval contains 0, say the change is not shown.

**What it does not do**

- Averaging per task handles the K repeats. If your tasks come in related groups, the paper's clustered standard error applies (Section 2.2); this code does not compute it.
- It does not plan sample size. The paper's power formula is in section 3.19.
- With 5 tasks the interval is rough. The paper's advice of at least 1,000 questions is for new benchmarks. State that limit in your report.

### Part 9 — time to first token and tokens per second (added 2026-11, deepening) (learning prototype)

```python
import asyncio, time
from claude_agent_sdk import query, ClaudeAgentOptions, UserMessage, ResultMessage
from claude_agent_sdk.types import StreamEvent

async def timed(prompt):
    opts = ClaudeAgentOptions(include_partial_messages=True,
                              max_turns=15, max_budget_usd=0.50)
    mark, first, ttfts, stream_secs, out = time.monotonic(), None, [], 0.0, None
    async for m in query(prompt=prompt, options=opts):
        now = time.monotonic()
        if isinstance(m, StreamEvent):
            kind = m.event.get("type")
            if kind == "content_block_delta" and first is None:
                first = now
                ttfts.append(round(now - mark, 3))
            elif kind == "message_stop" and first is not None:
                stream_secs += now - first
                first = None
        elif isinstance(m, UserMessage):
            mark = now  # a tool result went back: the next request starts here
        elif isinstance(m, ResultMessage) and m.usage:
            out = m.usage.get("output_tokens")
    tps = out / stream_secs if out and stream_secs else None
    return {"ttft_s": ttfts, "output_tokens_per_sec": tps}

# usage: print(asyncio.run(timed("Summarize this project")))
```

Not run by the content team — you will run and verify it in the lab.

This is the content team's method, not a docs sample. It uses the stream event names from the streaming pages. Source: [streaming-output](https://code.claude.com/docs/en/agent-sdk/streaming-output), [streaming](https://platform.claude.com/docs/en/build-with-claude/streaming)

**What each important part does**

- `include_partial_messages=True` makes the SDK yield `StreamEvent` objects. `m.event` is the raw API event dict.
- `mark` is when the request for the current step went out. At the start it is the time before `query()` runs. After each `UserMessage` (a tool result) it is reset, because the next model request starts then. That reset is our approximation.
- The first `content_block_delta` after `mark` ends the TTFT clock. `message_stop` ends the streaming clock for that step.
- Output tokens come from `ResultMessage.usage`, not from per-step values, which are placeholders.
- `tps` is a run-level average: total output tokens over total streaming seconds.

**What it does not do**

- It sees the main session only, because stream events from subagents are not forwarded.
- It counts the first delta of any kind, including a tool call block, as the first token. Decide whether that suits your question.
- It does not handle a cut-off stream. A missing `message_stop` leaves `first` set, and that step's time is lost.
- Check the numbers against the result's `duration_ms` and `duration_api_ms`.
- `ResultMessage.usage` covers the top-level loop only, and stream events cover the main session only. So with subagents both figures are main-loop figures, and subagent time is missing. Use it for single-agent runs, or read it as the main agent's speed.

### Optional: the DeepEval versions (added 2026-11) (learning prototype)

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

Not run by the content team — you will run and verify it in the lab.

Changed from the DeepEval page: the `actual_output` string is shortened (page: "...at no extra cost."), and this lesson calls `metric.measure()` where the page calls `evaluate(test_cases=[test_case], metrics=[metric])`. ([DeepEval tool correctness](https://deepeval.com/docs/metrics-tool-correctness))

- `tools_called` is what the agent did. `expected_tools` is what you wanted.
- The deterministic score is correct tools divided by total tools called. Here that is one correct out of two called, so expect 0.5. (Our arithmetic from the stated formula.)
- Parameters: `threshold` (default 0.5), `should_consider_ordering` (default False), `should_exact_match` (default False, overrides ordering), `strict_mode` (binary 1 or 0), and `available_tools`, which adds an LLM optimality check where the final score is the minimum of the two. The full Python list, as re-read 2026-12-01: `available_tools`, `threshold` (0.5), `evaluation_params` (default empty list), `include_reason` (default True), `strict_mode` (False), `verbose_mode` (False), `should_consider_ordering` (False), `should_exact_match` (False), `flaky` (False), `system_one_model` (only for `hybrid` or `system_one` eval mode) and `eval_mode` (`llm`, `hybrid`, `system_one`). The page states: "If `available_tools` is not provided, the LLM-based evaluation does not take place." So without `available_tools` the check is deterministic and needs no judge model. (The page's own example calls `evaluate(...)` rather than `metric.measure(...)`.) ([DeepEval tool correctness](https://deepeval.com/docs/metrics-tool-correctness))
- Install: `pip install -U deepeval`, in a new virtual environment. The getting-started page's LLM-as-a-judge example sets `OPENAI_API_KEY` (or another configured LLM), and its FAQ calls OpenAI "only the quickest default path for many examples". The page names no default judge model. ([DeepEval getting started](https://deepeval.com/docs/getting-started))

The multi-turn counterpart:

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

Not run by the content team — you will run and verify it in the lab.

The user asked for two things and the assistant dealt with one. This metric extracts the user's intentions and checks whether the assistant turns satisfied them. It is LLM-judged, so it costs judge tokens, and you should check it against a few hand-labelled cases. ([DeepEval](https://deepeval.com/docs/metrics-conversation-completeness), [evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

Optional Phoenix: `pip install arize-phoenix-evals` (Python 3.11 or newer). The pages name no environment variable for credentials; the `LLM(provider=..., model=...)` object needs credentials for the provider you choose. ([PyPI](https://pypi.org/project/arize-phoenix-evals/), [Phoenix tool-calling eval](https://arize.com/docs/phoenix/evaluation/pre-built-metrics/tool-calling-eval.md), [Phoenix cookbook](https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md))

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

Not run by the content team — you will run and verify it in the lab.

Learning prototype. The fetch tool that read the Phoenix pages rewrites code rather than copying it, so the call shape is consistent across both pages but the exact formatting is not verbatim. The model string is a placeholder because the page's model name was not copied. Pick your own judge model.

**What each part does**

- `LLM(provider=..., model=...)` is the judge model Phoenix will call. This is where the cost comes from.
- `ToolSelectionEvaluator(llm=llm)` is the "was the right tool chosen" judge.
- `input` is the user request. `available_tools` is the tools and their descriptions, as text. `tool_selection` is the tool the agent chose. These are the Python column names; TypeScript uses `availableTools` and `toolSelection`. If your data uses other names, pass an input mapping as the second argument to `evaluate()`.
- The result is a list of scores. Each has a `label` (`"correct"` scores 1.0, `"incorrect"` scores 0.0) and a `score`. Expect `correct 1.0` for the row above. (Our reading, not run.)
- It is an LLM judge. Calibrate it as in section 3.16.

For many rows the cookbook uses a dataframe and both evaluators. These are fragments from the cookbook, not a full program:

```python
from phoenix.evals import LLM, async_evaluate_dataframe
from phoenix.evals.metrics import ToolSelectionEvaluator, ToolInvocationEvaluator

tool_selection_evaluator = ToolSelectionEvaluator(llm=llm)
tool_invocation_evaluator = ToolInvocationEvaluator(llm=llm)
tool_calls_df["available_tools"] = json.dumps(tools)
tool_calls_df["tool_selection"] = tool_calls_df["tool_call"]
tool_call_eval = await async_evaluate_dataframe(
    dataframe=tool_calls_df,
    evaluators=[tool_selection_evaluator, tool_invocation_evaluator],
    concurrency=10)
```

Not run by the content team — you will run and verify it in the lab.

- The evaluators read the dataframe columns by name. The cookbook's setup of the `input` column and its `tool_calls_df` was not fully shown, so build your own dataframe with the same column names.
- `await` needs an async context, such as an `async def` run by `asyncio.run`.
- `concurrency=10` is the cookbook's number of parallel judge calls. More concurrency means more cost at once, so lower it if you hit rate limits.
- The page does not list the input columns of `ToolInvocationEvaluator`. Check its page before you use it.

**The ground-truth check, corrected.** The cookbook's ground-truth function is named `tools_match`. As the fetch tool returned it, its signature said `expected: str`, which is wrong, because the code calls `.get()` on it. `expected` is the dataset example's output dict and `output` is the list of tool names the router step returns. If you write it, use `def tools_match(expected: dict, output: list[str]) -> bool` (a content-team correction of the annotation). Part 3's `router_eval` is a simpler version over the `.jsonl` format. ([Phoenix cookbook](https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md))

---

## 6. Real-world use

The cycle below is the content team's advice, built on the two sources already cited.

**1. Take a baseline.** Run your 9.3 harness over your task set with the recorder on. Save one trajectory file per trial. Record accuracy, reliability, latency, cost and steps per run.

**2. Start each trial clean.** Trials can leak shared state. Anthropic reports a case of Claude reading git history from earlier trials. Each trial should start from a clean environment, or your trajectories mislead you. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**3. Read by hand.** Read at least 10 runs: the failing ones and the most expensive ones. Write a short open-ended note next to each. Then give each run one failure category. ([field guide](https://hamel.dev/blog/posts/field-guide/) for the method; the number 10 is the content team's.)

**4. Check that failures are fair.** Anthropic says failures "should seem fair: it's clear what the agent got wrong and why." If a failure does not seem fair, the task or the grader may be the broken part. A 0% pass rate across many trials "is most often a signal of a broken task, not an incapable agent." ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**5. Count and pick one.** Count the categories. Fix only the largest. Change one thing at a time, or you will not know which change caused the result.

**6. Choose the fix.** Likely fix types (content team's list; topics 8.1 and 11.4 go deeper):

- Tighten a tool description.
- Return less from a tool, so its output takes less context.
- Add a missing tool parameter, so the agent can ask for exactly what it needs.
- Cap `max_turns`.
- Put a rule in the system prompt.

**7. Measure again.** Rerun the harness with the same task set and the same repeat count. Fill a table like this one with your own measured numbers.

| Measure | Before | After |
|---|---|---|
| Accuracy (pass rate, with counts) | | |
| Reliability (pass^k) | | |
| Latency | | |
| Cost estimate (USD) | | |
| Tokens per run | | |
| Steps per run | | |

Report a rise in cost or a drop in accuracy honestly. A fix that saves steps but breaks two tasks is not a fix.

**Getting cost and tokens right**

- `total_cost_usd` is a "client-side estimate, not authoritative billing data". Use it for development insight and rough budgeting. So compare tokens and steps as well as dollars. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- `ResultMessage.usage` has the keys `input_tokens`, `output_tokens`, `cache_creation_input_tokens` and `cache_read_input_tokens`. It covers only the top-level loop. Subagent tokens are excluded. For a multi-agent system such as Project 1, use `model_usage` for whole-tree accounting. `total_cost_usd` does include subagents. The Part 1 recorder stores both `usage` and `model_usage`. In the before-and-after table, report tokens from `model_usage` (whole tree) next to `usage` (main loop only), or a subagent fix will look like a saving that never happened. ([python reference](https://code.claude.com/docs/en/agent-sdk/python), [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- Per-step usage needs two cautions. Parallel tool calls in one turn share the same `message_id` and report identical usage, so deduplicate by id or you count twice. And per-step `output_tokens` on assistant messages is a placeholder, so read output tokens from the result message. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**Other ways to capture a trajectory**

- **Hooks.** A hook is your own code that the SDK runs at a set point. `PreToolUse` runs before a tool runs. `PostToolUse` runs after it returns, and the docs list "Audit outputs" as its use. Hooks run in your process and do not consume context. `PreCompact` can "Archive full transcript before summarizing", which keeps the history that compaction would shorten. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))
- **OpenTelemetry traces.** Optional and in beta. You enable them with `CLAUDE_CODE_ENABLE_TELEMETRY=1`, `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1` and `OTEL_TRACES_EXPORTER`. A **span** is one timed unit of work in a trace. The spans are `claude_code.interaction`, `claude_code.llm_request`, `claude_code.tool` and `claude_code.hook`. Span names and attributes "may change between releases". Topic 9.5 covers tracing in full. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

**Security**

- Trajectories can contain prompts, file contents and command output. In OpenTelemetry, tool input and output content is redacted unless you set `OTEL_LOG_TOOL_DETAILS=1` or `OTEL_LOG_TOOL_CONTENT=1`. Leave those unset unless your pipeline is approved to store that data. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- Content team's advice: treat your own `.jsonl` files the same way. Redact secrets before saving, and do not commit trajectory files to a repository.

### Using the added checks in a real system (added 2026-11)

The workflow below is the content team's advice, built on the Anthropic, Langfuse and Phoenix pages.

1. **Start with code-only checks** over your recorded `.jsonl`: required tool called, forbidden tool not called, argument within limit, step budget, repeated identical call. Add an LLM judge only for what code cannot decide.
2. **Turn each real failure into a check.** When you find a bad run in your error analysis, add its dataset item and write the broken property as a code check. ([Langfuse](https://langfuse.com/resources/engineering/ai-agent-evaluation))
3. **Build a small labelled router set.** Each row has a user request, the expected tool and the expected key arguments. Include negative cases. Report selection accuracy and argument accuracy separately.
4. **Script the multi-turn runs first.** Use a fixed list of user turns. Move to a simulated user later, with fixed persona text. Score per session. Keep `max_turns`. Report pass^k.
5. **Prove the change with the 9.3 harness.** Do not report an LLM-judge score change without checking judge agreement on a few hand-labelled cases.
6. **Treat libraries as optional.** The lesson can be finished with the standard library only.

Cost: the code-only checks add no API calls. LLM-judged evaluators and simulated users add calls for every case. Add that to your budget.

Security is unchanged: session transcripts hold more content than single runs, so the redaction advice above applies to every turn.

### Using the depth material in a real system (added 2026-11, deepening)

The workflow below is the content team's advice, built on the Anthropic, Hamel Husain and tau-bench pages cited in section 3.

**For Project 1 (a multi-agent system):**

1. **Record the whole tree.** Use Part 5 (tag every step with its owner). Part 1 already stores `parent` (the `parent_tool_use_id`) on each row and `model_usage` in the summary; add an `agent` field from Part 5's spawn map. Record the Agent call's `subagent_type` and `prompt`.
2. **Report two totals.** Show the parent-only cost and the whole-tree cost side by side, so hidden subagent waste is visible. `model_usage` is split by model, not by agent, so it separates agents only if each subagent runs on a different model. Otherwise count steps per owner and report tokens as parent-only against whole tree. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
3. **Watch the caps and the partial marks.** `Concurrent subagent limit reached`, `Budget limit reached` and a result marked partial are all trajectory signals. Count them per run. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**For conversations:**

1. Start with scripted turns (Part 6). Add a simulated user only when the scripted run is stable.
2. Run the same scenario several times and report pass^k. Log the simulator's rows with `role: simulated_user`.
3. For regressions on real chats, replay real prefixes (N-1 testing) as an alternative. ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/))
4. If you use a trajectory judge, hand-label about 50 trajectories, report TPR and TNR (Part 7), and trust it only where both are high. Keep a held-out set. ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/))

**For finding what to fix:**

1. Annotate the earliest failure in each failing run. Count by tool or by stage. Use a transition matrix if you have named stages. ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/))
2. When the pile is too big to read, sample about 100 traces, let an LLM propose tags, merge them by hand, tag everything, spot-check 20, and re-count after each fix.
3. Treat an LLM's guess at the failing step as a hint only. ([Who&When](https://arxiv.org/abs/2505.00212))

**For proving the fix:**

1. Same tasks, same K, before and after. Per-task pass rates, paired difference, mean change and 95% interval (Part 8).
2. If the interval contains 0, report "not shown". With 5 to 10 tasks, expect a wide interval and say so.
3. Do the same for steps per run and tokens per run, using per-task means.
4. Report TTFT and output tokens per second (Part 9) only if latency is part of your claim. They are measured by your own clock, so cross-check with `duration_ms`.

**Cost.** The simulated user is a second model call for every user turn, so a conversation costs roughly twice as much per turn as the agent alone (content team's estimate). The judge and the LLM tagger add calls for every trajectory. tau-bench and tau2-bench run many model calls. Cap every loop.

**Security.** Subagent rows hold prompts and tool results too. Redact them the same way. Simulated-user scenarios should contain no real customer data.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A good path is not one fixed path.** "It's often better to grade what the agent produced, not the path it took." Strict path rules fail valid runs. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Reading by hand does not scale.** You can read 10 or 20 runs carefully, not 10,000. The code rules cover the rest, but they find only what you told them to look for. (Content team's view.)
- **Cost numbers are estimates.** `total_cost_usd` is not billing data, and it can be `None`. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- **`usage` misses subagents.** It covers only the top-level loop. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- **The format can break.** The SDK is a 0.x package, so message fields may change. Pin the version. ([PyPI](https://pypi.org/project/claude-agent-sdk/))
- **Stored trajectories are sensitive data.** ([observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **Small samples mislead.** One run proves little, so a before-and-after claim needs enough repeats to see the spread. (Content team's advice.)

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Your own JSONL recorder (this lesson) | Full control, no backend, readable in any editor. | You write and maintain the analysis yourself. | Emerging |
| `PostToolUse` hook | Records tool calls without touching the message loop, and uses no context. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop)) | Sees tool calls only after they run, so you still need the message stream for the run summary. (Content team's view, not from the docs.) | Emerging |
| OpenTelemetry traces | Standard spans that tracing tools can display. ([observability](https://code.claude.com/docs/en/agent-sdk/observability)) | Beta. Needs an OTLP collector. Span names may change. Content is redacted by default. | Experimental (beta) |
| Outcome-only grading | Simple, and it allows any valid path. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)) | Cannot see waste, and cannot explain a failure. | Established |

**When not to use trajectory analysis**

- When you have no outcome checks yet. Write pass criteria and graders first (9.1 to 9.3). Without them you cannot say whether a path was wrong, or whether your fix helped.
- As a strict pass or fail gate on the exact sequence of tools. Use it to investigate, not to forbid valid routes. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- When you are not allowed to store the data the agent handles. Record only metrics (counts, turns, tokens) and leave content out. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

### Limits and trade-offs of tool-call, router and multi-turn evals (added 2026-11)

**Limits**

- **Sequence checks are brittle.** Anthropic warns against requiring "a sequence of tool calls in the right order". Use required, forbidden and limit checks instead. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **A tool-call check cannot see a good alternative route.** A valid agent may use a different tool than you expected. Review misses by hand before you call them errors. (Content team's view.)
- **LLM judges add cost and error.** `ToolSelectionEvaluator` costs judge tokens. Calibrate any judge against human experts. ([Phoenix tool-calling eval](https://arize.com/docs/phoenix/evaluation/pre-built-metrics/tool-calling-eval.md), [evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Simulated users add variance.** A second LLM plays the user, so two runs of one test differ. Scripted turns remove that variance but test fewer conversations. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- **Library APIs change fast.** Every vendor API here is vendor-specific. The DeepEval and Phoenix code was returned by a fetch tool that paraphrases. The Phoenix `ToolSelectionEvaluator` call shape (imports, `LLM(provider=..., model=...)`, input columns `input`, `available_tools`, `tool_selection`, labels `correct` and `incorrect`) is consistent across two Phoenix pages but not verbatim, so re-check it on the pages. (resources.md, section 8.)
- **Not covered:** Braintrust tool-call evals. No usable source was found for them. (Driving a multi-turn session, subagent attribution and tau-bench are now covered in sections 3.13 to 3.20.)

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Plain Python over your `.jsonl` (this lesson) | Free, deterministic, no vendor. | You write it yourself. | Emerging |
| Langfuse code evaluators | The same checks as scores on traces and sessions. ([Langfuse](https://langfuse.com/resources/engineering/ai-agent-evaluation)) | Needs a Langfuse setup. Its `ctx` types are Langfuse-specific. | Emerging |
| DeepEval `ToolCorrectnessMetric` | Ready-made expected-versus-called score. ([DeepEval](https://deepeval.com/docs/metrics-tool-correctness)) | Another dependency. Some options need an LLM judge (the getting-started example sets `OPENAI_API_KEY` or another configured LLM). | Emerging |
| Phoenix evaluators | Router selection and invocation evaluators over exported traces. ([Phoenix cookbook](https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md)) | Needs Python 3.11 or newer and a judge model for the LLM-judged ones. | Emerging |
| Outcome-only grading | Simple. Allows any valid path. | Cannot see wrong tool choices that still reach the right result. | Established |

**When not to use them**

- When you have no labelled expected tools. A router eval needs expected answers. Without them you are asking a judge to guess. Build the small labelled set first.
- When valid paths are many and hard to list. Grade the outcome instead. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))
- When your agent has one tool. There is no routing choice to score.
- When you cannot afford judge calls and have no code-decidable property. Fall back to reading transcripts.

### Limits and trade-offs of the depth material (added 2026-11, deepening)

**Limits**

- **Subagent attribution is partly unverified.** The match of `parent_tool_use_id` to the `Agent` call's `id` is the content team's reading. `agent_id` exists only in TypeScript. Stream events do not carry subagent output. Check on a real run. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [streaming-output](https://code.claude.com/docs/en/agent-sdk/streaming-output))
- **Multi-turn cost fields are partly unverified.** The cost-tracking page says `total_cost_usd` and `model_usage` are running totals (take the last value) and `usage` is per turn, main loop only, for streaming input mode. Not verified: that a `ClaudeSDKClient` session is that mode, what `num_turns` does, and whether `max_turns` is per turn or per session. Confirm in the lab. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))
- **Simulated users add cost and variance, and can be wrong themselves.** They also depend on the model you pick. tau-bench's `verify` and `reflection` strategies add a second check of the simulator's reply, which suggests (content team's reading) that a first reply can be unsatisfactory. ([tau-bench repo](https://github.com/sierra-research/tau-bench))
- **tau-bench tasks are old.** The README says "The tasks in this repo are not updated" and points to tau2-bench, which needs Python `>=3.12, <3.14`. ([tau-bench repo](https://github.com/sierra-research/tau-bench), [tau2-bench](https://github.com/sierra-research/tau2-bench))
- **A trajectory judge has no official recipe.** Only general judge guidance exists. Calibration costs hand labelling (Hamel suggests at least 50 passes and 50 fails when debugging a judge). ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/))
- **Step attribution by LLM is weak.** Who&When reports 14.2% accuracy at pinpointing failure steps for the best method. Only the abstract was read. ([Who&When](https://arxiv.org/abs/2505.00212))
- **Embedding-based clustering is not covered.** No official source was opened. Only LLM-assisted grouping is cited.
- **An LLM tagger is a suggestion engine.** It can invent tags, over-use `other`, drift between batches and tag the last failure instead of the first. Part 7c maps unknown tags to `other`, measures agreement on about 20 hand-checked runs and re-tags when the taxonomy changes. No official source gives a tagger recipe; the template is the content team's own.
- **Small task sets give wide intervals.** The error-bars paper suggests at least 1,000 questions for new evals. A lab with 5 to 10 tasks cannot reach that. The 1.96 multiplier is the paper's. The formulas were read through a summarising tool and should be re-checked against the paper. ([paper](https://arxiv.org/html/2411.00640v1))
- **Self-measured TTFT is approximate.** It is the content team's method, not an Anthropic helper. Stream events cover the main session only, and a cut-off stream can lack `content_block_stop` and `message_delta`. ([streaming-output](https://code.claude.com/docs/en/agent-sdk/streaming-output))

**Alternatives**

| Alternative | What it gives you | Trade-off | Maturity |
|---|---|---|---|
| Scripted user turns (Part 6) | Same input every run | Fewer conversations tested | Emerging |
| N-1 testing (replay real prefixes) | Real conversation prefixes. Hamel says it "often works better". ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/)) | Needs real logs. Tests only the last turn. | Emerging |
| tau-bench or tau2-bench | Ready simulated users and state grading ([repo](https://github.com/sierra-research/tau-bench)) | Many model calls, fixed domains (airline, retail, and more in tau2) | Emerging |
| OpenTelemetry subagent spans (`claude_code.tool` and others) | Standard spans ([observability](https://code.claude.com/docs/en/agent-sdk/observability)) | Beta, names may change | Experimental (beta) |
| Packaged judges (DeepEval, Phoenix) | Ready judge | No calibration help on either page | Emerging |

**When not to use them**

- Do not build a simulated user before scripted turns work and are stable.
- Do not use an LLM judge for anything code can decide.
- Do not report a before and after change without an interval. If the interval contains 0, say the change is not shown.
- Do not trust one LLM's answer to "which step failed" without a human check.

---

## 8. Common mistakes

**1. Looking only at the final answer**

- *How to spot it:* your report has pass rates but no step counts, and you cannot say why a failing run failed.
- *How to fix it:* record every trial and read the transcripts. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**2. Blaming the last step**

- *How to spot it:* your failure note describes only what the agent did just before it stopped.
- *How to fix it:* walk back to the earliest step where the run went off course, and label that. (Content team's advice.)

**3. Deciding what "wasteful" means after reading**

- *How to spot it:* your rules change from run to run, and two readers disagree.
- *How to fix it:* write checkable rules first, as in section 3.5. (Content team's advice.)

**4. Failing runs for taking an unexpected but valid path**

- *How to spot it:* trials fail the path check while their outcome is correct.
- *How to fix it:* grade the outcome. Keep path rules as findings to investigate. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**5. Comparing one run before with one run after**

- *How to spot it:* the claim is "it took 12 steps, now it takes 7", from two runs.
- *How to fix it:* same task set, same repeat count, before and after, through the 9.3 harness. Report pass^k if users need it to work every time. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**6. Changing several things at once**

- *How to spot it:* the numbers moved and you cannot say which change moved them.
- *How to fix it:* fix the largest category only, with one change, then measure. (Content team's advice.)

**7. Double counting tokens**

- *How to spot it:* your per-step token total is far above the total in the result message.
- *How to fix it:* deduplicate by `message_id`, and read output tokens from the result message. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**8. Treating the cost estimate as exact, or `None` as zero**

- *How to spot it:* a cost column full of `0`, or a claim of exact savings in dollars.
- *How to fix it:* treat `None` as "unknown" (content team's advice). Report tokens and steps next to dollars, because the cost is a client-side estimate. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**9. Missing subagent tokens**

- *How to spot it:* token totals from `usage` look too low for a multi-agent run, and do not fit `total_cost_usd`.
- *How to fix it:* use `model_usage` for whole-tree accounting. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**10. No `try` / `except` around the stream**

- *How to spot it:* the recorder crashes on the run that hit `max_turns`. Those are the runs you most need.
- *How to fix it:* wrap the loop, and record the error text as its own line. ([agent-loop](https://code.claude.com/docs/en/agent-sdk/agent-loop))

**11. Trials that share state**

- *How to spot it:* later trials take fewer steps than earlier ones for no reason, or find answers left behind by earlier trials.
- *How to fix it:* start each trial from a clean environment. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**12. Reading a 0% pass rate as "the agent cannot do it"**

- *How to spot it:* every trial of one task fails, and the trajectories look reasonable.
- *How to fix it:* check the task and the grader first. A 0% rate "is most often a signal of a broken task, not an incapable agent." ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**13. Saving secrets in trajectory files**

- *How to spot it:* search your `.jsonl` files for a key, a token or personal data, and find one. Or the files appear in your repository.
- *How to fix it:* redact before saving, shorten tool results, and keep the files out of version control. In OpenTelemetry, leave the content-logging variables unset. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

**14. Using the `console` exporter through the SDK**

- *How to spot it:* `OTEL_TRACES_EXPORTER` is set to `console` in an SDK program.
- *How to fix it:* the docs say not to use the `console` exporter through the SDK. Use `otlp`. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

**15. Requiring an exact sequence of tool calls (added 2026-11)**

- *How to spot it:* good runs fail the tool check, and the outcome is correct.
- *How to fix it:* keep required, forbidden and limit checks only. Grade what the agent produced. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**16. Blending selection errors and argument errors (added 2026-11)**

- *How to spot it:* one "tool accuracy" number, and you cannot say whether to fix the tool description or the argument rules.
- *How to fix it:* report selection and argument accuracy separately. Count arguments only where the tool was right. ([Phoenix cookbook](https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md))

**17. A router test set with only positive cases (added 2026-11)**

- *How to spot it:* every row expects a tool, and the agent never gets tested on when to stay quiet.
- *How to fix it:* add rows where no tool, or a different tool, is correct. This catches overtriggering. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**18. Scoring a conversation by its last turn only (added 2026-11)**

- *How to spot it:* a conversation passes though the agent forgot the user's goal in the middle, or took many turns.
- *How to fix it:* add per-turn checks and a session score. Track context retention, goal drift and turns-to-resolution. ([Langfuse](https://langfuse.com/resources/engineering/ai-agent-evaluation))

**19. Trusting an LLM judge you have not checked (added 2026-11)**

- *How to spot it:* a judge score rose after your change, but nobody read the cases behind it.
- *How to fix it:* hand-label a few cases, compare the judge to them, and give the judge an "Unknown" option. ([evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**20. Starting a simulated user before scripted turns work (added 2026-11)**

- *How to spot it:* results differ between runs and you cannot tell whether the agent or the simulated user changed.
- *How to fix it:* script the user turns first. Add a simulated user later with fixed persona text. (Content team's advice.)

**21. Recording only the parent agent (added 2026-11, deepening)**

- *How to spot it:* the parent trajectory looks short and cheap, yet `total_cost_usd` is far above what the parent steps explain, or the token totals in `usage` are far below the totals in `model_usage`. Both are token counts, and the cost-tracking page says `model_usage` includes subagents while `usage` does not.
- *How to fix it:* record messages with `parent_tool_use_id` too, group steps by owner, and report tokens as parent-only (`usage`) against whole tree (`model_usage`). ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**22. Matching only the name `"Agent"` (added 2026-11, deepening)**

- *How to spot it:* on an older Claude Code version your spawn map is empty, but subagent messages exist.
- *How to fix it:* match both `"Task"` and `"Agent"`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**23. Using `break` inside `receive_response()` (added 2026-11, deepening)**

- *How to spot it:* asyncio cleanup warnings or errors after a multi-turn run.
- *How to fix it:* let the loop drain to the `ResultMessage`. ([python reference](https://code.claude.com/docs/en/agent-sdk/python))

**24. Summing per-turn cost without checking it (added 2026-11, deepening)**

- *How to spot it:* your session total is much larger than the last turn's `total_cost_usd`.
- *How to fix it:* `total_cost_usd` and `model_usage` are running totals for the call, so read the latest result instead of summing. `usage` is per turn and main loop only, so sum it if you need a session figure. The page says this for streaming input mode. Confirm it on two turns of your own session, because it is not verified that `ClaudeSDKClient` is that mode. ([cost-tracking](https://code.claude.com/docs/en/agent-sdk/cost-tracking))

**25. A simulated user with no cap or no stop rule (added 2026-11, deepening)**

- *How to spot it:* conversations run to the limit, or the bill is larger than planned.
- *How to fix it:* set a hard maximum of user turns and a stop token, and cap the agent with `max_turns` and `max_budget_usd`. (Content team's advice.)

**26. Trusting a judge without TPR and TNR (added 2026-11, deepening)**

- *How to spot it:* a trajectory judge is used on a dimension, and no one has compared it with human labels, or only TPR was checked.
- *How to fix it:* label a set by hand, keep a held-out part, report both rates, and add an "unknown" option. ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/), [evals article](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents))

**27. Labelling the last failure instead of the first (added 2026-11, deepening)**

- *How to spot it:* your taxonomy is full of "gave a wrong final answer" and has few specific causes.
- *How to fix it:* annotate the first upstream failure. ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/))

**28. Pooling all repeats into one standard error (added 2026-11, deepening)**

- *How to spot it:* you divide by K times N and report a very narrow interval.
- *How to fix it:* average per task first, then use the paired difference over tasks. ([paper](https://arxiv.org/html/2411.00640v1))

**29. Claiming a win when the interval contains 0 (added 2026-11, deepening)**

- *How to spot it:* the mean change is positive, but the 95% interval runs below 0.
- *How to fix it:* write "the change is not shown". Add tasks or repeats if you need an answer.

**30. Reading an `async_launched` result as the subagent's output (added 2026-12, deepening)**

- *How to spot it:* the "subagent result" in your trajectory is a short launch receipt, the subagent looks like it did almost nothing, and its real steps and report sit later in the file.
- *How to fix it:* log the `status` of each Agent tool result, treat `async_launched` as a receipt, read the report from a later turn, and group by `parent_tool_use_id` rather than by position. If you need the result in the same turn, ask Claude in the prompt to wait for the subagent. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**31. Trusting an LLM tagger's counts unchecked (added 2026-11, deepening)**

- *How to spot it:* the failure counts come from a tagger, nobody compared a sample with hand tags, and `other` is a large share. Or counts from two taxonomy versions sit in one table.
- *How to fix it:* parse strictly (unknown tag becomes `other`), compare about 20 hand-checked runs per tag (Part 7c), compare the `other` share with yours, and re-tag everything when the taxonomy changes. ([evals FAQ](https://hamel.dev/blog/posts/evals-faq/) for using an LLM in axial coding; the checks are the content team's.)

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. What is the difference between a trajectory and an outcome? Give one example of a run where the outcome passes but the trajectory still shows a problem, and say which SDK message types and block fields you would record to see it.
2. You have 30 recorded trajectories and an accuracy of 70%. Describe, step by step, how you get from that pile of files to one fix. Then say exactly what you rerun and what you report to prove the fix worked, and why one run before and one run after is not enough.
3. Anthropic says "it's often better to grade what the agent produced, not the path it took." So why analyse the path at all? Give one path rule you would use only to investigate, and explain what could go wrong if you made it a pass or fail check.
4. (added 2026-11) Explain the difference between a selection error and an invocation error. Describe a small router test set for your Project 1, including a negative case. Say how you would score it with code only, and why you would report two numbers.
5. (added 2026-11) Your agent passes every single-turn test but users complain about long conversations. Say what you would measure per turn and per session, why you would script the user turns before using a simulated user, and what you would check before trusting an LLM judge score.
6. (added 2026-11, deepening) Project 1 has a lead agent and subagents. Explain how you would record the whole tree. Say which message field tells you whose step it is, which part of that rule is unverified, and why a parent-only trajectory and `ResultMessage.usage` can both mislead you.
7. (added 2026-11, deepening) Describe how you would run a multi-turn trial with a simulated user: the client you use, the loop, the stop rules, and what you log so you can tell a user mistake from an agent mistake. Then say which cost field you would not trust until you tested it.
8. (added 2026-11, deepening) You built an LLM judge that reads trajectories. Explain TPR and TNR with an example, how many labelled examples you would gather and why you keep a held-out set, and why you would not use the judge's "failing step" answer as proof.
9. (added 2026-11, deepening) After your fix, the mean pass rate rose by 0.12 across 6 tasks, and the 95% interval is [-0.05, +0.29]. Say what you report, why you averaged per task first, and what you would do to reach a firmer answer.
10. (added 2026-11, deepening) You have 3,000 failing trajectories and a hand-built taxonomy of four tags. Describe how you would use an LLM tagger: what the prompt contains, what the parser does with an unknown tag, how you measure agreement with your hand tags, and what you do about `other` and about a taxonomy change.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Demystifying evals for AI agents (Anthropic Engineering) — https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
- How the agent loop works (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/agent-loop
- Track cost and usage (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/cost-tracking
- Python SDK reference (message and block types) — https://code.claude.com/docs/en/agent-sdk/python
- Observability with OpenTelemetry (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/observability
- A Field Guide to Rapidly Improving AI Products (Hamel Husain) — https://hamel.dev/blog/posts/field-guide/
- claude-agent-sdk on PyPI — https://pypi.org/project/claude-agent-sdk/

Added 2026-11 (tool-call, router and multi-turn evals):

- AI agent evaluation (Langfuse) — https://langfuse.com/resources/engineering/ai-agent-evaluation
- Evaluate an agent (Arize Phoenix cookbook) — https://www.arize.com/docs/phoenix/cookbook/evaluation/evaluate-an-agent.md
- Tool calling eval (Phoenix) — https://arize.com/docs/phoenix/evaluation/pre-built-metrics/tool-calling-eval.md
- Tool correctness metric (DeepEval) — https://deepeval.com/docs/metrics-tool-correctness
- Conversation completeness metric (DeepEval) — https://deepeval.com/docs/metrics-conversation-completeness
- DeepEval getting started — https://deepeval.com/docs/getting-started
- arize-phoenix-evals on PyPI — https://pypi.org/project/arize-phoenix-evals/

Added 2026-11 (depth additions, deepening):

- Subagents in the SDK — https://code.claude.com/docs/en/agent-sdk/subagents
- Custom tools (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/custom-tools
- Stream responses in real-time (Agent SDK) — https://code.claude.com/docs/en/agent-sdk/streaming-output
- Streaming Messages (Claude API) — https://platform.claude.com/docs/en/build-with-claude/streaming
- LLM Evals FAQ (Hamel Husain) — https://hamel.dev/blog/posts/evals-faq/
- tau-bench paper — https://arxiv.org/abs/2406.12045 and https://arxiv.org/html/2406.12045
- tau-bench repo — https://github.com/sierra-research/tau-bench
- tau2-bench repo — https://github.com/sierra-research/tau2-bench
- Adding Error Bars to Evals (Anthropic) — https://arxiv.org/abs/2411.00640 and https://arxiv.org/html/2411.00640v1
- Who&When (failure attribution in multi-agent systems) — https://arxiv.org/abs/2505.00212

**Check in the lab before relying on it**

- The example code was adapted from the docs and has not been run.
- No official Anthropic page defines "trajectory analysis" or the wasteful-path rules. The rules in section 3.5 and the cycle in section 6 are the content team's advice.
- (updated 2026-11, deepening) `parent_tool_use_id` is now covered in section 3.13 and Part 5. Still unverified: that it equals the `Agent` call's `id` in Python. Python `agent_id` is not mentioned on the pages opened.
- (updated 2026-12-01) Multi-turn cost: the cost-tracking page documents running totals for `total_cost_usd` and `model_usage` in streaming input mode. Still unverified: that `ClaudeSDKClient` is that mode, `num_turns`, and `max_turns` per turn or per session. The Python key spelling inside `model_usage` is not shown on the page, so print one entry. The wait cap for background subagents in a single-shot run is on a page that was not opened.
- No model ID is set in the examples: the SDK default applies. (resources.md does list model IDs taken from the streaming page, for example `claude-sonnet-5-5`; pick one from that list for a cheap simulated user or judge. The page recommends none.)
- Check whether your Project 1 agents use the Agent SDK.
- The install command and the `ANTHROPIC_API_KEY` statement rely on the PyPI page and the 6.1 lesson, not on the quickstart page.
- (added 2026-11) The Anthropic conversational-agent YAML, the DeepEval examples and the Phoenix pages were read as summaries. Re-check the paraphrased code and the example shape on the pages.
- (added 2026-11; updated 2026-12) Phoenix credential variables and DeepEval `ToolCall` fields beyond `name` are not in resources.md.
- (added 2026-11) Parts 3 and 4 are the content team's own code.
- (added 2026-11, deepening) Parts 4b, 5 to 9, 7b and the Phoenix example are not run. Part 6 passes its limits as `ClaudeSDKClient(options=ClaudeAgentOptions(max_turns=15, max_budget_usd=0.50))`, which follows the constructor signature and the `options=` examples on the Python reference.
- (added 2026-12, deepening) Not verified: the exact position of the `status` value inside an Agent tool result's `ToolResultBlock.content`. The docs show the content layout (a list of dicts with `text`, or a str) and an `agentId:` text trailer, but not where `status` sits, so Part 5 matches the joined text and falls back to `"unknown"`; whether `max_turns` and `max_budget_usd` count per user turn or across a whole `ClaudeSDKClient` session; the Phoenix `ToolInvocationEvaluator` input columns. The Phoenix pages were read through a fetch tool that rewrites code, so the `ToolSelectionEvaluator` example is not verbatim.
- (added 2026-11, deepening) Not verified: per-turn versus cumulative `total_cost_usd` and `num_turns` on a reused `ClaudeSDKClient` (the Python reference was read only to character 100,000 of 165,705).
- (added 2026-11, deepening) Not verified: Who&When beyond its abstract; tau-bench `--num-trials`, key env var names, and anything about pass^k in tau2-bench; embedding-based clustering of trajectories; any official recipe for a trajectory-level judge.
- (added 2026-11, deepening) The error-bars formulas were read from the HTML version through a summarising tool. Re-check them against the PDF before printing them in a report. The Hamel FAQ was read in parts.
- (added 2026-11, deepening) Not covered: Braintrust tool-call evals (no usable source).
- (added 2026-11, deepening) Part 7c is the content team's own template and is not run. The accept-or-reject loop is sourced from the Hamel FAQ (resources.md fact 70a: annotate at least 30 traces, let the agent search the rest, accept or reject its suggestions). The FAQ page was read only to character 100,000 of 156,681, and those sentences were within it. The tagger prompt, parser and agreement code are the content team's own.
- (added 2026-12, deepening) The recorder's `parent`, `model_usage` and `result` fields are not run. The shape inside `model_usage` is not in resources.md. The fallback starter (lab Step 25) uses SDK custom-tool helpers. They are now sourced in resources.md facts 70b and 70c and sample K: the `@tool(name, description, input_schema)` decorator, the handler return shape `{"content": [{"type": "text", "text": ...}]}` with optional `is_error`, `create_sdk_mcp_server(name, version, tools)`, `ClaudeAgentOptions(mcp_servers=..., allowed_tools=..., system_prompt=...)` and the `mcp__{server}__{tool}` naming rule ([custom tools](https://code.claude.com/docs/en/agent-sdk/custom-tools), [python reference](https://code.claude.com/docs/en/agent-sdk/python)). The Step 25 code itself is in lab.md; compare it with sample K in resources.md before you run it. (Updated 2026-12, deepening.) Two sourced rules apply to that fallback agent. First, `allowed_tools` only pre-approves tools and does not remove built-ins; availability is set with `tools`, and `tools=[]` removes all built-ins so Claude can use only your MCP tools (resources.md fact 70e; the page shows `tools: []` in a table, not in a code sample, and the Python reference spells the option `tools`). Without `tools=[]`, calls to built-ins add steps and permission denials to your baseline. Second, tool search is on by default and defers SDK MCP tools, so a `ToolSearch` call may appear in your trajectory that you did not write (resources.md fact 70d). Count it separately or leave it out of the step budget, the same way before and after (section 3.6). ([custom tools](https://code.claude.com/docs/en/agent-sdk/custom-tools), [python reference](https://code.claude.com/docs/en/agent-sdk/python))
