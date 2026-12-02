# Gap Analysis — our plan against the surveyed free courses

Written: 2026-11-26 by the Curriculum Architect. Inputs: `curriculum/TOPICS.md`, `ROADMAP.md`, `curriculum/JD.md`, `MASTER.md` and the five survey files in `curriculum/landscape/`. No web search was done for this file; every course fact below comes from those survey files. All hours are **estimates**, not measurements.

Short names used for sources: **L01** = `landscape/01-anthropic-official.md`, **L02** = `02-mcp.md`, **L03** = `03-agents.md`, **L04** = `04-rag-eval-observability.md`, **L05** = `05-security-ops-cloud.md`. An item is cited as file plus its entry label, for example L01-A6 or L04-#13.

---

## 1. Summary

The surveys list 86 entries; 4 appear in two files (DLAI MCP course, Hugging Face MCP course, DLAI "Evaluating AI Agents", DLAI "Evaluating and Improving Agentic Applications"), so about **82 distinct courses and resources**.

**Verdict: strong, with fixable gaps.** No surveyed course matches our breadth or our hands-on depth: none teaches agent-level evaluation, sandboxing, audit logging, deployment and compliance together, and Anthropic's own eval course says it does not cover agent evals. The gaps are mostly **newer Claude platform features** our plan does not name (plugins, Managed Agents, server-side tools, extended thinking, citations), **advanced MCP** (sampling, roots, notifications, transports, the 2026-07-28 stateless spec and its auth changes), **output guardrails**, and **evals in CI**. Risky areas: MCP auth content may be out of date; three topics sit too late in the order (eval basics, context engineering, threat model) for Project 1 to use them.

---

## 2. Coverage matrix

"Depth" compares our module with the best surveyed course for the same ground. Deeper = we go further or add practice the courses lack.

