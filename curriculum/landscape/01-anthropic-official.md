# 01 - Anthropic official and partner free learning material for Claude

Research date: 2026-11-26. Every item below was opened (fetched) during this run. Details not shown on a page are marked "not stated". Level ratings (intro/intermediate/advanced) are my own judgement unless noted.

Hub: Anthropic Academy at https://academy.claude.com/ (https://www.anthropic.com/learn redirects there). The home page says "free courses on Claude and AI"; it did not say whether an account is required. Individual course pages show completion badges.

---

## A. Claude Academy courses (academy.claude.com)

### A1. Claude Code 101
- Provider: Anthropic. URL: https://academy.claude.com/courses/claude-code-101
- Free: listed on the free Academy; sign-up requirement not stated on page. Format: lessons + quiz. Length: 1.5 hr, 12 lessons + 1 quiz (stated).
- Lessons: What is Claude Code / How it works / Installing / First prompt / Explore-plan-code-commit workflow / Context management / Code review / CLAUDE.md / Subagents / Skills / MCP / Hooks / Course quiz
- Depth: intro. Quiz yes; labs/projects not stated. Completion badge. Last updated: not shown.
- Teaches: Claude Code mental model, daily workflow, all five customisation surfaces (CLAUDE.md, subagents, skills, MCP, hooks). Entry point for the Claude Code part of the curriculum.

### A2. Claude Code in action
- Provider: Anthropic. URL: https://academy.claude.com/courses/claude-code-in-action
- Free: as above. Format: lessons + quiz. Length: 1 hr (stated).
- Lessons: Steering long sessions / Writing a CLAUDE.md that Claude follows / Verification skills / Permission modes / Hooks / Scheduled tasks and headless / GitHub Actions and Code Review / Verifying unsupervised runs / Plugins
- Depth: intermediate (assumes single-prompt Claude Code use, basic Git/CLI). Quiz + badge. Last updated: not shown.
- Teaches: permission modes, hooks, headless/scheduled runs, CI integration, plugins, verifying autonomous work. Directly relevant to production-style agent workflows.

### A3. Introduction to agent skills
- URL: https://academy.claude.com/courses/introduction-to-agent-skills
- Length: 1 hr, 6 lessons (stated). Page says no completion badge. Format: lessons.
- Lessons: What are skills / Creating your first skill / Configuration and multi-file skills / Skills vs other Claude Code features / Sharing skills / Troubleshooting skills
- Depth: intro-intermediate. Labs not stated. Last updated: not shown.
- Teaches: authoring SKILL.md skills, when to use skills vs other features, sharing and debugging.

### A4. Introduction to subagents
- URL: https://academy.claude.com/courses/introduction-to-subagents
- Length: 45 min, 4 lessons (stated). No completion badge.
- Lessons: What are subagents / Creating a subagent / Designing effective subagents / Using subagents effectively
- Depth: intro-intermediate. Last updated: not shown.
- Teaches: context isolation, delegation, subagent design - the base of multi-agent work.

### A5. Claude Platform 101
- URL: https://academy.claude.com/courses/claude-platform-101
- Length: 1.5 hr, 13 lessons + quiz (stated). Most lessons include a code demo (per page). Prereqs: basic coding/CLI, Console API key.
- Lessons: What is the platform / First API call / Choosing a model / The agent loop explained / What is tool use / What is thinking / Built-in tools / Skills / MCP / Context management / What are managed agents / Building your first managed agent / Building with Claude Code
- Depth: intro. Quiz + badge. Last updated: not shown.
- Teaches: API-to-agent overview in one pass, including the agent loop, MCP, skills and Managed Agents. Good map before the deeper courses.

