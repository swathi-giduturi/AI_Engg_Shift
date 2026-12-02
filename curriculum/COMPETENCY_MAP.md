# Competency Map — AI QA → AI Agent Engineer

Written: 2026-11-25 by the Curriculum Architect. Updated the same day for the second roadmap proposal: topic IDs changed, and the note below was added. Updated 2026-11-26 to add the 8 new topic IDs from the approved `curriculum/GAP_ANALYSIS.md` (2.7, 2.8, 4.5, 5.8, 6.7, 6.8, 10.8, 13.10) and one new row (output guardrails). Levels and evidence are unchanged.
Sources: `MASTER.md` (background, gaps, 13 target competencies), `curriculum/JD.md` (line IDs R1–R10, P1–P7), the learner's own statement at intake ("a little bit of exposure" to Claude Code, skills and using MCP servers — as a user, not a builder).

> **This file never shortens the roadmap.** `ROADMAP.md` is written from scratch, at full depth for every topic, as for a candidate starting from zero (`DECISIONS.md` decision 8). This map is a reference only: it shows where the learner should expect to slow down and where earlier experience may make a topic feel easier. No topic is cut, merged or skipped because of a level recorded here.

## How to read this

**Levels**

| Level | Meaning |
|---|---|
| None | Never done it, or only read about it. |
| Used | Has used it, tested it, or built it with AI help. Cannot yet build it alone from a blank file. |
| Can build alone | Can design it, write it, debug it and explain the decisions without AI writing the code. |

Rule applied: "used Claude to generate it" counts as **Used**, never as "Can build alone" (`MASTER.md` says the same).

**Evidence** is what the level is based on. Every level here comes from what the learner wrote, not from a test. Nothing has been measured yet. Levels marked *(assumed)* have no direct statement behind them and should be confirmed in the first session.

**Topics** point to `ROADMAP.md` and `curriculum/TOPICS.md` (module.topic).

## 1. JD lines → competencies

