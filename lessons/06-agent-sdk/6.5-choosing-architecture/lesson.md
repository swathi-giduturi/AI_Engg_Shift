# 6.5 Choosing the architecture: fixed workflow, single agent or multi-agent

**Outcome:** you can take three problems, pick the simplest design that works for each, and defend each choice in a decision record.

**Maturity:** **Mixed**, as this topic's `resources.md` states. Choosing the simplest design and writing decision records is **Established**: decision records date to 2011, and Anthropic states the simplicity rule directly. Multi-agent orchestration is **Emerging**: Anthropic describes coordination between agents as a current weakness, and the Agent SDK is a 0.x version. The subagent depth and concurrency limits shown in section 5 are recent and need Python SDK v0.2.127 or later. (Added 2026-11, deepening) Whether to split work across several agents at all is an **unsettled debate**: Anthropic and Cognition give different headline advice for different task types (section 7), so treat that choice as Emerging. Managed Agents is a beta product (Emerging). MADR and Y-statements, two further decision-record formats, are Established documentation formats. ([Cognition](https://cognition.com/blog/dont-build-multi-agents), [Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview), [MADR](https://adr.github.io/madr/), [Y-statement](https://ozimmer.ch/practices/2020/04/27/ArchitectureDecisionMaking.html)) ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents), [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system), [subagents](https://code.claude.com/docs/en/agent-sdk/subagents), [Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions))

**Cost note:** the main work in this topic is writing, and it costs nothing. Sample 2 (section 5) is the only sample that calls a model, and it is optional. If you run it, the calls are billed to your API key. Sample 3 is offline and free. (The timeout sketch added to section 6 wraps a model call, so it costs money if you run it.) (Updated 2026-11, deepening: prices are now in the brief, and section 4 uses them to estimate cost before building. The prices are as shown on the pricing page on 2026-11-27 and change over time, so re-check them.) ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**What kind of topic this is:** mostly reasoning and writing. The practical work is a decision record, not a program.

---

## 1. Why this matters

**In the job description**

- **R1** — "Design and develop agents and multi-agent workflows using Claude Code, the Claude Agent SDK, and the Claude API." The first word is "design". Before you build anything, you must decide what shape the system has. This lesson is that decision.
- **R9** — "Document patterns and mentor engineers on effective agentic development practices." A decision record is the document that shows why a design was chosen. Other engineers read it, check it and learn from it.

**In real systems**

In topic 6.4 you built one task two ways, as a fixed workflow and as an agent, and you measured both. That gave you numbers for one task. This lesson turns that experience into a method you can apply to any new problem, before you build.

The choice matters because the options do not cost the same. Anthropic reports that, in its own research system, agents used about 4 times more tokens than chat interactions, and multi-agent systems about 15 times more tokens than chats. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)) Picking a bigger design than the problem needs means paying that difference on every run, for nothing.

You will use this lesson again soon. Topic 6.6 builds a multi-agent system. Project milestone 7.1 asks for "a decision record for why each agent exists". Project milestone 14.1 asks "where a fixed workflow is enough and where an agent is needed". (Both from `curriculum/TOPICS.md`.)

---

## 2. Prerequisites

You need one earlier topic.

- **6.4 Workflow and agent patterns.** You must know four workflow patterns (fixed chains, routing, parallel steps, and a checker that reviews a writer) plus the free-running agent, and you must have compared a fixed workflow with an agent on cost, speed and correctness. This lesson reuses those names and does not re-teach how to build them.

Topic 6.4 itself rests on **6.1** (one SDK agent, `query()`, `ClaudeAgentOptions`, `max_budget_usd`) and **2.3** (structured output). The optional code sample in section 5 uses the 6.1 names.

**One thing the prerequisite does not teach: subagents.** Topic 4.3 covers subagents in Claude Code, but it is not a listed prerequisite here. Section 3.5 defines everything you need. Building a full multi-agent system is topic 6.6, not this one.

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What "architecture" means here

The **architecture** of an LLM system is the answer to one question: **who decides what happens next, your code or the model?**

Anthropic draws the line in two definitions. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

- **Workflows** are "systems where LLMs and tools are orchestrated through predefined code paths." Your code decides the steps.
- **Agents** are "systems where LLMs dynamically direct their own processes and tool usage". The model decides the steps.

### 3.2 The core rule

Anthropic's rule is: "we recommend finding the simplest solution possible, and only increasing complexity when needed." ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

The reason is a trade-off. "Agentic systems often trade latency and cost for better task performance". **Latency** means how long the user waits. **Cost** is billed in **tokens**: a token is a small chunk of text the model reads or writes. Workflows "offer predictability and consistency for well-defined tasks". Agents are better "when flexibility and model-driven decision-making are needed at scale". ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

So more freedom for the model buys flexibility. You pay for it in time, money and predictability.

### 3.3 The four rungs

Think of the options as a ladder with four rungs, simplest at the bottom. The ladder picture is the content team's teaching device, not a statement from the docs. Each rung's description is from the sources.

| Rung | What it is | Who decides the steps |
|---|---|---|
| 1. Single LLM call | One request, with good context and examples in the prompt. | Nobody. There is one step. |
| 2. Fixed workflow | Several LLM calls joined by your code, using a 6.4 pattern. | Your code. |
| 3. Single agent | One model in a loop with tools, as in 6.1. | The model. |
| 4. Multi-agent | A lead agent that hands work to other agents. | Several models. |

**Count LLM steps, not code steps.** The rungs count model calls. Code that checks a result or saves it is not an LLM step. So "one model call, then code checks and code saves" is still rung 1. A design is rung 2 only when it has two or more LLM calls joined by your code. (Content team's reading, so that each problem lands on one rung.)

Rung 1 is easy to forget. Anthropic says: "For many applications, however, optimizing single LLM calls with retrieval and in-context examples is usually enough." ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents)) **Retrieval** means fetching relevant text and placing it in the prompt. **In-context examples** are sample inputs and outputs placed in the prompt.

**The rule for climbing (team advice, not from the docs):** start at the lowest rung. Move up one rung only when you can name a measured failure of the rung below. "It might not be enough" is not a measured failure.

### 3.4 When each rung fits

**Rung 2, fixed workflow.** Each of the four 6.4 patterns has its own test. (The fifth pattern in Anthropic's article, orchestrator-workers, is covered in section 3.5.) ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

| Pattern | Use it when |
|---|---|
| Prompt chaining (sequential LLM steps, each using the previous output) | The task "can be easily and cleanly decomposed into fixed subtasks." |
| Routing (classify the input, send it to a specialised follow-up) | There are "distinct categories that are better handled separately." |
| Parallelization (independent subtasks at once, or the same task several times) | Subtasks "can be parallelized for speed", or "multiple perspectives or attempts are needed for higher confidence results." |
| Evaluator-optimizer (one LLM writes, another reviews, in a loop) | You have "clear evaluation criteria, and when iterative refinement provides measurable value." |

**Rung 3, single agent.** Use an agent for open-ended problems where it is "difficult or impossible to predict the required number of steps." ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents)) The test is simple: can you write the steps down before you see the input? If yes, you do not need an agent.

**Rung 4, multi-agent.** Anthropic says multi-agent fits "valuable tasks that involve heavy parallelization, information that exceeds single context windows, and interfacing with numerous complex tools". It suits **breadth-first** work: pursuing "multiple independent directions simultaneously". ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

It fits poorly in three cases. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

- The agents must "share the same context", or the pieces of work have many dependencies on each other.
- The work has few parts that can run in parallel. The article notes that most coding tasks have fewer parallelizable parts than research.
- The task's value does not justify the token cost.

The article also says: "LLM agents are not yet great at coordinating and delegating to other agents in real time."

### 3.5 What a subagent is

