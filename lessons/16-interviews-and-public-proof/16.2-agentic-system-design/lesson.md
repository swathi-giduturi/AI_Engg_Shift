# 16.2 System design for agentic systems, with the interview notes pulled together

**Outcome:** you can design an agentic system on a whiteboard in 40 minutes and defend each trade-off.

**Maturity:** the interview format (clarify, design, deep dive, trade-offs) and the workflow patterns are **Established**. Multi-agent design, effort-scaling rules and LLM-judge evaluation are **Emerging**: the guidance comes from vendor write-ups and changes quickly. The numbers quoted in this lesson (4x, 15x, 90.2%) are one vendor's measurements on one task type, made with older models (Claude Opus 4 and Claude Sonnet 4). Treat them as historical results, not current benchmarks. (Maturity and version notes from this topic's `resources.md`, sections 4 and 6.)

**Cost note:** this topic needs no install, no API key and no money. The work is a design on a whiteboard or on paper. (added 2026-11, deepening) The code samples in section 4 are for reading. Lab Part B runs offline versions of them (no API key, no money). The two samples that call the API (4.6 caching and 4.11 memory tool) are not run in the lab. Prices, limits and model names in the added material were read on 2026-11-27 and change often. Re-check them before you quote them in an interview.

**Maturity of the added areas (added 2026-11, deepening):** Established: prompt caching, Batch, rate limits and retry handling, OAuth-based MCP authorization, container isolation, load shedding and retry budgets. Emerging: Agent SDK hosting patterns and `SessionStore`, Claude Managed Agents (beta), server-side fallback (beta), Contextual Retrieval numbers (vendor-measured), memory tool design. Experimental: the OpenTelemetry GenAI agent conventions (status "Development") and Claude Code trace spans (beta). (`resources.md`, section 6.) Everything marked "content team's advice" in the added material is not stated by any page.

**Source quality note:** most facts below come from three Anthropic engineering articles (the maintainer). The interview framework comes from one community article (KDnuggets), which is lower trust. Each claim says which it is.

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." The first word is "design". A system design interview tests exactly that: can you choose the shape of a system before any code exists?
- **R9** — "Document patterns and mentor engineers on effective agentic development practices." Defending a trade-off aloud is the spoken form of documenting a pattern. If you can explain why you chose a design to an interviewer, you can explain it to an engineer you mentor.

**In real systems**

Every agentic system starts as a sketch and a set of choices. The choices are expensive to get wrong. Anthropic states the cost plainly: "Agentic systems often trade latency and cost for better task performance." and "The autonomous nature of agents means higher costs, and the potential for compounding errors." ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

So the skill is not drawing the biggest diagram. The skill is finding "the simplest solution possible" and adding complexity only when it is needed. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

This lesson also pulls your earlier notes into one page (section 6), so that you walk into the interview with one cheat sheet and not sixteen modules of notes.

---

## 2. Prerequisites

You need one earlier topic.

- **15.4 Enterprise architecture for agentic systems: reference patterns, quality requirements, decision records.** You must have a written reference architecture and decision records that use evidence from your three projects. A **decision record** is a short document that states one design decision, the options considered and why one was chosen. In this lesson you will use those records as spoken evidence.

15.4 itself sits on top of the three projects (7.x, 12.x and 14.x). This lesson assumes you built them. Each time you defend a choice, you will point to something you measured or decided there.

Every other term is defined below the first time it is used.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a system design interview is

A **system design interview** is a timed conversation. The interviewer gives you a loose problem, such as "design a support triage agent". You ask questions, draw a design, and explain your choices. There is no single right answer. You are scored on your reasoning.

For this topic the time is 40 minutes and the tool is a whiteboard or paper.

### 3.2 Workflow or agent: the first choice

Anthropic separates two kinds of agentic system. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

- A **workflow** orchestrates LLMs and tools through "predefined code paths". Your code decides the steps.
- An **agent** lets the LLM dynamically direct its own process and tool use. The model decides the steps.

Both are built from the same block: the **augmented LLM**. This is an LLM enhanced with retrieval, tools and memory. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

When do you pick which? ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

- Workflows suit well-defined tasks.
- Agents suit open-ended problems, where the number of steps cannot be predicted or hardcoded, and where you can trust the model's decisions.

### 3.3 The five workflow patterns

These are the named shapes you can draw. One line each. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

| Pattern | What it is |
|---|---|
| **Prompt chaining** | Sequential LLM steps, with optional programmatic checks between them. |
| **Routing** | Classify an input and send it to a specialised follow-up task or model. |
| **Parallelization** | Run subtasks at once (called **sectioning**), or run the same task several times (called **voting**). |
| **Orchestrator-workers** | A central LLM decides the subtasks at runtime, delegates them, and combines the results. |
| **Evaluator-optimizer** | One LLM generates, another critiques, in a refinement loop. |

In an interview, name the pattern when you draw it. It shows you know the vocabulary, and it lets the interviewer follow you quickly.

### 3.4 The cost of autonomy

More autonomy costs more tokens. Anthropic's measurements on its research system: agents use about 4 times the tokens of chat, and multi-agent systems about 15 times. The value of the task must justify this. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

A **multi-agent system** is a system in which several agents work on one task. In Anthropic's research system, a lead agent plans and spawns **subagents** (helper agents) that search in parallel, each with its own context window. This is the orchestrator-workers pattern. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

What did the extra tokens buy? A Claude Opus 4 lead with Claude Sonnet 4 subagents beat single-agent Opus 4 by 90.2% on Anthropic's internal research evaluation. It was strongest on **breadth-first queries**: questions with several independent directions to explore. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system)) Remember that this is one vendor, one task type, and older models.

Multi-agent is a poor fit for three kinds of task. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

- Tasks that need shared context across all agents, or that have many dependencies.
- Most coding tasks.
- Low-value tasks, given the token cost.

### 3.5 Context is a budget

**Context engineering** means curating the optimal set of tokens in the model's context. **Context rot** is the name for this effect: recall declines as the context grows. The model has a finite "attention budget". ([effective-context-engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

Four techniques keep the context small. ([effective-context-engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

- **Compaction.** Summarise the conversation near the limit and restart from the summary. Clearing old tool results is a low-risk form of it.
- **Structured note-taking.** The agent writes notes, such as a `NOTES.md` file, outside the context window.
- **Sub-agents** that return condensed summaries, not their whole working history.
- **Just-in-time retrieval.** Keep lightweight references in context, such as file paths, stored queries and web links, and load the content only when needed. A hybrid with retrieval done up front is often best.

Also keep the tools to "a minimal viable set". ([effective-context-engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

### 3.6 Tools are part of the design

The **agent-computer interface (ACI)** is the set of tools the agent uses and how they are described. Anthropic says it deserves as much effort as the main prompt. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

**Poka-yoke** means mistake-proofing. A poka-yoke tool has its arguments changed so that mistakes are harder to make. Anthropic's example: requiring absolute file paths removed a relative-path error in its SWE-bench work. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

### 3.7 The seven-step interview framework

This framework comes from a community article, so treat it as a useful habit, not a standard. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions))

1. **Clarify.** Ask what the system must do and for whom.
2. **Estimate.** Put rough numbers on load and cost.
3. **Sketch the architecture.** Draw the boxes.
4. **Deep dive.** Go into detail on one or two components.
5. **Trade-offs.** State them aloud.
6. **Failure modes and observability.** Say what breaks and how you would see it.
7. **Evolution.** Say how the system changes safely over time.

The article calls skipping Clarify the most reported failure. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions))

### 3.8 One question that drives every defence

**Content team's advice, not from the sources:** for every box you draw, ask yourself "what is the simplest thing that could replace this?" If you cannot say why the simpler thing fails, remove the box. Then back your answer with evidence from your own projects: a number you measured, or a decision record from 15.4.

This question is the working form of Anthropic's rule: find the simplest solution possible and add complexity only when needed. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

### 3.9 Added vocabulary: money, runtime, safety, operations (added 2026-11, deepening)

The first eight parts covered shapes. A senior design also has to answer "what does it cost, what keeps it alive, what keeps it safe, how do you see it". These terms are used in section 4.4 onward. Each is defined here once.

- **MTok** means one million tokens. Prices are quoted in US dollars per MTok, with one price for input tokens and one for output tokens. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **RPM, ITPM, OTPM** are the three rate limits: requests per minute, input tokens per minute, output tokens per minute. They are set per model class. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- **Token bucket** is the algorithm behind the limits. Capacity is "continuously replenished", not reset at fixed intervals. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- **TTFT (time to first token)** is the time from sending the prompt to the first generated token. It matters most when you stream. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))
- **Prompt caching** lets the API reuse a prompt prefix it has seen, at a lower price for the reused part. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **Message Batches API** runs many requests asynchronously at a discount. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- **Durable execution** means code runs "to completion across crashes and outages". After a crash, another worker replays recorded history and resumes where the run stopped. ([Temporal](https://docs.temporal.io/evaluate/why-temporal))
- **Idempotent** (plain meaning, content team's gloss): running an action twice has the same effect as running it once. It matters because the SDK can re-send a request. ([errors](https://platform.claude.com/docs/en/api/errors))
- **Human-in-the-loop** means a person approves or answers at a point in the run. In the Agent SDK this is a callback. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- **Egress** is outbound network traffic from the agent. An **egress allowlist** lets the agent reach only named domains. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **Credential proxy** is a proxy outside the agent's boundary that adds the secret key to outgoing calls, so the agent never sees the key. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **Load shedding** means rejecting some work on purpose when overloaded, in order of how critical the work is. **Graceful degradation** means serving less accurate or less complete answers instead of failing. ([Google SRE](https://sre.google/sre-book/handling-overload/))
- **Span and trace** (OpenTelemetry): a span is one timed step; a trace is the tree of spans for one run. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

**Security, compliance and plumbing terms used later (added 2026-11, deepening).** These are plain-English glosses written by the content team, so you can read sections 4.4 to 4.14 from zero. The pages cited later give the exact rules. Where a page states a fact about the term, the source is shown.

- **OAuth 2.1** is a standard way for a program to get permission to call another service without handling the user's password. Three roles matter. The **client** is the program asking. The **authorization server** is the service that checks who the user is and hands out tokens. The **resource server** is the service that holds the data or tools and accepts the tokens. In MCP over HTTP, the MCP server is the resource server and the MCP client is the client. ([MCP authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization))
- **Access token** is the short proof of permission that the client sends with each call. In MCP it goes in the `Authorization: Bearer` header. ([MCP authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization))
- **Audience** is the server a token was issued for. A server must check that a token was issued for it, and must refuse tokens meant for someone else. ([MCP authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization))
- **PKCE** is a check that stops a stolen authorization code being swapped for a token. The client proves, at the second step, that it is the same client that started the first step. MCP clients must use the `S256` method. ([MCP authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization))
- **RFC 9728 and RFC 8707** are numbered internet standards. RFC 9728 (Protected Resource Metadata) is how an MCP server tells a client which authorization server to use. RFC 8707 defines the `resource` parameter, which the client sends to say which server the token is for. ([MCP authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization))
- **Step-up flow** means the server answers 403 with `insufficient_scope` and a list of scopes, and the client goes back to get a token with more permission. A **scope** is one named permission. ([MCP authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization))
- **Token passthrough** means a server forwards the token it received to another service. The MCP spec forbids it. ([security best practices](https://modelcontextprotocol.io/specification/2025-11-25/basic/security_best_practices))
- **Confused deputy** is when a service with its own power is tricked into using that power for the wrong caller. In the MCP page it is a proxy server with a static client ID that must get per-client consent. ([security best practices](https://modelcontextprotocol.io/specification/2025-11-25/basic/security_best_practices))
- **SSRF** (server-side request forgery) is tricking a server into calling an internal address it should not reach, for example a cloud metadata address. ([security best practices](https://modelcontextprotocol.io/specification/2025-11-25/basic/security_best_practices))
- **Domain fronting** is hiding the real destination of a connection behind an allowed domain name. The secure deployment page says the sandbox runtime does no TLS inspection, so it is possible. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **gVisor and Firecracker** are two isolation technologies named in the secure deployment table. gVisor is a container sandbox. Firecracker is a lightweight virtual machine. The brief gives only the page's ratings (excellent isolation; medium to high and high overhead) and nothing about how they work inside. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **HIPAA, BAA and PHI.** HIPAA is a US law on health data. PHI is protected health information, the data the law covers. A BAA is a business associate agreement, the signed contract a provider needs before handling PHI for you. On the Claude API, HIPAA readiness needs a signed BAA. ([api-and-data-retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))
- **ZDR** (zero data retention) is an arrangement in which the provider does not keep your request and response content. It is requested through sales, per organization. Some features are not eligible. ([api-and-data-retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))
- **SSE** (server-sent events) is a way for a server to push a stream of messages over one HTTP connection. Streaming API responses and Managed Agents events use it. ([errors](https://platform.claude.com/docs/en/api/errors), [managed-agents](https://platform.claude.com/docs/en/managed-agents/overview))
- **JSONL** is a text file with one JSON object per line. The Agent SDK stores each session as JSONL files. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
- **Consistent hashing** is a way to map a key, such as a `sessionId`, to one of many servers so the same key always lands on the same server. The hosting page uses it to pin a session to one container. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

---

## 4. Architecture and execution flow

There are two things to hold in your head: the plan for the 40 minutes, and the default set of boxes you draw.

### 4.1 The 40-minute plan

```mermaid
flowchart LR
    A["Clarify<br/>about 5 min"] --> B["Estimate<br/>about 5 min"]
    B --> C["Sketch<br/>about 10 min"]
    C --> D["Deep dive<br/>about 10 min"]
    D --> E["Trade-offs, failures,<br/>evaluation, evolution<br/>about 10 min"]
```

**Where these times come from.** The split is the content team's suggestion. It is not documented anywhere. The community article gives the seven steps but no times per step. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions)) One other pointer exists, from web search snippets only (the pages were not opened): for a 45-minute interview, about 5 to 7 minutes on clarifying the task and the agent's scope, and 7 to 8 minutes on safety, evaluation and failure modes. Treat that as a hint, not a fact. (Search summary of https://www.datainterview.com/courses/ai-agent-system-design/playbook-framework, as recorded in `resources.md`.)

### 4.2 The default architecture to sketch

The community article names eight layers to draw by default. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions))

```mermaid
flowchart TD
    IN["1. Input layer"] --> SAFE["2. Safety and PII layer"]
    SAFE --> ORCH["3. Orchestrator<br/>(workflow or agent)"]
    ORCH --> RET["4. Retrieval"]
    ORCH --> MODEL["5. Model"]
    RET --> MODEL
    MODEL --> GUARD["6. Post-LLM guardrails"]
    GUARD --> STREAM["7. Response streaming"]
    OBS["8. Observability"] -.watches.- ORCH
    OBS -.watches.- MODEL
    OBS -.watches.- GUARD
```

The article lists the layers. The arrows are the content team's reading of that list. **PII** means personally identifiable information: data that identifies a person. A **guardrail** is a check that blocks or changes unsafe input or output.

This is a starting point, not a rule. Draw it, then remove what the problem does not need.

### 4.3 Step by step: what you do in each block

**Clarify (about 5 minutes)**

1. Ask who the users are and what one finished task looks like.
2. Ask what the system may do without a person, and what needs approval.
3. Ask for the limits: speed, cost, and which data is sensitive.
4. Decide aloud whether the task is well-defined (a workflow fits) or open-ended (an agent may fit). ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

**Estimate (about 5 minutes)**

5. Estimate the items the community article lists: tokens per second, context window size, embedding volume, cost per call, and peak QPS. **QPS** means queries per second. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions))
6. Use simple round numbers and say each assumption aloud. (Content team's advice.)
7. Apply the multipliers: about 4x the tokens of chat for an agent, about 15x for multi-agent. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system)) Say that they are one vendor's historical numbers.

**Sketch (about 10 minutes)**

8. Draw the simplest design first. Often that is one of the five workflow patterns. Name it. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))
9. Add an agent only where the steps cannot be predicted. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))
10. Give every agent a stopping condition, such as a maximum number of iterations. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

**Deep dive (about 10 minutes)**

11. Pick one or two components and go deep. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions)) Good choices are the tools (section 3.6), the context plan (section 3.5), or state and recovery.
12. For state, say this: agents are stateful and errors compound, so resume from checkpoints and do not restart from the beginning. Combine retry logic with letting the model adapt. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system)) A **checkpoint** is a saved point in a run that the system can continue from.

