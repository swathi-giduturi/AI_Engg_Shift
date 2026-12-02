# Learning Progress

Updated: 2026-12-02

## Where we are
- Phase: **content built and deepened, learning not started.**
- Roadmap: `ROADMAP.md` marked APPROVED 2026-11-26 (gap analysis applied). Learner to confirm, or revert to PROPOSED.
- Content: 87 topics, 13 module labs, 3 project briefs (9 milestones). Every item has a `review.md`; statuses below are from the status block at the top of each file. All 87 topics also have a cheat sheet (`cheatsheet.md`), and 94 of 100 topic and lab folders have a `code-check.md`.
- Deepening: the 32 High and 41 Medium priority topics from `curriculum/DEPTH_AUDIT.md` were deepened on 2026-11-27 to 2026-12-01 and re-reviewed. The 14 Low priority topics were not deepened. Depth and breadth ratings in the audit describe the content *before* that pass.
- Code: a small model ran about 1,000 offline samples on 2026-11-27 (`curriculum/CODE_CHECK.md`); live-API, Docker and cloud code was only syntax-checked. The deepening pass ran its new code the same way.
- Teaching rewrite (pilot): lessons 1.4, 2.2 and 8.4 were rewritten for teaching quality on 2026-12-02 (mental model first, one idea at a time, short inline source labels). Their old versions are in Git history. The other 84 lessons are still in the first-build form: accurate and broad, but dense, with many inline source notes and add-on sections. Their practice files still use the old section names; each rewritten lesson ends with a table that maps them.
- Open review items (2026-12-02): 329 items remain across 68 folders: 2 Should fix (6.2, 15.4) and 327 Minor (mostly stale line numbers, small wording and small missing detail). 54 Should-fix items from the earlier count of 56 were closed in a fix round and re-checked by an independent reviewer. The `review.md` files of 5.3 and 13.2 had been overwritten with other topics' records; they were repaired.
- Next step: learner starts topic 1.1 (`lessons/01-foundations/1.1-python-environment/`), in build order from `curriculum/TOPICS.md`.

## Completion rule
A topic is complete only when the learner has (a) explained it correctly and (b) passed its practical exercise. Reading or watching does not count.

## Content review status
"Review" = the Content Reviewer's latest verdict in the topic's `review.md`. "Usable" means open items but no blockers; read the open items before studying that topic.

| Item | Count | Status |
|---|---|---|
| Topics | 87 | 6 PASS, 42 PASS with minor items, 39 USABLE (items open, no blockers), 0 with blockers |
| Module labs | 13 | All PASS with minor items |
| Project briefs | 3 | All PASS with minor items |

## Topics
Columns "Lesson approved", "Exercise passed" and "Status" are the learner's, filled in while studying.

