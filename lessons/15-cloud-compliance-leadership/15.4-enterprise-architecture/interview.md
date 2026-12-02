# 15.4 Interview questions — enterprise architecture for agentic systems

Five questions an interviewer may ask for an agent engineering role. They map to JD line R9 (document patterns and mentor engineers on effective agentic development practices). Topic 16.2 (system design interviews) builds on them.

**How to use this file.** Answer each aloud in under two minutes, or in writing in under 150 words, before you read the notes. Use your own three projects and your `refarch/` folder as examples: "in my knowledge agent I chose ... because the eval showed ..." beats a general statement.

---

## Question 1 — How do you decide between a single agent and a multi-agent design?

**A strong answer contains**

- Start from the lowest level of complexity that reliably meets the requirements: direct model call, then single agent with tools, then multi-agent. Anthropic and Microsoft both say this.
- Move up only for a named reason: prompt complexity, tool overload or security requirements (Microsoft). Google Cloud adds that performance degrades as tools grow.
- The cost of moving up: coordination overhead, latency, failure modes, multiplied model calls, and user identity trimmed in every agent.
- Evidence from your own work: a measured comparison, or an honest "option 3 was not measured" with a reopen trigger.
- A written record of the decision, including the "no" case.

**A common weak answer**

"Multi-agent is more powerful, so I'd use specialised agents for each job." It treats complexity as a feature. It names no requirement, no cost, no evidence, and no way to reverse the choice.

---

## Question 2 — What goes into an architecture decision record, and what stays out?

**A strong answer contains**

- It records only choices that affect structure, key quality attributes or are hard to reverse. Small, easy choices do not get a record.
- Contents: problem and context, options considered including those ruled out, the outcome with trade-offs and a confidence level, and a status (Proposed, Accepted, Superseded).
- Style: one template, pithy, no hidden consequences, not a design guide. The decision stands alone, with extra material linked.
- The log is append-only: you do not edit accepted records. A new record supersedes the old, and the two are linked.
- A multi-phase decision gets one record per phase.
- An example from your own log, such as one that changed.

**A common weak answer**

"It's a document where we write down what we decided." It does not mention alternatives, confidence, consequences or append-only. A second weak answer is "we update the ADR whenever things change", which is the exact mistake the log is designed to prevent.

---

## Question 3 — Turn "the agent must be secure and affordable" into something an engineer can build and test.

**A strong answer contains**