**Trade-offs, failures, evaluation, evolution (about 10 minutes)**

13. State trade-offs aloud. Treat cost and latency as first-class constraints. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions))
14. Name the failure modes and say how you would detect each: hallucination, prompt injection, provider outages, embedding drift, and multi-tenant isolation. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions)) These terms are defined in section 6.
15. State the evaluation plan. Start small, with about 20 real queries. Evaluate the end state, not the exact path. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))
16. State how the system evolves: A/B prompt tests, evaluation gates before release, and gradual model migration. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions)) An **A/B test** sends part of the traffic to a new version and compares results. An **evaluation gate** blocks a release that scores below a set level.

### 4.4 A fuller production architecture (added 2026-11, deepening)

The eight-layer default in 4.2 has no state store, no queue, no tool gateway and no secrets handling. A senior interviewer will ask for them. This diagram is the content team's composition of facts from the Agent SDK hosting and secure deployment pages. The pages do not publish this exact picture.

```mermaid
flowchart TD
    U["User or system"] --> GW["Gateway: authentication<br/>(agent gets pre-authenticated requests)"]
    GW --> Q["Queue or task store"]
    Q --> RUN["Agent container<br/>(one session = one subprocess)"]
    RUN --> STORE["Session store<br/>(transcripts survive restarts)"]
    RUN --> HITL["Approval callback<br/>(person decides)"]
    RUN --> PROXY["Credential and egress proxy<br/>(injects keys, allowlist, logs)"]
    PROXY --> MODEL["Model API"]
    PROXY --> TOOLS["Tools and MCP servers"]
    RUN --> MEM["Memory store"]
    OBS["OpenTelemetry traces,<br/>metrics, logs"] -.watches.- RUN
    OBS -.watches.- PROXY
```

Facts behind the boxes:

1. Put authentication at a gateway in front of the agent container. Keep tool credentials out of the agent's environment and route outbound calls through a proxy that injects keys. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
2. The Agent SDK `query()` spawns a `claude` CLI subprocess that owns a shell, a working directory and JSONL session files. One session is one subprocess. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))
3. Three kinds of agent state live on the container's filesystem by default, and none of them survive a container restart, a scale-down or a move to a different node: (a) session transcripts, in `~/.claude/projects/` (or under `CLAUDE_CONFIG_DIR`); (b) `CLAUDE.md` memory files, at `~/.claude/CLAUDE.md` (user tier) and in the session's working directory (project tier); (c) working-directory artifacts, the files the agent writes in the session's working directory. A `SessionStore` adapter persists transcripts only. The page's advice for the other two: "Memory files and other working-directory artifacts need their own storage strategy, such as a mounted volume or an object-store sync." So draw the state-store box as two stores: a session store for transcripts, and a volume or object store for memory files and artifacts. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

The queue box is the content team's addition. The pages do not describe a queue for the Agent SDK. Say why you add it: it holds work while limits recover (see 4.5) and it lets you shed work by priority (see 4.12).

### 4.5 Money and latency estimation in detail (added 2026-11, deepening)

Section 4.3 said to estimate tokens. Now put money and limits on the board.

**The formula.** Cost of one request = input tokens x input price + output tokens x output price. Tool use adds tokens: the `tools` parameter (names, descriptions, schemas), `tool_use` blocks and `tool_result` blocks all count, plus a per-model tool-use system prompt (286 tokens on Claude Sonnet 5.5 for `auto` or `none`). ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**Prices read on 2026-11-27, USD per MTok, input / output** ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)):

| Model | Input | Output |
|---|---|---|
| Claude Opus 5.5 | $4 | $20 |
| Claude Opus 5 | $5 | $25 |
| Claude Sonnet 5.5 | $2 | $10 |
| Claude Sonnet 5 | $2 | $10 |
| Claude Sonnet 4.6 | $3 | $15 |
| Claude Haiku 5.5 | $0.10 (prompts up to 100,000 tokens), $0.50 above | $0.50 (up to 100,000), $2.50 above |
| Claude Haiku 4.5 | $1 | $5 |
| Fable 5.2 | $8 | $40 |

The page says the $2 / $10 price for Sonnet 5 is now standard and the planned rise to $3 / $15 on 2026-09-01 "will not occur". Prices change. Say the date you read them.

**Size gotchas**

- Claude 4.7 and later models use a newer tokenizer that "produces approximately 30% more tokens for the same text". The same prompt costs more tokens on a newer model. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- Claude 4.6 and later (except Haiku 5.5) include the full 1M-token window at standard pricing. Haiku 5.5 is priced by prompt length, and the length counts cache reads and writes. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- Server tools cost extra. Web search is $10 per 1,000 searches plus tokens. Web fetch has no extra charge beyond tokens (cap it with `max_content_tokens`). Code execution is free with web search or web fetch, else billed by container time: 1,550 free hours per organization per month, then $0.05 per hour per container. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- For web fetch budgeting: an average 10 kB page is about 2,500 tokens, a 100 kB documentation page about 25,000, a 500 kB PDF about 125,000. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**Hosting cost.** Anthropic token cost "typically dominates container infrastructure cost by an order of magnitude or more". A minimal container is roughly $0.05 per hour, while one long agent session "can spend dollars in tokens". Start each agent at 1 GiB RAM, 5 GiB disk and 1 CPU. Agents per host = (host RAM minus overhead) divided by the per-session RAM ceiling. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

**Rate limits and throughput**

- Limits are RPM, ITPM and OTPM per model class. Standard Sonnet 5.5 limits: Start tier 4,000 RPM / 2,000,000 ITPM / 400,000 OTPM; Build tier 10,000 / 5,000,000 / 1,000,000; Scale tier 13,000 / 10,000,000 / 2,000,000. Monthly spend caps: Start $500, Build $1,000, Scale $200,000. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- Because of the token bucket, a short burst can trip a limit even if the per-minute average is under it. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- `input_tokens` and `cache_creation_input_tokens` count toward ITPM. `cache_read_input_tokens` do not. The page's example: 2,000,000 ITPM with an 80 percent cache hit rate processes about 10,000,000 total input tokens a minute. OTPM counts actual output tokens, not `max_tokens`. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- Headers to read: `retry-after`, `anthropic-ratelimit-requests-*`, `anthropic-ratelimit-tokens-*`, `anthropic-ratelimit-input-tokens-*`, `anthropic-ratelimit-output-tokens-*` (each with `limit`, `remaining`, `reset`; reset values are RFC 3339 times). `anthropic-workspace-id` shows which workspace a request counted against. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- **Two 429s to tell apart.** Spend cap reached: `error.details.error_code` is `enforced_spend_limit_reached` and there is NO `retry-after` header. Retries fail until 00:00 UTC on the first day of next month. Ramp limit: `error_code` is `ramp_limit_exceeded`, a cap on how fast usage may grow. Raise traffic by at most one step per minute. A spend limit you set yourself returns HTTP 400 `invalid_request_error`. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))
- (added 2026-11, deepening) **Full handling of `ramp_limit_exceeded`.** The page says: "Wait at least the number of seconds in the `retry-after` header before retrying." Then "Hold your traffic at a level where requests succeed, then increase it by at most one step per minute." And "Start scheduled or bulk jobs at a low rate and spread requests evenly, rather than sending everything at once." Input and output tokens are counted separately for ramp limits. Tokens read from the cache do not count toward a ramp limit, but uncached input tokens and tokens written to the cache do. A burst of requests within a few seconds can count as a sharp increase. The Message Batches API is not subject to ramp limits. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) The spend-cap 429 is different: it has no `retry-after`, so there is nothing to wait for.

