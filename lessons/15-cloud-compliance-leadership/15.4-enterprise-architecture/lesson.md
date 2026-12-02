# 15.4 Enterprise architecture for agentic systems: reference patterns, quality requirements, decision records

**Outcome:** you can write a reference architecture for agents in a large company, with decision records, using evidence from your three projects.

**Maturity:** this lesson mixes three levels. ([resources.md, section 6](resources.md))

- **Established:** architecture decision records, and quality reviews against "Well-Architected" pillars. Templates are published (MADR 4.0.0) and cloud-vendor guidance is long-standing. ([MADR](https://adr.github.io/madr/), [Azure pillars](https://learn.microsoft.com/en-us/azure/well-architected/pillars))
- **Established enough to name, but the vocabulary differs between vendors:** the basic agent patterns (prompt chaining, routing, parallelisation, orchestrator-workers, evaluator-optimizer, single agent with tools).
- **Emerging:** the heavier multi-agent patterns (group chat, magentic, swarm, hierarchical decomposition) and agent governance products (gateway: Emerging; identity and registry: Emerging to Experimental, see below). The vendor pages themselves list cost, loop and stall risks for these patterns.
- **Added 2026-11 (deepening), by topic.** Established: SLI/SLO/error budgets, idempotency keys, queue-based load levelling, C4, arc42. Emerging: LLM gateways and tenant-isolation approaches (the verified guidance is Azure-specific). Emerging to Experimental: agent registries, agent identity (Entra instance modes are in preview), the official MCP Registry (preview), Claude Managed Agents (beta). Experimental as a combined practice: agent-specific fitness functions and architecture governance (the only sources are two Thoughtworks Radar entries, both off the current edition). ([resources.md, section 6](resources.md))

**Cost note:** this topic is writing, not code. It needs no install, no API key, no model call and no cloud account. The deliverable is a Markdown document with diagrams. ([resources.md, section 2](resources.md))

---

## 1. Why this matters

**In the job description**

- **R9** — "Document patterns and mentor engineers on effective agentic development practices." A reference architecture is the written form of your patterns. Decision records are the written form of your reasons. Topic 15.5 (leadership and mentoring) and topic 16.2 (system design interviews) both build on the document you write here.

**In real systems**

A large company does not build one agent. Many teams build many agents. Without a shared document, each team argues the same questions again: one agent or several, which tools, where a person must approve. Microsoft's guidance says it directly: "a decision that's made but never recorded will likely be forgotten, leading to repeated debates". ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))

The same guidance calls the decision record "one of the most important deliverables of a solution architect", because "your architecture is the accumulation of its decisions". ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))

You have now built three projects. This lesson turns what you learned in them into something another team can reuse.

---

## 2. Prerequisites

- **14.3 Project 2 — Prove and document.** This is the last of the three projects' "Prove and document" milestones (Project 1 at 7.3, Project 3 at 12.3, Project 2 at 14.3). Once 14.3 is done, all three projects are finished. You need all three, with their evaluation results, cost reports, security reviews, READMEs, diagrams and your `DECISIONS.md` entries. They are the evidence for this lesson.

The module 6, 9, 10 and 11 knowledge below is not a separate prerequisite. It comes through 14.3's own prerequisite chain. The lesson reuses these ideas without re-teaching them:

- Workflow and agent patterns, and choosing between them with a decision record (6.4, 6.5).
- Multi-agent orchestration (6.6).
- Evaluation, tracing, guardrails, approvals, audit logs, and cost measurement (modules 9, 10, 11).

**If a project is not in a usable state:** use the sample project descriptions in `MASTER.md` and invent numbers, but label every invented number as "assumed". ([resources.md, section 2](resources.md))

---

## 3. Concept in plain English

We take one idea at a time.

### 3.1 What a reference architecture is

A **reference architecture** is a short document that tells teams how to build a kind of system in your company. It names the parts every such system must have, the rules for each part, and the choices that are already made.

This definition is the content team's working definition. The sources in the brief do not define the term.

Teach it, and write it, as a short set of **layers and rules**, not as a diagram of products. The content team suggests these nine layers. The list is our suggestion, assembled from the vendor checklists cited in section 4. ([resources.md, section 7](resources.md))

1. Entry and identity
2. Orchestration (a fixed workflow or a single agent)
3. Tools and MCP access
4. Context and memory
5. Guardrails and approvals
6. Evaluation
7. Observability
8. Cost controls
9. Deployment

#### 3.1b Cross-check the layers against published references (added 2026-11, deepening)

No published reference architecture defines these nine layers. Two published references were opened. Use them as a cross-check, not as a copy source. ([resources.md, fact 82](resources.md))

- **Azure "Baseline Microsoft Foundry chat reference architecture".** Components it lists: Foundry Agent Service, Azure Cosmos DB for NoSQL, Azure Storage, Azure AI Search, Application Gateway, Web Application Firewall, Key Vault, Virtual Network, Private Link, Azure Firewall, Azure DNS, App Service, Azure Monitor, Application Insights, Microsoft Entra ID. ([Azure baseline](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/architecture/baseline-microsoft-foundry-chat))
- **AWS Agentic AI Lens, technology landscape.** Amazon Bedrock; AgentCore (Runtime, Gateway, Memory, Identity, Observability, Evaluations, Policy); Strands Agents; MCP and A2A. ([AWS Agentic AI Lens](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentic-ai-lens.md))

How to use them: for each of your nine layers, ask which product in each list fills it. For example, identity maps to Microsoft Entra ID and AgentCore Identity; tools map to AgentCore Gateway; observability maps to Azure Monitor and AgentCore Observability. A layer that no published component fills is worth a second look. A published component that fits none of your layers means a layer is missing. The mapping is the content team's method; the component lists are from the pages. Notice that the published lists are products. Your document stays as layers and rules, and each product choice gets its own ADR.

### 3.2 Reference patterns

A **pattern** is a named, reusable shape for a system. The first rule about patterns is to use as few as you can.

Microsoft describes three levels of complexity, lowest first. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))

| Level | What it is | When it fits |
|---|---|---|
| Direct model call | One call, no tools. | Classification, summarisation, translation. |
| Single agent with tools | One agent that loops over tool calls. | "Often the right default for enterprise use cases". Set iteration limits against infinite tool-call loops. |
| Multiagent orchestration | Several specialised agents, coordinated. | Only when a single agent cannot cope because of prompt complexity, tool overload or security requirements. It adds "coordination overhead, latency, and failure modes". |

The rule: "Use the lowest level of complexity that reliably meets your requirements." ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))