### A6. Building with the Claude API
- URL: https://academy.claude.com/courses/building-with-the-claude-api
- Length: 9 hr (stated), 67 lessons, 8 quizzes. Prereqs: Python, JSON, API key. Hands-on coding throughout (per lesson names); final assessment + completion badge.
- Modules: 1 Accessing Claude with the API (requests, multi-turn, system prompts, temperature, streaming, structured data) / 2 Prompt evaluation (eval workflow, test datasets, model-based and code-based grading) / 3 Prompt engineering (clear, specific, XML tags, examples) / 4 Tool use (schemas, message blocks, tool results, multi-turn, multiple tools, fine-grained calling, text edit tool, web search tool) / 5 RAG and agentic search (chunking, embeddings, full flow, BM25, multi-index) / 6 Features of Claude (extended thinking, images, PDF, citations, prompt caching, code execution and Files API) / 7 MCP (clients, tools, resources, prompts, inspector) / 8 Anthropic apps (Claude Code setup, MCP in Claude Code) / 9 Agents and workflows (parallelisation, chaining, routing, agents and tools, workflows vs agents) / 10 Final assessment
- Depth: intermediate. Last updated: not shown.
- Teaches: the full API foundation the curriculum needs: Messages API, tool use, evals, caching, RAG, MCP, workflow patterns. Biggest single free course.

### A7. Tool use with the Messages API
- URL: https://academy.claude.com/courses/tool-use-with-the-messages-api
- Length: 1.5 hr, 9 lessons incl. quiz (stated). Prereq: working tool loop / Platform 101. Graded quiz + badge. Uses a fictional consultancy scenario.
- Lessons: Creating tools Claude picks / Strict tool use / Parallel tool calling / Streaming tool calls / Code execution / Web search / Computer use / Cut cost of tool-heavy workflows / Course quiz
- Depth: intermediate. Last updated: not shown.
- Teaches: tool description design, strict schemas, parallel and streamed calls, cost control - the failure modes of real tool loops.

### A8. Introduction to evals
- URL: https://academy.claude.com/courses/introduction-to-evals
- Length: 1 hr, 4 lessons + quiz (stated). Prereqs: Platform 101, basic Python, some YAML/CI. Badge via graded quiz. Scope: single Messages API calls, not agent evals (stated).
- Lessons: When to use what model / Build a minimum viable eval / Iterate prompt before upgrading model / Evals in production: CI, batch, drift
- Depth: intermediate. Last updated: not shown.
- Teaches: eval-driven model/prompt choice. Agent-level evals are NOT covered here - a gap to fill elsewhere.

### A9. Introduction to Model Context Protocol
- URL: https://academy.claude.com/courses/introduction-to-model-context-protocol
- Length: 1 hr, 10 lessons + quiz (stated). Prereqs: Python, async/await, API key. Ends with a hands-on document-management project (per page). Badge.
- Lessons: Introducing MCP / MCP clients / Defining tools / Server inspector / Implementing a client / Defining resources / Accessing resources / Defining prompts / Prompts in the client / MCP review
- Depth: intermediate. Last updated: not shown.
- Teaches: build an MCP server and client with the Python SDK; tools, resources, prompts.

### A10. Model Context Protocol: Advanced topics
- URL: https://academy.claude.com/courses/model-context-protocol-advanced-topics
- Length: 1.5 hr, 11 lessons + quiz (stated). Prereq: basic MCP, async. Badge.
- Lessons: Sampling / Sampling walkthrough / Log and progress notifications / Notifications walkthrough / Roots / Roots walkthrough / JSON message types / STDIO transport / StreamableHTTP transport / StreamableHTTP in depth / State and StreamableHTTP
- Depth: advanced. Last updated: not shown.
- Teaches: sampling, notifications, roots, transports, stateful vs stateless HTTP - production MCP server concerns.

### A11. Claude with Amazon Bedrock
- URL: https://academy.claude.com/courses/claude-with-amazon-bedrock
- Length: 8 hr (stated on course page; the catalogue list did not show it), 65 lessons, 8 quizzes. Prereqs: Python, JSON, AWS account with Bedrock access. Badge.
- Modules: Intro / Working with the API / Prompt evaluations / Prompt engineering / Tool use / RAG (incl. reranking, contextual retrieval) / Features of Claude / MCP / Agents (Claude Code in action, MCP in Claude Code, parallelising Claude Code, automated debugging, computer use) / Final assessment
- Depth: intermediate. Last updated: not shown.
- Teaches: same core as A6 but via Bedrock. Needed only if the learner targets AWS. Note: needs an AWS account (costs possible).