**Throughput check (content team's arithmetic).** At 10,000 uncached input tokens per run and a 2,000,000 ITPM limit, the cap is about 200 runs a minute, before output and request limits. Check RPM, ITPM and OTPM and use the most restrictive. Cache reads do not count toward ITPM, which is why caching raises throughput. (`resources.md`, section 7.)

**Latency.** The docs name the levers: choose a faster model (Claude Haiku 5.5 is called the fastest, with `output_config: {"effort": "low"}` as its speed and cost control), shorten the prompt and output, set `max_tokens`, and stream. Fast mode gives "up to 2.5x higher output tokens per second at premium pricing" (Opus 5.5 fast mode is $8 / $40 per MTok) and is not available with the Batch API. ([reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**What could not be verified:** the latency page gives no TTFT or tokens-per-second numbers. So do not invent a latency budget with figures. In the interview say: "I would measure TTFT and total time per stage on the real model, then set the budget from that." Name the stages (retrieve, model call, each tool call, guardrail) and give each a limit once measured.

Learning prototype: a small estimator. Prices are the ones above. The cache-read multipliers come from the pricing page (0.05 on Sonnet 5.5 and Opus 5.5, 0.1 on most others, used here for Haiku 5.5). Cache-write cost is ignored.

```python
# per MTok: (input, output, cache_read_multiplier)  read 2026-11-27; re-check
PRICES = {
    "sonnet-5.5": (2.00, 10.00, 0.05),
    "opus-5.5": (4.00, 20.00, 0.05),
    "haiku-5.5": (0.10, 0.50, 0.10),  # valid for prompts up to 100,000 tokens
}

def run_cost(model, input_tokens, output_tokens, cache_read_tokens=0):
    """USD for one run. input_tokens = uncached input only."""
    p_in, p_out, read_mult = PRICES[model]
    cost = input_tokens * p_in / 1e6
    cost += cache_read_tokens * p_in * read_mult / 1e6
    cost += output_tokens * p_out / 1e6
    return cost

# Worked check against resources.md: 50,000 in + 5,000 out on Sonnet 5.5
print(round(run_cost("sonnet-5.5", 50_000, 5_000), 3))            # 0.15
# 10,000 uncached + 40,000 cache reads + 5,000 out
print(round(run_cost("sonnet-5.5", 10_000, 5_000, 40_000), 3))    # 0.074
```

Not run by the content team — you will run and verify it in the lab.

Offline samples were run by the code checker on 2026-11-27 and matched (see code-check.md); the live API samples were not run.

Explanation. `run_cost` is the formula in code. The first check is the 50,000 / 5,000 example ($0.10 input plus $0.05 output). The second moves 40,000 input tokens to cache reads at $0.10 per MTok: input becomes $0.024, so the total is $0.074 with output. (Prices: [pricing](https://platform.claude.com/docs/en/about-claude/pricing); arithmetic by the content team.) The expected prints are the content team's hand arithmetic, not run output.

### 4.6 Cost levers: caching, batch, tiering, budgets (added 2026-11, deepening)

Four levers. Name the lever, the mechanism and the catch.

**Lever 1: prompt caching.** ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

1. Two modes. Automatic: one top-level `cache_control` field, and the breakpoint moves forward as the conversation grows. Explicit: `cache_control` on individual content blocks.
2. The only type is `"ephemeral"`. Default life is 5 minutes, refreshed free on each hit. `"ttl": "1h"` gives one hour.
3. Price multipliers on the base input price: 5-minute write 1.25x, 1-hour write 2x, read 0.1x on most models (0.05x on Opus 5.5 and Sonnet 5.5; 0.025x on Fable 5.2 / 5.1 and Mythos 5.2 / 5.1). Break-even: the 5-minute cache pays off after one read, the 1-hour cache after two reads. The multipliers stack with the Batch discount and data residency.
4. Limits. Up to 4 explicit breakpoints (automatic uses one). Lookback is 20 blocks from each breakpoint. Minimum cacheable prompt is 512 tokens on Sonnet 5.5, Opus 5.5 and Haiku 5.5, and 1,024 on Sonnet 5. A shorter prompt runs uncached with no error, so check the usage fields.
5. Order is `tools`, then `system`, then `messages`. A change at one level invalidates that level and everything after it. Changing tool definitions invalidates all three.
6. Usage fields: `cache_creation_input_tokens`, `cache_read_input_tokens`, `input_tokens` (only the tokens after the last breakpoint).

Design consequence (derived by the content team from point 5): keep tool definitions and the system prompt stable and put anything that changes per request at the end.

Learning prototype, from the official sample (the `client` line is added so it can run):

```python
import anthropic

client = anthropic.Anthropic()
response = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=1024,
    cache_control={"type": "ephemeral"},
    system="You are an AI assistant tasked with analyzing literary works. Your goal is to provide insightful commentary on themes, characters, and writing style.",
    messages=[
        {
            "role": "user",
            "content": "Analyze the major themes in 'Pride and Prejudice'.",
        }
    ],
)
print(response.usage.model_dump_json())
```

Not run by the content team. Not run in the lab. If you run it, it needs ANTHROPIC_API_KEY and makes a paid call (output at most 1,024 x $20 / 1e6, about $0.02 on claude-opus-5-5 at the prices read on 2026-11-27).

Explanation. The top-level `cache_control` turns on automatic caching. `response.usage` shows the three fields from point 6. This short system prompt is far below the minimum cacheable size, so expect no caching here. That is the "no error, runs uncached" case. In the lab, check the fields. (Reading from the stated minimums, content team's inference.)

**Lever 2: Message Batches.** ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing), [rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

- 50 percent discount on input and output tokens. Up to 100,000 requests or 256 MB per batch. Most batches finish within 1 hour. A batch expires if not done in 24 hours. Results are available 29 days after creation.
- Each request needs a unique `custom_id` matching `^[a-zA-Z0-9_-]{1,64}$` and a `params` object.
- Not supported inside a batch: `stream: true`, `speed` (fast mode), `fallbacks`, `max_tokens: 0`. Batches are scoped to a workspace.
- Batch plus cache: batches can take longer than 5 minutes, so the page suggests the 1-hour cache for shared context. Discounts and multipliers combine.
- Batch is not Zero-Data-Retention eligible (29-day retention). Build tier batch limits: 2,000 RPM, 300,000 batch requests in the queue, 100,000 per batch. The Batch API is not subject to ramp limits.
- Use it for work nobody waits for: offline evals, nightly re-triage, backfills. Not for the live reply to a waiting user. (Content team's judgement.)

**Lever 3: model tiering.** The pricing page advice is "Choose Haiku for simple tasks, Sonnet for most production workloads, and Opus for the most complex reasoning". The input price gap is $0.10 (Haiku 5.5) vs $2 (Sonnet 5.5) vs $4 (Opus 5.5) per MTok. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) This is routing (3.3) applied to cost. The catch from section 5 still holds: a wrong route sends a hard case down the cheap path.

**Lever 4: budgets.** ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting), [rate-limits](https://platform.claude.com/docs/en/api/rate-limits), [reduce-latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency))

- `max_tokens` is a hard cap. Output is cut off mid-sentence when it is reached.
- `maxTurns` / `max_turns` in the Agent SDK. The hosting page says there is "No top-level session timeout", so bound turns. Each subagent can have its own `maxTurns` in `AgentDefinition`.
- Workspace-level limits. An organization limit of 40,000 ITPM can be split by capping one workspace at 30,000.
- A **cost circuit breaker** is the content team's suggestion, not a product feature: count tokens per tenant per day in your own store and refuse or downgrade when over budget. The docs only give organization and workspace limits and a ramp limit that can itself return 429 (`ramp_limit_exceeded`).

### 4.7 Runtime architecture: state, queues, durability, timeouts (added 2026-11, deepening)

**Four session patterns** in the Agent SDK. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

| Pattern | How it works |
|---|---|
| Ephemeral | One container per task. The task comes in via `TASK_PROMPT`. |
| Long-running | A container holds many sessions. TypeScript has `streamInput()`, `startup()`, `prewarm()`. Python has `ClaudeSDKClient`. |
| Hybrid | Ephemeral containers hydrate with `resume: sessionId` plus a `sessionStore`. The store is required. |
| Multi-agent container | Several agents in one container. |

To scale the long-running pattern, pin each session to one container with consistent hashing on `sessionId`. `SessionStore` mirrors transcripts only, not `CLAUDE.md` or working-directory files. A failed mirror write emits `{ type: "system", subtype: "mirror_error" }` and the query continues, so alert on that event. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

**Stage limits.** Ending a task on the turn limit gives a result message with `subtype` `error_max_turns`, and `query()` raises after yielding it. No per-subagent wall-clock deadline exists. `CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS` is only a stall watchdog. Large parallel-subagent fan-outs can hit rate limits, so batch the work. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) So in a design say: turn cap per agent, your own wall-clock timer around each run (content team's advice, since no built-in deadline exists), and fan-out sized to the rate limits in 4.5.

**Choosing a building block** (the Agent SDK overview's own table). ([agent-sdk overview](https://code.claude.com/docs/en/agent-sdk/overview))

| Option | Use when |
|---|---|
| Agent SDK | You embed Claude Code's agent loop in your own Python or TypeScript process. It offers built-in tools, hooks, subagents, MCP, permissions, sessions, skills / commands / memory, plugins. |
| Claude Code CLI | Interactive terminal use. |
| Client SDK | You call the API directly and "write the tool loop yourself", or use the beta tool runner. |
| Managed Agents | Anthropic hosts the agent loop. |

**Claude Managed Agents** (beta, header `managed-agents-2026-04-01`; endpoints `/v1/agents`, `/v1/sessions`, `/v1/environments`). Four concepts: Agent (model, system prompt, tools, MCP servers, skills), Environment (cloud sandbox or self-hosted sandbox), Session (a running instance), Events (messages exchanged, streamed over SSE). It is best for long-running and asynchronous work and supports scheduled deployments. Billing is tokens plus $0.08 per session-hour, counted only while status is `running` (not `idle`, `rescheduling`, `terminated`). There is no Batch discount. It is not eligible for ZDR or HIPAA (self-hosted Managed Agents are the ZDR exception). ([managed-agents](https://platform.claude.com/docs/en/managed-agents/overview), [pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**Claude Code features as design options (added 2026-11, deepening).** The Agent SDK overview lists these built-in features: tools, hooks, subagents, MCP, permissions, sessions, skills / commands / memory and plugins. ([agent-sdk overview](https://code.claude.com/docs/en/agent-sdk/overview)) **The dedicated Agent SDK pages for subagents (`AgentDefinition`), hooks and permissions, and the pages for skills and plugins, were not opened for this lesson.** So the exact `AgentDefinition` fields (other than `maxTurns`), the hook input and output formats, the permission mode names and the skill and plugin file formats are not taught here. Do not quote them from this lesson. What the opened pages do say is below. Each item gets one example and one failure mode, all taken from the opened pages. Items that need unopened pages are marked as gaps. Lab teaching of the features themselves is in these course topics (not sections of this lesson): [4.3 Subagents](../../04-extending-claude-code/4.3-subagents/lesson.md), [4.4 Hooks](../../04-extending-claude-code/4.4-hooks/lesson.md), 4.1 and 4.5 (skills and plugins) and 3.4 and 6.1 (permissions), all under `lessons/`.

| Feature | As a design option (what the opened pages say) | Example | Failure mode |
|---|---|---|---|
| Subagent | Each subagent can have its own `maxTurns` in `AgentDefinition`. Subagent spans nest under the parent's `claude_code.tool` span, so a trace shows them. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting), [observability](https://code.claude.com/docs/en/agent-sdk/observability)) Use one when a side task would flood the main context. (Content team's reading of 3.5 in this lesson.) | In the refund agent (Step 7), give a "policy lookup" subagent a small `maxTurns` so a confused lookup cannot run on. | Three limits. No per-subagent wall-clock deadline exists. `AskUserQuestion` is not available in subagents spawned via the Agent tool, so a subagent cannot ask a person. Large parallel fan-outs can hit rate limits. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting), [user-input](https://code.claude.com/docs/en/agent-sdk/user-input)) |
| Hooks as policy points | `PreToolUse` runs before a tool call. It can return `defer`, so the process can exit and resume later. `PermissionRequest` can send a notice. `PreToolUse` is also how you police calls that run without your `canUseTool` callback. A `claude_code.hook` span records hook runs. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input), [observability](https://code.claude.com/docs/en/agent-sdk/observability)) `PostToolUse` was not described on any opened page. | A `PreToolUse` hook that returns `defer` for the "issue refund" tool, so a slow approver does not hold a container open. | In Python, a dummy `PreToolUse` hook is needed to keep the stream open for `can_use_tool`. Leaving it out is the mistake. The page does not say what the exact symptom is. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input)) |
| Permission modes and rules | Deny rules, the permission mode and allow rules are checked first. `canUseTool` runs only if those do not decide. The event `permission_mode_changed` is part of the audit trail. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input), [observability](https://code.claude.com/docs/en/agent-sdk/observability)) The list of mode names was not read. | Put "never run the refund tool without approval" as a rule, and keep the callback for the cases a rule cannot express. (Content team's example.) | An allow rule can approve a call before your callback sees it. Approve-and-remember writes `.claude/settings.local.json`, which later runs read (content team's reading: that makes it a lasting widening, so review that file). ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input)) |
| Skills, commands, plugins, `CLAUDE.md` (packaging) | The SDK offers "skills / commands / memory" and plugins. `CLAUDE.md` is read from `~/.claude/CLAUDE.md` and the working directory. ([agent-sdk overview](https://code.claude.com/docs/en/agent-sdk/overview), [hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) Gap: no opened page gives skill or plugin file formats. Use the packaging as a way to ship the same instructions to many containers. (Content team's advice.) | In a multi-tenant container set `settingSources: []` (TypeScript) or `setting_sources=[]` (Python) so one tenant's settings do not load for another. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) | Auto memory at `~/.claude/projects/<project>/memory/` loads regardless of `settingSources`. The page lists `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` as part of multi-tenant isolation, so leaving it unset is the gap (content team's reading). ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) |

Headless or CLI use in CI is not covered by any opened page in this brief. Treat it as a gap and see 13.4 for the course's own lesson on it.

**Durable execution.** Temporal's page: after a Worker crash another Worker replays the Event History and "resumes at the line where execution stopped". A Retry Policy is enforced by the Temporal Service. An Activity is the unit that calls an external service, with timeouts, retries with exponential backoff and heartbeats set by configuration. Timers are durable. ([Temporal](https://docs.temporal.io/evaluate/why-temporal)) The page says nothing about the idempotency of Activities. Use it as the design answer to "what if the process dies at step 7 of 10", next to the SDK's own session resume.

**Retries and side effects.** The SDK retries connection errors, timeouts and 408, 409, 429 and 500+ by default, up to 2 retries (3 attempts), following `x-should-retry` and `retry-after`, else exponential backoff from 0.5 to 8 seconds. An error can arrive after a 200 response when streaming over SSE, and the SDK does not retry an error in a stream. ([errors](https://platform.claude.com/docs/en/api/errors)) The Anthropic docs opened for this lesson do not describe an idempotency key for Messages calls. So any tool with a side effect (send an email, issue a refund) must be safe to run twice. That is advice, not a documented feature.

Learning prototype (content team's own design, not from any page): a key per side-effecting step, written before acting.

```python
store = {}  # in production: a database table with a unique key

def run_once(run_id, step, action, *args):
    key = f"{run_id}:{step}"
    if store.get(key, {}).get("state") == "done":
        return store[key]["result"]        # replayed step: do not act again
    store[key] = {"state": "pending"}      # write the key BEFORE acting
    result = action(*args)
    store[key] = {"state": "done", "result": result}
    return result

calls = []
run_once("run-1", 7, calls.append, "refund #42")
run_once("run-1", 7, calls.append, "refund #42")   # replay
print(calls)   # ['refund #42']
```

Not run by the content team — you will run and verify it in the lab.

Offline samples were run by the code checker on 2026-11-27 and matched (see code-check.md); the live API samples were not run.

Explanation. The key is run ID plus step number, so a replayed or retried step finds its own record. A `pending` record with no `done` means a crash happened mid-action. This prototype does not solve that case. A real system would check the outside world before repeating, or pass the key to a downstream system that can honour it. (Content team's caution.) The demo should print one entry, not two.

### 4.8 Human-in-the-loop design (added 2026-11, deepening)

**Mechanism.** The Agent SDK fires a `canUseTool` (TypeScript) or `can_use_tool` (Python) callback when a tool needs approval, or when Claude calls `AskUserQuestion`. Execution pauses until your callback returns, and it "can stay pending indefinitely". The callback receives the tool name, the input and a context object (TypeScript options carry `signal` and `suggestions`). Return `{ behavior: "allow", updatedInput }` or `PermissionResultAllow(updated_input=...)` to allow. Return `{ behavior: "deny", message }` or `PermissionResultDeny(message=...)` to deny. The deny message is shown to Claude. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**Six response options.** Approve; approve with changes (modified input); approve and remember (echo a `suggestions` entry with destination `localSettings` back in `updatedPermissions`, which writes `.claude/settings.local.json`); reject; suggest an alternative (deny with guidance); redirect via streaming input. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**Slow humans.** If the user may take longer than your process can stay alive, register a `PreToolUse` hook that returns the `defer` decision. The process can exit and resume later from the persisted session. A `PermissionRequest` hook can send Slack, email or push notices. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**Order of checks.** Deny rules, permission mode and allow rules are checked before `canUseTool` runs. Use a `PreToolUse` hook to police calls that run without your callback. In Python, a dummy `PreToolUse` hook is needed to keep the stream open for `can_use_tool`. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**`AskUserQuestion` limits.** 1 to 4 questions per call, 2 to 4 options each, `header` at most 12 characters. It is not available in subagents spawned via the Agent tool. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**Audit trail.** Set end-user identity in `OTEL_RESOURCE_ATTRIBUTES` (for example `enduser.id`, `tenant.id`). Then the events `tool_decision`, `tool_result`, `mcp_server_connection` and `permission_mode_changed` become a per-user audit trail. Log records are prefixed `claude_code.`. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

Learning prototype (official sample; `ask_user` is a stand-in for your own prompt UI; the import path is from the page's longer example):

```python
from claude_agent_sdk.types import PermissionResultAllow, PermissionResultDeny

async def can_use_tool(tool_name, input_data, context):
    print(f"Claude wants to use {tool_name}")
    approved = await ask_user("Allow this action?")

    if approved:
        return PermissionResultAllow(updated_input=input_data)
    return PermissionResultDeny(message="User declined")
```

Lab Step 14 runs an offline stand-in of this callback.

Explanation. The function is passed as the `can_use_tool` option of the SDK client. `ask_user` is not defined here, so this does not run alone. `updated_input` lets you change the input before it runs. The deny message teaches Claude what to do instead. For a design answer: say which actions need a person (money, outbound messages, deletes), which can run alone, and what happens if the person never answers (defer and resume, or time out; the pause is open-ended by default).

### 4.9 Tool and integration layer: MCP boundary, auth, sandbox, egress (added 2026-11, deepening)

**MCP authorization.** Source for this block: the MCP specification, version 2025-11-25. ([authorization](https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization))

- It is OPTIONAL. For HTTP transports, implementations SHOULD follow it. For STDIO transports they SHOULD NOT and should take credentials from the environment.
- Roles: the MCP server is an OAuth 2.1 resource server. The MCP client is an OAuth 2.1 client. A separate authorization server issues tokens.
- Discovery: servers MUST implement OAuth 2.0 Protected Resource Metadata (RFC 9728) with an `authorization_servers` field. An unauthenticated request gets `401` with `WWW-Authenticate: Bearer resource_metadata="..."` (optionally `scope="..."`). Clients can fall back to `/.well-known/oauth-protected-resource`. Clients register by Client ID Metadata Documents (preferred when supported), pre-registration, or Dynamic Client Registration.
- Token rules: clients MUST send the `resource` parameter (RFC 8707) in authorization and token requests. They MUST use PKCE with `S256` and refuse to proceed if `code_challenge_methods_supported` is absent. They MUST send `Authorization: Bearer <access-token>` on every HTTP request and NEVER in the URI query string.
- Servers MUST validate that tokens were issued for them (audience) and MUST NOT accept or pass through any other tokens. Invalid or expired tokens get 401. Insufficient scope gets 403 with `error="insufficient_scope"` and a `scope` list. That starts a step-up flow.

**Token passthrough is "explicitly forbidden".** The risks listed are circumvented security controls, a broken audit trail and trust-boundary problems. If the MCP server calls an upstream API it uses a separate token from the upstream authorization server. ([security_best_practices](https://modelcontextprotocol.io/specification/2025-11-25/basic/security_best_practices))

**Other MCP risks and mitigations** ([security_best_practices](https://modelcontextprotocol.io/specification/2025-11-25/basic/security_best_practices)):

| Risk | Mitigation from the page |
|---|---|
| Confused deputy (proxy with a static client ID) | MUST get per-client consent. |
| SSRF during OAuth discovery | Block private ranges such as `10.0.0.0/8` and `169.254.0.0/16` (cloud metadata). Use an egress proxy such as Smokescreen. |
| Session hijacking | MUST NOT use sessions for authentication. Use non-deterministic session IDs bound to the user, keyed like `<user_id>:<session_id>`. |
| Local server compromise | Show the exact command, sandbox, prefer `stdio`. |
| Scope creep | Small initial scope, escalate through `WWW-Authenticate` challenges, no wildcard scopes. |

**Isolation options** (secure deployment guide). The threat is prompt injection or model error. Use security boundaries, least privilege and defence in depth. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

| Option | Isolation | Overhead |
|---|---|---|
| Sandbox runtime | Good | Very low |
| Docker containers | Setup dependent | Not rated in this brief |
| gVisor | Excellent | Medium to high |
| VMs such as Firecracker | Excellent | High |

The sandbox runtime ([github.com/anthropics/sandbox-runtime](https://github.com/anthropics/sandbox-runtime)) uses `bubblewrap` on Linux and `sandbox-exec` on macOS with a domain-allowlist proxy. Its limits: it shares the host kernel and does no TLS inspection, so domain fronting is possible. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Hardened container flags from the page:** `--cap-drop ALL`, `--security-opt no-new-privileges`, `--read-only`, `--tmpfs /tmp:rw,noexec,nosuid,size=100m`, `--network none`, `--memory 2g`, `--pids-limit 600`, `--user 1000:1000`, workspace mounted `:ro`, and the proxy reached through a mounted Unix socket. Do not mount `~/.ssh`, `~/.aws` or `~/.config`. Read-only code mounts can still expose `.env`, `.git-credentials`, `*.pem` and similar files. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Credential proxy pattern.** Run a proxy outside the agent boundary that injects credentials, enforces a domain allowlist and logs every request. The agent never sees the key. Route with `ANTHROPIC_BASE_URL` (sampling calls only) or `HTTP_PROXY` / `HTTPS_PROXY`. Options named: Envoy with `credential_injector`, mitmproxy, Squid, LiteLLM. Warning: inside the allowlist the agent can still send data to any allowed domain. In a cloud: private subnet with no internet gateway, firewall egress only to the proxy, minimal IAM, traffic logged at the proxy. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**Multi-tenant isolation in one container:** `settingSources: []` (TypeScript) or `setting_sources=[]` (Python), `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, a per-tenant `CLAUDE_CONFIG_DIR`, a per-tenant `cwd` on every `query()`, and per-tenant egress rules at the proxy. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

**In the interview**, say the three boundaries aloud: who may call the agent (gateway auth), what the agent may reach (sandbox plus egress allowlist), and what the agent never holds (keys, kept in the proxy).

### 4.10 RAG design depth (added 2026-11, deepening)

Use this when the design has retrieval. The numbers are from one vendor article, measured on Anthropic's own datasets. Quote them with that caveat. ([contextual-retrieval](https://www.anthropic.com/news/contextual-retrieval))

1. **First question: do you need RAG at all?** If the knowledge base is under 200,000 tokens (about 500 pages), put it all in the prompt instead of building RAG. (Combine with caching, 4.6.)
2. **Chunking.** Chunks are "usually no more than a few hundred tokens". The article's cost example uses 800.
3. **Contextual Retrieval.** Prepend chunk-specific context to each chunk before embedding (Contextual Embeddings) and before building the BM25 index (Contextual BM25). BM25 is a keyword-ranking method. Generating the contexts with prompt caching costs about $1.02 per million document tokens, one time at index time.
4. **Results.** Top-20 retrieval failure rate (1 minus recall@20): 5.7 percent baseline; 3.7 percent with contextual embeddings (35 percent fewer failures); 2.9 percent with contextual embeddings plus contextual BM25 (49 percent fewer); 1.9 percent after adding reranking (67 percent fewer).
5. **Shape of the query path.** Retrieve the top 150, rerank, pass the top 20 to the model. In the article, 20 beat 5 and 10.
6. **Citations.** The API has a Citations feature on `/v1/messages`, eligible for ZDR and HIPAA, and a `search_results` content source. ([api-and-data-retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)) (added 2026-11, deepening) **Gap, stated plainly:** the Citations page (https://platform.claude.com/docs/en/build-with-claude/citations) was not opened in this brief, and no tool to open it was available when this lesson was deepened. So this lesson cannot tell you how citations are enabled on document blocks, which source types are supported, or which fields come back in the response. Do not quote those from this lesson. What is verified is only the eligibility row above. In the interview, say "the API has a citations feature I would read first, and I would still keep a separate attribution step". The research system's separate CitationAgent is the pattern to draw. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**Could not be verified:** access-control (ACL) filtering of retrieved chunks, freshness and re-index strategy, the fusion method for hybrid search (RRF), and chunking beyond the article. No official page was opened for them. So treat them as questions to ask in Clarify, not as facts: "Who may see this chunk? How stale may an answer be?" Then say you would design those after confirming the requirement.

### 4.11 Memory design (added 2026-11, deepening)

**Memory tool.** Declare `{"type": "memory_20250818", "name": "memory"}` in `tools`. The name must be `memory` and there is no input schema. It is client-side: Claude sends `tool_use` requests with a `command`, and your app runs them against storage you control under a `/memories` prefix. Commands: `view` (a directory listing 2 levels deep, or a file with line numbers; optional `view_range`), `create`, `str_replace`, `insert` (after `insert_line`, 0 = top), `delete`, `rename`. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**Errors to return** with `is_error: true` on the `tool_result`: `"The path {path} does not exist. Please provide a valid path."`, `"Error: File {path} already exists"`, and `"No replacement was performed, old_str `{old_str}` did not appear verbatim in {path}."` ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**Safety rules.** Validate every path: `/memories/../../secrets.env` must be rejected. Canonicalise with `pathlib.Path.resolve()` and `relative_to()`. Watch URL-encoded `%2e%2e%2f`. Cap file size and `view` output, expire old files, and strip sensitive data before writing. The API adds a system instruction telling Claude to view `/memories` first and to "ASSUME INTERRUPTION" because context may reset. Python and TypeScript ship `BetaLocalFilesystemMemoryTool` for local testing. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**Memory vs context.** Memory pairs with context editing (clears tool results client-side) and compaction (server-side summary near the window limit). "Memory preserves the information that must survive summarization." The memory tool is ZDR-eligible and HIPAA-eligible because you hold the data. Multisession pattern: an initializer session writes a progress log and feature checklist; later sessions read them first and update them at session end. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**Memory in the Agent SDK is file based.** `CLAUDE.md` files at `~/.claude/CLAUDE.md` (user) and the working directory (project). Auto memory at `~/.claude/projects/<project>/memory/` loads regardless of `settingSources`. Disable it with `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`. ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting))

Learning prototype: the tool entry (official sample; `client` line added) and a path check (content team's code built on the `resolve()` / `relative_to()` advice).

```python
from pathlib import Path
import anthropic

client = anthropic.Anthropic()
message = client.messages.create(
    model="claude-opus-5-5",
    max_tokens=2048,
    messages=[{"role": "user", "content": "Help me respond to this customer service ticket."}],
    tools=[{"type": "memory_20250818", "name": "memory"}],
)

ROOT = Path("/srv/agent/memories").resolve()   # your own storage root

def safe_path(requested: str) -> Path:
    rel = requested.removeprefix("/memories").lstrip("/")
    full = (ROOT / rel).resolve()
    full.relative_to(ROOT)      # raises ValueError if it escapes ROOT
    return full

print(safe_path("/memories/notes.md"))
# safe_path("/memories/../../secrets.env") raises ValueError
```

Not run by the content team. Not run in the lab. If you run it, it needs ANTHROPIC_API_KEY and makes a paid call (output at most 2,048 x $20 / 1e6, about $0.04 on claude-opus-5-5 at the prices read on 2026-11-27, because this sample sets `max_tokens=2048`). The `safe_path` part alone makes no API call.

Explanation. The `tools` entry is all Claude needs. Your app must still write the six command handlers. `safe_path` turns the requested path into a real path and then checks it is still inside `ROOT`. `../` segments are resolved away before the check, so an escape raises `ValueError`. It does not handle URL-encoded input: decode first. For the design answer, say what goes in memory (plan, progress log, decisions), what expires, and what is never written (secrets, personal data).

### 4.12 Reliability: errors, fallback, degraded modes, load shedding (added 2026-11, deepening)

**HTTP errors** ([errors](https://platform.claude.com/docs/en/api/errors)): 400 `invalid_request_error`, 401 `authentication_error`, 402 `billing_error`, 403 `permission_error`, 404 `not_found_error`, 409 `conflict_error`, 413 `request_too_large`, 429 `rate_limit_error`, 500 `api_error`, 504 `timeout_error`, 529 `overloaded_error` ("The API is temporarily overloaded"; it can occur on high traffic across all users). The body has `type`, `error.type`, `error.message` and `request_id`. For long requests use streaming. Log `request_id`.

**Server-side fallback is a refusal fallback.** Beta header `anthropic-beta: server-side-fallback-2026-07-01`, parameter `fallbacks`, simplest value `"default"`. When a safety classifier declines a request, the response is a normal 200 with `stop_reason: "refusal"` and `stop_details.category`. With `fallbacks: "default"` the API retries on the model Anthropic recommends for that category. Where none is recommended, the refusal stands. Claude Haiku 5.5 has no server-side fallback (use SDK middleware or a manual retry). `fallbacks` is rejected inside batches. ([refusals-and-fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)) It is NOT an outage or provider failover. Only the first part of that page was read.

**Load shedding and degradation** ([Google SRE](https://sre.google/sre-book/handling-overload/)):

- Reject work by criticality: `CRITICAL_PLUS`, `CRITICAL`, `SHEDDABLE_PLUS`, `SHEDDABLE`. Batch jobs default to `SHEDDABLE_PLUS`. Use per-customer quotas under global overload.
- Graceful degradation means serving less accurate or less complete answers, for example searching "a small percentage of the candidate set".
- Client-side adaptive throttling tracks `requests` and `accepts` over two minutes with a default multiplier of 2x.

**Retry discipline** (same chapter): at most three attempts per request. Keep a per-client retry budget that continues only while the retry ratio is below 10 percent, which cuts worst-case amplification from about 3X to about 1.1X. Retry only at the layer directly above the failing one. When a large subset of backends is overloaded, do not retry. The page does not mention jittered backoff.

**Degraded-mode menu (content team's advice, not from any page):** cached answer, smaller model, retrieval-only answer with citations, queue for later (Batch), human handoff. Say which one you pick for each failure and why.

| Failure | Degraded mode to offer |
|---|---|
| 429 from your own token bucket | Queue and wait (honour `retry-after`). |
| 429 spend cap reached (no `retry-after`) | Stop calling; hand off to a person; alert. |
| 529 overloaded | Retry within the budget, then smaller model or queue. |
| Refusal | `fallbacks: "default"` or manual retry on another model. |

**Provider fallback and multi-region.** Platforms that serve Claude include the Claude API, Claude Platform on AWS, Claude Models on Google Cloud, Amazon Bedrock and Microsoft Foundry. Bedrock and Google offer global and regional endpoint types, with a 10 percent premium for regional or multi-region endpoints. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) **Not found in the official docs opened:** a cross-provider or cross-region failover recipe for Claude, SLO guidance for LLM agents, and a documented degraded-mode design. If you propose provider failover, say you would test the second model on your eval set first, because tokenizer, tool behaviour and refusal rules differ by model. (Content team's advice.) If you state an SLO, frame it as your own target, such as a success rate and a latency percentile, to be set after you measure.

### 4.13 Observability specifics (added 2026-11, deepening)

**Agent SDK telemetry.** The SDK runs the Claude Code CLI, which has OpenTelemetry built in. Enable it with `CLAUDE_CODE_ENABLE_TELEMETRY=1` plus `OTEL_TRACES_EXPORTER`, `OTEL_METRICS_EXPORTER`, `OTEL_LOGS_EXPORTER` set to `otlp` (do not use `console` through the SDK). Traces are beta and need `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1`. Export intervals default to 60 s for metrics and 5 s for traces and logs. Lower them for short tasks. Export errors fail silently unless `CLAUDE_CODE_OTEL_DIAG_STDERR=1`. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

```text
CLAUDE_CODE_ENABLE_TELEMETRY=1
CLAUDE_CODE_ENHANCED_TELEMETRY_BETA=1
OTEL_TRACES_EXPORTER=otlp
OTEL_METRICS_EXPORTER=otlp
OTEL_LOGS_EXPORTER=otlp
OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
OTEL_EXPORTER_OTLP_ENDPOINT=<collector>
```

These are settings, not a program. (Source: observability page, as listed in `resources.md` section 2.)

**Spans.** `claude_code.interaction` (one agent-loop turn), `claude_code.llm_request` (model, latency, token counts), `claude_code.tool` with children `claude_code.tool.blocked_on_user` and `claude_code.tool.execution`, and `claude_code.hook`. Subagent spans nest under the parent's `claude_code.tool` span. `session.id` is on spans by default. The SDK injects W3C `TRACEPARENT` and `TRACESTATE`, so the agent run joins your application's trace. Spans are beta and "may change". ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

**Content is off by default.** Opt-in flags: `OTEL_LOG_USER_PROMPTS=1`, `OTEL_LOG_TOOL_DETAILS=1`, `OTEL_LOG_TOOL_CONTENT=1` (tool output truncated at 60 KB), `OTEL_LOG_RAW_API_BODIES` (full request and response JSON). Tag agents with `OTEL_SERVICE_NAME` and `OTEL_RESOURCE_ATTRIBUTES` (for example `service.version`, `deployment.environment`). ([observability](https://code.claude.com/docs/en/agent-sdk/observability)) Design choice: leave content off in production unless you have a retention and access policy. The community article's advice agrees in spirit: log model versions and retrieval metadata with prompt hashes, not raw text. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions))

**GenAI semantic conventions (status "Development", so Experimental).** The old opentelemetry.io pages say they moved to https://github.com/open-telemetry/semantic-conventions-genai. Span `create_agent` is named `create_agent {gen_ai.agent.name}` (kind `CLIENT`). The `invoke_agent` / `invoke_workflow` span is named `{gen_ai.operation.name} {gen_ai.agent.name}` (kind `INTERNAL`). There is also a `plan` span. Attributes: `gen_ai.operation.name` (required), `gen_ai.agent.name`, `gen_ai.agent.id`, `gen_ai.conversation.id`, `gen_ai.request.model`, `gen_ai.usage.input_tokens`, `gen_ai.usage.output_tokens`, `gen_ai.response.finish_reasons`. Opt-in content attributes: `gen_ai.input.messages`, `gen_ai.output.messages`, `gen_ai.system_instructions`, `gen_ai.tool.definitions`. Only `error.type`, `server.address` and `server.port` are Stable. ([agent spans](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md))

**Rate-limit monitoring.** The Console Usage page charts hourly maximum uncached ITPM, your limit and the cache rate. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**Online evaluation sampling and alert thresholds: not found.** No opened Anthropic page gives a sampling rate or alert thresholds. What exists is the research-system method: full production tracing, an LLM judge on a rubric, start with about 20 queries. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system)) So in an interview, state a sampling rate and alert levels as your own starting choices, say they are guesses, and say you would tune them from real traffic. Not verified: OTel GenAI metric names, because the metrics file was not opened. Claude API and Managed Agents also have their own OpenTelemetry export (beta, `/v1/organizations/telemetry_destinations`); only a link was seen. ([api-and-data-retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

### 4.14 Data governance and compliance in the design (added 2026-11, deepening)

All from the data retention page unless noted. ([api-and-data-retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention))

- **Retention default.** Conversation content is "not retained by default" on the Claude API. Exceptions: Covered Models (the Fable and Mythos families) require 30-day retention. Stateful features keep data: Batch 29 days, Files until deleted, code execution containers up to 30 days, Managed Agents sessions until you delete them. Flagged content may be kept up to 2 years regardless of arrangement.
- **Arrangements.** Legacy ZDR is requested via sales, per organization. HIPAA readiness needs a signed BAA, is enabled in the Console, is permanent and is enforced per organization. Non-eligible features return `400 invalid_request_error`. Use separate organizations for HIPAA and non-HIPAA work.
- **Eligible:** prompt caching, memory tool, citations, structured outputs (schema cached up to 24 hours; no PHI in schemas). **Not eligible:** Batch, Files, MCP connector, code execution, Managed Agents.
- **Data residency.** `inference_geo: "us"` applies a 1.1x price multiplier on Claude 4.6 and later (older models return 400 if you send the parameter). Default is `"global"`. Rate limits are shared across `inference_geo` values. Bedrock and Google have independent regional pricing. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**Design links.** Tenant isolation settings (4.9), the egress allowlist (4.9), audit events (4.8) and memory expiry (4.11). The deeper treatment belongs to 15.2 (Vertex), 15.3 (compliance) and 15.4 (enterprise architecture). ([hosting](https://code.claude.com/docs/en/agent-sdk/hosting)) A design consequence to say aloud (content team's reading of the lists above): choosing Batch or Managed Agents for a regulated workload removes ZDR and HIPAA eligibility.

---

## 5. Small working example

**The main example is a worked design, not a program.** The topic is design reasoning, so the example is written out the way you would say it. The diagrams are Mermaid drawings, not programs, so there is nothing to run. (added 2026-11, deepening) The short code samples are in section 4.5 to 4.11 (cost estimator, prompt caching, idempotent side effect, approval callback, memory tool and path check). Each is labelled and none has been run. Label for the design itself: **learning prototype**. It shows the method. It is not a production design, and nobody has built or measured it.

**The prompt:** "Design a support triage agent." (This is one of the practice prompts. The others are in section 9.)

Everything marked *assumed* is a made-up round number, said aloud as an assumption. In a real interview you would ask for it or state it the same way.

### Step 1 — Clarify

Questions asked, and the answers assumed for this example:

| Question | Assumed answer |
|---|---|
| What is one finished task? | A ticket gets a category, a priority and a draft reply. |
| What may it do without a person? | Categorise and draft. A person sends the reply. |
| How many tickets? | 2,000 per day, mostly in an 8-hour window. *Assumed.* |
| What data is sensitive? | Customer names and account details. |
| Are most tickets routine? | Yes. A few are unusual and need investigation. *Assumed.* |

**Why this part matters:** the last answer decides the architecture. Routine tickets are a well-defined task, so a workflow fits. Unusual tickets are open-ended, so an agent may fit. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

### Step 2 — Estimate

| Item | Working | Result |
|---|---|---|
| Average load | 2,000 tickets / 8 hours | 250 per hour, about 4 per minute |
| Peak load | 3 times the average. *Assumed.* | about 12 per minute, or 0.2 QPS |
| Plain chat baseline | *Assumed* per ticket | 2,000 tokens |
| Single agent, every ticket | about 4x the baseline | about 8,000 tokens per ticket, 16 million per day |
| Multi-agent, every ticket | about 15x the baseline | about 30,000 tokens per ticket, 60 million per day |

The 4x and 15x multipliers come from Anthropic's research system. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system)) The baseline and the load are assumed.

**Why this part matters:** the estimate already argues against multi-agent for every ticket. Multi-agent is a poor fit for low-value tasks given the token cost. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system)) A routine ticket is a low-value task.

**Money (added 2026-11, deepening).** Prices are from section 4.5, read on 2026-11-27. The input / output split of each total is *assumed*: 75 percent input, 25 percent output.

| Path | Tokens per ticket (input / output) | Model and price | Cost per ticket | Per day, 2,000 tickets |
|---|---|---|---|---|
| Single agent on every ticket | 6,000 / 2,000 | Sonnet 5.5, $2 / $10 | 6,000 x 2 / 1e6 + 2,000 x 10 / 1e6 = $0.012 + $0.020 = $0.032 | about $64 |
| Multi-agent on every ticket | 22,500 / 7,500 | Sonnet 5.5, $2 / $10 | $0.045 + $0.075 = $0.12 | about $240 |
| Routine ticket, plain chat baseline | 1,500 / 500 | Haiku 5.5, $0.10 / $0.50 | $0.00015 + $0.00025 = $0.0004 | about $0.80 if all tickets were routine |

This is the content team's arithmetic from assumed token counts, using the 4x and 15x multipliers. It shows the gap between paths, not a forecast. The routine path also needs retrieval and a check, which are not priced here.

**Throughput check.** Peak is about 12 tickets a minute. Assume a single-agent run makes 10 model calls and 6,000 uncached input tokens in total. That is about 72,000 input tokens and about 120 requests a minute at peak. The Start tier Sonnet 5.5 limits are 4,000 RPM and 2,000,000 ITPM, so both are far from the limit. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) The 10-calls figure is assumed. Say it aloud, and say bursts matter because of the token bucket.

**Latency.** No TTFT numbers are sourced, so state the plan: stream nothing (no customer is watching), measure total time per ticket, and set a limit after measuring. A person sends the reply, so seconds to a minute is likely acceptable. (Content team's judgement from the clarify answers.)

### Step 3 — Sketch, simplest first

```mermaid
flowchart TD
    T["Ticket arrives"] --> P["Safety and PII layer"]
    P --> R{"Router:<br/>classify the ticket"}
    R -->|routine| W["Fixed workflow:<br/>retrieve help article,<br/>draft reply"]
    R -->|unusual| A["Single agent with tools,<br/>maximum iterations set"]
    W --> G["Post-LLM guardrails"]
    A --> G
    G --> H["Person reviews and sends"]
    O["Observability: traces"] -.watches.- R
    O -.watches.- W
    O -.watches.- A
```

**What each important part does, and how to defend it**

- **Safety and PII layer.** It comes from the default architecture. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions)) Tickets hold customer details, so this box stays.
- **Router.** This is the routing pattern: classify an input and send it to a specialised follow-up task or model. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) *Simplest replacement?* Send everything to one agent. *Why that fails:* every ticket then pays the agent's token cost (step 2), and most tickets are routine.
- **Fixed workflow for routine tickets.** This is prompt chaining: retrieve, then draft, with a programmatic check between the steps if needed. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) *Simplest replacement?* A single model call with no retrieval. Say that you would try that first and keep retrieval only if evaluation shows it is needed.
- **Single agent for unusual tickets.** The number of steps cannot be predicted for these, which is the stated condition for using an agent. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) It has a maximum number of iterations as its stopping condition. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) *Simplest replacement?* Send unusual tickets straight to a person. This is a real option. Say that you would compare both on the evaluation set.
- **No multi-agent box.** Say why aloud: the tickets are not breadth-first research with independent directions, and the task value does not justify about 15x tokens. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))
- **Post-LLM guardrails.** From the default architecture. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions))
- **Person reviews and sends.** This is the content team's design choice for the example, based on the clarify answer. You built an approval gate of this kind in your projects. Point to it.
- **Response streaming is removed.** The default list includes it. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions)) Here no customer watches the reply being typed, so the box is not needed. Removing a default box, with a reason, is a good sign to the interviewer. (Content team's judgement.)

### Step 4 — Deep dive on one component: the agent branch

Three things to say.

1. **Tools.** Keep a minimal viable set. ([effective-context-engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)) Make each tool hard to misuse, in the poka-yoke way: change the arguments so mistakes are harder. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) Example for this design, as the content team's illustration: an order-lookup tool that takes a full order ID and nothing looser.
2. **Context.** Use just-in-time retrieval: keep references to help articles in context and load an article only when needed. Clear old tool results as a low-risk form of compaction. ([effective-context-engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))
3. **State.** Save checkpoints so a failed run resumes and does not restart. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

### Step 5 — Trade-offs, failures, evaluation, evolution

**Trade-offs stated aloud**

- The router saves tokens on routine tickets, but a wrong classification sends a hard ticket down the cheap path. Routing routine requests to cheaper models is a named cost technique. The community article claims it "usually saves 40 to 70%" when 60 to 80% of requests are routine. That claim is unverified and reads like a vendor claim. If you quote it, say so, and say you would measure it. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions))
- The agent branch gives better handling of unusual tickets, at the price of latency, cost and compounding errors. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

**Failure modes.** The article says to name five and to say how you detect each. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions)) It does not give the detection methods. The detection column below is the content team's suggestion. Replace each entry with what you actually did in your projects.

| Failure mode | Detection idea (content team's suggestion) |
|---|---|
| Hallucination | An online faithfulness metric on drafts; the person's edits before sending. |
| Prompt injection | Guardrail hits logged at the safety layer; traces of unexpected tool calls. |
| Provider outage | Error rate in traces; runs that resumed from a checkpoint. |
| Embedding drift | A falling context-recall metric on the evaluation set. |
| Multi-tenant isolation | A test ticket from one customer that must never retrieve another customer's data. |

Faithfulness and context recall are named as online metrics in the community article. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions))

**Evaluation**

- Start with about 20 real tickets. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))
- Use an LLM judge with a rubric. An **LLM judge** is a model that scores another model's output. In Anthropic's work, a single prompt that gave scores from 0.0 to 1.0 plus pass or fail was the most consistent with human judgement. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))
- Judge the end state (is the category right, is the draft correct?), not the exact path the agent took. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))
- Keep human testing. In Anthropic's work it caught a bias that automated evaluation missed: the agents favoured SEO content farms as sources. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**Evolution**

- A/B prompt tests, evaluation gates before release, gradual model migration. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions))
- If the unusual-ticket branch later proves too weak, the next step up is orchestrator-workers. Say what evidence would make you take that step.

### Step 5b — Failure modes with a mitigation column (added 2026-11, deepening)

The table in Step 5 only says how to detect. A senior answer also says what you do. Mitigations below use facts from section 4. Entries marked "advice" are the content team's.

| Failure mode | Detect | Mitigate |
|---|---|---|
| Hallucination | Faithfulness metric; person's edits. | The person reviews before sending. Citations from retrieved sources (4.10). Judge on a rubric (Step 5). |
| Prompt injection | Guardrail hits; unexpected tool calls in traces (4.13). | Sandbox with least privilege, egress allowlist, keys held in a proxy, approval callback for risky tools (4.8, 4.9). Only the tools the task needs. |
| Provider outage or 529 | Error rate and `request_id` in traces. | Retry within a budget (at most three attempts, retry ratio under 10 percent), then a degraded mode from the menu in 4.12. Resume from checkpoint (4.7). |
| Rate or spend limit | `anthropic-ratelimit-*` headers; 429 `error_code`. | Queue and honour `retry-after`. On `enforced_spend_limit_reached` stop and alert, because retries cannot succeed (4.5). |
| Embedding drift | Falling context-recall metric. | Re-run the eval set, then re-index (advice; no page was opened on re-index strategy). |
| Multi-tenant leak | Cross-tenant test ticket. | Per-tenant settings, config directory, `cwd` and egress rules (4.9). Ask the ACL question for retrieval (4.10). |
| Runaway cost | Tokens per run and per tenant. | `max_turns`, `max_tokens`, workspace limits, per-tenant daily token budget (advice) (4.6). |
| Repeated side effect after retry | Duplicate action in logs. | Idempotency key per step (advice) (4.7). |

### Step 6 — A second worked prompt: overnight contract-review agent (added 2026-11, deepening; prompt changed after review)

This answer is written by the content team to show the method on a different problem. It is not from a source and nobody has built it. Numbers marked *assumed* are made up. Label: **learning prototype**. This prompt is not used in the exercise or the lab, so working through it does not give away their answers. Apply the same method to those prompts yourself.

**Clarify.** What is one finished task (a list of flagged clauses, each with a quote from the contract and a short reason)? What may it do without a person? Assume: read and flag only; a lawyer decides. Who is waiting: assume nobody, because lawyers read the results next morning *(assumed)*. How big is one contract: assume 60,000 tokens *(assumed)*. How many a day: 300 *(assumed)*. What is sensitive: client contracts, so ask whether the data must be Zero Data Retention (ZDR) eligible.

**The decision that follows.** Nobody waits, so the work suits Message Batches: 50 percent discount on input and output tokens, most batches finish within 1 hour, expiry at 24 hours. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)) Compare, with Sonnet 5.5 ($2 / $10 per MTok), assuming 1,500 output tokens per contract:

- Live calls: 60,000 x 2 / 1e6 + 1,500 x 10 / 1e6 = $0.12 + $0.015 = $0.135 per contract, about $40.50 a day at 300. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- Batch: half of that, about $0.0675 per contract, about $20.25 a day (content team's arithmetic from the 50 percent discount).
- The catch: Batch is not ZDR eligible and keeps data for 29 days. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing), [api-and-data-retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)) If the clients' contracts require ZDR, the cheaper path is closed and live calls are the answer. This is a trade-off to say aloud.