Anthropic says the same in other words: find "the simplest solution possible, and only increasing complexity when needed". Agents often trade latency and cost for task performance. ([Anthropic](https://www.anthropic.com/engineering/building-effective-agents))

Google Cloud agrees: "start with a single agent". Consider several agents when one agent has several distinct responsibilities, or when performance drops as the number of tools grows. For predictable tasks, a non-agentic solution may be more cost-effective. ([Google Cloud](https://docs.cloud.google.com/architecture/choose-design-pattern-agentic-ai-system))

**Workflow or agent.** Anthropic separates two things. **Workflows** are "systems where LLMs and tools are orchestrated through predefined code paths". **Agents** are "systems where LLMs dynamically direct their own processes and tool usage". ([Anthropic](https://www.anthropic.com/engineering/building-effective-agents))

**The same pattern has different names.** This is the trap for a document that many teams will read. Pick one name per pattern and state the others once.

| Idea | Anthropic name | Microsoft name | Google Cloud name |
|---|---|---|---|
| Steps in a fixed line; each takes the previous output | Prompt chaining | Sequential (also "pipeline") | Sequential |
| Classify the input, send it to a specialist | Routing | Handoff (also "routing, triage") | Coordinator |
| Several run at once; results are combined | Parallelization (sectioning or voting) | Concurrent (fan-out/fan-in) | Parallel |
| One produces, another critiques, in a loop | Evaluator-optimizer | Maker-checker loop (inside Group chat) | Review and critique |
| A central model delegates and combines | Orchestrator-workers | Magentic (manager builds and adapts a task ledger) | Hierarchical task decomposition |

Sources for the names: [Anthropic](https://www.anthropic.com/engineering/building-effective-agents), [Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns), [Google Cloud](https://docs.cloud.google.com/architecture/choose-design-pattern-agentic-ai-system). Microsoft itself gives the "also known as" names in rows 1, 2 and 4. **The Google Cloud column, and the last row, are the content team's best matching by name only. The sources do not state that these are the same pattern. Treat them as near neighbours, not equals.**

Two more facts to carry into your document:

- Patterns can be combined. Do not force one workflow into one pattern. For example, use sequential for the early stages, then concurrent for analysis that can run in parallel. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))
- Each pattern has a known risk. Your document should name it next to the pattern. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))

| Microsoft pattern | Watch out for |
|---|---|
| Sequential | Early failures propagate. No parallelism. |
| Concurrent | Needs conflict resolution. Resource-intensive. |
| Group chat | Conversation loops. Hard to control. Consider three or fewer agents. |
| Handoff | Infinite handoff loops. Unpredictable routes. |
| Magentic | Slow to converge. Stalls on ambiguous goals. Most variable cost. |

Google Cloud adds that loop, iterative and swarm patterns need explicit exit conditions, and that hierarchical and swarm are the most complex and costly. ([Google Cloud](https://docs.cloud.google.com/architecture/choose-design-pattern-agentic-ai-system))

### 3.3 Quality requirements

A **quality requirement** says how well the system must behave, not what it does. Speed, safety, cost and uptime are quality requirements.

A related term: an **architecturally significant requirement (ASR)** is "a requirement that has a measurable effect on the architecture and quality of a software and/or hardware system". ([adr.github.io](https://adr.github.io/)) Note the word "measurable".

To avoid missing a whole area, use a checklist of **pillars**. A pillar is one broad quality area.

- The Azure Well-Architected Framework has five: Reliability, Security, Cost Optimization, Operational Excellence, Performance Efficiency. Its page lists trade-offs for each pillar. ([Azure pillars](https://learn.microsoft.com/en-us/azure/well-architected/pillars))
- The AWS Generative AI Lens covers six: the same five ideas plus sustainability. Its security area names "excessive agency" risks. Its cost area names "optimize vector stores and agent workflows". ([AWS Generative AI Lens](https://docs.aws.amazon.com/wellarchitected/latest/generative-ai-lens/generative-ai-lens.html))

**Write each quality requirement as a testable statement.** For example: "p95 latency under X seconds for Y", or "no tool call outside the allow list". Two terms in those examples need defining. **p95 latency** is the time within which 95 of every 100 requests finish. The slowest 5 in 100 may take longer. An **allow list** is the list of tools an agent may call; any other call is refused. (Both definitions are the content team's plain-English wording, not quotes from the sources.) Then link each one to the decision record it drives. The idea of measurable requirements comes from the sources above. The exact format is the content team's suggestion. ([resources.md, section 7](resources.md))

#### 3.3b The AWS Agentic AI Lens and what "stochastic" changes (added 2026-11, deepening)

The AWS Well-Architected **Agentic AI Lens** (publication date June 10, 2026) adapts all six Well-Architected pillars to agents: operational excellence, security, reliability, performance efficiency, cost optimization, sustainability. It states that agents are "stochastic" (their output varies), so reliability needs "behavioral monitoring, evaluation frameworks, and graceful degradation rather than deterministic testing alone". ([AWS Agentic AI Lens](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentic-ai-lens.md))

Its security pillar covers "securing agent identities, tool access, and data flows while protecting against prompt injection, privilege escalation, and manipulation of autonomous operations". Its roadmap names these best-practice areas: AGENTSEC03 (agent identity, least privilege), AGENTSEC04 (guardrails and human-in-the-loop), AGENTSEC06 (inter-agent communication, trust boundaries), AGENTSEC07 (protect human oversight, detect rogue agents), AGENTSEC08 (validate inputs, filter outputs). ([AWS Agentic AI Lens](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentic-ai-lens.md))

The lens is meant for "establishing organizational standards for agentic AI development and operations" and for reviewing a deployment. It can be imported into the AWS Well-Architected Tool as a custom lens (JSON in the `aws-samples/sample-well-architected-custom-lens` repository). ([AWS Agentic AI Lens](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentic-ai-lens.md))

**Numbers.** The sections below carry real numbers: burn rates, rate limits, spend caps, cutoff thresholds and scenario thresholds. Every one is a vendor example or a vendor limit as of 2026-11-27. None is a recommended target for your system. Your targets come from your projects' evidence. ([resources.md, fact 84](resources.md))

### 3.4 Decision records

An **architecture decision record (ADR)** is a document that "captures a single AD and its rationale". AD means architectural decision. All the ADRs of a project together form its **decision log**. ([adr.github.io](https://adr.github.io/))

You wrote decision records in 6.5 and in your project designs. Here are the rules that make them hold up in a large company. All come from Microsoft's ADR guidance. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))

- **What gets a record.** Only choices that "affect the system's structure, key quality attributes, or are difficult to reverse". Record the alternatives you ruled out as well.
- **What a record holds.** A problem statement with context. The options considered. The decision outcome, including important trade-offs and the **confidence level**. A **status**.
- **Confidence.** A big decision may be made with low confidence. Writing that down helps the people who reconsider it later.
- **Status.** The page names three values: Proposed, Accepted, Superseded. The page does not define them. The brief's reading, which is an inference: Proposed means not yet decided, Accepted means in force, Superseded means replaced by a newer, linked record.
- **Append-only.** The log is append-only, which means you only add to it. "Don't go back and edit accepted records." If a decision changes, write a new record that supersedes the old one, and link the two.
- **One decision per phase.** If a decision has short-, mid- and long-term phases, write one record per phase.
- **Style.** Use one template consistently. Always include context and rationale. Keep records "pithy, assertive, on-topic, and factual". Do not hide consequences. Do not turn a record into a design guide: link extra material, but the decision must stand alone.
- **Where and when.** Store the log openly with the workload's documentation. Start it when the workload starts. For an existing ("brownfield") workload, write it retroactively from the past decisions you know.

**A ready-made template.** MADR (Markdown Architectural Decision Records) is a published template. The current version shown is 4.0.0, released 2024-09-17. ([MADR](https://adr.github.io/madr/)) Section 5 uses its headings.

### 3.5 Evidence

This is the idea that separates your document from a copied one. Every claim in your architecture should point to evidence from a project: a measured number, an evaluation result, an incident, or a `DECISIONS.md` entry. Mark anything you did not measure as an **assumption**. This is the content team's advice, not a statement from the docs. ([resources.md, section 7](resources.md))

### 3.6 The deployment layer: versioning, canary, rainbow, rollback, promotion (added 2026-11, deepening)

Layer 9 was empty in the first version of this lesson. Here is what the sources support.

**What changes behaviour.** In an agent, four things change what it does: the model, the prompt text, the tool schemas and the agent configuration. The content team suggests versioning the four together as one **release record** and gating promotion on an evaluation run against the previous record. The combined release record is our suggestion; the pieces below are sourced. ([resources.md, section 7](resources.md))

**Model versions have a life cycle.** Anthropic names four states. **Active** is fully supported and recommended. **Legacy** no longer receives updates and might be deprecated. **Deprecated** still works but is not recommended, with a replacement and a retirement date. **Retired** is unavailable and requests fail; on the Claude API a retired model returns 404 `not_found_error`. Publicly released models get at least 60 days' notice before retirement. To find who still calls a deprecated model, the Console Usage page has an "Export" that gives a CSV by API key and model. ([Claude deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))

Examples as of 2026-11-27 (they will go stale, so re-read the page): `claude-sonnet-4-5-20250929` was deprecated 2026-09-30 and retires 2026-11-30 (replacement `claude-sonnet-5-5`). `claude-opus-4-5-20251101` was deprecated 2026-11-23 and retires 2027-01-22 (replacement `claude-opus-5-5`). Amazon Bedrock and Google-managed Vertex set their own schedules, so dates can differ. Request parameters can be removed too: `temperature`, `top_p` and `top_k` were removed in API version `2026-10-21` and now return 400. ([Claude deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations)) The lesson for the architecture: a model ID in code is a dependency with an expiry date. Write the date in your release record.

**Pin versions and deploy beside the old one.** Microsoft's baseline says Foundry "natively supports immutable agent versions": each change to an agent definition makes a new version snapshot. It says to "deploy new agent versions alongside existing versions to support progressive rollout, rollback, and controlled migration", to "pin its version so that an agent update doesn't automatically change application behavior", and to set the model deployment's version upgrade option to not auto-upgrade "before you validate the new version against your test suite". It also says "Define agents as code" in source control. Rollback "only re-points the agent endpoint's version selector to an earlier version, with no rebuild and no new image". ([Azure baseline](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/architecture/baseline-microsoft-foundry-chat))

**AWS's version of the same rule.** AGENTOPS02 "Prompt and configuration lifecycle management" lists four best practices: BP01 evolve prompts, tool calls and configs; BP02 configuration drift detection and remediation; BP03 agent behaviour versioning and rollback; BP04 feedback control loops. The intent: behaviour changes reach production only after automated evaluation against documented quality thresholds and move through staged rollout. Rollback to a known-good baseline is automated, tested, and completes "within minutes". Named problems: prompts embedded in code, manual console edits that cause drift, changes sent to 100 percent of traffic, and manual rollback. Prompts and configuration are "first-class operational artifacts with full version history, documented ownership, and a defined lifecycle". ([AWS AGENTOPS02](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentops02.md))

**Canary.** A canary release sends a small share of real traffic to the new version while the rest stays on the old one. (The one-line definition is the content team's gloss.) Section 5, Sample 4 shows the exact Cloud Run commands.

**Rainbow.** Anthropic's engineering team writes "we use rainbow deployments to avoid disrupting running agents", shifting traffic gradually while old and new versions run side by side. The same article gives the reason: "Agents are stateful and errors compound". Systems "resume from where the agent was when the errors occurred", with "deterministic safeguards like retry logic and regular checkpoints". ([Anthropic multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)) The brief read this page through a summarising fetch, so read the page before quoting it at length. The reading for your document: a long-running agent must finish on the version it started on, so the old version stays up until its runs end.

**Shadow and blue/green.** No page opened defines a shadow deployment for agents, and blue/green is not mentioned by the Azure baseline. The content team's vocabulary: shadow = send a copy of real traffic to the candidate, compare outputs offline, never return them. Treat these names as team advice, not as a standard. ([resources.md, fact 37](resources.md))

**Environment promotion.** Only two verified statements: "Configurations remain consistent across development, staging, and production", and drift detection (AGENTOPS02-BP02). Nothing verified describes a promotion pipeline for agents. Write yours from your module 13 work. ([AWS AGENTOPS02](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentops02.md))

**Failure modes of this layer**

| Failure | Cause | Source |
|---|---|---|
| Behaviour changes with no deploy | Model deployment auto-upgrades its version | [Azure baseline](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/architecture/baseline-microsoft-foundry-chat) |
| Production outage on a date | Pinned model retires; requests return 404 `not_found_error` | [Claude deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations) |
| 400 after a library or API-version bump | Removed parameter (`temperature`, `top_p`, `top_k` in `2026-10-21`) | [Claude deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations) |
| Dev and prod differ silently | Manual console edits (drift) | [AWS AGENTOPS02](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentops02.md) |
| Bad prompt hits everyone | Change goes to 100 percent of traffic | [AWS AGENTOPS02](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentops02.md) |
| Rollback sends traffic to a broken revision | Cloud Run rollback "takes effect immediately", with no health re-check | [Cloud Run](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration) |

### 3.7 Availability and scale (added 2026-11, deepening)

**SLI, SLO, SLA, error budget.** An **SLI** (service level indicator) is "a carefully defined quantitative measure of some aspect of the level of service". An **SLO** (service level objective) is "a target value or range of values for a service level that is measured by an SLI". An **SLA** is "an explicit or implicit contract with your users" with consequences. Guidance from Google's SRE book: "Don't pick a target based on current performance"; start loose and tighten; use "as few SLOs as possible"; keep an internal SLO tighter than the public one. 100% is "unrealistic and undesirable". The **error budget** is "a rate at which the SLOs can be missed". ([Google SRE: SLOs](https://sre.google/sre-book/service-level-objectives/))

Applying it to agents is the content team's suggestion: write one SLO per user-visible journey (for example "task completes with accepted output") rather than per API call. Add a separate SLO for cost per task. Let error-budget burn pause prompt and model releases. ([resources.md, section 7](resources.md))

**Burn rate.** Burn rate is "how fast, relative to the SLO, the service consumes the error budget". Burn rate 1 uses exactly the budget by the end of the SLO window. The SRE workbook's multiwindow, multi-burn-rate alerts for a 99.9% SLO:

| Alert | Burn rate | Long window | Short window | Budget used |
|---|---|---|---|---|
| Page | 14.4 | 1 hour | 5 minutes | 2% |
| Page | 6 | 6 hours | 30 minutes | 5% |
| Ticket | 1 | 3 days | 6 hours | 10% |

([Google SRE: alerting on SLOs](https://sre.google/workbook/alerting-on-slos/)) Check the first row yourself: 14.4 x 1 hour = 14.4 hours of budget; 14.4 / 720 hours = 2%. That arithmetic assumes a 30-day window (720 hours). The window length is our inference from the numbers; the page gives the percentages.

**Claude API capacity limits.** Limits are measured per model class in requests per minute (**RPM**), input tokens per minute (**ITPM**) and output tokens per minute (**OTPM**). Exceeding any returns 429 saying which limit; wait `retry-after` seconds. The API uses the **token bucket** algorithm: capacity is replenished continuously, not reset at fixed intervals. Limits depend on the usage tier (Start, Build, Scale, Custom; new organisations may start in an Evaluation tier). A 60 RPM limit may be enforced as 1 request per second, so short bursts can get 429. ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits))

Example tier numbers for Claude Sonnet 5.5 as shown 2026-11-27: Start 4,000 RPM / 2,000,000 ITPM / 400,000 OTPM; Build 10,000 / 5,000,000 / 1,000,000; Scale 13,000 / 10,000,000 / 2,000,000. These are "maximum allowed usage, not guaranteed minimums". Limits are shared across `inference_geo` values. Re-read the page before you use numbers. ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**Cache-aware ITPM.** Only `input_tokens` and `cache_creation_input_tokens` count toward ITPM. `cache_read_input_tokens` do not. The page's formula: `total_input_tokens = cache_read_input_tokens + cache_creation_input_tokens + input_tokens`. Its example: 2,000,000 ITPM with an 80 percent cache hit rate processes about 10,000,000 total input tokens per minute. `max_tokens` does not factor into OTPM. ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**Ramp limits.** A separate cap limits how fast usage can grow. A sharp rise, or a burst within seconds, can return 429 even when ITPM and OTPM are fine. The error type is `rate_limit_error` with `error.details.error_code` = `ramp_limit_exceeded`. The page's advice: wait at least `retry-after`, hold traffic at the level where requests succeed, then raise it by at most one step per minute; start bulk jobs low and spread them evenly. The Message Batches API is not subject to ramp limits and has its own limits. ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**Spend cap 429 is different.** `error.details.error_code` = `enforced_spend_limit_reached`, same type `rate_limit_error`, but there is no `retry-after` header and SDK retries fail until access resumes. Usage pauses until 00:00 UTC on the first of next month "unless you request a higher limit sooner", and "Moving to a higher tier restores access" (Request tier increase on the Console Rate limits page). That recovery path is a tier or limit increase request, made by a person, not by your code. Monthly caps: Start $500, Build $1,000, Scale $200,000 USD. A self-set limit returns HTTP 400 `invalid_request_error`. Workspace limits can be set below the organisation limit; organisation limits always apply. A retry loop that treats this like a normal 429 will spin for weeks, so read the error code. ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**Headers to monitor.** `retry-after`; `anthropic-ratelimit-requests-limit|remaining|reset`; `anthropic-ratelimit-tokens-...`; `anthropic-ratelimit-input-tokens-...`; `anthropic-ratelimit-output-tokens-...`; `anthropic-workspace-id`. The token headers show the most restrictive limit currently in effect. ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**Error types that shape availability design.** 429 `rate_limit_error`; 500 `api_error` (retry only if `x-should-retry` is not `false`); 504 `timeout_error` (use streaming for long requests); 529 `overloaded_error` ("API is temporarily overloaded", can occur under high traffic across all users). The SDK retries a failed request up to two times by default (`max_retries`; 0 turns it off). It does not retry an error inside a stream. ([Errors](https://platform.claude.com/docs/en/api/errors))

**Capacity planning sketch (content team's method).** Peak requests per minute x average uncached input tokens, compared with your tier's ITPM. Do the same for output against OTPM. Keep headroom. Cap concurrency with a semaphore or a fixed number of queue workers so the aggregate downstream rate is bounded. With assumed numbers: 300 requests per minute x 4,000 uncached input tokens = 1,200,000 ITPM, which is 60 percent of a 2,000,000 ITPM tier. The 300 and 4,000 are assumed, not measured; the 2,000,000 is the Start-tier figure above. ([resources.md, section 7](resources.md))

**Gateway, failover and routing.** Without a gateway, failing over between model resources, scaling out for spikes and back-off on 429 are the client's job. A gateway can add rate limiting, health-endpoint-based load balancing with circuit breaking, routing of low-priority requests to a queue, caching and cross-model monitoring. Its costs: it "can introduce a single point of failure", it widens the attack surface, it adds latency, and it may break streaming or session affinity. The page's rule: "Don't implement a gateway if it jeopardizes your workload's ability to meet agreed-upon service-level objectives (SLOs)." Prefer platform routing first: Global and Data Zone deployments "are themselves a gateway implementation". ([Azure gateway guide](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/generative-ai-gateway))

**What a managed baseline does and does not give you (Azure).** Standard model deployments "operate in a single region and don't support availability zones". For enterprise chat the page says to deploy both a data-zone provisioned and a data-zone standard model and configure spillover. Foundry "doesn't support advanced load balancing or failover mechanisms, like round-robin routing or circuit breaking, for model deployments". The baseline "is not a multiregion solution", so a regional outage likely loses service. Agent Service has no built-in disaster recovery: "Recovery is accomplished through reconstruction, not promotion of a replica". Build a recovery runbook for application-owned and agent-owned state. ([Azure baseline](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/architecture/baseline-microsoft-foundry-chat))

**Provider or region failover is a trade-off, not a free win.** A second provider means a second evaluation baseline, second prompt tuning and a second data-handling review. Record it as an ADR with a stated confidence. (Content team's advice.)

**Back-pressure.** **Back-pressure** means pushing overload back to the producer instead of letting it pile up downstream. With **queue-based load levelling** a queue sits between the task and the service, so the service handles messages "at its own pace". Cautions from the page: autoscaling "without bounding consumers' aggregate downstream rate only moves the overload"; if the producer rate exceeds the consumer rate "the queue continues to grow and latency increases", so monitor queue depth and "shed work at the producer"; queue durability matters; delivery is at-least-once, so "design consumer logic to be idempotent"; send poison messages to a dead-letter queue; strict ordering needs features such as message sessions. ([Queue-based load levelling](https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling))

**Graceful degradation.** AWS: "Every legacy dependency has a defined fallback path, so legacy outages cause reduced capability rather than complete agent failure". AGENTOPS04-BP03 describes a cutoff state machine. Example thresholds: "50% errors in a 60-second window" or "5 consecutive timeouts" move a tool from normal to blocked. After a recovery interval ("for example, 30 seconds") a probe checks whether to re-enable it. Use per-tool, not global, retry and timeout policies; exponential backoff with jitter; and a fallback chain "primary to secondary to degraded-mode to manual escalation", with the order stored in the tool registry. AGENTREL08 says composite alarms combine stage-level signals to trigger degradation, and warns that static thresholds fire too often or miss gradual degradation. Named anti-pattern: cutoffs that "open on failure but never close after recovery because no probe re-enables access". ([AWS AGENTREL06](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentrel06.md), [AGENTOPS04-BP03](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentops04-bp03.md), [AGENTREL08](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentrel08.md))

**Multi-agent reliability layers (AGENTREL01).** Five best practices: BP01 resilient messaging layer; BP02 modular, fault-isolated layers; BP03 specialised agents following actor-model principles; BP04 standardise communication protocols; BP05 adaptive provisioning. Named problems: agent-to-agent over direct synchronous calls, one single service instead of layers, and one shared resource pool and upstream quota so that a background agent throttles user-facing agents. ([AWS AGENTREL01](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentrel01.md), [AGENTREL08](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentrel08.md))

### 3.8 Quality attribute scenarios, ATAM style (added 2026-11, deepening)

A **quality attribute scenario** is a structured way to write one quality requirement so it can be tested. The six-element template, as summarised on quality.arc42.org (the SEI template): **source of stimulus** (the entity that generates the stimulus), **stimulus** (the event), **artifact** (the part of the system affected), **environment** (conditions when it occurs), **response** (how the system should react), and **response measure** (an objective check). ([quality.arc42.org](https://quality.arc42.org/articles/specify-quality-requirements))

The same article recommends a two-tier "Q42" format. Tier 1 is Requirement plus Acceptance Criteria. Tier 2 is Context plus Trigger plus Acceptance Criteria. Acceptance criteria should be specific, measurable and testable, include units and thresholds, state scope (load or user count) and define a failure path. Page examples: "All unit tests for a subsystem complete in less than 180 seconds"; "Rollback capability available within 5 minutes if issues detected"; and the failure path "If error rate exceeds 5% over a 1-minute window, the circuit breaker opens and traffic is shed within ≤ 3 seconds". ([quality.arc42.org](https://quality.arc42.org/articles/specify-quality-requirements))

**What could not be verified.** ATAM (the SEI Architecture Tradeoff Analysis Method) itself: no SEI page defining its steps was read, so this lesson gives no ATAM step list. The quality.arc42.org page does not define "usage / change / stress" scenario types, so do not attribute those categories to it. The six-element template is the verified part; "ATAM style" here means only "write scenarios in that template". ([resources.md, facts 53 and 54](resources.md))

### 3.9 Architecture description standards: C4 and arc42 (added 2026-11, deepening)

**C4 model** ([c4model.com](https://c4model.com/)). Four diagram levels are named on the page: System context, Container, Component, Code. Supplementary diagrams: System landscape, Dynamic, Deployment. The page says the model is "Notation independent" and "Tooling independent". The page as fetched does not define each level in one line, so this lesson does not define them. Read the page's level descriptions yourself before you draw. Our Diagram 1 is a layer view and is not a C4 diagram.

**arc42** ([arc42.org](https://arc42.org/overview)). A free, open-source template with "twelve sections", in use since 2005: 1 Introduction and Goals; 2 Constraints; 3 Context and Scope; 4 Solution Strategy; 5 Building Block View; 6 Runtime View; 7 Deployment View; 8 Crosscutting Concepts; 9 Architectural Decisions; 10 Quality Requirements ("Quality tree and quality scenarios"); 11 Risks and Technical Debt; 12 Glossary.

How it fits this lesson (the pairing is the content team's advice; the section list is the page's): link your ADRs from arc42 section 9, put your numbered quality requirements and scenarios in section 10, and list unmitigated threats and open risks in section 11. Your nine layers fit section 5 (building blocks), the request walk in section 4 fits section 6 (runtime), and layer 9 fits section 7 (deployment). ([resources.md, fact 56](resources.md))

### 3.10 Multi-tenancy and isolation (added 2026-11, deepening)

A **tenant** is one customer or business unit whose data must stay apart from the others. The Azure guide for multitenant Foundry Models names five isolation approaches, from strongest to weakest. ([Azure multitenant guide](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/service/foundry-models))

| Approach | Data isolation | Performance isolation | Notes from the page |
|---|---|---|---|
| Dedicated resource per tenant, separate subscriptions | High | High | Strongest isolation. Quotas apply at subscription scope. Hard to operate at SaaS scale. |
| Dedicated resource per tenant, shared subscription | High | Medium to high | Tenants may still compete for subscription-level quota. |
| Shared resource, dedicated project and deployment per tenant | Medium | Medium | Isolation is "your responsibility". No network-level isolation. |
| Shared resource, shared deployment | Low to medium | Low to medium | Weakest isolation. The application layer must enforce everything. |
| Tenant-provided resource | High | High | Strong isolation. Shared operating arrangement. |

The High, Medium and Low values are the page's own comparison-table values. ([Azure multitenant guide](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/service/foundry-models), [resources.md, fact 57](resources.md))

Decision factors: number of tenants, compliance, model-version and life-cycle needs, and variance between tenants.

**Rules from the same page.**

- "Always use deterministic code to manipulate, validate, enforce, and distribute tenant identifiers... Never rely on models to perform these operations."
- The tenant id comes from a validated JWT claim or an API Management subscription ID. "Don't accept a tenant identifier that the client supplies directly."
- Tool and agent calls must derive the tenant id from the authenticated identity, never from model output.
- Isolation tests must not depend on model behaviour: "If a cross-tenant test passes only because the model refused to answer, treat it as a failure."
- Service-managed conversation state (the Responses API) is not partitioned by tenant for you.

**Gateway-level tenant controls (Azure API Management product names, so one vendor's example).** `llm-token-limit` with the tenant id as `counter-key` limits a noisy neighbour (counters are per gateway, region and workspace, not instance-wide). `llm-emit-token-metric` with a tenant dimension silently discards dimensions beyond the custom-metric limits. `llm-semantic-cache-lookup` with the tenant id in `vary-by`: "Failing to partition the cache appropriately is a common mistake". `llm-content-safety` with `shield-prompt`. The gateway "doesn't isolate tenant data inside your Foundry resources". ([Azure multitenant guide](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/service/foundry-models))

Content team's addition: set the tenant id by deterministic code at the entry layer, pass it through every tool call, and add a test that fails if any tool accepts a tenant id from model output. ([resources.md, section 7](resources.md))

### 3.11 Platform components: gateway, tool registry, prompt management, agent identity (added 2026-11, deepening)

**LLM or AI gateway.** A reverse proxy between your applications and the model API; the Azure guide ties it to the "Gateway Offloading pattern". Its trade-offs are in section 3.7. Choice of gateway: API Management is "generally the preferred approach" over custom code because it is PaaS with high availability; custom code suits teams "proficient at managing network and routing code". ([Azure gateway guide](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/generative-ai-gateway))

**Tool registry (AWS AGENTOPS04-BP01).** A centralised registry is "a single authoritative source for tool capabilities, current versions, and operational status". Entries need a purpose statement, parameter schemas, error codes, rate limits and authentication requirements, enforced "as a gate in the onboarding process". Use semantic versioning with multiple active versions during transitions. Run a deprecation workflow that notifies dependent agents. Health checks update operational status. Product reference: Amazon Bedrock AgentCore Gateway offers "semantic tool discovery and MCP server capabilities", and the lens advises starting with what it provides "before building custom". ([AWS AGENTOPS04-BP01](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentops04-bp01.md), [AWS Agentic AI Lens](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentic-ai-lens.md))

**The official MCP Registry.** It is "currently in preview" ("Breaking changes or data resets may occur before general availability"). It is the "official centralized metadata repository for publicly accessible MCP servers". It stores metadata in `server.json` (a unique name such as `io.github.user/server-name`, where to locate the server, execution instructions, discovery data). It hosts metadata that points to packages on npm, PyPI, Docker Hub and so on, not the packages themselves. Namespaces are authenticated through reverse-DNS names tied to GitHub accounts or domains (DNS or HTTP challenge). Security scanning is delegated to package registries and downstream aggregators. It "does not support private servers" and recommends hosting your own private MCP registry for them; its codebase is "not designed for self-hosting". Host apps are not meant to consume it directly. The consequence for an enterprise: an internal registry must be built or bought for private servers. ([MCP Registry](https://modelcontextprotocol.io/registry/about))

**Prompt management, not "prompt registry".** No source opened describes a product-neutral "prompt registry". The closest verified ideas are prompts as "first-class operational artifacts" with version history, owner and life cycle (AGENTOPS02) and Foundry's immutable agent versions. Use the phrase "prompt management" in your document. ([resources.md, fact 63](resources.md))

**Agent identity.** In Microsoft Entra, an agent identity blueprint "is an object in Microsoft Entra ID that serves as a template for creating agent identities". Credentials for confidential clients are configured on the blueprint. Conditional Access policies can target all identities from a blueprint. "Disabling an agent identity blueprint prevents all its agent identities from authenticating." Blueprint principal actions appear in audit logs. Instance modes (single-instance, multi-instance) are in preview and "isn't recommended for production workloads"; `isSingleInstance` can't be changed after creation. Google's equivalents (Agent Gateway, Agent Identity, Agent Registry) are named in section 6. A central "Agent Registry" in Entra is not verified: it appeared only in a search snippet. ([Entra agent blueprint](https://learn.microsoft.com/en-us/entra/agent-id/agent-blueprint))

### 3.12 Threat modelling as an architecture input (added 2026-11, deepening)

A **threat model** lists how the system can be attacked or can fail, so that the architecture answers each threat. The OWASP Top 10 for Agentic Applications gives ten named risks: ASI01 Agent Goal Hijack; ASI02 Tool Misuse; ASI03 Identity and Privilege Abuse; ASI04 Agentic Supply Chain Vulnerabilities; ASI05 Unexpected Code Execution; ASI06 Memory and Context Poisoning; ASI07 Insecure Inter-Agent Communication; ASI08 Cascading Failures; ASI09 Human-Agent Trust Exploitation; ASI10 Rogue Agents. ([OWASP](https://genai.owasp.org/2025/12/09/owasp-top-10-for-agentic-applications-the-benchmark-for-agentic-security-in-the-age-of-autonomous-ai/)) The page gives names with example incidents but no formal definitions, so this lesson gives none.

The AWS lens roadmap points to AGENTSEC03, 04, 06, 07 and 08 for the matching controls (section 3.3b).

**How to use the list (content team's method).** Make a table with one row per ASI id. Give each row the layer and the ADR that mitigates it. A row with no mitigation stays visible as a risk, in arc42 section 11. For example, ASI03 might point to layer 1 (identity) and to your tenancy ADR; ASI08 to your degradation and back-pressure rules. ([resources.md, section 7](resources.md))

**What could not be verified.** The OWASP "Agentic AI - Threats and Mitigations" PDF could not be read, so there is no T1 to T15 list and no STRIDE or MAESTRO claim here. ([resources.md, fact 67](resources.md))

### 3.13 Idempotency, exactly-once and durable execution (added 2026-11, deepening)

An operation is **idempotent** if doing it twice has the same effect as doing it once. This matters because retries are everywhere: SDK retries, queue redelivery, replay after a crash. A retry of a tool that sends an email or takes a payment can do the thing twice.

- **At-least-once is the default.** In AWS Lambda durable functions, "Steps have at-least-once execution semantics by default". On replay "the SDK returns checkpointed results without re-executing completed steps", but a step that fails or is interrupted before completion "might execute multiple times", so "business logic inside your steps must be idempotent". "Use idempotency keys to ensure operations like payments or database writes execute only once." The execution name acts as the idempotency key for starts: same name plus same payload returns the existing execution; same name plus a different payload raises `DurableExecutionAlreadyStartedException`. Event source mappings do not support idempotency at launch (each retry starts a new execution). ([Lambda durable idempotency](https://docs.aws.amazon.com/lambda/latest/dg/durable-execution-idempotency.md))
- **Idempotency keys in practice (Stripe).** The client sends an `Idempotency-Key` header. Keys are up to 255 characters; V4 UUIDs are suggested. For API v1 keys may be removed after at least 24 hours. The same key with different parameters errors. All `POST` requests accept keys; do not send them on `GET` and `DELETE`, which are already idempotent. The first result, including a `500`, is saved after execution begins. ([Stripe](https://docs.stripe.com/api/idempotent_requests))
- **AWS agent rule.** AGENTREL06-BP04 is "Implement idempotent task execution patterns". Retries "applied without idempotency guarantees" create "duplicate transactions, corrupted state, or silent inconsistency". ([AWS AGENTREL06](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentrel06.md))
- **Cost of agents.** Anthropic: "agents typically use about 4x more tokens than chat interactions" and "multi-agent systems use about 15x more tokens than chats". A replay that re-runs model calls is expensive, which is one more reason to checkpoint. ([Anthropic multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system))

**What could not be verified.** No opened page gives a vendor-neutral definition of "exactly-once" for agents. Only at-least-once delivery plus idempotent handlers is verified. Temporal pages were not opened, so there are no Temporal claims. Treat "exactly-once" in a vendor slide as "at-least-once plus idempotency" until you see their mechanism. ([resources.md, fact 73](resources.md))

### 3.14 Event-driven and asynchronous agents (added 2026-11, deepening)

Agent tasks can run for minutes. Holding an HTTP request open for that long is fragile (a 504 `timeout_error` is one of the API errors in section 3.7). Verified patterns:

- **Async request-reply.** The API returns HTTP 202 (Accepted) with a `Location` header (status URL to poll) and a `Retry-After` header. The status endpoint returns 200 with a `status` (Pending, Running, Succeeded, Failed, Canceled), then 303 (See Other) to the result. Cancel with DELETE on the status resource. With an optional `Idempotency-Key` header: "If the back end receives a duplicate key, it should return the existing status resource instead of enqueuing a second work item". Define a retention policy for status resources. ([Async request-reply](https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply))
- **Queue-based load levelling** for burst smoothing (section 3.7).
- **A resilient messaging layer.** AGENTREL01-BP01: agent communication "runs through a durable messaging substrate" with "persistence, retry, and dead-letter handling". ([AWS AGENTREL01](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentrel01.md))
- **Streaming instead of polling.** The Azure page says to prefer server-sent events (SSE) when "responses must stream in real time to the client". ([Async request-reply](https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply))
- **Batch.** Anthropic Message Batches have separate limits (for example Start tier: 1,000 RPM, 200,000 batch requests in queue, 100,000 per batch). ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- **Managed long-running sessions.** Claude Managed Agents sessions are "long-running, resume cleanly after pauses", with events streamed over SSE. ([Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview))

### 3.15 Build versus buy as a standard ADR (added 2026-11, deepening)

Anthropic offers two options. The **Messages API** is "direct model prompting access... custom agent loops and fine-grained control". **Claude Managed Agents** is a "pre-built, configurable agent harness that runs in managed infrastructure", best for long-running and asynchronous work. Core concepts: Agent, Environment, Session, Events. Endpoints: `/v1/agents`, `/v1/sessions`, `/v1/environments`. It is in beta: all endpoints need the beta header `managed-agents-2026-04-01` (the SDK sets it). It is not eligible for Zero Data Retention (except self-hosted Managed Agents) or HIPAA BAA coverage, and transcripts persist until you delete them. ([Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview))

Those last facts are the kind that decide an ADR, and they link to your 15.3 data-handling review.

Other trade-off sentences from vendors: the Azure baseline recommends "the least expensive model that meets your agent's requirements", pay-as-you-go for unpredictable workloads, and provisioned throughput "when usage is stable and predictable" ([Azure baseline](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/architecture/baseline-microsoft-foundry-chat)). AWS advises using what AgentCore Gateway provides "before building custom" ([AWS AGENTOPS04-BP01](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentops04-bp01.md)).

**A standard ADR set for an enterprise agent platform (content team's list):** (1) single agent vs multi-agent, (2) model provider and hosting route, (3) gateway yes or no, (4) tenancy isolation level, (5) durable execution and idempotency approach, (6) build vs buy vs Managed Agents, (7) approval gates, (8) data retention. ([resources.md, section 7](resources.md))

### 3.16 Governance: advice process, fitness functions, versioning (added 2026-11, deepening)

- **Architecture advice process** (Thoughtworks Radar, Trial, April 2025, no longer on the current edition): "anyone can make any architectural decision, provided they seek advice from those affected" and from those with expertise. "Practices such as Architecture Decision Records and advisory forums ensure that decisions remain informed." ([Thoughtworks](https://www.thoughtworks.com/radar/techniques/architecture-advice-process))
- **Architectural fitness function** (Thoughtworks Radar): "provides an objective integrity assessment of some architectural characteristics", from the book Building Evolutionary Architectures. The entry was last updated May 15, 2018 and is marked not on the current edition, so treat it as older guidance. ([Thoughtworks](https://thoughtworks.com/radar/techniques/architectural-fitness-function))
- **Content team's lightweight process:** a review only for decisions that are "hard to reverse"; ADRs reviewed in pull requests; one automated check per quality requirement (a fitness function in CI, or a monitoring alert). Version the reference architecture with a changelog and mark which ADRs each release supersedes. ([resources.md, section 7](resources.md))

**What could not be verified.** How to version a reference architecture, a review-board charter, and how to wire ADRs to fitness functions have no opened official source. The AWS blog on cloud fitness functions was cut off before its body. The combined governance practice is Experimental. ([resources.md, fact 80](resources.md))

### 3.17 The Y-statement ADR format (added 2026-11, deepening)

adr.github.io names the Y-statement format. The article it points to (Zdun et al., "Sustainable Architectural Design Decisions", InfoQ) presents it as one sentence: "In the context of <use case/user story u>, facing <concern c> we decided for <option o>" to achieve "<quality q>, accepting <downside d>." ([InfoQ](https://www.infoq.com/articles/sustainable-architectural-design-decisions), [adr.github.io](https://adr.github.io/)) The fetched text has no "and neglected <other options>" clause. Other write-ups add one; that is not verified here. Use the Y-statement as the one-line summary at the top of a longer record, or alone for small decisions that still pass the ADR test. Sample 5 shows one.

---

## 4. Architecture and execution flow

### Diagram 1 — the reference architecture as layers

```mermaid
flowchart TD
    U[User or calling system] --> L1[1. Entry and identity]
    L1 --> G1{{Guardrail: user input}}
    G1 --> L2[2. Orchestration: fixed workflow or single agent]
    L2 --> G2{{Guardrail: tool call, plus approval gate for risky tools}}
    G2 --> L3[3. Tools and MCP access, least privilege]
    L3 --> G3{{Guardrail: tool response}}
    G3 --> L2
    L2 <--> L4[4. Context and memory, durable external state]
    L2 --> G4{{Guardrail: final output}}
    G4 --> U

    subgraph Cross-cutting, applies to every layer
        L6[6. Evaluation]
        L7[7. Observability and audit trail]
        L8[8. Cost controls]
        L9[9. Deployment]
    end
```

Layer 5 (guardrails and approvals) appears as the four hexagons. The layer list is the content team's suggestion. The four guardrail positions come from Microsoft's security checklist. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))

### What happens inside, one request at a time

Each step names the rule your document should state for that layer.

1. **Entry and identity.** A request arrives with a user identity. The rule: carry that identity through every agent, and apply "security trimming" in every agent. Security trimming means each agent returns only what this user is allowed to see. Calls between agents use authentication and secure networking. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))
2. **Input guardrail.** The first of four guardrail points: user input, tool calls, tool responses, final output. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))
3. **Orchestration.** The request enters a workflow or a single agent. The rule: the lowest level of complexity that reliably meets the requirements, with a maximum number of iterations as a stopping condition. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns), [Anthropic](https://www.anthropic.com/engineering/building-effective-agents))
4. **Tool call, with a gate.** Before a tool runs, the tool-call guardrail checks it. Decide which points need human input, whether it is optional or mandatory, and whether the reply is an approval or feedback. Gates can be scoped to specific tool calls, so low-risk actions proceed on their own. Persist state at mandatory gates. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))
5. **Tools and MCP access.** The tool runs with least privilege. Use timeouts and retries. Surface errors rather than hide them. Use circuit breakers. A circuit breaker stops calling a failing dependency for a while, instead of calling it again and again. This definition is the content team's plain-English gloss; the source only names the term. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))
6. **Tool response guardrail.** Validate output before passing it on. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))
7. **Context and memory.** Decide what the next step needs: raw context or a compacted summary. Monitor accumulated context size. For long-running tasks, persist shared state externally in a durable store. Scope what you persist to the minimum necessary, for token cost and for privacy. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))
8. **Output guardrail, then the reply.** The final output is checked and returned.
9. **Across every step — observability.** Instrument all agent operations and handoffs. Track per-agent metrics to get a baseline. Keep audit trails to meet compliance. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))
10. **Across every step — evaluation.** Outputs are nondeterministic, which means the same input can give different outputs. So use scoring rubrics or model-as-judge evaluations, not exact-match assertions. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))
11. **Across every step — cost.** Give each agent a model that matches its task complexity. Monitor token consumption per agent and per run. Multi-agent multiplies model calls. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))
12. **Deployment.** Pin the model, prompt, tool schemas and agent config as one release record. Deploy the candidate beside the old version, shift a small share of traffic, watch the SLO burn rate, and re-point traffic to roll back. Section 3.6 has the sources and Diagram 3 shows the flow. Mark anything from your own module 13 work as your own evidence. (Section updated 2026-11, deepening.)

### Diagram 2 — how you write the document

```text
 Projects 1, 2, 3                      Pillar checklist
 (eval results, cost reports,          (reliability, security, cost,
  incidents, DECISIONS.md)              operations, performance)
          |                                     |
          v                                     v
   [A] Evidence table  ------------->  [B] Quality requirements
                                           (testable, numbered QR-1...)
                                                |
                                                v
                                       [C] Decisions that the QRs force
                                           (one ADR each, with options)
                                                |
                                                v
                                       [D] Layers and rules
                                           (each rule cites its ADR)
                                                |
                                                v
                                       [E] Review: every claim has
                                           evidence or says "assumed"
```

1. **[A] Collect evidence.** One row per fact from your projects: what was measured, the value, and where it is recorded.
2. **[B] Write quality requirements.** Walk the pillars. For each, write the testable statements that matter. Number them.
3. **[C] Find the decisions.** For each requirement, ask what choice it forces. If the choice affects structure, a key quality, or is hard to reverse, it gets an ADR. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))
4. **[D] Write the layers.** Each layer gets a few rules. Each rule points to its ADR.
5. **[E] Review.** Check each claim for evidence. Label the rest "assumed".

The order A to E is the content team's suggested method. ([resources.md, section 7](resources.md))

### Diagram 3 — a release with canary and rollback (added 2026-11, deepening)

```mermaid
flowchart TD
    R[Release record: model ID + prompt + tool schemas + config] --> E{Eval run vs previous record passes thresholds?}
    E -- no --> X[Stop. Fix and re-run]
    E -- yes --> D[Deploy candidate with no traffic]
    D --> C[Shift small share of traffic to candidate]
    C --> W{SLO burn rate and eval signals healthy?}
    W -- yes --> P[Increase share, step by step]
    P --> F[100 percent. Keep old version until its runs finish]
    W -- no --> B[Rollback: re-point traffic to the previous version]
```

1. **Gate.** Run your evaluation set on the new release record and compare with the previous one. ([AWS AGENTOPS02](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentops02.md))
2. **Deploy with no traffic.** The new version exists but serves nobody. ([Cloud Run](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))
3. **Shift a small share.** Real users now hit the candidate. Once traffic is split or pinned, later deploys follow that split until you reset it. ([Cloud Run](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))
4. **Watch.** Use burn-rate alerts (section 3.7) plus your evaluation signals.
5. **Step up or roll back.** Rollback re-points the selector. It is not instant: traffic changes "are not instantaneous", and in-flight requests may reach either revision. ([Cloud Run](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration))
6. **Finish.** Keep the old version alive until long-running agents on it complete (the rainbow idea in section 3.6).

The flow itself is the content team's assembly of the sourced pieces. ([resources.md, section 7](resources.md))

### Diagram 4 — an asynchronous agent task with back-pressure and idempotency (added 2026-11, deepening)

```text
Client --POST + Idempotency-Key--> API --enqueue--> Durable queue --> Workers (bounded count)
   ^                                |                    |  poison msg -> dead-letter queue
   |  202 + Location + Retry-After  |                    v
   +--------------------------------+            Agent loop (per-tool timeout, retry, cutoff)
   |                                                     |  checkpoint state in durable store
   +--GET Location (poll) -> 200 {status} -> 303 -> result
```

1. **Accept.** The API checks the `Idempotency-Key`. A duplicate returns the existing status resource, not a second work item. ([Async request-reply](https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply))
2. **Enqueue and reply 202.** The client gets a status URL and a `Retry-After`.
3. **Bounded workers pull at their own pace.** The worker count bounds the aggregate rate against your ITPM and OTPM. If the queue keeps growing, shed work at the producer. ([Queue-based load levelling](https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling))
4. **Run the agent loop.** Each tool has its own timeout, retry policy and cutoff state. Steps are at-least-once, so tool handlers must be idempotent. ([AWS AGENTOPS04-BP03](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentops04-bp03.md), [Lambda durable idempotency](https://docs.aws.amazon.com/lambda/latest/dg/durable-execution-idempotency.md))
5. **Checkpoint.** State goes to a durable store so a crash resumes instead of restarting.
6. **Poll and fetch.** Status moves Pending, Running, then Succeeded, Failed or Canceled; success redirects (303) to the result.

The diagram is the content team's composition of the cited patterns.

---

## 5. Small working example

This topic has no program. The "code" is Markdown. There are three short samples: the template, one filled-in record, and a quality-requirements table.

"Run" has a different meaning here. You verify these samples in the lab by replacing every placeholder with your own project evidence.

### Sample 1 — the MADR skeleton (learning prototype)

```markdown
# {short title, representative of solved problem and found solution}

## Context and Problem Statement
## Decision Drivers
## Considered Options
## Decision Outcome
### Consequences
### Confirmation
## Pros and Cons of the Options
### {title of option 1}
## More Information
```

Not run by the content team — you will run and verify it in the lab.

Source: [MADR](https://adr.github.io/madr/). The page lists these headings. The brief assembled them into one skeleton in the listed order. It is not a file copied from the MADR repository; the repository's "bare" and "minimal" templates were not opened.

**What each important part does**

- **Title** names both the problem and the chosen solution, so the log can be scanned.
- **Context and Problem Statement** is the question, with enough background that a stranger understands it.
- **Decision Drivers** (optional) lists the forces behind the choice. Put your quality requirement numbers here.
- **Considered Options** lists every option, including the ones you rejected.
- **Decision Outcome** states the choice and why. **Consequences** (optional) lists what follows, good and bad. **Confirmation** (optional) says how you will check the decision is being followed and still holds.
- **Pros and Cons of the Options** (optional) gives the detail per option.
- **More Information** (optional) links to supporting material.

Which sections are optional comes from the MADR page. ([MADR](https://adr.github.io/madr/))

### Sample 2 — one filled-in record (learning prototype)

This is an illustration built on Project 3 (Enterprise Knowledge Agent). **Every value in `{braces}` is a placeholder, not a real result.** Your own project may have reached a different decision. If so, write that one instead.

```markdown
# ADR-003: Use one agent with a search tool for the knowledge agent, not multi-agent

Status: Accepted
Confidence: Medium

## Context and Problem Statement
The knowledge agent answers staff questions from company documents.
Each user may see only some documents. Should one agent do the work, or several?

## Decision Drivers
- QR-2: no answer cites a document the asking user may not see.
- QR-4: cost per answered question stays under {target, from 12.3 cost report}.

## Considered Options
1. Direct model call after a fixed retrieval pipeline
2. Single agent with a search tool
3. Multi-agent: a lead agent with a retrieval worker and an answer worker

## Decision Outcome
Chosen: option 2. It is the lowest level of complexity that met our pass
criteria ({pass rate} on the 12.3 evaluation set). Option 1 scored {pass rate}.

### Consequences
- Good: permission filtering is applied in one place.
- Bad: one context window carries everything, so we must monitor its size.
- Bad: we give up specialised workers. Option 3 was not built or measured (assumed).

### Confirmation
Re-run the 12.3 evaluation set on each release. Reopen this decision if the
pass rate falls below {threshold} or the tool count passes {N}.

## Pros and Cons of the Options
### Multi-agent (option 3)
- Good: each agent has one responsibility.
- Bad: more model calls; coordination overhead, latency and failure modes;
  user identity must be trimmed in every agent.
```

Not run by the content team — you will run and verify it in the lab.

Based on the MADR skeleton above. ([MADR](https://adr.github.io/madr/)) What we added: the `Status` and `Confidence` lines. Microsoft's guidance asks for both in a record. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record)) MADR 4.0.0 itself puts status in optional YAML front matter, along with `date`, `decision-makers`, `consulted` and `informed`. ([MADR](https://adr.github.io/madr/)) This course deliberately uses plain `Status:` and `Confidence:` lines under the title instead. That is a house simplification, so the lab's checker script (`check_adr.py`) can parse them. Confidence is not a MADR front-matter field. The `ADR-003` number and the `QR-n` labels are also our convention.

**What each important part does**

- **The title is the decision.** A reader of the log learns the answer without opening the file.
- **`Status: Accepted`** says this is in force. From now on the record is not edited. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))
- **`Confidence: Medium`** is honest. Option 3 was never measured. A later reader knows this decision is worth reopening. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))
- **Decision Drivers point to numbered quality requirements.** This is the link between section 3.3 and section 3.4.
- **Three options, two rejected.** Ruled-out alternatives are part of the record. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))
- **The outcome cites evidence**, and uses the "lowest level of complexity" rule as its reason. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))
- **Consequences include bad ones.** Do not hide consequences. One is marked "assumed" because nothing was measured.
- **The multi-agent "Bad" points are sourced**, not opinion: multiplied model calls, coordination overhead, and identity trimming in every agent. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))
- **Confirmation gives a trigger to revisit.** Google Cloud names the trigger: performance degrading as tools grow. ([Google Cloud](https://docs.cloud.google.com/architecture/choose-design-pattern-agentic-ai-system))

This record is also your "we chose not to use multi-agent" decision. The content team asks for at least one such decision in your document. ([resources.md, section 7](resources.md))

**How a decision changes later.** Suppose the tool count grows and you move to a lead agent with workers. You do not edit ADR-003. You write ADR-009 with `Status: Accepted` and a line "Supersedes ADR-003". The only change to ADR-003 is its status, which becomes "Superseded by ADR-009". ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record)) Changing the status line of the old record is the content team's reading of "link the two"; the page does not spell out the mechanics.

### Sample 3 — quality requirements linked to decisions (learning prototype)

```markdown
| ID   | Pillar       | Requirement (testable)                                   | Evidence                         | Drives  |
|------|--------------|----------------------------------------------------------|----------------------------------|---------|
| QR-1 | Reliability  | Every agent loop stops at {N} iterations and reports it. | Project 1, {incident or test}    | ADR-001 |
| QR-2 | Security     | No answer cites a document the asking user may not see.  | Project 3, {12.3 test result}    | ADR-003 |
| QR-3 | Security     | No tool call outside the agent's allow list.             | Project 2, {14.3 security review}| ADR-005 |
| QR-4 | Cost         | Cost per answered question under {target}.               | Project 3, {12.3 cost report}    | ADR-003 |
| QR-5 | Performance  | p95 latency under {X} seconds for {task type}.           | ASSUMED, not measured            | ADR-006 |
| QR-6 | Operations   | Every agent operation and handoff appears in a trace.    | Project 3, {trace sample}        | ADR-007 |
```

Not run by the content team — you will run and verify it in the lab.

The format is the content team's suggestion. The pillar names come from the Azure Well-Architected pillars page. ([Azure pillars](https://learn.microsoft.com/en-us/azure/well-architected/pillars)) All values in `{braces}` are placeholders.

**What each important part does**

- **Pillar** shows coverage. An empty pillar is a question to answer, not always a gap to fill.
- **Requirement** is a statement a test can pass or fail. "The system should be fast" would not be allowed here.
- **Evidence** names the project and the artefact. QR-5 says "ASSUMED" in plain sight.
- **Drives** links to the ADR. A requirement that drives no decision may not be architecturally significant. A decision driven by no requirement needs a second look.

### Sample 4 — canary rollout and rollback on Cloud Run (learning prototype, added 2026-11, deepening)

```bash
gcloud run deploy SERVICE --source . --no-traffic
gcloud run services update-traffic SERVICE --to-revisions REVISION=PERCENTAGE
gcloud run services update-traffic SERVICE --to-revisions REVISION1=PERCENTAGE1,REVISION2=PERCENTAGE2
gcloud run services update-traffic SERVICE --to-revisions REVISION=100
gcloud run services update-traffic SERVICE --to-latest
```

Not run by the content team — you will run and verify it in the lab.

Optional. Running these commands deploys billable Cloud Run revisions in your Google Cloud project. Delete the service when done.

Source: [Cloud Run](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration). The page shows these as separate steps; the brief put them in one block. The command text is unchanged. This needs a Google Cloud project, which is optional for this topic.

**What each line does**

- **Line 1** deploys a new revision that receives no traffic. `SERVICE` is your service name.
- **Line 2** sends a share to one revision. `LATEST=5` targets the newest revision at 5 percent.
- **Line 3** splits traffic across two revisions. The percentages must total 100.
- **Line 4** is the rollback: all traffic to a known-good revision. It "takes effect immediately", with no health re-check, so check the target is healthy first.
- **Line 5** returns traffic to the newest revision and ends the split.
- **Related options on the same page:** deploy with `--no-traffic --tag TAG_NAME` to test a revision on its own URL, then `--to-tags TAG_NAME=TRAFFIC_PERCENT`; remove the tag with `--remove-tags TAG_NAME`. Revision-level minimum instances apply to tagged revisions, which costs money.
- **Why this is only an example.** Cloud Run is one platform. Your reference architecture records the need (progressive rollout, instant rollback) and the platform command lives in a runbook. This sample does not show how a prompt or model ID is versioned; there the Azure baseline's immutable agent versions are the verified example.

### Sample 5 — a Y-statement and a failure-path scenario (learning prototype, added 2026-11, deepening)

```text
Y-statement (ADR-003, one-line summary):
In the context of the knowledge agent answering staff questions,
facing a need for permission-filtered answers at {target} cost per answer,
we decided for a single agent with a search tool
to achieve one place for permission filtering,
accepting a single context window that we must monitor.

Quality scenario (six elements, QR-7):
Source:      a tool dependency (the search service)
Stimulus:    error rate above 5% over a 1-minute window
Artifact:    the search tool in the agent loop
Environment: normal load, {N} requests per minute (assumed)
Response:    the cutoff opens; the agent answers "search is unavailable" and
             escalates to a person; a probe re-checks every {30} seconds
Measure:     no tool call is made while open; cutoff opens within {3} seconds
```

Not run by the content team — you will run and verify it in the lab.

The Y-statement shape is from [InfoQ](https://www.infoq.com/articles/sustainable-architectural-design-decisions). The scenario uses the six elements from [quality.arc42.org](https://quality.arc42.org/articles/specify-quality-requirements), built on its failure-path example (5 percent over 1 minute, within 3 seconds) and the probe and fallback idea from [AWS AGENTOPS04-BP03](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentops04-bp03.md). The values in braces are placeholders and examples, not recommended targets. I joined the Y-statement into plain lines and dropped the quote marks, as the brief did.

**What each important part does**

- **The Y-statement** gives a log reader the whole decision in five lines: context, concern, choice, quality gained, downside accepted.
- **Source and stimulus** say who or what triggers it, so the test knows what to simulate.
- **Response** names the degraded behaviour and the manual escalation, the last step of the fallback chain.
- **Measure** is the pass/fail line. If you cannot write one, it is not yet a requirement.
- **The probe** matters: a cutoff with no probe never closes after recovery (the named anti-pattern).

### Sample 6 — a build-versus-buy decision (learning prototype, added 2026-11, deepening)

```markdown
# ADR-006: Build the agent loop on the Messages API, not Claude Managed Agents
Status: Proposed
Confidence: Low

## Context and Problem Statement
Teams need long-running agents. Do we run our own loop or use a managed harness?

## Decision Drivers
- QR-8: transcripts must be deletable on request (see the 15.3 review).
- QR-9: {data-handling requirement, from 15.3}.

## Considered Options
1. Messages API with our own loop and queue
2. Claude Managed Agents (beta)
3. A cloud vendor agent service

## Decision Outcome
Chosen: option 1 for now. Managed Agents is beta (header
managed-agents-2026-04-01), is not ZDR or HIPAA BAA eligible, and keeps
transcripts until deleted. Revisit when it leaves beta.

### Consequences
- Bad: we own durability, resume and idempotency (ADR-005).
- Bad: more code to maintain than option 2.

### Confirmation
Re-read the Managed Agents overview each quarter. Reopen if QR-9 allows it.
```

Not run by the content team — you will run and verify it in the lab.

The facts about the beta header, ZDR, HIPAA and transcripts are from [Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview). The ADR shape follows Sample 2. `Status: Proposed` and `Confidence: Low` fit a decision that depends on a beta product. The choice made here is an illustration; your own constraints may point the other way, and option 3 is not evaluated in any source. In your own ADR, supersede this record when the product changes. Do not edit it.

---

## 6. Real-world use

**Who writes it and who reads it.** In a large company, a platform or architecture group usually owns the reference architecture, and product teams build against it. This sentence is the content team's general description, not from the sources.

**The log lives with the work.** The decision log is stored openly with the workload's documentation, and it starts when the workload starts. For systems that already exist, teams write the records retroactively from the decisions they know were made. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record)) Your three projects are "brownfield" in this sense: you are writing some records after the fact.

**Reliability is designed in.** Microsoft's reliability list for multi-agent systems: timeouts and retries, graceful degradation, surfacing errors, validating agent output before passing it on, circuit breakers, isolating agents, and SDK checkpoints to recover from interruptions. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))

**Security is designed in.** Authentication and secure networking between agents, least privilege, audit trails, identity carried across agents, guardrails at the four points. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns)) The AWS lens adds "excessive agency" as a named risk, and "monitor and audit events". ([AWS Generative AI Lens](https://docs.aws.amazon.com/wellarchitected/latest/generative-ai-lens/generative-ai-lens.html))

**Autonomy is bounded.** Anthropic's guidance: a maximum number of iterations, pauses for human feedback at checkpoints, and extensive testing in sandboxed environments with guardrails, because autonomy brings "potential for compounding errors". ([Anthropic](https://www.anthropic.com/engineering/building-effective-agents))

**Frameworks are a decision too.** Anthropic suggests starting with LLM APIs directly, and if you use a framework, "ensure you understand the underlying code". ([Anthropic](https://www.anthropic.com/engineering/building-effective-agents)) "Which framework, if any" is a good ADR.

**Governance products exist but are young.** Google Cloud recommends Agent Gateway, Agent Identity and Agent Registry for multi-agent security. These are Google product names, and the practice is Emerging. ([Google Cloud](https://docs.cloud.google.com/architecture/choose-design-pattern-agentic-ai-system)) Write the need (one entry point, an identity per agent, a list of approved agents) rather than the product.

**Compliance.** Do not re-teach data handling in your architecture. Link to your 15.3 data-handling review. If you have not done 15.3 yet, write a placeholder (see 15.3 review, not yet written) or mark the rule ASSUMED. ([resources.md, section 7](resources.md))

**Published reference architectures (added 2026-11, deepening).** The Azure baseline Foundry chat architecture is a real example of the style: a component list, immutable agent versions, a stated "not a multiregion solution" limit and a recovery runbook for state you own. ([Azure baseline](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/architecture/baseline-microsoft-foundry-chat)) The AWS Agentic AI Lens is used for "establishing organizational standards" and for reviews, and can be loaded into the Well-Architected Tool as a custom lens. ([AWS Agentic AI Lens](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentic-ai-lens.md))

**Numbers that appear in production designs (added 2026-11, deepening).** Reliability and security rules become checkable when they carry numbers. The verified anchors, all vendor examples and none a target for you:

- Burn-rate pages at 14.4 (1 hour / 5 minutes) and 6 (6 hours / 30 minutes) for a 99.9% SLO. ([SRE workbook](https://sre.google/workbook/alerting-on-slos/))
- Rate limits in RPM, ITPM and OTPM per tier, spend caps of $500, $1,000 and $200,000 a month on Start, Build and Scale. ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits))
- Cutoff after "50% errors in a 60-second window" or "5 consecutive timeouts", probe after about 30 seconds. ([AWS AGENTOPS04-BP03](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentops04-bp03.md))
- Rollback "within minutes" and acceptance criteria such as "within 5 minutes". ([AWS AGENTOPS02](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentops02.md), [quality.arc42.org](https://quality.arc42.org/articles/specify-quality-requirements))

**Release, capacity and tenancy in one system (our composition).** A platform team offers product teams: a gateway only if it does not threaten their SLOs; a tool registry with onboarding gates; tenant ids set by code at the entry layer; one release record per agent version with a canary; and the eight standard ADRs from section 3.15 as a starting set. Each piece is sourced above; the bundle is the content team's suggestion.

---

## 7. Limits, alternatives and trade-offs

**Limits**

- **A reference architecture goes stale.** Microsoft's agent patterns page is on a 180-day update cycle, and the multi-agent patterns are Emerging. Date your document and the sources. ([resources.md, sections 4 and 6](resources.md))
- **Vendor guidance has a vendor's scope.** The AWS lens covers foundation models on Amazon Bedrock or customer-managed models on SageMaker AI. ([AWS Generative AI Lens](https://docs.aws.amazon.com/wellarchitected/latest/generative-ai-lens/generative-ai-lens.html)) The Azure and Google pages describe their own platforms. Take the ideas, and check before you copy product choices.
- **Three projects is a small sample.** Your evidence is real but narrow. Say so, and use the confidence field.
- **Pillars trade against each other.** The Azure page lists trade-offs per pillar. ([Azure pillars](https://learn.microsoft.com/en-us/azure/well-architected/pillars)) A stricter approval gate helps security and costs speed. This example is the content team's, not from the page. Record the trade-off in the ADR.

**Alternatives**

| Choice | Alternative | Trade-off |
|---|---|---|
| MADR template | The anatomy on the Azure page (problem and context, options, outcome with trade-offs and confidence, status), or another template. adr.github.io mentions the Y-statement format and a paper comparing seven templates. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record), [adr.github.io](https://adr.github.io/)) | Any consistent template works. Consistency matters more than which one. The Y-statement is taught in section 3.17 (added 2026-11). |
| Azure five pillars | AWS six pillars (adds sustainability). ([AWS Generative AI Lens](https://docs.aws.amazon.com/wellarchitected/latest/generative-ai-lens/generative-ai-lens.html)) | Choose the one your company's cloud uses. |
| Single agent as default | A fixed workflow or a direct model call. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns)) | Cheaper and more predictable for predictable tasks. Less flexible. |
| Single agent as default | Multi-agent orchestration. | Handles prompt complexity, tool overload or security separation. Adds coordination overhead, latency, failure modes and multiplied model calls. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns)) |

**When not to write an ADR**

When the choice does not affect structure or a key quality, and is easy to reverse. A log full of small choices hides the important ones. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))

**When not to write a reference architecture**

When there is one team and one agent. A README and a decision log are enough. A reference architecture earns its cost when several teams will build similar systems. This is the content team's judgement, not from the sources.

**Antipatterns your document should warn against** ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))

- A complex pattern where sequential or concurrent would do.
- Adding agents without meaningful specialisation.
- Sharing mutable state (state that can be changed) between concurrent agents.
- A deterministic pattern for nondeterministic work, or the reverse.

**Limits and trade-offs added 2026-11 (deepening)**

- **A gateway is not free.** It can become a single point of failure, widens the attack surface, adds latency and may break streaming or session affinity. Do not add one if it jeopardises your SLOs; try platform routing (Global or Data Zone deployments) first. ([Azure gateway guide](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/generative-ai-gateway))
- **Managed does not mean resilient.** The Azure baseline is not multiregion, standard deployments are single-region, and Agent Service recovers "through reconstruction, not promotion of a replica". ([Azure baseline](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/architecture/baseline-microsoft-foundry-chat))
- **Isolation costs.** Separate subscriptions give the strongest isolation but are hard to operate at SaaS scale; a shared deployment is cheap but the application must enforce everything. ([Azure multitenant guide](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/service/foundry-models))
- **Autoscaling can move the overload.** Without a bound on consumers' aggregate downstream rate, it shifts the problem. ([Queue-based load levelling](https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling))
- **Preview and beta pieces.** The MCP Registry is in preview and has no private servers; Entra instance modes are not recommended for production; Managed Agents is beta and not ZDR or HIPAA eligible. Record each as low-confidence in its ADR. ([MCP Registry](https://modelcontextprotocol.io/registry/about), [Entra agent blueprint](https://learn.microsoft.com/en-us/entra/agent-id/agent-blueprint), [Managed Agents](https://platform.claude.com/docs/en/managed-agents/overview))
- **Limit numbers change.** Tier limits and model retirement dates on the pages are dated 2026-11-27. Re-read before use. ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits), [Claude deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))
- **Governance evidence is thin.** The advice-process and fitness-function entries are off the current Thoughtworks Radar. ([Thoughtworks](https://www.thoughtworks.com/radar/techniques/architecture-advice-process))
- **A second provider doubles the evaluation and review work.** Record failover as an ADR with a stated confidence. (Content team's advice.)
- **Not covered because no source was opened:** ATAM steps, C4 level definitions, OWASP threat-and-mitigation list T1 to T15, Temporal, Entra Agent Registry, reference-architecture versioning, review-board charters (see section 10).

---

## 8. Common mistakes

**1. A record with no alternatives**

- *How to spot it:* "Considered Options" has one entry, or is missing.
- *How to fix it:* list every real option, including "do nothing" or the simpler level. Record the ones you ruled out. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))

**2. Editing an accepted record**

- *How to spot it:* an Accepted record whose decision text differs from last month's, with no new record.
- *How to fix it:* restore it. Write a new record that supersedes it, and link the two. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))

**3. Hiding the bad consequences**

- *How to spot it:* every consequence is good.
- *How to fix it:* write what you gave up and what could go wrong. "Don't hide consequences." ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))

**4. A record that is a design guide**

- *How to spot it:* pages of how-to, setup steps or diagrams. The decision is hard to find.
- *How to fix it:* cut it to the decision, context and rationale. Link the guide. The decision must stand alone. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))

**5. No confidence level, or false certainty**

- *How to spot it:* no confidence line, or "High" next to options that were never measured.
- *How to fix it:* state the level honestly. Low confidence is allowed, and useful. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))

**6. One record for a multi-phase decision**

- *How to spot it:* one record says "for now X, next year Y, eventually Z".
- *How to fix it:* one record per phase. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))

**7. Recording everything**

- *How to spot it:* records for variable names or minor library choices.
- *How to fix it:* keep only choices that affect structure, key qualities, or are hard to reverse. ([Azure ADR](https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record))

**8. Quality requirements that cannot be tested**

- *How to spot it:* words like "fast", "secure", "scalable" with no number and no check.
- *How to fix it:* rewrite as a statement a test can pass or fail, and link it to an ADR. (Content team's format; see section 3.3.)

**9. Claims with no evidence**

- *How to spot it:* a rule in the architecture with no project, number or record behind it.
- *How to fix it:* add the evidence, or label it "assumed". (Content team's advice.)

**10. Multi-agent by default**

- *How to spot it:* the architecture starts from several agents, and no record explains why one would not do. Or agents exist with no real specialisation.
- *How to fix it:* start from the lowest level of complexity. Justify each step up with prompt complexity, tool overload or security requirements. ([Azure patterns](https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns))

**11. Mixing pattern vocabularies**

- *How to spot it:* "prompt chaining" on one page and "sequential" on another, for the same thing.
- *How to fix it:* choose one name per pattern. Give the other vendors' names once, in a glossary. (See the table in section 3.2.)

**12. Loops with no exit**

- *How to spot it:* a loop, handoff or group-chat pattern in the diagram with no stated stopping condition.
- *How to fix it:* state a maximum number of iterations and an explicit exit condition for each. ([Anthropic](https://www.anthropic.com/engineering/building-effective-agents), [Google Cloud](https://docs.cloud.google.com/architecture/choose-design-pattern-agentic-ai-system))

**13. A product diagram instead of rules**

- *How to spot it:* boxes with product logos, and no sentence a team could be checked against.
- *How to fix it:* write layers and rules first. Products are a decision inside a layer, each with its own ADR. (Content team's advice.)

**Common mistakes added 2026-11 (deepening)**

**14. A pinned model with no retirement date in the plan**

- *How to spot it:* requests suddenly return 404 `not_found_error`, or the Console usage export shows a deprecated model ID still in use.
- *How to fix it:* record each model's retirement date in the release record, export usage by key and model, and migrate before the date. ([Claude deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations))

**15. Retrying a spend-cap 429 like a normal one**

- *How to spot it:* retries loop with no `retry-after` header and keep failing.
- *How to fix it:* read `error.details.error_code`. `enforced_spend_limit_reached` means access resumes at 00:00 UTC on the first of next month, or sooner if a person requests a tier or limit increase. Retrying will not help, so alert and stop instead of retrying. ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**16. Counting cached tokens against capacity, or ignoring ramp limits**

- *How to spot it:* capacity plans that look too small, or bulk jobs that 429 at start-up with `ramp_limit_exceeded`.
- *How to fix it:* count only `input_tokens` and `cache_creation_input_tokens` against ITPM; start bulk jobs low and raise by at most one step per minute. ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits))

**17. A circuit breaker that never closes**

- *How to spot it:* a tool stays blocked after the dependency has recovered.
- *How to fix it:* add a probe after a recovery interval that re-enables access. ([AWS AGENTREL06](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentrel06.md))

**18. Autoscaling workers with no bound**

- *How to spot it:* queue depth and latency keep rising, then 429s appear.
- *How to fix it:* bound the consumers' aggregate downstream rate, monitor queue depth and shed work at the producer. ([Queue-based load levelling](https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling))

**19. Trusting the model for the tenant id, or a cache shared across tenants**

- *How to spot it:* a tool takes a tenant id argument that the model fills in; a semantic cache has no tenant in its key; a cross-tenant test passes only because the model refused.
- *How to fix it:* set the tenant id in deterministic code from the validated identity; partition the cache by tenant; count a refusal-only pass as a failure. ([Azure multitenant guide](https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/service/foundry-models))

**20. Non-idempotent tools behind retries**

- *How to spot it:* duplicate emails, payments or records after a retry or replay.
- *How to fix it:* send an idempotency key, make handlers idempotent, and return the existing result for a duplicate key. ([Lambda durable idempotency](https://docs.aws.amazon.com/lambda/latest/dg/durable-execution-idempotency.md), [Stripe](https://docs.stripe.com/api/idempotent_requests))

**21. Rollout to 100 percent, or manual console edits**

- *How to spot it:* a prompt change reaches every user at once; staging and prod differ with no commit to explain it.
- *How to fix it:* staged rollout gated by evaluation; define agents as code; detect drift. ([AWS AGENTOPS02](https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentops02.md))

**22. Treating "exactly-once" or a registry preview as a guarantee**

- *How to spot it:* a design that says "exactly-once" with no mechanism, or one that sends private servers to the public MCP Registry.
- *How to fix it:* design for at-least-once plus idempotency; build an internal registry for private servers. ([MCP Registry](https://modelcontextprotocol.io/registry/about), [Lambda durable idempotency](https://docs.aws.amazon.com/lambda/latest/dg/durable-execution-idempotency.md))

---

## 9. Explain it back

Answer each in your own words, without looking at the lesson. Write your answers down. Vague answers will be challenged.

1. A colleague says: "Our agent decision changed, so I updated ADR-003 to match." Explain what is wrong with that, what they should have done, and what a reader loses if records are edited in place. Then say which three kinds of choice deserve a record at all.
2. Pick one of your three projects. State the level of complexity you used (direct model call, single agent with tools, or multi-agent). Defend it using the "lowest level of complexity" rule and one piece of measured evidence. Then name the risk of the next level up that you avoided.
3. Take the vague requirement "the agent must be secure and affordable". Turn it into two testable quality requirements. For each, name the pillar, the evidence you have or would need, and the decision it drives. Say which parts of your answer are measured and which are assumed.
4. (added 2026-11, deepening) Explain how a canary release with rollback works for an agent. Name the four things that go into one release record, what can make behaviour change without a deploy, and why a long-running agent needs the old version kept alive.
5. (added 2026-11, deepening) A 429 arrives. Explain how you tell a rate-limit 429 from a ramp-limit 429 and a spend-cap 429, and what your system does differently for each. Then explain what "at-least-once plus idempotent handlers" means and why it replaces the idea of "exactly-once" in your design.
6. (added 2026-11, deepening) Write one six-element quality scenario and one Y-statement for a decision in your own project. Say which tenancy isolation level you chose and why the tenant id must never come from model output.

---

## 10. Sources

All taken from this topic's `resources.md`. Checked by the research team on 2026-11-25.

- Maintain an architecture decision record (ADR), Azure Well-Architected — https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record (page date 2026-04-10)
- AI Agent Orchestration Patterns, Azure Architecture Center — https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns (page date 2026-02-12, updated 2026-09-21)
- Building effective agents, Anthropic — https://www.anthropic.com/engineering/building-effective-agents
- Choose a design pattern for your agentic AI system, Google Cloud — https://docs.cloud.google.com/architecture/choose-design-pattern-agentic-ai-system (no date shown in the fetched text)
- Architectural Decision Records — https://adr.github.io/
- MADR 4.0.0 — https://adr.github.io/madr/
- Azure Well-Architected Framework pillars — https://learn.microsoft.com/en-us/azure/well-architected/pillars (page date 2025-01-22)
- AWS Well-Architected Generative AI Lens — https://docs.aws.amazon.com/wellarchitected/latest/generative-ai-lens/generative-ai-lens.html (publication date November 19, 2025; only the intro page was read)

**Sources added 2026-11 (deepening)** — checked by the research team 2026-11-27 unless a date is shown

- AWS Well-Architected Agentic AI Lens (June 10, 2026) — https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentic-ai-lens.md ; best-practice pages: https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentrel01.md , .../agentrel06.md , .../agentrel08.md , .../agentops02.md , .../agentops04-bp01.md , .../agentops04-bp03.md
- Baseline Microsoft Foundry chat reference architecture (ms.date 2026-06-17) — https://learn.microsoft.com/en-us/azure/architecture/ai-ml/architecture/baseline-microsoft-foundry-chat
- Access models through a gateway, Azure (ms.date 2026-04-30) — https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/generative-ai-gateway
- Multitenancy and Foundry Models, Azure (ms.date 2026-10-13) — https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/service/foundry-models
- Microsoft Entra agent identity blueprints (ms.date 2026-11-06) — https://learn.microsoft.com/en-us/entra/agent-id/agent-blueprint
- Asynchronous request-reply (ms.date 2026-03-30) — https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply
- Queue-based load levelling (ms.date 2026-06-09) — https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling
- Claude API rate limits — https://platform.claude.com/docs/en/api/rate-limits
- Claude API errors — https://platform.claude.com/docs/en/api/errors
- Claude model deprecations — https://platform.claude.com/docs/en/about-claude/model-deprecations
- Claude Managed Agents overview (beta) — https://platform.claude.com/docs/en/managed-agents/overview
- Cloud Run rollouts, rollbacks and traffic migration — https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration
- Google SRE book, Service Level Objectives — https://sre.google/sre-book/service-level-objectives/
- Google SRE workbook, Alerting on SLOs — https://sre.google/workbook/alerting-on-slos/
- Anthropic, How we built our multi-agent research system — https://www.anthropic.com/engineering/multi-agent-research-system (read through a summarising fetch)
- quality.arc42.org, Specify quality requirements — https://quality.arc42.org/articles/specify-quality-requirements
- C4 model — https://c4model.com/
- arc42 overview — https://arc42.org/overview
- MCP Registry about page (preview) — https://modelcontextprotocol.io/registry/about
- OWASP Top 10 for Agentic Applications — https://genai.owasp.org/2025/12/09/owasp-top-10-for-agentic-applications-the-benchmark-for-agentic-security-in-the-age-of-autonomous-ai/
- AWS Lambda durable execution idempotency — https://docs.aws.amazon.com/lambda/latest/dg/durable-execution-idempotency.md
- Stripe idempotent requests — https://docs.stripe.com/api/idempotent_requests
- Thoughtworks Radar, Architecture advice process — https://www.thoughtworks.com/radar/techniques/architecture-advice-process
- Thoughtworks Radar, Architectural fitness function — https://thoughtworks.com/radar/techniques/architectural-fitness-function
- InfoQ, Sustainable Architectural Design Decisions — https://www.infoq.com/articles/sustainable-architectural-design-decisions

**Still not verified after the deepening**

- ATAM steps (no SEI page read); C4 level definitions; the OWASP "Threats and Mitigations" PDF (T1 to T15, STRIDE, MAESTRO); Temporal documentation; the Entra "Agent Registry" page and Agent 365; the AWS blog on cloud fitness functions; Vertex and Bedrock cross-region failover pages.
- A product-neutral definition of "exactly-once" for agents, of a shadow deployment, of a "prompt registry", and any source on versioning a reference architecture or a review-board charter.
- The last 7,259 characters of the Azure baseline page (Performance Efficiency and later) were not read. Individual AWS best-practice pages beyond AGENTOPS04-BP01 and BP03 were not opened (AGENTREL01-BP01, AGENTREL06-BP04, AGENTOPS02-BP03 are known only by title from index pages). Anthropic multi-agent quotes came through a summarising fetch.
- The OWASP ASI descriptions are names only; the page gives no formal definitions.

**Not verified in the brief — treat with care**

- The meanings of the status values Proposed, Accepted and Superseded are inferred. The Azure page names them but does not define them.
- The MADR repository and its "bare" and "minimal" template files were not opened. The skeleton in section 5 is assembled from the headings on the MADR page, and it omits MADR's optional YAML front matter.
- The term "reference architecture" is not defined by any source in the brief. The definition in section 3.1, and the nine-layer list, are the content team's own.
- The cross-vendor pattern table in section 3.2 matches some patterns by name only (the Google Cloud column and the last row).
- (Updated 2026-11: the Y-statement is now taught in 3.17 and the deployment layer in 3.6. Both are covered from sources; the remaining gaps are listed under "Still not verified after the deepening" above.)
- The example record and table use placeholders. No real project numbers were available to the content team, because the lesson folders for projects 12.x and 14.x did not exist when this was written.