| # | Our module | Surveyed courses covering the same ground | Depth vs them |
|---|---|---|---|
| 1 | Foundations (Python, JSON, async, HTTP, secrets, LLM basics, tokens, prompting) | L01-C2 prompt tutorial, L01-B6, L01-A6 module 3, L03-#1 unit 1, L05-#13 | **Deeper** on Python/HTTP/async (no course teaches these); **equal** on prompting basics |
| 2 | Claude API and agent loop | L01-A5, L01-A6 modules 1, 4, 6; L01-A7; L01-B3 | **Deeper** on the hand-written loop, retries, measured caching; **shallower** on features (thinking, images/PDF, citations, Files API) and server tools (web search, code execution, tool search) |
| 3 | Claude Code in depth | L01-A1, L01-A2, L01-B1, L01-D2 | **Equal**; slightly **shallower** on daily workflow (explore-plan-code-commit, steering long sessions, effort level, scheduled tasks, verifying unsupervised runs) |
| 4 | Extending Claude Code | L01-A1, A3, A4, B4, B5, D1; L04-#12 (Context Course) | **Equal** on skills, subagents, hooks; **shallower**: no plugins topic (L01-A2, B1, B5, L04-#12 unit 3), skills only inside Claude Code |
| 5 | MCP | L01-A9, A10, A6 module 7, D3; L02-#1 to #7; L03-#14 | **Deeper** on testing and security; **shallower** on advanced protocol (sampling, roots, notifications, transports, statelessness) and on the 2026-07-28 auth model |
| 6 | Agent SDK and architecture | L01-B2, L01-C3 (claude_agent_sdk, patterns), L03-#13, L03-#2, #3, #4, #5, #6, #7 | **Deeper** on SDK practice and "simplest design" decisions; **shallower** on planning pattern, Managed Agents, and other frameworks (LangGraph, CrewAI, AutoGen, smolagents) |
| 7 | Project 1 | none (capstones in L03-#1, L03-#12 are smaller) | **Deeper** |
| 8 | Context, memory, RAG | L04-#1 to #12, #19, #20; L01-A6 module 5; L03-#2 lessons 5, 12, 13 | **Equal** on RAG pipeline and hybrid search; **shallower** on memory types (semantic/episodic/procedural), context rot, contextual retrieval; **shallower** on index tuning (quantization) by design |
| 9 | Evaluation and observability | L04-#13, #14, #15, #16, #17, #18; L01-A8; L01-A6 module 2 | **Deeper** on a hand-built harness with four measures; **equal** on judges; **shallower** on tool-call/multi-turn evals and OpenTelemetry GenAI conventions |
| 10 | Guardrails and security | L05-#1 to #8; L02-#1 security pages; L03-#2 lesson 18 | **Deeper** on sandbox, least privilege, approvals, audit; **shallower** on output guardrails (PII, grounding), OWASP lists as the frame, automated red teaming |
| 11 | Cost and performance | L01-A7 lesson 8, L01-A8, L03-#3 module 4 | **Deeper** (measured, per step) |
| 12 | Project 3 | L04-#10 day 6 capstone (smaller) | **Deeper** |
| 13 | CI/CD and deployment | L05-#15, L05-#10, L05-#9, L05-#14, L01-A2, L01-C3 hosting notebook | **Deeper** on deploy, rollback, monitoring; **shallower**: no eval gate in CI (L05-#10, L01-A8 lesson 4) |
| 14 | Project 2 | L01-D2 (smaller project lessons) | **Deeper** |
| 15 | Cloud, compliance, leadership | L01-A11, L01-A12, L05-#16 to #21 | **Shallower** on cloud than the 8-hour Bedrock/Vertex courses (by design: we only need the differences); **shallower** on named frameworks (NIST AI RMF, EU AI Act) |
| 16 | Interviews and public proof | none | **Deeper** (no course covers this) |

---

## 3. Gaps

27 gaps: **7 High, 14 Medium, 6 Low.** Proposed fixes: **8 new topics**, **17 extended topics**, 3 external-only.

New topic IDs are appended (IDs are final, so no renumbering). "Placement" says where the row goes in build order.

### High

| # | What is missing | Evidence | JD | Fix |
|---|---|---|---|---|
| H1 | Advanced MCP: sampling, roots, log and progress notifications, stdio vs Streamable HTTP, stateful vs stateless servers, the 2026-07-28 spec changes | L01-A10 (whole course), L02-#1 note on 2026-07-28, L02-#3 modules 01 and 05, L01-A9 | P1, R2 | **New topic 5.8** `5.8-advanced-mcp-protocol` — "Advanced MCP: sampling, roots, notifications, transports and state". Outcome: add progress notifications and one sampling call to the 5.3 server, run it over both transports, and explain what changes when the server holds no session state. Prereqs: 5.4, 5.5. Placement: after 5.5, before 5.6. Est. 5.5 h |
| H2 | MCP authorization as now specified (OAuth 2.1, client registration via Client ID Metadata Documents, Dynamic Client Registration deprecated) and MCP-specific attacks (confused deputy, token passthrough, SSRF, mix-up, local server compromise) | L02-#1 "Understanding Authorization" and "Security Best Practices", L02-#3 module 02, L05-#2 "Practical Guide for Secure MCP Server Development" | P1, R5, P4 | **Extend 5.6** (+1.5 h): current OAuth 2.1 flow, CIMD, deprecated DCR, test with Inspector. **Extend 5.7** (+1 h): the named MCP attacks; one fix per attack. Rebuild resources.md for both first: existing content may describe the 2025 spec |
| H3 | Plugins: packaging skills, commands, subagents, hooks and MCP servers for a team | L01-A2 lesson "Plugins", L01-B1, L01-B2, L01-B5 `.claude-plugin/`, L04-#12 unit 3 | R2, R9 | **New topic 4.5** `4.5-plugins` — "Plugins: packaging and sharing extensions". Outcome: package the Lab 4 kit as a plugin, install it in a fresh repository and show it works. Prereqs: 4.1–4.4. Placement: after 4.4, before Lab 4. Est. 4.5 h |
| H4 | Output guardrails: checking what the agent says and does (PII leaks, grounding/hallucination checks, staying on topic), improper output handling | L05-#5 (whole course), L05-#1 items 2, 5, 6, L03-#2 lesson 6 | R5, R10, P4 | **New topic 10.8** `10.8-output-guardrails` — "Output guardrails: PII, grounding and policy checks". Outcome: add checks that block a PII leak and an ungrounded answer in the Lab 6 agent, measure false blocks on the eval set. Prereqs: 10.2, 9.2. Placement: after 10.3, before 10.4. Est. 5 h |
| H5 | Evaluations as a CI gate: run the eval set on every change, fail the build on regression, track drift | L05-#10 (whole course), L01-A8 lesson "Evals in production: CI, batch, drift", L04-#14 module 5 | R4, R6, R8 | **New topic 13.10** `13.10-eval-gates-in-ci` — "Evaluation gates in CI". Outcome: a pipeline job that runs the 9.3 harness on a sample, compares with the stored baseline and blocks a planted regression, within a spending limit. Prereqs: 13.2, 9.3. Placement: after 13.4. Est. 4.5 h |
| H6 | OWASP Top 10 for LLM Applications and for Agentic Applications as the frame for threat modelling; supply-chain risk of third-party skills, plugins and MCP servers; automated red teaming | L05-#1, #2, #3, #4, #8; L01-B4 security cautions; L03-#9 lecture on agentic safety | R5, R10, P4 | **Extend 10.1** (+1.5 h): map the threat model to both OWASP lists; add supply chain; add a small automated attack suite (model-generated injections) reused in 10.5 |
| H7 | Tool-use details: strict tool use, tool choice, parallel tool calls, `is_error` results, writing tool descriptions the model picks correctly, the SDK tool runner | L01-A7 lessons 1–4, L01-B3 tutorial rings 3–5, L01-A6 module 4 | R1, R2 | **Extend 2.2** (+1.5 h). Also add parallel calls to Lab 2 (+0.5 h) |

### Medium

| # | What is missing | Evidence | JD | Fix |
|---|---|---|---|---|
| M1 | Claude features: extended thinking and effort, images and PDFs, citations, Files API | L01-A5 "What is thinking", L01-A6 module 6, L01-A14 effort tutorial | R1, R7, P3 | **New topic 2.7** `2.7-thinking-vision-citations` — "Extended thinking, images, PDFs and citations". Outcome: turn thinking on and off for one task and report cost, latency and correctness; answer a question from a PDF with citations. Prereqs: 2.3, 2.6. Placement: after 2.6. Est. 5 h. Later, 8.5 can reuse citations |
| M2 | Server-side and built-in tools: web search, web fetch, code execution, text editor, memory tool, tool search, programmatic tool calling; computer use as awareness | L01-A7 lessons 5–8, L01-B3 overview, L01-A6 module 4, L01-C3 (tool search, programmatic tool calling) | R2, R7 | **New topic 2.8** `2.8-server-and-built-in-tools` — "Server-side and built-in tools". Outcome: add web search and code execution to the 2.2 loop, explain which side runs each tool and what it costs, and use tool search with a large tool set. Prereqs: 2.2, 2.6. Placement: after 2.7. Est. 5 h |
| M3 | Claude Managed Agents, and choosing between Claude Code CLI, Agent SDK, Client SDK and Managed Agents | L01-A5 lessons 11–12, L01-B2 comparison, L01-C3 Managed Agents tutorials, L01-A14 | R1, R9 | **New topic 6.7** `6.7-managed-agents-and-surfaces` — "Managed Agents and choosing the right Claude surface". Outcome: run the Lab 6 task as a Managed Agent and write a decision record comparing it with the SDK version. Prereqs: 6.3, 6.5. Placement: after 6.5, before 6.6. Est. 4.5 h. Label **Emerging** |
| M4 | Other agent frameworks (LangGraph, CrewAI, AutoGen, smolagents, LlamaIndex), migrating between SDKs, agent-to-agent protocol (A2A) | L03-#1 unit 2, #2 lessons 2, 11, 14, #4, #5, #6, #7, #8, #10; L01-C3 "migrating from OpenAI Agents SDK" (8+ courses) | R1, R9 | **New topic 6.8** `6.8-other-frameworks-and-a2a` — "Other agent frameworks and A2A: reading them, comparing them". Outcome: rebuild one small workflow in LangGraph, compare it with the SDK version, and explain in interview terms when each fits. Prereqs: 6.6. Placement: after 6.6. Est. 4.5 h |
| M5 | Skills beyond Claude Code: progressive disclosure, multi-file skills, skills in the API and Agent SDK, sharing and troubleshooting | L01-A3, L01-B4, L01-D1 (skills in API, Code and SDK), L01-B5 | R2, R3 | **Extend 4.1** (+1 h) and note skills loading in 6.2 (no extra hours) |
| M6 | Daily Claude Code workflow: explore-plan-code-commit, effort level, steering long sessions, context management inside a session | L01-A1 lessons 5–6, L01-A2 lessons 1–2, L01-B1, L01-D2, L01-A14 | R1, R3, R7 | **Extend 3.1** (+0.5 h) and **3.3** (+0.5 h) |
| M7 | Scheduled and unattended Claude Code runs, and verifying work done with nobody watching | L01-A2 lessons 6 and 8, L01-B1, L05-#15 scheduled run | R4, R8 | **Extend 3.5** (+1 h) |
| M8 | Planning pattern (plan then execute) and reflection as named patterns | L03-#2 lessons 7, 9; L03-#3 modules 2 and 5; L03-#6; L03-#13; L01-C3 evaluator-optimizer | R1 | **Extend 6.4** (+1 h) |
| M9 | Context rot, the agent harness, structured note-taking, subagents as context isolation | L04-#1 module 1 and 3, L04-#20, L01-C3 context compaction, L03-#2 lesson 12 | R7, P3 | **Extend 8.1** (+1 h) |
| M10 | Memory types (semantic, episodic, procedural), extraction and consolidation, the memory tool | L04-#1 module 4, L04-#2, L04-#3, L03-#2 lesson 13 | P3 | **Extend 8.2** (+1 h) |
| M11 | Contextual retrieval (adding context to chunks before indexing) | L04-#19, L01-A11 RAG module | P3 | **Extend 8.7** (+1 h) |
| M12 | Tool-call, router and multi-turn evaluation | L04-#13 labs 3–4, L04-#14 module 4, L04-#17 | R6, P2 | **Extend 9.4** (+1 h) |
| M13 | OpenTelemetry GenAI conventions and one real tracing tool | L04-#13, #14, #16 (Phoenix), L04-#18, L04-#17 | P2, R8 | **Extend 9.5** (+1 h); name the tool only after the Resource Researcher verifies it |
| M14 | Named governance frameworks: NIST AI RMF (and its Generative AI Profile), EU AI Act | L05-#20, L05-#21, L05-#6 | R10, P6 | **Extend 15.3** (+1 h) |

### Low

| # | What is missing | Evidence | JD | Fix |
|---|---|---|---|---|
| L1 | MCP Inspector as the standard debugging tool | L01-A6 module 7, L01-A9 lesson 4, L02-#1, L02-#3 module 03 | P1 | **Extend 5.3** (+0.5 h) |
| L2 | Agent identity (giving an agent its own identity for access control) | L05-#6 lesson "Adding identity to an agent" | R5 | **Extend 10.3** (+0.5 h) |
| L3 | Index tuning: HNSW settings, vector quantization | L04-#6, #7, #10 days 2 and 4 | P3 | External, Optional: L04-#7 |
| L4 | Knowledge graphs for RAG | L04-#9 only | P3 | External, Optional: L04-#9 |
| L5 | Computer use agents | L01-A7, L01-A11, L03-#2 lesson 15 | R1 | Awareness only, inside new 2.8 |
| L6 | Fine-tuning for function calling | L03-#1 bonus 1, L01-C3 finetuning | — | Not adopted: not in the JD |

---

## 4. Order and structure issues

IDs stay as they are; only build order and prerequisites change.

| Issue | Evidence | Proposal |
|---|---|---|
| Evals come after Project 1. Anthropic teaches evaluation before prompt engineering and says to define success criteria first | L01-A6 (module 2 before 3), L01-B6, L01-A8 | Move 9.1 and 9.2 to just before 7.1 (prereqs already allow it: 2.3, 9.1). Project 1 design (7.1) then sets pass criteria from the start |
| Context engineering (8.1) comes after Project 1, but Project 1 is multi-agent and long-running | L01-A1 teaches context management early; L04-#20 | Move 8.1 to just before 7.1 (prereqs 6.1, 2.6 already met) |
| Threat model (10.1) comes after Project 1, though 7.1 must design security | L01-B1/L05-#7 treat prompt injection as day-one Claude Code knowledge | Move 10.1 to just before 7.1 (prereqs 6.2, 5.7 met). Keep 10.2–10.8 where they are |
| Workflow patterns (6.4) need the Agent SDK in our plan, but courses teach them on the raw API | L01-A6 module 9, L03-#13, L01-C3 basic workflows | Change 6.4 prereqs from "6.1, 2.3" to "2.3" only, or keep it and allow the raw loop in the lab. Low priority |
| New 5.8 must sit before 5.6 because remote servers need the transport detail | L01-A10 lesson order (transports, then state) | Build order 5.5 → 5.8 → 5.6 → 5.7 |
| Project 1 effect | — | With three topics moved before 7.1, Project 1 starts about 14 hours later. Record in `ROADMAP.md` calendar views |

---

## 5. Our strengths — keep these

- **Hand-written agent loop before any SDK** (2.2). Courses mostly start at the SDK or framework.
- **Five-step practice ladder** with planted-fault debug tasks in every topic. No surveyed course has debug tasks.
- **Agent-level evaluation harness built from scratch** with accuracy, reliability, latency and cost (9.3). L01-A8 states agent evals are out of its scope.
- **Trajectory analysis on the learner's own project** (9.4) and failures turned into eval tasks (13.9).
- **Full guardrails stack**: least privilege, sandbox, approvals with refusal and timeout paths, audit log (module 10). The courses treat these only as reference reading.
- **Measured cost work per step** and model selection proven by evals (module 11).
- **Deployment, rollback, alerts and production debugging** (13.6–13.9).
- **"Simplest design that works" decision records** (6.5) matching `MASTER.md`.
- **Three chained projects and chained module labs.**
- **Compliance, leadership and interview preparation** (modules 15, 16). No course covers these.
- **Python, HTTP and async foundations** written from zero.

---

## 6. Drop or shrink

Nothing is dropped. The surveys show no topic that is fully duplicated by an external course in a way that would keep our quality.

Two overlaps to manage inside the lessons, not by cutting:
- **11.1 and 9.3** both measure cost and latency. 11.1 should reuse the 9.3 harness output and spend its time on the per-step breakdown.
- **16.2 and 15.4** both cover reference architecture. 16.2 should drill timed delivery, not repeat 15.4's content.

---

## 7. External courses to adopt as Essential companions

Only courses the surveys opened. "Essential" means the learner should do it alongside the module; anything not listed stays Optional.

| Module | Course | Provider | URL | Why |
|---|---|---|---|---|
| 1 | Prompt engineering interactive tutorial | Anthropic | https://github.com/anthropics/prompt-eng-interactive-tutorial | Hands-on prompt practice for 1.9 (written for Claude 3 models; note this) |
| 2 | Building with the Claude API | Anthropic Academy | https://academy.claude.com/courses/building-with-the-claude-api | Largest free API course; covers features we add in 2.7 |
| 2 | Tool use with the Messages API | Anthropic Academy | https://academy.claude.com/courses/tool-use-with-the-messages-api | Strict, parallel and server tools (H7, M2) |
| 3 | Claude Code 101 and Claude Code in action | Anthropic Academy | https://academy.claude.com/courses/claude-code-101 and https://academy.claude.com/courses/claude-code-in-action | Official workflow, permissions, headless, scheduled runs |
| 4 | Introduction to agent skills; Introduction to subagents | Anthropic Academy | https://academy.claude.com/courses/introduction-to-agent-skills and https://academy.claude.com/courses/introduction-to-subagents | Official authoring guidance |
| 5 | Introduction to MCP; MCP: Advanced topics | Anthropic Academy | https://academy.claude.com/courses/introduction-to-model-context-protocol and https://academy.claude.com/courses/model-context-protocol-advanced-topics | Base for 5.3–5.5 and new 5.8. Note: L02 could not open these via Skilljar; L01 opened them on academy.claude.com |
| 5 | MCP docs: Authorization and Security Best Practices | MCP project | https://modelcontextprotocol.io/llms.txt (pages under /docs/2026-07-28/) | Current spec for 5.6 and 5.7 |
| 6 | Agent SDK overview and cookbook `claude_agent_sdk` notebooks | Anthropic | https://code.claude.com/docs/en/agent-sdk/overview and https://github.com/anthropics/claude-cookbooks | No Academy course exists for the SDK |
| 6 | Building effective agents | Anthropic | https://www.anthropic.com/engineering/building-effective-agents | Pattern vocabulary for 6.4–6.5 |
| 8 | Effective context engineering for AI agents; Introducing Contextual Retrieval | Anthropic | https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents and https://www.anthropic.com/news/contextual-retrieval | Source for 8.1 and 8.7 extensions |
| 9 | Evaluating AI Agents | DeepLearning.AI with Arize | https://www.deeplearning.ai/short-courses/evaluating-ai-agents/ | Short, labs on tracing, router and trajectory evals |
| 10 | OWASP Top 10 for LLM Applications; Top 10 for Agentic Applications 2026 | OWASP | https://genai.owasp.org/llm-top-10/ and https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/ | Frame for 10.1 |
| 10 | Claude Code Security docs | Anthropic | https://code.claude.com/docs/en/security | Real permission and sandbox model |
| 13 | Claude Code GitHub Actions docs | Anthropic | https://code.claude.com/docs/en/github-actions | Direct source for 13.4–13.5 |
| 15 | Claude with Amazon Bedrock (and Vertex AI course if targeting GCP) | Anthropic Academy | https://academy.claude.com/courses/claude-with-amazon-bedrock and https://academy.claude.com/courses/claude-with-google-cloud-s-vertex-ai | Use only the API, tool-use and auth modules; needs a cloud account |
| 15 | NIST AI Risk Management Framework | NIST | https://www.nist.gov/itl/ai-risk-management-framework | Named framework for 15.3 |

Optional, not Essential: DLAI "Evaluating and Improving Agentic Applications" (15 h, deepest eval course; L04-#14), DLAI "Context Engineering" (about 20 h; L04-#1), DLAI "Safe and Reliable AI via Guardrails" (L05-#5), DLAI "Red Teaming LLM Applications" (L05-#4), Hugging Face AI Agents Course (L03-#1), LangChain Academy LangGraph Essentials (L03-#8, useful for 6.8).

---

## 8. Fill plan

All hours are estimates.

**Step 1 — Approve.** The learner approves this analysis, the 8 new IDs and the order changes (section 4). No file changes before that.

**Step 2 — Update `ROADMAP.md`.** Add rows for 2.7, 2.8, 4.5, 5.8, 6.7, 6.8, 10.8, 13.10 with the five hour columns; add the extension hours to the 17 rows below; update module totals, the summary table, JD and competency coverage tables, calendar views, and the "what changed" section.

**Step 3 — Update `TOPICS.md`.** Insert the 8 rows at their placements; change build order for 9.1, 9.2, 8.1, 10.1 (moved before 7.1); update counts in the header (87 topics); update lab rows for Labs 2, 4, 5, 10, 13.

**Step 4 — Rebuild resources first, then extend lessons**, highest importance first. Each goes through resource-researcher → lesson-builder → practice-builder → content-reviewer.

| Order | Existing topic folder to extend | What to add | Est. added h |
|---|---|---|---|
| 1 | `05-mcp/5.6-remote-mcp-and-auth` | OAuth 2.1 flow, CIMD, DCR deprecated, 2026-07-28 changes. **Rebuild resources.md** | 1.5 |
| 2 | `05-mcp/5.7-mcp-testing-and-security` | Confused deputy, token passthrough, SSRF, mix-up, local server risks | 1 |
| 3 | `10-guardrails-and-security/10.1-agent-threat-model` | OWASP mapping, supply chain, automated attack suite | 1.5 |
| 4 | `02-claude-api/2.2-tool-use-agent-loop` | Strict tools, tool choice, parallel calls, is_error, descriptions, tool runner | 1.5 |
| 5 | `04-extending-claude-code/4.1-skills` | Progressive disclosure, multi-file, skills in API/SDK, troubleshooting | 1 |
| 6 | `03-claude-code/3.1-claude-code-basics` | Explore-plan-code-commit, effort level | 0.5 |
| 7 | `03-claude-code/3.3-claude-md-and-memory` | Steering long sessions, in-session context management | 0.5 |
| 8 | `03-claude-code/3.5-scripted-runs` | Scheduled runs, verifying unattended work | 1 |
| 9 | `06-agent-sdk/6.4-workflow-and-agent-patterns` | Planning and reflection patterns | 1 |
| 10 | `08-context-memory-rag/8.1-context-engineering` | Context rot, harness, note-taking, subagent isolation | 1 |
| 11 | `08-context-memory-rag/8.2-agent-memory` | Memory types, consolidation, memory tool | 1 |
| 12 | `08-context-memory-rag/8.7-hybrid-search-and-reranking` | Contextual retrieval | 1 |
| 13 | `09-evaluation-and-observability/9.4-trajectory-analysis` | Tool-call, router, multi-turn evals | 1 |
| 14 | `09-evaluation-and-observability/9.5-observability-and-tracing` | OTel GenAI conventions, one verified tracing tool | 1 |
| 15 | `15-cloud-compliance-leadership/15.3-compliance-and-data-handling` | NIST AI RMF, EU AI Act | 1 |
| 16 | `05-mcp/5.3-build-mcp-server` | MCP Inspector | 0.5 |
| 17 | `10-guardrails-and-security/10.3-least-privilege-permissions` | Agent identity | 0.5 |
| | **Subtotal** | | **16.5** |

**Step 5 — Build new folders**, in this order:

| Order | New folder | Importance | Est. h |
|---|---|---|---|
| 1 | `lessons/05-mcp/5.8-advanced-mcp-protocol/` | High | 5.5 |
| 2 | `lessons/04-extending-claude-code/4.5-plugins/` | High | 4.5 |
| 3 | `lessons/10-guardrails-and-security/10.8-output-guardrails/` | High | 5 |
| 4 | `lessons/13-cicd-and-deployment/13.10-eval-gates-in-ci/` | High | 4.5 |
| 5 | `lessons/02-claude-api/2.7-thinking-vision-citations/` | Medium | 5 |
| 6 | `lessons/02-claude-api/2.8-server-and-built-in-tools/` | Medium | 5 |
| 7 | `lessons/06-agent-sdk/6.7-managed-agents-and-surfaces/` | Medium | 4.5 |
| 8 | `lessons/06-agent-sdk/6.8-other-frameworks-and-a2a/` | Medium | 4.5 |
| | **Subtotal** | | **38.5** |

**Step 6 — Extend module labs**: Lab 2 (parallel tools, one server tool, +0.5 h), Lab 4 (ship as plugin, +0.5 h), Lab 5 (notifications and Streamable HTTP, +1 h), Lab 10 (output guardrail, +0.5 h), Lab 13 (eval gate, +0.5 h). Subtotal **3 h**.

**Step 7 — Re-review** all changed and new folders with content-reviewer, then update `LEARNING_PROGRESS.md` and `DECISIONS.md`.

**Estimated added hours: about 58 h** (16.5 + 38.5 + 3). Roadmap total moves from 577.5 to about 635.5 estimated hours; topics from 79 to 87.

---

## 9. Unverified

What the surveys could not open, and what that means here:

- **Anthropic Skilljar** (anthropic.skilljar.com) returned 403 in L01, L02 and L05. L01 did open the same courses on academy.claude.com, so course content is known, but count claims (13 vs 21 courses) are unverified. Some Academy courses may exist that this analysis never saw.
- **Not opened in L01:** Agent SDK Quickstart and agent-loop pages, the `claude-agent-sdk-demos` repo, Managed Agents docs, Skills best-practices pages, Claude Code best-practices pages, Academy tutorials, AI Fluency courses. Gaps M3 and M5 rest on lesson titles, not page content.
- **Not opened in L02:** Coursera MCP course, Stanford listing, Scrimba/Udemy/DataCamp, Hugging Face per-unit lessons.
- **Not opened in L03:** Kaggle 5-day agents guide module list; Berkeley MOOC access terms; other vendor courses (OpenAI, AWS, Mastra).
- **Not opened in L04:** Langfuse, W&B courses, Arize-Phoenix tutorials, OpenTelemetry GenAI docs. Gap M13 cannot name a tool yet.
- **Not opened in L05:** the ten risk names of the OWASP Agentic Top 10 2026; AWS Skill Builder pages; Google Skills path contents; SANS and other paid security courses. H6 relies on the list existing, not on its items.
- **Free status of DeepLearning.AI courses** is "limited time during beta" on every page; may change.
- **The "3+ courses" list in L04 miscounts.** Recounted from entries: chunking is 3 items (5, 10, 19), not 5 (item 11 states chunking is not on its page; item 4's titles do not show it); LLM-as-judge is 3 (13, 14, 16), not 4; Phoenix tooling is 2 (14, 16); RAG eval metrics is 2 (5, 7); reranking is 1 (19; RRF in 4 is rank fusion). Gap importance above uses these recounted numbers.
- **Titles only.** Most counts come from lesson and module titles. A course may teach something its titles do not show, so some "shallower" ratings could be too harsh, and some gaps could be covered by courses in ways this file cannot see.
- **Our own lessons were not re-read** for this analysis; extension items assume the lessons match their `TOPICS.md` outcomes. A topic may already cover part of an extension.