**Sketch.** Upload queue, then PII and safety layer, then a batch builder (one request per contract, a unique `custom_id` per request), then a results collector, post-LLM guardrail (every flagged clause must quote text that really appears in the contract), then a lawyer's review queue, with observability around all of it. A single call per contract is a workflow (predefined code path), not an agent. Say you would start there. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

**Deep dive.** Batch limits: a unique `custom_id` matching `^[a-zA-Z0-9_-]{1,64}$`, no `stream`, no `fallbacks`, and results available 29 days after creation, so store them yourself. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)) If many contracts share a long instruction block, the page suggests the 1-hour cache for shared context in batches. Discounts and multipliers combine.

**Failures and answers.** A contract is longer than the window: split it (content team's advice; no page was opened on splitting strategy). Batch expires after 24 hours: re-submit the missing `custom_id`s and alert. Injection inside a contract: treat the contract text as untrusted; the model has no tools and no egress. A made-up quote: the guardrail check above, plus the lawyer's review. (Content team's advice.)

### Step 7 — A third worked prompt: a refund agent that changes things (added 2026-11, deepening)

Written by the content team to show the method on a problem with side effects. It is not from a source and nobody has built it. Label: **learning prototype**. Numbers marked *assumed* are made up. Prices are those in 4.5.

**Clarify.** What is one finished task (a refund is issued, or a reason is given for refusing)? What may it do without a person? Assume: nothing that moves money. Every refund needs a person's approval *(assumed)*. How many requests: 800 a day *(assumed)*. What is sensitive: customer and payment data. What if nobody approves for hours?

**Estimate.** Assume 15,000 input and 5,000 output tokens per request on Sonnet 5.5: 15,000 x 2 / 1e6 + 5,000 x 10 / 1e6 = $0.03 + $0.05 = $0.08. At 800 a day that is $64 a day. Peak is 3 times the average of about 1.3 a minute (assumed: 800 a day in a 10-hour window = about 1.3 a minute), so about 4 requests a minute. At 10 model calls each that is about 40 RPM and about 60,000 uncached ITPM, far below the Start tier limits of 4,000 RPM and 2,000,000 ITPM. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits)) Calls per request are assumed.

