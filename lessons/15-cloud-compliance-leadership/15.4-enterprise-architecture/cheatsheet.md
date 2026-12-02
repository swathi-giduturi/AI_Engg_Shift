# Cheat sheet 15.4 — Enterprise architecture for agentic systems

**What it is:** a short reference architecture (layers and rules) plus decision records (ADRs) and testable quality requirements, all backed by evidence from your three projects, so many teams stop re-arguing the same choices. Maturity: ADRs and pillar reviews are **Established**; basic agent patterns are established enough to name (vendor vocabulary differs); group chat, magentic, swarm, hierarchical and governance products are **Emerging**. This topic is writing, not code. The code samples below are "not run by the content team".

## 1. Key terms

| Term | Meaning |
|---|---|
| Reference architecture | Short doc: parts every such system must have, rules for each, choices already made. (Content team's working definition, not from a source.) |
| Pattern | Named reusable system shape. Use as few as you can. |
| Workflow vs agent | Workflow = LLMs and tools on predefined code paths. Agent = LLM dynamically directs its own process and tools. (Anthropic) |
| Quality requirement | How well the system must behave (speed, safety, cost, uptime), not what it does. |
| ASR | Architecturally significant requirement: "measurable effect on the architecture and quality". Key word: measurable. |
| Pillar | One broad quality area, used as a checklist. |
| ADR | Architecture decision record: captures a single architectural decision and its rationale. |
| Decision log | All ADRs of a project. Append-only. |
| Confidence | How sure you are in the decision. Low is allowed and useful. |
| Status | Proposed / Accepted / Superseded (meanings inferred, page does not define them). |
| Security trimming | Each agent returns only what this user may see. |
| Circuit breaker | Stops calling a failing dependency for a while. (Content team's gloss.) |
| Brownfield | Existing workload: write the log retroactively. |

## 2. How it works

Nine layers (content team's suggestion): 1 Entry and identity, 2 Orchestration, 3 Tools and MCP, 4 Context and memory, 5 Guardrails and approvals, 6 Evaluation, 7 Observability, 8 Cost controls, 9 Deployment.

```text
Request -> 1 Entry+identity -> [guard: user input] -> 2 Orchestration
  -> [guard: tool call (+approval gate for risky tools)] -> 3 Tools (least privilege)
  -> [guard: tool response] -> back to 2 (4 Context/memory durable)
  -> [guard: final output] -> user
Cross-cutting: 6 Evaluation, 7 Observability/audit, 8 Cost, 9 Deployment
```

Writing method (A to E, content team's suggestion):
1. [A] Collect evidence: one row per project fact (what, value, where recorded).
2. [B] Write testable quality requirements by walking the pillars; number them QR-1...
3. [C] For each requirement ask what choice it forces; structural, key-quality or hard-to-reverse choices get an ADR.
4. [D] Write layers and rules; each rule cites its ADR.
5. [E] Review: every claim has evidence or says "assumed".

Layer 9: pin model/prompt/tools/config as one release record, deploy beside the old version, canary, re-point to roll back, track model retirement dates (lesson 3.6). Cite your module 13 evidence or mark ASSUMED.

## 3. Syntax and files

MADR skeleton (headings from adr.github.io/madr, MADR 4.0.0):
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
Course header lines (house simplification, not MADR front matter):
```markdown
# ADR-003: Use one agent with a search tool for the knowledge agent, not multi-agent
Status: Accepted
Confidence: Medium
```
Supersede pair (lesson section 5, Sample 2): if the tool count grows and you move to a lead agent with workers, write ADR-009 with `Status: Accepted` and a line `Supersedes ADR-003`. The only change to ADR-003 is its status:
```markdown
Status: Superseded by ADR-009
```
(Changing the old status line is the content team's reading of "link the two"; the Azure page does not spell out the mechanics.)
QR table row (5 cells):
```markdown
| ID   | Pillar   | Requirement (testable)                      | Evidence | Drives  |
| QR-3 | Security | No tool call outside the agent's allow list. | Project 2, {14.3 security review} | ADR-005 |
```
The `ADR-003` number and `QR-n` labels are the course's convention. `Status:` and `Confidence:` lines are a house simplification so a linter can parse them.

## 4. Decision rules

- Use the lowest level of complexity that reliably meets requirements (direct call, then single agent with tools, then multi-agent). Not multi-agent unless prompt complexity, tool overload or security requirements force it.
- Use a direct model call for classification, summarisation, translation; not when tools are needed.
- Use a single agent with tools as the usual enterprise default; set iteration limits.
- Write an ADR when a choice affects structure, key qualities, or is hard to reverse; not for easy-to-reverse small choices.
- Supersede with a new linked record; never edit an accepted one (only its status line changes).
- One record per phase for short/mid/long-term decisions.
- Write a reference architecture when several teams build similar systems; not for one team and one agent (README plus decision log is enough).
- Pick one name per pattern; give other vendors' names once in a glossary. Label name-only matches (Google Cloud column, orchestrator-workers row) "near neighbours".
- Use scoring rubrics or model-as-judge for evaluation, not exact-match (outputs are nondeterministic).
- Pattern risks to name next to each: Sequential (early failures propagate), Concurrent (conflict resolution, resource-intensive), Group chat (loops, hard to control), Handoff (infinite loops, unpredictable routes), Magentic (slow to converge, stalls, most variable cost).
- Write the governance need (one entry point, identity per agent, approved-agent list), not the Google product (Agent Gateway/Identity/Registry, Emerging).

## 5. Common mistakes

- ADR with no alternatives -> list every real option, including simpler level, and ruled-out ones.
- Editing an accepted record -> restore it; write a superseding record and link both ways.
- Only good consequences -> write what you gave up.
- ADR as design guide -> cut to decision, context, rationale; link the guide.
- No or false confidence -> state it honestly.
- One record for multi-phase decision -> one per phase.
- Recording everything -> only structural, key-quality or hard-to-reverse choices.
- Untestable QR ("fast", "secure") -> pass/fail statement, linked to an ADR.
- Claims with no evidence -> add evidence or label "assumed".
- Multi-agent by default -> start low, justify each step up.
- Mixed pattern vocabularies -> one name each, glossary.
- Loops with no exit -> max iterations and explicit exit condition.
- Product diagram instead of rules -> layers and rules first; products get their own ADR.

## 6. Numbers and limits, real-world use, limits and trade-offs

- Group chat: consider three or fewer agents. (Microsoft patterns page, via resources.md)
- Microsoft patterns page: 180-day update cycle (ms.date 2026-02-12, updated 2026-09-21). Date your document. (resources.md section 4)
- MADR 4.0.0 released 2024-09-17. (resources.md)
- Azure pillars: 5 (Reliability, Security, Cost Optimization, Operational Excellence, Performance Efficiency). AWS Generative AI Lens: 6 (adds sustainability). (lesson 3.3)
- Guardrail points: 4 (user input, tool calls, tool responses, final output). (lesson section 4)
- Real-world use: a platform or architecture group usually owns the reference architecture, product teams build against it (content team's description). Keep the log openly with the workload docs; start it when the workload starts. Link your 15.3 data-handling review instead of re-teaching compliance.
- Reliability list (Microsoft): timeouts and retries, graceful degradation, surfacing errors, validating agent output, circuit breakers, isolating agents, SDK checkpoints.
- Bounded autonomy (Anthropic): max iterations, human feedback checkpoints, sandbox testing with guardrails.
- Limits: a reference architecture goes stale (date it); vendor guidance has a vendor's scope (check before copying product choices); three projects is a small sample (use the confidence field); pillars trade against each other (record the trade-off in the ADR).
- Antipatterns: complex pattern where sequential or concurrent would do; agents with no real specialisation; shared mutable state between concurrent agents; deterministic pattern for nondeterministic work, or the reverse.
- Every value in `{braces}` in the lesson samples is a placeholder, not a real result. Label any number you did not measure as "assumed".

## 6b. Added 2026-11 (deepening): key facts

All numbers are vendor limits or examples as of 2026-11-27, not targets. Re-read the pages. Lesson sections 3.6 to 3.17 have sources.

**Deployment**
- Model states: Active, Legacy, Deprecated, Retired (retired = 404 `not_found_error`). 60 days' notice minimum. `claude-sonnet-4-5-20250929` retires 2026-11-30; `temperature`/`top_p`/`top_k` removed in API version `2026-10-21` (400).
- Pin versions; no auto-upgrade of model deployment until tests pass; define agents as code; rollback = re-point version selector. Four things in one release record: model ID, prompt, tool schemas, config (team suggestion).
- Cloud Run: `deploy --no-traffic`, `update-traffic --to-revisions REV=PCT` (split totals 100), rollback `REV=100` (immediate, no health re-check), `--to-latest` ends split.
- Rainbow = gradual traffic shift with old and new running (Anthropic). Shadow and blue/green: no source, team vocabulary.

**Availability and scale**
- SLO = target for an SLI; error budget = rate SLO can be missed; burn rate 1 = budget used exactly at window end.
- 99.9% SLO alerts: page 14.4 (1h/5m, 2%), page 6 (6h/30m, 5%), ticket 1 (3d/6h, 10%).
- Claude limits: RPM, ITPM, OTPM, token bucket. Cached reads do not count toward ITPM. Ramp limit: `ramp_limit_exceeded`, raise one step per minute. Spend cap: `enforced_spend_limit_reached`, no `retry-after`, retries fail until access resumes (the 1st at 00:00 UTC, or sooner after a tier or limit increase requested by a person); alert and stop.
- 429 rate limit, 500 `api_error`, 504 `timeout_error`, 529 `overloaded_error`. SDK retries 2 times by default (`max_retries`), not inside a stream.
- Gateway: do not add if it threatens SLOs; try Global/Data Zone routing first. Queue: bound consumers, watch depth, shed at producer, dead-letter queue, idempotent consumers.
- Cutoff example: 50% errors in 60 s or 5 consecutive timeouts; probe after about 30 s; fallback chain primary, secondary, degraded, manual. A cutoff with no probe never closes.

**Scenarios, description, tenancy, platform, threats**
- Six-element scenario: source, stimulus, artifact, environment, response, response measure. ATAM steps: not verified.
- C4 levels: System context, Container, Component, Code (not defined here). arc42: 12 sections; ADRs in 9, quality scenarios in 10, risks in 11 (pairing is team advice).
- Tenancy: five isolation approaches, strongest = separate subscriptions. Tenant id from validated identity in code, never client or model. Partition caches by tenant. A cross-tenant test passing because the model refused = failure.
- Tool registry entry: purpose, parameter schemas, error codes, rate limits, auth; semver; deprecation workflow. MCP Registry: preview, no private servers. Say "prompt management", not "prompt registry". Entra agent blueprint: disabling it stops all its agent identities.
- OWASP agentic top ten: ASI01 Goal Hijack, 02 Tool Misuse, 03 Identity and Privilege Abuse, 04 Supply Chain, 05 Unexpected Code Execution, 06 Memory and Context Poisoning, 07 Insecure Inter-Agent Comms, 08 Cascading Failures, 09 Human-Agent Trust Exploitation, 10 Rogue Agents. Map each to a layer and ADR.

**Idempotency, async, build vs buy, governance, Y-statement**
- Steps are at-least-once; make handlers idempotent; use idempotency keys (Stripe: `Idempotency-Key`, up to 255 chars, POST only). "Exactly-once": no neutral definition found.
- Async: 202 + `Location` + `Retry-After`; poll status (Pending, Running, Succeeded, Failed, Canceled); 303 to result; duplicate key returns existing status.
- Agents use about 4x chat tokens; multi-agent about 15x (Anthropic).
- Managed Agents: beta header `managed-agents-2026-04-01`, not ZDR or HIPAA eligible, transcripts persist until deleted.
- Standard ADR set: single vs multi-agent; provider and route; gateway; tenancy; durable execution and idempotency; build/buy/managed; approval gates; data retention.
- Governance: advice process and fitness functions are off the current Thoughtworks Radar; combined practice Experimental. Versioning a reference architecture: no source.
- Y-statement: In the context of <u>, facing <c> we decided for <o> to achieve <q>, accepting <d>.

## 7. Interview one-liners

- **Single or multi-agent?** Start at the lowest level that meets requirements; move up only for prompt complexity, tool overload or security; record the cost (overhead, latency, failure modes, multiplied calls) and the "no" decision.
- **What goes in an ADR?** Context, options including rejected, outcome with trade-offs and confidence, status; only structural, key-quality or hard-to-reverse choices; append-only.
- **"Secure and affordable" made buildable?** Pass/fail statements ("no tool call outside the allow list", "cost per answered question under X"), each with pillar, evidence or ASSUMED, and the ADR it drives.
- **Different pattern names?** One name per pattern, others in a glossary, name risks and exit conditions, mark name-only matches as near neighbours, date the doc.
- **Avoiding shelfware?** Layers and rules with ADR links and evidence, dated (date your document and sources); none when there is one team and one agent.

## 8. Explain it back

Answer in your own words, without looking at the lesson.

1. A colleague edited accepted ADR-003 to match a changed decision. What is wrong, what should they have done, what does a reader lose, and which three kinds of choice deserve a record?
2. Pick one of your three projects. State its level of complexity, defend it with the "lowest level of complexity" rule and one piece of measured evidence, and name the risk of the next level up that you avoided.
3. Turn "the agent must be secure and affordable" into two testable quality requirements. For each: pillar, evidence, decision it drives; say what is measured and what is assumed.

4. (added 2026-11) Explain canary with rollback, the release record, and the three kinds of 429 and how each is handled.
5. (added 2026-11) Explain "at-least-once plus idempotent handlers", and write one six-element scenario and one Y-statement.

## 9. Links and sources

- Added 2026-11: AWS Agentic AI Lens https://docs.aws.amazon.com/wellarchitected/latest/agentic-ai-lens/agentic-ai-lens.md ; Azure Foundry baseline https://learn.microsoft.com/en-us/azure/architecture/ai-ml/architecture/baseline-microsoft-foundry-chat ; Claude rate limits https://platform.claude.com/docs/en/api/rate-limits ; model deprecations https://platform.claude.com/docs/en/about-claude/model-deprecations ; Cloud Run rollouts https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration ; SRE alerting https://sre.google/workbook/alerting-on-slos/

- ADR guidance (Essential, 15 min): https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record
- Agent orchestration patterns (Essential, 60 min): https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns
- Building effective agents (Essential, 30 min): https://www.anthropic.com/engineering/building-effective-agents