| Topic | Title | Content review | Lesson approved | Exercise passed | Status | Date |
|---|---|---|---|---|---|---|
| 1.1 | Python working environment: virtual environments, dependencies, run... | PASS with minor items | no | no | not started | |
| 1.2 | Type hints and data models | USABLE (items open, no blockers) | no | no | not started | |
| 1.3 | JSON and JSON schemas | PASS with minor items | no | no | not started | |
| 1.4 | Async code | USABLE (items open, no blockers) | no | no | not started | |
| 1.5 | Calling HTTP APIs: requests, responses, status codes, headers, time... | USABLE (items open, no blockers) | no | no | not started | |
| 1.6 | Environment variables and secrets | PASS with minor items | no | no | not started | |
| 1.7 | How large language models work: training, predicting the next token... | USABLE (items open, no blockers) | no | no | not started | |
| 1.8 | Tokens and context windows | USABLE (items open, no blockers) | no | no | not started | |
| 1.9 | Prompt basics: clear instructions, context, examples, asking for a ... | PASS with minor items | no | no | not started | |
| 2.1 | Messages, roles, system prompts, request settings, stop reasons | USABLE (items open, no blockers) | no | no | not started | |
| 2.2 | Tool use and the hand-written agent loop | USABLE (items open, no blockers) | no | no | not started | |
| 2.3 | Structured output | PASS with minor items | no | no | not started | |
| 2.4 | Errors, retries and rate limits | USABLE (items open, no blockers) | no | no | not started | |
| 2.5 | Streaming | PASS with minor items | no | no | not started | |
| 2.6 | Prompt caching and token counting | PASS with minor items | no | no | not started | |
| 2.7 | Extended thinking, images, PDFs and citations | PASS with minor items | no | no | not started | |
| 2.8 | Server-side and built-in tools (web search, web fetch, code executi... | PASS with minor items | no | no | not started | |
| 3.1 | Claude Code basics: setup, a first session, the built-in tools, a d... | PASS with minor items | no | no | not started | |
| 3.2 | How Claude Code works inside: the loop, built-in tools, the context... | PASS with minor items | no | no | not started | |
| 3.3 | CLAUDE.md, memory files and instruction design | PASS with minor items | no | no | not started | |
| 3.4 | Settings, permission modes and permission rules | USABLE (items open, no blockers) | no | no | not started | |
| 3.5 | Scripted runs: running Claude Code with no person at the keyboard | USABLE (items open, no blockers) | no | no | not started | |
| 4.1 | Skills | PASS with minor items | no | no | not started | |
| 4.2 | Slash commands | PASS with minor items | no | no | not started | |
| 4.3 | Subagents | PASS with minor items | no | no | not started | |
| 4.4 | Hooks | PASS with minor items | no | no | not started | |
| 4.5 | Plugins: packaging and sharing extensions | PASS with minor items | no | no | not started | |
| 5.1 | MCP architecture: host, client, server, transports, and the three b... | PASS with minor items | no | no | not started | |
| 5.2 | Using existing MCP servers: connecting, configuring, inspecting wha... | PASS | no | no | not started | |
| 5.3 | Build an MCP server that offers tools | USABLE (items open, no blockers) | no | no | not started | |
| 5.4 | Resources and prompts | PASS with minor items | no | no | not started | |
| 5.5 | Build an MCP client | USABLE (items open, no blockers) | no | no | not started | |
| 5.8 | Advanced MCP: sampling, roots, notifications, transports and state | PASS with minor items | no | no | not started | |
| 5.6 | Remote servers and authentication | PASS with minor items | no | no | not started | |
| 5.7 | Testing and securing MCP servers | USABLE (items open, no blockers) | no | no | not started | |
| 6.1 | Agent SDK basics: one agent, built-in tools, options, permissions | USABLE (items open, no blockers) | no | no | not started | |
| 6.2 | Custom tools, MCP servers and hooks inside an SDK agent (note: also... | USABLE (items open, no blockers) | no | no | not started | |
| 6.3 | Sessions and state: saving, resuming, recovering | USABLE (items open, no blockers) | no | no | not started | |
| 6.4 | Workflow and agent patterns: fixed chains, routing, parallel steps,... | PASS with minor items | no | no | not started | |
| 6.5 | Choosing the architecture: fixed workflow, single agent or multi-agent | PASS with minor items | no | no | not started | |
| 6.7 | Managed Agents and choosing the right Claude surface | PASS with minor items | no | no | not started | |
| 6.6 | Multi-agent orchestration: a lead agent with workers, handoffs, par... | PASS | no | no | not started | |
| 6.8 | Other agent frameworks and A2A: reading them, comparing them | PASS with minor items | no | no | not started | |
| 9.1 | Evaluation fundamentals: task sets, pass criteria, the four measure... | PASS with minor items | no | no | not started | |
| 9.2 | Graders: code checks, a model as judge, human review. *Built early,... | PASS with minor items | no | no | not started | |
| 8.1 | Context engineering: budgeting, compaction, loading information onl... | USABLE (items open, no blockers) | no | no | not started | |
| 10.1 | Threat model for agents: prompt injection, too much authority, data... | USABLE (items open, no blockers) | no | no | not started | |
| 8.2 | Memory: within a task, across sessions, and what should never be st... | PASS | no | no | not started | |
| 8.3 | Embeddings and similarity | PASS with minor items | no | no | not started | |
| 8.4 | Vector databases: indexing, filters, updates | USABLE (items open, no blockers) | no | no | not started | |
| 8.5 | The RAG pipeline: chunking, retrieval, answering with citations | USABLE (items open, no blockers) | no | no | not started | |
| 8.6 | RAG evaluation: a golden dataset, retrieval measures, checking that... | PASS with minor items | no | no | not started | |
| 8.7 | Hybrid search and reranking | USABLE (items open, no blockers) | no | no | not started | |
| 8.8 | Agent-driven retrieval: giving the agent a search tool instead of a... | USABLE (items open, no blockers) | no | no | not started | |
| 9.3 | The agent evaluation harness, and when an existing evaluation frame... | PASS with minor items | no | no | not started | |
| 9.4 | Trajectory analysis | USABLE (items open, no blockers) | no | no | not started | |
| 9.5 | Observability: structured logs, traces, metrics, and tracing tools | PASS | no | no | not started | |
| 10.2 | Secure coding for tools: validating input, unsafe commands and file... | USABLE (items open, no blockers) | no | no | not started | |
| 10.3 | Permission models and least-privilege tool access | PASS with minor items | no | no | not started | |
| 10.8 | Output guardrails: PII, grounding and policy checks | USABLE (items open, no blockers) | no | no | not started | |
| 10.4 | Docker basics: images, containers, files, network | USABLE (items open, no blockers) | no | no | not started | |
| 10.5 | Sandboxing | PASS with minor items | no | no | not started | |
| 10.6 | Human-in-the-loop approvals | PASS with minor items | no | no | not started | |
| 10.7 | Audit logging | PASS with minor items | no | no | not started | |
| 11.1 | Measuring cost and latency per task | USABLE (items open, no blockers) | no | no | not started | |
| 11.2 | Model selection: matching each step to the cheapest model that stil... | USABLE (items open, no blockers) | no | no | not started | |
| 11.3 | Cutting tokens and latency: caching, context trimming, parallel wor... | PASS with minor items | no | no | not started | |
| 11.4 | Improving accuracy and reliability from evaluation results: prompt ... | USABLE (items open, no blockers) | no | no | not started | |
| 13.1 | Git and pull requests | PASS with minor items | no | no | not started | |
| 13.2 | CI pipeline basics: triggers, jobs, steps, pipeline secrets, failin... | USABLE (items open, no blockers) | no | no | not started | |
| 13.3 | Packaging agent services with Docker: an agent and its MCP server a... | PASS with minor items | no | no | not started | |
| 13.4 | Claude Code in a CI pipeline: code review and test generation | USABLE (items open, no blockers) | no | no | not started | |
| 13.10 | Evaluation gates in CI | PASS | no | no | not started | |
| 13.5 | Claude Code in a CI pipeline: refactoring, documentation and migrat... | USABLE (items open, no blockers) | no | no | not started | |
| 13.6 | Cloud basics for agent engineers: accounts, identity and access, re... | PASS with minor items | no | no | not started | |
| 13.7 | Deploying an agent service: configuration, secrets, health checks, ... | PASS | no | no | not started | |
| 13.8 | Production monitoring: dashboards and alerts on error rate, latency... | USABLE (items open, no blockers) | no | no | not started | |
| 13.9 | Debugging production failures and continuous improvement: runbooks,... | PASS with minor items | no | no | not started | |
| 15.1 | Claude on Amazon Bedrock: access, identity, what differs from the d... | PASS with minor items | no | no | not started | |
| 15.2 | Claude on Google Cloud Vertex AI | USABLE (items open, no blockers) | no | no | not started | |
| 15.3 | Compliance and data handling in regulated industries: personal data... | PASS with minor items | no | no | not started | |
| 15.4 | Enterprise architecture for agentic systems: reference patterns, qu... | USABLE (items open, no blockers) | no | no | not started | |
| 15.5 | Technical leadership: documenting patterns, reviewing other people'... | USABLE (items open, no blockers) | no | no | not started | |
| 16.1 | Python coding interviews for agent roles: timed problems on loops, ... | USABLE (items open, no blockers) | no | no | not started | |
| 16.2 | System design for agentic systems, with the interview notes pulled ... | USABLE (items open, no blockers) | no | no | not started | |
| 16.3 | Mock interviews, one question at a time: MCP, multi-agent, RAG, con... | USABLE (items open, no blockers) | no | no | not started | |
| 16.4 | Public proof and technical presentation: publish one project or wri... | PASS with minor items | no | no | not started | |

## Module labs and projects

| Item | Folder | Content review | Passed | Date |
|---|---|---|---|---|
| Lab 1 | `lessons/01-foundations/module-lab/` | PASS with minor items | no | |
| Lab 2 | `lessons/02-claude-api/module-lab/` | PASS with minor items | no | |
| Lab 3 | `lessons/03-claude-code/module-lab/` | PASS with minor items | no | |
| Lab 4 | `lessons/04-extending-claude-code/module-lab/` | PASS with minor items | no | |
| Lab 5 | `lessons/05-mcp/module-lab/` | PASS with minor items | no | |
| Lab 6 | `lessons/06-agent-sdk/module-lab/` | PASS with minor items | no | |
| Lab 8 | `lessons/08-context-memory-rag/module-lab/` | PASS with minor items | no | |
| Lab 9 | `lessons/09-evaluation-and-observability/module-lab/` | PASS with minor items | no | |
| Lab 10 | `lessons/10-guardrails-and-security/module-lab/` | PASS with minor items | no | |
| Lab 11 | `lessons/11-cost-and-performance/module-lab/` | PASS with minor items | no | |
| Lab 13 | `lessons/13-cicd-and-deployment/module-lab/` | PASS with minor items | no | |
| Lab 15 | `lessons/15-cloud-compliance-leadership/module-lab/` | PASS with minor items | no | |
| Lab 16 | `lessons/16-interviews-and-public-proof/module-lab/` | PASS with minor items | no | |
| Project 1 | `lessons/07-project-1-agentic-qa-platform/` | PASS with minor items | no | |
| Project 2 | `lessons/14-project-2-developer-assistant/` | PASS with minor items | no | |
| Project 3 | `lessons/12-project-3-enterprise-knowledge-agent/` | PASS with minor items | no | |

## Pending exercises
None yet. Learning has not started.

## Known content items to watch
- 39 topics are USABLE with open items: read the open items in their `review.md` first.
- Code was only partly run (see above). Failures the code runner reported are in each topic's `code-check.md`; a small model ran them, so re-check before trusting a reported failure. If a step fails, check the official docs listed in that topic's `resources.md`.
- Topics 1.7, 8.4 and 10.8 were rated Thin in the audit before deepening; their current review status is in the table above.
- The 14 Low-priority topics (see `curriculum/DEPTH_AUDIT.md`, section 2c) were not deepened. Items still open after the deepening pass are listed in each `review.md` under "Open items".

## Knowledge gaps and revision items
None recorded yet. Starting gaps are in `curriculum/COMPETENCY_MAP.md`.

## Team quality number
Not yet measured by the learner. Reviewer first-pass results are in each `review.md` ("Review rounds").