**Sketch.** Gateway authentication, then a task store, then one agent container, with a router only if routine and unusual requests differ (assume they do not here, so no router: the simplest design). The agent has read tools (order lookup) and one write tool (issue refund). Keys live in a credential proxy. Egress allows only the payment and ticket domains. The `can_use_tool` callback asks a person before the write tool. Slow people: a `PreToolUse` hook returns `defer` and the run resumes later from the session store (4.8). The write tool uses an idempotency key made of run ID and step (4.7). Stopping conditions: `max_turns`, plus your own wall-clock timer (4.7).

**Defend.** *Simplest replacement for the agent?* A fixed workflow: look up the order, check the policy, draft the decision. Say you would try it first, and keep the agent only if the evaluation set shows the workflow fails on unusual cases. *Simplest replacement for the queue?* None at 4 requests a minute, so it is not drawn. Say which trigger adds it, for example sustained 429s.

**Failures.** Duplicate refund on replay: idempotency key, and a `pending` record with no `done` goes to a person (the prototype in 4.7 does not decide this alone). Spend-cap 429: stop and alert, do not retry. Injection in a ticket text: the agent can only reach allowed domains and cannot refund without approval. Approval never answered: `defer`, then a policy such as a reminder and then handoff.

---

## 6. Real-world use