In the Agent SDK, the extra agents in a multi-agent design are called **subagents**. A subagent is a separate agent that the main agent starts to do one piece of work. The main agent is called the **parent**, or the **lead agent**.

This shape has a name: **orchestrator-workers**. A central LLM breaks down the task, delegates to worker LLMs and synthesises (combines) their results. You use it when you "can't predict the subtasks needed." ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents)) Anthropic files orchestrator-workers under workflows; this course places it on rung 4 because the model chooses the subtasks (content team's reading).

The SDK docs list four benefits of subagents. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

1. **Context isolation.** A **context window** is the amount of text the model can hold at once. Each subagent has its own context window. Only its final message returns to the parent. The files it read and the tool results it saw do not fill the parent's context.
2. **Parallelization.** Several subagents can work at the same time.
3. **Specialised instructions.** Each subagent has its own system prompt.
4. **Tool restrictions.** Each subagent can be given a smaller set of tools.

The isolation works in both directions. A subagent does not get the parent's conversation history, tool results or system prompt. The docs say: "The only content you pass from parent to subagent is the Agent tool's prompt string". ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) So anything the subagent needs to know must be written into that one string.

Each of the four benefits is a possible reason to climb to rung 4. If none of the four solves a problem you have actually measured, you have no reason to climb.

### 3.6 What a decision record is

A **decision record** is "a document that captures an important architectural decision made along with its context and consequences." ([ADR repository](https://github.com/joelparkerhenderson/architecture-decision-record))

The full name is **Architectural Decision Record**, or **ADR**. An ADR "captures a single AD and its rationale". An **AD** (architectural decision) is "a justified design choice that addresses a functional or non-functional requirement". The collection of all ADRs for a project is the **decision log**. ([adr.github.io](https://adr.github.io/))

A **functional requirement** is something the system must do. A **non-functional requirement** is a quality it must have, such as speed or cost.

The best-known layout is Michael Nygard's, with five sections. ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions))

| Section | What goes in it |
|---|---|
| **Title** | A short noun phrase. |
| **Status** | "proposed" or "accepted". Later it may become "deprecated" or "superseded". |
| **Context** | The forces in play, often in tension with each other. Value-neutral facts only. |
| **Decision** | Full sentences, active voice, typically starting "We will ...". |
| **Consequences** | All results of the decision: positive, negative and neutral. |

The whole record should be "one or two pages long". ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions))

A **force** is a fact that pushes the decision one way. "The steps are known in advance" is a force. "Each run must cost little" is a force. Two forces are **in tension** when they push in opposite directions.

**Team advice, not from the docs.** For this course, each decision record must also state three things:

- the **rejected alternatives**, and why each lost;
- a **cost estimate relative to the simpler option**;
- a **trigger** that would reopen the decision, for example "if the pass rate falls below our target on the test set".

A record is judged by its Context section. If the forces are not stated, nobody can check the decision.

### 3.7 Non-functional criteria: error compounding, testing, blast radius, human checkpoints, tracing (added 2026-11, deepening)

Section 3.4 asked "which design can do the job?" Several designs usually can. These criteria help you choose between them. Each one is a **non-functional requirement** (a quality, not a feature).

**Compounding errors.** Anthropic says: "The autonomous nature of agents means higher costs, and the potential for compounding errors." It recommends "extensive testing in sandboxed environments, along with the appropriate guardrails." The page gives no formula. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents)) Here is an illustration. It is the content team's arithmetic, not a measurement or a published result. If each step succeeds with probability p, and steps are independent, a chain of n steps succeeds with p to the power n. With p = 0.95 and n = 10, that is 0.95^10, about 0.60. Steps are rarely independent, so use this only as a warning. A fixed workflow has a known n, and you can test each step alone. A free agent has an unknown n. No study of agent error rates was found for this lesson. Measure your own with repeated runs.

**Testability.** Anthropic: "The key to success, as with any LLM features, is measuring performance and iterating on implementations." ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents)) A workflow gives you fixed points to test. A multi-agent system is harder: Anthropic reports non-determinism made debugging harder, and "minor changes cascade into large behavioral changes". ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

**Observability (how well you can see what the system did).** Anthropic advises agents to gain "ground truth" from the environment at each step, and to "Prioritize transparency by explicitly showing the agent's planning steps." The multi-agent article says full production tracing was needed. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents), [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)) Topic 9.5 covers tracing.

**Stopping conditions.** The same article says "it's also common to include stopping conditions (such as a maximum number of iterations) to maintain control." ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents)) In the SDK, `max_budget_usd` and the two subagent limits in section 5 are your stops.