### A12. Claude on Google Cloud (Vertex AI)
- URL: https://academy.claude.com/courses/claude-with-google-cloud-s-vertex-ai
- Length: 8.5 hr, 66 lessons, 9 quizzes (stated). Prereqs: Python, JSON, Google Cloud account with Agent Platform access, Claude API key for the MCP project. Badge.
- Modules: API / Prompt evaluation / Prompt engineering / Tool use / RAG / Features of Claude / MCP / Agents and workflows / Final assessment
- Depth: intermediate. Last updated: not shown.
- Teaches: core API skills via Google Cloud. Optional unless targeting GCP.

### A13. Other Academy courses (general, non-engineering)
- AI Fluency: Framework and foundations (14 lessons + quiz, 4 hr), AI capabilities and limitations (13 lessons + quiz, 3.5 hr), Building effective human-agent teams (beta; 5 lessons + quiz, 45 min). Listed at https://academy.claude.com/ (home page only; course pages not opened).
- Relevance: background on delegation/discernment and LLM limits; Optional for this curriculum.

### A14. Academy tutorials (short)
- Seen as titles/durations on the Claude Code and Build-with-Claude track pages (pages not opened): Choosing the right effort level in Claude Code (15 min), Using Claude Code Remote Control (3 min), What is Claude Managed Agents? (4 min). Page also says 13 Claude Code tutorials and 6 Platform tutorials exist but did not list them.

---

## B. Official docs (free, text)

### B1. Claude Code documentation
- Provider: Anthropic. URL: https://code.claude.com/docs/en/overview (Quickstart: https://code.claude.com/docs/en/quickstart)
- Free docs; running Claude Code needs a subscription, Console account, or supported cloud provider (per page).
- Format: text. Quickstart steps: install, start session, ask a question, make a change, use Git, fix a bug, try common workflows, essential commands. Length: not stated.
- Overview covers: CLAUDE.md and memory, skills, hooks, MCP, subagents, background agents, headless `-p` CLI use, scheduled tasks, GitHub Actions/GitLab CI, code review, remote control, plugins. Links onward to best practices and common workflows.
- Depth: intro to advanced; no labs or assessments. Last updated: not shown.
- Teaches: the authoritative reference for the Claude Code half of the curriculum. Marked Established.

### B2. Agent SDK overview
- URL: https://code.claude.com/docs/en/agent-sdk/overview (old docs.claude.com path redirects here via platform.claude.com)
- Format: text; Python and TypeScript. Length: not stated. Last updated: not shown.
- Covers: how Agent SDK differs from CLI, Client SDK and Managed Agents; capabilities (built-in tools, hooks, subagents, MCP, permissions, sessions, skills/commands/memory, plugins); links to Quickstart (build a bug-fixing agent), agent loop, migration guide, TypeScript/Python references, example demo repo (github.com/anthropics/claude-agent-sdk-demos, link seen, repo not opened).
- Depth: intermediate-advanced. Note: SDK licensing/auth note - third parties may not offer claude.ai login; use API keys.
- Teaches: core of "Agent SDK" requirement. Quickstart page itself was not opened.