Here is how the same ideas look in a system that actually ran in production, followed by the one-page notes to carry into the interview.

### 6.1 A production example: Anthropic's multi-agent research system

All facts in this subsection come from one article. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

- **Shape.** Orchestrator-workers. A lead agent plans and spawns subagents that search in parallel. Each subagent has its own context window. A separate CitationAgent attributes claims to sources.
- **Memory.** The lead saves its plan to memory, because context beyond 200,000 tokens is truncated.
- **Effort scaling.** Rules were written into the prompts. Simple fact-finding: 1 agent with 3 to 10 tool calls. Direct comparison: 2 to 4 subagents with 10 to 15 calls each. Complex research: more than 10 subagents. An early failure was 50 subagents spawned for simple queries.
- **Delegation.** Vague delegation caused duplicated work. So each subagent gets an objective, an output format, tool guidance and task boundaries.
- **State and errors.** Agents are stateful and errors compound. The system resumes from checkpoints and does not restart. It combines retry logic with model-driven adaptation.
- **Observability.** Full production tracing was used for debugging.
- **Deployment.** **Rainbow deployments** shift traffic gradually from the old version to the new one, so that running agents are not disrupted.
- **A known bottleneck.** Synchronous subagent execution creates bottlenecks. **Synchronous** here means the lead waits for the subagents to finish before it continues.
- **Tokens and results.** Token usage alone explained 80% of the performance variance on the BrowseComp evaluation.

Also from production guidance: test agents in sandboxed environments with guardrails. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) For logging, the community article advises recording model versions and retrieval metadata, with prompt hashes and not raw prompt text. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions)) A **prompt hash** is a short fingerprint of the prompt, which identifies it without storing its content.

### 6.2 The interview notes pulled together: one-page cheat sheet

The content team assembled this page from the facts above. Copy it out by hand once.

**A. The first choice** ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

- Workflow = predefined code paths. Agent = the model directs its own process.
- Well-defined task: workflow. Open-ended, steps unpredictable, model trusted: agent.
- Simplest solution possible. Add complexity only when needed.

**B. The five patterns** ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

- Prompt chaining, routing, parallelization (sectioning or voting), orchestrator-workers, evaluator-optimizer.

**C. Cost multipliers** ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

- Agent: about 4x chat tokens. Multi-agent: about 15x. One vendor, one task type, older models.
- Multi-agent fits breadth-first work with independent directions. It is a poor fit for shared context, many dependencies, most coding tasks and low-value tasks.

**D. Context techniques** ([effective-context-engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

- Compaction, structured note-taking, sub-agents returning summaries, just-in-time retrieval. Minimal viable set of tools.

**E. Control** ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

- Stopping conditions such as maximum iterations. Sandboxed testing with guardrails. Tools get as much design effort as the prompt.

**F. Failure list** ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions), community source)

- **Hallucination:** the model states something false.
- **Prompt injection:** text in the input tries to give the model instructions.
- **Provider outage:** the model provider is unavailable.
- **Embedding drift:** the stored embeddings stop matching the content or queries they are used for, so retrieval gets worse. (One-line gloss by the content team; the article only names the term.)
- **Multi-tenant isolation:** one customer's data must not reach another customer. A **tenant** is one customer of a shared system.
- For each: name it and say how you would detect it.

**G. Evaluation** ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system), [kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions))