**Human checkpoints.** Anthropic: "Agents can then pause for human feedback at checkpoints or when encountering blockers." ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents)) Its safety framework adds: "Agents must be able to work autonomously—their independent operation is exactly what makes them valuable." "But humans should retain control over how their goals are pursued, particularly before high-stakes decisions are made." (published Aug 4, 2025). It gives one example of an approval gate: a company would likely want approval "Before it starts cancelling subscriptions or downgrading service tiers." And it describes Claude Code as having "read-only permissions by default", which must "ask for human approval before taking any actions that modify code or systems". ([safe and trustworthy agents](https://www.anthropic.com/research/our-framework-for-developing-safe-and-trustworthy-agents)) Topic 10.6 covers approval in depth.

**Blast radius and reversibility (team advice, not from the docs).** Ask: "What is the worst thing this design can do with its tools, and can it be undone?" Put read-only steps in the autonomous part. Put writes, sends and deletes behind an approval or a fixed code step. A simple three-level scale, our own and not a standard: *suggest-only*, *act-with-approval*, *act-then-report*. **What could not be verified:** the safety-framework page does not define autonomy levels, and it does not address irreversible actions or "minimal privileges" by name. Its nearest illustration of an unrequested destructive action is an agent asked to organise files that "might automatically delete what it considers duplicates". So the scale above is a teaching aid only. ([safe and trustworthy agents](https://www.anthropic.com/research/our-framework-for-developing-safe-and-trustworthy-agents))

**Where to put the approval (team advice).** Place approvals before irreversible actions, not after every step. An approval on every step makes the system slow to use. (We could not confirm Anthropic's wording on this from the page text, so this is our advice only.)

### 3.8 Hybrid designs (added 2026-11, deepening)

The rungs are not walls. Anthropic says its patterns "aren't prescriptive": they are common patterns developers shape and combine. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents)) Two hybrids worth knowing (team advice, built on that sentence and the routing pattern):

- **Workflow outside, agent inside one step.** Route with code, then run a bounded agent only for the open-ended branch. The rest stays predictable and cheap.
- **Agent outside, code as the tools.** The model chooses the next step, but each tool is deterministic code that you can test.

In the decision record, say which step is agentic and why. Give that one step its own stop conditions.

### 3.9 Context engineering as a reason to split (added 2026-11, deepening)

Section 3.5 listed context isolation as a reason to use subagents. Here is the full picture. Topic 8.1 owns the mechanics. ([context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

- **The problem is called context rot.** As the window fills, "the model's ability to accurately recall information from that context decreases". The article presents this as a gradient, not a hard cliff.
- **Splitting is one of three answers.** The other two are **compaction** (taking a conversation near the context limit, summarising it, and starting a new window with the summary; clearing old tool results is the lightest form) and **just-in-time retrieval** (keep "lightweight identifiers (file paths, stored queries, web links, etc.)" and load the content with tools at runtime; it is slower than precomputed retrieval and needs guidance).
- **What a subagent buys.** "The detailed search context remains isolated within sub-agents." A sub-agent may use tens of thousands of tokens exploring, but "returns only a condensed, distilled summary of its work". The article puts that summary at roughly 1,000 to 2,000 tokens. The article says sub-agents help most in "complex research and analysis where parallel exploration pays dividends".
- **What it costs.** Splitting is the answer that adds coordination cost (sections 3.4 and 6).

A ladder to try before a peer multi-agent system (team advice, not from the docs): trim tool results, then compaction, then just-in-time retrieval, then one subagent for an isolated read-heavy subtask, then a full multi-agent system. Tie the split to a measured context failure, as with every other climb.

### 3.10 Choosing the surface: Agent SDK, Client SDK or Managed Agents (added 2026-11, deepening)

A second decision sits beside the pattern. The **surface** is the product you build on. Each pattern (workflow, agent, multi-agent) can be built on more than one surface. (This framing is ours. The pages list the surfaces but do not state it.) The SDK overview gives its own comparison. ([Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview))

The middle column quotes the overview page. The right column, "Fits when (team reading)", is the content team's interpretation, not the page's words.

| Surface | What it is, in the page's words | Fits when (team reading) |
|---|---|---|
| Agent SDK | "Embed Claude Code's agent in your own Python or TypeScript application, in a process you operate." A library with built-in tools, permissions, sessions and hooks. | You want Claude Code's loop inside your own process. |
| Claude Code CLI | Interactive development or one-off terminal tasks. | You work at a terminal. |
| Client SDK | "Call the Claude API directly from your own code". "You write the tool loop yourself, or let the client SDK's beta tool runner drive it." | You want full control, or fixed workflows made of single calls. |
| Managed Agents | "Have Anthropic host the agent, configured through the Claude API". | Long-running or asynchronous agent work with no infrastructure of your own. |

**Terms used in this section and in section 4 (defined here, taught later) (added 2026-11, deepening).** None of these belongs to prerequisite 6.4. You only need the one-line meaning now.

- **Beta header:** an extra HTTP header on a request that opts you in to a feature still in beta. Topic 1.5 teaches headers. Managed Agents needs one (below). Topic 6.7 teaches it.
- **Prompt caching:** the API stores a repeated prompt prefix and charges less to read it again. A **cache read** is the cheap re-read. A **cache write** is the first, dearer store. Topic 2.6 teaches it.
- **Batch API:** a bulk-request mode that gets a 50 percent discount on input and output tokens (pricing page; the brief says no more than that about how it works). Topic 11.3 teaches batch work.
- **Zero Data Retention (ZDR):** an arrangement where Anthropic does not keep request data. Topic 15.3 teaches data handling.
- **HIPAA BAA:** a compliance coverage term. The brief does not define it further. Topic 15.3 teaches compliance.
- **Tokenizer, fast mode and `effort`** are defined in section 4, where they first matter.

([Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview), [pricing](https://platform.claude.com/docs/en/about-claude/pricing); the one-line meanings of caching, ZDR and the beta header are plain-English glosses by the content team.)

**Managed Agents facts** ([Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview), [pricing](https://platform.claude.com/docs/en/about-claude/pricing)):

- It is a **beta**. Every endpoint needs the `managed-agents-2026-04-01` beta header. The SDK sets it automatically.
- It is a "Pre-built, configurable agent harness that runs in managed infrastructure. Best for long-running tasks and asynchronous work."
- It has four concepts: Agent, Environment, Session, Events. Endpoints: `/v1/agents`, `/v1/sessions`, `/v1/environments`.
- It suits workloads that need long-running execution (minutes or hours), cloud sandboxes, self-hosted execution, minimal infrastructure ("No need to build your own agent loop, sandbox, or tool execution layer"), stateful sessions or scheduled execution. The page compares the Messages API as "Best for: Custom agent loops and fine-grained control".
- **Limits:** it is not eligible for Zero Data Retention (except self-hosted) or HIPAA BAA coverage.
- **Billing has two parts:** tokens at the model rates (caching multipliers apply, no Batch discount), plus "$0.08 USD per session-hour", counted only while the status is `running`. Idle time is not counted. The page's example: a 1-hour Opus 5.5 session with 50,000 input and 15,000 output tokens costs $0.58.

Topic 6.7 owns the Managed Agents lab. A good habit (team advice): write the surface choice as its own short record.

### 3.11 Two more decision-record formats: Y-statement and MADR (added 2026-11, deepening)

Nygard's five sections (3.6) are a good start. Two other formats are worth knowing.

**Y-statement.** One sentence with six parts. ([Y-statement](https://ozimmer.ch/practices/2020/04/27/ArchitectureDecisionMaking.html))

| Part | What it holds |
|---|---|
| "In the context of" | The functional requirement or component. |
| "facing" | The non-functional requirement or desired quality. |
| "we decided for" | The decision. |
| "and neglected" | The alternatives not chosen. |
| "to achieve" | The benefits. |
| "accepting that" | The drawbacks and their impact. |

**MADR** (Markdown Architectural Decision Records), version 4.0.0, released 2024-09-17. These are its headings, in order. ([MADR](https://adr.github.io/madr/))

```text
# {short title, representative of solved problem and found solution}
## Context and Problem Statement
## Decision Drivers            (optional)
## Considered Options
## Decision Outcome
### Consequences              (optional)
### Confirmation              (optional)
## Pros and Cons of the Options
### {title of option 1}
## More Information           (optional)
```

Optional front-matter fields: `status`, `date`, `decision-makers`, `consulted`, `informed`. The page shows the development-version template, which may differ slightly from the 4.0.0 release. The "bare" and "minimal" MADR templates were not opened.

**Which to use (team advice).** Nygard for a one-page start. A Y-statement as a one-line summary at the top of each record. MADR when you have several options and need a pros-and-cons table. Require rejected alternatives in every format.

---

## 4. Architecture and execution flow

### Diagram 1 — the decision procedure

```mermaid
flowchart TD
    A[New problem] --> B{Can one LLM call with good<br/>context and examples do it?}
    B -- yes --> R1[Rung 1: single LLM call]
    B -- no --> C{Can you write the steps down<br/>before seeing the input?}
    C -- yes --> R2[Rung 2: fixed workflow<br/>pick a 6.4 pattern]
    C -- no --> D{Is the work wide, with independent<br/>parts, or too big for one context window?}
    D -- no --> R3[Rung 3: single agent]
    D -- yes --> E{Does the task's value<br/>justify the token cost?}
    E -- no --> R3
    E -- yes --> R4[Rung 4: multi-agent]
    R1 --> F[Write the decision record]
    R2 --> F
    R3 --> F
    R4 --> F
```

The order of the questions is the content team's arrangement. Each question comes from a source, cited in the steps below.

### Diagram 2 — what rung 4 looks like inside

```text
                  user request
                       |
                       v
             +-------------------+
             |    lead agent     |   own context window
             | plans, delegates, |
             |    synthesises    |
             +-------------------+
               |       |       |      one prompt string each (Agent tool)
               v       v       v
          +-------+ +-------+ +-------+
          | sub-  | | sub-  | | sub-  |   each has its OWN context window,
          | agent | | agent | | agent |   prompt and tool list; they run in parallel
          +-------+ +-------+ +-------+
               |       |       |      only the final message of each returns
               v       v       v
             +-------------------+
             |    lead agent     |   decides: answer now, or delegate again
             +-------------------+
```

Built from the descriptions in [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) and [subagents](https://code.claude.com/docs/en/agent-sdk/subagents). The drawing is ours.

### The decision procedure, step by step

1. **State the problem as facts.** Write what goes in, what must come out, how often it runs, and what a wrong answer costs. These become the Context section. ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions))
2. **Try rung 1 in your head.** Could one call with retrieval and examples do it? For many applications that "is usually enough." If yes, stop. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
3. **Ask whether the steps are predictable.** If the task can be "cleanly decomposed into fixed subtasks", or sorted into "distinct categories", or split into independent subtasks, it is a workflow. Pick the pattern from the table in section 3.4. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
4. **If the steps are not predictable, consider one agent.** This is the case where it is "difficult or impossible to predict the required number of steps." ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
5. **Consider multi-agent only if one agent has a named problem.** The valid reasons are heavy parallel work, information that exceeds a single context window, or numerous complex tools. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
6. **Check independence.** If the parts depend on each other or must share the same context, multi-agent fits poorly. Stay on rung 3. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
7. **Check value against cost.** The task's value must justify the token cost. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
8. **Write the decision record.** Fill in the five sections, plus the rejected alternatives, the relative cost and the reopening trigger. Set Status to "proposed". (The extra items and the Status rule are team advice.)
9. **Measure, then accept.** Change Status to "accepted" only after a measured comparison, like the one you ran in 6.4. (Team advice, not from the docs.)

### What happens inside rung 4, step by step

This walk follows Anthropic's research system and the SDK docs.

1. The lead agent receives the request and plans how to split it. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
2. The lead agent calls the `Agent` tool once for each piece of work. Each call carries a prompt string. In the message stream you see this as a `tool_use` block (a message part that records the model asking to call a tool) whose `name` is `"Agent"`. Older versions used the name `"Task"`, so match both. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
3. Each subagent starts with a fresh context window. It sees its own `prompt`, the Agent tool's prompt string, the project CLAUDE.md and its tool definitions. It does not see the parent's history. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
4. The subagents work in parallel, and by default each one runs in the background. The `Agent` tool result then has `status: "async_launched"` and the report arrives in a later turn. Each makes its own API requests, and those count toward the query's `total_cost_usd`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
5. Each subagent returns condensed findings. Only its final message reaches the lead agent. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system), [subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
6. The lead agent synthesises the results and decides whether more research is needed. If so, it delegates again. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
7. The lead agent waits when its next action needs a report: the call then blocks and returns `status: "completed"`. You can also ask in the prompt for it to wait (the docs' example: "run the test-runner agent and wait for it"). ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) Anthropic's research system waited for each batch of subagents, which the article calls a synchronous bottleneck. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

### Estimating cost and latency before you build (added 2026-11, deepening)

A decision record should carry a number, not just "far higher". Here is the method. The method and the example numbers are the content team's arithmetic. The prices are from the pricing page as shown on 2026-11-27. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**Prices per million tokens (MTok), base input / output:**

| Model | Input | Output |
|---|---|---|
| Claude Sonnet 5.5 | $2 | $10 |
| Claude Opus 5.5 | $4 | $20 |
| Claude Haiku 5.5 | $0.10 (prompts up to 100,000 tokens; $0.50 above) | $0.50 (up to 100,000; $2.50 above) |
| Claude Haiku 4.5 | $1 | $5 |
| Claude Opus 5 | $5 | $25 |
| Claude Sonnet 4.6 | $3 | $15 |

**Multipliers.** (Prompt caching, cache read and cache write, and the Batch API are defined in section 3.10. Topic 2.6 teaches caching; topic 11.3 teaches batch work.) Cache read costs 0.1x base on most models and 0.05x on Opus 5.5 and Sonnet 5.5 ($0.10 per MTok for Sonnet 5.5). A 5-minute cache write costs 1.25x, a 1-hour write 2x. The Batch API gives a 50 percent discount on input and output, and the multipliers stack with caching. **Fast mode** is a faster-output option sold at a higher price (topic 11.3 covers latency and cost levers). It gives "up to 2.5x higher output tokens per second at premium pricing" (for example Opus 5.5 at $8 input / $40 output per MTok) and is not available with the Batch API.

**Cost method:** tokens per call x number of calls x price, then multiply by tasks per month, then compare with the value of one task.

**Worked example (invented numbers, on Sonnet 5.5, no caching):**

- *Agent loop, 10 turns,* 20,000 input and 500 output tokens per turn on average. Input: 200,000 tokens x $2/MTok = $0.40. Output: 5,000 tokens x $10/MTok = $0.05. About **$0.45** per task.
- *Fixed workflow, 3 steps,* 3,000 input and 400 output tokens per step. Input: 9,000 x $2/MTok = $0.018. Output: 1,200 x $10/MTok = $0.012. About **$0.03** per task.

The ratio is about 15. That comes from our invented numbers, not from Anthropic. Do not confuse it with Anthropic's 15x figure.

**Add the overhead.** A tool-using design pays extra tokens on every request: the `tools` parameter (names, descriptions, schemas), the `tool_use` and `tool_result` blocks, and a tool-use system prompt. That system prompt is 286 tokens (auto/none) on Sonnet 5.5, Opus 5.5 and Haiku 5.5. The bash tool definition adds 325 tokens on Claude 4.7+ models. Web search costs "$10 USD per 1,000 searches" on the Claude API. Web fetch has no extra charge beyond tokens (page sizes the pricing page gives: 10 kB is about 2,500 tokens, 100 kB about 25,000, a 500 kB PDF about 125,000).

**Check your token counts.** A **tokenizer** is the part that splits text into tokens (topic 1.8 teaches tokens). Claude 4.7 and later models use a newer tokenizer that "produces approximately 30% more tokens for the same text", so an estimate made on an older model undercounts. To see the tokens for a request on a specific model, "count it with Token counting and that model's ID". Then re-measure with real usage data.

**Latency method.** Calls in sequence x (time to first token plus output tokens divided by output speed). Parallel branches take as long as the slowest branch. **Time to first token (TTFT)** is "the time it takes for the model to generate the first token of the response, from when the prompt was sent". It matters when you stream. Levers the latency page lists: choose the model (Haiku 5.5 "offers the fastest response times"), use `effort` (a request setting, passed inside the `output_config` parameter, that the page calls its main control for speed and cost; for example `output_config={"effort": "low"}`; topic 3.1 covers effort level and topic 11.3 covers latency work), shorten the prompt and output, and stream. The page advises first engineering a prompt that works, then reducing latency. ([reducing latency](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency)) **What could not be verified:** no pages opened give output-speed or TTFT figures for any model. Measure instead of trusting a number.

### A criteria table for the record (added 2026-11, deepening)

Team advice. Put designs in columns and these criteria in rows. Choose the simplest column that satisfies every row.

| Criterion | Question to answer with a fact |
|---|---|
| Steps known in advance | Can you write them before seeing input? |
| Shared context | Must parts see the same information? |
| Cost ceiling | What is the most one task may cost? |
| Latency ceiling | What is the longest anyone may wait? |
| Testability | Can each step be tested alone? |
| Blast radius | What is the worst action, and can it be undone? |
| Human checkpoint | Which actions need approval first? |
| Observability need | What must the trace show? |

---

## 5. Small working example

This section has two samples, plus two added later (Samples 3 and 4, after Sample 2). The first is a filled-in decision record, which is the main skill of this topic. The second is optional code that shows what rung 4 costs you in configuration.

### Sample 1 — a filled-in decision record (document, not code)

**The problem.** A team wants release notes each week. The input is a list of merged changes, each with a title and a description. The output is one page with three headings: New, Fixed, Breaking. Someone on the team suggests "a multi-agent system, one agent per heading, because parallel is faster".

```text
# ADR 1: Fixed workflow for weekly release notes

Status: proposed

Context:
- Input is a list of merged changes, each with a title and a description.
- Output is one page with three headings: New, Fixed, Breaking.
- The steps are the same every week: classify each change, then write each section.
- The job runs once a week. Nobody waits on it live.
- All the input fits in one request.
- A change placed under the wrong heading is a visible error.

Decision:
We will build a fixed workflow. Step 1 classifies each change into one of the
three headings. Step 2 writes each section from the changes in it. A check in
code between the steps confirms every change has exactly one heading.

Rejected alternatives:
- Single LLM call: not rejected on evidence. We will measure it first on four
  past weeks. If it passes, this record is superseded by the simpler design.
- Single agent: the steps are known in advance, so the model has nothing to decide.
- Multi-agent: the input fits one context window, and nobody waits on the result,
  so parallel speed has no value here. Token cost would be far higher.

Consequences:
- Positive: the same steps run every time, so results are predictable.
- Positive: the check between steps catches a change with no heading.
- Negative: a fourth heading needs a code change.
- Negative: two model steps cost more and take longer than one call.
- Neutral: no agent loop, so no turn limit to manage.

Reopen if: a single call passes the four-week test, or the input stops
fitting in one request.
```

Document template, not code: there is nothing to run. Headings from [Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions). The layout is the brief's own skeleton, not a verbatim sample from that page. The "Rejected alternatives" and "Reopen if" lines are team advice, not part of Nygard's five sections.

**What each important part does**

- **Title** is a short noun phrase that names the choice, not the problem. ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions))
- **Status: proposed** because nothing has been measured yet. (Team advice.)
- **Context** holds only facts. None of the six lines says which design is best. A reader can check each line against reality. This is what "value-neutral" means. ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions))
- **Decision** starts "We will" and is written in full sentences in the active voice. ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)) The pattern chosen is prompt chaining with a check between steps, which fits a task that "can be easily and cleanly decomposed into fixed subtasks." ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
- **Rejected alternatives** answers the "parallel is faster" suggestion with facts from the Context. Parallel work pays off for wide, independent work or information that exceeds one context window. Neither is true here. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- **The single-call line is honest.** The record does not claim rung 1 fails. It says rung 1 has not been measured, and it commits to measuring it. That follows the simplicity rule. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
- **Consequences** lists negatives as well as positives. Nygard asks for all results, "positive, negative and neutral". ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions))
- **Reopen if** names the evidence that would change the decision. (Team advice.)

Notice what this first record does not contain: a dollar figure. It says "far higher" and stops. (Updated 2026-11, deepening: prices are now known, so a stronger record would add a measured or estimated figure using the method in section 4 and Sample 3 below.) Do not invent numbers in a decision record: estimate them from stated prices and token counts, and say how you did it.

### Sample 2 — one subagent with spending limits (learning prototype, optional)

This shows the smallest possible rung 4: a lead agent with one subagent, and three limits on what it can spend.

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, AgentDefinition, ResultMessage


async def main():
    try:
        async for message in query(
            prompt="Use the code-reviewer agent to review the authentication module for security issues",
            options=ClaudeAgentOptions(
                allowed_tools=["Read", "Grep", "Glob", "Agent"],
                agents={
                    "code-reviewer": AgentDefinition(
                        description="Expert code review specialist. Use for quality, security, and maintainability reviews.",
                        prompt="You are a code review specialist. Identify security vulnerabilities. "
                               "Be thorough but concise in your feedback.",
                        tools=["Read", "Grep", "Glob"],  # read-only
                        model="sonnet",
                    ),
                },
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

Not run by the content team — you will run and verify it in the lab.

Adapted from two reference samples in the SDK docs, merged into one. What we changed: we kept one of the two subagents (`code-reviewer`) and dropped `test-runner`; we shortened the subagent's `prompt`; we removed `"Bash(npm test *)"` from `allowed_tools`; we named the subagent in the top-level prompt; and we print the result subtype and cost instead of the result text. The `env` limits, `max_budget_usd` and the `try` / `except` come from the docs' limits sample unchanged. Source: [subagents](https://code.claude.com/docs/en/agent-sdk/subagents)

**What each important part does**

- `agents={...}` is the option that defines subagents. Each key is the subagent's name. Each value is an `AgentDefinition`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `description` is required. It tells Claude when to use this subagent. The lead agent reads it to decide whether to delegate. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `prompt` is required. It is the subagent's system prompt. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `tools` is optional. Here it limits the subagent to three read-only tools. If you leave it out, the subagent inherits every tool available to subagents. Listing a tool here does not pre-approve it. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `model` is optional. It takes an alias such as `'sonnet'`, `'opus'`, `'haiku'` or `'inherit'`, or a full model ID. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `"Agent"` in `allowed_tools`. The page says Claude invokes subagents through the `Agent` tool, and every example on it lists `"Agent"` in `allowed_tools`, commented "Auto-approve these tools". ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) The page does not say what happens if you leave it out. Our inference (not documented there) is that delegation is then not auto-approved, so it may be denied or prompt. Confirm by reading the `tool_use` and `tool_result` blocks in the message stream. Recall from 6.1 that `allowed_tools` pre-approves tools and does not restrict them.
- By default a spawned subagent runs in the background, so you may see an `Agent` tool result with `status: "async_launched"`. That is normal. The report arrives in a later turn. If you want the lead to wait, say so in the prompt. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- The prompt says "Use the code-reviewer agent to ...". If Claude does not delegate, the docs' advice is to mention the subagent by name in the prompt and to write a clear `description`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` limits nesting. A subagent can start its own subagents, which makes "a tree of agents". The default depth is 3. Setting it to `"1"` stops nesting. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` limits how many subagents run at once. The default is 20. At the limit, the call returns `Concurrent subagent limit reached`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `env={...}` is how these two limits are set. Its values are merged on top of the inherited environment. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `max_budget_usd=5.0` is the spending limit for the whole query, subagents included. It has no default: with no value set, there is no limit. At the limit, the call returns `Budget limit reached` and the result subtype is `error_max_budget_usd`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- `message.total_cost_usd` includes the subagents' API requests. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- The `try` / `except` is needed because a single-shot `query()` raises an exception after it yields an error result. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**The point of this sample for your decision.** One subagent added two required fields, two optional fields, one extra tool approval, two environment limits and a budget. Each is a thing to get right and to maintain. That is part of the cost of rung 4, and it belongs in the Consequences section of any record that chooses it.

**What this prototype does not do**

- It does not prove multi-agent is the right choice for a code review. It only shows the mechanics.
- It does not handle one subagent failing. That is topic 6.6.
- It assumes the three limits behave as documented. They apply from Python SDK v0.2.127. Check your installed version. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

### Sample 3 — a cost estimator for the record (learning prototype) (added 2026-11, deepening)

This turns the arithmetic from section 4 into a function. It makes no model call. The prices are copied from the pricing page as shown on 2026-11-27. Re-check them before you use them. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

```python
# USD per million tokens, Claude Sonnet 5.5 (pricing page, 2026-11-27).
PRICE_IN = 2.00
PRICE_OUT = 10.00


def cost_usd(calls, in_tokens, out_tokens):
    """Cost of `calls` model calls, each with the given average tokens. No caching."""
    return calls * (in_tokens * PRICE_IN + out_tokens * PRICE_OUT) / 1_000_000


agent = cost_usd(calls=10, in_tokens=20_000, out_tokens=500)
workflow = cost_usd(calls=3, in_tokens=3_000, out_tokens=400)

print(f"agent loop:     ${agent:.3f} per task")
print(f"fixed workflow: ${workflow:.3f} per task")
print(f"ratio:          {agent / workflow:.0f}x")
print(f"per month at 10,000 tasks: ${agent * 10_000:,.0f} vs ${workflow * 10_000:,.0f}")
```

Not run by the content team — you will run and verify it in the lab.

Based on the brief's worked estimate, not on a reference sample. By our arithmetic it should print about `$0.450`, `$0.030` and `15x`. Verify that when you run it.

**What each important part does**

- `cost_usd` is the section 4 method: calls x (input tokens x input price + output tokens x output price), divided by one million.
- The token counts are invented. Replace them with real usage data from your own runs. In a real agent loop, input grows each turn, so 20,000 is an average, not a fixed size.
- The sample ignores caching, tool-definition overhead and the Batch discount. Each would change the answer (section 4).
- The last line shows why a small per-task gap matters: it is multiplied by every task you run.

### Sample 4 — the same decision as a Y-statement (document, not code) (added 2026-11, deepening)

Here is the release-notes decision from Sample 1, squeezed into one sentence. This is our own application of the template. Only the six-part wording comes from the source. ([Y-statement](https://ozimmer.ch/practices/2020/04/27/ArchitectureDecisionMaking.html))

```text
In the context of the weekly release notes job,
facing the need for predictable output with a wrong heading counting as a visible error,
we decided for a two-step fixed workflow with a code check between the steps
and neglected a single agent and a multi-agent design
to achieve the same steps every run and a testable check between them,
accepting that a fourth heading needs a code change and that two calls cost more than one.
```

Document template, not code: there is nothing to run. Put this at the top of the full record. It forces you to name the alternatives you neglected and the drawback you accept.

---

## 6. Real-world use

**Anthropic's own multi-agent system**

Anthropic's research system is a production example of rung 4. A lead agent coordinates and delegates to subagents that run in parallel. Each has its own context window and returns condensed findings. The lead synthesises and decides whether more research is needed. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

Three things from that article matter for your decisions.

- **Why it paid off.** Research is breadth-first work with independent directions. The article reports that token usage alone explained "80% of the variance" in performance on BrowseComp, a benchmark the article uses. Spreading work over several context windows lets the system spend more tokens on the problem. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- **What it cost.** About 15 times more tokens than chats, against about 4 times for agents. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- **The size was scaled to the question.** The article's guide: simple fact-finding, one agent with "3-10 tool calls"; direct comparisons, "2-4 subagents with 10-15 calls each"; complex research, "more than 10 subagents with clearly divided responsibilities." ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)) So even inside a multi-agent product, simple queries get the simple treatment.

**What went wrong in production**

The same article reports these failure modes. Each is a negative consequence you may need to list. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

- Early agents spawned excessive subagents for simple queries.
- Vague delegation caused duplicated work and gaps. Subagents needed explicit objectives, output formats, tool guidance and task boundaries.
- "minor changes cascade into large behavioral changes".
- **Non-determinism** (the same input giving different runs) made debugging harder, and the team needed full production tracing.
- Lead agents wait for each batch of subagents: a synchronous bottleneck.

**Decision logs in a real project**

- Each decision gets its own ADR. The set of them is the decision log. ([adr.github.io](https://adr.github.io/))
- Status moves over time: "proposed", then "accepted", and later "deprecated" or "superseded". ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)) So you do not delete an old record when the design changes. You mark it superseded and write a new one.
- Each record stays short: "one or two pages long". ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions))

**Production concerns to cover in a record (team advice, not from the docs)**

- **Cost:** state it relative to the simpler option. Treat the 4x and 15x figures as an order-of-magnitude warning, not a prediction. They come from one research system and may not transfer.
- **Observability:** a design with more moving parts needs more tracing. Topic 9.5 covers tracing.
- **Security:** each agent's tool list is part of the design. Tool restriction is one of the four subagent benefits. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) Topic 10.3 covers least-privilege access.

**More production concerns for the record (added 2026-11, deepening; team advice, not from the docs)**

These extend the three bullets above.

- **Stops in code:** an iteration cap and a spend cap (`max_budget_usd`, depth and concurrency limits from section 5).
- **Per-step timeouts,** so one stuck step cannot hold the whole run. Mechanism below.
- **A full trace per run.** The multi-agent article reports full production tracing was needed because of non-determinism. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- **A named owner** for the prompts and tool descriptions. Put the owner's name in the record's header. Failure mode: a prompt edit nobody reviews changes behaviour (the multi-agent article reports "minor changes cascade into large behavioral changes"), and nobody is accountable.
- **An evaluation set** run before and after any architecture change. Rule below.
- **A rollback path.** Rule below.
- **Approval placement and blast radius:** list which steps can write, send or delete, and where the human checks (section 3.7).
- **Surface:** record which surface you built on and why (section 3.10).

**Timeouts: how to enforce one around `query()` (added 2026-11, deepening; learning prototype)**

`query()` is an async iterator, so a timeout must wrap the whole loop. Python's standard library does this with `asyncio.wait_for(awaitable, timeout)`. (Topic 1.4 teaches timeouts in async code.) The SDK names come from the reference code; the wrapper is the content team's sketch.

```python
import asyncio
from claude_agent_sdk import query, ClaudeAgentOptions, ResultMessage


async def run_step(prompt, options: ClaudeAgentOptions, seconds: float):
    cost = None  # only known once the final ResultMessage arrives

    async def consume():
        nonlocal cost
        async for message in query(prompt=prompt, options=options):
            if isinstance(message, ResultMessage):
                cost = message.total_cost_usd
        return cost

    try:
        return await asyncio.wait_for(consume(), timeout=seconds)
    except asyncio.TimeoutError:
        print(f"step timed out after {seconds}s; cost seen so far: {cost}")
        return None
```

Not run by the content team — you will run and verify it in the lab.

- Python's documentation says: "If a timeout occurs, it cancels aw and raises TimeoutError." It also says `wait_for` "will wait until the future is actually cancelled, so the total wait time may exceed the timeout". From Python 3.11 it raises the built-in `TimeoutError`, and `asyncio.TimeoutError` became an alias of it, so the `except asyncio.TimeoutError` in the sketch works on 3.10 and on 3.11 or later. ([asyncio.wait_for](https://docs.python.org/3/library/asyncio-task.html#asyncio.wait_for), [asyncio exceptions](https://docs.python.org/3/library/asyncio-exceptions.html))
- **What happens to the cost already spent.** Work done before the timeout was still billed. In this sketch `cost` stays `None` on a timeout, because the cost field arrives in the final `ResultMessage` (our reading of the reference code). Whether cancelling stops an in-flight request or a running subagent is not documented in the brief, so check it in the lab. Keep `max_budget_usd` set as the backstop; the timeout limits time, the budget limits money. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- Failure mode: a timeout with no retry rule silently drops a step. Decide in the record whether a timed-out step is retried, skipped or fails the run. (Team advice.)

**Evaluation set: the before/after rule (team advice, not from the docs) (added 2026-11, deepening)**

1. Before any architecture change, run the evaluation set several times on the current design and record the pass rate, cost and latency. One run proves little (topic 9.1 teaches task sets, pass criteria and repeated runs; topic 9.3 builds the harness).
2. Make the change.
3. Run the same set the same number of times.
4. Put a trigger in the record, for example: "reopen this decision if the pass rate falls below 90 percent over 5 runs". The 90 percent and 5 are example numbers, not a standard. Choose your own from the cost of a wrong answer.
5. Failure mode: changing the set and the design together, so the two results cannot be compared.

**Rollback: what to version (team advice, not from the docs) (added 2026-11, deepening)**

A design change can be reverted only if every part that defines behaviour is stored under version control (topic 13.1 teaches git). Keep these together under one tag:

- the system prompt, and each subagent's `prompt` and `description`;
- the tool descriptions;
- each `AgentDefinition` (its `tools` and `model` fields) and the options: `allowed_tools`, `max_budget_usd`, and the two `env` limits;
- the evaluation set and its last result.

Rollback steps: redeploy the previous tag, rerun the evaluation set to confirm the old pass rate, then edit the decision record. Do not delete the new ADR. Mark it "superseded", and add a new record that points back to the one you restored, as section 6 describes for status. ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)) Topic 13.7 teaches deployment and rollback. Failure mode: the prompt is rolled back but the tool descriptions are not, and the old design behaves like neither version.

**Frameworks**

Anthropic's advice on frameworks is part of the same simplicity rule: "start by using LLM APIs directly: many patterns can be implemented in a few lines of code." "If you do use a framework, ensure you understand the underlying code." Frameworks "often create extra layers of abstraction that can obscure the underlying prompts". ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

---

## 7. Limits, alternatives and trade-offs

**The trade-offs by rung**

| Rung | You gain | You pay |
|---|---|---|
| Single LLM call | Lowest cost and wait. | It cannot take several steps or use the result of one step in the next. |
| Fixed workflow | "predictability and consistency for well-defined tasks". | It cannot handle steps you did not write. |
| Single agent | Flexibility when the steps cannot be predicted. | Latency and cost. About 4x the tokens of chat in Anthropic's system. |
| Multi-agent | Parallel work, separate context windows, specialised prompts, restricted tools. | About 15x the tokens of chat in Anthropic's system, plus coordination failures and harder debugging. |

Sources: [building effective agents](https://www.anthropic.com/engineering/building-effective-agents), [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system), [subagents](https://code.claude.com/docs/en/agent-sdk/subagents). The first row's "you pay" cell is the content team's reasoning from the definition of a single call, not a quote.

**Limits of this method**

- **The cost figures are from one system.** The 4x and 15x numbers describe Anthropic's research system. The brief found no other benchmark comparing the three designs. Do not quote them as what your system will cost.
- **The ladder is a simplification.** Real systems mix rungs. A fixed workflow can contain one step that is an agent. Routing can send easy inputs to a single call and hard ones to an agent. (Content team's reasoning, built from the routing pattern in [building effective agents](https://www.anthropic.com/engineering/building-effective-agents).)
- **A record is only as good as its Context.** If the facts in it are wrong, a well-argued decision is still wrong. (Team advice.)
- **The procedure does not replace measurement.** It tells you where to start. Topic 6.4's comparison tells you whether you were right.

**When not to use multi-agent**

- The pieces of work must share the same context or depend on each other. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- The work is mostly sequential, as most coding tasks are compared with research. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- The task's value does not justify the token cost. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))
- Your only reason is "parallel is faster". Parallel only helps when the subtasks are independent. (Team advice, resting on the point above.)

**When not to use an agent at all**

- You can write the steps down in advance. A workflow gives "predictability and consistency". ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))
- One well-prepared call is enough. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

**The industry counterpoint: "Don't Build Multi-Agents" (added 2026-11, deepening)**

Cognition (June 12, 2025) argues against multi-agent designs. Read it next to Anthropic's article. ([Cognition](https://cognition.com/blog/dont-build-multi-agents))

- **Two principles:** "Share context, and share full agent traces, not just individual messages" and "Actions carry implicit decisions, and conflicting decisions carry bad results". The author suggests ruling out any architecture that does not follow both by default.
- **The argument:** multi-agent setups are fragile. Agents cannot yet reliably hold the long-context, proactive back-and-forth humans use to settle disagreements, so decisions are spread out and context is not shared well enough.
- **The Flappy Bird example:** one subagent builds a background that looks like Super Mario Bros. Another builds a bird that does not match. The final agent must reconcile mismatched pieces. A second version that shares context still produced conflicting assumptions and mismatched styles.
- **Its simple option:** a single-threaded linear agent, whose context stays continuous. The limit: very large tasks can overflow the context window. For long tasks it suggests a separate model that compresses history into key details, events and decisions. It says this is hard to get right (Cognition fine-tuned smaller models for it), and that even this eventually hits a limit. The post carries no updates or addenda.

**How the two views fit.** Anthropic says multi-agent suits breadth-first work and fits poorly where agents must "share the same context". Cognition's first principle is about shared context. Both pages treat shared context and dependencies as the deciding factor. (That they "agree on the deciding factor" is our reading. Each quoted half is from its own page.) ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system), [Cognition](https://cognition.com/blog/dont-build-multi-agents)) A practical rule: wide, independent, read-heavy work leans to Anthropic's side. Tightly coupled work, such as writing code where pieces must match, leans to Cognition's.

**When not to write a decision record**

An ADR is for a decision that is architectural: "a justified design choice that addresses a functional or non-functional requirement". ([adr.github.io](https://adr.github.io/)) A choice that is trivial to reverse, such as the wording of one prompt, does not need one. (The second sentence is team advice.)

**Alternatives to the Nygard layout**

Other templates exist. The ADR overview site credits Nygard's 2011 post and links to further ADR material, and the ADR repository links to many templates. ([adr.github.io](https://adr.github.io/), [ADR repository](https://github.com/joelparkerhenderson/architecture-decision-record)) (Updated 2026-11, deepening: the main text uses Nygard's five sections, and section 3.11 now teaches the Y-statement and MADR formats. The other templates linked from the ADR repository, and MADR's "bare" and "minimal" templates, were still not read.)

---

## 8. Common mistakes

**1. Starting at the top of the ladder**

- *How to spot it:* the record chooses multi-agent, and the rejected alternatives contain no measured failure of a simpler design. Words like "might", "could" and "more powerful" stand in for evidence.
- *How to fix it:* start from the simplest solution and add complexity "only ... when needed". Name the measured failure of the rung below, or go down a rung. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

**2. "Multi-agent is better because it is parallel"**

- *How to spot it:* the subtasks need each other's results, or all need the same background.
- *How to fix it:* check independence first. Multi-agent fits poorly where agents must "share the same context" or have many dependencies. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

**3. Forgetting rung 1**

- *How to spot it:* the record compares workflow, agent and multi-agent, and never mentions a single call.
- *How to fix it:* add it to the rejected alternatives with a reason, or test it. A single call with retrieval and examples "is usually enough" for many applications. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

**4. Choosing an agent when the steps are known**

- *How to spot it:* you can list the steps on paper before seeing any input, yet the design lets the model choose them.
- *How to fix it:* use a fixed workflow. Agents are for problems where it is "difficult or impossible to predict the required number of steps." ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

**5. A Context section that argues**

- *How to spot it:* the Context contains opinions such as "a workflow would be too rigid".
- *How to fix it:* rewrite each line as a fact someone could check. Context holds value-neutral facts. Opinions go in the Decision. ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions))

**6. Consequences with no negatives**

- *How to spot it:* every line under Consequences is good news.
- *How to fix it:* list all results, "positive, negative and neutral". For multi-agent, start from the reported failure modes in section 6. ([Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions), [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

**7. Quoting 4x and 15x as a forecast**

- *How to spot it:* the record says "this will cost 15 times more".
- *How to fix it:* say the figures come from one research system and use them as an order-of-magnitude warning. Then measure your own. (Team advice. Figures from [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system).)

**8. Marking the record "accepted" before measuring**

- *How to spot it:* Status is "accepted" and no comparison has been run.
- *How to fix it:* keep it "proposed" until a measured comparison, as in 6.4, is done. (Team advice. Status values from [Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions).)

**9. Vague delegation**

- *How to spot it:* two subagents do the same work, or a part of the task is done by nobody.
- *How to fix it:* give each subagent an explicit objective, an output format, tool guidance and task boundaries. Remember the only content that passes from parent to subagent is the Agent tool's prompt string. The subagent also sees its own system prompt, the project CLAUDE.md and its tool definitions, but not the parent's history. ([multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system), [subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**10. No limits on a multi-agent run**

- *How to spot it:* no `max_budget_usd`, and the depth and concurrency settings are left at their defaults (3 and 20). Cost climbs, or a simple query spawns many subagents.
- *How to fix it:* set `max_budget_usd`, `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` and `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**11. The lead agent never delegates**

- *How to spot it:* the message stream has no `tool_use` block named `"Agent"` (or `"Task"` in older versions), or it has one whose `tool_result` shows a denial. Read both block types. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents))
- *How to fix it:* name the subagent in the prompt and write a clear `description`. ([subagents](https://code.claude.com/docs/en/agent-sdk/subagents)) Also list `"Agent"` in `allowed_tools`, as the page's examples do. That it is needed for unprompted delegation is our inference, so confirm it in the message stream.

**12. Hiding the design behind a framework**

- *How to spot it:* you cannot say what prompt is actually sent at each step.
- *How to fix it:* start with the LLM API directly. If you use a framework, "ensure you understand the underlying code." ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

**13. Ignoring compounding errors (added 2026-11, deepening)**

- *How to spot it:* a design with many unchecked model steps, or a free agent with no stop, and no per-step test.
- *How to fix it:* prefer a known number of steps you can test one by one. For an agent, add stopping conditions and "extensive testing in sandboxed environments". Use p^n only as a warning, then measure with repeated runs. ([building effective agents](https://www.anthropic.com/engineering/building-effective-agents))

**14. Approval after the damage, or on every step (added 2026-11, deepening)**

- *How to spot it:* the human is asked after a delete or send has happened, or is asked about every small read.
- *How to fix it:* put read-only steps in the autonomous part and put a gate before steps that modify things. (Approval-before-high-stakes is from [safe and trustworthy agents](https://www.anthropic.com/research/our-framework-for-developing-safe-and-trustworthy-agents). The "not every step" part is team advice.)

**15. Splitting into agents to fix a context problem you have not measured (added 2026-11, deepening)**

- *How to spot it:* the record says "the context is too big" with no measured failure, and no mention of compaction or just-in-time retrieval.
- *How to fix it:* try the cheaper answers first, and tie any split to a measured failure. Splitting is the answer that adds coordination cost. ([context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents))

**16. Subagents that need shared context (added 2026-11, deepening)**

- *How to spot it:* subagent outputs do not fit together, for example mismatched styles or conflicting assumptions, as in Cognition's example.
- *How to fix it:* give the work to one agent, or pass the needed context in the `Agent` tool's prompt string, remembering it is the only content that passes from parent to subagent. ([Cognition](https://cognition.com/blog/dont-build-multi-agents), [subagents](https://code.claude.com/docs/en/agent-sdk/subagents))

**17. Estimating cost with stale prices or the wrong tokenizer (added 2026-11, deepening)**

- *How to spot it:* the estimate cites no price date and no model, or it was counted on an older model.
- *How to fix it:* state the model and the date of the prices, count tokens with the target model's ID, and remember Claude 4.7 and later models produce about 30% more tokens for the same text. ([pricing](https://platform.claude.com/docs/en/about-claude/pricing))

**18. Treating the surface as the pattern (added 2026-11, deepening)**

- *How to spot it:* "we will use Managed Agents, so we need multi-agent", or the reverse.
- *How to fix it:* decide the pattern first, then the surface. Each pattern can be built on more than one surface (our framing). Note that Managed Agents is a beta and is not eligible for Zero Data Retention (except self-hosted) or HIPAA BAA coverage. ([Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. Name the four rungs and say, for each, who decides what happens next. Then give the one question that separates a fixed workflow from a single agent, and explain why "it might not be enough" is not a reason to climb a rung.
2. A colleague says: "Let's use three subagents. It will be faster because they run in parallel." What two things would you check before agreeing? What does a subagent see when it starts, and what does the lead agent get back?
3. List the five sections of a Nygard decision record and say what belongs in each. Why is the Context section the one a reviewer reads most carefully, and why should a new record say "proposed" and not "accepted"?

**Added prompts (added 2026-11, deepening).** Answer these as well.

4. Anthropic and Cognition seem to disagree about multi-agent systems. State each side in your own words, and say what single factor decides which side fits your problem. Then name three answers to a context that is too big, and say which adds coordination cost.
5. Estimate the cost of one task for an agent loop and for a fixed workflow, using the method in section 4 with numbers you choose. Name three things your estimate leaves out. Say why the p^n example is a warning and not a measurement.
6. Take Problem B below. Say which steps should run without a human, which should wait for approval, and which surface (Agent SDK, Client SDK, Managed Agents) you would pick, and why. Write your choice as a one-sentence Y-statement.

**The three problems for your lab.** In the lab you will write one decision record for each of these. They are stated here so you can start thinking. Write your own decision for each problem before you open the lab. The lab's "You should see" notes for A, B and C do state a defensible answer, so read each one only after you have written yours.

- **Problem A.** A finance team receives supplier invoices as text. From each one they need the same six fields, checked, then saved as structured data.
- **Problem B.** A test in a code repository fails. Nobody knows which file holds the fault or how many files must be read to find it. The fix must make the test pass.
- **Problem C.** A team must compare twelve software vendors against the same list of questions. Each vendor's public documentation is long. The answer for one vendor does not depend on any other vendor.

---

## 10. Sources

All taken from this topic's `resources.md`.

- Building effective agents (Anthropic) — https://www.anthropic.com/engineering/building-effective-agents
- How we built our multi-agent research system (Anthropic) — https://www.anthropic.com/engineering/multi-agent-research-system
- Subagents in the SDK — https://code.claude.com/docs/en/agent-sdk/subagents
- Documenting Architecture Decisions (Nygard) — https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions
- ADR overview — https://adr.github.io/
- Architecture decision record repository — https://github.com/joelparkerhenderson/architecture-decision-record
- `claude-agent-sdk` on PyPI (version 0.2.189, Python 3.10+, install with `pip install claude-agent-sdk`) — https://pypi.org/project/claude-agent-sdk/

**Sources added 2026-11, deepening**

- Don't Build Multi-Agents (Cognition, June 12, 2025) — https://cognition.com/blog/dont-build-multi-agents
- Effective context engineering for AI agents (Anthropic) — https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
- Our framework for developing safe and trustworthy agents (Anthropic, Aug 4, 2025) — https://www.anthropic.com/research/our-framework-for-developing-safe-and-trustworthy-agents
- Pricing (Claude Platform docs) — https://platform.claude.com/docs/en/about-claude/pricing
- Reducing latency (Claude Platform docs) — https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-latency
- Agent SDK overview — https://code.claude.com/docs/en/agent-sdk/overview
- Managed Agents overview — https://platform.claude.com/docs/en/managed-agents/overview
- MADR — https://adr.github.io/madr/
- Y-statements (Zimmermann) — https://ozimmer.ch/practices/2020/04/27/ArchitectureDecisionMaking.html
- Python `asyncio.wait_for` (python.org) — https://docs.python.org/3/library/asyncio-task.html#asyncio.wait_for

**Not verified in the brief — check before relying on it**

- The code samples were adapted from the docs or the brief and have not been run.
- (Corrected 2026-11, deepening: prices are now in section 4.) Prices change, so re-check them. The code sample uses the alias `"sonnet"`; the brief lists model IDs `claude-sonnet-5-5`, `claude-opus-5-5`, `claude-haiku-5-5` and `claude-haiku-4-5-20251001` from the Managed Agents and latency pages.
- Autonomy levels and reversibility as a framework: no opened source defines levels or addresses irreversible actions. Only approval before high-stakes steps is sourced.
- A published formula or study of compounding error rates for agents: none opened. The p^n example is the content team's arithmetic.
- Output tokens-per-second or TTFT figures per model: none on the pages opened.
- The claude.com blog "A harness for every task: dynamic workflows in Claude Code" (linked from the Agent SDK overview as a hybrid-design source): not opened.
- MADR "bare" and "minimal" templates, Y-statement origin details, and the Agent SDK and Managed Agents quickstarts: not opened.
- The 4x and 15x token figures come from one Anthropic research system. The brief found no other benchmark comparing fixed workflow, single agent and multi-agent.
- Nygard's original template text could not be opened. The five sections come from his article. The record layout in section 5 is the brief's own.
- The Agent SDK quickstart was not re-opened for this topic. The `ANTHROPIC_API_KEY` environment variable is taken from the 6.1 brief.
- The publication dates of the two Anthropic articles were not shown in the text the brief read.
- MADR "bare" and "minimal" templates and the other ADR-repository templates were not read.
- (Updated 2026-12-01) The Python `asyncio.wait_for` page (https://docs.python.org/3/library/asyncio-task.html#asyncio.wait_for) is now in resources.md (facts 57 to 59) and its claims in section 6 were checked against it. Whether cancelling a `query()` loop stops in-flight requests or running subagents is not documented on any page opened (resources.md fact 60). Check it in the lab.