| JD ID | Competency | Current level | Evidence for that level | Target level | Topics |
|---|---|---|---|---|---|
| R1 | Call the Claude API directly: messages, system prompts, tool use, the agent loop (the cycle of "model asks for a tool → code runs it → result goes back"), extended thinking, images, PDFs, citations and server-side tools | None | `MASTER.md` lists "independent Claude Agent SDK/API development" as a gap. | Can build alone | 2.1–2.8, on the base of 1.1–1.9 |
| R1 | Build a single agent with the Claude Agent SDK, and choose between Claude Code, Agent SDK, Client SDK and Managed Agents | None | Same gap statement. | Can build alone | 6.1–6.3, 6.7 |
| R1 | Design and build multi-agent workflows (several agents that split one job) | None | `MASTER.md` gap: "multi-agent architecture". Has used ReAct-style workflows (ReAct = the model reasons, acts with a tool, then reads the result), but as a user. | Can build alone, and can say when *not* to use it | 6.4–6.6, 6.8, 7.1–7.3 |
| R1 | Use Claude Code as an engineering tool | Used | Daily user; intake statement "a little bit of exposure". | Can build alone (can configure and explain how it works inside) | 3.1–3.5 |
| R2 | Custom tools (functions the model can call) and server-side tools (tools the provider runs) | None | No statement of having written a tool definition by hand. | Can build alone | 2.2, 2.8, 6.2 |
| R2 | Skills (packaged instructions Claude loads for a task) | Used | `MASTER.md` lists "Claude Skills"; intake says exposure only, built with AI help. | Can build alone | 4.1 |
| R2 | Slash commands | Used *(assumed)* | Uses Claude Code; no statement of writing one. | Can build alone | 4.2 |
| R2 | Subagents (a helper agent with its own instructions and tools) | Used *(assumed)* | Uses Claude Code agent workflows; none built alone. | Can build alone | 4.3, 6.6 |
| R2 | Hooks (scripts that run automatically at set points, such as before a tool call) | None | Not in background. | Can build alone | 4.4, 6.2 |
| R2, R9 | Plugins (one installable package of skills, commands, subagents, hooks and MCP servers, shared with a team) | None *(assumed)* | No statement of packaging or sharing extensions. | Can build alone | 4.5 |
| R2, P1 | MCP servers (MCP = Model Context Protocol, a standard way to connect agents to tools and data), including advanced protocol features (sampling, notifications, transports, stateless servers) | Used (as a user of existing servers only) | Intake statement; `MASTER.md` gap: "MCP server implementation". | Can build alone, including one deployed server | 5.1–5.8, 13.7 |
| R3 | CLAUDE.md files, prompts and system instructions that give consistent behaviour | Used | Works with CLAUDE.md and skills; 2.5 years testing LLM output means strong at *judging* instructions, not yet at *designing* them. | Can build alone | 1.9, 2.1, 3.3, 4.1, 8.1 |
| R4 | Claude Code inside CI/CD (CI/CD = the automated pipeline that tests and ships code) for review, test generation, refactoring, docs, migration, and evaluation gates | None | `MASTER.md` gap: "CI/CD". May have run tests in pipelines as QA lead *(assumed — confirm)*. | Can build alone | 3.5, 13.1–13.5, 13.10, 14.1–14.3 |
| R5, P4 | Permission models and least-privilege tool access (each agent gets only the access its job needs) | Used | Sets permissions as a Claude Code user. `MASTER.md` gap: "autonomous agent security". | Can build alone | 3.4, 10.3 |
| R5, P4 | Sandboxing (running the agent in a walled-off environment) | None | Gap statement. | Can build alone | 10.4, 10.5 |
| R5 | Human-in-the-loop approvals and audit logging (a record of who did what, and when) | None | Gap statement. | Can build alone | 10.6, 10.7 |
| R5, R10, P4 | Output guardrails (checks on what the agent says before it reaches anyone: personal data leaks, grounding, staying on topic) | Used *(assumed)* | Has evaluated hallucination and consistency as a tester; no statement of building blocking checks. | Can build alone | 10.8 |
| P4 | Application security thinking for agents: threat model, prompt injection (hostile text that tries to give the agent orders), secure coding | Used | QA security-testing mindset; has tested LLM apps. No statement of designing defences. | Can build alone | 10.1, 10.2, 5.7, 1.6 |
| R6, P2 | Evaluation harnesses for accuracy, reliability, latency, cost | **Used — strongest area** | RAGAS, DeepEval, golden datasets, LLM-as-a-judge, hallucination / consistency / latency evaluation for 2.5 years. Rated Used, not higher, because this was for LLM *applications*; evaluating multi-step *agents* and writing the harness from scratch is not stated. | Can build alone | 9.1–9.3, 8.6, 11.4, 13.10 |
| R6, P2 | Trajectory analysis (checking the path an agent took — its steps and tool calls — not only its final answer) | None | Not in background. | Can build alone | 9.4 |
| P2, R8 | LLM observability and tracing (recording each step so a failure can be followed) | Used (general monitoring) / None (agent tracing) | CloudWatch monitoring and production issue analysis. No agent tracing stated. | Can build alone | 9.5, 13.8 |
| R7 | Token, context, caching and model-selection optimisation | None | Has measured latency as a tester; has not tuned cost or context as a builder. | Can build alone | 1.8, 2.6, 2.7, 2.8, 8.1, 11.1–11.3 |
| R8 | Monitor agents in production, debug failures, improve | Used | CloudWatch and production issue analysis — from the QA side. | Can build alone | 9.5, 11.4, 13.8, 13.9, 13.10 |
| R9 | Document patterns and mentor engineers | Used (strong base) | QA leadership and framework development. Not yet done for agentic work, because the agentic work does not exist yet. | Can build alone | 4.5, 6.7, 6.8, 15.4, 15.5, 16.4, project write-ups (7.3, 12.3, 14.3) |
| R10 | Work with security, legal and compliance on data handling | Used *(assumed)* | QA leads normally work with release and security gates; nothing specific stated. | Can explain and design for it | 15.3, 10.1, 10.7, 10.8 |
| P3 | RAG (retrieval-augmented generation: fetch relevant text first, then answer from it) | Used (as a tester) | Evaluated RAG output with RAGAS. No statement of building a retrieval pipeline. | Can build alone | 2.7 (citations), 8.5–8.8, 12.1–12.3 |
| P3 | Vector databases and embeddings (embedding = a list of numbers that stands for the meaning of a text) | None | Not in background. | Can build alone | 8.3, 8.4 |
| P3 | Context engineering (choosing what goes into the model's limited working memory, and when) | None | `MASTER.md` gap: "advanced context engineering". | Can build alone | 8.1, 8.2 |
| P5 | Claude through Amazon Bedrock or Google Cloud Vertex AI | None | Not in background. AWS familiarity through CloudWatch helps. | Used (`MASTER.md` asks for fundamentals only) | 13.6, 15.1, 15.2 |
| P6 | Experience in a regulated industry | None stated | Not in background. | Knowledge only — see note below | 15.3, 10.7 |
| P7 | Open-source contributions or published work | None stated | Not in background. | One public piece of work | 16.4 |

## 2. MASTER.md competencies the JD does not name

These stay in scope. `MASTER.md` sets the scope; the JD does not shrink it.

| MASTER.md # | Competency | Current level | Evidence | Target level | Topics |
|---|---|---|---|---|---|
| 6 | Memory and state management (what an agent keeps between steps and between sessions) | None | Gap statement. | Can build alone | 6.3, 8.2 |
| 7 | Reranking (a second pass that re-orders search results by relevance) | None | Not in background. | Can build alone | 8.7 |
| 11 | Docker and deployment of an agent service | None *(assumed)* | "Production deployment" is a stated gap; Docker is not mentioned at all. | Can build alone | 10.4, 13.3, 13.6, 13.7 |
| 13 | Enterprise architecture and technical leadership | Used | QA leadership. | Can build alone | 15.4, 15.5 |
| — | Python as the build language | Can build alone | 10 years of automation and framework work in Python, TypeScript and Java. | Keep | 1.1–1.6 teach the features agents rely on, at full depth; 16.1 for interviews |
| — | REST APIs | Can build alone | UI/API automation, Supertest. | Keep | 1.5, taught at full depth |
| — | Interview readiness for senior agentic roles | None | No agentic work to defend yet. | Can defend own design decisions | 6.8, 16.1–16.3 |

## 3. Skill-gap summary

Reminder: this summary says where to slow down. It does not change the roadmap's hours or topics.

### Biggest gaps first

1. **Building agents in code (R1).** No independent Claude API or Agent SDK work. Everything else in the JD sits on this. Modules 2 and 6, including the newer platform features (2.7, 2.8, 6.7).
2. **Building MCP servers and other extensions (R2, P1).** A user of servers, skills and subagents — never the author without AI help. Hooks and plugins are fully new; advanced MCP (5.8) and the current authorization model (5.6) are new. Modules 4 and 5.
3. **Guardrails and security for autonomous agents (R5, P4).** Sandboxing, approval steps, output guardrails and audit logs are new. The tester's instinct for "how does this break" is there; the design skill is not. Module 10.
4. **Shipping: CI/CD, Docker, deployment (R4).** A stated gap, and the one where the least is known about the starting level. Module 13 (including eval gates, 13.10) and topic 10.4.
5. **Context engineering, vector databases and building RAG (P3, R7).** Has tested RAG output, never built retrieval. Module 8.
6. **Cloud platforms and regulated-industry practice (P5, P6).** Fully new, but small — fundamentals only. Module 15.

### Strengths to build on

These are places where the learner may move faster than the estimate. The roadmap still teaches each one in full.

- **Evaluation (R6, P2).** The strongest area (module 9, topics 8.6 and 13.10). Also the best interview story: few agent engineers come from a testing background.
- **Python and API fluency.** Module 1's Python topics (1.1–1.6) should feel familiar. They are still worth doing, because the exercises are about the features agents rely on.
- **Automation frameworks (Playwright, Selenium, Cucumber).** Ready-made tools for Project 1 (module 7), and a real domain to build agents for.
- **Production monitoring.** A head start on 13.8 and 13.9. The agent-specific parts (9.5) are new.
- **Leadership and documentation.** R9 needs agentic content, not a new skill (15.4, 15.5).
- **Daily Claude Code use.** A head start on 3.1. The inside view (3.2) and configuring it alone (3.3–3.5) are new.
- **Hallucination and consistency testing.** A head start on the grounding checks in 10.8; turning them into blocking checks is new.

### Two lines that study alone cannot fully meet

- **P6 (regulated-industry experience).** A roadmap can teach what such industries require and have the learner design for it. It cannot create work experience. Covered as knowledge in 15.3 and applied in Project 3.
- **P7 (open-source or published work).** Reachable, but only as an output: 16.4 has the learner publish one project or write-up. It is a small first step, not a track record.