- Start with about 20 real queries. LLM judge with a rubric: factual accuracy, citation accuracy, completeness, source quality, tool efficiency. Evaluate end state, not path. Keep human testing.
- Offline evaluations (an LLM judge calibrated against ground truth) plus online metrics (faithfulness, context recall, answer relevance).

**H. The seven steps** ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions), community source)

- Clarify, estimate, sketch, deep dive, trade-offs, failure modes and observability, evolution.

**I. The scoring checklist** (content team's advice)

- Clarified. Estimated. Simplest design first. Failure modes named. Evaluation stated. Security stated. Cost stated.

### 6.3 Production concerns and the extended notes sheet (added 2026-11, deepening)

**How the added pieces fit one production system.** The research system in 6.1 used tracing, checkpoints, rainbow deployment and effort scaling. The pages in section 4.4 to 4.14 add the layers around it. A request enters through an authenticating gateway, waits in a queue, runs in a sandboxed container whose transcripts are mirrored to a store, reaches the model and tools only through a credential-injecting proxy, pauses for a person on risky actions, and emits OpenTelemetry traces keyed by session and tenant. (Content team's composition of items cited in 4.4 to 4.13; no single page shows this whole system.)

**Pulling the notes from the course together.** (Rewritten 2026-11-27, deepening. The earlier text said a module summary was not sourced. The sources are this workspace's own lessons, so the table below can be checked.) For each module, the table gives the design decision it lets you defend, the interview box it backs, and where the lesson is. **How it was built, honestly:** the file list comes from a directory listing of `lessons/` on 2026-11-27. The "decision" and "box" columns come from each topic's title and outcome in `curriculum/TOPICS.md`. The lesson bodies themselves were not re-read for this table, so open the lesson before you quote it. Paths are relative to this file.

| Module | Design decision it supports | Interview box it backs | Lesson paths |
|---|---|---|---|
| 1 Foundations | Typed, validated tool inputs; secrets kept out of code; a token and context-window budget | "Tool schema", "secrets", "context budget" | [1.3](../../01-foundations/1.3-json-and-json-schemas/lesson.md), [1.6](../../01-foundations/1.6-env-vars-and-secrets/lesson.md), [1.8](../../01-foundations/1.8-tokens-and-context-windows/lesson.md) |
| 2 Claude API | Hand-written agent loop with a hard stop; retries and rate-limit handling; caching and cost per run | "Agent loop", "retry and 429 handling", "caching and cost" | [2.2](../../02-claude-api/2.2-tool-use-agent-loop/lesson.md), [2.4](../../02-claude-api/2.4-errors-retries-rate-limits/lesson.md), [2.6](../../02-claude-api/2.6-prompt-caching-and-token-counting/lesson.md), [2.8](../../02-claude-api/2.8-server-and-built-in-tools/lesson.md) |
| 3 Claude Code | Permission rules so the agent can do its job and nothing more; scripted runs with no person present | "Permission model", "headless runs" | [3.4](../../03-claude-code/3.4-settings-and-permissions/lesson.md), [3.5](../../03-claude-code/3.5-scripted-runs/lesson.md) |
| 4 Extending Claude Code | Subagents with their own tool limits; hooks that block, log and check; packaging as a plugin | "Policy points", "context isolation", "packaging" | [4.3](../../04-extending-claude-code/4.3-subagents/lesson.md), [4.4](../../04-extending-claude-code/4.4-hooks/lesson.md), [4.5](../../04-extending-claude-code/4.5-plugins/lesson.md) |
| 5 MCP | Where the tool boundary sits; authentication for remote servers; one fix per attack | "Tool design / ACI", "MCP auth", "MCP security" | [5.1](../../05-mcp/5.1-mcp-architecture/lesson.md), [5.6](../../05-mcp/5.6-remote-mcp-and-auth/lesson.md), [5.7](../../05-mcp/5.7-mcp-testing-and-security/lesson.md) |
| 6 Agent SDK | Workflow vs single agent vs multi-agent, chosen by the simplest design that works; resume after a restart; Managed Agents vs SDK | "Workflow vs agent", "state and recovery", "multi-agent", "building block" | [6.3](../../06-agent-sdk/6.3-sessions-and-state/lesson.md), [6.4](../../06-agent-sdk/6.4-workflow-and-agent-patterns/lesson.md), [6.5](../../06-agent-sdk/6.5-choosing-architecture/lesson.md), [6.6](../../06-agent-sdk/6.6-multi-agent-orchestration/lesson.md), [6.7](../../06-agent-sdk/6.7-managed-agents-and-surfaces/lesson.md) |
| 7 Project 1 (QA platform) | Why each agent exists (decision record) | "Defend a box with your own evidence" | not yet written (project milestone, no `lesson.md` in `lessons/07-project-1-agentic-qa-platform/`) |
| 8 Context, memory, RAG | Context budget and compaction; memory that survives a restart; chunking, hybrid search, reranking | "Context engineering", "memory", "RAG" | [8.1](../../08-context-memory-rag/8.1-context-engineering/lesson.md), [8.2](../../08-context-memory-rag/8.2-agent-memory/lesson.md), [8.5](../../08-context-memory-rag/8.5-rag-pipeline/lesson.md), [8.7](../../08-context-memory-rag/8.7-hybrid-search-and-reranking/lesson.md) |
| 9 Evaluation and observability | Task sets and pass criteria; code and model-judge graders; traces that follow a failure to its cause | "Eval gate", "LLM judge", "tracing" | [9.1](../../09-evaluation-and-observability/9.1-evaluation-fundamentals/lesson.md), [9.2](../../09-evaluation-and-observability/9.2-graders-and-model-judges/lesson.md), [9.5](../../09-evaluation-and-observability/9.5-observability-and-tracing/lesson.md) |
| 10 Guardrails and security | Threat model; least-privilege tools; sandbox; approval gate; audit log | "Prompt injection", "sandbox and egress", "human approval", "audit trail" | [10.1](../../10-guardrails-and-security/10.1-agent-threat-model/lesson.md), [10.3](../../10-guardrails-and-security/10.3-least-privilege-permissions/lesson.md), [10.5](../../10-guardrails-and-security/10.5-sandboxing/lesson.md), [10.6](../../10-guardrails-and-security/10.6-human-approval/lesson.md), [10.7](../../10-guardrails-and-security/10.7-audit-logging/lesson.md) |
| 11 Cost and performance | Cost and latency per task; the cheapest model that still passes; caching, trimming, batch | "Cost estimate", "model tiering", "cost levers" | [11.1](../../11-cost-and-performance/11.1-measuring-cost-and-latency/lesson.md), [11.2](../../11-cost-and-performance/11.2-model-selection/lesson.md), [11.3](../../11-cost-and-performance/11.3-token-and-latency-optimisation/lesson.md) |
| 12 Project 3 (knowledge agent) | Retrieval, per-user document permissions, memory design | "RAG with access control", "multi-tenant isolation" | not yet written (project milestone, no `lesson.md` in `lessons/12-project-3-enterprise-knowledge-agent/`) |
| 13 CI/CD and deployment | Eval gates that block a regression; deploy with rollback; alerts on error rate, latency and cost | "Evolution: eval gate before release", "rollback", "monitoring" | [13.7](../../13-cicd-and-deployment/13.7-deploy-agent-service/lesson.md), [13.8](../../13-cicd-and-deployment/13.8-production-monitoring/lesson.md), [13.10](../../13-cicd-and-deployment/13.10-eval-gates-in-ci/lesson.md) |
| 14 Project 2 (developer assistant) | Where a fixed workflow is enough and where an agent is needed | "Workflow vs agent, with evidence" | not yet written (project milestone, no `lesson.md` in `lessons/14-project-2-developer-assistant/`) |
| 15 Cloud, compliance, leadership | Which cloud route; data handling that a reviewer can sign; reference architecture and decision records | "Compliance and data handling", "decision records", "enterprise architecture" | [15.1](../../15-cloud-compliance-leadership/15.1-claude-on-bedrock/lesson.md), [15.3](../../15-cloud-compliance-leadership/15.3-compliance-and-data-handling/lesson.md), [15.4](../../15-cloud-compliance-leadership/15.4-enterprise-architecture/lesson.md) |

For module 7, 12 and 14, the evidence is your own build, not a lesson. Lab Step 28 stays the place where you add personal evidence: a number you measured or a decision record, per row.

**Extended notes sheet: prices and limits (half page).** Re-check before quoting.

- Sonnet 5.5 $2 / $10, Haiku 5.5 $0.10 / $0.50, Opus 5.5 $4 / $20 per MTok. Cost = in x price_in + out x price_out.
- Cache: write 1.25x (5 min) or 2x (1 h), read 0.1x (0.05x on Sonnet 5.5 and Opus 5.5). Batch: 50 percent off.
- Limits: RPM, ITPM, OTPM; token bucket; cache reads not in ITPM. Two 429s: `enforced_spend_limit_reached` (no retry-after) and `ramp_limit_exceeded`.
- Agent: about 4x chat tokens. Multi-agent: about 15x.
- `ramp_limit_exceeded`: wait at least `retry-after`, hold traffic where requests succeed, raise by at most one step per minute; start scheduled or bulk jobs low. (Rate-limits page; see 4.5.)
- Latency: no TTFT figures in the docs; levers are a faster model, a shorter prompt, `max_tokens`, streaming, fast mode (not in Batch). (added 2026-11, deepening)

**Extended notes sheet: ops (half page).**

- Gateway auth, credential proxy, egress allowlist, sandbox, per-tenant settings.
- Session store, turn cap, own wall-clock timer, idempotency key per side effect, checkpoint resume.
- Approval callback, `defer` for slow humans, audit events with `enduser.id` and `tenant.id`.
- Retry: at most 3 attempts, retry ratio under 10 percent. Degraded-mode menu. Traces with `session.id`.
- MCP authorization (added 2026-11, deepening): HTTP uses OAuth 2.1; bearer token in the header only; audience check; PKCE S256; no passthrough; 401 vs 403 `insufficient_scope`.

---

## 7. Limits, alternatives and trade-offs

**Limits of the framework**

- **It is a community framework.** The seven steps come from one community article, not from a standard or a maintainer. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions)) An interviewer may run the session differently. Follow their lead.
- **The time split is a suggestion.** No opened source gives a 40-minute split. The split in section 4.1 is the content team's own.
- **The numbers are historical.** The 4x, 15x and 90.2% figures are one vendor's measurements on one task type with older models. (See `resources.md`, sections 4 and 6.) Quote them as rough guides, and say so.
- **The default architecture is a starting list.** Eight boxes are not a design. A design is the boxes you kept and the reasons you kept them.
- **A whiteboard design proves nothing by itself.** It is a plan. Only evaluation shows whether it works, which is why you state an evaluation plan. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**The main design alternatives, and their trade-offs**

| Option | When it fits | Trade-off | Maturity |
|---|---|---|---|
| Workflow (one of the five patterns) | Well-defined tasks. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) | Predictable, but cannot handle steps you did not plan for. | Established |
| Single agent | Open-ended problems where steps cannot be predicted and the model's decisions can be trusted. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) | About 4x chat tokens; errors can compound. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system), [building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) | Established |
| Multi-agent (orchestrator-workers) | Breadth-first queries with independent directions, where the task value is high. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system)) | About 15x chat tokens; needs clear delegation; synchronous execution creates bottlenecks. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system)) | Emerging |

**When not to use an agent**

- When the task is well-defined. A workflow suits it. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))
- When you cannot trust the model's decisions for the task. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

**When not to use multi-agent**

- Tasks that need shared context across all agents, or have many dependencies. Most coding tasks. Low-value tasks. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**When not to use this framework rigidly**

- When the interviewer asks to go deep on one area early. Go with them. The framework is a way to stay organised, not a script. (Content team's judgement.)

### 7.1 Added limits and trade-offs (added 2026-11, deepening)

- **Prices and limits go stale.** Everything in 4.5 was read on 2026-11-27 through a summarising fetch tool. The older research-system numbers (4x, 15x, 90.2%) refer to models the pricing page lists as retired except on some cloud platforms. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))
- **Caching helps only when the prefix is stable and large enough.** Below the minimum size it silently does nothing, and a change to tools invalidates everything after it. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))
- **Batch is slow and not for live users.** Most batches finish within an hour, and up to 24 hours is allowed. It has no streaming, no fast mode, no `fallbacks` and no ZDR. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))
- **Managed Agents trade control for less work.** It is beta, has a per-session-hour fee, no Batch discount and no ZDR or HIPAA. The Client SDK means you write the tool loop yourself. The Agent SDK means you host and secure the container. ([managed-agents](https://platform.claude.com/docs/en/managed-agents/overview), [agent-sdk overview](https://code.claude.com/docs/en/agent-sdk/overview))
- **A human approval step can stall a run.** The callback can stay pending indefinitely. Use `defer` and resume, and decide what happens if nobody answers. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))
- **An allowlist is not a data barrier.** Inside the allowed domains the agent can still send data out. The sandbox runtime shares the host kernel and has no TLS inspection. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))
- **No documented failover, SLO or degraded-mode recipe for Claude was found.** Server-side fallback covers refusals only. Anything beyond that is your own design and needs testing on your eval set. (`resources.md`, item 78.)
- **RAG numbers are vendor-measured.** The 35, 49 and 67 percent figures come from Anthropic's datasets. ACL filtering and freshness are open design questions, not sourced facts. ([contextual-retrieval](https://www.anthropic.com/news/contextual-retrieval))
- **GenAI telemetry conventions and Claude Code spans may change.** Status "Development" and beta. Pin versions and expect renames. ([agent spans](https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md), [observability](https://code.claude.com/docs/en/agent-sdk/observability))
- **When not to add these layers:** a low-volume internal prototype with no sensitive data does not need a queue, a credential proxy and a session store. Say so, and say what trigger would add each one. (Content team's judgement, in line with "simplest solution possible".)

---

## 8. Common mistakes

**1. Skipping Clarify**

- *How to spot it:* you are drawing boxes within the first minute. Later you discover the problem was different from what you assumed.
- *How to fix it:* spend the first block on questions. The community article calls skipping Clarify the most reported failure. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions))

**2. Starting with multi-agent**

- *How to spot it:* your first sketch has a lead agent and several subagents, and you have not said why one agent or a workflow would fail.
- *How to fix it:* draw the simplest design first. Add complexity only when needed. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents)) Check the task against the poor-fit list in section 3.4. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**3. No estimate**