- Rewrite as testable statements, with pass or fail: for example "no tool call outside the agent's allow list" and "average cost per answered question under {a number}".
- Name the pillar for each (Security, Cost Optimization), and the evidence you have or would need (a security review, a cost report). Say which numbers are measured and which are assumed.
- Link each requirement to the decision it drives. A requirement that drives nothing may not be architecturally significant. A decision with no requirement needs a second look.
- Mention trade-offs between pillars, for example a stricter approval gate helps security and costs speed, and record them in the ADR. (This example is the content team's, not from the Azure pillars page.)
- Mention that "measurable" is the key word in the definition of an architecturally significant requirement.

**A common weak answer**

"Add guardrails and use a cheaper model." It lists actions, not requirements. Nothing in it can be tested, and it does not say how anyone would know the goal was met.

---

## Question 4 — Teams call the same pattern by different names. How do you keep a company-wide document clear?

**A strong answer contains**

- Pick one name per pattern, and give the other vendors' names once, in a glossary. Example: prompt chaining (Anthropic) is Sequential (Microsoft, also "pipeline").
- Be honest about matching: the lesson's table gives Microsoft's own "also known as" names for some rows, but the Google Cloud column and the orchestrator-workers row are matched by name only. Call those "near neighbours".
- Name each pattern's known risk next to it (for example handoff: infinite loops and unpredictable routes; group chat: conversation loops; magentic: slow to converge and variable cost).
- State an exit condition or a maximum iteration count for every loop pattern.
- Date the document: the multi-agent patterns are Emerging and vendor pages change.

**A common weak answer**

"I'd pick the framework's names and tell everyone to use them." It ties the architecture to one product's vocabulary, ignores the other vocabularies teams already know, and skips the risks and exit conditions.

---

## Question 5 — How do you make a reference architecture useful and not shelfware?

**A strong answer contains**

- Write layers and rules, not a product diagram. Each rule can be checked, cites its decision record, and has evidence or is labelled assumed.
- Keep it short: the nine layers (entry and identity, orchestration, tools and MCP, context and memory, guardrails and approvals, evaluation, observability, cost controls, deployment) with a few rules each. (These are the content team's suggested layers, from vendor checklists.)
- Back it with evidence from real projects, and state that a few projects are a small sample.
- Make it checkable. For example a linter for the document structure: records have alternatives, links resolve, requirements are testable, nothing is edited after acceptance.
- Link, do not repeat, other reviews such as data handling.
- Give it an owner and a review date. Do not write one when there is one team and one agent: a README and a decision log are enough.

**A common weak answer**

"I'd draw a big diagram of all the components and publish it on the wiki." No rules, no evidence, no owner, no way to check any team against it, and no date.

---

## Senior-level questions (added 2026-11, deepening)

Questions 6 to 9 are for senior and staff roles. They draw on lesson sections 3.6 to 3.17. Quote vendor numbers as examples as of 2026-11-27, never as targets.

## Question 6 — Design the availability story for an agent platform that calls a hosted model API.

**A strong answer contains**

- Start from a user-journey SLO (for example "task completes with accepted output"), a separate cost-per-task SLO, and an error budget whose burn can pause releases. Burn-rate alerts with a long and a short window (the SRE workbook's 14.4 and 6 for a 99.9% SLO) so a recovered incident does not page.
- Capacity: requests, input and output tokens per minute per tier; only uncached input counts toward ITPM; the arithmetic with assumed numbers, with headroom; a bounded worker count.
- Different 429s get different reactions: rate limit waits `retry-after`; ramp limit holds traffic and raises one step a minute; spend cap stops and alerts, because there is no `retry-after` and retries fail until next month.
- A queue between callers and workers, shedding at the producer when depth keeps growing; idempotent handlers; a dead-letter queue.
- Per-tool cutoffs with a recovery probe and a fallback chain ending in manual escalation.
- Honest limits: a managed baseline may be single-region with no built-in disaster recovery; failover to a second provider means a second evaluation baseline and data-handling review, so it is an ADR with a stated confidence.

**A common weak answer**

"Add retries with backoff and a second region." It has no SLO, ignores which 429 it is, risks a retry loop on a spend cap, adds unbounded retries on top of SDK retries, and treats failover as free.

---

## Question 7 — How do you isolate tenants on a shared agent platform?

**A strong answer contains**

- Name the levels (separate subscriptions, dedicated resource, shared resource with dedicated deployment, shared deployment) and choose using tenant count, compliance, model-version needs and variance between tenants. State the cost of each: strongest isolation is hard to run at scale; the weakest makes the application enforce everything.
- The tenant id is set by deterministic code from a validated identity claim; never accepted from the client and never from model output. No tool schema has a tenant argument, and a test fails if one appears.
- Partition anything shared: cache keys, conversation state, metrics dimensions, per-tenant token limits against noisy neighbours.
- Isolation tests that do not depend on the model; a refusal-only pass counts as a failure.
- Link, do not repeat, the data-handling review, and record the choice as an ADR with Confidence matching the evidence (often Low early).

**A common weak answer**

"Put the tenant id in the system prompt and tell the model not to show other tenants' data." It relies on the model for a security boundary and has no test that would catch a leak.

---

## Question 8 — A prompt change and a model upgrade are both due. How do you release them safely, and how do you roll back?

**A strong answer contains**

- One release record holding model ID, prompt, tool schemas and config, versioned together (the combined record is a team practice; the pieces are sourced). Agents defined as code; no manual console edits (drift).
- A gate: an evaluation run against the previous record against documented thresholds. Pin model versions and do not auto-upgrade before validation.
- Deploy beside the old version with no traffic, shift a small share, watch burn rate and eval signals, step up. Never go straight to 100 percent.
- Rollback re-points traffic to the previous version with no rebuild; it is not instant, and in-flight requests may reach either version; check the target is healthy first.
- Long-running agents finish on the version they started on (the rainbow idea), so keep the old version until their runs end.
- A model ID is a dependency with an expiry date: record the retirement date, export usage by key and model, and expect 404 `not_found_error` after retirement. Removed request parameters can return 400 after an API-version bump.

**A common weak answer**

"Run the tests and deploy to production on Friday; if it breaks, revert the commit." No staged rollout, no pinned versions, no retirement dates, and it ignores agents that are mid-run.

---

## Question 9 — A team wants Managed Agents, another wants a custom loop, a third wants a cloud vendor service. How do you run that decision for the whole company?

**A strong answer contains**

- Treat it as a standard ADR: options, drivers from quality requirements, trade-offs, Confidence, and a Confirmation trigger. Place it in the standard set (single vs multi-agent, provider and hosting route, gateway, tenancy, durable execution and idempotency, build vs buy, approval gates, data retention).
- Use verified facts that decide it: Managed Agents is in beta (beta header `managed-agents-2026-04-01`), not eligible for Zero Data Retention or HIPAA BAA coverage (except self-hosted), and keeps transcripts until deleted, so it links to the data-handling review.
- State what is not verified (for example, no source compares the vendor agent services) and keep Confidence Low for preview or beta dependencies; supersede the record when the product changes.
- Governance that is light: review only decisions that are hard to reverse, ADRs reviewed in pull requests, one automated check per quality requirement. Be honest that the governance evidence is thin (the Thoughtworks entries are off the current Radar) and the practice is Experimental.

**A common weak answer**

"Pick the newest managed product and standardise on it." It ignores beta status, retention and compliance limits, has no record of the rejected options, and gives teams no way to challenge the decision.

---

## Self-check after answering

For each question, mark yourself:

- **Strong:** you gave at least four of the listed points without notes, with one example from your own work.
- **Partial:** you gave two or three points, or no example.
- **Weak:** your answer was close to the "common weak answer".

Redo any question marked partial or weak tomorrow, without notes.