### B3. Tool use docs and tutorial
- URL: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview and https://platform.claude.com/docs/en/agents-and-tools/tool-use/build-a-tool-using-agent
- Format: text with code in 7 languages (Python, TypeScript, C#, Go, Java, PHP, Ruby). Length: not stated.
- Tutorial "Build a tool-using agent": five rings - single tool single turn / agentic loop / multiple and parallel tools / error handling with is_error / tool runner abstraction (last ring text not read). Each ring standalone; results hard-coded.
- Overview covers client vs server tools, strict tool use, tool choice, memory/bash/text editor/computer/browser tools, web search/fetch, code execution, tool search, MCP connector, pricing of tool tokens.
- Depth: intro to intermediate. Last updated: not shown (page shows a 2026 API version string).
- Teaches: the agent loop from scratch, then SDK abstractions.

### B4. Agent Skills docs
- URL: https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview
- Format: text. Covers: why skills, three-level progressive disclosure, SKILL.md structure and naming limits, where skills work (API, Claude Code, claude.ai, Managed Agents), security cautions, limits, no cross-surface sync. Links to quickstart, skills guide, best practices, enterprise guide (not opened).
- Depth: intermediate. Last updated: not shown.
- Teaches: skill authoring and distribution. Complements A3 and B5.

### B5. anthropics/skills repository
- URL: https://github.com/anthropics/skills
- Free, open code. Folders: skills/, spec/, template/, .claude-plugin/. Contains example skills (creative, development, enterprise, document skills docx/pdf/pptx/xlsx) and the Agent Skills spec. Many skills Apache 2.0; check each folder. Skill count and last commit date not shown. Described as demonstration/educational.
- Depth: intermediate; reference implementations, no assessments.

### B6. Prompt engineering overview
- URL: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview
- Format: text. Points to the "Prompting best practices" living reference, a metaprompt notebook, and the two interactive tutorials (B7). Says to define success criteria and evals first. Depth: intro-intermediate. Last updated: not shown.

---

## C. GitHub repositories and notebooks

### C1. anthropics/courses
- URL: https://github.com/anthropics/courses
- Free, notebooks. Five folders, suggested order: anthropic_api_fundamentals / prompt_engineering_interactive_tutorial / real_world_prompting / prompt_evaluations / tool_use. Uses Claude 3 Haiku for cost (stated) - models are dated.
- Status: repo shows as ARCHIVED, read-only, archived Sep 15, 2026 (per page). Per-folder dates not shown.
- Depth: intro-intermediate; exercises in notebooks. Use only as supplementary; the Academy courses are the maintained successors (my inference, not stated by Anthropic).

### C2. anthropics/prompt-eng-interactive-tutorial
- URL: https://github.com/anthropics/prompt-eng-interactive-tutorial
- Free. 9 chapters + appendix. Beginner: Basic Prompt Structure, Being Clear and Direct, Assigning Roles. Intermediate: Separating Data from Instructions, Formatting Output and Speaking for Claude, Precognition, Using Examples. Advanced: Avoiding Hallucinations, Building Complex Prompts (chatbot, legal, finance, coding). Appendix: Chaining Prompts, Tool Use, Search and Retrieval.
- Format: notebooks with exercises and "example playground", answer key in Google Sheets; Sheets version also exists. Written for Claude 3 models (also per the docs page B6). Repo not marked archived on the page. Last updated: not shown.
- Depth: intro. Hands-on yes. Prompting fundamentals only.

### C3. anthropics/claude-cookbooks
- URL: https://github.com/anthropics/claude-cookbooks (rendered cookbook site: https://platform.claude.com/cookbook)
- Free, MIT, notebooks (Python); needs API key. 652 commits, last commit date not shown on page.
- Top-level folders include capabilities, coding, tool_use, claude_agent_sdk, managed_agents, skills, patterns/agents, evals, observability, extended_thinking, multimodal, third_party, finetuning, cost/latency optimisation.
- Cookbook site categories: Agent Patterns, Managed Agents, Agent SDK, Tools, Skills, Evals, Observability, Multimodal, RAG, Integrations, Thinking, Fine-tuning. Site says there is no dedicated MCP category (MCP appears inside observability, SRE and Managed Agents recipes).
- Agent SDK notebooks in claude_agent_sdk/ (in order): one-liner research agent, chief of staff agent (hooks, subagents), observability agent (MCP), site reliability agent, migrating from OpenAI Agents SDK, session browser, vulnerability detection agent, hosting the agent (Docker/Modal/K8s), dynamic workflows.
- Other notable recipes seen (with site dates): Basic workflows, Evaluator-optimizer, Orchestrator-workers (Dec 2024); Programmatic tool calling, tool search, context compaction (Nov 2025); Intro to and custom Skills (Oct 2025); Managed Agents tutorials (Apr 2026), multiagent and outcomes (May 2026).
- Depth: intermediate-advanced; runnable examples, no assessments. Teaches workflow patterns, Agent SDK in practice, hosting, context engineering.

---

## D. Partner free courses

### D1. DeepLearning.AI - Agent Skills with Anthropic
- Provider: DeepLearning.AI with Anthropic; instructor Elie Schoppik. URL: https://learn.deeplearning.ai/courses/agent-skills-with-anthropic
- Free? Page offers "audit" access plus a paid plan after a 7-day trial; login/account required. Search snippet said beginner and about 2h19m; the page itself states neither level nor length (lessons sum to roughly 135 min by my count).
- Format: video + quiz. Lessons: Introduction / Course materials / Why use skills I and II / Skills vs tools, MCP and subagents / Exploring pre-built skills / Creating custom skills / Skills with the Claude API / Skills with Claude Code / Skills with the Claude Agent SDK / Conclusion / Graded quiz
- Last updated: not stated. Teaches: skills across API, Claude Code and Agent SDK.

### D2. DeepLearning.AI - Claude Code: A Highly Agentic Coding Assistant
- URL: https://learn.deeplearning.ai/courses/claude-code-a-highly-agentic-coding-assistant
- Free? Audit access or 7-day trial then paid plan; account required. Level and length not stated on page (lessons sum to about 115 min by my count; search snippet said intermediate, 1h50, free for limited time - unconfirmed on the page I opened).
- Lessons: Introduction / What is Claude Code / Setup and codebase understanding / Adding features / Testing, debugging, refactoring / Multiple features simultaneously / GitHub integration and hooks / Refactoring a notebook and dashboard / Web app from a Figma mockup / Conclusion / Graded quiz / Prompts and summaries reading
- Last updated: not stated. Teaches: project-based Claude Code usage, GitHub and hooks, Figma/MCP use.

### D3. DeepLearning.AI - MCP: Build Rich-Context AI Apps with Anthropic
- URL: https://www.deeplearning.ai/short-courses/mcp-build-rich-context-ai-apps-with-anthropic/
- Free: "Enroll for Free"; page says access is free for a limited time during the platform beta; graded assignment/accomplishment tied to a PRO membership. Account requirement not stated.
- Level: intermediate. Length: 1h 58m (page). Last updated: Aug 13, 2026 (page). Instructor Elie Schoppik.
- Lessons: Introduction / Why MCP / MCP architecture / Chatbot example / Creating a server / Creating a client / Connecting to reference servers / Prompt and resource features / Configuring servers for Claude Desktop / Creating and deploying remote servers / Conclusion / Appendix / Graded quiz. Several lessons include code examples.
- Teaches: MCP architecture through to remote deployment.

---

## E. Coverage map against "zero to AI Agent Engineer with Claude Code, Agent SDK, MCP"

| Needed topic | Best free source(s) here |
|---|---|
| API basics, streaming, structured output | A6, A5 |
| Prompting | C2, B6, A6 module 3 |
| Tool use / agent loop | B3, A7, A6 |
| Evals | A8, A6 module 2 (single-call only; agent evals NOT covered) |
| Claude Code usage + CLAUDE.md, hooks, permissions, headless, CI | A1, A2, B1, D2 |
| Skills | A3, B4, B5, D1 |
| Subagents / multi-agent | A4, C3 patterns, Agent SDK notebooks |
| MCP build + advanced | A9, A10, D3, A6 module 7 |
| Agent SDK (Python/TS) | B2, C3 claude_agent_sdk |
| Hosting/production | C3 07_Hosting_the_agent, A2, Managed Agents tutorials in C3 |
| Cloud (AWS/GCP) | A11, A12 (optional) |

Gaps spotted: no dedicated free course for the Agent SDK itself on the Academy lists I opened (only docs and cookbook notebooks); agent-level evals, observability, and security/guardrails need other sources.

---

## Could not verify
- https://anthropic.skilljar.com/ returned 403; course counts from search snippets (13 vs 21 courses) are unverified secondary claims.
- Academy sign-up/account requirement and certificates: not stated on pages opened. Search snippets mention certificates and a Coursera AI Fluency series (May 2026); not opened.
- Course "level" labels: Academy shows none; levels above are my judgement.
- Last-updated dates for all Academy courses and most docs pages.
- Academy tutorials list, the 3 AI Fluency course pages, Claude Code/Platform tutorial pages, collections, webinars.
- Agent SDK Quickstart page, agent-loop page, claude-agent-sdk-demos repo, Managed Agents docs, Skills quickstart/best-practices pages, Claude Code best-practices and common-workflows pages.
- Last ring of the tool-use tutorial (text truncated); last-commit dates of GitHub repos.
- DeepLearning.AI current pricing after the beta; whether free limited-time access still applies.
- Any Anthropic-run free course on Coursera/other platforms; AWS Skill Builder or Google Cloud Skills Boost Claude content (not searched/opened; only Anthropic's own Bedrock and Vertex courses were).
- Anthropic engineering blog posts (e.g. on agents/skills) and the Claude "Build with Claude" collection page contents.