- *How to spot it:* there is no number anywhere on the board.
- *How to fix it:* estimate load and tokens with round numbers and say the assumptions aloud. Apply the 4x and 15x multipliers as rough guides. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions), [multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**4. Quoting numbers as if they were current facts**

- *How to spot it:* you say "multi-agent is 90% better" or "routing saves 40 to 70%" with no qualifier.
- *How to fix it:* say where the number comes from and its limits. The 90.2% is one internal evaluation with older models. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system)) The 40 to 70% claim is unverified. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions)) Then say you would measure it.

**5. An agent with no stopping condition**

- *How to spot it:* the agent box has an arrow that loops back to itself and nothing that ends the loop.
- *How to fix it:* write a stopping condition on the box, such as a maximum number of iterations. ([building-effective-agents](https://www.anthropic.com/engineering/building-effective-agents))

**6. Vague delegation to subagents**

- *How to spot it:* a subagent box is labelled only "research" or "helper".
- *How to fix it:* give each subagent an objective, an output format, tool guidance and task boundaries. Vague delegation caused duplicated work in Anthropic's system. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**7. No effort scaling**

- *How to spot it:* the design uses the same number of agents and tool calls for an easy request and a hard one.
- *How to fix it:* state scaling rules. Anthropic's early failure was 50 subagents for simple queries. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**8. Ignoring context growth**

- *How to spot it:* every tool result and every subagent's full history flows back into one context.
- *How to fix it:* name a context technique: compaction, notes outside the window, summaries from sub-agents, or just-in-time retrieval. ([effective-context-engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

**9. Evaluating the path, not the result**

- *How to spot it:* your evaluation plan checks that the agent called tools in a fixed order.
- *How to fix it:* evaluate the end state. Start with about 20 real queries. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**10. Naming failures without saying how you would see them**

- *How to spot it:* you list "hallucination" and "prompt injection" and move on.
- *How to fix it:* for each failure mode, say how it is detected. ([kdnuggets](https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions)) Use the detection methods from your own projects.

**11. Restart on failure**

- *How to spot it:* your answer to "what if step 7 of 10 fails?" is "run it again from the start".
- *How to fix it:* resume from checkpoints. Agents are stateful and errors compound. ([multi-agent-research-system](https://www.anthropic.com/engineering/multi-agent-research-system))

**12. Defending a box with "it is best practice"**

- *How to spot it:* you cannot name a simpler thing that could replace the box, or say why that simpler thing fails.
- *How to fix it:* ask "what is the simplest thing that could replace this?" and answer with evidence from your Project 1, 2 or 3 decision records. (Content team's advice.)

**13. Running out of time before trade-offs**

- *How to spot it:* at minute 35 you are still drawing.
- *How to fix it:* watch the clock. Stop sketching at about minute 20 and stop the deep dive at about minute 30. (Content team's suggested split, section 4.1.)

### 8.1 Added mistakes (added 2026-11, deepening)

**14. Tokens only, no money**

- *How to spot it:* your estimate ends at "16 million tokens a day".
- *How to fix it:* multiply by a stated price for each path, with the input / output split. Say the date of the price. (4.5)

**15. Ignoring rate limits and bursts**

- *How to spot it:* you check the per-minute average only.
- *How to fix it:* check RPM, ITPM and OTPM, use the most restrictive, and remember the token bucket lets short bursts trip a limit. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**16. Retrying a spend-cap 429**

- *How to spot it:* repeated 429s with no `retry-after` header.
- *How to fix it:* read `error.details.error_code`. `enforced_spend_limit_reached` cannot be fixed by retrying until 00:00 UTC on the first of next month. Stop and alert. ([rate-limits](https://platform.claude.com/docs/en/api/rate-limits))

**17. Caching that never hits**

- *How to spot it:* `cache_read_input_tokens` stays 0 and no error appears.
- *How to fix it:* check the minimum prompt size (512 or 1,024 tokens depending on model) and that tool and system text did not change. ([prompt-caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching))

**18. Putting batch in the live path**

- *How to spot it:* a user is waiting on a Batch result.
- *How to fix it:* move live traffic to the Messages API and keep Batch for offline work. ([batch-processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing))

**19. Side-effecting tools that cannot run twice**

- *How to spot it:* a replayed or retried step sends a second email or refund.
- *How to fix it:* add an idempotency key per run and step (4.7). The SDK can re-send a request. ([errors](https://platform.claude.com/docs/en/api/errors))

**20. Secrets inside the agent**

- *How to spot it:* API keys sit in the agent's environment, or `~/.aws` is mounted.
- *How to fix it:* keep keys in a proxy outside the boundary, enforce an allowlist and log requests. ([secure-deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment))

**21. Passing the client's token to an upstream API**

- *How to spot it:* an MCP server forwards the token it received.
- *How to fix it:* token passthrough is explicitly forbidden. Use a separate upstream token and validate audience. ([security_best_practices](https://modelcontextprotocol.io/specification/2025-11-25/basic/security_best_practices))

**22. Approval that waits forever**

- *How to spot it:* runs hang at a tool call.
- *How to fix it:* use a `PreToolUse` hook with `defer`, notify through a `PermissionRequest` hook, and set a policy for no answer. ([user-input](https://code.claude.com/docs/en/agent-sdk/user-input))

**23. Memory path traversal**

- *How to spot it:* a requested path such as `/memories/../../secrets.env` is accepted.
- *How to fix it:* canonicalise with `resolve()` and `relative_to()`, and watch URL-encoded paths. ([memory-tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool))

**24. Treating fallback as failover**

- *How to spot it:* your design says `fallbacks: "default"` covers an outage.
- *How to fix it:* it only retries refusals. Design outage handling separately and test it. ([refusals-and-fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback))

**25. Retry storms**

- *How to spot it:* every layer retries three times and load multiplies.
- *How to fix it:* at most three attempts, a retry budget under 10 percent, retry only one layer up. ([Google SRE](https://sre.google/sre-book/handling-overload/))

**26. Silent telemetry failure**

- *How to spot it:* no traces arrive and no error is shown.
- *How to fix it:* set `CLAUDE_CODE_OTEL_DIAG_STDERR=1`, use `otlp` not `console`, and lower export intervals for short tasks. ([observability](https://code.claude.com/docs/en/agent-sdk/observability))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Say your answers aloud first, as you would in an interview, then write them down. Vague answers will be challenged.

1. An interviewer says "design a code review agent". Before you draw anything, what do you ask, and how do the answers decide between a workflow, a single agent and a multi-agent system? Name the conditions for each choice, and the rough token cost of each step up.
2. Pick one box from the support triage design in section 5. State the simplest thing that could replace it, say why you would or would not make that replacement, and name the evidence from your own Project 1, 2 or 3 that supports you.
3. Your design is on the board and ten minutes remain. What do you still have to say about failure modes, evaluation, cost and evolution? For two failure modes, say exactly how you would detect them.

4. (added 2026-11, deepening) Estimate the cost of one agent run in dollars. Pick a model, assume token counts, and show the formula. Then name two levers that cut the cost, how each works and its catch. Name the two 429 variants and what you do for each.
5. (added 2026-11, deepening) Your agent sends emails and runs in a container that may be restarted. Say what happens when step 7 of 10 is replayed, how a person approves the risky step, where the credentials live, and what the agent can reach on the network.
6. (added 2026-11, deepening) The model provider is overloaded for an hour. Walk through retries, the retry budget, the degraded modes you would offer, and what you could not rely on the docs for.

**Practice prompts for the lab (content team's list):** support triage agent, code review agent, enterprise knowledge agent, QA platform. Score each attempt against checklist I in section 6.2.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Building effective agents (Anthropic) — https://www.anthropic.com/engineering/building-effective-agents
- How we built our multi-agent research system (Anthropic) — https://www.anthropic.com/engineering/multi-agent-research-system
- Effective context engineering for AI agents (Anthropic) — https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- How to Answer AI System Design Interview Questions (KDnuggets, community source, lower trust) — https://www.kdnuggets.com/how-to-answer-ai-system-design-interview-questions
- Search-snippet pointer only, page not opened (returned HTTP 429) — https://www.datainterview.com/courses/ai-agent-system-design/playbook-framework

**Sources added 2026-11, deepening (all from `resources.md`)**

- Pricing — https://platform.claude.com/docs/en/about-claude/pricing
- Rate limits — https://platform.claude.com/docs/en/api/rate-limits
- Reduce latency — https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Prompt caching — https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Batch processing — https://platform.claude.com/docs/en/build-with-claude/batch-processing
- Errors — https://platform.claude.com/docs/en/api/errors
- Refusals and fallback — https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback
- Agent SDK hosting — https://code.claude.com/docs/en/agent-sdk/hosting
- Agent SDK overview — https://code.claude.com/docs/en/agent-sdk/overview
- Agent SDK user input and approvals — https://code.claude.com/docs/en/agent-sdk/user-input
- Agent SDK observability — https://code.claude.com/docs/en/agent-sdk/observability
- Securely deploying agents — https://code.claude.com/docs/en/agent-sdk/secure-deployment
- Managed Agents overview — https://platform.claude.com/docs/en/managed-agents/overview
- Temporal, why Temporal — https://docs.temporal.io/evaluate/why-temporal
- MCP authorization — https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization
- MCP security best practices — https://modelcontextprotocol.io/specification/2025-11-25/basic/security_best_practices
- Contextual Retrieval — https://www.anthropic.com/news/contextual-retrieval
- Memory tool — https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
- API and data retention — https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
- Handling overload (Google SRE book) — https://sre.google/sre-book/handling-overload/
- OpenTelemetry GenAI agent spans — https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md
- Sandbox runtime — https://github.com/anthropics/sandbox-runtime

**Could not verify in the deepening (added 2026-11)**

- ACL filtering of retrieved chunks, freshness and re-index strategy, hybrid-search fusion (RRF), and chunking beyond the Contextual Retrieval article.
- The Citations page (only its eligibility row was seen).
- OTel GenAI metric names; the execute-tool span and client agent-invocation docs.
- Provider or multi-region failover, SLO guidance and degraded modes for Claude; online-eval sampling rates and alert thresholds.
- Idempotency keys for the Messages API; the Temporal Activities page. Idempotency advice in this lesson is standard practice, not a cited page.
- TTFT and tokens-per-second numbers (the latency page gives none).
- The remainder of the prompt caching page (first 100,000 of 155,417 characters read) and the refusals page (partly read).
- The Agent SDK install command and current SDK version numbers.
- Canonical interview prompts with worked answers: the ones in Steps 6 and 7 are written by the content team, not cited.
- Claude Code features as design options beyond the SDK overview table: the Agent SDK pages for subagents (`AgentDefinition` fields other than `maxTurns`), hooks (`PostToolUse` and hook formats) and permissions (mode names), the skills and plugins pages, and headless or CLI use in CI were not opened (no web access in the deepening). Section 4.7 teaches only what other opened pages say about them.
- Citations mechanism (how to enable citations on document blocks, supported source types, response citation fields): the Citations page was not opened, so 4.10 item 6 gives none of it.
- (Superseded 2026-11-27: the `ramp_limit_exceeded` handling in 4.5 is now recorded in `resources.md` item 31 and quoted from the rate-limits page.)
- The module table in 6.3 was built from `curriculum/TOPICS.md` titles and outcomes plus a directory listing; the lesson bodies were not re-read.
- Pages were read through a summarising fetch tool. Prices and limits can change.

**Not verified in the brief — treat with care**

- The brief's pages were read through a tool that returns a processed summary, not raw text. Quotes are as that tool returned them.
- The publication dates of the Anthropic articles were not shown. Their model names (Claude Opus 4, Claude Sonnet 4) are older than current models, so 4x, 15x, 90.2% and 80% are historical results.
- The "usually saves 40 to 70%" routing claim is not independently verified.
- No source gives a 40-minute time split. The split in section 4.1 is the content team's suggestion. The 45-minute hints come from search snippets only.
- The brief gives no detection methods for the five failure modes, and no definition of embedding drift. The detection column in section 5 and the one-line gloss in section 6.2 are the content team's own.
- (Superseded 2026-11-27: prices and model names are now in section 4.5, and the worked estimate in section 5 includes money.)
- (Superseded 2026-11-27: the 15.4 lesson now exists at `lessons/15-cloud-compliance-leadership/15.4-enterprise-architecture/lesson.md` and is linked in 6.3.) When this lesson was first written, 15.4 did not exist and its terms came from its row in `curriculum/TOPICS.md`. The terms "reference architecture" and "decision record" in section 2 should be checked against that lesson.
- The worked design in section 5 has not been built or measured by anyone.
